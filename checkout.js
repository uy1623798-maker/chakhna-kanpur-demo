const {item,photoStyle,menu}=window.chakhnaMenu
const basketKey='chakhna-qr-menu-v2'
const form=document.querySelector('form'),fields=form.elements
const send=document.querySelector('.send'),info=document.querySelector('.info'),panel=document.querySelector('#panel')
const cart=new Map()
let total=0,placing=false
const transfer=new URLSearchParams(location.hash.slice(1)).get('cart')
try{
 const raw=JSON.parse(transfer||sessionStorage.getItem(basketKey)||'[]')
 for(const [key,n] of raw){
  if(/^(0|[1-9][0-9]?)-[01]$/.test(key)&&menu[key.split('-')[0]]&&item(key).price&&Number.isInteger(n)&&n>0&&n<=30)cart.set(key,n)
 }
}catch{}
if(transfer)history.replaceState(null,'','checkout.html')
function draw(){
 total=0
 const list=document.querySelector('#lines')
 list.replaceChildren()
 for(const [key,n] of cart){
  const {name,price}=item(key)
  total+=n*price
  const row=document.createElement('div')
  row.className='line'
  row.innerHTML='<i></i><section><b></b><small></small></section><div class="qty"><button type="button">−</button><span></span><button type="button">+</button></div>'
  row.querySelector('i').style.cssText=photoStyle(Number(key.split('-')[0]))
  row.querySelector('b').textContent=name
  row.querySelector('small').textContent='₹'+price+' × '+n+' = ₹'+price*n
  row.querySelector('span').textContent=n
  row.querySelectorAll('button').forEach((b,i)=>{
   b.setAttribute('aria-label',(i?'Add one ':'Remove one ')+name)
   b.disabled=i===1&&n>=30
   b.onclick=()=>{
    if(placing)return
    const count=n+(i?1:-1)
    if(count)cart.set(key,count);else cart.delete(key)
    draw()
   }
  })
  list.append(row)
 }
 sessionStorage.setItem(basketKey,JSON.stringify([...cart]))
 if(!cart.size)list.textContent='Your cart is empty. Add a dish to get started.'
 panel.hidden=!cart.size
 document.querySelector('#total').textContent='₹'+total
 send.textContent='Place order · ₹'+total+' →'
}
function signIn(){
 form.hidden=true
 document.querySelector('#login').hidden=false
 document.querySelector('#checking').hidden=true
}
async function init(){
 draw()
 if(!cart.size)return
 try{
 const r=await fetch('/api/auth/profile',{cache:'no-store'})
 if(r.status===401)return signIn()
 if(!r.ok)throw Error()
 const p=await r.json()
 fields.customer.value=p.name.slice(0,55)
 fields.mobile.value=p.mobile
 fields.saved.replaceChildren(new Option('Enter another address',''),...p.addresses.map(a=>new Option(a,a)))
 fields.address.value=p.addresses[0]||''
 fields.saved.value=fields.address.value
 delivery()
 document.querySelector('#checking').hidden=true
 form.hidden=false
 }catch{document.querySelector('#checking').textContent='Could not load your account. Refresh to retry.'}
}
function delivery(){
 const enabled=fields.mode.selectedIndex===1
 fields.address.parentElement.hidden=!enabled
 fields.address.required=enabled
 fields.saved.parentElement.hidden=!enabled||fields.saved.options.length<2
}
fields.mode.onchange=delivery
fields.saved.onchange=()=>{fields.address.value=fields.saved.value}
const offline=document.querySelector('#offline'),chat=document.querySelector('#chatOutlet')
const handoff=document.querySelector('#handoff')
let redirectTimer
function stopRedirect(){
 clearTimeout(redirectTimer)
 handoff.textContent='Send the draft in WhatsApp or call the restaurant.'
}
function offerContact(data){
 const dishes=data.lines.map(([key,n])=>{
  const dish=item(key)
  return n+' × '+dish.name+' — ₹'+n*dish.price
 })
 const message=['Hi Chakhna! Can you confirm this '+data.mode.toLowerCase()+' order?',...dishes,'Item total: ₹'+data.total].join('\n')
 chat.href='https://wa.me/919470049202?text='+encodeURIComponent(message)
 info.textContent='Kitchen offline. No order placed. Your cart is saved.'
 offline.showModal()
 handoff.textContent='Opening WhatsApp in 3 seconds. You’ll review the draft before sending.'
 redirectTimer=setTimeout(()=>{
  stopRedirect()
  if(offline.open&&!document.hidden)chat.click()
 },3000)
}
document.querySelector('#callOutlet').onclick=chat.onclick=stopRedirect
document.querySelector('#stay').onclick=()=>{stopRedirect();offline.close()}
offline.onclose=stopRedirect
window.addEventListener('pagehide',stopRedirect)
form.onsubmit=async e=>{
 e.preventDefault()
 if(placing||send.disabled)return
 placing=send.disabled=true
 info.textContent='Sending to the kitchen…'
 try{
  const data={contact:fields.customer.value,phone:fields.mobile.value,mode:fields.mode.selectedIndex?'Delivery':'Pickup',address:fields.address.required?fields.address.value:'',notes:fields.notes.value,lines:[...cart],total}
  const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(data))))).join('-')
  const last=JSON.parse(sessionStorage.getItem('pending-order')||'null')
  const id=last?.hash===hash?last.id:crypto.randomUUID()
  sessionStorage.setItem('pending-order',JSON.stringify({hash,id}))
  const response=await fetch('/api/auth/checkout',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...data,id})})
  const result=await response.json()
  if(response.status===401){signIn();return}
  if(response.status===503&&result.code==='KITCHEN_OFFLINE'){offerContact(data);return}
  if(!response.ok){info.textContent=result.message||'Please retry shortly.';return}
  if(result.id!==id)throw Error()
  cart.clear()
  sessionStorage.removeItem(basketKey)
  sessionStorage.removeItem('pending-order')
  location.replace('track.html?id='+id)
 }catch{info.textContent='Could not confirm. Check My account before retrying.'}
 finally{placing=send.disabled=false}
}

init()
window.onpageshow=e=>{if(e.persisted&&!offline.open)location.reload()}
