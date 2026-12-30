import {OAuth2Client} from 'google-auth-library'
import {randomUUID} from 'node:crypto'
const google=new OAuth2Client()
const audience='1020542622443-nrtmrlskb6h2teoo7diilvqq26snpnj6.apps.googleusercontent.com'
async function verifyGoogle(idToken){
  return (await google.verifyIdToken({idToken,audience})).getPayload()
}
import {connectOrders} from './orders.mjs'
import express from 'express'
import helmet from 'helmet'
import {rateLimit} from 'express-rate-limit'
import {z} from 'zod'
import {randomBytes, createHash} from 'node:crypto'
import {fileURLToPath} from 'node:url'

const credentials = z.object({
  email: z.string().trim().email().max(254),
  password: z.string().min(8).max(128)
})
const signup = credentials.extend({name:z.string().trim().min(1).max(80)})
const digest = value => createHash('sha256').update(value).digest('hex')
const profile = {email:true,name:true}

export function buildApp(db, auth, origin, verify=verifyGoogle) {
  const app = express()
  const secure = origin.startsWith('https://')
  const key = secure ? '__Host-chakhna' : 'chakhna'
  const cookie = {httpOnly:true,secure,sameSite:'lax',path:'/'}
  const api = express.Router()
  app.disable('x-powered-by')
  app.use('/api/auth',api)
  api.use(helmet(), (req,res,next)=>{
    res.set('Cache-Control','no-store')
    if(req.method==='POST' && (req.get('origin')!==origin || !req.is('application/json'))) return res.sendStatus(403)
    const token = req.headers.cookie?.split(/; */).find(c=>c.startsWith(key+'='))?.slice(key.length+1)
    if(token) res.locals.digest=digest(token)
    next()
  }, express.json({limit:'4kb'}))
  connectOrders(api,db)
  api.get('/me',async(req,res)=>{
    const session = res.locals.digest && await db.customerSession.findUnique({
      where:{digest:res.locals.digest},include:{customer:{select:profile}}
    })
    res.json({customer:session?.expiresAt>new Date()?session.customer:null})
  })
  const details=z.object({
    name:z.string().trim().min(1).max(80),
    mobile:z.string().trim().regex(/^(?:[6-9][0-9]{9})?$/),
    addresses:z.array(z.string().trim().min(5).max(250)).max(5)
  }).strict()
  api.all('/profile',async(req,res)=>{
    if(!['POST','GET'].includes(req.method))return res.sendStatus(405)
    const session=res.locals.digest && await db.customerSession.findUnique({
      where:{digest:res.locals.digest},select:{customerId:true,expiresAt:true}
    })
    if(!session || session.expiresAt<=new Date())return res.status(401).json({message:'Please sign in again.'})
    const where={id:session.customerId}
    const select={name:true,mobile:true,addresses:true,orders:{
      orderBy:{createdAt:'desc'},take:50,select:{id:true,createdAt:true,mode:true,summary:true,status:true,totalPaise:true}
    }}
    if(req.method==='GET')return res.json(await db.customer.findUniqueOrThrow({where,select}))
    const data=details.safeParse(req.body)
    if(!data.success)return res.status(400).json({message:'Check your name, 10-digit Indian mobile number and delivery addresses.'})
    res.json(await db.customer.update({where,data:data.data,select}))
  })
  api.post('/logout',async(req,res)=>{
    if(res.locals.digest) await db.customerSession.deleteMany({where:{digest:res.locals.digest}})
    res.clearCookie(key,cookie).sendStatus(204)
  })
  const nonceKey=key+'-nonce'
  api.get('/google-start',(req,res)=>{
    const nonce=randomBytes(32).toString('hex')
    res.cookie(nonceKey,nonce,{...cookie,maxAge:600000}).json({nonce,clientId:audience})
  })
  api.post('/google',rateLimit({limit:30,windowMs:60000}),async(req,res)=>{
    const nonce=req.headers.cookie?.split(/; */).find(c=>c.startsWith(nonceKey+'='))?.slice(nonceKey.length+1)
    const credential=req.body?.credential
    const reject=()=>res.status(401).json({message:'Google sign-in expired. Refresh this page and try again.'})
    if(!nonce||typeof credential!=='string'||!credential)return reject()
    const claims=await verify(credential).catch(()=>null)
    if(!claims?.sub||!claims.email_verified||!claims.email||claims.nonce!==nonce)return reject()
    res.clearCookie(nonceKey,cookie)
    const token=randomBytes(32).toString('hex')
    const expiresAt=new Date(Date.now()+3600000)
    const customer=await db.$transaction(async tx=>{
      const saved=await tx.customer.upsert({
        where:{googleSub:claims.sub},
        create:{id:randomUUID(),googleSub:claims.sub,email:claims.email,name:claims.name?.trim().slice(0,80)||'Customer'},
        update:{email:claims.email},select:{...profile,id:true}
      })
      if(res.locals.digest)await tx.customerSession.deleteMany({where:{digest:res.locals.digest}})
      await tx.customerSession.create({data:{digest:digest(token),customerId:saved.id,expiresAt}})
      return {email:saved.email,name:saved.name}
    })
    res.cookie(key,token,{...cookie,expires:expiresAt}).json({customer})
  })
  api.post(['/signup','/login'],rateLimit({limit:12,windowMs:60000}),async(req,res)=>{
    const registering=req.path==='/signup'
    const input=(registering?signup:credentials).safeParse(req.body)
    if(!input.success) return res.status(400).json({message:'Check your details and use an 8–128 character password.'})
    const {name,email,password}=input.data
    const client=auth()
    const {data,error}=registering
      ? await client.signUp({email,password,options:{data:{name},emailRedirectTo:origin+'/account.html'}})
      : await client.signInWithPassword({email,password})
    if(error){
      if(error.status===429) return res.sendStatus(429)
      if(registering && (error.code==='email_address_not_authorized' || error.status>=500))
        return res.status(503).json({message:'Confirmation emails are temporarily unavailable. Please try again later.'})
      if(!error.status || error.status>=500) return res.sendStatus(503)
      return res.status(400).json({message:registering?'Could not register. Try a stronger password or sign in.':'Check your email and password and confirm your email first.'})
    }
    if(!data.session) return res.json({confirm:true})
    const user=data.user
    const fields={email:user.email,name:z.string().trim().min(1).max(80).catch('Customer').parse(user.user_metadata?.name)}
    const token=randomBytes(32).toString('hex')
    const expiresAt=new Date(Math.min(Date.now()+3600000,data.session.expires_at*1000))
    const customer=await db.$transaction(async tx=>{
      await tx.customerSession.deleteMany({where:{OR:[{expiresAt:{lte:new Date()}},...(res.locals.digest?[{digest:res.locals.digest}]:[])]}})
      const saved=await tx.customer.upsert({where:{id:user.id},create:{id:user.id,...fields},update:{email:fields.email},select:profile})
      await tx.customerSession.create({data:{digest:digest(token),customerId:user.id,expiresAt}})
      return saved
    })
    res.cookie(key,token,{...cookie,expires:expiresAt}).json({customer})
  })
  api.use((err,req,res,next)=>res.sendStatus(err.type==='entity.parse.failed'?400:503))
  const files=express.static(fileURLToPath(new URL('../',import.meta.url)))
  app.use((req,res,next)=>req.path==='/' || /^\/[\w.-]+\.(?:html|css|js|webp|jpg|png|mp4|svg|ico|woff2|xml|txt)$/.test(req.path)?files(req,res,next):next())
  return app
}

