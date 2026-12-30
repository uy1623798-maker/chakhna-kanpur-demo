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
  if(!response.ok) throw Error(result.message || 'Please try again later.')
  return result
}
async function run(action,body){
  submit.disabled=toggle.disabled=logout.disabled=true
  statusLine.textContent='Please wait…'
  try{
    const {customer,confirm}=await request(action,body)
    form.reset()
    form.hidden=!!customer
    profile.hidden=!customer
    mode(false)
    if(customer){
      title.textContent='Welcome, '+customer.name
      statusLine.textContent=customer.email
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
