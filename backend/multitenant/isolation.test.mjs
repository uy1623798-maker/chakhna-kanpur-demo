import test from 'node:test'
import assert from 'node:assert/strict'
import {randomUUID} from 'node:crypto'
import {readFile} from 'node:fs/promises'
import {PGlite} from '@electric-sql/pglite'
import {onboard,asStaff} from './onboard.mjs'
test('onboarding, isolation, tenant-scoped order IDs and atomic rollback',async t=>{
 const db=new PGlite()
 t.after(()=>db.close())
 await db.exec(await readFile(new URL('schema.sql',import.meta.url),'utf8'))
 const actor=randomUUID(),bOwner=randomUUID(),cashier=randomUUID()
 const setup={name:'Test A',slug:'test-a',ownerId:actor,outlets:[{code:'main',name:'Main'},{code:'west',name:'West'}]}
 const a=await onboard(db,setup),b=await onboard(db,{...setup,name:'Test B',slug:'test-b',ownerId:bOwner})
 await assert.rejects(onboard(db,{...setup,slug:'rollback',outlets:[setup.outlets[0],setup.outlets[0]]}),{code:'23505'})
 const rows=async(s,args=[])=> (await db.query(s,args)).rows
 assert.equal((await rows('select * from resto.restaurants')).length,2)
 await db.query("insert into resto.memberships values ($1,$2,$3,'cashier')",[a.id,cashier,a.outlets[0].id])
 const visible=(who,table)=>asStaff(db,who,()=>rows('SELECT * FROM resto.'+table))
 assert.equal((await visible(randomUUID(),'outlets')).length,0)
 assert.equal((await visible(actor,'outlets')).length,2)
 assert.equal((await visible(cashier,'outlets')).length,1)
 const customer=async(r,who)=>asStaff(db,who,async()=> (await rows("INSERT INTO resto.customers(restaurant_id,number,name) VALUES ($1,1,'Demo') RETURNING id",[r.id]))[0].id)
 const kitchen=randomUUID()
 await db.query("insert into resto.memberships values ($1,$2,$3,'kitchen')",[a.id,kitchen,a.outlets[0].id])
 const ca=await customer(a,actor),cb=await customer(b,bOwner)
 assert.equal((await visible(kitchen,'customers')).length,0)
 assert.equal((await visible(cashier,'customers')).length,1)
 await assert.rejects(customer(b,cashier),{code:'42501'})
 const order=(who,r,o,c,no)=>asStaff(db,who,async()=> (await rows("INSERT INTO resto.orders(restaurant_id,outlet_id,customer_id,number,channel,status,total_paise) VALUES ($1,$2,$3,$4,'counter','received',14900) RETURNING id",[r.id,o.id,c,no]))[0].id)
 const ticket=await order(cashier,a,a.outlets[0],ca,1001)
 await order(actor,a,a.outlets[1],ca,1001)
 await order(bOwner,b,b.outlets[0],cb,1001)
 await assert.rejects(order(actor,a,a.outlets[0],cb,1002),{code:'23503'})
 await assert.rejects(order(cashier,a,a.outlets[1],ca,1003),{code:'42501'})
 await assert.rejects(order(actor,b,b.outlets[0],cb,1004),{code:'42501'})
 await assert.rejects(order(actor,a,a.outlets[0],ca,1001),{code:'23505'})
 await assert.rejects(asStaff(db,actor,()=>db.query('INSERT INTO resto.kitchen_tickets(restaurant_id,outlet_id,order_id,ticket_no) VALUES ($1,$2,$3,1)',[a.id,a.outlets[1].id,ticket])),{code:'23503'})
 assert.equal((await visible(cashier,'orders')).length,1)
 assert.equal((await visible(actor,'orders')).length,2)
 assert.equal((await visible(bOwner,'orders')).length,1)
 await db.exec('BEGIN; SET LOCAL ROLE resto_runtime')
 assert.equal((await rows('select * from resto.orders')).length,0)
 await db.exec('ROLLBACK')
 assert.equal(Number((await rows("select count(*) as tables from pg_tables where schemaname='resto' and rowsecurity"))[0].tables),29)
})
