const $=s=>document.querySelector(s)
if(location.hash){
 sessionStorage.admin=location.hash.slice(1)
 history.replaceState(null,'','/')
}
let restaurants=[],current,editing
const dialog=$('dialog'), form=$('form'), fields=form.elements
async function api(path='',method='GET',body){
 const res=await fetch('/restaurants'+path,{method,headers:{Authorization:'Bearer '+sessionStorage.admin,'Content-Type':'application/json'},body:JSON.stringify(body)})
 if(res.status===401)throw Error('Open the private Open.html shortcut to sign in.')
 if(!res.ok)throw Error(await res.text())
 return res.json()
}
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
 if(!current)return add(details,'p',restaurants.length?'No matching restaurants.':'Add your first restaurant and its main branch to get started.')
 const row=add(details,'div')
 row.className='row'
 add(row,'h2',current.name)
 add(row,'button','＋ Add branch',()=>openForm('add'))
 for(const b of current.branches){
  const line=add(details,'article'),info=add(line,'div')
  add(info,'b',b.name)
  add(info,'p',[b.code,b.address].filter(Boolean).join(' · '))
  add(line,'em',b.active?'Active':'Paused').className=b.active?'':'paused'
  add(line,'button','Edit',()=>openForm('edit',b))
 }
}
async function load(){
 try{restaurants=await api();render()}
 catch(e){$('#notice').textContent=e.message}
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
  if(mode==='new')current=await api('','POST',{name:fields.restaurant.value,slug:fields.slug.value,branch})
  else{
   const result=await api('/'+current.id+'/branches'+(b.id?'/'+b.id:''),b.id?'PUT':'POST',{...branch,active:fields.status.value==='Active'})
   if(!result)throw Error('Branch unavailable. Refresh and try again.')
  }
  dialog.close()
  $('#search').value=''
  $('#notice').textContent='Saved locally.'
  await load()
 }catch(e){$('#error').textContent=e.message}
 finally{$('#save').disabled=false}
}
load()
