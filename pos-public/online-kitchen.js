(()=>{
 async function heartbeat(){
  if(document.hidden)return
  try{
   const r=await posFetch('/api/pos/heartbeat',{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'})

  }catch{}
 }
 heartbeat();setInterval(heartbeat,30000)
})()