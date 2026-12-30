const el=id=>document.getElementById(id)
const id=new URLSearchParams(location.search).get('id')
const grid=document.querySelector('.grid')
const conn=el('connection')
const steam='<g class="steam" fill="none" stroke="#b95a23" stroke-width="5" stroke-linecap="round"><path d="M126 85q-11-10 0-20t0-21M153 76q-11-10 0-20t0-21M180 85q-11-10 0-20t0-21"/></g>'
const check='<path d="m127 91 16 16 31-34" stroke="#16744a" stroke-width="10" stroke-linecap="round" stroke-linejoin="round" fill="none"/>'
const bag='<g class="float"><path d="M127 79V61a23 23 0 0 1 46 0v18" stroke="#522717" stroke-width="8" fill="none"/><path fill="#ca341c" d="M100 69h100l9 82H91z"/><path fill="#fa5b31" d="M100 69h81l4 82H91z"/><circle cx="140" cy="110" r="22" fill="#fff6cf"/><path stroke="#b92416" stroke-width="6" d="M130 110l7 7 15-16" fill="none"/></g>'
const pan=steam+'<g class="toss" fill="#c92a17"><circle cx="98" cy="110" r="11"/><circle cx="168" cy="107" r="13"/><rect x="115" y="96" width="23" height="22" rx="4" fill="#f49810"/><path d="M79 111q4-29 18-10t19 3M135 112q10-32 18-5t33-4" stroke="#3b8541" stroke-width="7" fill="none"/></g><g class="pan"><path d="M184 120l80-32" stroke="#40231c" stroke-width="15" stroke-linecap="round"/><path d="M55 113h153q-14 44-79 42t-74-42" fill="#2d2524"/><rect x="51" y="109" width="161" height="10" rx="5" fill="#64514a"/></g>'
const scooter='<g class="ride"><path stroke="#c9844d" stroke-width="5" d="M29 94h36M45 112h24"/><path stroke="#2e241d" stroke-width="12" fill="#fff3ce" d="M97 129a21 21 0 1 1-42 0 21 21 0 1 1 42 0M233 129a21 21 0 1 1-42 0 21 21 0 1 1 42 0"/><path d="M44 119q14-43 73-34l16 30h38l14-45h24l13 47-35 14H111z" fill="#ca2719"/><rect x="65" y="49" width="53" height="42" rx="7" fill="#fa811f"/><path d="M123 86h31l6 25" stroke="#392925" stroke-width="15" fill="none"/><path d="M122 85l12-37 24 21h25" stroke="#dd3820" stroke-width="16" fill="none"/><circle cx="140" cy="31" r="18" fill="#452a20"/><path d="M121 32q5-36 42-9l-1 9" fill="#f2561d"/></g>'
const art={
 Received:'<g class="float"><path d="M99 29h102v120l-17-9-17 9-17-9-17 9-17-9-17 9z" fill="#fffdf2"/><path d="M119 55h62M119 76h45M119 97h59M119 118h32" stroke="#b23d22" stroke-width="7" stroke-linecap="round"/></g>',
 Accepted:'<g class="float"><circle cx="150" cy="91" r="58" fill="#fffced"/>'+check+'</g>',
 Preparing:pan, Ready:bag,'Out for delivery':scooter,
 Completed:'<g class="tick"><circle cx="150" cy="91" r="58" fill="#fffced"/>'+check+'</g>'
}
const copy={
 Received:'Waiting for the kitchen to accept your order.',
 Accepted:'The kitchen has confirmed your order.',
 Preparing:'Your dishes are cooking now.',
 'Out for delivery':'Your order is on its way.',
 Completed:'Thank you for ordering from Chakhna!',
 Declined:'The kitchen could not accept your order.',
 Cancelled:'Your order was cancelled.'
}
let previous='',timer,busy=false,finished=false
function render(o){
 const delivery=o.mode==='Delivery'
 const steps=['Received','Accepted','Preparing','Ready',...(delivery?['Out for delivery']:[]),'Completed']
 const idx=steps.indexOf(o.status)
 finished=idx<0||o.status==='Completed'
 if(previous!==o.status){
  previous=o.status
  el('number').textContent='ORDER #'+o.id.slice(0,8).toUpperCase()
  el('stage').textContent=o.status
  el('caption').textContent=copy[o.status]||(delivery?'Packed and waiting for dispatch.':'Your order is ready for pickup.')
  el('art').hidden=!art[o.status]
  el('art').innerHTML='<svg viewBox="0 0 300 185"><ellipse cx="150" cy="161" rx="91" ry="7" fill="#70391c" opacity=".13"/>'+(art[o.status]||'')+'</svg>'
  const list=document.querySelector('ol')
  list.replaceChildren()
  if(idx>=0)steps.forEach((step,i)=>{
    const li=document.createElement('li')
    li.textContent=step
    li.className=i<idx||finished?'done':i===idx?'current':''
    if(i===idx)li.setAttribute('aria-current','step')
    list.append(li)
  })
  el('meta').textContent=(o.mode||'Chakhna')+' · '+new Date(o.createdAt).toLocaleString('en-IN',{dateStyle:'medium',timeStyle:'short',timeZone:'Asia/Kolkata'})
  el('receipt').textContent=o.items?.map(x=>x.qty+' × '+x.name+'   ·   ₹'+x.qty*x.price).join('\n\n')||o.summary
  el('total').textContent='₹'+(o.totalPaise/100).toFixed(2)
  el('address').textContent=delivery?o.address:'Pickup at Chakhna, Indira Nagar Road, Kalyanpur, Kanpur'
  el('notes').textContent=o.notes?'Note: '+o.notes:''
 }
 grid.hidden=false
 conn.className=finished?'':'live'
 conn.textContent=finished?'Final status':'Live from the kitchen · Updated '+new Date().toLocaleTimeString()
}
async function poll(){
 clearTimeout(timer)
 if(document.hidden||busy)return
 busy=true
 try{
  const r=await fetch('/api/auth/ticket?id='+encodeURIComponent(id),{cache:'no-store',signal:AbortSignal.timeout(12000)})
  if(r.status===401){
   grid.hidden=true
   location.replace('account.html?track='+encodeURIComponent(id))
   return
  }
  if([400,404].includes(r.status)){grid.hidden=true;conn.textContent='This order is unavailable. Open My orders to find your tickets.';return}
  if(!r.ok)throw Error()
  render(await r.json())
 }catch{
  conn.className=''
  conn.textContent='Connection lost · Retrying shortly. Any status shown is the last update.'
 }finally{busy=false}
 if(!finished)timer=setTimeout(poll,5000)
}
document.addEventListener('visibilitychange',poll)
window.addEventListener('pageshow',poll)
window.addEventListener('pagehide',()=>{grid.hidden=true;clearTimeout(timer)})
