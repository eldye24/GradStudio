import { randomUUID } from 'node:crypto';

export async function lockResources(client, booking, proposed) {
  // Acquire the union in one order so two moves can exchange resource sets safely.
  const rooms = [booking.room_id, proposed?.shootSlot.roomId].filter(Boolean);
  const staff = [
    booking.makeup_staff_id,
    booking.photographer_id,
    proposed?.makeupSlot?.staffId,
    proposed?.shootSlot.staffId,
  ].filter(Boolean);
  await client.query(
    `SELECT id FROM gradstudio.resources
    WHERE id=ANY($1::text[]) OR staff_user_id=ANY($2::text[]) ORDER BY id FOR UPDATE`,
    [rooms, staff],
  );
}

export async function releaseReservations(client, id) {
  await client.query(
    'DELETE FROM gradstudio.resource_intervals WHERE booking_id=$1',
    [id],
  );
}

export async function disableReminders(client, id) {
  await client.query(
    `UPDATE gradstudio.reminders SET is_current=false,
    email_status=CASE WHEN email_status IN ('Chưa gửi','Gửi lỗi') THEN 'Đã hủy' ELSE email_status END
    WHERE booking_id=$1 AND (is_current OR email_status IN ('Chưa gửi','Gửi lỗi'))`,
    [id],
  );
}

// Caller holds owner/booking/session/resource locks and has just checked availability.
export async function confirmSchedule(client, b, now) {
  await client.query(
    "UPDATE gradstudio.bookings SET status='Đã đặt lịch',updated_at=$2 WHERE id=$1",
    [b.id, now],
  );
  const resources = (
    await client.query(
      'SELECT id,staff_user_id FROM gradstudio.resources WHERE staff_user_id=ANY($1::text[])',
      [[b.makeup_staff_id, b.photographer_id].filter(Boolean)],
    )
  ).rows;
  const resourceFor = (id) => resources.find((r) => r.staff_user_id === id).id;
  for (const [resource, segment, start, end] of [
    ...(b.makeup_enabled
      ? [
          [
            resourceFor(b.makeup_staff_id),
            'makeup',
            b.makeup_start,
            b.makeup_end,
          ],
        ]
      : []),
    [resourceFor(b.photographer_id), 'shoot', b.shoot_start, b.shoot_end],
    [b.room_id, 'shoot', b.shoot_start, b.shoot_end],
  ]) {
    await client.query(
      `INSERT INTO gradstudio.resource_intervals(id,resource_id,booking_id,interval_kind,segment,busy_date,start_time,end_time,reason)
      VALUES($1,$2,$3,'booking',$4,$5,$6,$7,$8)`,
      [
        'slot_' + randomUUID(),
        resource,
        b.id,
        segment,
        b.date,
        start,
        end,
        b.package_name,
      ],
    );
  }
  for (const [type, assignee, start, end, location, description] of [
    ...(b.makeup_enabled
      ? [
          [
            'makeup',
            b.makeup_staff_id,
            b.makeup_start,
            b.makeup_end,
            b.room_name,
            'Trang điểm',
          ],
        ]
      : []),
    [
      'photography',
      b.photographer_id,
      b.shoot_start,
      b.shoot_end,
      b.room_name,
      'Chụp ảnh',
    ],
    ['editing', b.retoucher_id, null, null, null, 'Chỉnh ảnh'],
  ]) {
    await client.query(
      `INSERT INTO gradstudio.staff_tasks(id,booking_id,assignee_id,task_type,description,task_date,start_time,end_time,location,created_at,updated_at)
      VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$10)
      ON CONFLICT (booking_id,task_type) DO UPDATE SET assignee_id=EXCLUDED.assignee_id,
        task_date=EXCLUDED.task_date,start_time=EXCLUDED.start_time,end_time=EXCLUDED.end_time,
        location=EXCLUDED.location,updated_at=EXCLUDED.updated_at`,
      [
        'task_' + randomUUID(),
        b.id,
        assignee,
        type,
        description,
        b.date,
        start,
        end,
        location,
        now,
      ],
    );
  }
  const settings = (
    await client.query(
      'SELECT reminder_hours_before FROM gradstudio.studio_settings WHERE id=1',
    )
  ).rows[0];
  const anchor = (b.makeup_enabled ? b.makeup_start : b.shoot_start).slice(
      0,
      5,
    ),
    hours = settings.reminder_hours_before;
  const scheduled = new Date(
    Date.parse(b.date + 'T' + anchor + ':00+07:00') - hours * 3600000,
  );
  const date = b.date.split('-').reverse().join('/');
  const staffNames = [
    ...(b.makeup_enabled ? [b.makeup_name] : []),
    b.photographer_name,
  ];
  const subject = `[GradStudio] Nhắc lịch chụp ${b.id} ngày ${date} lúc ${anchor}`;
  const content = `Nhắc lịch hẹn mã ${b.id} vào ngày ${date} bắt đầu lúc ${anchor} (${b.makeup_enabled ? 'Make-up: ' + b.makeup_name + ', ' : ''}Chụp: ${b.photographer_name} tại ${b.room_name}).`;
  await client.query(
    `INSERT INTO gradstudio.reminders(id,booking_id,occurrence_no,recipient_email,package_name,shoot_date,anchor_time,staff_names,room_name,reminder_hours_before,scheduled_send_at,subject,content,created_at)
    VALUES($1,$2,(SELECT COALESCE(MAX(occurrence_no),0)+1 FROM gradstudio.reminders WHERE booking_id=$2),
      $3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)`,
    [
      'rem_' + randomUUID(),
      b.id,
      b.customer_email,
      b.package_name,
      b.date,
      anchor,
      staffNames,
      b.room_name,
      hours,
      scheduled,
      subject,
      content,
      now,
    ],
  );
}
