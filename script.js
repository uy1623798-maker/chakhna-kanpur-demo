const menuButton = document.querySelector('.menu-toggle');
const nav = document.querySelector('.nav-links');
menuButton.addEventListener('click', () => {
  const open = nav.classList.toggle('open');
  menuButton.setAttribute('aria-expanded', String(open));
  menuButton.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
  menuButton.textContent = open ? '✕' : '☰';
});
nav.querySelectorAll('a').forEach((link) => link.addEventListener('click', () => {
  nav.classList.remove('open');
  menuButton.setAttribute('aria-expanded', 'false');
  menuButton.setAttribute('aria-label', 'Open menu');
  menuButton.textContent = '☰';
}));


const tour=document.querySelector('.tour');
const advance=document.querySelector('#advance');
const clamp=x=>Math.min(1,Math.max(0,x));
function update(){
 const t=clamp(-tour.getBoundingClientRect().top/Math.max(1,tour.offsetHeight-tour.firstElementChild.offsetHeight));
 const inside=clamp((t-.49)/.18);
 tour.style.setProperty('--zoom',1+2.6*Math.pow(clamp(t/.7),2));
 tour.style.setProperty('--fire',inside);
 tour.style.setProperty('--fade',1-clamp((t-.08)/.25));
 tour.style.setProperty('--progress',t);
 tour.querySelector('.kitchen').inert=inside<.6;
 advance.href=t>.69?'#cravings':'#counter';
 advance.textContent=t>.69?'See the board ↓':t>.3?'Behind the counter ↓':'Walk closer ↓';
}
addEventListener('scroll',update,{passive:true});
addEventListener('resize',update);
update();
