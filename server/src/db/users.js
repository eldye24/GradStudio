export async function findUserByEmail(pool, email) {
  const result = await pool.query(
    'SELECT id, full_name, email, password_hash, role, active FROM gradstudio.users WHERE lower(email) = lower($1)',
    [email],
  );
  return result.rows[0];
}

export async function findAccountById(pool, id) {
  const result = await pool.query(
    'SELECT id, full_name, email, active FROM gradstudio.users WHERE id = $1',
    [id],
  );
  return result.rows[0];
}
