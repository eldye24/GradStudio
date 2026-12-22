import bcrypt from 'bcryptjs';
export const accountView = r=>({id:r.id,fullName:r.full_name,email:r.email,role:r.role,active:r.active,createdAt:r.created_at?.toISOString(),...(r.status_update?{updatedAt:r.updated_at.toISOString()}: {})});
export async function listAccounts(pool){return {accounts:(await pool.query("SELECT id,full_name,email,role,active,created_at FROM gradstudio.users WHERE role='Admin' ORDER BY created_at,id")).rows.map(accountView)};}
export async function createAccount(pool,body,now){
 const hash=await bcrypt.hash(body.password,10),client=await pool.connect();
 try{await client.query('BEGIN');
 const {rows:[counter]}=await client.query("UPDATE gradstudio.id_counters SET next_value=next_value+1 WHERE namespace='admin' RETURNING next_value-1 AS value");
 const {rows:[row]}=await client.query("INSERT INTO gradstudio.users(id,full_name,email,password_hash,role,active,created_at,updated_at) VALUES($1,$2,$3,$4,'Admin',true,$5,$5) RETURNING *",['usr_admin_'+String(counter.value).padStart(2,'0'),body.fullName,body.email,hash,now]);
 await client.query('COMMIT');return {account:accountView(row)};
 }catch(e){await client.query('ROLLBACK');throw e;}finally{client.release();}
}
export async function setStatus(pool,id,active,now){const {rows:[row]}=await pool.query("UPDATE gradstudio.users SET active=$2,updated_at=$3 WHERE id=$1 AND role='Admin' RETURNING *",[id,active,now]);return row?{account:accountView({...row,status_update:true})}:null;}
