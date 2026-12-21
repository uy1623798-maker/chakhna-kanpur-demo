(() => {
const menu = [["Veg Fried Rice",255,"Veg","Rice & Noodles"],["Hakka Noodles",255,"Veg","Rice & Noodles"],["Chilli Garlic Noodles",255,"Veg","Rice & Noodles"],["Veg Paneer Noodles",275,"Veg","Rice & Noodles"],["Chicken Egg Noodles",345,"Non-Veg","Rice & Noodles"],["Chicken Egg Fried Rice",325,"Non-Veg","Rice & Noodles"],["Veg Kathi Roll",225,"Veg","Rolls"],["Chicken Egg Roll",295,"Non-Veg","Rolls"],["Chicken Tikka Roll",275,"Non-Veg","Rolls"],["Mutton Biryani & Raita (3 Pcs)",385,"Non-Veg","Biryani"],["Chilli Paneer with Veg Hakka Noodles",255,"Veg","Combos"],["Plain Naan",45,"Veg","Breads"],["Butter Naan",55,"Veg","Breads"],["Garlic Naan",65,"Veg","Breads"],["Mirchi Paratha",55,"Veg","Breads"],["Peanut Masala",295,"Veg","Starters"],["Veg Signature Meal",295,"Veg","Combos"],["Desi Ghee Yellow Dal Tadka Rice Bowl",255,"Veg","Combos"],["Tandoori Roti",30,"Veg","Breads"],["Butter Roti",35,"Veg","Breads"],["Veg Manchurian with Veg Fried Rice",255,"Veg","Combos"],["Veg Manchurian with Veg Noodles",255,"Veg","Combos"],["Malai Chaap with 2 Rumali Roti",255,"Veg","Combos"],["Butter Chicken with Choice of breads",275,"Non-Veg","Combos"],["Mutton Rogan Josh with Choice of Breads",295,"Non-Veg","Combos"],["Chicken Tikka Masala with Choice of Breads",325,"Non-Veg","Combos"],["Chilli Paneer with Veg Fried Rice",255,"Veg","Combos"],["Chicken Biryani & Raita (3 Pcs)",345,"Non-Veg","Biryani"],["Chicken Tikka Biryani & Raita",345,"Non-Veg","Biryani"],["Mix Veg",275,"Veg","Mains"],["Paneer Butter Masala",299,"Veg","Mains"],["Special Kadhai Paneer",299,"Veg","Mains"],["Paneer Lababdar",299,"Veg","Mains"],["Handi Paneer",299,"Veg","Mains"],["Punjabi Masala Chaap",249,"Veg","Mains"],["Desi Ghee Dal Tadka",275,"Veg","Mains"],["Handi Chicken",375,"Non-Veg","Mains"],["Special Amul Butter Chicken (3 Pcs)",375,"Non-Veg","Mains"],["Ghar Wali Chicken Curry (3 Pcs)",375,"Non-Veg","Mains"],["Chicken Tikka Masala",375,"Non-Veg","Mains"],["Kadhai Chicken",375,"Non-Veg","Mains"],["Mutton Rogan Josh",475,"Non-Veg","Mains"],["Punjabi Paneer Tikka",275,"Veg","Starters"],["Veg Biryani & Raita",275,"Veg","Biryani"],["Steamed Rice",155,"Veg","Rice & Noodles"],["Jeera Rice",165,"Veg","Rice & Noodles"],["Crispy Chicken",325,"Non-Veg","Starters"],["Chilli Chicken Dry",325,"Non-Veg","Starters"],["Chicken Manchurian Dry",325,"Non-Veg","Starters"],["Chilli Garlic Chicken",325,"Non-Veg","Starters"],["Kadhai Chaap",249,"Veg","Mains"]];
const root=document.querySelector('#order'), get=s=>root.querySelector(s);
const cart=new Map(), dialog=get('dialog'), form=get('form'), fields=form.elements;
let category='All';
const categories=['All','Veg','Non-Veg','Combos','Starters','Biryani','Mains','Rice & Noodles','Rolls','Breads'];
const step=i=>cart.has(i)?'<div class="qty"><button data-less="'+i+'" aria-label="Remove one '+menu[i][0]+'">−</button>'+cart.get(i)+'<button data-more="'+i+'" aria-label="Add one '+menu[i][0]+'">+</button></div>':'<button class="add" data-more="'+i+'" aria-label="Add '+menu[i][0]+'">Add +</button>';
function list(){
 const term=get('input').value.trim().toLowerCase();
 const ids=menu.map((_,i)=>i).filter(i=>(category==='All'||menu[i].slice(2).includes(category))&&menu[i][0].toLowerCase().includes(term));
 get('.found').textContent=ids.length?ids.length+' dishes · '+category+' · AI-generated photos for illustration':'No matches. Try another dish or category.';
 get('.choices').innerHTML=ids.map(i=>{
 const [name,price,diet,group]=menu[i];
 // Each sheet has three rows of six dishes in the original menu order.
 const photo='<div class="dish-photo" aria-hidden="true"><span style="background-image:url(dishes-'+Math.floor(i/18)+'.webp);background-position:'+((i%6)*20)+'% '+(Math.floor(i%18/6)*50)+'%"></span></div>';
 return '<article>'+photo+'<div><small class="'+diet+'">'+diet+' · '+group+'</small><h4>'+name+'</h4><strong>₹'+price+'</strong></div><div class="amount" data-id="'+i+'">'+step(i)+'</div></article>';
 }).join('');
}
get('.filters').innerHTML=categories.map((c,i)=>'<button aria-pressed="'+(!i)+'">'+c+'</button>').join('');
get('input').oninput=list;
let total=0;
function basket(){
 total=0;let count=0;
 get('.lines').innerHTML=[...cart].map(([i,n])=>{
  const [name,price]=menu[i];total+=n*price;count+=n;
  return '<div class="row"><div>'+name+'<br>₹'+price*n+'</div>'+step(i)+'</div>';
 }).join('')||'<p>Add dishes to start your order.</p>';
 get('.subtotal').textContent=count+' items · ₹'+total;
 get('.review').disabled=!count;
 get('.review').textContent=count?'Review order · ₹'+total+' →':'Review order →';
}
root.addEventListener('click',e=>{
 const b=e.target.closest('button');if(!b)return;
 if(b.closest('.filters')){
  category=b.textContent;
  for(const c of b.parentElement.children)c.setAttribute('aria-pressed',c===b);
  get('input').value='';list();return;
 }
 if(!b.matches('[data-less],[data-more]'))return;
 const i=Number(b.dataset.more??b.dataset.less);
 const n=(cart.get(i)||0)+(b.hasAttribute('data-more')?1:-1);
 if(n)cart.set(i,n);else cart.delete(i);
 const cell=get('[data-id="'+i+'"]');if(cell)cell.innerHTML=step(i);
 basket();
});
get('.review').onclick=()=>{
 get('.summary').textContent=[...cart].map(([i,n])=>n+' × '+menu[i][0]+'   ₹'+menu[i][1]*n).join('\n')+'\nEstimated total   ₹'+total;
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
list();basket();
const loadMenu=new IntersectionObserver(entries=>{
 if(entries.some(e=>e.isIntersecting)){
  root.classList.add('nearby');loadMenu.disconnect();
 }
},{rootMargin:'700px'});
loadMenu.observe(root);
})();
if(location.hash==='#order')document.getElementById('order').classList.add('nearby');
