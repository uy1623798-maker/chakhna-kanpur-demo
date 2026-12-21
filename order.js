(() => {
const menu = [
  ["Lemon Coriander Soup", [39], "Veg", "Soups"],
  ["Hot & Sour Veg Soup", [49], "Veg", "Soups"],
  ["Hot & Sour Chicken Soup", [59], "Non-Veg", "Soups"],
  ["Chilli Potato", [69], "Veg", "Veg starters"],
  ["Salt & Pepper Crispy Corn", [69], "Veg", "Veg starters"],
  ["Chilli Crispy Corn", [79], "Veg", "Veg starters"],
  ["Chilli Mushroom", [89], "Veg", "Veg starters"],
  ["Chilli Paneer", [99], "Veg", "Veg starters"],
  ["Chicken Popcorn", [129], "Non-Veg", "Chicken starters (dry)"],
  ["Garlic Chicken", [149], "Non-Veg", "Chicken starters (dry)"],
  ["Lemon Pepper Dry", [169], "Non-Veg", "Chicken starters (dry)"],
  ["Dragon Chicken", [129], "Non-Veg", "Chicken starters (saucy)"],
  ["Chicken Schezwan", [139], "Non-Veg", "Chicken starters (saucy)"],
  ["Chilli Chicken", [149], "Non-Veg", "Chicken starters (saucy)"],
  ["Chicken Lollipop", [119, 199], "Non-Veg", "Chicken starters (saucy)"],
  ["Mushroom Tikka", [119], "Veg", "Tandoori (veg)"],
  ["Paneer Tikka", [149], "Veg", "Tandoori (veg)"],
  ["Chicken Tikka", [169, 299], "Non-Veg", "Tandoori (non-veg)"],
  ["Tandoori Chicken", [219, 399], "Non-Veg", "Tandoori (non-veg)"],
  ["Dragon Egg", [69], "Non-Veg", "Egg"],
  ["Veg Fried Rice", [39, 69], "Veg", "Chinese rice"],
  ["Egg Fried Rice", [59, 99], "Non-Veg", "Chinese rice"],
  ["Chicken Fried Rice", [79, 149], "Non-Veg", "Chinese rice"],
  ["Schezwan Veg Fried Rice", [79, 149], "Veg", "Chinese rice"],
  ["Schezwan Chicken Fried Rice", [99, 169], "Non-Veg", "Chinese rice"],
  ["Veg Hakka Noodles", [89], "Veg", "Noodles"],
  ["Chicken Hakka Noodles", [109], "Non-Veg", "Noodles"]
];
const root=document.querySelector('#order'), get=s=>root.querySelector(s);
const cart=new Map(), dialog=get('dialog'), form=get('form'), fields=form.elements;
const categories=['All','Veg','Non-Veg',...new Set(menu.map(d=>d[3])),'Chicken','Tandoori'];
const requested=new URLSearchParams(location.search).get('category');
let category=categories.includes(requested)?requested:'All';
function matchesCategory([name,,diet,group]){
 if(category==='Tandoori')return group.startsWith('Tandoori');
 if(category==='Chicken'||category==='Egg')return name.includes(category);
 return category==='All'||diet===category||group===category;
}
// The printed menu lists two rates for some dishes without naming the portions.
function item(key){
 const [i,j]=key.split('-');
 const [dish,prices]=menu[i], price=prices[j];
 return {name:prices.length>1?dish+' (₹'+price+')':dish,price};
}
const best=document.querySelector('#best-sellers');
function step(key,featured=false){
 const {name}=item(key);
 return cart.has(key)
  ? `<div class="qty"><button data-less="${key}" aria-label="Remove one ${name}">−</button>${cart.get(key)}<button data-more="${key}" aria-label="Add one ${name}">+</button></div>`
  : `<button class="add" data-more="${key}" aria-label="Add ${name}">${featured?'+ Add to Cart':'Add +'}</button>`;
}
function renderBest(){
 if(!best)return;
 const picks=['Chicken Lollipop','Chicken Popcorn','Chilli Chicken','Dragon Chicken','Chilli Potato','Paneer Tikka','Chilli Paneer'];
 best.querySelector('.best-grid').innerHTML=picks.map(name=>{
  const i=menu.findIndex(d=>d[0]===name);
  if(i<0)return '';
  const [,prices,diet]=menu[i];
  const rates=prices.map((price,j)=>{
   const key=i+'-'+j;
   return `<div class="best-rate"><strong>₹${price}</strong><div data-key="${key}">${step(key,true)}</div></div>`;
  }).join('');
  return `<article><div class="best-photo"><span style="background-image:url(food-${Math.floor(i/9)}.webp);background-position:${i%3*50}% ${Math.floor(i%9/3)*50}%"></span><small class="${diet}">${diet}</small></div>
   <h3>${name}</h3><div class="best-rates">${rates}</div></article>`;
 }).join('');
}
function list(){
 const term=get('input').value.trim().toLowerCase();
 const ids=menu.map((_,i)=>i).filter(i=>matchesCategory(menu[i])&&menu[i][0].toLowerCase().includes(term));
 get('.found').textContent=ids.length?ids.length+' dishes · '+category+' · AI food illustrations':'No matches. Try another dish or category.';
 get('.choices').innerHTML=ids.map(i=>{
 const [name,prices,diet,group]=menu[i];
 const photo=`<div class="dish-photo" aria-hidden="true"><span style="background-image:url(food-${Math.floor(i/9)}.webp);background-position:${i%3*50}% ${Math.floor(i%9/3)*50}%"></span></div>`;
 const options=prices.map((price,j)=>{
  const key=i+'-'+j;
  return `<div class="rate"><strong>₹${price}</strong><div data-key="${key}">${step(key)}</div></div>`;
 }).join('');
 return `<article>${photo}<div><small class="${diet}">${diet} · ${group}</small><h4>${name}</h4></div><div class="amount" data-id="${i}">${options}</div></article>`;
 }).join('');
}
get('.filters').innerHTML=categories.map(c=>'<button aria-pressed="'+(c===category)+'">'+c+'</button>').join('');
get('input').oninput=list;
let total=0;
function basket(){
 total=0;let count=0;
 get('.lines').innerHTML=[...cart].map(([i,n])=>{
  const {name,price}=item(i);total+=n*price;count+=n;
  return '<div class="row"><div>'+name+'<br>₹'+price*n+'</div>'+step(i)+'</div>';
 }).join('')||'<p>Add dishes to start your order.</p>';
 get('.subtotal').textContent=count+(count===1?' item':' items')+' · ₹'+total;
 if(best){
  const review=best.querySelector('.best-foot button');
  review.hidden=!count;
  review.textContent='Review cart · ₹'+total+' →';
 }
 get('.review').disabled=!count;
 get('.review').textContent=count?'Review order · ₹'+total+' →':'Review order →';
}
function handleOrderClick(e){
 const b=e.target.closest('button');if(!b)return;
 if(b.closest('.filters')){
  category=b.textContent;
  for(const c of b.parentElement.children)c.setAttribute('aria-pressed',c===b);
  get('input').value='';list();return;
 }
 if(!b.matches('[data-less],[data-more]'))return;
 const i=b.dataset.more??b.dataset.less;
 const n=(cart.get(i)||0)+(b.hasAttribute('data-more')?1:-1);
 if(n>0)cart.set(i,n);else cart.delete(i);
 try{sessionStorage.setItem(basketKey,JSON.stringify([...cart]))}catch{}
 for(const area of [root,best]){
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
get('.review').onclick=()=>{
 get('.summary').textContent=[...cart].map(([i,n])=>n+' × '+item(i).name+'   ₹'+item(i).price*n).join('\n')+'\nEstimated total   ₹'+total;
 get('.info').textContent='Demo only · Preview your WhatsApp message. No order will be sent.';
 get('.send').textContent='Preview WhatsApp message';
 get('[readonly]').hidden=true;
 dialog.showModal();
};
get('.dismiss').onclick=()=>dialog.close();
form.oninput=()=>{
 const delivery=fields.mode.selectedIndex===1;
 fields.address.parentElement.hidden=!delivery;fields.address.required=delivery;
 get('[readonly]').hidden=true;get('.send').textContent='Preview WhatsApp message';
};
form.onsubmit=async e=>{
 e.preventDefault();
 const output=get('[readonly]');
 if(!output.hidden){
  try{await navigator.clipboard.writeText(output.value);get('.send').textContent='Copied ✓'}
  catch{output.select();get('.send').textContent='Select and copy the message'}
  return;
 }
 output.value=['Hi Chakhna! This is '+fields.customer.value.trim()+'.',fields.mode.value,fields.address.required?fields.address.value:'',get('.summary').textContent,fields.notes.value,'Please confirm availability and final total.'].filter(Boolean).join('\n');
 output.hidden=false;get('.send').textContent='Copy message';output.scrollIntoView({block:'nearest'});
};
const basketKey='chakhna-printed-menu-v1';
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
window.addEventListener('pageshow',event=>{if(event.persisted)restoreBasket()});
const loadMenu=new IntersectionObserver(entries=>{
 if(entries.some(e=>e.isIntersecting)){
  root.classList.add('nearby');loadMenu.disconnect();
 }
},{rootMargin:'700px'});
loadMenu.observe(root);
})();
if(location.hash==='#order')document.getElementById('order').classList.add('nearby');
