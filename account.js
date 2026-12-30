const form=document.querySelector('form')
const statusLine=document.querySelector('[role=status]')
const title=document.querySelector('h1')
const profile=document.querySelector('#profile')
const [submit,toggle]=form.querySelectorAll('button')
const logout=document.querySelector('#logout')
const fields=form.elements
let signup=false
function mode(create){
  signup=create
  title.textContent=submit.textContent=create?'Create account':'Sign in'
  document.querySelector('#identifierLabel').textContent=create?'Choose a username':'Username or verified email'
  document.querySelector('#signupHint').hidden=!create
  fields.identifier.maxLength=create?30:254
  if(create&&fields.identifier.value.includes('@'))fields.identifier.value=''
  fields.password.autocomplete=create?'new-password':'current-password'
  toggle.textContent=create?'Already registered? Sign in':'Create an account'
  statusLine.textContent=''
}
toggle.onclick=()=>mode(!signup)
async function request(action,body){
  const response=await fetch('/api/auth/'+action,body?{
    method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)
  }:{cache:'no-store'})
  if(response.status===204) return {}
  if(response.status===429) throw Error('Too many attempts. Try Google or wait before trying again.')
  if(!response.headers.get('content-type')?.includes('application/json')) throw Error('Accounts are currently unavailable. Please try again later.')
  const result=await response.json()
  if(!response.ok) throw Object.assign(Error(result.message || 'Please try again later.'),{status:response.status})
  return result
}
async function run(action,body){
  submit.disabled=toggle.disabled=logout.disabled=true
  statusLine.textContent='Please wait…'
  try{
    const {customer}=await request(action,body)
    form.reset()
    details.hidden=true
    form.hidden=!!customer
    profile.hidden=!customer
    mode(false)
    if(!customer)loadGoogle()
    if(customer){
      title.textContent='Welcome, '+customer.name
      statusLine.textContent=customer.email||"@"+customer.username
      if(new URLSearchParams(location.search).get('checkout')==='1'){
        location.replace('checkout.html')
        return
      }
      const ticket=new URLSearchParams(location.search).get('track')
      if(ticket&&/^[a-f0-9-]{36}$/i.test(ticket)){location.replace('track.html?id='+ticket);return}
      render(await request('profile'))
    }
  }catch(error){
    if(action==='me'){form.hidden=false;profile.hidden=true;mode(false);loadGoogle()}
    statusLine.textContent=error.message
  }finally{
    submit.disabled=toggle.disabled=logout.disabled=false
  }
}
form.onsubmit=e=>{
  e.preventDefault()
  const identifier=fields.identifier.value.trim()
  const field=!signup&&identifier.includes('@')?'email':'username'
  run(signup?'signup':'login',{[field]:identifier,password:fields.password.value})
}
logout.onclick=()=>run('logout',{})
if(location.hash && location.hash!=="#orders") history.replaceState(null,'',location.pathname+location.search)
window.onpageshow=()=>run('me')
let sdk
async function loadGoogle(){
 const quick=document.querySelector('#quick')
 quick.hidden=true
 try{
  sdk??=new Promise((resolve,reject)=>{
    const script=document.createElement('script')
    script.src='https://accounts.google.com/gsi/client'
    script.onload=resolve
    script.onerror=reject
    document.head.append(script)
  })
  const [{nonce,clientId}]=await Promise.all([request('google-start'),sdk])
  google.accounts.id.initialize({client_id:clientId,nonce,auto_select:false,callback:({credential})=>run('google',{credential})})
  const mount=document.querySelector('#google')
  mount.replaceChildren()
  quick.hidden=false
  google.accounts.id.renderButton(mount,{type:'standard',size:'large',text:'continue_with',shape:'pill',width:Math.min(380,form.clientWidth)})
 }catch{quick.hidden=true}
}
const details=document.querySelector('#details')
const addresses=document.querySelector('#addresses')
const add=document.querySelector('#add')
const orders=document.querySelector('#orders')
const feedback=details.querySelector('output')
function updateAddresses(){
  add.hidden=addresses.children.length>=5
  Array.from(addresses.children).forEach((row,i)=>{
    row.querySelector('label').firstChild.textContent='Address '+(i+1)
    row.querySelector('button').setAttribute('aria-label','Remove address '+(i+1))
  })
}
function addressRow(value){
  const row=document.createElement('section')
  row.innerHTML='<label>Address<textarea name="address" rows="3" required minlength="5" maxlength="250" autocomplete="street-address"></textarea></label><button class="secondary" type="button">Remove</button>'
  const input=row.querySelector('textarea')
  input.value=value
  row.querySelector('button').onclick=()=>{
    row.remove()
    updateAddresses()
    feedback.textContent='Save changes to confirm removal.'
  }
  addresses.append(row)
  updateAddresses()
  return input
}
add.onclick=()=>addressRow('').focus()
function render(data){
  details.hidden=false
  details.elements.fullName.value=data.name
  details.elements.mobile.value=data.mobile
  addresses.replaceChildren()
  data.addresses.forEach(addressRow)
  updateAddresses()
  feedback.textContent=''
  showOrders(data.orders)
  if(location.hash==='#orders')orders.scrollIntoView({block:'center'})
}
function showOrders(rows){
  const live=rows.some(o=>!['Completed','Cancelled','Declined'].includes(o.status))
  orders.textContent=rows.length?(live?'Live updates · every 6 seconds':'Recent orders'):'No orders yet. Your orders will appear here.'
  for(const order of rows){
    const item=document.createElement('p')
    const heading=document.createElement('strong')
    heading.textContent='#'+order.id.slice(0,8).toUpperCase()+' · '+order.status
    const date=new Date(order.createdAt).toLocaleString('en-IN',{dateStyle:'medium',timeStyle:'short',timeZone:'Asia/Kolkata'})
    item.append(heading,'\n'+date+' · '+(order.mode||'')+' · ₹'+(order.totalPaise/100).toFixed(2)+'\n'+order.summary)
    const link=document.createElement('a')
    link.href='track.html?id='+order.id
    link.textContent=['Completed','Cancelled','Declined'].includes(order.status)?'View details →':'Track live →'
    item.append(link)
    orders.append(item)
  }
  clearTimeout(timer)
  if(live)timer=setTimeout(refresh,6000)
}
let timer
async function refresh(){
 if(details.hidden||document.hidden)return
 try{
   const rows=await request('history')
   if(!details.hidden)showOrders(rows)
 }catch(error){
   if(error.status===401)return run('me')
   orders.firstChild.textContent='Connection lost · retrying…'
   timer=setTimeout(refresh,6000)
 }
}
document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh()})
details.onsubmit=async e=>{
  e.preventDefault()
  const data=new FormData(details)
  const save=details.querySelector('button:not([type])')
  save.disabled=logout.disabled=true
  feedback.textContent='Saving…'
  try{
    const result=await request('profile',{name:data.get('fullName'),mobile:data.get('mobile'),addresses:data.getAll('address')})
    title.textContent='Welcome, '+result.name
    feedback.textContent='Changes saved.'
  }catch(error){
    feedback.textContent=error.message
    if(error.status===401)await run('me')
  }finally{save.disabled=logout.disabled=false}
}

