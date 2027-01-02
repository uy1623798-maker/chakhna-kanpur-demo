import {createHash} from 'node:crypto'
import {z} from 'zod'
import {pool} from './pool.mjs'
import {asStaff} from './onboard.mjs'
let database
const isId=z.string().uuid()
export function scopedPos(legacy){
 return async(req,res,next)=>{
  const outlet=req.get('X-Outlet')
  const token=req.headers.cookie?.split(/; */).find(c=>c.startsWith('__Host-restomaxim='))?.split('=')[1]
  // Legacy access keys are restricted to the original storefront.
  if(!outlet&&!token)return legacy(req,res,async()=>{
   const db=database??=pool()
   const check=await db.query(`SELECT 1 FROM resto.storefront f
    JOIN resto.restaurants r ON r.id=f.restaurant_id
    JOIN resto.outlets o ON o.restaurant_id=r.id AND o.id=f.outlet_id
    WHERE r.active AND o.active`)
   if(!check.rowCount)return res.sendStatus(403)
   next()
  })
  if(!token)return res.sendStatus(401)
  if(!isId.safeParse(outlet).success)return res.sendStatus(403)
  const db=database??=pool()
  const {rows:[scope]}=await db.query(`
    SELECT l.id actor,r.id restaurant,o.id outlet,r.name brand,o.name,
      EXISTS(SELECT FROM resto.storefront f WHERE f.restaurant_id=r.id AND f.outlet_id=o.id) storefront
    FROM resto.sessions s JOIN resto.logins l ON l.id=s.login_id
    JOIN resto.memberships m ON m.principal_id=l.id
    JOIN resto.restaurants r ON r.id=m.restaurant_id
    JOIN resto.outlets o ON o.restaurant_id=r.id
    WHERE s.digest=$1 AND s.expires_at>now() AND l.active AND l.kind='owner'
      AND m.role='owner' AND r.active AND o.active AND o.id=$2`,
    [createHash('sha256').update(token).digest('hex'),outlet])
  if(!scope)return res.sendStatus(403)
  res.locals.outlet=scope
  if(req.path==='/state'||scope.storefront)return next()
  // No other outlet is connected to the Chakhna customer website.
  if(req.path==='/heartbeat')return res.json({ok:true,storefront:false})
  if(req.path==='/website-orders')return req.method==='GET'?res.json([]):res.sendStatus(403)
  if(req.path==='/channels'){
   if(req.query.view==='loyalty')return res.json([])
   if(['customers','retention'].includes(req.query.view))return res.json({customers:[]})
   return res.json({open:[],history:[],sales:[],at:Date.now()})
  }
  return res.sendStatus(403)
 }
}
async function scopedQuery(scope,sql,args){
 const c=await database.connect()
 try{return (await asStaff(c,scope.actor,client=>client.query(sql,[scope.restaurant,scope.outlet,...args]))).rows}
 finally{c.release()}
}
export async function loadBranch(scope,version,res){
 const [row]=await scopedQuery(scope,'SELECT * FROM resto.read_pos($1,$2,$3)',[Number.isInteger(version)&&version>0&&version<=2147483647?version:null])
 if(row?.version===version)return res.status(204).end()
 const info={outlet_id:scope.outlet,name:scope.name,restaurantName:scope.brand,storefront:scope.storefront}
 res.json(row?{...row.body,...info,version:row.version}:{...info,initialize:true,version:0})
}
export async function saveBranch(scope,body,res){
 const [row]=await scopedQuery(scope,'SELECT resto.save_pos($1,$2,$3,$4) AS version',[body.version,JSON.stringify(body)])
 if(!row?.version)return res.sendStatus(409)
 res.json(row)
}
