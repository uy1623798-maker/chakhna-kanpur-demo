import express from 'express'
import {PGlite} from '@electric-sql/pglite'
import {readFile,writeFile,mkdir} from 'node:fs/promises'
import {randomBytes,randomUUID} from 'node:crypto'
import {homedir} from 'node:os'
import {join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {z} from 'zod'
import {onboard} from './onboard.mjs'

const host='127.0.0.1:8791'
const id=z.string().uuid()
const name=z.string().trim().min(1).max(120)
const branch=z.object({code:z.string().trim().toLowerCase().max(64).regex(/^[a-z0-9]+(-[a-z0-9]+)*$/),name,address:z.string().trim().max(500),active:z.boolean()}).strict()
export function dashboard(db,key){
 const app=express()
 let queue=Promise.resolve()
 app.use((req,res,next)=>{
  res.set({'Cache-Control':'no-store','Content-Security-Policy':"default-src 'self'; style-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'"})
  if(req.headers.host!==host || (req.headers.origin && req.headers.origin!=='http://'+host))return res.sendStatus(403)
  next()
 })
 for(const file of ['admin.html','admin.js']){
  app.get(file.endsWith('html')?'/':'/admin.js',async(req,res)=>res.type(file.split('.')[1]).send(await readFile(new URL(file,import.meta.url))))
 }
 app.use((req,res,next)=>req.headers.authorization==='Bearer '+key?next():res.sendStatus(401),express.json({limit:'8kb'}))
 function route(method,path,fn){
  app[method](path,(req,res)=>{
   queue=queue.then(()=>fn(req)).then(data=>res.json(data)).catch(e=>{
    if(e.code==='23505')return res.status(409).send('This code is already in use. Choose another.')
    if(e instanceof z.ZodError)return res.status(400).send('Check the fields. Use letters, numbers and single hyphens for codes.')
    res.status(500).send('Database error. Refresh before retrying.')
   })
  })
 }
 route('get','/restaurants',async()=> (await db.query(`SELECT r.id,r.name,r.slug,
 coalesce(json_agg(o ORDER BY o.name) FILTER (WHERE o.id IS NOT NULL),'[]') branches
 FROM resto.restaurants r LEFT JOIN resto.outlets o ON r.id=o.restaurant_id
 GROUP BY r.id ORDER BY r.created_at DESC`)).rows)
 route('post','/restaurants',({body})=>onboard(db,{name:body.name,slug:body.slug,
 // Local sandbox only. No real login or invitation is granted.
 ownerId:randomUUID(),outlets:[body.branch]}))
 route('post','/restaurants/:rid/branches',async({body,params})=>{
  const b=branch.parse(body)
  return (await db.query('INSERT INTO resto.outlets(restaurant_id,name,code,address,active) VALUES ($1,$2,$3,$4,$5) RETURNING id',[id.parse(params.rid),b.name,b.code,b.address,b.active])).rows[0]
 })
 route('put','/restaurants/:rid/branches/:bid',async({body,params})=>{
  const b=branch.parse(body)
  return (await db.query('UPDATE resto.outlets SET name=$3,code=$4,address=$5,active=$6 WHERE restaurant_id=$1 AND id=$2 RETURNING id',[id.parse(params.rid),id.parse(params.bid),b.name,b.code,b.address,b.active])).rows[0]??null
 })
 return app
}
if(import.meta.url===pathToFileURL(process.argv[1]).href){
 const dir=join(homedir(),'.restomaxim-local')
 await mkdir(dir,{recursive:true,mode:0o700})
 const db=new PGlite(join(dir,'database'))
 if(!(await db.query("SELECT to_regclass('resto.restaurants') AS t")).rows[0].t)
  await db.exec(await readFile(new URL('schema.sql',import.meta.url),'utf8'))
 const key=randomBytes(32).toString('hex')
 dashboard(db,key).listen(8791,'127.0.0.1',async()=>{
  const file=join(dir,'Open.html')
  await writeFile(file,'<script>location.replace("http://'+host+'/#'+key+'")</script>',{mode:0o600})
  console.log('Open private shortcut',file)
 })
}
