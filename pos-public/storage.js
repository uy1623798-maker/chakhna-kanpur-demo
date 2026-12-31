const cloudOutlet=true,staticDemo=false
async function outletData(url,options={}){
 const response=await fetch('/api/pos/state'+(options.method!=='POST'&&d?.version?'?version='+d.version:''),options)
 if(response.status===401)location.replace('/pos/login.html'+(location.hash==='#kitchen'?'#kitchen':''))
 return response
}
