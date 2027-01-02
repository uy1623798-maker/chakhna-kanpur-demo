import {readFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
import {pool} from './pool.mjs'
import {randomUUID} from 'node:crypto'
const db=pool(),c=await db.connect()
try{
 await c.query('BEGIN')
 await c.query("SET LOCAL lock_timeout='3s'")
 await c.query(await readFile(new URL('pos.sql',import.meta.url),'utf8'))
 const {rows:[s]}=await c.query(`SELECT s.*,m.principal_id,p.version AS v,t.version AS copied,
 (p.body - ARRAY['version','restaurantName','outlet_id','name','storefront']) = t.body AS identical
 FROM resto.storefront s JOIN resto.memberships m USING(restaurant_id)
 JOIN public."PosOutlet" p ON p.id=s.id
 CROSS JOIN LATERAL resto.read_pos(s.restaurant_id,s.outlet_id,-1) t WHERE m.role='owner'`)
 assert.ok(s?.identical && s.v===s.copied)
 console.log('Exact module comparison passed')
 await c.query('SAVEPOINT tests')
 await c.query('UPDATE public."PosOutlet" SET version=version+1 WHERE id=1')
 assert.equal((await c.query('SELECT version FROM resto.pos_branches')).rows[0].version,s.v+1)
 const r=randomUUID(),b=randomUUID(),actor=randomUUID()
 await c.query("INSERT INTO resto.restaurants(id,name,slug) VALUES($1,'Demo','test-'||$1::uuid::text)",[r])
 await c.query("INSERT INTO resto.outlets(restaurant_id,id,name,code) VALUES($1,$2,'Demo','demo')",[r,b])
 await c.query("INSERT INTO resto.logins(id,email,kind,password_hash) VALUES($1,'demo@example.invalid','owner','disabled')",[actor])
 await c.query("INSERT INTO resto.memberships(restaurant_id,principal_id,role) VALUES ($1,$2,'owner')",[r,actor])
 await c.query('SET LOCAL ROLE resto_runtime')
 const login=id=>c.query("select set_config('resto.actor',$1,true)",[id])
 await login(actor)
 const doc={orders:[{total:99,payments:[{amount:99}]}],customers:[{name:'Demo'}],stock:[{qty:2}],products:[],log:[]}
 const save=async v=>(await c.query('select resto.save_pos($1,$2,$3,$4) as v',[r,b,v,doc])).rows[0].v
 assert.equal(await save(0),1)
 assert.equal(await save(0),null)
 assert.equal(await save(1),2)
 assert.equal(await save(1),null)
 assert.deepEqual((await c.query('SELECT body FROM resto.read_pos($1,$2,0)',[r,b])).rows[0].body,doc)
 assert.equal((await c.query('SELECT * FROM resto.read_pos($1,$2,0)',[s.restaurant_id,s.outlet_id])).rowCount,0)
 assert.equal((await c.query('UPDATE resto.pos_branches SET version=0 WHERE outlet_id=$1',[s.outlet_id])).rowCount,0)
 await login(s.principal_id)
 assert.equal((await c.query('SELECT * FROM resto.pos_records WHERE outlet_id=$1',[b])).rowCount,0)
 await c.query('ROLLBACK TO SAVEPOINT tests')
 console.log('Bridge, scoped reads, writes, version conflicts and owner isolation passed')
 await c.query(process.argv.includes('--apply')?'COMMIT':'ROLLBACK')
 console.log(process.argv.includes('--apply')?'Applied':'Rolled back')
}catch(e){await c.query('ROLLBACK');console.error(e.code,e.message.slice(0,140),e.where?.slice(0,150));process.exitCode=1}
finally{c.release();await db.end()}


