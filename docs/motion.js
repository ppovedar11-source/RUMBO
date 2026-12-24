/* Rumbo · motion engine — lightweight, incremental and respectful of reduced motion */
(() => {
 const view=document.getElementById("view");
 if(!view)return;
 const reduceMotion=window.matchMedia("(prefers-reduced-motion: reduce)").matches;
 let frame=0;
 const pending=new Set();

 function collectCards(node){
  if(!(node instanceof Element))return;
  if(node.matches(".card"))pending.add(node);
  node.querySelectorAll(".card").forEach(card=>pending.add(card));
 }
 function flush(){
  frame=0;
  if(reduceMotion){pending.clear();return}
  let index=0;
  pending.forEach(card=>{
   if(!card.isConnected||!view.contains(card))return;
   card.style.setProperty("--rumbo-delay",Math.min(index++*28,168)+"ms");
   card.classList.add("rumbo-enter");
  });
  pending.clear();
 }
 new MutationObserver(records=>{
  for(const record of records){
   if(record.target!==view)continue;
   record.addedNodes.forEach(collectCards);
  }
  if(pending.size&&!frame)frame=requestAnimationFrame(flush);
 }).observe(view,{childList:true});

 document.addEventListener("click",event=>{
  const button=event.target.closest("#view button[data-act]");
  if(!button)return;
  const action=button.dataset.act||"";
  if(!/toggle|done|complete|snap|end/i.test(action)||reduceMotion)return;
  button.classList.remove("rumbo-action-impact");
  void button.offsetWidth;
  button.classList.add("rumbo-action-impact");
  view.classList.remove("rumbo-reward");
  void view.offsetWidth;
  view.classList.add("rumbo-reward");
  view.addEventListener("animationend",e=>{
   if(e.animationName==="rumbo-reward-impact")view.classList.remove("rumbo-reward");
  },{once:true});
 },true);
})();
