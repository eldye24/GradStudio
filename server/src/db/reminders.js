export const iso = (value) =>
  value === null
    ? null
    : new Date(value).toISOString().replace(/\.\d{3}Z$/, 'Z');

export function serializeReminder(r) {
  return {
    id: r.id,
    bookingId: r.booking_id,
    bookingCode: r.booking_id,
    packageName: r.package_name,
    recipientEmail: r.recipient_email,
    shootDate: r.date,
    anchorTime: r.anchor_time.slice(0, 5),
    channels: r.channels,
    staffNames: r.staff_names,
    roomName: r.room_name,
    reminderHoursBefore: r.reminder_hours_before,
    scheduledSendAt: iso(r.scheduled_send_at),
    isCurrent: r.is_current,
    emailStatus: r.email_status,
    sentAt: iso(r.sent_at),
    subject: r.subject,
    content: r.content,
  };
}

export async function listReminders(pool, user, bookingId) {
  return (
    await pool.query(
      `SELECT r.*,to_char(r.shoot_date,'YYYY-MM-DD') AS date
    FROM gradstudio.reminders r JOIN gradstudio.bookings b ON b.id=r.booking_id
    JOIN gradstudio.conversations c ON c.id=b.conversation_id
    WHERE ($1::text IS NULL OR r.booking_id=$1) AND ($2::text IS NULL OR c.customer_id=$2)
    ORDER BY r.scheduled_send_at,r.booking_id,r.occurrence_no,r.id`,
      [bookingId, user.role === 'Customer' ? user.id : null],
    )
  ).rows.map(serializeReminder);
}
