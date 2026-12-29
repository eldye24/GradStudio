export async function tasks(
  client,
  userId,
  { date = null, status = null } = {},
) {
  return (
    await client.query(
      `SELECT t.*,to_char(t.task_date,'YYYY-MM-DD') AS date
    FROM gradstudio.staff_tasks t WHERE assignee_id=$1
    AND ($2::date IS NULL OR task_date=$2) AND ($3::text IS NULL OR status=$3)
    ORDER BY task_date,start_time NULLS LAST,id`,
      [userId, date, status],
    )
  ).rows;
}
export async function task(client, id, lock = false) {
  return (
    await client.query(
      `SELECT * FROM gradstudio.staff_tasks WHERE id=$1${lock ? ' FOR UPDATE' : ''}`,
      [id],
    )
  ).rows[0];
}
export async function updateTask(client, id, status, now) {
  await client.query(
    'UPDATE gradstudio.staff_tasks SET status=$2,updated_at=$3 WHERE id=$1',
    [id, status, now],
  );
}
