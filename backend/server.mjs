import app,{db} from './runtime.mjs'
await db.customer.count()
app.listen(Number(process.env.PORT || 3000),()=>console.log('Chakhna API ready'))
