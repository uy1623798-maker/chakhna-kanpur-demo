(()=>{
 async function heartbeat(){
  if(document.hidden)return
  try{
   const r=await fetch('/api/pos/heartbeat',{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'})
   if(r.status===401)location.replace('/pos/login.html'+(location.hash==='#kitchen'?'#kitchen':''))
  }catch{}
 }
 heartbeat();setInterval(heartbeat,30000)
})()