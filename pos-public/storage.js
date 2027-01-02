const cloudOutlet=true,staticDemo=false
async function outletData(url,options={}){
 const response=await posFetch('/api/pos/state'+(options.method!=='POST'&&d?.version?'?version='+d.version:''),options)

 return response
}
