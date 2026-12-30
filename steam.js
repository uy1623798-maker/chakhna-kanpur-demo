(() => {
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

  const dish=e=>e.target.closest('#order article,.dishes figure');
  document.addEventListener('pointerover',e=>{
    if(e.pointerType!=='touch')tease(dish(e));
  });
  document.addEventListener('pointerdown',e=>{
    if(e.pointerType==='touch')tease(dish(e),true);
  });
  const stop=()=>tease(null);
  document.documentElement.addEventListener('pointerleave',stop);
  document.addEventListener('scroll',stop,true);
  window.addEventListener('blur',stop);
})();
