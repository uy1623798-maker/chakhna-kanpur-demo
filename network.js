const $=s=>document.querySelector(s)

let admin=false
async function api(body,path='network'){
 const res=await fetch('/api/auth/'+path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)})
 const data=await res.json().catch(()=>({}))
 if(res.status===401)showLogin()
 if(!res.ok)throw Error(data.message||'Connection failed. Try again.')
 return data
}
function showLogin(){
 $('main').hidden=$('#logout').hidden=true
 $('#auth').hidden=false
 $('#role').textContent='Restaurant portal'
 restaurants=[]
 current=null
 $('#details').replaceChildren()
 $('#list').replaceChildren()
 $('#stats').replaceChildren()
 document.querySelectorAll('dialog').forEach(d=>d.close())
 $('#issued pre').textContent=''
}
$('#issued button').onclick=()=>$('#issued').close()
$('#issued').onclose=()=>$('#issued pre').textContent=''
$('#logout').onclick=async()=>{
 try{await api({action:'logout'});location.reload()}catch(e){$('#notice').textContent=e.message}
}
$('#login').onsubmit=async e=>{
 e.preventDefault()
 $('#login button').disabled=true
 $('#message').textContent=''
 try{
  await api(Object.fromEntries(new FormData(e.target)),'network-login')
  e.target.reset()
  await load()
 }catch(e){$('#message').textContent=e.message}
 finally{$('#login button').disabled=false}
}
let restaurants=[],current,editing
const dialog=$('dialog'), form=$('dialog form'), fields=form.elements
function add(parent,tag,text='',click){
 const el=document.createElement(tag)
 el.textContent=text
 if(click)el.onclick=click
 parent.append(el)
 return el
}
function render(){
 const all=restaurants.flatMap(r=>r.branches)
 $('#stats').replaceChildren()
 for(const [label,n] of [['Restaurants',restaurants.length],['Active branches',all.filter(b=>b.active).length],['Paused branches',all.filter(b=>!b.active).length]])
  add(add($('#stats'),'section',label),'b',n)
 const list=$('#list'),details=$('#details')
 list.replaceChildren()
 details.replaceChildren()
 const matches=restaurants.filter(r=>(r.name+' '+r.slug).toLowerCase().includes($('#search').value.trim().toLowerCase()))
 current=matches.find(r=>r.id===current?.id)||matches[0]
 for(const r of matches){
  const btn=add(list,'button',r.name,()=>{current=r;render()})
  add(btn,'p',r.slug+' · '+r.branches.length+' branches')
  if(current===r)btn.className='selected'
 }
 if(!current)return add(details,'p',restaurants.length?'No matching restaurants.':'No restaurants assigned.')
 const row=add(details,'div')
 row.className='row'
 add(row,'h2',current.name)
 if(admin)add(row,'button','＋ Add branch',()=>openForm('add'))
 for(const b of current.branches){
  const line=add(details,'article'),info=add(line,'div')
  add(info,'b',b.name)
  add(info,'p',[b.code,b.address].filter(Boolean).join(' · '))
  add(line,'em',b.active?'Active':'Paused').className=b.active?'':'paused'
  if(!admin&&b.active)add(line,'button','Open POS →',()=>location.assign('/pos/?branch='+encodeURIComponent(b.id))).className='primary'
  if(admin)add(line,'button','Edit',()=>openForm('edit',b))
 }
}
async function load(){
 try{
  const data=await api({action:'list'})
  restaurants=data.restaurants
  admin=data.kind==='admin'
  $('#role').textContent=admin?'Super admin':'Restaurant owner'
  $('#create').hidden=!admin
  $('#intro').textContent=admin?'Manage restaurants and branches.':'Choose an active branch to open its POS.'
  $('#auth').hidden=true
  $('main').hidden=$('#logout').hidden=false
  render()
 }catch(e){showLogin();$('#message').textContent=e.message}
}
function openForm(mode,b={}){
 editing={mode,b}
 form.reset()
 $('fieldset').hidden=$('fieldset').disabled=mode!=='new'
 fields.status.parentElement.hidden=mode==='new'
 $('#title').textContent=mode==='new'?'Restaurant & first branch':mode==='add'?'Add branch':'Edit branch'
 for(const k of ['code','address'])fields[k].value=b[k]||''
 fields.branch.value=b.name||''
 fields.status.value=b.active===false?'Paused':'Active'
 $('#error').textContent=''
 dialog.showModal()
}
$('#cancel').onclick=()=>dialog.close()
$('#create').onclick=()=>openForm('new')
$('#search').oninput=render
form.onsubmit=async e=>{
 e.preventDefault()
 const {mode,b}=editing
 const branch={name:fields.branch.value,code:fields.code.value,address:fields.address.value}
 $('#save').disabled=true
 $('#notice').textContent=''
 try{
  branch.active=fields.status.value==='Active'
  const result=await api({action:mode==='new'?'create':mode,rid:current?.id,bid:b.id,branch,email:fields.email.value,name:fields.restaurant.value,slug:fields.slug.value})
  dialog.close()
  if(mode==='new'){
   current=result
   $('#issued pre').textContent=fields.email.value+'\n'+result.password
   $('#issued').showModal()
  }
  $('#search').value=''
  $('#notice').textContent='Changes saved.'
  await load()
 }catch(e){$('#error').textContent=e.message}
 finally{$('#save').disabled=false}
}
load()
