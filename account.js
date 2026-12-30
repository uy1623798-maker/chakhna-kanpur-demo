const form=document.querySelector('form')
const statusLine=document.querySelector('[role=status]')
const title=document.querySelector('h1')
const profile=document.querySelector('section div')
const [submit,toggle,logout]=document.querySelectorAll('button')
const fields=form.elements
let signup=false
function mode(create){
  signup=create
  title.textContent=submit.textContent=create?'Create account':'Sign in'
  fields.name.parentElement.hidden=!create
  fields.name.required=create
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
  if(response.status===429) throw Error('Too many attempts. Please try again later.')
  if(!response.headers.get('content-type')?.includes('application/json')) throw Error('Accounts are currently unavailable. Please try again later.')
  const result=await response.json()
  if(!response.ok) throw Object.assign(Error(result.message || 'Please try again later.'),{status:response.status})
  return result
}
async function run(action,body){
  submit.disabled=toggle.disabled=logout.disabled=true
  statusLine.textContent='Please wait…'
  try{
    const {customer,confirm}=await request(action,body)
    form.reset()
    details.hidden=true
    form.hidden=!!customer
    profile.hidden=!customer
    mode(false)
    if(customer){
      title.textContent='Welcome, '+customer.name
      statusLine.textContent=customer.email
      render(await request('profile'))
    }else if(confirm) statusLine.textContent='Check your inbox for a confirmation link, then sign in.'
  }catch(error){
    statusLine.textContent=error.message
  }finally{
    submit.disabled=toggle.disabled=logout.disabled=false
  }
}
form.onsubmit=e=>{
  e.preventDefault()
  run(signup?'signup':'login',Object.fromEntries(new FormData(form)))
}
logout.onclick=()=>run('logout',{})
if(location.hash) history.replaceState(null,'',location.pathname)
window.onpageshow=()=>run('me')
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
  orders.textContent=data.orders.length?'':'No orders yet. Your orders will appear here.'
  for(const order of data.orders){
    const item=document.createElement('p')
    const date=new Date(order.createdAt).toLocaleDateString('en-IN',{dateStyle:'medium',timeZone:'Asia/Kolkata'})
    item.textContent=date+' · '+order.status+' · ₹'+(order.totalPaise/100).toFixed(2)+'\n'+order.summary
    orders.append(item)
  }
}
details.oninput=()=>feedback.textContent='Unsaved changes'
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

