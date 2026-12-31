const cloudOutlet=false,staticDemo=true
const demoOutlet=catalog()
demoOutlet.demo=true
demoOutlet.version=1
window.posStart=Promise.resolve(Response.json(demoOutlet))
window.posSales=Promise.resolve(Response.json({at:Date.now(),sales:[],open:[]}))
async function outletData(){return new Response(null,{status:204})}
window.fetch=async()=>Response.json({at:Date.now(),sales:[],open:[],customers:[],history:[]})
if(location.search!=='?demo=retention')history.replaceState(null,'','?demo=retention')
