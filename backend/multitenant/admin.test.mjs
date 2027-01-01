import {dashboard} from './admin.mjs'
import {PGlite} from '@electric-sql/pglite'
import {readFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
import test from 'node:test'
import request from 'supertest'
test('private onboarding, branch management and persistence',async t=>{
 const db=new PGlite()
 await db.exec(await readFile(new URL('schema.sql',import.meta.url),'utf8'))
 const app=request(dashboard(db,'test'))
 const call=(method,path='')=>app[method]('/restaurants'+path).set('Host','127.0.0.1:8791').set('Authorization','Bearer test')
 await call('get').unset('Authorization').expect(401)
 const branch={name:'Main',code:'main',address:''}
 const create=slug=>call('post').send({slug,name:slug,branch})
 const a=(await create('alpha').expect(200)).body
 await create('alpha').expect(409)
 const b=(await create('beta')).body
 const path='/'+a.id+'/branches'
 const west={...branch,code:'west',active:true}
 const w=(await call('post',path).send(west).expect(200)).body
 await call('post',path).send(west).expect(409)
 assert.equal((await call('put','/'+b.id+'/branches/'+w.id).send({...west,active:false})).body,null)
 assert.equal((await call('get')).body.find(r=>r.id===a.id).branches.every(o=>o.active),true)
 await call('put',path+'/'+w.id).send({...west,active:false}).expect(200)
 const copy=await db.dumpDataDir()
 await db.close()
 const restored=new PGlite({loadDataDir:copy})
 t.after(()=>restored.close())
 assert.equal((await restored.query('select active from resto.outlets where id=$1',[w.id])).rows[0].active,false)
})
