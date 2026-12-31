import 'dotenv/config'
import {readFileSync} from 'node:fs'
import {PrismaClient} from '@prisma/client'
import {PrismaPg} from '@prisma/adapter-pg'
import {buildApp} from './app.mjs'

const SITE_URL=process.env.SITE_URL?.trim()
const DATABASE_URL=process.env.DATABASE_URL?.trim()
const SUPABASE_URL=process.env.SUPABASE_URL?.trim()
const SUPABASE_PUBLISHABLE_KEY=process.env.SUPABASE_PUBLISHABLE_KEY?.trim()
if(!DATABASE_URL || !SUPABASE_PUBLISHABLE_KEY || !SUPABASE_URL?.startsWith('https://') ||
   !SITE_URL || new URL(SITE_URL).origin!==SITE_URL ||
   !(SITE_URL.startsWith('https://') || new URL(SITE_URL).hostname==='localhost'))
  throw Error('Set the database, Supabase and site variables in backend/.env')
const url=new URL(DATABASE_URL)
// pg parses sslmode after the explicit TLS options, replacing the configured CA.
url.searchParams.delete('sslmode')
const ssl={ca:readFileSync(new URL('./supabase-ca.crt',import.meta.url),'utf8'),rejectUnauthorized:true}
export const db=new PrismaClient({adapter:new PrismaPg({connectionString:url.href,ssl,max:3,connectionTimeoutMillis:8000})})
const auth=async()=>{
  const {createClient}=await import('@supabase/supabase-js')
  return createClient(SUPABASE_URL,SUPABASE_PUBLISHABLE_KEY,{
  auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}
}).auth
}
export default buildApp(db,auth,SITE_URL)
