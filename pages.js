const enquiry=document.querySelector('.sheet');
if(enquiry){
 const date=enquiry.querySelector('[type=date]');
 if(date){
  const now=new Date();
  date.min=new Date(now-now.getTimezoneOffset()*60000).toISOString().slice(0,10);
 }
 enquiry.addEventListener('submit',event=>{
  event.preventDefault();
  const lines=[enquiry.dataset.intro];
  for(const [key,value] of new FormData(enquiry))if(value.trim())lines.push(key+' — '+value.trim());
  window.open('https://wa.me/919470049202?text='+encodeURIComponent(lines.join('\n')),'_blank','noopener,noreferrer');
 });
}
const viewer=document.querySelector('#viewer');
if(viewer){
 const tiles=document.querySelectorAll('.tiles button');
 document.querySelector('.tabs').onclick=e=>{
  const choice=e.target.closest('button');
  if(!choice)return;
  for(const btn of choice.parentElement.children)btn.setAttribute('aria-pressed',btn===choice);
  for(const tile of tiles)tile.hidden=choice.textContent!=='All'&&choice.textContent!==tile.dataset.group;
 };
 for(const tile of tiles)tile.onclick=()=>{
  viewer.querySelector('section').replaceChildren(tile.firstElementChild.cloneNode(true));
  viewer.querySelector('b').textContent=tile.textContent;
  viewer.showModal();
 };
 viewer.querySelector('button').onclick=()=>viewer.close();
 viewer.onclick=e=>{if(e.target===viewer)viewer.close()};
}
