import {z} from 'zod'
import {rateLimit} from 'express-rate-limit'
import {createHash} from 'node:crypto'
import {matches,hash,secret} from './passwords.mjs'
import {pool} from './pool.mjs'
import {asStaff} from './onboard.mjs'
const email=z.string().trim().toLowerCase().email().max(254)
const name=z.string().trim().min(1).max(120)
const code=z.string().trim().toLowerCase().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/).max(64)
const branch=z.object({name,code,address:z.string().trim().max(500),active:z.boolean()})
const digest=t=>createHash('sha256').update(t).digest('hex')
const cookie='__Host-restomaxim'
const options={path:'/',secure:true,httpOnly:true,sameSite:'strict'}
let database
export function network(api){
 const limit=rateLimit({windowMs:60000,limit:15,validate:false,message:{message:'Please retry in a minute.'}})
 api.post('/network-login',limit,async(req,res)=>{
  const credentials=z.object({email,password:z.string().min(1).max(128),kind:z.enum(['admin','owner'])}).safeParse(req.body)
  if(!credentials.success)return res.status(400).json({message:'Enter your email, role and password.'})
  const {email:address,password,kind}=credentials.data
  const db=database??=pool()
  const {rows:[user]}=await db.query('SELECT id,password_hash FROM resto.logins WHERE active AND email=$1 AND kind=$2',[address,kind])
  if(!await matches(password,user?.password_hash))return res.status(401).json({message:'Check your role, email and password.'})
  const token=secret()
  await db.query("WITH expired AS (DELETE FROM resto.sessions WHERE expires_at<=now()) INSERT INTO resto.sessions VALUES($1,$2,now()+interval '8 hours')",[digest(token),user.id])
  res.clearCookie("__Host-chakhna-pos",options)
  res.cookie(cookie,token,{...options,maxAge:28800000}).json({ok:true})
 })
 api.post('/network',async(req,res)=>{
  const token=req.headers.cookie?.split(/; */).find(v=>v.startsWith(cookie+'='))?.slice(cookie.length+1)
  const deny=()=>res.status(401).json({message:'Sign in to continue.'})
  if(!token)return deny()
  const db=database??=pool()
  const {action}=req.body
  if(action==='logout'){
   await db.query('DELETE FROM resto.sessions WHERE digest=$1',[digest(token)])
   return res.clearCookie(cookie,options).json({ok:true})
  }
  const c=await db.connect()
  try{
   const {rows:[user]}=await c.query('SELECT l.kind,l.id FROM resto.sessions s JOIN resto.logins l ON l.id=s.login_id WHERE s.digest=$1 AND s.expires_at>now() AND l.active',[digest(token)])
   if(!user)return deny()
   if(action==='list'){
    const read=async client=>(await client.query(`SELECT r.id,r.name,r.slug,
     coalesce(json_agg(o ORDER BY o.name) FILTER (WHERE o.id IS NOT NULL),'[]') branches
     FROM resto.restaurants r LEFT JOIN resto.outlets o ON o.restaurant_id=r.id
     WHERE $1::boolean OR EXISTS(SELECT 1 FROM resto.memberships m WHERE m.restaurant_id=r.id AND m.principal_id=$2 AND m.role='owner')
     GROUP BY r.id ORDER BY r.created_at DESC`,[user.kind==='admin',user.id])).rows
    return res.json({kind:user.kind,restaurants:user.kind==='admin'?await read(c):await asStaff(c,user.id,read)})
   }
   if(user.kind!=='admin')return res.status(403).json({message:'Super admin access required.'})
   const b=branch.parse(req.body.branch)
   if(action==='create'){
    const data=z.object({email,slug:code,name}).parse(req.body)
    const password=secret(),encoded=await hash(password)
    await c.query('BEGIN')
    const {rows:[owner]}=await c.query("INSERT INTO resto.logins(email,kind,password_hash) VALUES ($1,'owner',$2) RETURNING id",[data.email,encoded])
    const {rows:[r]}=await c.query('INSERT INTO resto.restaurants(name,slug) VALUES ($1,$2) RETURNING id',[data.name,data.slug])
    await c.query("INSERT INTO resto.memberships(restaurant_id,principal_id,role) VALUES ($1,$2,'owner')",[r.id,owner.id])
    await c.query('INSERT INTO resto.outlets(restaurant_id,name,code,address) VALUES ($1,$2,$3,$4)',[r.id,b.name,b.code,b.address])
    await c.query('COMMIT')
    return res.json({id:r.id,password})
   }
   const values=[z.string().uuid().parse(req.body.rid),b.name,b.code,b.address,b.active]
   if(action==='edit'){
    const result=await c.query('UPDATE resto.outlets SET name=$2,code=$3,address=$4,active=$5 WHERE restaurant_id=$1 AND id=$6',[...values,z.string().uuid().parse(req.body.bid)])
    if(!result.rowCount)return res.status(404).json({message:'Branch unavailable.'})
   }else if(action==='add')await c.query('INSERT INTO resto.outlets(restaurant_id,name,code,address,active) VALUES ($1,$2,$3,$4,$5)',values)
   else return res.sendStatus(400)
   res.json({ok:true})
  }catch(e){
   await c.query('ROLLBACK')
   if(e.code==='23505')return res.status(409).json({message:'This owner email or code is already registered.'})
   if(e instanceof z.ZodError)return res.status(400).json({message:'Check your fields. Codes accept letters, digits and single hyphens.'})
   throw e
  }finally{c.release()}
 })
}
