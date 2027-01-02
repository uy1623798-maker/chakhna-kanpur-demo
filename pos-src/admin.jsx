import {Channels,online,Retention} from './channels.jsx'
import {findMatches,MatchBoard} from './Matches.jsx'
import React,{useState,useEffect,useLayoutEffect} from 'react'
import {createRoot} from 'react-dom/client'
import {flushSync} from 'react-dom'

// Existing report and form templates remain isolated from React-managed controls.
function Template({html}){
 return <div style={{display:'contents'}} dangerouslySetInnerHTML={{__html:html}}/>
}
function Icon({name}){
 const key=name.replace(/(^|-)([a-z0-9])/g,(_,dash,c)=>c.toUpperCase())
 const parts=lucide.icons[key]||[]
 return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{parts.map(([type,attrs],i)=>React.createElement(type,{...attrs,key:i}))}</svg>
}
function Sidebar(){
 const count=d.orders.filter(active).length
 function item(name,icon){
  return <button key={name} aria-current={page===name?'page':undefined} className={page===name?'selected':''} onClick={()=>nav(name)}><Icon name={icon}/>{name}{name==='Kitchen'&&count>0&&<b title="Open counter orders">{count}</b>}</button>
 }
 return <aside><button className="closeSide" onClick={()=>document.body.classList.remove('open')}>Close menu <Icon name="x"/></button><a className="rmBrand" href="https://restomaxim.com" target="_blank" rel="noopener"><img src="restoMaxim.svg" alt="restoMaxim"/></a>
 {Object.entries(groups).map(([group,links])=>Object.keys(links).some(allowed)&&<React.Fragment key={group}>
  <h5>{group}</h5>{Object.entries(links).filter(([name])=>allowed(name)).map(([name,icon])=>item(name,icon))}
 </React.Fragment>)}
 <footer><a className="rmLink" href="https://restomaxim.com" target="_blank" rel="noopener">restomaxim.com ↗</a>{allowed('Settings')&&item('Settings','settings')}<button onClick={switchUser}><Icon name="repeat-2"/>Switch operator</button></footer></aside>
}
function Header(){
 const u=d.staff[actor]
 return <header><div className="row left">
 <button aria-label="Menu" className="mobile" onClick={()=>document.body.classList.toggle('open')}><Icon name="menu"/></button>
 <img className="outletLogo" src={d.storefront===false?"restoMaxim.svg":"chakhna.svg"} alt=""/><div className="row left outletName"><b>{d.restaurantName||'Chakhna'}</b><small>{d.name} Outlet</small></div>{(staticDemo||d.demo)&&<span className="badge gray">{staticDemo?'Browser demo':'Demo'}</span>}</div>
 <div className="row left">{allowed('Reports')&&<button aria-label="Alerts" onClick={alerts} className="bell"><Icon name="bell"/>{low().length>0&&<em/>}</button>}
 <button className="profile" onClick={switchUser}><span className="avatar">{u.name.split(' ').map(s=>s[0]).join('').slice(0,2)}</span><span className="who">{u.name}<small>{u.role}</small></span><Icon name="chevron-down"/></button></div></header>
}
function Connection(){
 const [info,setInfo]=useState(null)
 useEffect(()=>{
  let stopped=false
  async function refresh(){
   try{
    const response=await fetch('/activity',{cache:'no-store',signal:AbortSignal.timeout(4000)})
    const data=await response.json()
    if(!stopped)setInfo(data)
   }catch{if(!stopped)setInfo(false)}
  }
  refresh();const timer=setInterval(refresh,3000)
  return ()=>{stopped=true;clearInterval(timer)}
 },[])
 const open=d.orders.filter(o=>o.webToken&&o.stage===0)
 const last=t=>new Date(t).toLocaleTimeString('en-IN')
 if(info===null)return null
 return <div style={{padding:'12px 3%',background:'#fff',borderBottom:'1px solid #eee',fontSize:13,lineHeight:1.9,overflowWrap:'anywhere'}}>
 {info?<><span className="badge green">Laptop connected</span> {info.seen?Date.now()-info.seen<15000?'Customer page active':'Last customer connection '+last(info.seen):'Waiting for customer page'}
 {info.url&&<><br/>Phone link · <a target="_blank" rel="noopener" href={info.url+'/'}>{info.url}</a></>}
 {info.rejected>info.placed&&' · Order submission failed at '+last(info.rejected)}
 {open.length>0&&<button className="link" onClick={()=>nav('Orders')}>{open.length} new pickup · #{open[0].id}</button>}</>:'Laptop disconnected · Check the outlet server'}</div>
}
function Ticket({order:o,matches}){
 return <section id={"ticket-"+o.id} tabIndex={-1} className="orderTicket"><div className="row head"><h3>#{o.id} · {o.time}</h3><Template html={tick(o.stage)}/></div>
 {matches.map((g,i)=><div className="ticketMatch" key={i}>{g.exact?'Same order':g.title} · {g.rows.filter(r=>r.order!==o).map(({order:t})=>'#'+t.id+' '+(t.guest||d.customers[t.customer]?.name||'Walk-in')).join(', ')}</div>)}
 <b>{o.customer!=null&&cid(o.customer)+' · '}{o.guest||d.customers[o.customer]?.name||'Walk-in'}</b>
 <p>{o.channel} · {o.taste||'Regular'}</p>
 {o.items.map((x,j)=><div className="row line" key={j}><Template html={photo(x.i)}/><button className="plain" onClick={()=>finishLine(o.id,j)}>{x.done||o.stage===3?'☑ ':'☐ '}{x.qty} × {x.title||d.products[x.i].name}</button>{o.stage===2&&<span className={'badge '+(x.done?'green':x.preparing?'orange':'gray')}>{x.done?'Ready':x.preparing?'Preparing':'Pending'}</span>}<span className="badge gray">{x.mode||'Pack'}</span></div>)}
 <p>{o.notes}</p><Template html={usageView(o)}/>
 <div className="tabs"><button className="primary" onClick={()=>transition(o.id,o.stage+1)}>{['Accept','Start preparing','Mark ready','Complete'][o.stage]}</button>
 {role()!=='Kitchen'&&<><button onClick={()=>detail(o.id)}>Bill · {money(o.total)}</button><Template html={paymentBadge(o)}/>{o.stage<3&&<button onClick={()=>amend(o.id)}>+ Item</button>}</>}</div></section>
}
export function LocalOrders({kitchenOnly,showOnline}){
 const list=d.orders.filter(o=>online(o)===showOnline)
 const [query,setQuery]=useState(''),[status,setStatus]=useState(!kitchenOnly&&window.openUnpaid?'Unpaid':'All')
 useLayoutEffect(()=>{if(!kitchenOnly)window.openUnpaid=false},[])
 if(kitchenOnly){
  const open=list.filter(active).reverse()
  const matches=findMatches(open)
 return <><MatchBoard groups={matches}/>
 <div className="tiles">{open.length?open.map(o=><Ticket key={o.id} order={o} matches={matches.filter(g=>g.rows.some(r=>r.order===o))}/>):<p>No open tickets</p>}</div></>
 }
 const history=list.filter(o=>(status==='All'||status===stages[o.stage]||status==='Open'&&active(o)||status==='Unpaid'&&o.stage<5&&due(o)>0)&&
 [o.id,o.guest,d.customers[o.customer]?.name,d.customers[o.customer]?.phone,o.customer!=null?cid(o.customer):'',o.channel,o.date,o.time,o.total,stages[o.stage]].join(' ').toLowerCase().includes(query.toLowerCase()))
 return <section><h3>Offline orders · {history.length}</h3>
 <small>Select an order ID to view the bill or update its status.</small><input style={{marginTop:14,width:'100%'}} type="search" placeholder="Search…" value={query} onChange={e=>setQuery(e.target.value)}/>
 <div className="tabs">{filters.map(v=><button key={v} className={v===status?'selected':''} onClick={()=>setStatus(v)}>{v}</button>)}</div>
 <Template html={orderTable(history)}/></section>
}
function QuickMenu(){
 const scroll=direction=>document.querySelector('.dishRail').scrollBy({left:direction*420,behavior:'smooth'})
 return <div className="quickMenu">
 <div className="row"><h3>Quick order</h3><div className="row left">
 <button className="link" onClick={()=>startOrder()}>Full menu <Icon name="arrow-right"/></button>
 {[-1,1].map(n=><button key={n} aria-label={n<0?'Previous dishes':'More dishes'} onClick={()=>scroll(n)}><Icon name={n<0?'chevron-left':'chevron-right'}/></button>)}</div></div>
 <div className="dishRail">{saleItems().map(({p,i})=><button key={i} onClick={()=>startOrder(i)}>
 <Template html={photo(i)}/><span><b>{p.name}</b><strong>{money(p.price)}</strong></span><Icon name="plus"/>
 </button>)}</div></div>
}
function Home(){
 const [quick,showQuick]=useState(false),[details,showDetails]=useState(false)
 const unpaid=d.orders.filter(o=>o.stage<5&&due(o)>0)
 const actions=[
  ['Kitchen','chef-hat','View tickets',()=>nav('Kitchen')],
  ['Unpaid bills','receipt-text',unpaid.length+' counter bills',()=>{window.openCounterOrders=true;window.openUnpaid=true;nav('Orders')}],
  ['Inventory','boxes',low().length+' low stock',()=>nav('Inventory')],
  ['Customers','users','Find or add',()=>nav('Customers')]
 ]
 return <>
 <div className="shortcuts">{actions.map(([title,icon,caption,action])=><button key={title} onClick={action}><span><Icon name={icon}/></span><div><b>{title}</b><small>{caption}</small></div></button>)}</div>
 <Channels/>
 <div className="homeActions">
 <button aria-expanded={quick} onClick={()=>showQuick(!quick)}><Icon name="utensils"/>Quick order<Icon name={quick?'chevron-up':'chevron-down'}/></button>
 <button aria-expanded={details} onClick={()=>showDetails(!details)}><Icon name="trending-up"/>Counter details<Icon name={details?'chevron-up':'chevron-down'}/></button>
 <button onClick={()=>nav('Reports')}><Icon name="chart-no-axes-combined"/>Reports<Icon name="arrow-right"/></button>
 </div>
 {quick&&<QuickMenu/>}
 {details&&<Dashboard/>}
 </>
}
function Dashboard(){
 const m=metrics(),prev=metrics(1)
 m.values[3]=m.gross;prev.values[3]=prev.gross
 const chart=overviewChart(m,prev)
 const colors=['#de1727','#242426','#de1727','#242426']
 const names=[period?'Total sales':'Today’s sales','Total orders','Avg. order value','Offline gross profit']
 return <><h3 className="rmRegister">Offline orders · POS <small>Counter only</small></h3><div className="cards">{m.values.map((v,i)=>{
 const old=prev.values[i],pct=old?(v-old)/Math.abs(old)*100:0
 return <section key={i} className="metric" style={{'--color':colors[i]}}>
 <div className="row left"><span><Icon name={['indian-rupee','shopping-bag','receipt-text','trending-up'][i]}/></span>{names[i]}</div>
 <strong>{i===1?v:money(v)}</strong><small><span className={'badge '+(pct>=0?'green':'red')}>{pct>=0?'↗ ':'↘ '}{Math.abs(pct).toFixed(1)}%</span> vs {period?'prior period':'yesterday'}</small>
 <svg className="spark" viewBox="0 -3 94 38" dangerouslySetInnerHTML={{__html:trend(hourly(m,i).slice(chart.lo,chart.hi+1),colors[i],i)}}/></section>
 })}</div>
 <Template html={liveTotals(m)}/>
 <div className="grid"><Template html={panel('Counter sales by hour',chart.chart,'<small class="legend">● '+(period?'Selected':'Today')+'　<span>● '+(period?'Previous':'Yesterday')+'</span></small>')}/>
 <section><Heading name="Top selling items" target="Reports"/>{m.top.length?m.top.slice(0,5).map(x=><div key={x.i} className="row item"><div className="row left"><Template html={photo(x.i)}/><b>{x.name}</b></div><small>{x.qty} sold</small><b>{money(x.value)}</b></div>):<p>No completed sales</p>}</section></div>
 <div className="grid"><section><Heading name="Recent orders" target="Orders"/><Template html={orderTable(m.all.slice(0,6),true)}/></section>
 <section><Heading name={'Stock alerts · '+low().length} target="Inventory"/>{low().length?low().map((s,i)=><div className="row alert" key={i}><div className="row left"><Icon name="triangle-alert"/>{s.name}</div><span className={'badge '+(s.qty?'orange':'red')}>{s.qty} {s.unit}</span></div>):'Stock levels healthy'}</section></div>
 <Template html={summary(m,true)}/></>
}
function Heading({name,target}){
 return <div className="row head"><h3>{name}</h3><button className="link" onClick={()=>nav(target)}>View all <Icon name="arrow-right"/></button></div>
}
function Admin(){
 useLayoutEffect(()=>{icons()})
 const screens={'Menu & pricing':menu,Inventory:inventory,Expenses:expenses,Suppliers:suppliers,Staff:staff,Reports:reports,Marketing:marketing,Settings:settings}
 return <><Sidebar/><main><Header/>{!staticDemo&&(cloudOutlet?<div className="row rmTools"><small id="outletSync" role="status">{connected?'Outlet synced · '+checked:'Checking outlet…'}</small>{activeBranch&&<a href="/network.html">Switch branch</a>}<form style={{margin:0}} onSubmit={async e=>{e.preventDefault();const response=await fetch(activeBranch?"/api/auth/network":"/api/pos/logout",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"logout"})});if(response.ok||response.status===401)location.replace(activeBranch?"/network.html":"/pos/login.html");else alert("Sign out failed. Retry.")}}><button>Sign out</button></form></div>:<Connection/>)}<article>
 {allowed("Inventory")&&d.pendingWebStock?.length>0&&<button className="badge orange" onClick={()=>nav("Inventory")}>Website inventory pending · {d.pendingWebStock.length} · Review stock →</button>}
 <div className="row title"><h1>{page==='Overview'?'Overview':page}</h1><div className="row left">
 {['Overview','Reports','Expenses'].includes(page)&&<label className="period"><Icon name="calendar-days"/><select aria-label="Sales period" value={period} onChange={e=>{period=+e.target.value;render()}}>{['Today','Yesterday','Last 7 days','Last 30 days'].map((s,i)=><option key={i} value={i}>{s}</option>)}</select></label>}
 {['Overview','Orders'].includes(page)&&<button className="primary" onClick={startOrder}><Icon name="shopping-cart"/>New Order</button>}</div></div>
 {role()==='Owner'&&(page==='Marketing'||page==='Overview')&&<Retention key={"retention-"+page} overview={page==='Overview'}/>}
 {page==='Reports'&&<Channels key="report-totals"/>}
 {page==='Overview'?<Home/>:page==='Orders'||page==='Kitchen'||page==='Customers'?<Channels key={"channels-"+page}/>:<Template key={"screen-"+page} html={screens[page]()}/>}
 </article></main></>
}
const root=createRoot(document.getElementById('root'))
window.render=()=>flushSync(()=>root.render(<Admin/>))
