import 'dotenv/config'
import {createClient} from '@supabase/supabase-js'
import {PrismaClient} from '@prisma/client'
import {PrismaPg} from '@prisma/adapter-pg'
import {buildApp} from './app.mjs'

const {SITE_URL, DATABASE_URL, SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, PORT=3000}=process.env
if(!DATABASE_URL || !SUPABASE_PUBLISHABLE_KEY || !SUPABASE_URL?.startsWith('https://') ||
   !SITE_URL || new URL(SITE_URL).origin!==SITE_URL ||
   !(SITE_URL.startsWith('https://') || new URL(SITE_URL).hostname==='localhost'))
  throw Error('Set the database, Supabase and site variables in backend/.env')
export const db=new PrismaClient({adapter:new PrismaPg({connectionString:DATABASE_URL,max:3,connectionTimeoutMillis:8000})})
const auth=()=>createClient(SUPABASE_URL,SUPABASE_PUBLISHABLE_KEY,{
  auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}
}).auth
export default buildApp(db,auth,SITE_URL)
