// These are declared historical demo facts, not gateway or SMTP integration evidence.
export const FIXTURE_TIME = '2026-10-18T02:00:00Z';
const passwordHash =
  '$2b$10$LRL/vBTCizJkyU0iOULipOolLvixLGNvE6o0TJb8KuyGxtD1wBC2S';
export const managedTables = Object.freeze([
  'users',
  'services',
  'packages',
  'gallery_items',
  'reviews',
  'resources',
  'studio_settings',
  'conversations',
  'messages',
  'schedule_proposals',
  'bookings',
  'resource_intervals',
  'staff_tasks',
  'preview_photos',
  'photo_selections',
  'payment_sessions',
  'payment_evidence',
  'reminders',
  'reminder_attempts',
  'id_counters',
]);

export async function insertFixtures(client, catalog, imageSize) {
  // Identifiers come exclusively from these source-code literals. All data values are parameters.
  const insert = async (table, row) => {
    if (!managedTables.includes(table))
      throw new Error('Unknown fixture table');
    const names = Object.keys(row);
    if (!names.every((name) => /^[a-z_]+$/.test(name)))
      throw new Error('Invalid fixture column');
    await client.query(
      `INSERT INTO gradstudio.${table} (${names.join(',')}) VALUES (${names.map((_, i) => '$' + (i + 1)).join(',')})`,
      Object.values(row),
    );
  };
  for (const [id, name, email, role, specialties] of [
    ['usr_linh', 'Nguyễn Thúy Linh', 'linh', 'Customer', []],
    ['usr_customer2', 'Customer 2', 'customer2', 'Customer', []],
    ['usr_han', 'Hân', 'han', 'Customer', []],
    ['usr_thao', 'Thảo', 'thao', 'Admin', []],
    ['usr_mai', 'Mai', 'mai', 'Staff', ['makeup']],
    ['usr_tuan', 'Tuấn', 'tuan', 'Staff', ['photography', 'editing']],
    ['usr_staff3', 'Staff 3', 'staff3', 'Staff', ['photography']],
    ['usr_superadmin', 'System Superadmin', 'superadmin', 'Superadmin', []],
  ])
    await insert('users', {
      id,
      full_name: name,
      email: email + '@gradstudio.test',
      password_hash: passwordHash,
      role,
      active: true,
      staff_specialties: specialties,
      created_at: '2026-09-01T00:00:00Z',
      updated_at: '2026-09-01T00:00:00Z',
    });
  for (const [order, service] of catalog.services.entries()) {
    await insert('services', {
      id: service.id,
      service_type: service.serviceType,
      description: service.description,
      starting_price: service.startingPrice,
      price_unit: service.priceUnit,
      sort_order: order,
    });
    for (const [sort, p] of service.packages.entries())
      await insert('packages', {
        id: p.id,
        service_id: service.id,
        name: p.name,
        duration_minutes: p.durationMinutes,
        makeup_included: p.makeupIncluded,
        edited_photo_limit: p.editedPhotoLimit,
        price: p.price,
        deposit_percent: p.depositPercent,
        includes: p.includes,
        sort_order: sort,
        available_extras: JSON.stringify(p.availableExtras),
      });
  }
  for (const [order, g] of catalog.gallery.entries())
    await insert('gallery_items', {
      id: g.id,
      service_id: catalog.services.find((s) => s.serviceType === g.serviceType)
        .id,
      title: g.title,
      image_url: g.imageUrl,
      alt: g.alt,
      photographer_name: g.photographerName,
      sort_order: order,
    });
  const packages = catalog.services.flatMap((s) => s.packages);
  for (const r of catalog.reviews)
    await insert('reviews', {
      id: r.id,
      package_id: packages.find((p) => p.name === r.packageName).id,
      customer_name: r.customerName,
      rating: r.rating,
      comment: r.comment,
      created_at: r.createdAt,
    });
  for (const id of ['usr_mai', 'usr_tuan', 'usr_staff3'])
    await insert('resources', {
      id,
      resource_type: 'staff',
      staff_user_id: id,
      room_name: null,
    });
  await insert('resources', {
    id: 'room_b',
    resource_type: 'room',
    staff_user_id: null,
    room_name: 'Phòng B',
  });
  await insert('studio_settings', {
    id: 1,
    weekday_open: '08:00',
    weekday_close: '20:00',
    weekend_open: '08:00',
    weekend_close: '20:00',
    reminder_hours_before: 24,
    updated_at: '2026-10-01T00:00:00Z',
  });
  const conversation = async (no, customer, status, updated = FIXTURE_TIME) =>
    insert('conversations', {
      id: 'conv_' + no,
      customer_id: customer,
      status,
      inquiry: null,
      created_at: '2026-10-17T02:00:00Z',
      updated_at: updated,
    });
  await conversation(1022, 'usr_han', 'Đang tư vấn');
  await conversation(1021, 'usr_customer2', 'Chưa trả lời');
  for (const no of [1023, 1025, 1027])
    await conversation(
      no,
      'usr_linh',
      'Đã chốt lịch',
      no === 1023 ? '2026-10-18T03:00:00Z' : FIXTURE_TIME,
    );
  const proposal = async (
    no,
    date,
    makeupStart,
    makeupEnd,
    shootStart,
    shootEnd,
    status,
  ) =>
    insert('schedule_proposals', {
      id: `prop_${no}_1`,
      conversation_id: 'conv_' + no,
      proposal_no: 1,
      status,
      shoot_date: date,
      shoot_start: shootStart,
      shoot_end: shootEnd,
      photographer_id: 'usr_tuan',
      room_id: 'room_b',
      makeup_staff_id: 'usr_mai',
      makeup_start: makeupStart,
      makeup_end: makeupEnd,
      note: 'Make-up với Mai, chụp với Tuấn tại Phòng B.',
      change_reason: null,
      comment: null,
      proposed_by: 'usr_thao',
      created_at: FIXTURE_TIME,
      responded_at: status === 'accepted' ? FIXTURE_TIME : null,
    });
  await proposal(
    1022,
    '2026-10-26',
    '15:00',
    '16:00',
    '16:00',
    '18:00',
    'pending',
  );
  await insert('messages', {
    id: 'msg_1022_proposal',
    conversation_id: 'conv_1022',
    sender_id: 'usr_thao',
    message_type: 'schedule_proposal',
    content: 'Studio đề xuất chụp 16:00–18:00 ngày 26/10.',
    proposal_id: 'prop_1022_1',
    created_at: FIXTURE_TIME,
    order_no: 1,
  });
  await insert('messages', {
    id: 'msg_customer2_1',
    conversation_id: 'conv_1021',
    sender_id: 'usr_customer2',
    message_type: 'text',
    content: 'Mình muốn tư vấn gói chân dung.',
    created_at: FIXTURE_TIME,
    order_no: 1,
  });
  await insert('resource_intervals', {
    id: 'busy_mai_20261024',
    resource_id: 'usr_mai',
    booking_id: null,
    interval_kind: 'preexisting',
    segment: null,
    busy_date: '2026-10-24',
    start_time: '08:00',
    end_time: '12:00',
    reason: 'Mai bận 08:00–12:00',
  });

  for (const spec of [
    {
      no: 1023,
      date: '2026-10-22',
      makeupStart: '08:00',
      makeupEnd: '09:00',
      shootStart: '09:00',
      shootEnd: '11:00',
      shot: true,
      final: false,
    },
    {
      no: 1025,
      date: '2026-10-21',
      makeupStart: '13:00',
      makeupEnd: '14:00',
      shootStart: '14:00',
      shootEnd: '16:00',
      shot: true,
      final: true,
    },
    {
      no: 1027,
      date: '2026-10-25',
      makeupStart: '09:00',
      makeupEnd: '10:00',
      shootStart: '10:00',
      shootEnd: '12:00',
      shot: false,
      final: false,
    },
  ]) {
    const {
      no,
      date,
      makeupStart,
      makeupEnd,
      shootStart,
      shootEnd,
      shot,
      final,
    } = spec;
    const bookingId = 'GS-' + no;
    await proposal(
      no,
      date,
      makeupStart,
      makeupEnd,
      shootStart,
      shootEnd,
      'accepted',
    );
    await insert('messages', {
      id: `msg_${no}_proposal`,
      conversation_id: 'conv_' + no,
      sender_id: 'usr_thao',
      message_type: 'schedule_proposal',
      content: 'Lịch chụp đã thống nhất tại Phòng B.',
      proposal_id: `prop_${no}_1`,
      created_at: FIXTURE_TIME,
      order_no: 1,
    });
    await insert('messages', {
      id: `msg_${no}_customer`,
      conversation_id: 'conv_' + no,
      sender_id: 'usr_linh',
      message_type: 'text',
      content: 'Mình đồng ý với lịch chụp.',
      created_at: no === 1023 ? '2026-10-18T03:00:00Z' : FIXTURE_TIME,
      order_no: 2,
    });
    await insert('bookings', {
      id: bookingId,
      conversation_id: 'conv_' + no,
      proposal_id: `prop_${no}_1`,
      package_id: 'pkg_grad_premium',
      package_name: 'Gói Tốt nghiệp Premium',
      service_type: 'Tốt nghiệp cá nhân',
      price_unit: 'per_booking',
      unit_price: 1800000,
      duration_minutes: 120,
      edited_photo_limit: 30,
      deposit_percent: 30,
      so_luong_nguoi: null,
      total_amount: 1800000,
      deposit_amount: 540000,
      remaining_amount: 1260000,
      makeup_enabled: true,
      costume_enabled: false,
      shoot_date: date,
      shoot_start: shootStart,
      shoot_end: shootEnd,
      photographer_id: 'usr_tuan',
      room_id: 'room_b',
      retoucher_id: 'usr_tuan',
      makeup_staff_id: 'usr_mai',
      makeup_start: makeupStart,
      makeup_end: makeupEnd,
      status: 'Đã đặt lịch',
      notes: null,
      original_request: null,
      created_at: FIXTURE_TIME,
      updated_at: FIXTURE_TIME,
    });
    for (const [resource, segment, start, end] of [
      ['usr_mai', 'makeup', makeupStart, makeupEnd],
      ['usr_tuan', 'shoot', shootStart, shootEnd],
      ['room_b', 'shoot', shootStart, shootEnd],
    ]) {
      await insert('resource_intervals', {
        id: `res_${no}_${resource}_${segment}`,
        resource_id: resource,
        booking_id: bookingId,
        interval_kind: 'booking',
        segment,
        busy_date: date,
        start_time: start,
        end_time: end,
        reason: `${bookingId} · Gói Tốt nghiệp Premium`,
      });
    }
    for (const [
      suffix,
      type,
      assignee,
      start,
      end,
      location,
      status,
      description,
    ] of [
      [
        'makeup',
        'makeup',
        'usr_mai',
        makeupStart,
        makeupEnd,
        'Phòng B',
        shot ? 'Hoàn thành' : 'Chưa bắt đầu',
        'Trang điểm trước buổi chụp.',
      ],
      [
        'shoot',
        'photography',
        'usr_tuan',
        shootStart,
        shootEnd,
        'Phòng B',
        shot ? 'Hoàn thành' : 'Chưa bắt đầu',
        'Chụp ảnh tốt nghiệp cá nhân (2 giờ, chọn 30 ảnh chỉnh sửa)',
      ],
      [
        'edit',
        'editing',
        'usr_tuan',
        null,
        null,
        null,
        final ? 'Hoàn thành' : 'Chưa bắt đầu',
        'Chỉnh sửa ảnh khách đã chọn.',
      ],
    ])
      await insert('staff_tasks', {
        id: `task_${no}_${suffix}`,
        booking_id: bookingId,
        assignee_id: assignee,
        task_type: type,
        description,
        task_date: date,
        start_time: start,
        end_time: end,
        location,
        status,
        created_at: FIXTURE_TIME,
        updated_at: FIXTURE_TIME,
      });
    for (const phase of final ? ['deposit', 'final'] : ['deposit'])
      await insert('payment_evidence', {
        id: `hist_${no}_${phase}`,
        session_id: null,
        booking_id: bookingId,
        phase,
        source: 'historical_seed',
        evidence_kind: 'capture',
        applied_to_booking: true,
        applied_amount: phase === 'deposit' ? 540000 : 1260000,
        recorded_at: FIXTURE_TIME,
      });
    const scheduled = new Date(`${date}T${makeupStart}:00+07:00`);
    scheduled.setUTCHours(scheduled.getUTCHours() - 24);
    const sent = no !== 1027;
    await insert('reminders', {
      id: `rem_${no}_1`,
      booking_id: bookingId,
      occurrence_no: 1,
      recipient_email: 'linh@gradstudio.test',
      package_name: 'Gói Tốt nghiệp Premium',
      shoot_date: date,
      anchor_time: makeupStart,
      channels: ['account', 'email'],
      staff_names: ['Mai', 'Tuấn'],
      room_name: 'Phòng B',
      reminder_hours_before: 24,
      scheduled_send_at: scheduled.toISOString(),
      is_current: true,
      email_status: sent ? 'Đã gửi' : 'Chưa gửi',
      sent_at: sent ? scheduled.toISOString() : null,
      subject: `[GradStudio] Nhắc lịch chụp ${bookingId} ngày ${date.split('-').reverse().join('/')} lúc ${makeupStart}`,
      content: `Nhắc lịch hẹn mã ${bookingId} vào ngày ${date.split('-').reverse().join('/')} bắt đầu lúc ${makeupStart} (Make-up: Mai, Chụp: Tuấn tại Phòng B).`,
      created_at: FIXTURE_TIME,
    });
  }
  for (const [id, booking, filename, order] of [
    ['prv_01', 'GS-1023', 'IMG_1001.PNG', 1],
    ['prv_02', 'GS-1023', 'IMG_1002.PNG', 2],
    ['prv_1025_01', 'GS-1025', 'IMG_1025.PNG', 1],
  ])
    await insert('preview_photos', {
      id,
      booking_id: booking,
      original_filename: filename,
      storage_key: `gradstudio-managed/${id}.png`,
      mime_type: 'image/png',
      byte_size: imageSize,
      uploaded_by: 'usr_tuan',
      uploaded_at: FIXTURE_TIME,
      display_order: order,
    });
  await insert('photo_selections', {
    booking_id: 'GS-1025',
    photo_id: 'prv_1025_01',
    position: 1,
  });
  for (const [namespace, value] of [
    ['conversation', 1024],
    ['booking', 1024],
    ['message', 1],
    ['admin', 2],
  ])
    await insert('id_counters', { namespace, next_value: value });
}
