-- PostgreSQL 17. Only objects in the GradStudio-owned schema are managed here.
CREATE DOMAIN gradstudio.minute_time AS time(0)
  CHECK (VALUE < TIME '24:00' AND extract(second FROM VALUE) = 0);

CREATE TABLE gradstudio.users (
 id text PRIMARY KEY CHECK (btrim(id) <> ''),
 full_name varchar(80) NOT NULL CHECK (length(btrim(full_name)) BETWEEN 2 AND 80),
 email varchar(120) NOT NULL CHECK (btrim(email) <> ''),
 password_hash text NOT NULL CHECK (password_hash ~ '^\$2[aby]\$[0-9]{2}\$[./A-Za-z0-9]{53}$'),
 role text NOT NULL CHECK (role IN ('Customer','Admin','Staff','Superadmin')),
 active boolean NOT NULL DEFAULT true,
 staff_specialties text[] NOT NULL DEFAULT '{}'
   CHECK (staff_specialties <@ ARRAY['makeup','photography','editing']::text[] AND array_position(staff_specialties,NULL) IS NULL),
 created_at timestamptz NOT NULL, updated_at timestamptz NOT NULL,
 CHECK (role='Staff' OR cardinality(staff_specialties)=0)
);
CREATE UNIQUE INDEX users_email_ci ON gradstudio.users(lower(email));
CREATE INDEX users_role_active ON gradstudio.users(role,active);

CREATE TABLE gradstudio.services (
 id text PRIMARY KEY, service_type varchar(80) NOT NULL UNIQUE,
 description text NOT NULL, starting_price bigint NOT NULL CHECK (starting_price BETWEEN 0 AND 9007199254740991),
 price_unit text NOT NULL CHECK (price_unit IN ('per_person','per_booking')),
 sort_order integer NOT NULL DEFAULT 0
);
CREATE TABLE gradstudio.packages (
 id text PRIMARY KEY, service_id text NOT NULL REFERENCES gradstudio.services ON DELETE RESTRICT,
 name text NOT NULL, duration_minutes integer NOT NULL CHECK (duration_minutes>0),
 makeup_included boolean NOT NULL DEFAULT false, edited_photo_limit integer NOT NULL CHECK (edited_photo_limit>0),
 price bigint NOT NULL CHECK (price BETWEEN 0 AND 9007199254740991),
 deposit_percent smallint NOT NULL DEFAULT 30 CHECK (deposit_percent=30),
 includes text[] NOT NULL DEFAULT '{}', sort_order integer NOT NULL DEFAULT 0
);
CREATE INDEX packages_service ON gradstudio.packages(service_id);
CREATE TABLE gradstudio.gallery_items (
 id text PRIMARY KEY, service_id text NOT NULL REFERENCES gradstudio.services ON DELETE RESTRICT,
 title text NOT NULL, image_url text NOT NULL, alt text NOT NULL,
 photographer_name text NOT NULL, sort_order integer NOT NULL DEFAULT 0
);
CREATE INDEX gallery_service_order ON gradstudio.gallery_items(service_id,sort_order);
CREATE TABLE gradstudio.reviews (
 id text PRIMARY KEY, package_id text NOT NULL REFERENCES gradstudio.packages ON DELETE RESTRICT,
 customer_name text NOT NULL, rating smallint NOT NULL CHECK (rating BETWEEN 1 AND 5),
 comment text NOT NULL, created_at timestamptz NOT NULL
);
CREATE INDEX reviews_created ON gradstudio.reviews(created_at,id);

CREATE TABLE gradstudio.resources (
 id text PRIMARY KEY, resource_type text NOT NULL CHECK (resource_type IN ('staff','room')),
 staff_user_id text UNIQUE REFERENCES gradstudio.users ON DELETE RESTRICT, room_name text,
 CHECK ((resource_type='staff' AND staff_user_id IS NOT NULL AND room_name IS NULL)
     OR (resource_type='room' AND staff_user_id IS NULL AND room_name IS NOT NULL AND btrim(room_name)<>''))
);
CREATE TABLE gradstudio.studio_settings (
 id smallint PRIMARY KEY DEFAULT 1 CHECK (id=1),
 weekday_open gradstudio.minute_time NOT NULL DEFAULT '08:00', weekday_close gradstudio.minute_time NOT NULL DEFAULT '20:00',
 weekend_open gradstudio.minute_time NOT NULL DEFAULT '08:00', weekend_close gradstudio.minute_time NOT NULL DEFAULT '20:00',
 reminder_hours_before smallint NOT NULL DEFAULT 24 CHECK (reminder_hours_before BETWEEN 1 AND 168),
 updated_at timestamptz NOT NULL, CHECK (weekday_open<weekday_close AND weekend_open<weekend_close)
);
CREATE TABLE gradstudio.conversations (
 id text PRIMARY KEY, customer_id text NOT NULL REFERENCES gradstudio.users ON DELETE RESTRICT,
 status text NOT NULL DEFAULT 'Chưa trả lời' CHECK (status IN ('Chưa trả lời','Đang tư vấn','Đã chốt lịch','Hoàn thành')),
 inquiry jsonb CHECK (inquiry IS NULL OR jsonb_typeof(inquiry)='object'),
 created_at timestamptz NOT NULL, updated_at timestamptz NOT NULL
);
CREATE UNIQUE INDEX conversations_one_open ON gradstudio.conversations(customer_id) WHERE status IN ('Chưa trả lời','Đang tư vấn');
CREATE INDEX conversations_customer_updated ON gradstudio.conversations(customer_id,updated_at,id);
CREATE INDEX conversations_status_updated ON gradstudio.conversations(status,updated_at,id);

CREATE TABLE gradstudio.schedule_proposals (
 id text PRIMARY KEY, conversation_id text NOT NULL REFERENCES gradstudio.conversations ON DELETE RESTRICT,
 proposal_no integer NOT NULL CHECK (proposal_no>0),
 status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','accepted','rejected','expired')),
 shoot_date date NOT NULL, shoot_start gradstudio.minute_time NOT NULL, shoot_end gradstudio.minute_time NOT NULL,
 photographer_id text NOT NULL REFERENCES gradstudio.users ON DELETE RESTRICT,
 room_id text NOT NULL REFERENCES gradstudio.resources ON DELETE RESTRICT,
 makeup_staff_id text REFERENCES gradstudio.users ON DELETE RESTRICT,
 makeup_start gradstudio.minute_time, makeup_end gradstudio.minute_time,
 note varchar(300), change_reason varchar(300), comment varchar(300),
 proposed_by text NOT NULL REFERENCES gradstudio.users ON DELETE RESTRICT,
 created_at timestamptz NOT NULL, responded_at timestamptz,
 UNIQUE (conversation_id,proposal_no), UNIQUE (id,conversation_id),
 CHECK (shoot_start<shoot_end),
 CHECK ((makeup_staff_id IS NULL AND makeup_start IS NULL AND makeup_end IS NULL)
 OR (makeup_staff_id IS NOT NULL AND makeup_start IS NOT NULL AND makeup_end IS NOT NULL AND makeup_start<makeup_end AND makeup_end<=shoot_start))
);
CREATE UNIQUE INDEX proposals_one_active ON gradstudio.schedule_proposals(conversation_id) WHERE status IN ('pending','accepted');
CREATE TABLE gradstudio.messages (
 id text PRIMARY KEY, conversation_id text NOT NULL REFERENCES gradstudio.conversations ON DELETE RESTRICT,
 sender_id text NOT NULL REFERENCES gradstudio.users ON DELETE RESTRICT,
 message_type text NOT NULL CHECK (message_type IN ('text','booking_inquiry','schedule_proposal')),
 content varchar(1000) NOT NULL CHECK (length(btrim(content)) BETWEEN 1 AND 1000),
 inquiry_snapshot jsonb, proposal_id text, created_at timestamptz NOT NULL,
 order_no bigint NOT NULL CHECK (order_no>0), UNIQUE (conversation_id,order_no),
 FOREIGN KEY (proposal_id,conversation_id) REFERENCES gradstudio.schedule_proposals(id,conversation_id) ON DELETE RESTRICT,
 CHECK ((message_type='text' AND inquiry_snapshot IS NULL AND proposal_id IS NULL)
 OR (message_type='booking_inquiry' AND inquiry_snapshot IS NOT NULL AND jsonb_typeof(inquiry_snapshot)='object' AND proposal_id IS NULL)
 OR (message_type='schedule_proposal' AND proposal_id IS NOT NULL AND inquiry_snapshot IS NULL))
);

CREATE TABLE gradstudio.bookings (
 id text PRIMARY KEY, conversation_id text NOT NULL UNIQUE REFERENCES gradstudio.conversations ON DELETE RESTRICT,
 proposal_id text NOT NULL UNIQUE, package_id text NOT NULL REFERENCES gradstudio.packages ON DELETE RESTRICT,
 package_name text NOT NULL, service_type varchar(80) NOT NULL,
 price_unit text NOT NULL CHECK (price_unit IN ('per_person','per_booking')),
 unit_price bigint NOT NULL CHECK (unit_price BETWEEN 0 AND 9007199254740991),
 duration_minutes integer NOT NULL CHECK (duration_minutes>0), edited_photo_limit integer NOT NULL CHECK (edited_photo_limit>0),
 deposit_percent smallint NOT NULL DEFAULT 30 CHECK (deposit_percent=30), so_luong_nguoi integer,
 total_amount bigint NOT NULL CHECK (total_amount BETWEEN 0 AND 9007199254740991),
 deposit_amount bigint NOT NULL CHECK (deposit_amount>=0), remaining_amount bigint NOT NULL CHECK (remaining_amount>=0),
 makeup_enabled boolean NOT NULL, costume_enabled boolean NOT NULL DEFAULT false,
 shoot_date date NOT NULL, shoot_start gradstudio.minute_time NOT NULL, shoot_end gradstudio.minute_time NOT NULL,
 photographer_id text NOT NULL REFERENCES gradstudio.users ON DELETE RESTRICT,
 room_id text NOT NULL REFERENCES gradstudio.resources ON DELETE RESTRICT,
 retoucher_id text NOT NULL REFERENCES gradstudio.users ON DELETE RESTRICT,
 makeup_staff_id text REFERENCES gradstudio.users ON DELETE RESTRICT,
 makeup_start gradstudio.minute_time, makeup_end gradstudio.minute_time,
 status text NOT NULL DEFAULT 'Chờ cọc 30%' CHECK (status IN ('Chờ cọc 30%','Đã đặt lịch','Hoàn thành','Đã hủy')),
 notes varchar(500), original_request jsonb CHECK (original_request IS NULL OR jsonb_typeof(original_request)='object'),
 last_reschedule_reason varchar(300), cancel_reason varchar(300), completed_at timestamptz,
 final_file_url varchar(500), delivery_note varchar(300), created_at timestamptz NOT NULL, updated_at timestamptz NOT NULL,
 FOREIGN KEY (proposal_id,conversation_id) REFERENCES gradstudio.schedule_proposals(id,conversation_id) ON DELETE RESTRICT,
 CHECK ((price_unit='per_person' AND so_luong_nguoi IS NOT NULL AND so_luong_nguoi BETWEEN 1 AND 1000 AND total_amount=unit_price::numeric*so_luong_nguoi)
 OR (price_unit='per_booking' AND so_luong_nguoi IS NULL AND total_amount=unit_price)),
 CHECK (deposit_amount=round(total_amount::numeric*30/100) AND remaining_amount=total_amount-deposit_amount),
 CHECK (shoot_start<shoot_end),
 CHECK ((NOT makeup_enabled AND makeup_staff_id IS NULL AND makeup_start IS NULL AND makeup_end IS NULL)
 OR (makeup_enabled AND makeup_staff_id IS NOT NULL AND makeup_start IS NOT NULL AND makeup_end IS NOT NULL AND makeup_start<makeup_end AND makeup_end<=shoot_start)),
 CHECK (status<>'Hoàn thành' OR (final_file_url IS NOT NULL AND btrim(final_file_url)<>'' AND completed_at IS NOT NULL)),
 CHECK (status<>'Đã hủy' OR (cancel_reason IS NOT NULL AND length(btrim(cancel_reason)) BETWEEN 3 AND 300))
);
CREATE INDEX bookings_status_date ON gradstudio.bookings(status,shoot_date,id);
CREATE TABLE gradstudio.resource_intervals (
 id text PRIMARY KEY, resource_id text NOT NULL REFERENCES gradstudio.resources ON DELETE RESTRICT,
 booking_id text REFERENCES gradstudio.bookings ON DELETE RESTRICT,
 interval_kind text NOT NULL CHECK (interval_kind IN ('preexisting','booking')), segment text,
 busy_date date NOT NULL, start_time gradstudio.minute_time NOT NULL, end_time gradstudio.minute_time NOT NULL, reason text,
 CHECK (start_time<end_time),
 CHECK ((interval_kind='preexisting' AND booking_id IS NULL AND segment IS NULL)
 OR (interval_kind='booking' AND booking_id IS NOT NULL AND segment IS NOT NULL AND segment IN ('makeup','shoot'))),
 UNIQUE (booking_id,resource_id,segment)
);
CREATE INDEX intervals_resource_window ON gradstudio.resource_intervals(resource_id,busy_date,start_time,end_time);
CREATE INDEX intervals_booking ON gradstudio.resource_intervals(booking_id);
CREATE TABLE gradstudio.staff_tasks (
 id text PRIMARY KEY, booking_id text NOT NULL REFERENCES gradstudio.bookings ON DELETE RESTRICT,
 assignee_id text NOT NULL REFERENCES gradstudio.users ON DELETE RESTRICT,
 task_type text NOT NULL CHECK (task_type IN ('makeup','photography','editing')), description text NOT NULL,
 task_date date NOT NULL, start_time gradstudio.minute_time, end_time gradstudio.minute_time, location text,
 status text NOT NULL DEFAULT 'Chưa bắt đầu' CHECK (status IN ('Chưa bắt đầu','Đang làm','Hoàn thành')),
 created_at timestamptz NOT NULL, updated_at timestamptz NOT NULL, UNIQUE (booking_id,task_type),
 CHECK ((task_type='editing' AND start_time IS NULL AND end_time IS NULL AND location IS NULL)
 OR (task_type IN ('makeup','photography') AND start_time IS NOT NULL AND end_time IS NOT NULL AND start_time<end_time))
);
CREATE INDEX tasks_assignee_date_status ON gradstudio.staff_tasks(assignee_id,task_date,status,id);
CREATE TABLE gradstudio.preview_photos (
 id text PRIMARY KEY, booking_id text NOT NULL REFERENCES gradstudio.bookings ON DELETE RESTRICT,
 original_filename varchar(120) NOT NULL CHECK (length(original_filename) BETWEEN 1 AND 120),
 storage_key text NOT NULL UNIQUE CHECK (storage_key<>'' AND storage_key !~ '(^/|\\|(^|/)\.\.(/|$))'),
 mime_type text NOT NULL CHECK (mime_type IN ('image/jpeg','image/png','image/webp')),
 byte_size integer NOT NULL CHECK (byte_size BETWEEN 1 AND 5242880),
 uploaded_by text NOT NULL REFERENCES gradstudio.users ON DELETE RESTRICT, uploaded_at timestamptz NOT NULL,
 display_order integer NOT NULL CHECK (display_order>0), UNIQUE (booking_id,id)
);
CREATE INDEX preview_booking_order ON gradstudio.preview_photos(booking_id,display_order);
CREATE TABLE gradstudio.photo_selections (
 booking_id text NOT NULL REFERENCES gradstudio.bookings ON DELETE RESTRICT, photo_id text NOT NULL,
 position integer NOT NULL CHECK (position>0), PRIMARY KEY (booking_id,photo_id), UNIQUE (booking_id,position),
 FOREIGN KEY (booking_id,photo_id) REFERENCES gradstudio.preview_photos(booking_id,id) ON DELETE RESTRICT
);

CREATE TABLE gradstudio.payment_sessions (
 id text PRIMARY KEY, booking_id text NOT NULL REFERENCES gradstudio.bookings ON DELETE RESTRICT,
 phase text NOT NULL CHECK (phase IN ('deposit','final')), provider text NOT NULL DEFAULT 'vnpay' CHECK (provider='vnpay'),
 provider_txn_ref varchar(100) NOT NULL UNIQUE CHECK (provider_txn_ref ~ '^[A-Za-z0-9]{1,100}$'),
 merchant_code varchar(8) NOT NULL CHECK (merchant_code ~ '^[A-Za-z0-9]{8}$'),
 expected_amount bigint NOT NULL CHECK (expected_amount BETWEEN 1 AND 9999999999),
 currency text NOT NULL DEFAULT 'VND' CHECK (currency='VND'), order_info varchar(255) NOT NULL,
 return_url text NOT NULL, checkout_url text NOT NULL, request_ip inet NOT NULL,
 status text NOT NULL DEFAULT 'Chờ thanh toán' CHECK (status IN ('Chờ thanh toán','Đã thanh toán','Thất bại')),
 failure_reason text, reconciliation_required boolean NOT NULL DEFAULT false, reconciliation_reason text,
 provider_transaction_no varchar(15) CHECK (provider_transaction_no IS NULL OR provider_transaction_no ~ '^[0-9]{1,15}$'),
 provider_response_code varchar(2) CHECK (provider_response_code IS NULL OR provider_response_code ~ '^[0-9]{2}$'),
 provider_transaction_status varchar(2) CHECK (provider_transaction_status IS NULL OR provider_transaction_status ~ '^[0-9]{2}$'),
 processed_result_hash text, stored_callback_response jsonb, stored_http_status smallint,
 created_at timestamptz NOT NULL, expires_at timestamptz NOT NULL, processed_at timestamptz,
 UNIQUE (id,booking_id,phase), CHECK (expires_at=created_at+INTERVAL '15 minutes'),
 CHECK ((NOT reconciliation_required AND reconciliation_reason IS NULL)
 OR (reconciliation_required AND reconciliation_reason IS NOT NULL AND reconciliation_reason IN ('captured-after-expiry','captured-for-cancelled-booking','captured-for-ineligible-phase','provider-review-required','verified-amount-mismatch'))),
 CHECK ((processed_result_hash IS NULL AND stored_callback_response IS NULL AND stored_http_status IS NULL)
 OR (processed_result_hash IS NOT NULL AND stored_callback_response IS NOT NULL AND jsonb_typeof(stored_callback_response)='object' AND stored_http_status IS NOT NULL AND stored_http_status BETWEEN 200 AND 499))
);
CREATE UNIQUE INDEX sessions_one_pending ON gradstudio.payment_sessions(booking_id) WHERE status='Chờ thanh toán';
CREATE INDEX sessions_booking_phase_created ON gradstudio.payment_sessions(booking_id,phase,created_at);
CREATE TABLE gradstudio.payment_evidence (
 id text PRIMARY KEY, session_id text, booking_id text NOT NULL REFERENCES gradstudio.bookings ON DELETE RESTRICT,
 phase text NOT NULL CHECK (phase IN ('deposit','final')),
 source text NOT NULL CHECK (source IN ('verified_return','historical_seed')),
 evidence_kind text NOT NULL CHECK (evidence_kind IN ('capture','definitive failure','provider review','incomplete','amount mismatch')),
 canonical_result_hash text, verified_fields jsonb CHECK (verified_fields IS NULL OR jsonb_typeof(verified_fields)='object'),
 actual_wire_amount bigint CHECK (actual_wire_amount>=0), merchant_code varchar(8),
 provider_transaction_no varchar(15) CHECK (provider_transaction_no IS NULL OR provider_transaction_no ~ '^[0-9]{1,15}$'),
 response_code varchar(2), transaction_status varchar(2), provider_pay_date varchar(14),
 applied_to_booking boolean NOT NULL DEFAULT false, applied_amount bigint CHECK (applied_amount>0),
 reconciliation_reason text, recorded_at timestamptz NOT NULL,
 FOREIGN KEY (session_id,booking_id,phase) REFERENCES gradstudio.payment_sessions(id,booking_id,phase) ON DELETE RESTRICT,
 UNIQUE (session_id,canonical_result_hash),
 CHECK ((source='historical_seed' AND session_id IS NULL AND canonical_result_hash IS NULL AND verified_fields IS NULL AND actual_wire_amount IS NULL AND merchant_code IS NULL AND provider_transaction_no IS NULL AND response_code IS NULL AND transaction_status IS NULL AND provider_pay_date IS NULL AND evidence_kind='capture')
 OR (source='verified_return' AND session_id IS NOT NULL AND canonical_result_hash IS NOT NULL AND verified_fields IS NOT NULL AND actual_wire_amount IS NOT NULL AND merchant_code IS NOT NULL AND provider_transaction_no IS NOT NULL AND response_code IS NOT NULL AND transaction_status IS NOT NULL)),
 CHECK ((applied_to_booking AND applied_amount IS NOT NULL AND applied_amount>0 AND evidence_kind='capture' AND reconciliation_reason IS NULL)
 OR (NOT applied_to_booking AND applied_amount IS NULL))
);
CREATE UNIQUE INDEX evidence_one_applied_phase ON gradstudio.payment_evidence(booking_id,phase) WHERE applied_to_booking;
-- One authoritative capture/review per transaction. Nonterminal incomplete/mismatch audit rows do not claim this binding.
CREATE UNIQUE INDEX evidence_transaction_binding ON gradstudio.payment_evidence(merchant_code,provider_transaction_no)
 WHERE source='verified_return' AND evidence_kind IN ('capture','provider review') AND provider_transaction_no !~ '^0+$';
CREATE INDEX evidence_booking_phase_recorded ON gradstudio.payment_evidence(booking_id,phase,recorded_at);

CREATE TABLE gradstudio.reminders (
 id text PRIMARY KEY, booking_id text NOT NULL REFERENCES gradstudio.bookings ON DELETE RESTRICT,
 occurrence_no integer NOT NULL CHECK (occurrence_no>0), recipient_email varchar(120) NOT NULL,
 package_name text NOT NULL, shoot_date date NOT NULL, anchor_time gradstudio.minute_time NOT NULL,
 channels text[] NOT NULL DEFAULT ARRAY['account','email']::text[] CHECK (cardinality(channels)>0 AND channels <@ ARRAY['account','email']::text[] AND array_position(channels,NULL) IS NULL),
 staff_names text[], room_name text, reminder_hours_before smallint NOT NULL CHECK (reminder_hours_before BETWEEN 1 AND 168),
 scheduled_send_at timestamptz NOT NULL, is_current boolean NOT NULL DEFAULT true,
 email_status text NOT NULL DEFAULT 'Chưa gửi' CHECK (email_status IN ('Chưa gửi','Đã gửi','Gửi lỗi','Đã hủy')),
 sent_at timestamptz, subject text NOT NULL, content text NOT NULL, created_at timestamptz NOT NULL,
 UNIQUE (booking_id,occurrence_no), CHECK ((email_status='Đã gửi' AND sent_at IS NOT NULL) OR (email_status<>'Đã gửi' AND sent_at IS NULL))
);
CREATE UNIQUE INDEX reminders_one_current ON gradstudio.reminders(booking_id) WHERE is_current;
CREATE INDEX reminders_due ON gradstudio.reminders(scheduled_send_at,id) WHERE is_current AND email_status IN ('Chưa gửi','Gửi lỗi');
CREATE TABLE gradstudio.reminder_attempts (
 id text PRIMARY KEY, reminder_id text NOT NULL REFERENCES gradstudio.reminders ON DELETE RESTRICT,
 run_id uuid NOT NULL, attempted_at timestamptz NOT NULL, finished_at timestamptz,
 outcome text NOT NULL CHECK (outcome IN ('started','sent','error','unknown')), error_message text, smtp_message_id text,
 UNIQUE (reminder_id,run_id), CHECK (finished_at IS NULL OR finished_at>=attempted_at)
);
CREATE INDEX attempts_reminder_time ON gradstudio.reminder_attempts(reminder_id,attempted_at);
CREATE TABLE gradstudio.id_counters (namespace text PRIMARY KEY, next_value bigint NOT NULL CHECK (next_value>0));
