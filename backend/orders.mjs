import {advanceTicket} from './ticket-stock.mjs'
import {z} from 'zod'
import {createHash,timingSafeEqual} from 'node:crypto'
import {rateLimit} from 'express-rate-limit'
import prices from './prices.mjs'

const checkout=z.object({
 id:z.string().uuid(), mode:z.enum(['Pickup','Delivery']),
 contact:z.string().trim().min(1).max(55),phone:z.string().regex(/^[6-9]\d{9}$/),
 address:z.string().trim().max(250), notes:z.string().trim().max(150),
 lines:z.array(z.tuple([z.string().regex(/^(0|[1-9]\d?)-[01]$/),z.number().int().min(1).max(30)])).min(1).max(prices.length*2),
 total:z.number().int().positive()
}).strict()
const visible={id:true,createdAt:true,status:true,mode:true,summary:true,totalPaise:true}
const active=['Received','Accepted','Preparing','Ready','Out for delivery']
const bad=(res,message,status=400)=>res.status(status).json({message})
const maxAge=90000
export function connectOrders(api,db){
 async function customer(req,res,next){
  const s=res.locals.digest&&await db.customerSession.findUnique({where:{digest:res.locals.digest}})
  if(!s||s.expiresAt<=new Date())return bad(res,'Please sign in to place or track an order.',401)
  res.locals.uid=s.customerId
  next()
 }
 api.get('/ticket',customer,async(req,res)=>{
  const id=req.query.id
  if(!z.string().uuid().safeParse(id).success)return bad(res,'Invalid order number.')
  const order=await db.customerOrder.findUnique({where:{id,customerId:res.locals.uid},select:{...visible,items:true,address:true,notes:true}})
  if(!order)return bad(res,'Order not found for this account.',404)
  res.json(order)
 })
 api.get('/history',customer,async(req,res)=>{
  res.json(await db.customerOrder.findMany({where:{customerId:res.locals.uid},select:visible,orderBy:{createdAt:'desc'},take:50}))
 })
 api.post('/checkout',customer,rateLimit({limit:12,windowMs:60000,keyGenerator:(_,res)=>res.locals.uid}),async(req,res)=>{
  const input=checkout.safeParse(req.body)
  if(!input.success)return bad(res,'Check your name, mobile number and quantities (1–30 per item).')
  const {id,mode,contact,phone,address,notes,lines,total}=input.data
  if(mode==='Delivery'&&address.length<5)return bad(res,'Enter a complete delivery address.')
  const items=[]
  let sum=0
  for(const [key,qty] of lines){
   const [i,j]=key.split('-').map(Number)
   const [name,options]=prices[i]||[]
   const price=options?.[j]
   if(!price||items.some(x=>x.key===key))return bad(res,'Please refresh the menu and check your cart.')
   const variant=options.length===1?'':name==='Chicken Lollipop'?(j?' · 6 pcs':' · 3 pcs'):' · ₹'+price
   items.push({key,name:name+variant,qty,price})
   sum+=qty*price
  }
  if(sum!==total)return bad(res,'Prices changed. Refresh the menu before ordering.')
  const customerId=res.locals.uid
  const where={id,customerId}
  const existing=await db.customerOrder.findUnique({where,select:visible})
  if(existing)return res.json(existing)
  const desk=await db.kitchenDesk.findUnique({where:{id:1}})
  if(!desk||Date.now()-desk.seen.getTime()>maxAge)return res.status(503).json({code:'KITCHEN_OFFLINE',message:'The kitchen is offline. Your cart is saved.'})
  const summary=items.map(x=>x.qty+' × '+x.name).join('\n')
  try{
   const result=await db.customerOrder.create({data:{id,customerId,items,mode,contact,phone,address:mode==='Delivery'?address:'',notes,summary,totalPaise:sum*100,status:'Received'},select:visible})
   res.status(201).json(result)
  }catch(e){
   if(e.code!=='P2002')throw e
   const prior=await db.customerOrder.findUnique({where,select:visible})
   if(!prior)return bad(res,'Refresh and retry.',409)
   res.json(prior)
  }
 })
 api.post('/desk',async(req,res)=>{
  const hash=process.env.KITCHEN_HASH?.trim()
  const token=req.get('authorization')?.match(/^Bearer ([\w-]{32})$/)?.[1]
  if(!token||!hash||!timingSafeEqual(createHash('sha256').update(token).digest(),Buffer.from(hash,'hex')))return bad(res,'Enter a valid kitchen key.',401)
  const {id,status,previous}=req.body||{}
  if(id){
   if(!z.string().uuid().safeParse(id).success||!active.includes(previous))return bad(res,'Invalid ticket.')
   const order=await db.customerOrder.findUnique({where:{id}})
   if(!order||order.status!==previous)return bad(res,'Ticket changed. Refreshing…',409)
   const next={Received:['Accepted','Declined'],Accepted:['Preparing','Cancelled'],Preparing:['Ready','Cancelled'],Ready:[order.mode==='Delivery'?'Out for delivery':'Completed'],'Out for delivery':['Completed']}
   if(!next[previous].includes(status))return bad(res,'Invalid status change.')
   const result=await advanceTicket(db,id,previous,status)
   if(!result.count)return bad(res,'Ticket changed. Refreshing…',409)
  }
  const orders=await db.customerOrder.findMany({where:{status:{in:active}},orderBy:{createdAt:'asc'},take:100})
  if(req.body?.online===true && orders.length<100){
   const seen=new Date()
   await db.kitchenDesk.upsert({where:{id:1},create:{id:1,seen},update:{seen}})
  }
  if(req.body?.close===true)await db.kitchenDesk.deleteMany({where:{id:1}})
  if(req.body?.includeCounter===true){
   const outlet=await db.posOutlet.findUnique({where:{id:1},select:{body:true}})
   const counter=(outlet?.body.orders||[]).filter(o=>o.stage<4).reverse().map(o=>({
    counter:true,id:String(o.id),time:o.time,status:['New','Accepted','Preparing','Ready'][o.stage],
    summary:o.items.map(x=>x.qty+' × '+(x.title||outlet.body.products[x.i]?.name||'Item')+' · '+(x.mode||'Pack')).join('\n'),
    notes:[o.taste,o.notes].filter(Boolean).join(' · ')
   }))
   return res.json([...counter,...orders])
  }
  res.json(orders)
 })
}
