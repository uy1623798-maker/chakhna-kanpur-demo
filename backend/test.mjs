import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {PGlite} from '@electric-sql/pglite'
import {PGLiteSocketServer} from '@electric-sql/pglite-socket'
import {PrismaClient} from '@prisma/client'
import {PrismaPg} from '@prisma/adapter-pg'
import request from 'supertest'
import {buildApp} from './app.mjs'

test('customer lifecycle via Prisma and local PostgreSQL with simulated Supabase Auth',async t=>{
  const pg=new PGlite()
  await pg.exec(await readFile('prisma/migrations/202612300001_customer/migration.sql','utf8'))
  await pg.exec(await readFile('prisma/migrations/202612300002_profile/migration.sql','utf8'))
  await pg.exec(await readFile('prisma/migrations/202612300003_kitchen/migration.sql','utf8'))
  await pg.exec(await readFile('prisma/migrations/202612300004_google/migration.sql','utf8'))
  await pg.exec(await readFile('prisma/migrations/202612300005_username/migration.sql','utf8'))
  await pg.exec(await readFile('prisma/migrations/202612300006_pos/migration.sql','utf8'))
  await pg.exec(await readFile('prisma/migrations/202612310001_customer_number/migration.sql','utf8'))
  const socket=new PGLiteSocketServer({db:pg,host:'127.0.0.1',port:55438})
  await socket.start()
  const db=new PrismaClient({adapter:new PrismaPg({connectionString:'postgresql://postgres@127.0.0.1:55438/postgres',max:1})})
  t.after(async()=>{await db.$disconnect();await socket.stop();await pg.close()})
  const origin='http://localhost:3000'
  const email='test@example.com', password='test-only-123'
  const auth=()=>({
    signUp:async()=>({data:{session:null}}),
    signInWithPassword:async input=>input.password!==password?{error:{status:400}}:
      {data:{user:{id:'f471f318-527a-4bbc-bcdc-d1af1cd20833',email,user_metadata:{name:'Tester'}},session:{expires_at:Date.now()/1000+3600}}}
  })
  let claims
  const app=buildApp(db,auth,origin,async()=>claims)
  const googleAgent=request.agent(app)
  const googleLogin=()=>googleAgent.post('/api/auth/google').set('Origin',origin).send({credential:'mock'})
  await googleLogin().expect(401)
  const start=await googleAgent.get('/api/auth/google-start')
  claims={sub:'demo',email:'demo@example.com',name:'Guest',email_verified:true,nonce:'wrong'}
  await googleLogin().expect(401)
  claims.nonce=start.body.nonce
  await googleLogin().expect(200)
  await googleAgent.get('/api/auth/profile').expect(200)
  await googleAgent.post('/api/auth/logout').set('Origin',origin).send({}).expect(204)
  const agent=request.agent(app)
  const post=(path,data)=>agent.post('/api/auth/'+path).set('Origin',origin).send(data)
  await agent.get('/backend/.env').expect(404)
  await agent.post('/api/auth/login').send({email,password}).expect(403)
  const local={username:'guest_123',password}
  await post('signup',{email,password}).expect(400)
  await post('signup',local).expect(200,{customer:{username:local.username,email:null,name:local.username}})
  await agent.get('/api/auth/profile').expect(200)
  await post('logout',{}).expect(204)
  await post('signup',{...local,username:'Guest_123'}).expect(409)
  await post('login',{...local,password:'wrong-password'}).expect(401)
  await post('login',local).expect(200)
  await post('logout',{}).expect(204)
  await post('login',{email,password:'incorrect'}).expect(401)
  const profile={customer:{name:'Tester',email,username:null}}
  const res=await post('login',{email,password}).expect(200,profile)
  assert.match(res.headers['set-cookie'][0],/HttpOnly/)
  await agent.get('/api/auth/me').expect(200,profile)
  const changes={name:'Updated',mobile:'9876543210',addresses:['Home, Kanpur 208026']}
  await request(app).get('/api/auth/profile').expect(401)
  await post('profile',{...changes,customerId:'other'}).expect(400)
  await post('profile',changes).expect(200,{...changes,orders:[]})
  await agent.get('/api/auth/profile').expect(200,{...changes,orders:[]})
  const token='a'.repeat(32)
  process.env.KITCHEN_HASH=(await import('node:crypto')).createHash('sha256').update(token).digest('hex')
  const desk=body=>post('desk',body).set('Authorization','Bearer '+token)
  const order={id:crypto.randomUUID(),mode:'Pickup',contact:'Test',phone:'9000000000',address:'',notes:'',lines:[['0-0',2]],total:78}
  await post('desk',{}).expect(401)
  await post('checkout',order).expect(503).expect(r=>assert.equal(r.body.code,'KITCHEN_OFFLINE'))
  await desk({online:true}).expect(200)
  await post('checkout',{...order,total:1}).expect(400)
  await post('checkout',order).expect(201)
  await post('checkout',order).expect(200)
  await request(app).get('/api/auth/ticket?id='+order.id).expect(401)
  await agent.get('/api/auth/ticket?id='+crypto.randomUUID()).expect(404)
  await agent.get('/api/auth/ticket?id='+order.id).expect(200)
  assert.equal((await desk({})).body.length,1)
  await desk({id:order.id,previous:'Received',status:'Ready'}).expect(400)
  await db.posOutlet.create({data:{id:1,version:1,body:{version:1,orders:[],moves:[],stock:[{name:'Soup base',qty:3}],products:[{name:'Lemon Coriander Soup',recipe:[0.25]}]}}})
  let previous='Received'
  for(const status of ['Accepted','Preparing','Ready','Completed']){
    await desk({id:order.id,previous,status}).expect(200)
    assert.equal((await agent.get('/api/auth/history')).body[0].status,status)
    if(status==='Ready'){
      await desk({id:order.id,previous,status}).expect(409)
      const outlet=await db.posOutlet.findUnique({where:{id:1}})
      assert.equal(outlet.version,2)
      assert.equal(outlet.body.stock[0].qty,2.5)
      assert.equal(outlet.body.moves.length,1)
      assert.equal(outlet.body.moves[0].orderId,order.id)
    }
    previous=status
  }
  assert.equal((await desk({})).body.length,0)
  await post('logout',{}).expect(204)
  await agent.get('/api/auth/profile').expect(401)
  await agent.get('/api/auth/me').expect(200,{customer:null})
  assert.equal(await db.customerSession.count(),0)
  if(process.env.UI_TEST){
    const {chromium}=await import(process.env.UI_TEST)
    const server=app.listen(3000,'localhost')
    t.after(()=>server.close())
    const browser=await chromium.launch({channel:'chrome'})
    t.after(()=>browser.close())
    const page=await browser.newPage({viewport:{width:375,height:812}})
    page.setDefaultTimeout(4000)
    await page.goto(origin+'/menu.html',{waitUntil:'domcontentloaded'})
    await page.click('a[href="account.html"]')
    await page.fill('[name=identifier]',email)
    await page.fill('[name=password]',password)
    await page.click('form button:first-of-type')
    await page.waitForSelector('text=Welcome, Updated')
    assert.ok(await page.evaluate(()=>document.body.scrollWidth<=innerWidth))
    const kitchen=await browser.newPage()
    kitchen.setDefaultTimeout(16000)
    await kitchen.goto(origin+'/kitchen.html')
    await kitchen.fill('input',token)
    await kitchen.click('button:visible')
    await kitchen.click('#openDesk')
    await kitchen.waitForSelector('text=Pause new orders')
    page.setDefaultTimeout(13000)
    await page.click('#logout')
    await page.waitForSelector('form:visible')
    await page.goto(origin+'/menu.html',{waitUntil:'domcontentloaded'})
    await page.locator('#order .add:visible').first().click()
    await page.waitForURL('**/checkout.html')
    await page.click('#login a')
    await page.fill('[name=identifier]',email)
    await page.fill('[name=password]',password)
    await page.click('form button:first-of-type')
    await page.waitForSelector('.send:visible')
    assert.ok(await page.evaluate(()=>document.body.scrollWidth<=innerWidth))
    await page.waitForSelector('.send:enabled')
    await page.click('.send')
    await page.waitForSelector('#stage:text("Received")')
    await kitchen.click('article button:text-is("Accept")')
    await page.waitForSelector('#stage:text("Accepted")')
    await kitchen.click('article button:text-is("Start cooking")')
    await page.waitForSelector('#stage:text("Preparing")')
    assert.ok(await page.locator('.pan').isVisible())
    assert.ok(await page.evaluate(()=>document.body.scrollWidth<=innerWidth))
    await page.click('text=View all orders')
    await page.click('text=Sign out')
    await page.waitForSelector('form')
  }
})
