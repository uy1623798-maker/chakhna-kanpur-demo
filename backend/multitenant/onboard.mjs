import {z} from 'zod'
const slug=z.string().trim().toLowerCase().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/).max(64)
const name=z.string().trim().min(1).max(120)
const outlet=z.object({code:slug,name,address:z.string().trim().max(500).default('')}).strict()
const input=z.object({slug,name,ownerId:z.string().uuid(),outlets:z.array(outlet).min(1).max(100)}).strict()

// Only the platform provisioning service may supply this client and verified staff UUID.
export async function onboard(client,params){
 const p=input.parse(params)
 await client.query('BEGIN')
 try{
  const {rows:[restaurant]}=await client.query('INSERT INTO resto.restaurants(slug,name) VALUES ($1,$2) RETURNING id,slug',[p.slug,p.name])
  await client.query("INSERT INTO resto.memberships(restaurant_id,principal_id,role) VALUES ($1,$2,'owner')",[restaurant.id,p.ownerId])
  const outlets=[]
  for(const o of p.outlets){
   const {rows:[record]}=await client.query('INSERT INTO resto.outlets(restaurant_id,code,name,address) VALUES ($1,$2,$3,$4) RETURNING id,code',[restaurant.id,o.code,o.name,o.address])
   outlets.push(record)
  }
  await client.query('COMMIT')
  return {...restaurant,outlets}
 }catch(e){await client.query('ROLLBACK');throw e}
}

// Use one checked-out connection per transaction. Only accept identity from verified server auth.
export async function asStaff(client,principalId,fn){
 z.string().uuid().parse(principalId)
 await client.query('BEGIN')
 try{
  await client.query('SET LOCAL ROLE resto_runtime')
  await client.query("SELECT set_config('resto.actor',$1,true)",[principalId])
  const result=await fn(client)
  await client.query('COMMIT')
  return result
 }catch(e){await client.query('ROLLBACK');throw e}
}
