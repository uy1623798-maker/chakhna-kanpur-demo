const form=document.querySelector('form')
const statusLine=document.querySelector('[role=status]')
const title=document.querySelector('h1')
const profile=document.querySelector('#profile')
const [submit,toggle]=form.querySelectorAll('button')
const logout=document.querySelector('#logout')
const fields=form.elements
let signup=false,busy=false,revision=0
const hint=document.querySelector('#googleNotice')
const errorBox=document.querySelector('#authError')
function explain(message=''){
  errorBox.textContent=message
  errorBox.hidden=!message
}
function validate(field){
  const value=field.value.trim()
  let issue=''
  if(field===fields.identifier){
    if(!value)issue=signup?'Choose a username.':'Enter your username or verified email.'
    else if(value.includes('@')){
      if(signup)issue='Use a username without @. For email signup, choose Google.'
      else if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(value))issue='Enter a complete email, like name@example.com.'
    }else if(!/^[a-z0-9_]{3,30}$/i.test(value))issue='Use 3–30 letters, numbers or underscores. No spaces.'
  }else if(!field.value)issue='Enter your password.'
  else if(field.value.length<8)issue='Use at least 8 characters. You entered '+field.value.length+'.'
  field.setAttribute('aria-invalid',String(!!issue))
  document.querySelector(field===fields.identifier?'#identityError':'#passwordError').textContent=issue
  return !issue
}
form.oninput=e=>{
  explain()
  if(e.target.getAttribute('aria-invalid')==='true')validate(e.target)
}
function mode(create){
  explain()
  for(const field of [fields.identifier,fields.password])field.removeAttribute('aria-invalid')
  document.querySelector('#identityError').textContent=''
  document.querySelector('#passwordError').textContent=''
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
toggle.onclick=()=>{mode(!signup);fields.identifier.focus()}
async function request(action,body){
  const signal=AbortSignal.timeout(15000)
  let response
  try{
    response=await fetch('/api/auth/'+action,body?{
      signal,method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)
    }:{signal,cache:'no-store'})
  }catch{
    if(signal.aborted)throw Error(action==='signup'?'Signup took too long. Try signing in with the same username before creating another account.':'The request timed out. Check your connection and retry.')
    throw Error('Cannot reach Chakhna. Check your internet connection and retry.')
  }
  if(response.status===204)return {}
  const result=await response.json().catch(()=>null)
  if(!response.ok||!result){
    const seconds=Number(response.headers.get('retry-after'))
    let message=result?.message||'The account service is unavailable. Please try again shortly.'
    if(response.status===429)message=seconds>0?'Too many attempts. Try again in '+seconds+' seconds.':'Too many attempts. Wait a minute and retry.'
    if(response.status===403)message='This sign-in request was blocked. Reload the Chakhna page and try again.'
    if(response.status===401&&action==='profile')message='Your session expired or cookies are blocked. Allow cookies and sign in again.'
    throw Object.assign(Error(message),{status:response.status})
  }
  return result
}
async function run(action,body){
  const checking=action==='me'
  if(busy)return
  const current=++revision
  if(!checking){
    statusLine.textContent=''
    busy=true
    explain()
    submit.disabled=toggle.disabled=logout.disabled=true
    document.querySelector('#quick').inert=true
    submit.textContent=action==='signup'?'Creating account…':'Signing in…'
    if(action==='logout')logout.textContent='Signing out…'
  }
  try{
    const {customer}=await request(action,body)
    if(current!==revision)return
    if(checking&&!customer&&!form.hidden)return
    form.reset()
    details.hidden=true
    form.hidden=!!customer
    profile.hidden=!customer
    mode(false)
    if(!customer&&action==='logout')loadGoogle()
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
    if(current!==revision)return
    if(checking&&!form.hidden){statusLine.textContent='Session check failed. '+error.message;return}
    if(!form.hidden){
      explain(error.message)
      if(error.status===409)fields.identifier.focus()
      if(action==='google')loadGoogle()
    }else statusLine.textContent=error.message
  }finally{
    if(current===revision){
      busy=false
      submit.disabled=toggle.disabled=logout.disabled=false
      document.querySelector('#quick').inert=false
      submit.textContent=signup?'Create account':'Sign in'
      logout.textContent='Sign out'
    }
  }
}
form.onsubmit=e=>{
  e.preventDefault()
  if(busy)return
  const invalid=[fields.identifier,fields.password].filter(field=>!validate(field))
  if(invalid.length){invalid[0].focus();return}
  const identifier=fields.identifier.value.trim()
  const field=!signup&&identifier.includes('@')?'email':'username'
  run(signup?'signup':'login',{[field]:identifier,password:fields.password.value})
}
logout.onclick=()=>run('logout',{})
if(location.hash && location.hash!=="#orders") history.replaceState(null,'',location.pathname+location.search)
window.onpageshow=e=>{if(e.persisted)location.reload()}
let sdk
async function loadGoogle(){
 const quick=document.querySelector('#quick')
 quick.hidden=true
 hint.textContent='Loading Google sign-in…'
 try{
  sdk??=new Promise((resolve,reject)=>{
    const script=document.createElement('script')
    script.src='https://accounts.google.com/gsi/client'
    script.onload=resolve
    script.onerror=reject
    document.head.append(script)
  })
  const [{nonce,clientId}]=await Promise.race([Promise.all([request('google-start'),sdk]),new Promise((_,reject)=>setTimeout(reject,10000))])
  google.accounts.id.initialize({client_id:clientId,nonce,auto_select:false,callback:({credential})=>run('google',{credential})})
  const mount=document.querySelector('#google')
  mount.replaceChildren()
  hint.textContent=''
  quick.hidden=false
  google.accounts.id.renderButton(mount,{type:'standard',size:'large',text:'continue_with',shape:'pill',width:Math.min(380,form.clientWidth)})
 }catch{quick.hidden=true;hint.textContent='Google could not load. Use your username or refresh to try Google again.'}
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


loadGoogle()
run('me')
