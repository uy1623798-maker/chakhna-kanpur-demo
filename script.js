const q=s=>document.querySelector(s);
const tour=q('.walkthrough'),stage=q('.walk-stage'),controls=q('.room'),views=q('.views'),gate=q('.entrance'),skip=q('#skip'),promptBtn=q('.scroll-prompt');
const clamp=x=>Math.max(0,Math.min(1,x));
const tables=q('.tables');
let inDining=false,inside=false,inKitchen=false,start,angle=0;
for(const [wall,items] of [['.left',[0,1,5,6]],['.right',[2,3,4,8]]]){
 for(const n of items){
 const tile=document.createElement('div');
 tile.className='plate-shot';
 tile.style.setProperty('--pos',((39+n%5*284)/1256*100)+'% '+((343+Math.floor(n/5)*252)/774*100)+'%');
 q(wall).append(tile);
 }}
function turn(a){
 angle=Math.max(-1,Math.min(1,a));
 if(inDining){
  stage.style.setProperty('--pan',-angle*90+'deg');
  playTable();
 }else stage.style.setProperty(inKitchen?'--look':'--yaw',-angle*90+'deg');
 document.querySelectorAll('[data-side]').forEach(b=>b.classList.toggle('active',+b.dataset.side===Math.round(angle)));
}
const kitchen=q('.kitchen'),film=q('.kitchen video'),guests=document.querySelectorAll('.dining video'),board=q('.center a');
let showDining=false;
function playTable(){
 const side=angle>.5?'booth':angle<-.5?'window-seat':'aisle';
 for(const clip of guests){
  if(showDining && clip.parentElement.classList.contains(side)){
   if(clip.paused)clip.play().catch(()=>{});
  }else if(!clip.paused)clip.pause();
 }
}
const flipMenu=q('.flip-menu');
flipMenu.onclick=()=>{
 turn(0);
 flipMenu.textContent=tour.classList.toggle('page-two')?'← Page 1':'Page 2 →';
};
board.onclick=e=>{e.preventDefault();travel(1)};
const couple=q('.couple');
const smileImage=new Image();
smileImage.onload=()=>couple.classList.add('smile-ready');

let distance=0,target=0,tick=0,last=0;
function animateWalk(now){
 const dt=Math.min(50,now-last);
 last=now;
 distance+=(target-distance)*(1-Math.exp(-dt/95));
 if(Math.abs(target-distance)<.0004)distance=target;
 const phase=distance*3.5+.25;
 const laughing=distance>.15 && distance<.69;
 couple.classList.toggle('laugh',laughing);
 const frame=Math.floor(phase*32)%32;
 const weight=Math.cos(phase*2*Math.PI);
 const lift=1-weight*weight;
 const depth=1/(1+.54*distance);
 const enter=clamp((distance-.64)/.36);
 couple.hidden=distance===1;
 couple.style.left=(50+3*(1-distance)**2)+'%';
 couple.style.bottom=(4+5*distance+11*enter*enter)+'%';
 couple.style.opacity=1-clamp((distance-.83)/.17);
 couple.style.setProperty('--step', (frame%8*100/7)+'% '+Math.floor(frame/8)*100/3+'%');
 couple.style.setProperty('--weight',weight*3+'%');
 couple.style.transform='translateX(-50%) scale('+depth+') translate('+weight*1.1+'%,'+(-lift*.45)+'%) rotate('+weight*.32+'deg)';
 tick=distance===target?0:requestAnimationFrame(animateWalk);
}
function walk(progress){
 target=clamp(progress/.54);
 if(progress>=.55 || progress===0)distance=target;
 if(!tick)tick=requestAnimationFrame(animateWalk);
}
// Joint coordinates are in the original 360 x 720 uniform artwork.
const guards=[...gate.querySelectorAll('.door')].map((door,i)=>{
 const id='uniform'+i;
 door.insertAdjacentHTML('beforeend','<i class="grip" aria-hidden="true"></i>');
 gate.insertAdjacentHTML('beforeend',`<svg aria-hidden="true" class="guard guard-${i?'r':'l'}" viewBox="0 0 360 720">
 <defs><image id="${id}" href="guard.webp" width="360" height="720"/></defs>
 <use href="#${id}" clip-path="polygon(0 0,100% 0,100% 26%,64% 28%,52% 33%,51% 40%,100% 44%,100% 100%,0 100%)"/>
 <use href="#${id}" clip-path="polygon(42% 20%,60% 20%,64% 29%,54% 34%,45% 30%)"/>
 <use href="#${id}" clip-path="polygon(51% 30%,63% 28%,86% 32%,86% 39%,62% 38%)"/>
 <use href="#${id}" clip-path="polygon(83% 31%,100% 31%,100% 40%,83% 40%)"/>
 </svg>`);
 const [,sleeve,arm,hand]=gate.lastElementChild.querySelectorAll('use');
 return {sleeve,arm,hand};
});
function openDoors(t,d,scale){
 const h=gate.offsetHeight;
 if(!h)return;
 const unit=gate.querySelector('.guard').getBoundingClientRect().height/(720*scale);
 const reach=Math.min(96*unit,gate.offsetWidth*.16);
 const y=1.03*h-460*unit;
 gate.style.setProperty('--handle-top',y-10+'px');
 gate.style.setProperty('--handle-x',reach-10+'px');
 const u=clamp((t-.21)/.15),lift=u*u*(3-2*u);
 const theta=d*105*Math.PI/180;
 // Project the handle through the same perspective as the rotating doors.
 const perspective=600/(600-reach*Math.sin(theta));
 const x=234+(gate.offsetWidth/2+(reach*Math.cos(theta)-gate.offsetWidth/2)*perspective)/unit;
 const palmY=260+(y-h/2)*(perspective-1)/unit;
 const bend=(1-lift)*14-8*d;
 const rad=bend*Math.PI/180;
 const ex=166+40*Math.cos(rad)-57*Math.sin(rad);
 const ey=165+40*Math.sin(rad)+57*Math.cos(rad);
 const px=x*lift+209*(1-lift),py=palmY*lift+354*(1-lift);
 const wristAngle=(1-lift)*64+10*d;
 const wx=px-27*Math.cos(wristAngle*Math.PI/180);
 const wy=py-27*Math.sin(wristAngle*Math.PI/180)-4;
 const angle=Math.atan2(wy-ey,wx-ex)*180/Math.PI-19;
 const length=Math.hypot(wx-ex,wy-ey)/103;
 for(const {sleeve,arm,hand} of guards){
  sleeve.setAttribute('transform',`rotate(${bend} 166 165)`);
  arm.setAttribute('transform',`translate(${ex} ${ey}) rotate(${angle+19}) scale(${length} 1) rotate(-19) translate(-206 -222)`);
  hand.setAttribute('transform',`translate(${px} ${py}) rotate(${wristAngle}) translate(-330 -260)`);
 }
}
function render(){
 const progress=clamp(-tour.getBoundingClientRect().top/(tour.offsetHeight-stage.offsetHeight));
 if(progress>0 && !stage.classList.contains('near-entry')){
  stage.classList.add('near-entry');
  smileImage.src='smiles.webp';
  guests.forEach(clip=>clip.poster=clip.dataset.poster);
  if(!matchMedia('(prefers-reduced-motion: reduce)').matches)
   q('.aisle video').preload='auto';
 }
 if(progress>.28 && !stage.classList.contains('near-menu')){
  stage.classList.add('near-menu');
  board.querySelectorAll('img[data-src]').forEach(img=>img.src=img.dataset.src);
 }
 stage.classList.toggle('past-road',progress>.08);
 walk(progress*.63/.49);
 const t=clamp(progress/.49),k=clamp((progress-.74)/.26);
 const d=clamp((t-.36)/.27),z=clamp((t-.63)/.25),scale=.68+.65*clamp(t/.4)+z*z*4;
 const set=(k,v)=>stage.style.setProperty('--'+k,v);
 set('approach',clamp(t/.44));set('scale',scale);set('doors',d);set('gate',1-clamp((z-.24)*4));
 gate.hidden=t>=.88;
 // Keep the reveal inside the transformed door frame until the entrance fades.
 const frame=gate.getBoundingClientRect(), viewport=stage.getBoundingClientRect();
 const inset=px=>Math.max(0,px)*(1-clamp((z-.49)/.48))+'px';
 set('x',gate.hidden?'0px':inset(frame.left-viewport.left));
 set('y',gate.hidden?'0px':inset(frame.top-viewport.top));
 set('threshold',gate.hidden?'0px':inset(viewport.bottom-frame.bottom));
 const open=d===1;
 q('.portal').style.visibility=open?'visible':'hidden';
 q('.portal').style.opacity=clamp((t-.63)/.055);
 q('.walk-overlay').style.opacity=1-clamp(t*5);
 const showGuests=open && progress<.605 && !matchMedia('(prefers-reduced-motion: reduce)').matches;
 if(showGuests!==showDining){
  showDining=showGuests;
  playTable();
 }
 const dining=progress>=.415 && progress<.605;
 set('dining',1-clamp((progress-.55)/.055));
 if(inDining!==dining){
  turn(0);
  inDining=dining;
  tables.hidden=!dining;
 }
 inside=progress>=.605 && progress<.71;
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
 controls.hidden=!inside;
 promptBtn.hidden=progress>=.605;
 promptBtn.textContent=dining?'Scroll to menu ↓':'Scroll to enter ↓';
 if(t<.88)openDoors(t,d,scale);
 q('.portal').inert=!inside;
 if(!inside&&!inKitchen&&!inDining)turn(0);
 skip.textContent=progress>=.71?'Back to menu ↑':inside?'Exit ↑':'Skip to menu ↘';
 q('#walk-status').textContent=progress>=.71?'05 — KITCHEN':inside?'04 — MENU':dining?'03 — DINING':t>.32?'02 — ENTRANCE':'01 — OUTSIDE';
}
function travel(end){window.scrollTo({top:(end===true ? .65:Number(end))*(tour.offsetHeight-stage.offsetHeight),behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'})}
skip.onclick=()=>travel(!inside);
gate.onclick=promptBtn.onclick=()=>travel(gate.hidden?true:.48);
tables.onclick=views.onclick=controls.onclick=e=>{if(e.target.hasAttribute('data-side'))turn(+e.target.dataset.side)};
stage.onpointermove=e=>{
 if(!(inside||inKitchen||inDining)||e.pointerType!=='mouse'||e.clientY>innerHeight*.78||e.clientY<innerHeight*.12)return;
 const x=e.clientX/innerWidth-.5;
 turn(-Math.sign(x)*clamp((Math.abs(x)-.16)/.26));
};
stage.ontouchstart=e=>start=e.touches[0];
stage.ontouchend=e=>{const dx=e.changedTouches[0].clientX-start.clientX;if((inside||inKitchen||inDining)&&Math.abs(dx)>Math.max(40,Math.abs(e.changedTouches[0].clientY-start.clientY)))turn(Math.round(angle)+Math.sign(dx))};
function visibleStage(){return stage.getBoundingClientRect().bottom>innerHeight/2}
addEventListener('keydown',e=>{if(visibleStage()&&(inside||inKitchen||inDining)&&['ArrowLeft','ArrowRight'].includes(e.key))turn(Math.round(angle)+(e.key==='ArrowLeft'?1:-1))});
addEventListener('scroll',render,{passive:true});addEventListener('resize',render);render();

// Each wheel rolls through the same distance as its vehicle, including on resize.
function rigVehicle(vehicle,asset,width,height,wheels){
 const body='<image href="'+asset+'.webp" width="'+width+'" height="'+height+'"/>';
 const parts=wheels.map(([x,y,radius,rim],i)=>{
  const id=asset+'-rim-'+i;
  const hub=asset==='auto' && i===1
   ? '<g clip-path="url(#clean-hub)">'+body+'</g><g transform="translate(984 0) scale(-1 1)" clip-path="url(#clean-hub)">'+body+'</g>'
   : body;
  return `<clipPath id="${id}"><circle cx="${x}" cy="${y}" r="${rim}"/></clipPath>
   <g clip-path="url(#${id})"><g class="rim" style="transform-origin:${x}px ${y}px">${hub}</g></g>`;
 });
 // Keep the front suspension fixed over the moving auto wheel.
 const fork=asset==='auto'?`<clipPath id="clean-hub"><rect x="492" y="230" width="34" height="64"/></clipPath><clipPath id="fork"><path d="M475 226 L484 225 L497 257 L498 266 L469 265 L469 261 L485 260 Z"/></clipPath><g clip-path="url(#fork)">${body}</g>`:'';
 vehicle.innerHTML=`<svg viewBox="0 0 ${width} ${height}">${body}${parts.join('')}${fork}</svg>`;
 const rims=vehicle.querySelectorAll('.rim');
 const update=()=>{
  const w=vehicle.getBoundingClientRect().width;
  if(!w)return;
  const distance=(1.05*w+1.02*innerWidth)*width/w;
  rims.forEach((rim,i)=>rim.style.setProperty('--roll',distance/wheels[i][2]+'rad'));
 };
 update();
 addEventListener('resize',update);
}
const vehicles=document.querySelectorAll('.traffic i');
rigVehicle(vehicles[0],'auto',600,312,[[157,265,40,32],[492,262,37,30]]);
rigVehicle(vehicles[1],'car',800,378,[[162,317,67,57],[688,318,67,57]]);

const nearby=new IntersectionObserver(entries=>{
 for(const entry of entries)if(entry.isIntersecting){
  entry.target.classList.add('nearby');
  nearby.unobserve(entry.target);
 }
},{rootMargin:'600px'});
document.querySelectorAll('.takeout,.featured,.plates').forEach(section=>nearby.observe(section));
