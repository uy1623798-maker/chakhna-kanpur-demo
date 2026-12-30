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
const cart=new Map(), dialog=get('dialog'), form=get('form'), fields=form.elements;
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
  get('.review').click();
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
let limit=Infinity;
const sort=get('.sort');
const budgets=get('.budgets');
budgets.innerHTML=[99,149,199].map((price,n)=>{
 const count=menu.filter(([,prices])=>prices.some(p=>p<price)).length;
 return `<button type="button" data-limit="${price}" aria-pressed="false"><span>Under</span><b>₹${price}</b><em>${count} dishes</em><i aria-hidden="true" style="${photoStyle([3,14,16][n])}"></i></button>`;
}).join('');
new IntersectionObserver(([entry],observer)=>{
 if(entry.isIntersecting){budgets.classList.add('loaded');observer.disconnect()}
},{rootMargin:'500px'}).observe(budgets);
function list(){
 dishImages.disconnect();
 const term=get('input').value.trim().toLowerCase();
 const startingPrice=i=>Math.min(...menu[i][1]);
 const ids=dishIds(category).filter(i=>startingPrice(i)<limit&&menu[i][0].toLowerCase().includes(term));
 if(sort.value!=='menu')ids.sort((a,b)=>(startingPrice(a)-startingPrice(b))*(sort.value==='low'?1:-1));
 for(const b of budgets.children)b.setAttribute('aria-pressed',Number(b.dataset.limit)===limit);
 for(const b of get('.filters').children)b.setAttribute('aria-pressed',b.textContent===category);
 get('.found').textContent=ids.length?ids.length+(ids.length===1?' dish':' dishes')+' · '+category+(limit===Infinity?'':' · Under ₹'+limit):'No dishes match these filters.';
 get('.choices').innerHTML=ids.map(i=>{
 const [name,prices,diet,group]=menu[i];
 const photo=`<div class="dish-photo" aria-hidden="true"><span style="${photoStyle(i)}"></span></div>`;
 const options=prices.map((price,j)=>{
  if(price>=limit)return '';
  const key=i+'-'+j;
  return `<div class="rate"><strong>₹${price} ${portion(name,j)}</strong><div data-key="${key}">${step(key)}</div></div>`;
 }).join('');
 return `<article>${photo}<div><small class="${diet}">${diet} · ${group}</small><h4>${name}</h4>${name==='Chicken Tikka'?'<small>Boneless · 8 pcs</small>':''}</div><div class="amount" data-id="${i}">${options}</div></article>`;
 }).join('');
 if(!ids.length)get('.choices').innerHTML='<button class="reset empty-reset">Show all dishes</button>';
 root.querySelectorAll('.dish-photo').forEach(photo=>dishImages.observe(photo));
}
get('.filters').innerHTML=categories.map(c=>'<button aria-pressed="'+(c===category)+'">'+c+'</button>').join('');
get('input').oninput=list;
sort.onchange=list;
const bag=get('.basket'),toggle=get('.cart-toggle');
function expandCart(open){
 bag.classList.toggle('expanded',open);
 toggle.setAttribute('aria-expanded',String(open));
 toggle.textContent=(open?'Hide cart':'View cart')+' · '+get('.subtotal').textContent;
}
toggle.onclick=()=>expandCart(!bag.classList.contains('expanded'));
let total=0;
function basket(){
 total=0;let count=0;
 get('.lines').innerHTML=[...cart].map(([i,n])=>{
  const {name,price}=item(i);total+=n*price;count+=n;
  return '<div class="row"><div>'+name+'<br>₹'+price*n+'</div>'+step(i)+'</div>';
 }).join('')||'<p>Add dishes to start your order.</p>';
 get('.subtotal').textContent=count+(count===1?' item':' items')+' · ₹'+total;
 bag.dataset.empty=String(!count);
 expandCart(count>0&&bag.classList.contains('expanded'));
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
 get('.review').disabled=!count;
 get('.review').textContent=count?'Review order · ₹'+total+' →':'Review order →';
}
function handleOrderClick(e){
 const b=e.target.closest('button');if(!b)return;
 if(b.dataset.limit){
  const value=Number(b.dataset.limit);
  limit=limit===value?Infinity:value;
  list();return;
 }
 if(b.matches('.reset')){
  limit=Infinity;category='All';sort.value='menu';get('input').value='';list();return;
 }
 if(b.closest('.filters')){
  category=b.textContent;
  list();return;
 }
 if(!b.matches('[data-less],[data-more]'))return;
 const i=b.dataset.more??b.dataset.less;
 const n=(cart.get(i)||0)+(b.hasAttribute('data-more')?1:-1);
 if(n>0)cart.set(i,n);else cart.delete(i);
 try{sessionStorage.setItem(basketKey,JSON.stringify([...cart]))}catch{}
 for(const area of [root,best,wallMenu]){
  const cell=area?.querySelector('[data-key="'+i+'"]');
  if(cell)cell.innerHTML=step(i,area===best);
 }
 basket();
}
root.addEventListener('click',handleOrderClick);
if(best){
 best.addEventListener('click',handleOrderClick);
 best.querySelector('.best-foot button').onclick=()=>get('.review').click();
}
const info=get('.info'),send=get('.send')
let placing=false
const pay='Pay at pickup or on delivery. Delivery is subject to kitchen confirmation.'
function delivery(){
 const enabled=fields.mode.selectedIndex===1
 fields.address.parentElement.hidden=!enabled
 fields.address.required=enabled
 fields.saved.parentElement.hidden=!enabled||fields.saved.options.length<2
}
fields.mode.onchange=delivery
fields.saved.onchange=()=>{fields.address.value=fields.saved.value}
get('.review').onclick=async()=>{
 if(placing)return
 get('.summary').textContent=[...cart].map(([i,n])=>n+' × '+item(i).name+'   ₹'+item(i).price*n).join('\n')+'\nTotal   ₹'+total
 info.textContent='Checking account…'
 send.textContent='Place order · ₹'+total
 send.disabled=true
 dialog.showModal()
 if(location.hostname.endsWith('.github.io')){
  const link=document.createElement('a')
  link.href='https://chakhna-kanpur.vercel.app/menu.html'
  link.textContent='Open the live ordering website ↗'
  info.replaceChildren(link)
  return
 }
 try{
  const response=await fetch('/api/auth/profile',{cache:'no-store'})
  if(response.status===401){
   const link=document.createElement('a')
   link.href='account.html?checkout=1'
   link.textContent='Sign in to place this order →'
   info.replaceChildren(link)
   return
  }
  if(!response.ok)throw Error()
  const p=await response.json()
  fields.customer.value=p.name.slice(0,55)
  fields.mobile.value=p.mobile
  fields.saved.replaceChildren(new Option('Enter another address',''),...p.addresses.map(a=>new Option(a,a)))
  fields.address.value=p.addresses[0]||''
  fields.saved.value=fields.address.value
  delivery()
  info.textContent=pay
  send.disabled=false
 }catch{info.textContent='Could not check your account. Reopen your cart to retry.'}
}
get('.dismiss').onclick=()=>{if(!placing)dialog.close()}
dialog.addEventListener('cancel',e=>{if(placing)e.preventDefault()})
form.onsubmit=async e=>{
 e.preventDefault()
 if(placing||send.disabled)return
 placing=send.disabled=true
 info.textContent='Sending to the kitchen…'
 try{
  const data={contact:fields.customer.value,phone:fields.mobile.value,mode:fields.mode.selectedIndex?'Delivery':'Pickup',address:fields.address.required?fields.address.value:'',notes:fields.notes.value,lines:[...cart],total}
  const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(data))))).join('-')
  const last=JSON.parse(sessionStorage.getItem('pending-order')||'null')
  const id=last?.hash===hash?last.id:crypto.randomUUID()
  sessionStorage.setItem('pending-order',JSON.stringify({hash,id}))
  const response=await fetch('/api/auth/checkout',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...data,id})})
  const result=await response.json()
  if(!response.ok){info.textContent=result.message||'Please retry shortly.';return}
  if(result.id!==id)throw Error()
  cart.clear()
  sessionStorage.removeItem(basketKey)
  sessionStorage.removeItem('pending-order')
  location.assign('account.html#orders')
 }catch{info.textContent='Could not confirm. Check My account before retrying.'}
 finally{placing=send.disabled=false}
}
const basketKey='chakhna-qr-menu-v2';
function restoreBasket(){
 try{
  const saved=JSON.parse(sessionStorage.getItem(basketKey)||'[]');
  cart.clear();
  for(const [key,count] of saved){
   if(/^\d+-\d+$/.test(key)&&Number.isSafeInteger(count)&&count>0&&item(key).price)cart.set(key,count);
  }
 }catch{cart.clear()}
 renderBest();list();basket();
}
restoreBasket();
if(location.search.includes('checkout=1')&&cart.size)get('.review').click()
window.addEventListener('pageshow',event=>{if(event.persisted)restoreBasket()});
})();
