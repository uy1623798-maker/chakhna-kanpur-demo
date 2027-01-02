import {LocalOrders} from './admin.jsx'
import React,{useState,useEffect} from 'react'
export const online=o=>false
const day=t=>new Date(t).toLocaleDateString('sv-SE',{timeZone:'Asia/Kolkata'})
const advance={Received:['Accepted','Declined'],Accepted:['Preparing','Cancelled'],Preparing:['Ready','Cancelled'],'Out for delivery':['Completed']}
function useWebsiteRevision(){
 const [revision,reload]=useState(0)
 useEffect(()=>{
  const refresh=()=>{if(!document.hidden)reload(n=>n+1)}
  document.addEventListener('visibilitychange',refresh)
  window.addEventListener('website-orders-updated',refresh)
  return ()=>{
   document.removeEventListener('visibilitychange',refresh)
   window.removeEventListener('website-orders-updated',refresh)
  }
 },[])
 return revision
}
export function Channels(){
 const [feed,set]=useState(null),[error,warn]=useState(''),[busyId,lock]=useState('')
 const [channel,choose]=useState(page==='Kitchen'?'All':page==='Orders'&&window.openCounterOrders?'Offline':'Online')
 useEffect(()=>{if(page==='Orders'&&window.openCounterOrders){choose('Offline');window.openCounterOrders=false}})
 const revision=useWebsiteRevision()
 useEffect(()=>{
  let closed=false,timer
  async function read(){
   try{
    if(document.hidden&&page!=='Kitchen')return
    const early=revision===0&&window.posSalesPage===page&&window.posSales
    window.posSales=null
    const r=(early&&await early)||await posFetch('/api/pos/channels?view='+(page==='Reports'?'overview':page.toLowerCase()),{cache:'no-store',signal:AbortSignal.timeout(9000)})
    if(r.status===401)return location.replace('/pos/login.html'+(location.hash==='#kitchen'?'#kitchen':''))
    if(!r.ok)throw Error()
    const data=await r.json()
    if(!closed){set(data);warn('')}
   }catch{if(!closed)warn('Website sync interrupted. Retrying…')}
   finally{if(!closed)timer=setTimeout(read,page==='Customers'?7000:page==='Kitchen'?2500:5000)}
  }
  read();return()=>{closed=true;clearTimeout(timer)}
 },[revision])
 async function update(o,status){
  lock(o.id)
  try{
   const r=await posFetch('/api/pos/website-orders',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id:o.id,previous:o.status,status})})
   if(!r.ok)throw Error()
   set(current=>current&&({...current,open:current.open.map(row=>row.id===o.id?{...row,status}:row)}))
   if(status==='Ready')refreshOutlet()
   window.dispatchEvent(new Event('website-orders-updated'))
   bus?.postMessage('website-orders-updated')
  }catch{warn('Update failed. Check the current status before retrying.')}
  finally{lock('')}
 }
 if(page==='Customers')return <Directory accounts={feed?.customers} error={error}/>
 const local=d.orders,web=feed?.open||[],count=flag=>local.filter(o=>active(o)&&online(o)===flag).length
 if(page==='Overview'||page==='Reports'){
  const m=metrics(0,false)
  let webSales=0,webCount=0,food=0,known=true,honey=false
  for(const r of feed?.sales||[]){
   if(!m.within({date:r.day}))continue
   webSales+=r.paise
   webCount+=r.orders
   if(r.incomplete||!r.lines?.length)known=false
   for(const line of r.lines||[]){
    const matches=d.products.filter(p=>(p.menuName||p.name)===line.name)
    let product=matches.length===1?matches[0]:matches.find(p=>p.price===line.price)
    if(!matches.length&&line.name==='Honey Chilli Potato'){
     product=d.products.find(p=>p.name==='Chilli Potato')
     honey=true
     food+=5*line.qty
    }
    if(!product?.recipe?.some(Boolean)||!Number.isFinite(cost(product)))known=false
    else food+=cost(product)*line.qty
   }
  }
  const counter=Math.round(m.sales*100),total=counter+webSales
  const expenses=Math.round((m.gross-m.profit)*100)
  const webShare=total?Math.round(expenses*webSales/total):0
  const webNet=known?webSales-Math.round(food*100)-webShare:null
  const counterNet=Math.round(m.gross*100)-expenses+webShare
  const cards=[
   ['All orders',total,webCount+m.done.length,known?webNet+counterNet:null],
   ['Online orders · Website',webSales,webCount,webNet],
   ['Offline orders · POS',counter,m.done.length,counterNet]
  ]
  return <section className="channelBox"><div className="row"><h3>Live sales &amp; profit</h3><small>{error||(!connected?'Counter sync interrupted':feed?'● Updated '+new Date(feed.at).toLocaleTimeString('en-IN'):'Connecting…')}</small></div>
   <div className="channelGrid">{cards.map(([label,sales,n,net],i)=><div key={label}>
    <span>{label}</span><strong>{!feed&&i!==2?'—':money(sales/100)}</strong>
    <small>{!feed&&i!==2?'Loading':n+' completed'}</small>
    <div className="channelNet"><small>Est. net profit</small><b>{!feed?'—':net===null?'Cost unavailable':money(net/100)}</b></div>
   </div>)}</div>
   {honey&&known&&<p>Honey Chilli Potato cost is estimated using Chilli Potato plus ₹5 per serving for honey.</p>}
   <details className="salesInfo"><summary>How sales and profit are calculated</summary><small>Completed orders by order date. Online costs use current recipes. Offline sales and profit include recorded tips. Offline costs use saved bills. Expenses and stock losses are split by sales share, or assigned to POS when sales are zero.</small></details></section>
 }
 const show=channel==='Online',kitchen=page==='Kitchen',all=kitchen&&channel==='All'
 return <>{kitchen&&<div className="row"><h3>Kitchen queue</h3><small id="signal">{connected?'Counter synced · '+checked:'Counter sync paused'}</small></div>}
 {kitchen&&<kitchen-bell pending={local.filter(o=>o.stage===0).length+web.filter(o=>o.status==='Received').length}/>}
 <div className="tabs">{kitchen&&<button className={all?'selected':''} onClick={()=>choose('All')}>All tickets · {count(false)+web.length}</button>}<button className={show?'selected':''} onClick={()=>choose('Online')}>Online orders · {web.length+count(true)} open</button><button className={channel==='Offline'?'selected':''} onClick={()=>choose('Offline')}>Offline orders · {count(false)} open</button></div>
 {error&&<p role="alert">{error}</p>}
 {kitchen&&!show&&<><h3>Offline · Counter &amp; phone</h3><LocalOrders kitchenOnly showOnline={false}/></>}
 {(show||all)&&<WebTable rows={feed&&[...feed.open,...(page==='Orders'?feed.history:[])]} update={update} busy={!!busyId}/>}
 {!kitchen&&!show&&<LocalOrders kitchenOnly={page==='Kitchen'} showOnline={false}/>}</>
}

function OrderInfo({o}){
 const phone=o.phone
 return <div className="webInfo">
 <dl>{[
 ['Customer',o.contact||'Name unavailable'],
 ['Mobile',phone&&/^[6-9]\d{9}$/.test(phone)?<a href={'tel:+91'+phone}>{phone}</a>:phone||'Unavailable'],
 ['Customer ID',code(o)],
 ['Ordered',new Date(o.createdAt).toLocaleString('en-IN',{timeZone:'Asia/Kolkata'})+' IST'],
 ['Fulfilment',o.mode||'Unavailable'],
 ['Address',o.mode==='Pickup'?'Pickup at outlet':o.address||'No address provided'],
 ['Instructions',o.notes||'None']
 ].map(([label,value])=><div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
 {o.items?.map(x=><div className="webLine" key={x.key}><span>{x.qty} × {x.name}</span><b>{money(x.qty*x.price)}</b></div>)}
 <div className="webLine"><strong>Order total</strong><strong>{money(o.totalPaise/100)}</strong></div>
 </div>
}

const code=o=>'C'+String(o.customer.customerNumber).padStart(3,'0')
function WebTable({rows,update,busy}){
 const [query,search]=useState(''),[expanded,expand]=useState(null)
 const groups=new Map()
 for(const o of rows||[]){
  if(!groups.has(o.customerId))groups.set(o.customerId,[])
  groups.get(o.customerId).push(o)
 }
 const q=query.trim().replace(/^#/,'').toLowerCase()
 const list=[...groups.values()].filter(group=>group.some(o=>[code(o),o.id,o.contact,o.phone,o.address,o.status,o.mode,...(o.items||[]).map(x=>x.name)].join(' ').toLowerCase().includes(q)))
 return <section className="webTable">
 <header><h3>{page==='Kitchen'?'Online · Website':'Online customers'} · {list.length}</h3><input type="search" aria-label="Search customers" placeholder="Name, ID, mobile or dish" value={query} onChange={e=>search(e.target.value)}/></header>
 {!rows?<p>Loading…</p>:!list.length?<p>{q?'No matches.':'No website orders.'}</p>:
 <div className="webScroll"><table aria-label="Customer orders"><thead><tr>{['Customer ID','Customer','Mobile','Orders','Open','Completed sales','Details'].map(h=><th key={h}>{h}</th>)}</tr></thead>
 <tbody>{list.map(group=>{
 const first=group[0],id=first.customerId
 const pending=group.filter(o=>advance[o.status]||o.status==='Ready')
 const show=expanded===id
 const total=group.reduce((v,o)=>v+(o.status==='Completed'?o.totalPaise:0),0)
 return <React.Fragment key={id}><tr>
 <td><b>{code(first)}</b></td><td>{first.contact||'—'}</td>
 <td>{first.phone?<a href={'tel:+91'+first.phone}>{first.phone}</a>:'—'}</td>
 <td>{group.length}</td><td>{pending.length}</td><td>{page==='Kitchen'?'—':money(total/100)}</td>
 <td><button className="webMore" aria-expanded={show} onClick={()=>expand(show?null:id)}>{show?'Hide history':'All orders'} {show?'▴':'▾'}</button></td></tr>
 {(show?group:pending).map(o=>{
 const steps=o.status==='Ready'?[o.mode==='Delivery'?'Out for delivery':'Completed']:advance[o.status]||[]
 return <tr key={o.id}><td colSpan={7}><b>#{o.id.slice(0,8)} · {day(o.createdAt)} </b> <span className={'webState '+o.status.split(' ')[0]}>{o.status}</span> {money(o.totalPaise/100)}
 {steps.length?<OrderInfo o={o}/>:<details><summary>Order details</summary><OrderInfo o={o}/></details>}
 {steps.map((v,i)=><button key={v} className={i?'webMore':'primary'} disabled={busy} onClick={()=>update(o,v)}>{{Accepted:'Accept',Preparing:'Start prep',Ready:'Mark ready',Completed:'Complete',Declined:'Decline',Cancelled:'Cancel'}[v]||v}</button>)}</td></tr>
 })}
 </React.Fragment>
 })}</tbody></table></div>}
 </section>
}

function mobileKey(value){
 const digits=String(value||'').replace(/\D/g,'')
 return digits.match(/^(?:91|0)?([6-9]\d{9})$/)?.[1]||''
}
function directoryRows(accounts){
 const rows=[],phones=new Map(),locals=new Map(),byNumber=new Map()
 function index(map,key,row){
  if(key)map.set(key,map.has(key)?null:row)
 }
 for(const a of accounts){
  const orders=a.orders.map(o=>({id:o.id,source:'Online',date:day(o.createdAt),time:new Date(o.createdAt).toLocaleTimeString('en-GB',{timeZone:'Asia/Kolkata'}),status:o.status,total:o.totalPaise,details:o.summary,contact:[o.contact,o.phone,o.mode,o.address].filter(Boolean).join(' · ')}))
  const phone=a.mobile||a.orders.find(o=>o.phone)?.phone
  const row={id:code({customer:a}),name:a.name||a.orders[0]?.contact,phone,orders,web:orders.length}
  rows.push(row)
  byNumber.set(a.customerNumber,row)
  const numbers=new Set([a.mobile,...a.orders.map(o=>o.phone)].map(mobileKey).filter(Boolean))
  for(const n of numbers)index(phones,n,numbers.size===1?row:null)
 }
 d.customers.forEach((c,i)=>index(locals,mobileKey(c.phone),i))
 const counter=new Map()
 d.customers.forEach((c,i)=>{
  const key=mobileKey(c.phone)
  let row=locals.get(key)===i&&phones.get(key)
  if(!row){row={id:cid(i),name:c.name,phone:c.phone,orders:[],web:0};rows.push(row)}
  row.local=i
  counter.set(i,row)
 })
 for(const o of d.orders){
  let row=byNumber.get(o.webCustomerNumber)||counter.get(o.customer)
  if(!row){
   row={id:'Guest #'+o.id,name:o.guest||'Walk-in',orders:[],web:0}
   rows.push(row)
  }
  row.orders.push({id:o.id,source:'Offline',date:o.date,time:o.time,status:stages[o.stage],total:Math.round(o.total*100),contact:[o.guest,o.channel,'Food bill '+money(billBase(o)),'Tip '+money(o.tip||0),...o.payments.map(p=>p.method+' '+money(p.amount))].filter(Boolean).join(' · '),details:o.items.map(x=>x.qty+' × '+(x.name||d.products[x.i]?.name||'Item')).join('\n')})
 }
 for(const r of rows){
  r.orders.sort((a,b)=>(b.date+b.time).localeCompare(a.date+a.time))
  const done=r.orders.filter(o=>o.status==='Completed')
  r.visits=done.length
  r.spend=done.reduce((n,o)=>n+o.total,0)
 }
 return rows.sort((a,b)=>(b.orders[0]?.date||'').localeCompare(a.orders[0]?.date||'')||b.spend-a.spend)
}
function Directory({accounts,error}){
 const [query,search]=useState(''),[expanded,expand]=useState(''),[filter,choose]=useState('All')
 const rows=directoryRows(accounts||[]),q=query.trim().toLowerCase()
 const list=rows.filter(r=>(filter==='All'||(filter==='Online'?r.web:r.orders.length-r.web))&&(!q||[r.id,r.name,r.phone,r.local!=null?cid(r.local):'',...r.orders.flatMap(o=>[o.contact,o.id,o.details])].join(' ').toLowerCase().includes(q)))
 return <section className="webTable">
 <header><h3>{list.length} records · {list.filter(r=>r.visits>1).length} returning</h3>
 <input type="search" aria-label="Search customers" placeholder="Name, ID, mobile or dish" value={query} onChange={e=>search(e.target.value)}/>
 <button className="primary" onClick={()=>editCustomer(d.customers.length)}>+ Customer</button></header>
 <div className="tabs">{['All','Online','Offline'].map(v=><button key={v} className={filter===v?'selected':''} onClick={()=>choose(v)}>{v}</button>)}</div>
 {error&&<p role="alert">{error}</p>}
 <p>Filters show customers by order source. Spend includes completed orders across both channels. Unidentified walk-ins appear per bill.</p>
 {!accounts&&!error&&<p>Loading website customers…</p>}
 {list.length?<div className="webScroll"><table aria-label="Customer directory"><thead><tr>{['ID','Customer','Mobile','Date of birth','Offer','Online','Offline','Last order','Total spend','Details'].map(h=><th key={h}>{h}</th>)}</tr></thead>
 <tbody>{list.map(r=>{
 const show=expanded===r.id,c=d.customers[r.local]
 return <React.Fragment key={r.id}><OfferRow key={r.id+":"+r.phone} r={r} directory stale={!!error} demo={new URLSearchParams(location.search).get("demo")==="retention"}>
 <td><b>{r.id}</b></td><td>{r.name||'Guest'} {r.visits>=5&&<span className="badge purple">VIP</span>}</td>
 <td>{mobileKey(r.phone)?<a href={'tel:+91'+mobileKey(r.phone)}>{r.phone}</a>:r.phone||'—'}</td>
 <td>{c||mobileKey(r.phone)?<button className="webMore" title="Edit date of birth" onClick={()=>{editCustomer(r.local??d.customers.length,{name:r.name,phone:mobileKey(r.phone),consent:false});document.querySelector('dialog [name=dob]')?.focus()}}>{c?.dob?c.dob.split('-').reverse().join('/'):'+ Add DOB'}</button>:'—'}</td>
 <td>{r.web}</td><td>{r.orders.length-r.web}</td><td>{r.orders[0]?.date||'—'}</td><td>{money(r.spend/100)}</td>
 <td><button className="webMore" aria-expanded={show} onClick={()=>expand(show?'':r.id)}>{show?'Hide':'View'} ({r.orders.length})</button></td></OfferRow>
 {show&&<tr><td colSpan={10}>
 {c&&<p><button className="webMore" onClick={()=>editCustomer(r.local)}>Edit POS profile · {cid(r.local)}</button> {c.name} · {c.area} · Birthday {c.dob||'—'}</p>}
 <p>{r.visits} completed · {Math.floor(r.spend/10000)} points</p>
 {r.orders.map(o=><details key={o.source+o.id}><summary><b>{o.source}</b> · #{String(o.id).slice(0,8)} · {o.date} {o.time} · {o.status} · {money(o.total/100)}</summary>
 <div style={{whiteSpace:'pre-wrap',overflowWrap:'anywhere',padding:12}}>{o.contact}<br/>{o.details}</div></details>)}
 </td></tr>}
 </React.Fragment>
 })}</tbody></table></div>:accounts&&<p>No matching customers.</p>}
 </section>
}

function awayCustomers(accounts,today){
 const rows=[]
 for(const r of directoryRows(accounts)){
  if(r.id.startsWith('Guest #'))continue
  const last=r.orders.find(o=>o.status==='Completed')
  if(!last)continue
  const days=(Date.parse(today)-Date.parse(last.date))/86400000
  if(days>=7)rows.push({...r,last,days})
 }
 return rows.sort((a,b)=>b.days-a.days||b.visits-a.visits)
}
let lastNotice=''
function OfferRow({r,demo,stale,directory,children}){
 const [opened,toggle]=useState(false),[offer,change]=useState(demo?'Enjoy 10% off your next visit this week.':''),[confirmed,confirmConsent]=useState(false)
 const phone=mobileKey(r.phone),profile=d.customers[r.local]
 const optedOut=profile?.consent===false
 const enabled=demo||!!phone&&!optedOut&&!stale
 const first=(r.name||'').trim().split(/\s+/)[0]
 const message=['Hi'+(first?' '+first:'')+'! 👋',directory?(profile?.dob?.slice(5)===date().slice(5)?'Happy birthday from '+(d.restaurantName||'Chakhna Kanpur')+'! 🎂':'A special offer for you from '+(d.restaurantName||'Chakhna Kanpur')+'!'):'We’ve missed you at '+(d.restaurantName||'Chakhna Kanpur')+'!',offer.trim(),'Show this message at the counter to claim your offer. See you soon!','Reply STOP to opt out of offers.'].filter(Boolean).join('\n')
 const ready=enabled&&!demo&&offer.trim()&&(profile?.consent===true||confirmed)
 const action=<td><button type="button" className="winChat" aria-expanded={opened} disabled={!enabled} onClick={()=>toggle(!opened)}>{opened?'Close':'WhatsApp'}</button>
 {!enabled&&<small style={{display:'block'}}>{stale?'Sync pending':!phone?'No mobile':'Opted out'}</small>}</td>
 const cells=React.Children.toArray(children)
 return <><tr>{directory?<>{cells.slice(0,4)}{action}{cells.slice(4)}</>:<><td>{r.id}</td><td><b>{r.name}</b></td>
 {action} <td>{r.phone||'—'}</td><td>{r.last.date}</td>
 <td><span className={'badge '+(r.days>=30?'red':'orange')}>{r.days} days</span></td><td>{r.last.source}</td><td>{r.visits}</td><td>{money(r.spend/100)}</td></>}</tr>
 {opened&&enabled&&<tr><td colSpan={directory?10:9}><div className="winDraft">
 <b>{directory?'Customer offer':'Welcome-back offer'} · {r.name}</b>
 {d.offers.length>0&&<div className="tabs">{d.offers.map((o,i)=><button type="button" key={i} onClick={()=>change('Get '+money(o.amount)+' off at the counter with code '+o.code+'.')}>{o.code} · {money(o.amount)} off</button>)}</div>}
 <label>Offer and validity<textarea rows={2} maxLength={350} value={offer} onChange={e=>change(e.target.value)} placeholder="Enter your offer, minimum spend and expiry date"/></label>
 <div className="winPreview">{message}</div>
 {demo?<small>Sample offer only. WhatsApp is disabled for demo numbers.</small>:<>
 {!profile?.consent&&<label><input type="checkbox" checked={confirmed} onChange={e=>confirmConsent(e.target.checked)}/> This customer agreed to WhatsApp offers.</label>}
 <small>Review and send in WhatsApp. Custom offers need to be applied at the counter.</small>
 {ready?<a className="winChat" target="_blank" rel="noopener noreferrer" href={'https://wa.me/91'+phone+'?text='+encodeURIComponent(message)}>Open WhatsApp ↗</a>:<button className="winChat" disabled>Open WhatsApp ↗</button>}
 </>}
 </div></td></tr>}</>
}
export function Retention({overview}){
 const revision=useWebsiteRevision()
 const [accounts,setAccounts]=useState(null),[error,setError]=useState(false),[query,search]=useState('')
 const demo=new URLSearchParams(location.search).get('demo')==='retention'
 const today=day(Date.now()),noticeKey='last-visit-reminder:'+d.outlet_id
 const preview=React.useMemo(()=>[{customerNumber:0,name:'Aarav Sharma · DEMO',mobile:'98XXX XX210',orders:[8,13,21].map((days,i)=>({
  id:'demo-'+i,createdAt:new Date(Date.parse(today)-days*86400000).toISOString(),status:'Completed',totalPaise:[21900,14900,9900][i]
 }))}], [today])
 useEffect(()=>{
  let closed=false,timer
  async function read(){
   try{
    if(demo){setAccounts(preview);return}
    if(document.hidden)return
    if(overview&&(lastNotice===day(Date.now())||localStorage.getItem(noticeKey)===day(Date.now())))return
    const r=await posFetch('/api/pos/channels?view=retention',{cache:'no-store',signal:AbortSignal.timeout(10000)})
    if(!r.ok)throw Error()
    const data=await r.json()
    if(!closed){setAccounts(data.customers);setError(false)}
   }catch{if(!closed)setError(true)}
   finally{if(!closed)timer=setTimeout(read,overview?30000:10000)}
  }
  read()
  return ()=>{closed=true;clearTimeout(timer)}
 },[overview,revision])
 const rows=React.useMemo(()=>accounts?awayCustomers(accounts,today).filter(r=>!demo||r.id==='C000'):[],[accounts,today,d.version])
 useEffect(()=>{
  if(!overview||!rows.length||error)return
  const show=()=>{
   if(page!=='Overview'||role()!=='Owner'||document.hidden||dialog.open||busy||lastNotice===(demo?'demo':today))return
   if(!demo&&localStorage.getItem(noticeKey)===today)return
   modal(demo?'Customer reminder · Demo':'Customer reminder','<p><b>'+rows.length+' customer'+(rows.length===1?' has':'s have')+' not ordered in 7+ days.</b></p><p>Review last visits and completed orders in Marketing.</p><div class="tabs">'+btn('View customers',go('Marketing'),'primary')+btn('Dismiss','dialog.close()')+'</div>')
   lastNotice=demo?'demo':today
   if(!demo)localStorage.setItem(noticeKey,today)
  }
  show()
  dialog.addEventListener('close',show)
  document.addEventListener('visibilitychange',show)
  return ()=>{dialog.removeEventListener('close',show);document.removeEventListener('visibilitychange',show)}
 },[rows,overview,error,today])
 if(overview)return null
 const q=query.trim().toLowerCase()
 const list=rows.filter(r=>[r.id,r.name,r.phone].join(' ').toLowerCase().includes(q))
 return <section className="webTable">
 <header><h3>No visit in 7+ days · {rows.length}</h3>
 <input type="search" aria-label="Search inactive customers" placeholder="Name, ID or mobile" value={query} onChange={e=>search(e.target.value)}/></header>
 {demo&&<p><b>Demo customer only</b> · No sales recorded. <a href="/pos/">Exit demo</a></p>}
 <p>Based on the most recent completed website or counter order, by date in Kanpur. Anonymous walk-ins are excluded.</p>
 {error&&<p role="alert">Customer sync interrupted. Retrying…</p>}
 {!accounts?(!error&&<p>Checking visits…</p>):!list.length?<p>{q?'No matching customers.':'No customers are overdue yet.'}</p>:
 <div className="webScroll"><table><thead><tr>{['ID','Customer','Offer','Mobile','Last visit','Days away','Last channel','Visits','Total spend'].map(h=><th key={h}>{h}</th>)}</tr></thead>
 <tbody>{list.map(r=><OfferRow key={r.id+":"+r.phone} r={r} demo={demo} stale={!!error}/>) }</tbody></table></div>}
 </section>
}
