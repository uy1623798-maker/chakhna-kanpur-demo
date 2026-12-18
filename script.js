const q=s=>document.querySelector(s);
const tour=q('.walkthrough'),stage=q('.walk-stage'),controls=q('.room'),views=q('.views'),gate=q('.entrance'),skip=q('#skip'),promptBtn=q('.scroll-prompt');
const clamp=x=>Math.max(0,Math.min(1,x));
let inside=false,inKitchen=false,start,angle=0;
for(const [wall,items] of [['.left',[0,1,5,6]],['.right',[2,3,4,8]]]){
 for(const n of items){
 const tile=document.createElement('div');
 tile.className='plate-shot';
 tile.style.setProperty('--pos',((39+n%5*284)/1256*100)+'% '+((343+Math.floor(n/5)*252)/774*100)+'%');
 q(wall).append(tile);
 }}
function turn(a){
 angle=Math.max(-1,Math.min(1,a));
 stage.style.setProperty(inKitchen?'--look':'--yaw',angle*90+'deg');
 document.querySelectorAll('[data-side]').forEach(b=>b.classList.toggle('active',+b.dataset.side===Math.round(angle)));
}
const kitchen=q('.kitchen'),film=q('video'),board=q('.center a');
board.onclick=e=>{e.preventDefault();travel(1)};
const waiter=q('.waiter');
let distance=0,target=0,tick=0,last=0;
function animateWalk(now){
 const dt=Math.min(50,now-last);
 last=now;
 distance+=(target-distance)*(1-Math.exp(-dt/64));
 if(Math.abs(target-distance)<.0004)distance=target;
 const phase=distance*4;
 const frame=Math.floor(phase*32)%32;
 const weight=Math.sin(phase*2*Math.PI);
 const lift=weight*weight;
 const depth=1/(1+.54*distance);
 const enter=clamp((distance-.64)/.36);
 waiter.hidden=distance===1;
 waiter.style.left=(50+8*(1-distance)**2)+'%';
 waiter.style.bottom=(4+5*distance+11*enter*enter)+'%';
 waiter.style.opacity=1-clamp((distance-.83)/.17);
 waiter.style.backgroundPosition=(frame%8*100/7)+'% '+Math.floor(frame/8)*100/3+'%';
 waiter.style.setProperty('--weight',weight*9+'%');
 waiter.style.transform='translateX(-50%) scale('+depth+') translate('+weight*2+'%,'+(-lift*.8)+'%) rotate('+weight*.65+'deg)';
 tick=distance===target?0:requestAnimationFrame(animateWalk);
}
function walk(progress){
 target=clamp(progress/.54);
 if(progress>=.55 || progress===0)distance=target;
 if(!tick)tick=requestAnimationFrame(animateWalk);
}
function render(){
 const progress=clamp(-tour.getBoundingClientRect().top/(tour.offsetHeight-stage.offsetHeight));
 walk(progress);
 const t=clamp(progress/.63),k=clamp((progress-.74)/.26);
 const d=clamp((t-.36)/.27),z=clamp((t-.59)/.32),scale=.68+.65*clamp(t/.4)+z*z*4;
 const set=(k,v)=>stage.style.setProperty('--'+k,v);
 set('approach',clamp(t/.44));set('scale',scale);set('doors',d);set('gate',1-clamp((z-.24)*4));
 set('x',Math.max(0,50-gate.offsetWidth*scale/stage.clientWidth*50-z*z*50)+'%');
 set('y',Math.max(0,50-28*scale-z*30)+'%');
 q('.portal').style.visibility=t<.355?'hidden':'visible';
 q('.walk-overlay').style.opacity=1-clamp(t*5);
 inside=t>=.88 && progress<.71;
 if(inKitchen!==(k>=.99)){
  turn(0);
  inKitchen=k>=.99;
  views.hidden=!inKitchen;
 }
 kitchen.hidden=k===0;
 if(k>0){
  const zoom=clamp(k/.82),box=board.getBoundingClientRect();
  set('shift',(-.03*innerHeight*(1-zoom))+'px');set('kw',box.width+(stage.clientWidth-box.width)*zoom+'px');
  set('kh',box.height+(stage.clientHeight-box.height)*zoom+'px');
  set('open',clamp((k-.25)/.74));
 }
 const visible=tour.getBoundingClientRect().bottom>0;
 if(visible && k>.2 && film.paused)film.play().catch(()=>{film.controls=true;film.style.pointerEvents='auto'});
 if((!visible||k<=.2) && !film.paused)film.pause();
 q('.camera').style.transitionDuration=progress>=.71?'0s':'';
 controls.hidden=inside===false;gate.hidden=promptBtn.hidden=t>=.88;
 q('.portal').inert=!inside;
 if(!inside&&!inKitchen)turn(0);
 skip.textContent=progress>=.71?'Back to menu ↑':inside?'Exit ↑':'Skip to menu ↘';
 q('#walk-status').textContent=progress>=.71?'04 — KITCHEN':inside?'03 — INSIDE':t>.32?'02 — ENTRANCE':'01 — OUTSIDE';
}
function travel(end){window.scrollTo({top:(end===true ? .65:Number(end))*(tour.offsetHeight-stage.offsetHeight),behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'})}
skip.onclick=()=>travel(!inside);
gate.onclick=promptBtn.onclick=()=>travel(true);
views.onclick=controls.onclick=e=>{if(e.target.hasAttribute('data-side'))turn(+e.target.dataset.side)};
stage.onpointermove=e=>{
 if(!(inside||inKitchen)||e.pointerType!=='mouse'||e.clientY>innerHeight*.78||e.clientY<innerHeight*.12)return;
 const x=e.clientX/innerWidth-.5;
 turn(-Math.sign(x)*clamp((Math.abs(x)-.16)/.26));
};
stage.ontouchstart=e=>start=e.touches[0];
stage.ontouchend=e=>{const dx=e.changedTouches[0].clientX-start.clientX;if((inside||inKitchen)&&Math.abs(dx)>Math.max(40,Math.abs(e.changedTouches[0].clientY-start.clientY)))turn(Math.round(angle)+Math.sign(dx))};
function visibleStage(){return stage.getBoundingClientRect().bottom>innerHeight/2}
addEventListener('keydown',e=>{if(visibleStage()&&(inside||inKitchen)&&['ArrowLeft','ArrowRight'].includes(e.key))turn(Math.round(angle)+(e.key==='ArrowLeft'?1:-1))});
addEventListener('scroll',render,{passive:true});addEventListener('resize',render);render();
