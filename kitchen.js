const form=document.querySelector('form'),input=document.querySelector('input')
const msg=document.querySelector('#msg'),tickets=document.querySelector('#tickets')
const openDesk=document.querySelector('#openDesk'),lock=document.querySelector('#lock')
let key='',online=false,busy=false,timer,last=''
function reset(){
 clearTimeout(timer)
 key=last=''
 online=false
 form.hidden=false
 openDesk.hidden=lock.hidden=true
 document.querySelector('#bell').replaceChildren()
 tickets.replaceChildren()
 msg.textContent='Staff access required'
}
function draw(rows){
 let bell=document.querySelector('kitchen-bell')
 if(!bell){bell=document.createElement('kitchen-bell');document.querySelector('#bell').append(bell)}
 bell.setAttribute('pending',rows.filter(o=>o.counter?o.status==='New':o.status==='Received').length)
 const snapshot=JSON.stringify(rows)
 if(snapshot===last)return
 last=snapshot
 tickets.replaceChildren()
 if(!rows.length)tickets.textContent='No active orders.'
 for(const row of rows){
  const card=document.createElement('article')
  tickets.append(card)
  function line(tag,text){
   const el=document.createElement(tag)
   el.textContent=text
   card.append(el)
   return el
  }
  if(row.counter){
   line('small','OFFLINE · #'+row.id+' · '+row.time)
   line('strong',row.status+' · Counter')
   line('p',row.summary)
   if(row.notes)line('p',row.notes)
   const link=line('a','Manage in POS Kitchen →')
   link.href='/pos/#kitchen'
   link.style.color='inherit'
   continue
  }
  line('small','ONLINE · #'+row.id.slice(0,8).toUpperCase()+' · '+new Date(row.createdAt).toLocaleTimeString('en-IN',{timeStyle:'short',timeZone:'Asia/Kolkata'}))
  line('strong',row.status+' · '+row.mode)
  line('p',row.summary)
  line('strong','₹'+row.totalPaise/100+' · Pay on fulfilment')
  line('p',[row.contact,row.phone,row.address,row.notes&&'Note: '+row.notes].filter(Boolean).join('\n'))
  const bar=line('footer','')
  const choices={Received:['Accepted','Declined'],Accepted:['Preparing','Cancelled'],Preparing:['Ready','Cancelled'],Ready:[row.mode==='Delivery'?'Out for delivery':'Completed'],'Out for delivery':['Completed']}
  for(const status of choices[row.status]){
   const b=document.createElement('button')
   b.textContent=({Accepted:'Accept',Declined:'Decline',Preparing:'Start cooking',Ready:'Mark ready',Cancelled:'Cancel',Completed:'Complete'})[status]||status
   if(['Declined','Cancelled'].includes(status))b.className='plain'
   b.onclick=()=>{
    if(b.className&&!confirm('Confirm '+b.textContent.toLowerCase()+' for this order?'))return
    sync({id:row.id,previous:row.status,status})
   }
   bar.append(b)
  }
 }
}
async function sync(change={}){
 if(busy||!key)return
 clearTimeout(timer)
 busy=true
 document.querySelectorAll('header button,form button,#tickets button').forEach(b=>b.disabled=true)
 try{
  const r=await fetch('/api/auth/desk',{method:'POST',headers:{Authorization:'Bearer '+key,'Content-Type':'application/json'},body:JSON.stringify({online,includeCounter:true,...change}),signal:AbortSignal.timeout(12000)})
  if(r.status===401){reset();msg.textContent='Check your kitchen key.';return}
  if(!r.ok)throw Error()
  const rows=await r.json()
  if(change.close)online=false
  if(change.lock){reset();return}
  form.hidden=true
  lock.hidden=openDesk.hidden=false
  openDesk.textContent=online?'Pause new orders':'Accept online orders'
  msg.textContent=(online?'Open':'Viewing only')+' · '+rows.length+' active · Updated '+new Date().toLocaleTimeString()
  draw(rows)
 }catch{
  if(form.hidden===false)key=''
  msg.textContent='Update not confirmed. Check your connection and refresh the queue.'
 }finally{
  busy=false
  document.querySelectorAll('header button,form button,#tickets button').forEach(b=>b.disabled=false)
  if(key)timer=setTimeout(()=>sync(),3000)
 }
}
form.onsubmit=e=>{e.preventDefault();key=input.value.trim();input.value='';sync()}
openDesk.onclick=()=>{if(online)sync({close:true,online:false});else{online=true;sync()}}
lock.onclick=()=>{if(online)sync({close:true,online:false,lock:true});else reset()}

