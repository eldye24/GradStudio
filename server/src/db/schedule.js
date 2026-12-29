// One statement gives availability, conflicts and suggestions the same DB snapshot.
// Accept a pool or transaction client so later booking flows can reuse this reader.
export async function readSchedule(queryable, date, excludeBookingId = null) {
  const {
    rows: [row],
  } = await queryable.query(
    `SELECT
    (SELECT row_to_json(s) FROM gradstudio.studio_settings s WHERE id=1) AS settings,
    COALESCE((SELECT json_agg(r ORDER BY r.id) FROM (
      SELECT r.id,r.resource_type,r.staff_user_id,r.room_name,u.full_name,u.staff_specialties
      FROM gradstudio.resources r LEFT JOIN gradstudio.users u ON u.id=r.staff_user_id
    ) r),'[]'::json) AS resources,
    COALESCE((SELECT json_agg(i ORDER BY i.start_time,i.end_time,i.id) FROM (
      SELECT i.id,i.resource_id,to_char(i.start_time,'HH24:MI') AS start_time,
        to_char(i.end_time,'HH24:MI') AS end_time,i.reason
      FROM gradstudio.resource_intervals i
      LEFT JOIN gradstudio.bookings b ON b.id=i.booking_id
      WHERE i.busy_date=$1::date AND (i.interval_kind='preexisting'
        OR (b.status IN ('Đã đặt lịch','Hoàn thành') AND ($2::text IS NULL OR b.id<>$2)))
    ) i),'[]'::json) AS intervals,
    ($2::text IS NULL OR EXISTS(SELECT 1 FROM gradstudio.bookings WHERE id=$2)) AS excluded_exists`,
    [date, excludeBookingId],
  );
  return row;
}
