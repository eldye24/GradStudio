// All identifiers below are source literals; request-derived values use parameters.
export async function transaction(pool, action, { readOnly = false } = {}) {
  const client = await pool.connect();
  try {
    await client.query(
      readOnly ? 'BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY' : 'BEGIN',
    );
    const result = await action(client);
    await client.query('COMMIT');
    return result;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

const conversationSelect = `SELECT c.*, u.full_name AS customer_name, u.email AS customer_email,
  b.id AS booking_id FROM gradstudio.conversations c
  JOIN gradstudio.users u ON u.id=c.customer_id
  LEFT JOIN gradstudio.bookings b ON b.conversation_id=c.id`;

export async function conversationById(client, id, lock = false) {
  return (
    await client.query(
      `${conversationSelect} WHERE c.id=$1 ${lock ? 'FOR UPDATE OF c' : ''}`,
      [id],
    )
  ).rows[0];
}

export async function listConversations(client, user, status) {
  return (
    await client.query(
      `${conversationSelect.replace('SELECT c.*,', 'SELECT m.content AS last_message_preview,c.*,')}
    LEFT JOIN LATERAL (SELECT content FROM gradstudio.messages WHERE conversation_id=c.id
      ORDER BY order_no DESC LIMIT 1) m ON true
    WHERE ($1::text IS NULL OR c.customer_id=$1) AND ($2::text IS NULL OR c.status=$2)
    ORDER BY c.updated_at DESC,c.id DESC`,
      [user.role === 'Customer' ? user.id : null, status ?? null],
    )
  ).rows;
}

export async function routeConversation(client, customerId, structured) {
  // The customer row serializes routing/creation even when no conversation exists yet.
  await client.query('SELECT id FROM gradstudio.users WHERE id=$1 FOR UPDATE', [
    customerId,
  ]);
  const open = (
    await client.query(
      `SELECT c.id FROM gradstudio.conversations c
    WHERE c.customer_id=$1 AND c.status IN ('Chưa trả lời','Đang tư vấn')
      AND NOT EXISTS (SELECT 1 FROM gradstudio.bookings b WHERE b.conversation_id=c.id)
    ORDER BY c.updated_at DESC,c.id DESC LIMIT 1 FOR UPDATE OF c`,
      [customerId],
    )
  ).rows[0];
  if (open || structured) return open?.id;
  return (
    await client.query(
      `SELECT c.id FROM gradstudio.conversations c
    LEFT JOIN LATERAL (SELECT created_at,order_no FROM gradstudio.messages WHERE conversation_id=c.id
      ORDER BY created_at DESC,order_no DESC LIMIT 1) latest ON true
    WHERE c.customer_id=$1 AND c.status<>'Hoàn thành'
    ORDER BY latest.created_at DESC NULLS LAST,latest.order_no DESC NULLS LAST,
      c.updated_at DESC,c.created_at DESC LIMIT 1 FOR UPDATE OF c`,
      [customerId],
    )
  ).rows[0]?.id;
}

// Call while holding the customer's row lock, shared with inquiry routing.
export async function hasOtherOpenConversation(
  client,
  customerId,
  conversationId,
) {
  return (
    await client.query(
      `SELECT EXISTS (
    SELECT 1 FROM gradstudio.conversations c
    WHERE c.customer_id=$1 AND c.id<>$2 AND c.status IN ('Chưa trả lời','Đang tư vấn')
      AND NOT EXISTS (SELECT 1 FROM gradstudio.bookings b WHERE b.conversation_id=c.id)
  ) AS present`,
      [customerId, conversationId],
    )
  ).rows[0].present;
}

export async function nextId(client, namespace) {
  const spec = {
    conversation: { table: 'conversations', prefix: 'conv_' },
    message: { table: 'messages', prefix: 'msg_' },
  }[namespace];
  if (!spec) throw new Error('Unknown chat ID namespace');
  for (;;) {
    const {
      rows: [row],
    } = await client.query(
      `UPDATE gradstudio.id_counters SET next_value=next_value+1
      WHERE namespace=$1 RETURNING next_value-1 AS value`,
      [namespace],
    );
    if (!row) throw new Error('Chat ID counter is missing');
    const id =
      spec.prefix +
      String(row.value).padStart(namespace === 'message' ? 2 : 1, '0');
    if (
      !(
        await client.query(
          `SELECT 1 FROM gradstudio.${spec.table} WHERE id=$1`,
          [id],
        )
      ).rowCount
    )
      return id;
  }
}

export async function insertConversation(client, customerId, inquiry, now) {
  const id = await nextId(client, 'conversation');
  await client.query(
    `INSERT INTO gradstudio.conversations(id,customer_id,inquiry,created_at,updated_at)
    VALUES ($1,$2,$3,$4,$4)`,
    [id, customerId, inquiry, now],
  );
  return id;
}

export async function updateConversation(client, id, status, now, inquiry) {
  return (
    await client.query(
      `UPDATE gradstudio.conversations SET status=$2,updated_at=$3,
    inquiry=CASE WHEN $4::boolean THEN $5::jsonb ELSE inquiry END WHERE id=$1`,
      [id, status, now, inquiry !== undefined, inquiry ?? null],
    )
  ).rowCount;
}

export async function insertMessage(
  client,
  id,
  user,
  type,
  content,
  now,
  { inquiry = null, proposalId = null } = {},
) {
  // Every caller holds the customer's row lock. Allocate append order across all
  // that customer's threads so frozen business timestamps cannot hide a new message.
  const messageId = await nextId(client, 'message');
  await client.query(
    `INSERT INTO gradstudio.messages
    (id,conversation_id,sender_id,message_type,content,inquiry_snapshot,proposal_id,created_at,order_no)
    SELECT $1,$2,$3,$4,$5,$6,$7,$8,COALESCE(max(m.order_no),0)+1
    FROM gradstudio.messages m JOIN gradstudio.conversations c ON c.id=m.conversation_id
    WHERE c.customer_id=(SELECT customer_id FROM gradstudio.conversations WHERE id=$2)`,
    [messageId, id, user.id, type, content, inquiry, proposalId, now],
  );
  return (await readMessages(client, id)).find((m) => m.id === messageId);
}

export async function readMessages(client, id) {
  return (
    await client.query(
      `SELECT m.*,u.full_name AS sender_name,u.role AS sender_role
    FROM gradstudio.messages m JOIN gradstudio.users u ON u.id=m.sender_id
    WHERE m.conversation_id=$1 ORDER BY m.order_no`,
      [id],
    )
  ).rows;
}

export async function readProposals(client, id) {
  return (
    await client.query(
      `SELECT p.*,to_char(p.shoot_date,'YYYY-MM-DD') AS date,
    u.full_name AS proposed_name,photographer.full_name AS photographer_name,
    makeup.full_name AS makeup_name,r.room_name
    FROM gradstudio.schedule_proposals p JOIN gradstudio.users u ON u.id=p.proposed_by
    JOIN gradstudio.users photographer ON photographer.id=p.photographer_id
    LEFT JOIN gradstudio.users makeup ON makeup.id=p.makeup_staff_id
    JOIN gradstudio.resources r ON r.id=p.room_id WHERE p.conversation_id=$1 ORDER BY p.proposal_no`,
      [id],
    )
  ).rows;
}

export async function insertProposal(client, conversationId, user, input, now) {
  const superseded = (
    await client.query(
      `UPDATE gradstudio.schedule_proposals SET status='expired'
    WHERE conversation_id=$1 AND status IN ('pending','accepted') RETURNING id`,
      [conversationId],
    )
  ).rows.map((p) => p.id);
  const no = Number(
    (
      await client.query(
        `SELECT COALESCE(max(proposal_no),0)+1 AS no
    FROM gradstudio.schedule_proposals WHERE conversation_id=$1`,
        [conversationId],
      )
    ).rows[0].no,
  );
  const id = `prop_${conversationId.replace(/^conv_/, '')}_${no}`;
  await client.query(
    `INSERT INTO gradstudio.schedule_proposals
    (id,conversation_id,proposal_no,shoot_date,shoot_start,shoot_end,photographer_id,room_id,
      makeup_staff_id,makeup_start,makeup_end,note,change_reason,proposed_by,created_at)
    VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15)`,
    [
      id,
      conversationId,
      no,
      input.date,
      input.shootSlot.startTime,
      input.shootSlot.endTime,
      input.shootSlot.staffId,
      input.shootSlot.roomId,
      input.makeupSlot?.staffId ?? null,
      input.makeupSlot?.startTime ?? null,
      input.makeupSlot?.endTime ?? null,
      input.note ?? null,
      input.changeReason ?? null,
      user.id,
      now,
    ],
  );
  return { id, superseded };
}

export async function respondProposal(client, id, decision, comment, now) {
  await client.query(
    `UPDATE gradstudio.schedule_proposals SET status=$2,comment=$3,responded_at=$4 WHERE id=$1`,
    [id, decision, comment ?? null, now],
  );
}
