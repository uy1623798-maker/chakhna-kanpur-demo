import {readFile,writeFile,mkdir} from 'node:fs/promises'
import {join} from 'node:path'
import {homedir} from 'node:os'
import {pool} from './pool.mjs'
import {secret,hash} from './passwords.mjs'
const p=pool(),c=await p.connect()
try{
 const sql=await readFile(new URL('schema.sql',import.meta.url),'utf8')
 await c.query(sql.replace(/COMMIT;\s*$/,''))
 await c.query(`
 GRANT resto_runtime TO CURRENT_USER;
 CREATE TABLE resto.logins(
 id uuid primary key default gen_random_uuid(),email text NOT NULL,
 kind text NOT NULL CHECK(kind IN ('admin','owner')), password_hash text NOT NULL,
 active boolean NOT NULL DEFAULT true, UNIQUE(email,kind));
 CREATE TABLE resto.sessions(
 digest text PRIMARY KEY, login_id uuid NOT NULL REFERENCES resto.logins(id),
 expires_at timestamptz NOT NULL);
 CREATE INDEX session_expiry ON resto.sessions(expires_at);
 ALTER TABLE resto.memberships ADD FOREIGN KEY(principal_id) REFERENCES resto.logins(id);
 REVOKE ALL ON ALL TABLES IN SCHEMA resto FROM PUBLIC, anon, authenticated;
 CREATE POLICY owner_paused ON resto.outlets FOR SELECT TO resto_runtime USING(
 EXISTS(SELECT 1 FROM resto.restaurants r WHERE r.id=outlets.restaurant_id)
 AND EXISTS(SELECT 1 FROM resto.memberships m WHERE m.restaurant_id=outlets.restaurant_id AND m.role='owner'));
 `)
 const email=process.env.BOOTSTRAP_EMAIL,admin=secret(),owner=secret()
 const {rows:[user]}=await c.query("INSERT INTO resto.logins(email,kind,password_hash) VALUES ($1,'owner',$2) RETURNING id",[email,await hash(owner)])
 await c.query("INSERT INTO resto.logins(email,kind,password_hash) VALUES ($1,'admin',$2)",[email,await hash(admin)])
 const {rows:[r]}=await c.query("INSERT INTO resto.restaurants(name,slug) VALUES ('Chakhna','chakhna') RETURNING id")
 await c.query("INSERT INTO resto.outlets(restaurant_id,name,code,address) VALUES ($1,'Kalyanpur','kalyanpur','Patrakar Puram, Indira Nagar Road, Kalyanpur, Kanpur')",[r.id])
 await c.query("INSERT INTO resto.memberships(restaurant_id,principal_id,role) VALUES ($1,$2,'owner')",[r.id,user.id])
 await c.query('SAVEPOINT isolation_check')
 const {rows:[other]}=await c.query("INSERT INTO resto.logins(email,kind,password_hash) VALUES ('test@example.invalid','owner','disabled') RETURNING id")
 const {rows:[second]}=await c.query("INSERT INTO resto.restaurants(name,slug) VALUES ('Isolation test','isolation') RETURNING id")
 await c.query("INSERT INTO resto.outlets(restaurant_id,name,code) VALUES ($1,'Other','kalyanpur')",[second.id])
 await c.query("INSERT INTO resto.memberships(restaurant_id,principal_id,role) VALUES ($1,$2,'owner')",[second.id,other.id])
 await c.query('SET LOCAL ROLE resto_runtime')
 for(const [actor,expected] of [[user.id,r.id],[other.id,second.id]]){
  await c.query("SELECT set_config('resto.actor',$1,true)",[actor])
  for(const query of ['SELECT id FROM resto.restaurants','SELECT restaurant_id AS id FROM resto.outlets']){
   const {rows}=await c.query(query)
   if(rows.length!==1||rows[0].id!==expected)throw Error('Isolation failed')
  }
 }
 await c.query('ROLLBACK TO SAVEPOINT isolation_check')
 console.log('Both owners isolated')

 const dir=join(homedir(),'.restomaxim-local')
 await mkdir(dir,{recursive:true})
 const file=join(dir,'Portal-'+Date.now()+'.txt')
 if(process.argv.includes('--apply')){
  await writeFile(file,['https://chakhna-kanpur.vercel.app/network.html',email,'Super admin '+admin,'Owner '+owner].join('\r\n'),{flag:'wx',mode:0o600})
  await c.query('COMMIT')
  console.log('Provisioned',file)
 }else {await c.query('ROLLBACK');console.log('Rehearsal passed')}
}catch(e){await c.query('ROLLBACK');console.error(e.code,e.message.slice(0,160));process.exitCode=1}
finally{c.release();await p.end()}


