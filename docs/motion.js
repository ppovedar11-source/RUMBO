/* Rumbo · visible motion engine — targets the real nested dashboard cards */
(() => {
 const view=document.getElementById("view");
 if(!view)return;
 let queued=false,lastMarkup="";
 function animateView(){
  const cards=view.querySelectorAll(".card");
  cards.forEach((el,i)=>{
   el.classList.remove("rumbo-enter");
   el.style.setProperty("--rumbo-delay",Math.min(i*65,390)+"ms");
   void el.offsetWidth;
   el.classList.add("rumbo-enter");
  });
 }
 function schedule(){
  if(queued)return;
  queued=true;
  requestAnimationFrame(()=>{
   queued=false;
   const markup=[...view.children].map(el=>el.outerHTML).join("");
   if(markup!==lastMarkup){lastMarkup=markup;animateView()}
  });
 }
 new MutationObserver(records=>{if(records.some(r=>r.target===view))schedule()}).observe(view,{childList:true});
 document.addEventListener("click",event=>{
  const button=event.target.closest("#view button[data-act]");
  if(!button)return;
  const action=button.dataset.act||"";
  if(/toggle|done|complete|snap|end/i.test(action)){
   button.classList.remove("rumbo-action-impact");
   void button.offsetWidth;
   button.classList.add("rumbo-action-impact");
   view.classList.remove("rumbo-reward");
   void view.offsetWidth;
   view.classList.add("rumbo-reward");
   view.addEventListener("animationend",e=>{
    if(e.animationName==="rumbo-reward-impact")view.classList.remove("rumbo-reward");
   },{once:true});
  }
 },true);
 window.addEventListener("hashchange",()=>{lastMarkup="";schedule()});
 schedule();
})();