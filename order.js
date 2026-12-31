(() => {
const menu = [
  ["Lemon Coriander Soup", [39], "Veg", "Soups", 0],
  ["Hot & Sour Veg Soup", [49], "Veg", "Soups", 1],
  ["Hot & Sour Chicken Soup", [59], "Non-Veg", "Soups", 2],
  ["Chilli Potato", [69], "Veg", "Veg starters", 3],
  ["Salt & Pepper Crispy Corn", [79], "Veg", "Veg starters", 4],
  ["Chilli Crispy Corn", [89], "Veg", "Veg starters", 5],
  ["Chilli Mushroom", [89], "Veg", "Veg starters", 6],
  ["Chilli Paneer", [99], "Veg", "Veg starters", 7],
  ["Chicken Popcorn", [139], "Non-Veg", "Chicken starters (dry)", 8],
  ["Garlic Chicken", [129], "Non-Veg", "Chicken starters (dry)", 9],
  ["Lemon Pepper Dry", [169], "Non-Veg", "Chicken starters (dry)", 10],
  ["Dragon Chicken", [129], "Non-Veg", "Chicken starters (saucy)", 11],
  ["Chicken Schezwan", [139], "Non-Veg", "Chicken starters (saucy)", 12],
  ["Chicken Fry", [149], "Non-Veg", "Chicken starters (dry)", "plate8.webp|50% 47%|340%"],
  ["Chicken Lollipop", [129, 219], "Non-Veg", "Chicken starters (saucy)", 14],
  ["Mushroom Tikka", [129], "Veg", "Veg starters", 15],
  ["Paneer Tikka", [149], "Veg", "Veg starters", 16],
  ["Chicken Tikka", [169, 229], "Non-Veg", "Chicken starters (saucy)", 17],
  ["Tandoori Chicken", [219, 399], "Non-Veg", "Chicken starters (saucy)", 18],
  ["Dragon Egg Fry", [69], "Non-Veg", "Chakhna Special", 19],
  ["Veg Fried Rice", [39, 69], "Veg", "Fried Rice", 20],
  ["Egg Fried Rice", [59, 99], "Non-Veg", "Fried Rice", 21],
  ["Chicken Fried Rice", [79, 149], "Non-Veg", "Fried Rice", 22],
  ["Schezwan Veg Fried Rice", [79, 149], "Veg", "Fried Rice", 23],
  ["Schezwan Chicken Fried Rice", [99, 169], "Non-Veg", "Fried Rice", 24],
  ["Veg Hakka Noodles", [99], "Veg", "Noodles", 25],
  ["Chicken Hakka Noodles", [119], "Non-Veg", "Noodles", 26],
  ["Honey Chilli Potato", [79], "Veg", "Veg starters", 3],
  ["Chicken Masala Fry", [179], "Non-Veg", "Chicken starters (dry)", "plate8.webp|94% 28%|480%"],
  ["Rawa Fish", [119], "Non-Veg", "Fish", "plate2.webp|10% 85%|300%"],
  ["Masala Fry Fish", [129], "Non-Veg", "Fish", "plate2.webp|45% 3%|350%"],
  ["Tandori Fish", [139], "Non-Veg", "Fish", "plate2.webp|96% 89%|340%"],
  ["Kalegi Masala Fry", [99], "Non-Veg", "Chakhna Special", "plate6.webp|8% 92%|300%"]
];
// Preserve the existing cart keys while displaying dishes in PDF section order.
const menuOrder=[0,1,2,3,27,4,5,6,7,15,16,9,8,13,10,28,11,12,14,17,18,29,30,31,19,32,20,21,22,23,24,25,26];
function dishIds(group){
 if(group==='Chakhna Special')return [19,32,13];
 return menuOrder.filter(i=>matchesCategory(menu[i],group));
}
function photoStyle(i){
 const pic=menu[i][4];
 if(typeof pic==='string'){
  const [file,pos,size]=pic.split('|');
  return `background-image:url(${file});background-position:${pos};background-size:${size} auto`;
 }
 return `background-image:url(food-${Math.floor(pic/9)}.webp);background-position:${pic%3*50}% ${Math.floor(pic%9/3)*50}%`;
}
function portion(name,j){
 return name==='Chicken Lollipop' ? (j?'6 pcs':'3 pcs') : '';
}
const root=document.querySelector('#order'), get=s=>root.querySelector(s);
if(!root&&!document.querySelector("#wall-menu")){window.chakhnaMenu={menu,item,photoStyle};return}
const cart=new Map();
const categories=['All','Veg','Non-Veg',...new Set(menuOrder.map(i=>menu[i][3])),'Chicken','Tandoori','Egg'];
const requested=new URLSearchParams(location.search).get('category');
let category=requested==='Chinese rice'?'Fried Rice':categories.includes(requested)?requested:'All';
function matchesCategory([name,,diet,group],categoryFilter=category){
 if(categoryFilter==='Tandoori')return /Tikka|Tandoori|Tandori/.test(name);

 if(categoryFilter==='Chicken'||categoryFilter==='Egg')return name.includes(categoryFilter)||(categoryFilter==='Chicken'&&name==='Lemon Pepper Dry');
 return categoryFilter==='All'||diet===categoryFilter||group===categoryFilter;
}
// The printed menu lists two rates for some dishes without naming the portions.
function item(key){
 const [i,j]=key.split('-');
 const [dish,prices]=menu[i], price=prices[j],label=portion(dish,Number(j));
 return {name:prices.length>1?dish+' '+(label?label+' ':'')+'(₹'+price+')':dish,price};
}
const best=document.querySelector('#best-sellers');
function step(key,featured=false){
 const {name}=item(key);
 return cart.has(key)
  ? `<div class="qty"><button data-less="${key}" aria-label="Remove one ${name}">−</button>${cart.get(key)}<button data-more="${key}" aria-label="Add one ${name}">+</button></div>`
  : `<button class="add" data-more="${key}" aria-label="Add ${name}">${featured?'+ Add to Cart':'Add +'}</button>`;
}
function startingPrice(group){
 return 'From ₹'+Math.min(...dishIds(group).flatMap(i=>menu[i][1]));
}
for(const card of document.querySelectorAll('.feature-card')){
 const group=new URL(card.href).searchParams.get('category');
 card.querySelector('.feature-price').textContent=startingPrice(group);
}
const wallMenu=document.querySelector('#wall-menu');
if(wallMenu){
 const items=wallMenu.querySelector('.wall-items');
 document.querySelectorAll('.plate-shot[data-group]').forEach(frame=>{
  frame.querySelector('.plaque span').textContent=startingPrice(frame.dataset.group);
  frame.onclick=()=>{
   wallMenu.querySelector('h2').textContent=frame.querySelector('b').textContent;
   items.innerHTML=dishIds(frame.dataset.group).map(i=>{
    const [name,prices,diet]=menu[i];
    const rates=prices.map((price,j)=>{
     const key=i+'-'+j;
     return `<div class="wall-rate"><strong>₹${price} ${portion(name,j)}</strong><div data-key="${key}">${step(key)}</div></div>`;
    }).join('');
    return `<div class="wall-dish"><span class="wall-thumb" style="${photoStyle(i)}"></span><div><small>${diet}${name==='Chicken Tikka'?' · Boneless, 8 pcs':''}</small><h3>${name}</h3>${rates}</div></div>`;
   }).join('');
   wallMenu.showModal();
   items.scrollTop=0;
  };
 });
 wallMenu.addEventListener('click',handleOrderClick);
 wallMenu.querySelector('.wall-close').onclick=wallMenu.querySelector('.wall-back').onclick=()=>wallMenu.close();
 wallMenu.querySelector('.wall-review').onclick=()=>{
  wallMenu.close();
  checkout();
 };
}
function renderBest(){
 if(!best)return;
 const picks=['Chicken Lollipop','Chicken Popcorn','Chicken Fry','Dragon Chicken','Chilli Potato','Paneer Tikka','Rawa Fish'];
 best.querySelector('.best-grid').innerHTML=picks.map(name=>{
  const i=menu.findIndex(d=>d[0]===name);
  if(i<0)return '';
  const [,prices,diet]=menu[i];
  const rates=prices.map((price,j)=>{
   const key=i+'-'+j;
   return `<div class="best-rate"><strong>₹${price} ${portion(name,j)}</strong><div data-key="${key}">${step(key,true)}</div></div>`;
  }).join('');
  return `<article><div class="best-photo"><span style="${photoStyle(i)}"></span><small class="${diet}">${diet}</small></div>
   <h3>${name}</h3><div class="best-rates">${rates}</div></article>`;
 }).join('');
}
// Only request sprite sheets for dishes approaching the viewport.
const dishImages=new IntersectionObserver(entries=>{
 for(const entry of entries)if(entry.isIntersecting){
  entry.target.classList.add('nearby');
  dishImages.unobserve(entry.target);
 }
},{rootMargin:'500px'});
const ranges=[
 {label:'Up to ₹99',min:0,max:99,photo:3},
 {label:'₹100–₹199',min:100,max:199,photo:16},
 {label:'₹200–₹298',min:200,max:298,photo:14},
 {label:'₹299+',min:299,max:Infinity,photo:18}
];
let range=null;
const inRange=(price,r=range)=>!r||(price>=r.min&&price<=r.max);
const sort=root&&get('.sort');
const budgets=root&&get('.budgets');
if(root){
budgets.innerHTML=ranges.map((r,n)=>{
 const count=menu.filter(([,prices])=>prices.some(p=>inRange(p,r))).length;
 return `<button type="button" data-range="${n}" aria-pressed="false"><b>${r.label}</b><em>${count} ${count===1?"dish":"dishes"}</em><i aria-hidden="true" style="${photoStyle(r.photo)}"></i></button>`;
}).join('');
new IntersectionObserver(([entry],observer)=>{
 if(entry.isIntersecting){budgets.classList.add('loaded');observer.disconnect()}
},{rootMargin:'500px'}).observe(budgets);
if(!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches){
 new IntersectionObserver(([entry],observer)=>{
  if(entry.isIntersecting){budgets.classList.add('arrived');observer.disconnect()}
 },{threshold:.1}).observe(budgets);
}
}
function list(){
 dishImages.disconnect();
 const term=get('input').value.trim().toLowerCase();
 const startingPrice=i=>Math.min(...menu[i][1].filter(p=>inRange(p)));
 const ids=dishIds(category).filter(i=>Number.isFinite(startingPrice(i))&&menu[i][0].toLowerCase().includes(term));
 if(sort.value!=='menu')ids.sort((a,b)=>(startingPrice(a)-startingPrice(b))*(sort.value==='low'?1:-1));
 for(const b of budgets.children)b.setAttribute('aria-pressed',ranges[b.dataset.range]===range);
 for(const b of get('.filters').children)b.setAttribute('aria-pressed',b.textContent===category);
 get('.found').textContent=ids.length?ids.length+(ids.length===1?' dish':' dishes')+' · '+category+(range?' · '+range.label:''):'No dishes match these filters.';
 get('.choices').innerHTML=ids.map(i=>{
 const [name,prices,diet,group]=menu[i];
 const photo=`<div class="dish-photo" aria-hidden="true"><span style="${photoStyle(i)}"></span></div>`;
 const options=prices.map((price,j)=>{
  if(!inRange(price))return '';
  const key=i+'-'+j;
  return `<div class="rate"><strong>₹${price} ${portion(name,j)}</strong><div data-key="${key}">${step(key)}</div></div>`;
 }).join('');
 return `<article>${photo}<div><small class="${diet}">${diet} · ${group}</small><h4>${name}</h4>${name==='Chicken Tikka'?'<small>Boneless · 8 pcs</small>':''}</div><div class="amount" data-id="${i}">${options}</div></article>`;
 }).join('');
 if(!ids.length)get('.choices').innerHTML='<button class="reset empty-reset">Show all dishes</button>';
 root.querySelectorAll('.dish-photo').forEach(photo=>dishImages.observe(photo));
}
if(root)get('.filters').innerHTML=categories.map(c=>'<button aria-pressed="'+(c===category)+'">'+c+'</button>').join('');
if(root)get('input').oninput=list;
if(root)sort.onchange=list;
const bag=root&&get('.basket'),toggle=root&&get('.cart-toggle');
function expandCart(open){
 bag.classList.toggle('expanded',open);
 toggle.setAttribute('aria-expanded',String(open));
 toggle.textContent=(open?'Hide cart':'View cart')+' · '+get('.subtotal').textContent;
}
if(root)toggle.onclick=()=>expandCart(!bag.classList.contains('expanded'));
let total=0;
function basket(){
 total=0;let count=0;
 const lines=[...cart].map(([i,n])=>{
  const {name,price}=item(i);total+=n*price;count+=n;
  return '<div class="row"><div>'+name+'<br>₹'+price*n+'</div>'+step(i)+'</div>';
 }).join('')||'<p>Add dishes to start your order.</p>';
 if(root){get('.lines').innerHTML=lines;
 get('.subtotal').textContent=count+(count===1?' item':' items')+' · ₹'+total;
 bag.dataset.empty=String(!count);
 expandCart(count>0&&bag.classList.contains('expanded'));}
 if(best){
  const review=best.querySelector('.best-foot button');
  review.hidden=!count;
  review.textContent='Review cart · ₹'+total+' →';
 }
 if(wallMenu){
  const review=wallMenu.querySelector('.wall-review');
  review.disabled=!count;
  review.textContent=count?'Review cart · ₹'+total:'Cart empty';
 }
 if(!root)return;
 get('.review').disabled=!count;
 get('.review').textContent=count?'Review order · ₹'+total+' →':'Review order →';
}
function handleOrderClick(e){
 const b=e.target.closest('button');if(!b)return;
 if(b.dataset.range!==undefined){
  const value=ranges[b.dataset.range];
  range=range===value?null:value;
  list();return;
 }
 if(b.matches('.reset')){
  range=null;category='All';sort.value='menu';get('input').value='';list();return;
 }
 if(b.closest('.filters')){
  category=b.textContent;
  list();return;
 }
 if(!b.matches('[data-less],[data-more]'))return;
 const i=b.dataset.more??b.dataset.less;
 const n=(cart.get(i)||0)+(b.hasAttribute('data-more')?1:-1);
 const first=!cart.size&&n>0;
 if(n>30)return;
 if(n>0)cart.set(i,n);else cart.delete(i);
 try{sessionStorage.setItem(basketKey,JSON.stringify([...cart]))}catch{}
 for(const area of [root,best,wallMenu]){
  const cell=area?.querySelector('[data-key="'+i+'"]');
  if(cell)cell.innerHTML=step(i,area===best);
 }
 basket();
 if(first)checkout();
}
root?.addEventListener('click',handleOrderClick);
if(best){
 best.addEventListener('click',handleOrderClick);
 best.querySelector('.best-foot button').onclick=()=>get('.review').click();
}
function checkout(){
 const target=location.hostname.endsWith('.github.io')?'https://chakhna-kanpur.vercel.app/checkout.html#cart='+encodeURIComponent(JSON.stringify([...cart])):'checkout.html'
 location.assign(target)
}
if(root)get('.review').onclick=checkout
const basketKey='chakhna-qr-menu-v2';
function restoreBasket(){
 try{
  const saved=JSON.parse(sessionStorage.getItem(basketKey)||'[]');
  cart.clear();
  for(const [key,count] of saved){
   if(/^\d+-\d+$/.test(key)&&Number.isSafeInteger(count)&&count>0&&item(key).price)cart.set(key,count);
  }
 }catch{cart.clear()}
 renderBest();if(root)list();basket();
}
restoreBasket();
if(location.search.includes('checkout=1')&&cart.size)checkout()
window.addEventListener('pageshow',event=>{if(event.persisted)restoreBasket()});
})();
