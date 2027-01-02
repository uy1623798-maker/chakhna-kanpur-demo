import assert from 'node:assert/strict'
import {randomUUID} from 'node:crypto'
import {readFile} from 'node:fs/promises'
const origin='https://chakhna-kanpur.vercel.app'
const [,email,,line]=(await readFile(process.argv[2],'utf8')).trim().split(/\r?\n/)
let cookie=''
async function api(path,branch,body){
 const response=await fetch(origin+'/api/'+path,{
  method:body?'POST':'GET',redirect:'error',
  headers:{origin,cookie,'Content-Type':'application/json',...(branch?{'X-Outlet':branch}:{})},
  body:JSON.stringify(body)
 })
 const set=response.headers.get('set-cookie')?.split(/,\s*(?=__Host-)/).find(s=>s.startsWith('__Host-restomaxim='))
 if(set)cookie=set.split(';')[0]
 return response
}
try{
 assert.equal((await api('auth/network-login',null,{email,password:line.split(' ').at(-1),kind:'owner'})).status,200)
 const {restaurants}=await (await api('auth/network',null,{action:'list'})).json()
 const branch=restaurants.find(r=>r.slug==='chakhna').branches.find(b=>b.code==='kalyanpur').id
 const call=async(path,id=branch)=>api('pos/'+path,id)
 const r=await call('state')
 assert.equal(r.status,200)
 const data=await r.json()
 assert.equal(data.outlet_id,branch)
 assert.equal(data.restaurantName,'Chakhna')
 for(const k of ['orders','products','stock','customers','expenses','staff'])assert.ok(Array.isArray(data[k]),k)
 console.log('POS state and module arrays loaded')
 assert.equal((await call('state?version='+data.version)).status,204)
 for(const p of ['channels?view=overview','channels?view=orders','channels?view=customers','channels?view=retention','channels?view=loyalty','website-orders']){
  const response=await call(p)
  assert.equal(response.status,200)
  await response.json()
  console.log(p,'passed')
 }
 const other=randomUUID()
 for(const p of ['state','channels?view=customers','website-orders'])assert.equal((await call(p,other)).status,403)
 assert.equal((await call('state',null)).status,403)
 assert.equal((await api('pos/state',other,{})).status,403)
 assert.equal((await api('pos/website-orders',other,{})).status,403)
 assert.equal((await api('pos/heartbeat',other,{})).status,403)
 console.log('Unassigned or absent outlet refused on all routes')
}finally{if(cookie)await api('auth/network',null,{action:'logout'})}
