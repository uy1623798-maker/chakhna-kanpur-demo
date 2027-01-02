const $=s=>document.querySelector(s), dialog=$('dialog'), icon=n=>'<i data-lucide="'+n+'"></i>',icons=()=>lucide.createIcons()
let d,page='Overview',period=0,filter='All',cart={},category='All',busy=false,actor=0
const safe=v=>String(v??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;')
const date=(offset=0)=>{let t=new Date();t.setDate(t.getDate()-offset);return t.toLocaleDateString('sv-SE')}, time=()=>new Date().toTimeString().slice(0,5)
const sum=(a,f)=>a.reduce((n,x)=>n+f(x),0),money=n=>'₹'+n.toLocaleString('en-IN',{maximumFractionDigits:2}),btn=(label,action,cls='')=>'<button type=button class="'+cls+'" onclick="'+action+'">'+label+'</button>',go=p=> "nav('"+p+"')",link=(p,l='View all')=>btn(l+icon('arrow-right'),go(p),'link')
const stages=['New','Accepted','Preparing','Ready','Completed','Cancelled','Refunded'],paid=o=>sum(o.payments,p=>p.amount),due=o=>Math.round((o.total-paid(o))*100)/100,active=o=>o.stage<4
const cost=p=>p.recipe.reduce((n,q,i)=>n+q*d.stock[i].cost,0)+p.extra
const available=p=>Math.min(...p.recipe.map((q,i)=>q?Math.floor((d.stock[i].qty+1e-9)/q):Infinity))
function seed(){d=catalog()}
async function save(action){
 if(busy)return
 busy=true;document.body.inert=true
 d.log.unshift({date:date(),time:time(),action,by:d.staff[actor].name})
 try{let r=await outletData('/data',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(d)})
 if(!r.ok)throw Error()
 const result=d.pendingWebStock?.length?await r.json():null
 if(result?.state)d=result.state;else d.version++
 syncStatus(true);bus?.postMessage(d.version);dialog.close();render()
 }catch{alert('Save failed or another window updated the outlet. Reloading saved data.');location.reload()}finally{busy=false;document.body.inert=false}
}
const groups={'Workspace':{'Overview':'layout-dashboard','Orders':'shopping-bag','Kitchen':'chef-hat','Customers':'users'},'Management':{'Menu & pricing':'utensils','Inventory':'boxes','Suppliers':'truck','Expenses':'wallet','Staff':'contact'},'Insights':{'Reports':'chart-no-axes-combined','Marketing':'megaphone'}}
const role=()=>d.staff[actor].role,allowed=p=>role()==='Owner'||p==='Kitchen'||role()==='Cashier'&&['Orders','Customers'].includes(p)
function nav(p){if(!allowed(p))return;history.replaceState(null,'',location.pathname+location.search+({Kitchen:'#kitchen',Orders:'#orders',Reports:'#reports',Overview:'#overview'}[p]||''));page=p;period=0;filter='All';dialog.close();document.body.classList.remove('open');render();scrollTo(0,0)}
const photo=i=>{
 const id=dishInfo.get(d.products[i].menuName||d.products[i].name)?.[0]
 if(typeof id==='string'){
  const [file,pos,size]=id.split('|')
  return '<span class="food" style="background-image:url(../'+file+');background-position:'+pos+';background-size:'+size+' auto"></span>'
 }
 if(id==null)return '<span class="food">'+icon('utensils')+'</span>'
 return '<span class="food" style="background-image:url(food-'+Math.floor(id/9)+'.webp);background-position:'+id%3*50+'% '+Math.floor(id%9/3)*50+'%"></span>'
}
const row=(a,b='',c='')=>'<div class="row '+c+'">'+a+b+'</div>',panel=(t,body,action='')=>'<section>'+row('<h3>'+t+'</h3>',action,'head')+body+'</section>',badge=(t,c='')=>'<span class="badge '+c+'">'+safe(t)+'</span>',grid=(a,b)=>'<div class="grid">'+a+b+'</div>'
const table=(heads,rows)=>'<div class="scroll"><table><thead><tr>'+heads.split('|').map(h=>'<th>'+h+'</th>').join('')+'</tr></thead><tbody>'+rows.map(r=>'<tr>'+r.map(v=>'<td>'+v+'</td>').join('')+'</tr>').join('')+'</tbody></table>'+(rows.length?'':'<p>No records yet</p>')+'</div>'
const low=()=>d.stock.filter(s=>s.qty<=s.min||s.expiry&&s.expiry<=date(-3))
const newButton=()=>btn(icon('plus')+'New Order','startOrder()','primary')
function metrics(offset=0,includeTop=true){
 let len=[1,1,7,30][period],end=(period===1?1:0)+offset*len,within=x=>x.date>=date(end+len-1)&&x.date<=date(end)
 let all=d.orders.filter(within),done=all.filter(o=>o.stage===4),sales=sum(done,o=>o.total),spend=sum(d.expenses.filter(within),e=>e.amount),gross=sales-sum(done,o=>sum(o.items,x=>x.cost*x.qty)),profit=gross-spend-sum(d.moves.filter(within),m=>m.loss||0)
 let top=!includeTop?[]:d.products.map((p,i)=>{let lines=done.flatMap(o=>o.items.filter(x=>x.i===i).map(x=>({...x,ratio:(o.total-(o.tip||0))/(o.total-(o.tip||0)+(o.discount||0)||1)})));return {i,name:p.name,qty:sum(lines,x=>x.qty),value:sum(lines,x=>x.qty*x.price*x.ratio),gain:sum(lines,x=>x.qty*(x.price*x.ratio-x.cost))}}).filter(x=>x.qty).sort((a,b)=>b.qty-a.qty)
 return {within,all,done,sales,spend,gross,profit,top,values:[sales,all.length,sales/(done.length||1),profit]}
}
function curve(a,w,h,max){
 let dx=w/(a.length-1),y=v=>h-h*v/max
 return 'M0 '+y(a[0])+a.slice(1).map((v,i)=>' C'+(i+.45)*dx+' '+y(a[i])+' '+(i+.55)*dx+' '+y(v)+' '+(i+1)*dx+' '+y(v)).join('')
}
function trend(a,color,id,w=92,h=34,max=Math.max(...a,1)){
 let path=curve(a,w,h,max)
 return '<defs><linearGradient id="g'+id+'" x2="0" y2="1"><stop stop-color="'+color+'" stop-opacity=".22"/><stop offset="1" stop-color="'+color+'" stop-opacity="0"/></linearGradient></defs><path d="'+path+' V'+h+' H0 Z" fill="url(#g'+id+')"/><path d="'+path+'" stroke="'+color+'" stroke-width="'+(w>100?3:2)+'" fill="none"/>'
}
function hourly(m,i){return Array.from({length:24},(_,h)=>{let a=m.done.filter(o=>parseInt(o.time)===h),v=sum(a,o=>o.total);return [v,m.all.filter(o=>parseInt(o.time)===h).length,v/(a.length||1),v-sum(a,o=>sum(o.items,x=>x.cost*x.qty))][i]})}
function overviewChart(m,prev){
 let colors=["#ed3039"],a=hourly(m,0),b=hourly(prev,0),lo=Math.min(10,a.findIndex((x,i)=>x||b[i])<0?10:a.findIndex((x,i)=>x||b[i])),hi=a[23]||b[23]?23:22
 a=a.slice(lo,hi+1);b=b.slice(lo,hi+1)
 let max=Math.max(1,Math.ceil(Math.max(...a,...b)/2000))*2000,hr=h=>(h%12||12)+(h<12?' AM':' PM')
 let chart='<div class="chart">'+Array.from({length:5},(_,i)=>'<div style="top:'+i*25+'%"><small>'+money(max*(4-i)/4)+'</small></div>').join('')+'<svg viewBox="0 0 600 200" preserveAspectRatio="none"><path d="'+curve(b,600,200,max)+'" stroke="#adb6c5" stroke-width="2" stroke-dasharray="6 5" fill="none"/>'+trend(a,colors[0],5,600,200,max)+'</svg>'+a.map((v,i)=>'<label style="left:'+100*i/(a.length-1)+'%">'+(i%Math.ceil(a.length/7)?'':hr(i+lo))+'<b>'+hr(i+lo)+' · '+money(v)+'</b></label>').join('')+'</div>'
 return {chart,lo,hi}
}
function modal(title,html){dialog.innerHTML='<p id=incoming hidden>New outlet activity. Close this window to refresh before saving.</p>'+row('<h2>'+title+'</h2>',btn(icon('x'),'dialog.close()','plain'))+html;if(!dialog.open)dialog.showModal();icons()}
function field(name,label,value='',type='text',attrs=''){
 return '<label>'+label+'<input name="'+name+'" type="'+type+'" '+(type==='number'?'min=0 step=0.001 ':'')+attrs+' value="'+safe(value)+'"></label>'
}
const select=(name,label,options,v)=>'<label>'+label+'<select name="'+name+'">'+options.map((o,i)=>'<option value="'+i+'" '+(i===v?'selected':'')+'>'+safe(o)+'</option>').join('')+'</select></label>'
function form(title,fields,fn,label='Save'){
 modal(title,'<form method=dialog>'+fields+'<button class=primary>'+label+'</button></form>')
 dialog.querySelector('form').onsubmit=e=>{e.preventDefault();let f=Object.fromEntries(new FormData(e.target));for(let el of e.target.elements)if(el.type==='number')f[el.name]=+el.value;fn(f)}
}
function switchUser(){form('Switch operator',select('i','Demo operator',d.staff.map(u=>u.name+' · '+u.role),actor),f=>{actor=+f.i;nav(['Overview','Orders','Kitchen'].find(allowed))},'Switch')}
function alerts(){modal('Notifications',low().map(s=>'<p>'+safe(s.name)+' · '+s.qty+' '+safe(s.unit)+' · '+(s.qty<=s.min?'Reorder':'Check expiry')+'</p>').join('')+link('Inventory','Review stock')+'<p>'+d.orders.filter(active).length+' open orders</p>'+link('Orders','Review orders'))}
function orderTable(list,short=false){
 return table('Order ID|'+(short?'Time':'Date & time')+'|Customer|Amount|Status'+(short?'':'|Payment|Channel'),list.map(o=>[btn('#'+o.id,'detail('+o.id+')','plain'),(short?'':o.date+' ')+o.time,customerLabel(o),money(o.total)+(short?'':'<br><small>Bill '+money(billBase(o))+' · Tip '+money(o.tip||0)+'</small>'),tick(o.stage),...(short?[]:[paymentBadge(o)+paymentEditButton(o)+(role()!=='Kitchen'&&o.stage<5&&due(o)>0?btn('Record payment','payment('+o.id+')','link'):''),safe(o.channel)])]))
}
function tabs(labels,selected,action){return '<div class="tabs">'+labels.map((v,i)=>btn(safe(v),action+'('+i+')',v===selected?'selected':'')).join('')+'</div>'}
const filters=['All','Open','Unpaid',...stages]



const lines=o=>o.items.map(x=>row(x.qty+' × '+safe(x.title||d.products[x.i].name)+' · '+(x.mode||'Pack'),role()==='Kitchen'?'':money(x.qty*x.price),'line')).join('')
const next=o=>active(o)?btn(['Accept','Start preparing','Mark ready','Complete'][o.stage],'transition('+o.id+','+(o.stage+1)+')','primary'):''
const methods=['Cash','UPI','Card','Other']
function detail(id){
 let o=d.orders.find(x=>x.id===id)
 modal('Order #'+id,'<p>'+o.date+' · '+o.time+' · '+o.channel+' · '+stages[o.stage]+'</p>'+(o.webToken?'<p>Pickup · '+safe(o.guest)+' · '+safe(d.customers[o.customer]?.phone)+'</p>':'')+customerLabel(o)+' · '+safe(o.taste)+lines(o)+'<p>'+safe(o.notes)+'</p>'+usageView(o)+row('Discount',money(o.discount||0))+row('Food bill after discount',money(billBase(o)))+row('Tip',money(o.tip||0))+row('<h3>Total</h3>',money(o.total))+o.payments.map(p=>row(p.method+' '+safe(p.ref),money(p.amount))).join('')+'<p>Balance due '+money(o.stage>4?0:due(o))+'</p><div class="tabs">'+next(o)+(o.stage<3?btn('Edit items','amend('+id+')'):'')+(o.stage<5&&due(o)>0?btn('Record payment','payment('+id+')'):'')+paymentEditButton(o)+(o.stage<5?btn(o.stage===4?'Refund':'Cancel','transition('+id+','+(o.stage===4?6:5)+')'):'')+btn('Print receipt','print()')+'</div>')
}
const rupees=n=>Math.round(n*100)/100
const billBase=o=>rupees(o.total-(o.tip||0))
const validCash=n=>Number.isFinite(n)&&n>=0&&n===rupees(n)&&Number.isSafeInteger(Math.round(n*100))
const paymentEditButton=o=>role()==='Owner'&&o.stage<5&&o.payments.length?btn('Edit payment','payment('+o.id+',true)','link'):''
function payment(id,edit=false){
 const o=d.orders.find(x=>x.id===id)
 if(!o||o.stage>4||role()==='Kitchen'||edit&&role()!=='Owner')return
 const base=billBase(o),prior=o.tip||0,remaining=rupees(due(o))
 const rows=edit?o.payments:[{amount:remaining,method:methods[0],ref:''}]
 const fields=rows.map((p,i)=>'<b>Payment '+(edit?i+1:o.payments.length+1)+' · '+safe(p.date||date())+'</b>'+
 field('amount'+i,'Received including tip ₹',p.amount,'number','required')+
 select('method'+i,'Payment method',methods,methods.indexOf(p.method))+field('ref'+i,'Reference',p.ref||'')).join('')
 form((edit?'Edit payment #':'Record payment #')+id,row('Food bill after discount',money(base))+
 field('tip','Total tip ₹',prior,'number','required')+fields+'<div id="payPreview" aria-live="polite"></div><small>Updates the POS record only. No money is transferred.</small>',f=>{
  if(o.stage>4||edit&&role()!=='Owner')return
  const payments=rows.map((p,i)=>({...p,date:p.date||date(),amount:f['amount'+i],method:methods[f['method'+i]],ref:f['ref'+i]}))
  if(!validCash(f.tip)||payments.some(p=>!p.method||!validCash(p.amount)||!p.amount))return alert('Enter positive payments and a non-negative tip, with up to two decimal places.')
  const total=rupees(base+f.tip),collected=rupees((edit?0:paid(o))+sum(payments,p=>p.amount))
  if(collected>total||(remaining<=0&&collected<total))return alert('Received amount must match the bill plus tip for a settled order. Check the payment amounts.')
  const audit=()=>o.payments.map(p=>p.method+' '+money(p.amount)).join(', ')+' · tip '+money(o.tip||0)
  const before=audit()
  o.payments=edit?payments:[...o.payments,...payments]
  o.total=total;o.tip=f.tip
  save('Payment #'+id+' · '+before+' → '+audit())
 },'Save payment')
 const formEl=dialog.querySelector('form'),e=formEl.elements
 let lastTip=prior
 formEl.oninput=event=>{
  const tip=Number(e.tip.value)
  if(event?.target===e.tip){
   const last=e['amount'+(rows.length-1)]
   last.value=rupees(Number(last.value)+tip-lastTip)
   lastTip=tip
  }
  const received=rupees((edit?0:paid(o))+rows.reduce((n,p,i)=>n+Number(e['amount'+i].value),0))
  const balance=rupees(base+tip-received)
  $('#payPreview').innerHTML=row('Bill + tip',money(rupees(base+tip)))+row('Total received',money(received))+row(balance<0?'Overpayment':'Balance due',money(Math.abs(balance)))
 }
 formEl.oninput()
}
function move(i,q,reason,loss=0){let s=d.stock[i];s.qty=+(s.qty+q).toFixed(4);d.moves.unshift({i,q,reason,loss,date:date(),balance:s.qty})}
function recipeUsage(items){
 return d.stock.map((stock,i)=>({
  i,stock,qty:+sum(items,x=>(x.recipe[i]||0)*x.qty).toFixed(4)
 })).filter(x=>x.qty>0)
}
function portion(s,q){
 const unit=s.unit.trim().toLowerCase()
 const small=({kg:'g',l:'ml',litre:'ml',liter:'ml'})[unit]
 return small&&q<1?+(q*1000).toFixed(3)+' '+small:q+' '+safe(s.unit)
}
function missingRecipe(items){
 return items.filter(x=>!x.recipe.some(q=>q>0)).map(x=>d.products[x.i].name)
}
function shortage(items){
 return recipeUsage(items).filter(x=>x.qty>x.stock.qty).map(({stock,qty})=>stock.name+' short by '+portion(stock,+(qty-stock.qty).toFixed(4)))
}
function usageView(o){
 const missing=missingRecipe(o.items)
 const used=o.stockAt||o.stage===4
 if(o.stage>=5&&!o.stockAt)return ''
 const title=o.returned?'Returned to stock':used?'Ingredients used':'Auto-deduct on ready'
 return '<div class="usage">'+row('<b>'+title+'</b>',icon(used?'circle-check':'boxes'))+
 recipeUsage(o.items).map(({stock,qty})=>row(safe(stock.name),!used&&qty>stock.qty?badge('Need '+portion(stock,qty),'red'):portion(stock,qty))).join('')+
 (missing.length?'<p>Recipe missing · '+safe(missing.join(', '))+'</p>':'')+'</div>'
}
function postKitchenStock(orders){
 const pending=orders.filter(o=>!o.stockAt&&o.stage!==4)
 for(const o of pending){
  const missing=missingRecipe(o.items)
  if(missing.length){
   if(missingRecipe(o.items.map(x=>d.products[x.i])).length)return alert('Set a recipe in Menu & pricing for '+missing.join(', ')+', then retry.')
   for(const x of o.items)if(!x.recipe.some(q=>q>0)){
    x.recipe=d.products[x.i].recipe.slice()
    x.cost=cost(d.products[x.i])
   }
  }
 }
 const issues=shortage(pending.flatMap(o=>o.items))
 if(issues.length)return alert('Insufficient stock. '+issues.join(', '))
 for(const o of pending){
  const id=o.id
  const dishes=o.items.map(x=>x.qty+' × '+d.products[x.i].name).join(', ')
  o.stockAt=date()+' '+time()
  o.stockCosts={}
  for(const {i,stock,qty} of recipeUsage(o.items)){
   o.stockCosts[i]=stock.cost
   move(i,-qty,'Kitchen #'+id+' · '+dishes)
   Object.assign(d.moves[0],{orderId:id,time:time()})
  }
 }
 return true
}
function kitchenStage(o,s,lines=o.items){
 if(s===2){
  o.started=Date.now()
  lines.forEach(x=>{if(!x.done)x.preparing=true})
 }
 if(s===3&&o.started)o.minutes=Math.round((Date.now()-o.started)/60000)
 if(s===3)o.items.forEach(x=>x.done=true)
 o.stage=s
}
function advanceGroup(rows,s){
 if(busy||page!=='Kitchen'||![2,3].includes(s))return
 const orders=rows.map(r=>r.order)
 if(orders.some(o=>!d.orders.includes(o)||o.stage>=3||o.items.some(x=>x.done)))return
 const pending=orders.filter(o=>o.stage<s)
 if(!pending.length)return
 if(s===3&&(pending.some(o=>o.stage!==2)||!postKitchenStock(pending)))return
 pending.forEach(o=>kitchenStage(o,s))
 save(stages[s]+' '+pending.map(o=>'#'+o.id).join(', '))
}
function transition(id,s,disposition){
 const o=d.orders.find(x=>x.id===id)
 if(busy||!o||!(s<=4&&o.stage===s-1||s===5&&active(o)||s===6&&o.stage===4))return
 const used=o.stockAt||o.stage===4
 if(s>=5){
  if(used&&!disposition){
   form(stages[s]+' · #'+id,'<p>Reverse recorded payments. Return money separately.</p>'+select('choice','Ingredient handling',['Food prepared — keep stock deducted','Incorrect ticket — restore ingredients']),f=>transition(id,s,+f.choice?'restore':'consumed'),'Confirm')
   return
  }
  if(!used&&!confirm('Cancel this order and reverse recorded payments? Return money separately.'))return
  if(used){
   o.returned=disposition==='restore'
   for(const {i,stock,qty} of recipeUsage(o.items)){
    if(o.returned)move(i,qty,'Restored #'+id)
    else move(i,0,stages[s]+' · cooked #'+id,qty*(o.stockCosts?.[i]??stock.cost))
   }
  }
 }
 // Earlier tickets have no stockAt marker and used to post on completion.
 if((s===3||s===4)&&!used){
  if(!postKitchenStock([o]))return
 }
 if(s>=5)o.payments.push(...o.payments.map(p=>({...p,amount:-p.amount,date:date()})))
 kitchenStage(o,s);save(stages[s]+' #'+id)
}
function startOrder(i){cart={};category='All';if(Number.isInteger(i))cart[i]=1;pos()}
// Display metadata from the restaurant menu. POS products remain the billing source.
const dishInfo=new Map(websiteMenu.map(([name,,diet,group,image])=>[name,[image,diet,group]]))
const saleItems=()=>d.products.map((p,i)=>({p,i})).filter(({p})=>!p.archived)
function menuTags(p){
 const [,diet,group]=dishInfo.get(p.menuName||p.name)||[null,p.cat==='Veg'?'Veg':['Chicken','Egg'].includes(p.cat)?'Non-Veg':'',p.cat]
 const name=p.menuName||p.name
 return [...new Set([diet,group,p.cat,/Chicken/i.test(name)||name==='Lemon Pepper Dry'?'Chicken':'',/Egg/i.test(name)?'Egg':'',/Fish/i.test(name)?'Fish':'',/Tikka|Tandoori|Tandori/.test(p.name)?'Tandoori':'',p.menuName==='Chicken Fry'?'Chakhna Special':''].filter(Boolean))]
}
const cats=()=>['All',...new Set(['Veg','Non-Veg','Chicken','Tandoori','Egg','Fish','Noodles',...saleItems().flatMap(({p})=>menuTags(p))])]
function setCategory(i){category=cats()[i];pos(true)}
function add(i,n){cart[i]=(cart[i]||0)+n;if(!cart[i])delete cart[i];pos()}
function basket(){return Object.keys(cart).map(i=>({i:+i,qty:cart[i],price:d.products[i].price,recipe:d.products[i].recipe,cost:cost(d.products[i])}))}
const subtotal=()=>sum(basket(),x=>x.price*x.qty)
function featuredMenu(){
 const featured=[['Chicken','Chicken Lollipop'],['Tandoori','Tandoori Chicken'],['Egg','Dragon Egg Fry'],['Fish','Rawa Fish'],['Veg','Paneer Tikka'],['Noodles','Veg Hakka Noodles']]
 const entries=saleItems(),labels=cats()
 return '<div class="counterFeatures"><div class="row"><h3>Featured categories</h3>'+btn('All dishes ↓',"dialog.querySelector('.found').scrollIntoView({block:'start'})",'link')+'</div><div class="categoryTiles">'+featured.map(([label,cover])=>{
  const choices=entries.filter(({p})=>menuTags(p).includes(label))
  if(!choices.length)return ''
  const image=choices.find(({p})=>(p.menuName||p.name)===cover)||choices[0]
  return '<button type="button" onclick="setCategory('+labels.indexOf(label)+')">'+photo(image.i)+'<span><b>'+label+'</b><small>From '+money(Math.min(...choices.map(({p})=>p.price)))+' ↗</small></span></button>'
 }).join('')+'</div></div>'
}
function filterMenu(value){
 const featured=dialog.querySelector('.counterFeatures')
 if(featured)featured.hidden=!!value.trim()
 let count=0
 dialog.querySelectorAll('.oakDish').forEach(card=>{
  card.hidden=!d.products[card.dataset.index].name.toLowerCase().includes(value.trim().toLowerCase())
  if(!card.hidden)count++
 })
 dialog.querySelector('.found').textContent=count?count+(count===1?' dish':' dishes')+' · '+category:'No matches. Try another dish or category.'
}
function dishStep(i){
 const name=safe(d.products[i].name)
 const control=(n,label,text)=>'<button type="button" aria-label="'+label+' '+name+'" onclick="add('+i+','+n+')">'+text+'</button>'
 return cart[i]?'<div class="dishQty">'+control(-1,'Remove one','−')+cart[i]+control(1,'Add one','+')+'</div>':'<div class="dishAdd">'+control(1,'Add','Add +')+'</div>'
}
function pos(reset=false){
 const old=dialog.open&&dialog.querySelector('.register')
 const query=old&&!reset?old.querySelector('input').value:''
 const scroll=old&&!reset?old.querySelector('.menuPane').scrollTop:0
 const tabScroll=old?old.querySelector('.tabs').scrollLeft:0
 const cartScroll=old?old.querySelector('.cartList').scrollTop:0
 const items=basket(),count=sum(items,x=>x.qty)
 const groups=new Map()
 saleItems().forEach(({p,i})=>{
  const key=p.menuName||i
  if(!groups.has(key))groups.set(key,[])
  groups.get(key).push(i)
 })
 const products=[...groups.values()].map(indices=>{
  const i=indices[0],p=d.products[i],tags=menuTags(p)
  if(category!=='All'&&!tags.includes(category))return ''
  const rates=indices.sort((a,b)=>d.products[a].price-d.products[b].price).map(j=>{
   const item=d.products[j],left=available(item)
   return '<div class="rate"><strong>'+money(item.price)+(item.menuName==='Chicken Lollipop'?(item.name.includes('6 pcs')?' · 6 pcs':' · 3 pcs'):'')+'</strong>'+dishStep(j)+'<span class="remaining">'+(isFinite(left)?left+' left':'Available')+'</span></div>'
  }).join('')
  return '<div class="oakDish" data-index="'+i+'"><div class="plate">'+photo(i)+'</div><div><small class="'+(tags[0]==='Veg'?'veg':'')+'">'+safe(tags.slice(0,2).join(' · '))+'</small><h4>'+safe(p.menuName||p.name)+(p.menuName==='Chicken Tikka'?' · Boneless, 8 pcs':'')+'</h4></div><div style="display:grid;gap:5px">'+rates+'</div></div>'
 }).join('')
 const lines=items.map(x=>'<div class="cartItem"><div>'+safe(d.products[x.i].name)+'<br><b>'+money(x.price*x.qty)+'</b></div>'+dishStep(x.i)+'</div>').join('')
 modal('<small>'+safe(d.restaurantName||'Chakhna')+' / New order</small>Choose dishes',
 '<div class="register"><input type="search" aria-label="Search dishes" placeholder="Search for a dish" oninput="filterMenu(this.value)">'+tabs(cats(),category,'setCategory')+
 '<div class="menuPane">'+(category==='All'?featuredMenu():btn('← Featured categories','setCategory(0)','link'))+'<p class="found" aria-live="polite"></p><div class="oakChoices">'+products+'</div></div>'+
 '<div class="cartPane"><h3>Your order</h3><div class="cartList">'+(lines?lines+'<details><summary>Ingredients · '+(shortage(items).length?'Low stock':'Stock check')+'</summary>'+usageView({items,stage:0})+'</details>':'<p>Add dishes to start your order.</p>')+'</div>'+
 '<b aria-live="polite">'+count+(count===1?' item':' items')+' · '+money(subtotal())+'</b><button class="primary" '+(count?'':'disabled')+' onclick="checkout()">Review order'+(count?' · '+money(subtotal()):'')+' →</button></div></div>')
 const root=dialog.querySelector('.register')
 root.querySelector('input').value=query
 filterMenu(query)
 root.querySelector('.tabs').scrollLeft=reset?0:tabScroll
 if(reset)root.querySelector('.tabs .selected')?.scrollIntoView?.({block:'nearest',inline:'nearest'})
 root.querySelector('.menuPane').scrollTop=scroll
 root.querySelector('.cartList').scrollTop=cartScroll
}
const channels=['Counter','Phone']
const mobile=phone=>field('phone','Mobile for loyalty (optional)',phone,'tel','pattern="[0-9]{10}"')
function editCustomer(i,seed={}){
 let c=d.customers[i]||seed
 form('Customer profile',profile(i)+field('code','Customer ID',cid(i),'text','required')+field('taste','Taste preference',c.taste)+field('name','Name',c.name,'text','required')+mobile(c.phone)+field('dob','Date of birth (DOB, optional)',c.dob,'date','max='+date())+field('area','Locality',c.area)+field('notes','Notes / feedback',c.notes)+select('consent','WhatsApp promotions',['Opted out','Consent recorded'],+c.consent),f=>{
 if(/^C[0-9]+$/i.test(f.code.trim())&&f.code.trim().toUpperCase()!==("C"+String(i+1).padStart(4,"0")))return alert("Use another prefix for custom IDs");if(!f.code.trim()||d.customers.some((c,j)=>j!==i&&cid(j).toLowerCase()===f.code.trim().toLowerCase()))return alert('Choose a unique ID');f.code=f.code.trim();if(!f.phone||d.customers.some((x,j)=>j!==i&&x.phone===f.phone))return alert('Enter a unique mobile number')
 d.customers[i]={...f,created:c.created||date(),consent:!!+f.consent};save('Customer profile updated')
 })
}
function customerRows(){
 return d.customers.map((c,i)=>{let a=d.orders.filter(o=>o.stage===4&&o.customer===i),total=sum(a,o=>o.total),birthday=c.dob&&Array.from({length:8},(_,n)=>date(-n).slice(5)).includes(c.dob.slice(5))
 return {c,i,a,total,birthday}}).sort((a,b)=>b.total-a.total)
}
function customers(){
 let list=customerRows(),repeat=list.filter(x=>x.a.length>1).length
 return panel(list.length+' customers · '+repeat+' returning',searchBox()+table('ID|Name|Mobile|Visits|Last visit|Spend|Points|Birthday',list.map(({c,i,a,total,birthday})=>[safe(cid(i)),btn(safe(c.name),'editCustomer('+i+')','link')+(a.length>=5?badge('VIP','purple'):''),safe(c.phone),a.length,a[0]?.date||'—',money(total),Math.floor(total/100),birthday?badge(c.dob,'green'):safe(c.dob||'—')])),' '+btn('+ Customer','editCustomer(d.customers.length)','primary'))
}
function marketing(){return panel('Counter coupons',table('Code|Discount|Uses',d.offers.map((o,i)=>[safe(o.code),money(o.amount),d.orders.filter(x=>x.coupon===i+1&&x.stage===4).length])),btn('+ Offer','offer()','primary'))+panel('WhatsApp reminders','<p>Only opted-in customers are shown. Review each message in WhatsApp before sending.</p>'+table('Customer|Birthday within a week|Last order|Contact',customerRows().filter(x=>x.c.consent).map(({c,a,birthday})=>[safe(c.name),birthday?'Yes':'—',a[0]?.date||'—','<a target=_blank rel=noopener href="https://wa.me/91'+c.phone+'?text='+encodeURIComponent((birthday?'Happy birthday, ':'Hello ')+c.name+'! Greetings from Chakhna. Reply STOP to opt out.')+'">Open WhatsApp</a>'])))}
function offer(){form('New offer',field('code','Coupon code','','text','required')+field('amount','Discount ₹','','number','required'),f=>{d.offers.push(f);save('New coupon')})}
function menu(){return panel('Menu & margins','<p>Click a dish to edit its per-plate quantities. Estimates use raw weights, dry rice and net oil consumption. One pack per plate.</p>'+searchBox()+table('Product|Category|Price|Cost|Contribution|Margin|Available',saleItems().map(({p,i})=>[row(photo(i)+btn(safe(p.name),'product('+i+')','plain')+(p.estimated?badge('Estimate','gray'):''),'','left'),safe(p.cat),money(p.price),money(cost(p)),money(p.price-cost(p)),((1-cost(p)/p.price)*100).toFixed(1)+'%',isFinite(available(p))?available(p):'—'])),btn('+ Product','product(d.products.length)','primary'))}
function measure(s){
 const unit=s.unit.trim().toLowerCase()
 if(unit==='kg')return ['g',1000]
 if(['l','litre','liter'].includes(unit))return ['ml',1000]
 return [s.unit,1]
}
function recipeFields(p){
 const fields=d.stock.map((s,j)=>{
 const [unit,k]=measure(s)
 return field('q'+j,safe(s.name)+' ('+safe(unit)+')',+((p.recipe[j]||0)*k).toFixed(4),'number','step="any"')
 })
 const group=used=>'<div class="recipeGrid">'+fields.filter((_,j)=>!!p.recipe[j]===used).join('')+'</div>'
 return group(true)+'<details '+(p.recipe.some(Boolean)?'':'open')+'><summary>Add other ingredients</summary>'+group(false)+'</details>'
}
function readRecipe(f){return d.stock.map((s,j)=>Number(f['q'+j]||0)/measure(s)[1])}
function product(i){
 let p=d.products[i]||{recipe:[]}
 form('Product & recipe',field('name','Item',p.name,'text','required')+field('cat','Category',p.cat,'text','required')+field('price','Price',p.price,'number','required')+field('extra','Other costs per serving',p.extra||0,'number')+'<h3>Ingredients per plate</h3><small>Raw weights in grams, liquids in ml. Deducted when marked ready.</small>'+recipeFields(p)+'<strong id=calc></strong>',({name,cat,price,extra,...f})=>{
 if(!Object.values(f).some(q=>q>0))return alert('Add at least one ingredient per serving for automatic inventory.')
 if(!price)return alert('Enter price')
 d.products[i]={menuName:name===p.name?p.menuName:undefined,name,cat,price,extra,recipe:readRecipe(f),estimated:p.estimated&&readRecipe(f).every((q,j)=>q===(p.recipe[j]||0))};save(name+' recipe & price '+(p.price||0)+' → '+price)
 })
 ;(dialog.querySelector('form').oninput=()=>{let e=dialog.querySelector('form').elements,c=cost({recipe:readRecipe(Object.fromEntries(new FormData(dialog.querySelector('form')))),extra:+e.extra.value});$('#calc').textContent='Cost '+money(c)+' · 50% margin price '+money(2*c)})()
}
function addDemoInventory(){
 if(d.stock.some(s=>s.qty>0))return alert('Stock already entered. Demo stock can only be added to an empty inventory.')
 d.stock.forEach((s,i)=>{const q=Math.max(s.min*2,s.unit==='pcs'?20:1);move(i,q,'Demo opening stock');s.demoStock=true})
 return save('Added demo inventory')
}
function inventory(){
 const used=d.moves.filter(m=>m.orderId&&m.date===date()&&m.q<0)
 const pending=d.pendingWebStock||[]
 return (pending.length?panel('Website usage pending · '+pending.length,'<p>Update stock or recipes to retry these tickets automatically. No partial deductions.</p>'+table('Ticket|Ready|Check',pending.map(t=>[safe(t.id.slice(0,8)),safe(t.date+' '+t.time),safe(t.issue)]))):'')+panel('Stock levels',(d.stock.some(s=>s.estimated)?'<p>New ingredients have estimated opening quantities and unit costs. Verify before service.</p>':'')+'<p>Kitchen usage today · '+new Set(used.map(m=>m.orderId)).size+' tickets marked ready. Usage includes cooked orders before any returns.</p>'+searchBox()+table('Item|Balance|Kitchen used today|Minimum|Unit cost|Expiry|Action',d.stock.map((s,i)=>[btn(safe(s.name),'stockItem('+i+')','plain')+(s.estimated?badge('Estimate','gray'):'')+(s.demoStock?badge('Demo stock','orange'):''),badge(s.qty+' '+s.unit,low().includes(s)?'orange':'green'),portion(s,+sum(used.filter(m=>m.i===i),m=>-m.q).toFixed(4)),s.min,money(s.cost),safe(s.expiry||'—'),btn('Update','adjust('+i+')')])),btn('+ Item','stockItem(d.stock.length)','primary')+(d.stock.every(s=>s.qty===0)?btn('Add demo stock','addDemoInventory()'):'') )+panel('Stock movements',table('Date|Item|Change|Balance|Reason|Loss',d.moves.map(m=>[m.date+' '+(m.time||''),safe(d.stock[m.i].name),m.q,m.balance,safe(m.reason),money(m.loss)])))
}
function stockItem(i){
 let s=d.stock[i]||{}
 form('Stock item',field('name','Ingredient or finished product',s.name,'text','required')+(!s.name?field('qty','Opening balance',0,'number')+field('unit','Unit','kg','text','required'):'')+field('min','Reorder level',s.min,'number','required')+field('cost','Unit cost',s.cost,'number','required')+field('expiry','Expiry',s.expiry,'date'),f=>{d.stock[i]={...s,...f,estimated:false};save('Stock item '+f.name)})
}
function adjust(i){
 let s=d.stock[i],types=['Purchase','Wastage','Staff meal','Consumption','Increase','Decrease']
 form(safe(s.name),select('type','Movement',types)+field('q','Quantity ('+safe(s.unit)+')','','number','required')+field('notes','Reason')+select('supplier','Supplier for purchases',d.suppliers.map(x=>x.name))+field('cost','Purchase unit price',s.cost,'number','required'),f=>{
 let q=[0,4].includes(+f.type)?f.q:-f.q
 if(!q||s.qty+q<0)return alert('Invalid quantity')
 if(+f.type===0){if(!d.suppliers.length)return alert('Add a supplier first');s.cost=f.cost;d.bills.unshift({supplier:+f.supplier,date:date(),i,q,total:q*f.cost,payments:[]})}
 s.demoStock=false;move(i,q,types[f.type]+' '+f.notes,q<0?-q*s.cost:0);save(types[f.type]+' '+s.name)
 })
}
function suppliers(){return panel('Suppliers',table('Supplier|Phone|Outstanding',d.suppliers.map((s,i)=>[safe(s.name),safe(s.phone),money(sum(d.bills.filter(b=>b.supplier===i),due))])),btn('+ Supplier','supplier()','primary'))+panel('Purchase invoices',table('Date|Supplier|Item|Unit price|Total|Balance|Payment',d.bills.map((b,i)=>[b.date,safe(d.suppliers[b.supplier].name),safe(d.stock[b.i].name),money(b.total/b.q),money(b.total),money(due(b)),due(b)?btn('Pay','payBill('+i+')'):'Paid'])),link('Inventory','Record purchase'))}
function supplier(){form('Supplier',field('name','Name','','text','required')+field('phone','Phone'),f=>{d.suppliers.push(f);save('Added supplier')})}
const paymentFields=max=>field('amount','Amount ₹','','number','required '+(max?'max='+max:''))+select('method','Method',methods)
function payBill(i){form('Supplier payment',paymentFields(due(d.bills[i])),f=>{d.bills[i].payments.push({...f,date:date(),method:methods[f.method]});save('Supplier payment')})}
function expenses(){let m=metrics();return panel('Operating expenses · '+money(m.spend),table('Date|Category|Notes|Amount|Method',d.expenses.filter(m.within).map(e=>[e.date,safe(e.category),safe(e.notes),money(e.amount),e.method])),btn('+ Expense','expense()','primary'))}
function expense(){form('Operating expense',field('category','Category','','text','required')+field('notes','Notes')+paymentFields(),f=>{d.expenses.unshift({...f,date:date(),method:methods[f.method]});save('Expense '+f.category)})}
function staff(){return panel('Team',table('Name|Role|Shift|Orders today|Attendance',d.staff.map((s,i)=>[safe(s.name),s.role,safe(s.shift),d.orders.filter(o=>o.date===date()&&o.staff===i).length,btn(s.in?'Clock out':'Clock in','clockStaff('+i+')')])),btn('+ Staff','addStaff()','primary'))+panel('Activity log',table('Date|Time|Operator|Activity',d.log.map(l=>[l.date,l.time,safe(l.by),safe(l.action)])))}
function clockStaff(i){let s=d.staff[i];s.in=!s.in;save(s.name+(s.in?' started shift':' ended shift'))}
function addStaff(){let roles=['Cashier','Kitchen','Owner'];form('Add staff',field('name','Name','','text','required')+select('role','Role',roles)+field('shift','Shift'),f=>{d.staff.push({...f,role:roles[f.role]});save('Added staff')})}
function summary(m,offline=false){return grid(panel('Payment summary',methods.map(method=>row(method,money(sum(d.orders.flatMap(o=>o.payments).filter(p=>m.within(p)&&p.method===method),p=>p.amount)),'line')).join('')+row('Pending',money(sum(m.all.filter(o=>o.stage<5),due)),'line')),panel(offline?'Offline order summary':'Business summary',[['Sales',money(m.sales)],[offline?'Outlet expenses (all orders)':'Operating expenses',money(m.spend)],['New customers',d.customers.filter(c=>m.within({date:c.created})).length],['Returning customers',customerRows().filter(x=>x.a.length>1&&x.a.some(m.within)).length],offline?['Offline gross profit',money(m.gross)]:['Estimated profit',money(m.profit)]].map(r=>row(...r,'line')).join('')))}
function inventorySummary(){return panel('Current stock & dues','<p>Supplier balance '+money(sum(d.bills,due))+'</p>'+low().map(s=>row(safe(s.name),s.qty+' '+safe(s.unit),'line')).join(''))}
function closing(){
 let net=method=>{let total=a=>sum(a.filter(p=>p.date===date()&&p.method===method),p=>p.amount);return total(d.orders.flatMap(o=>o.payments))-total(d.expenses)-total(d.bills.flatMap(b=>b.payments))}
 form('Daily closing · '+date(),dailySummary()+'<p>Cash movement '+money(net('Cash'))+' · Net UPI '+money(net('UPI'))+'</p>'+['Review pending tickets & refunds','Check stock and waste','Verify expenses and supplier payments'].map(t=>'<label><input type=checkbox required> '+t+'</label>').join('')+field('open','Opening cash',0,'number','required')+field('cash','Physical cash','','number','required')+field('upi','Actual net UPI','','number','required min=-99999999'),f=>{d.closes.unshift({...f,date:date(),expected:f.open+net('Cash'),digital:net('UPI')});save('Daily closing')})
}
function settings(){return panel('Outlet settings','<p>'+safe(d.name)+' · '+(d.demo?'Sample transactions':'Outlet')+'</p><p>Set opening stock and actual ingredient costs before taking orders.</p><div class=tabs>'+(d.restaurantName?'':btn('Rename outlet','renameOutlet()'))+btn('Download backup','backup()')+(d.demo?btn('Clear sample records','clearDemo()'):'')+'</div>')}
function renameOutlet(){form('Outlet',field('name','Name',d.name,'text','required'),f=>{d.name=f.name;save('Renamed outlet')})}
function backup(){let a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(d)],{type:'application/json'}));a.download=(d.restaurantName||'chakhna')+'-'+date()+'.json';a.click()}
function clearDemo(){if(prompt('This clears ALL transactions, customers, suppliers, staff except the owner, and logs including your test entries. Menu and stock items remain with zero quantities. Type CLEAR to continue.')!=='CLEAR')return
 for(let k of ['orders','expenses','log','customers','moves','offers','bills','closes'])d[k]=[]
 d.staff.length=1;actor=0;d.demo=false;d.stock.forEach(s=>s.qty=0);d.suppliers=[{name:'Local supplier'}];save('Initialized outlet')}




document.addEventListener('click',e=>{if(!e.target.closest('aside,.mobile'))document.body.classList.remove('open')})
document.addEventListener('keydown',e=>{if(e.key==='Escape')document.body.classList.remove('open')})

function liveTotals(m,full=false){
 if(role()!=='Owner')return ''
 const open=m.all.filter(active),valid=m.all.filter(o=>o.stage<5)
 const collections=sum(d.orders.flatMap(o=>o.payments).filter(m.within),x=>x.amount)
 const stats=[['Open orders · '+open.length,sum(open,o=>o.total)],['Collected',collections],['Balance due',sum(valid,due)]]
 if(full)stats.unshift(['Sales · '+m.done.length+' completed',m.sales])
 if(full)stats.push(['Est. net profit',m.profit])
 return '<section class="liveTotals">'+row('<b>'+['Today','Yesterday','Last 7 days','Last 30 days'][period]+' · '+m.all.length+' orders</b>',page==='Reports'?'':link('Reports','View reports'))+'<div class="totalsList">'+stats.map(([name,value])=>'<div><small>'+name+'</small><strong>'+money(value)+'</strong></div>').join('')+'</div><small>'+(m.all.length?'Open bills move to sales on completion. Collections include recorded payments less refunds.':'No orders recorded for this period. New bills appear here as soon as they are placed.')+'</small></section>'
}
if (staticDemo && new URLSearchParams(location.search).get('demo') === 'three-matches') {
 window.addEventListener('load', async () => {
  for (let attempt=0; attempt<100 && (typeof d==='undefined' || !d || busy); attempt++) await new Promise(resolve=>setTimeout(resolve,50))
  if (!d || busy) return
  const target = location.hash === '#kitchen' ? 'Kitchen' : 'Orders'
  const demoStock = new URLSearchParams(location.search).get('stock') === 'demo'
  history.replaceState(null, '', location.pathname + location.hash)
  const batch = 'three-matches-v1'
  if (!d.orders.some(order => order.demoBatch === batch)) {
   const i = d.products.findIndex(product => product.name === 'Chicken Fry')
   if (i < 0) return alert('Chicken Fry is missing from this menu.')
   let id = d.orders.reduce((max, order) => Math.max(max, order.id), 1000)
   for (const name of ['Aman', 'Riya', 'Kabir']) {
    const item = makeLine(i, 1, 'Pack')
    d.orders.unshift({
     id: ++id, demoBatch: batch, date: date(), time: time(), stage: 0,
     staff: actor, channel: 'Counter', notes: 'Same order demo', taste: '',
     customer: null, guest: name + ' (Test)', discount: 0, tip: 0, coupon: 0,
     total: item.price, items: [item], payments: []
    })
   }
   await save('Added 3 matching test orders')
  }
  if (demoStock && d.stock.every(s=>s.qty===0) && !d.moves.length &&
      d.orders.every(o=>o.demoBatch===batch)) await addDemoInventory()
  nav(target)
 })
}
