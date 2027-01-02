import {pool} from './pool.mjs'
const p=pool()
try{console.log((await p.query("select current_user,to_regnamespace('resto')::text as existing,rolcreaterole, to_regrole('resto_runtime')::text as runtime from pg_roles where rolname=current_user")).rows)}
catch(e){console.log(e.code,e.message.slice(0,100))}
finally{await p.end()}
