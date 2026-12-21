/* Rumbo · Motion engine v3: cada navegación y avance tiene una respuesta visible */
(() => {
  const view=document.getElementById("view");
  if(!view)return;
  const guides={
    hoy:["Tu punto de partida","Aquí tienes lo importante de hoy. Empieza por una tarea pequeña y avanza paso a paso."],
    agenda:["Mira tu tiempo con perspectiva","Planifica por días o semanas y mueve tus tareas según cambien tus prioridades."],
    habitos:["La constancia se construye","Marca cada hábito cuando lo completes. Lo importante es volver, no hacerlo perfecto."],
    objetivos:["Convierte una idea en pasos","Divide cada objetivo en hitos pequeños para saber cuál es tu siguiente avance."],
    diario:["Un espacio para parar y pensar","Registra cómo te sientes y qué has aprendido. Es tu espacio privado."],
    enfoque:["Una cosa cada vez","Elige una sesión de concentración, aparta distracciones y descansa entre bloques."],
    progreso:["Observa tu evolución","Las estadísticas te ayudan a detectar tendencias, celebrar avances y ajustar el rumbo."]
  };
  const get=(s,k)=>{try{return s.getItem(k)}catch{return null}};
  const set=(s,k,v)=>{try{s.setItem(k,v)}catch{}};
  const tab=()=>{const t=location.hash.slice(1);return Object.prototype.hasOwnProperty.call(guides,t)?t:"hoy"};
  let queued=false,lastMarkup="";
  function animateView(){
    const t=tab(),cards=view.querySelectorAll(":scope > .stack > .card,:scope > .card,:scope > .grid2,:scope > .grid3,:scope > .split,:scope > .agenda-layout");
    cards.forEach((el,i)=>{
      el.classList.remove("rumbo-enter");
      el.style.setProperty("--rumbo-delay",Math.min(i*75,360)+"ms");
      void el.offsetWidth;
      el.classList.add("rumbo-enter");
    });
    const key="rumbo-guide-dismissed-v2:"+t;
    if(get(localStorage,key)==="1"||view.querySelector(".rumbo-guide"))return;
    const [heading,description]=guides[t],guide=document.createElement("aside");
    guide.className="rumbo-guide";guide.setAttribute("aria-label","Consejo para usar esta sección");
    const mark=document.createElement("span");mark.className="rumbo-guide__mark";mark.setAttribute("aria-hidden","true");mark.textContent="✦";
    const copy=document.createElement("span");copy.className="rumbo-guide__copy";
    const title=document.createElement("strong");title.className="rumbo-guide__title";title.textContent=heading;
    const body=document.createElement("span");body.className="rumbo-guide__text";body.textContent=description;
    copy.append(title,body);
    const close=document.createElement("button");close.className="rumbo-guide__dismiss";close.type="button";close.textContent="Entendido";close.setAttribute("aria-label","Cerrar esta ayuda");
    close.addEventListener("click",()=>{set(localStorage,key,"1");guide.remove()});
    guide.append(mark,copy,close);view.prepend(guide);
  }
  function schedule(){if(queued)return;queued=true;requestAnimationFrame(()=>{queued=false;const markup=[...view.children].filter(el=>!el.classList.contains("rumbo-guide")).map(el=>el.outerHTML).join("");if(markup!==lastMarkup){lastMarkup=markup;animateView()}})}
  new MutationObserver(schedule).observe(view,{childList:true,subtree:false});
  window.addEventListener("hashchange",()=>{lastMarkup="";schedule()});
  document.addEventListener("click",e=>{
    const button=e.target.closest('[data-act="toggleHabit"],[data-act="toggleTask"],[data-act="goalDone"],[data-act="tEnd"],[data-act="snap"]');
    if(!button)return;
    button.classList.remove("rumbo-tap");void button.offsetWidth;button.classList.add("rumbo-tap");
    view.classList.remove("rumbo-reward");void view.offsetWidth;view.classList.add("rumbo-reward");
    view.addEventListener("animationend",()=>view.classList.remove("rumbo-reward"),{once:true});
  },true);
  schedule();
})();