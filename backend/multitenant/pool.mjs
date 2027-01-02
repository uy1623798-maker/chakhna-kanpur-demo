import pg from 'pg'
import {readFileSync} from 'node:fs'
export function pool(){
 const url=new URL(process.env.DATABASE_URL.trim())
 url.searchParams.delete('sslmode')
 return new pg.Pool({connectionString:url.href,max:2,connectionTimeoutMillis:8000,ssl:{ca:readFileSync(new URL('../supabase-ca.crt',import.meta.url),'utf8'),rejectUnauthorized:true}})
}
