;(()=>{
 let ctx,buffer,ring,preview,control
 function stop(){
  if(ring){ring.stop();ring=null}
  if(preview){preview.stop();preview=null}
 }
 function play(loop){
  if(!buffer){
   // Three short attention pulses with softened edges, followed by a pause.
   const rate=ctx.sampleRate
   buffer=ctx.createBuffer(1,rate*2,rate)
   const samples=buffer.getChannelData(0)
   for(let i=0;i<rate*.9;i++){
    const t=(i/rate)%.3
    if(t>=.21)continue
    const envelope=Math.min(1,t/.009,(.21-t)/.025)
    const phase=2*Math.PI*925*t
    samples[i]=envelope*(.76*Math.sin(phase)+.2*Math.sin(phase*2))
   }
  }
  const sound=ctx.createBufferSource()
  sound.buffer=buffer
  sound.loop=loop
  sound.connect(ctx.destination)
  sound.start()
  return sound
 }
 function sync(){
  if(!control)return stop()
  const count=Number(control.getAttribute('pending'))||0
  const enabled=ctx?.state==='running'
  control.label.textContent=count?count+' awaiting acceptance':''
  control.label.style.padding=count?'8px 12px':'0'
  control.button.textContent=enabled?'Sound on · Test':'Enable sound & test'
  control.button.disabled=!!(enabled&&count)
  if(!count&&ring)stop()
  if(count&&enabled&&!ring){stop();ring=play(true)}
 }
 function enable(test=false){
  try{
   if(!ctx){
    const Context=window.AudioContext||window.webkitAudioContext
    ctx=new Context()
    ctx.onstatechange=sync
   }
   if(ctx.state!=='running')ctx.resume().then(sync).catch(sync)
   sync()
   if(test&&!ring&&control){
    stop()
    preview=play(false)
   }
  }catch{
   if(control)control.button.textContent='Sound unavailable · Retry'
  }
 }
 class KitchenBell extends HTMLElement{
  static get observedAttributes(){return ['pending']}
  connectedCallback(){
   control=this
   this.style.cssText='display:flex;align-items:center;flex-wrap:wrap;gap:10px;margin:10px 0'
   this.label=document.createElement('strong')
   this.label.setAttribute('role','status')
   this.label.style.cssText='background:#ae2418;color:white;border-radius:9px;font-size:14px'
   this.button=document.createElement('button')
   this.button.type='button'
   this.button.onclick=()=>enable(true)
   this.replaceChildren(this.label,this.button)
   enable()
  }
  attributeChangedCallback(){if(control===this)sync()}
  disconnectedCallback(){if(control===this){control=null;stop()}}
 }
 customElements.define('kitchen-bell',KitchenBell)
 document.querySelector('#bell')?.closest('body')?.querySelector('form')?.addEventListener('submit',()=>enable())
 document.addEventListener('click',()=>{if(control&&ctx?.state!=='running')enable()},true)
 window.addEventListener('pagehide',stop)
 window.addEventListener('pageshow',sync)
})()
