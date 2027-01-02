import {scopedPos,loadBranch,saveBranch} from './multitenant/pos-access.mjs'
import {advanceTicket,reconcileStock} from './ticket-stock.mjs'
import {createHash,createHmac,timingSafeEqual,randomBytes} from 'node:crypto'
import {rateLimit} from 'express-rate-limit'
import {z} from 'zod'
const equal=(a,b)=>a.length===b.length&&timingSafeEqual(a,b)
const hash=s=>createHash('sha256').update(s).digest()
export function connectPos(api,db,origin){
 const secure=origin.startsWith('https://'),cookie=secure?'__Host-chakhna-pos':'chakhna-pos'
 const sign=v=>createHmac('sha256',process.env.POS_SESSION_SECRET?.trim()||'').update(v).digest('hex')
 const ready=()=>/^[a-f0-9]{64}$/.test(process.env.POS_HASH?.trim()||'')&&/^[a-f0-9]{64}$/.test(process.env.POS_SESSION_SECRET?.trim()||'')
 const legacy=(req,res,next)=>{
  if(!ready())return res.sendStatus(503)
  const value=req.headers.cookie?.split(/; */).find(x=>x.startsWith(cookie+'='))?.slice(cookie.length+1)||''
  const [expiry,nonce,mac]=value.split('.')
  if(!/^\d{13}$/.test(expiry||'')||+expiry<Date.now()||!/^[a-f0-9]{32}$/.test(nonce||'')||!equal(Buffer.from(mac||''),Buffer.from(sign(expiry+'.'+nonce))))return res.sendStatus(401)
  return next()
 }
 const auth=scopedPos(legacy)
 api.use((req,res,next)=>{
  res.set('Cache-Control','no-store')
  if(req.method==='POST'&&(req.get('origin')!==origin||!req.is('application/json')))return res.sendStatus(403)
  next()
 })
 api.post('/login',rateLimit({windowMs:60000,limit:10}), (req,res)=>{
  if(!ready())return res.sendStatus(503)
  const password=req.body?.password
  if(typeof password!=='string'||password.length>256||!equal(hash(password),Buffer.from(process.env.POS_HASH.trim(),'hex')))return res.status(401).json({message:'Incorrect owner access key.'})
  const value=Date.now()+43200000+'.'+randomBytes(16).toString('hex')
  res.cookie(cookie,value+'.'+sign(value),{httpOnly:true,secure,sameSite:'strict',path:'/',maxAge:43200000}).json({ok:true})
 })
 api.post('/logout',(_,res)=>res.clearCookie(cookie,{httpOnly:true,secure,sameSite:'strict',path:'/'}).json({ok:true}))
 api.get('/state',auth,async(req,res)=>{
  const version=Number(req.query.version)
  if(res.locals.outlet)return loadBranch(res.locals.outlet,version,res)
  const rows=Number.isSafeInteger(version)&&version>0
   ?await db.$queryRaw`SELECT version,CASE WHEN version=${version} THEN NULL ELSE body END AS body FROM public."PosOutlet" WHERE id=1`
   :await db.$queryRaw`SELECT version,body FROM public."PosOutlet" WHERE id=1`
  if(rows[0]?.version===version)return res.status(204).end()
  res.json(rows[0]?{...rows[0].body,version:rows[0].version}:null)
 })
 api.post('/state',auth,async(req,res)=>{
  const body=req.body,version=body?.version
  if(!Number.isSafeInteger(version)||version<0||!Array.isArray(body.orders)||!Array.isArray(body.products)||!Array.isArray(body.stock))return res.sendStatus(400)
  const scope=res.locals.outlet
  if(scope&&body.outlet_id!==scope.outlet)return res.sendStatus(403)
  if(scope&&!scope.storefront)return saveBranch(scope,body,res)
  const pending=body.pendingWebStock?.length
  if(pending)reconcileStock(body)
  const stored={...body,version:version+1}
  if(scope){
   stored.outlet_id=1
   delete stored.restaurantName
   delete stored.storefront
  }
  const json=JSON.stringify(stored)
  const rows=version===0
   ?await db.$queryRaw`INSERT INTO public."PosOutlet" (id,version,body) VALUES (1,1,${json}::jsonb) ON CONFLICT (id) DO NOTHING RETURNING version`
   :await db.$queryRaw`UPDATE public."PosOutlet" SET version=version+1,body=${json}::jsonb WHERE id=1 AND version=${version} RETURNING version`
  if(!rows.length)return res.sendStatus(409)
  res.json({version:rows[0].version,state:pending?{...body,version:rows[0].version}:undefined})
 })
 const active=['Received','Accepted','Preparing','Ready','Out for delivery']
 const fields={customer:{select:{customerNumber:true}},customerId:true,id:true,createdAt:true,updatedAt:true,status:true,mode:true,contact:true,phone:true,address:true,notes:true,items:true,totalPaise:true}
 api.post('/heartbeat',auth,async(req,res)=>{
  await db.kitchenDesk.upsert({where:{id:1},create:{id:1,seen:new Date()},update:{seen:new Date()}})
  res.json({ok:true})
 })
 api.get('/channels',auth,async(req,res)=>{
  if(req.query.view==='loyalty'){
   const customers=await db.customer.findMany({select:{
    customerNumber:true,name:true,mobile:true,
    orders:{orderBy:{createdAt:'desc'},select:{phone:true,contact:true}}
   }})
   return res.set('Cache-Control','private, no-store').json(customers.map(c=>({
    number:c.customerNumber,name:c.name,phone:c.mobile||c.orders.find(o=>o.phone)?.phone||'',
    aliases:[...new Set(c.orders.flatMap(o=>[o.contact,o.phone]).filter(Boolean))]
   })))
  }
  if(req.query.view==='retention'){
   const customers=await db.customer.findMany({select:{
    customerNumber:true,name:true,mobile:true,
    orders:{orderBy:{createdAt:'desc'},select:{createdAt:true,status:true,phone:true,totalPaise:true}}
   }})
   return res.json({customers})
  }
  if(req.query.view==='customers'){
   const customers=await db.customer.findMany({select:{
    customerNumber:true,name:true,mobile:true,
    orders:{orderBy:{createdAt:'desc'},select:{id:true,createdAt:true,status:true,mode:true,contact:true,phone:true,address:true,summary:true,totalPaise:true}}
   }})
   return res.set('Cache-Control','private, no-store').json({customers})
  }
  const [orders,sales]=await Promise.all([
   req.query.view==='overview'?[]:db.customerOrder.findMany({where:req.query.view==='kitchen'?{status:{in:active}}:undefined,select:fields,orderBy:{createdAt:'desc'}}),
   ['orders','kitchen'].includes(req.query.view)?[]:db.$queryRaw`SELECT to_char("createdAt" + interval '330 minutes','YYYY-MM-DD') AS day,
     count(*)::int AS orders, sum("totalPaise")::float8 AS paise, jsonb_agg(items) AS baskets
     FROM public."CustomerOrder" WHERE status='Completed' AND "createdAt"> (now() AT TIME ZONE 'UTC') - interval '31 days' GROUP BY 1`
  ])
  const open=[],history=[]
  for(const order of orders){
   const bucket=active.includes(order.status)?open:history
   bucket.push(order)
  }
  for(const sale of sales){
   const lines=new Map()
   for(const basket of sale.baskets){
    if(!Array.isArray(basket)||!basket.length){sale.incomplete=true;continue}
    for(const item of basket){
     if(!item?.name||!Number.isInteger(item.qty)||item.qty<=0){sale.incomplete=true;continue}
     const name=item.name.split(' · ')[0],id=JSON.stringify([name,item.price])
     if(!lines.has(id))lines.set(id,{name,price:item.price,qty:0})
     lines.get(id).qty+=item.qty
    }
   }
   sale.lines=[...lines.values()]
   delete sale.baskets
  }
  res.json({open,history,sales,at:Date.now()})
 })
 api.get('/website-orders',auth,async(req,res)=>{
  res.json(await db.customerOrder.findMany({where:{status:{in:active}},select:fields,orderBy:{createdAt:'asc'},take:100}))
 })
 api.post('/website-orders',auth,async(req,res)=>{
  const input=z.object({id:z.string().uuid(),previous:z.enum(active),status:z.string()}).strict().safeParse(req.body)
  if(!input.success)return res.sendStatus(400)
  const {id,previous,status}=input.data
  const order=await db.customerOrder.findUnique({where:{id},select:{mode:true}})
  if(!order)return res.sendStatus(404)
  const next={Received:['Accepted','Declined'],Accepted:['Preparing','Cancelled'],Preparing:['Ready','Cancelled'],Ready:[order.mode==='Delivery'?'Out for delivery':'Completed'],'Out for delivery':['Completed']}
  if(!next[previous]?.includes(status))return res.sendStatus(400)
  const result=await advanceTicket(db,id,previous,status)
  if(!result.count)return res.sendStatus(409)
  res.json({ok:true})
 })
}
