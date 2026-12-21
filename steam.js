(() => {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const targets = 'article,button,a,h1,h2,h3,h4,p,li,small,strong,em,span,label,address,figcaption,img,video,figure,.dish-photo,.visit>div,.lines,.summary,.plate-shot,.shop-logo,.takeout,.subtotal,.building-left,.building-right';
  const fire = document.createElement('canvas');
  fire.width = 240;
  fire.height = 190;
  fire.setAttribute('aria-hidden','true');
  fire.style.cssText = 'position:fixed;width:240px;height:190px;pointer-events:none;z-index:2147483647;';
  const ctx = fire.getContext('2d');
  if (!ctx) return;
  let active, frame, start, until, x, y, last = 0;
  function draw(now) {
    if (now >= until || reduced.matches) {
      fire.remove();
      frame = 0;
      return;
    }
    frame = requestAnimationFrame(draw);
    if (now-last < 30) return;
    last = now;
    fire.style.left = x-120+'px';
    fire.style.top = y-169+'px';
    ctx.clearRect(0,0,240,190);
    const t=(now-start)/1000;
    const fade=Math.min(1,(until-now)/380);
    ctx.globalCompositeOperation='source-over';
    for(let j=-2;j<=2;j++){
      const base=120+j*8, phase=t*8+j*4;
      const h=72-13*Math.abs(j)+9*Math.sin(phase);
      const curl=9*Math.sin(phase*.73);
      const g=ctx.createLinearGradient(0,168,0,166-h);
      g.addColorStop(0,'#ff550000');
      g.addColorStop(.25,'#ff8a00');
      g.addColorStop(.62,'#ffce15');
      g.addColorStop(1,'#ff6a0033');
      ctx.globalAlpha=.8*fade;
      ctx.fillStyle=g;
      ctx.beginPath();
      ctx.moveTo(base,168);
      ctx.bezierCurveTo(base-23,151,base+curl,146,base-curl,166-h);
      ctx.bezierCurveTo(base+curl*2,166-h*.57,base+19,155,base,168);
      ctx.fill();
    }
    ctx.globalCompositeOperation='lighter';
    for(let i=0;i<85;i++){
      const seed=i*2.39996, ember=i>75;
      const age=(t*(1.35+.32*Math.cos(seed))+i*.618)%1;
      const drift=Math.sin(seed)*19*(1-age)+age*10*Math.sin(t*6+age*5+seed*.03);
      const height=ember?142:51+25*Math.sin(seed*3)+12*Math.cos(t*9+seed);
      const r=ember?1.3:2+11*(1-age);
      const px=120+drift*(ember?2:1),py=166-age*height;
      const glow=ctx.createRadialGradient(px,py,0,px,py,r);
      glow.addColorStop(0,ember?'#ffdd56':age<.5?'#fff598':'#ffb600');
      glow.addColorStop(.55,'#ff900096');
      glow.addColorStop(1,'#ff500000');
      ctx.globalAlpha=fade*(ember ? .96 : .22)*(1-age*age);
      ctx.fillStyle=glow;
      ctx.fillRect(px-r,py-r,r*2,r*2);
    }
  }
  const jokes=['Mujhe order karke toh dekho!','Cart mein jagah hai na?','Bas dekhoge ya khaoge bhi?','Diet kal se, pakka!','Ek bite mein dosti pakki!'];
  let card,timer;
  function tease(next,touch){
    clearTimeout(timer);
    if(card!==next){
      card?.classList.remove('tempt');
      card=next;
      if(card){
        const id=Number(card.querySelector('.amount')?.dataset.id ?? [...card.parentNode.children].indexOf(card));
        card.dataset.joke=jokes[id%jokes.length];
        card.classList.toggle('below',card.getBoundingClientRect().top<66);
        card.classList.add('tempt');
      }
    }
    if(touch)timer=setTimeout(()=>tease(null),2100);
  }
  function stop(){
    tease(null);active=null;
    until=Math.min(until,performance.now()+380);
  }
  function hover(e){
    const item=e.target.closest('#order article,.dishes figure');
    tease(item,e.pointerType==='touch');
    if(reduced.matches)return;
    let target=e.target.closest(targets);
    // The entrance overlay passes clicks through to the doors.
    if(!target && e.target.closest('.walk-stage')){
      const overlay=document.querySelector('.step-one');
      if(overlay && Number(getComputedStyle(overlay).opacity)>.1){
        target=[...overlay.querySelectorAll('img,h1,p')].find(el=>{
          const r=el.getBoundingClientRect();
          return e.clientX>=r.left && e.clientX<=r.right && e.clientY>=r.top && e.clientY<=r.bottom;
        });
      }
    }
    if(!target){stop();return}
    const now=performance.now();
    if(target!==active)start=now;
    active=target;
    x=e.clientX; y=e.clientY;
    if(item){
      const photo=item.firstElementChild.getBoundingClientRect();
      x=photo.left+photo.width*.5;
      y=photo.top+photo.height*.42;
    }
    until=e.pointerType==='touch'?now+960:Infinity;
    const parent=target.closest('dialog')||document.body;
    if(fire.parentNode!==parent)parent.append(fire);
    if(!frame)frame=requestAnimationFrame(draw);
  }
  document.addEventListener('pointermove',e=>{if(e.pointerType!=='touch')hover(e)});
  document.addEventListener('pointerdown',e=>{if(e.pointerType==='touch')hover(e)});
  document.documentElement.addEventListener('pointerleave',stop);
  document.addEventListener('scroll',stop,true);
  document.addEventListener('close',stop,true);
  window.addEventListener('blur',stop);
})();
