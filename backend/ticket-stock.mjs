// Both kitchen entry points advance the same ticket. Lock the outlet only for Ready.
export function reconcileStock(body){
 if(!body.pendingWebStock?.length)return false
 const waiting=[]
 let posted=false
 for(const ticket of body.pendingWebStock){
  const {id,items}=ticket
  if(body.moves.some(m=>m.orderId===id))continue
  const usage=new Map()
  let issue=items?.length?'':'No order lines'
  for(const line of items||[]){
   const name=line.name?.split(' · ')[0]
   const options=body.products.filter(p=>(p.menuName||p.name)===name)
   const matches=options.length===1?options:options.filter(p=>p.price===line.price)
   const recipe=matches.length===1&&matches[0].recipe
   if(!recipe?.some?.(q=>q>0)||!Number.isInteger(line.qty)||line.qty<1){
    issue='Check recipe or variant for '+line.name
    break
   }
   recipe.forEach((q,i)=>{if(q>0)usage.set(i,(usage.get(i)||0)+q*line.qty)})
  }
  for(const [i,total] of usage){
   const qty=+total.toFixed(4),s=body.stock[i]
   if(!s||!Number.isFinite(qty)||!Number.isFinite(s.qty)||s.qty<qty){
    issue=s?'Insufficient '+s.name:'Missing ingredient'
    break
   }
   usage.set(i,qty)
  }
  if(issue){waiting.push({...ticket,issue});continue}
  for(const [i,qty] of usage){
   const s=body.stock[i]
   s.qty=+(s.qty-qty).toFixed(4)
   body.moves.unshift({i,q:-qty,balance:s.qty,loss:0,date:ticket.date,time:ticket.time,orderId:id,reason:'Website #'+id.slice(0,8)+' · '+items.map(x=>x.qty+' × '+x.name).join(', ')})
  }
  posted=true
 }
 body.pendingWebStock=waiting
 return posted
}

export async function advanceTicket(db,id,previous,status){
 const change=client=>client.customerOrder.updateMany({where:{id,status:previous},data:{status}})
 if(status!=='Ready')return change(db)
 return db.$transaction(async tx=>{
  const result=await change(tx)
  if(!result.count)return result
  const [outlet]=await tx.$queryRaw`SELECT version,body FROM public."PosOutlet" WHERE id=1 FOR UPDATE`
  if(!outlet)return result
  const {items}=await tx.customerOrder.findUnique({where:{id},select:{items:true}})
  const body=outlet.body
  const now=new Date(Date.now()+19800000).toISOString()
  body.pendingWebStock??=[]
  body.pendingWebStock.push({id,items,date:now.slice(0,10),time:now.slice(11,16)})
  reconcileStock(body)
  body.version=outlet.version+1
  const json=JSON.stringify(body)
  await tx.$executeRaw`UPDATE public."PosOutlet" SET version=version+1,body=${json}::jsonb WHERE id=1`
  return result
 })
}
