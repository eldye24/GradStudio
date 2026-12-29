import { randomUUID } from 'node:crypto';
import nodemailer from 'nodemailer';

export function createMailTransport(config) {
  const s = config.smtp ?? {};
  if (
    !s.host?.trim() ||
    !/^\d+$/.test(String(s.port)) ||
    Number(s.port) < 1 ||
    Number(s.port) > 65535 ||
    !s.from?.trim() ||
    /[\r\n]/.test(s.from) ||
    Boolean(s.user) !== Boolean(s.pass)
  ) {
    throw new Error(
      'SMTP requires SMTP_HOST, SMTP_PORT (1–65535), MAIL_FROM and either both SMTP_USER/SMTP_PASS or neither.',
    );
  }
  let dataStarted = false;
  // Observe only the SMTP 354 transition; discard all log text (including auth/envelope).
  const logger = Object.fromEntries(
    ['trace', 'debug', 'info', 'warn', 'error', 'fatal'].map((level) => [
      level,
      (meta, message) => {
        if (meta?.tnx === 'server' && /^354[ -]/.test(message))
          dataStarted = true;
      },
    ]),
  );
  const transport = nodemailer.createTransport({
    host: s.host,
    port: Number(s.port),
    secure: Number(s.port) === 465,
    ...(s.user ? { auth: { user: s.user, pass: s.pass } } : {}),
    connectionTimeout: 3000,
    greetingTimeout: 3000,
    socketTimeout: 5000,
    disableFileAccess: true,
    disableUrlAccess: true,
    transactionLog: true,
    logger,
  });
  const send = transport.sendMail.bind(transport);
  transport.sendMail = async (mail) => {
    dataStarted = false;
    try {
      return await send(mail);
    } catch (error) {
      error.deliveryUnknown = dataStarted && !error.responseCode;
      throw error;
    }
  };
  return transport;
}

// One active command per database; owner -> booking locks also serialize R7/settlement.
// A durable unknown record is committed separately BEFORE crossing the SMTP boundary.
export async function runReminders({ pool, config, transport }) {
  const runId = randomUUID(),
    now = new Date(config.appNow || Date.now());
  const result = {
    runId,
    attempted: 0,
    sent: 0,
    failed: 0,
    skipped: 0,
    unknown: 0,
  };
  const client = await pool.connect();
  let locked = false;
  try {
    locked = (
      await client.query('SELECT pg_try_advisory_lock(709,9) AS locked')
    ).rows[0].locked;
    if (!locked) {
      result.skipped++;
      return result;
    }
    const candidates = (
      await client.query(
        `SELECT r.id,b.id AS booking_id,c.customer_id FROM gradstudio.reminders r
      JOIN gradstudio.bookings b ON b.id=r.booking_id JOIN gradstudio.conversations c ON c.id=b.conversation_id WHERE r.is_current AND r.scheduled_send_at<=$1
      AND r.email_status IN ('Chưa gửi','Gửi lỗi') AND 'email'=ANY(r.channels)
      AND b.status='Đã đặt lịch' ORDER BY r.scheduled_send_at,r.id`,
        [now],
      )
    ).rows;
    for (const candidate of candidates) {
      let attemptId;
      await client.query('BEGIN');
      try {
        await client.query(
          'SELECT id FROM gradstudio.users WHERE id=$1 FOR UPDATE',
          [candidate.customer_id],
        );
        await client.query(
          'SELECT id FROM gradstudio.bookings WHERE id=$1 FOR UPDATE',
          [candidate.booking_id],
        );
        const r = (
          await client.query(
            `SELECT r.* FROM gradstudio.reminders r JOIN gradstudio.bookings b ON b.id=r.booking_id
          WHERE r.id=$1 AND r.is_current AND r.scheduled_send_at<=$2 AND r.email_status IN ('Chưa gửi','Gửi lỗi')
          AND 'email'=ANY(r.channels) AND b.status='Đã đặt lịch'`,
            [candidate.id, now],
          )
        ).rows[0];
        if (!r) {
          result.skipped++;
          await client.query('COMMIT');
          continue;
        }
        const unresolved = (
          await client.query(
            `SELECT id FROM gradstudio.reminder_attempts WHERE reminder_id=$1 AND outcome IN ('started','unknown') LIMIT 1`,
            [r.id],
          )
        ).rowCount;
        if (unresolved) {
          result.skipped++;
          result.unknown++;
          await client.query('COMMIT');
          continue;
        }
        attemptId = 'attempt_' + randomUUID();
        await pool.query(
          `INSERT INTO gradstudio.reminder_attempts(id,reminder_id,run_id,attempted_at,outcome)
          VALUES($1,$2,$3,clock_timestamp(),'unknown')`,
          [attemptId, r.id, runId],
        );
        result.attempted++;
        let info, error;
        try {
          info = await transport.sendMail({
            from: config.smtp?.from || 'GradStudio <reminders@gradstudio.test>',
            to: r.recipient_email,
            subject: r.subject,
            text: r.content,
          });
        } catch (e) {
          error = e;
        }
        // Lost DATA acknowledgment is ambiguous. Connection/refusal before acceptance is retryable.
        const ambiguous =
          error &&
          (error.deliveryUnknown ||
            (error.command === 'DATA' && !error.responseCode));
        const outcome = error ? (ambiguous ? 'unknown' : 'error') : 'sent';
        if (ambiguous) result.unknown++;
        const status = error ? 'Gửi lỗi' : 'Đã gửi',
          sentAt = error ? null : now;
        await client.query(
          'UPDATE gradstudio.reminders SET email_status=$2,sent_at=$3 WHERE id=$1',
          [r.id, status, sentAt],
        );
        await client.query(
          `UPDATE gradstudio.reminder_attempts SET outcome=$2,finished_at=clock_timestamp(),
          error_message=$3,smtp_message_id=$4 WHERE id=$1`,
          [
            attemptId,
            outcome,
            error
              ? ambiguous
                ? 'SMTP result unknown; manual reconciliation required.'
                : 'SMTP delivery failed.'
              : null,
            info?.messageId ?? null,
          ],
        );
        await client.query('COMMIT');
        if (error) result.failed++;
        else result.sent++;
      } catch (error) {
        await client.query('ROLLBACK').catch(() => {});
        // Durable unknown remains when SMTP succeeded but the database commit failed.
        throw error;
      }
    }
    return result;
  } finally {
    let releaseError;
    if (locked) {
      try {
        await client.query('SELECT pg_advisory_unlock(709,9)');
      } catch (error) {
        releaseError = error;
      }
    }
    client.release(releaseError);
  }
}
