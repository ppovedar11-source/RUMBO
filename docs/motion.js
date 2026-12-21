/* Rumbo · microinteracciones y ayudas contextuales */
(() => {
  const view = document.getElementById("view");
  if (!view) return;

  const guides = {
    hoy: ["Tu punto de partida", "Aquí tienes lo importante de hoy. Empieza por una tarea pequeña y avanza paso a paso."],
    agenda: ["Mira tu tiempo con perspectiva", "Planifica por días o semanas y mueve tus tareas según cambien tus prioridades."],
    habitos: ["La constancia se construye", "Marca cada hábito cuando lo completes. Lo importante es volver, no hacerlo perfecto."],
    objetivos: ["Convierte una idea en pasos", "Divide cada objetivo en hitos pequeños para saber cuál es tu siguiente avance."],
    diario: ["Un espacio para parar y pensar", "Registra cómo te sientes y qué has aprendido. Es tu espacio privado."],
    enfoque: ["Una cosa cada vez", "Elige una sesión de concentración, aparta distracciones y descansa entre bloques."],
    progreso: ["Observa tu evolución", "Las estadísticas te ayudan a detectar tendencias, celebrar avances y ajustar el rumbo."]
  };
  const safeGet = (store, key) => { try { return store.getItem(key); } catch { return null; } };
  const safeSet = (store, key, value) => { try { store.setItem(key, value); } catch {} };
  const activeTab = () => {
    const tab = location.hash.slice(1);
    return Object.prototype.hasOwnProperty.call(guides, tab) ? tab : "hoy";
  };

  function enhance() {
    if (!view.children.length) return;
    const tab = activeTab();
    const motionKey = "rumbo-motion-seen-v1:" + tab;
    if (!safeGet(sessionStorage, motionKey) && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      const candidates = view.querySelectorAll(":scope > .stack > .card, :scope > .card, :scope > .grid2, :scope > .grid3, :scope > .split, :scope > .agenda-layout");
      candidates.forEach((element, index) => {
        element.classList.add("rumbo-enter");
        element.style.setProperty("--rumbo-delay", Math.min(index * 55, 220) + "ms");
      });
      safeSet(sessionStorage, motionKey, "1");
    }

    const guideKey = "rumbo-guide-dismissed-v1:" + tab;
    const sessionKey = "rumbo-guide-shown-v1:" + tab;
    if (safeGet(localStorage, guideKey) === "1" || safeGet(sessionStorage, sessionKey) === "1") return;
    const [title, description] = guides[tab];
    const guide = document.createElement("aside");
    guide.className = "rumbo-guide";
    guide.setAttribute("aria-label", "Consejo para usar esta sección");
    const mark = document.createElement("span");
    mark.className = "rumbo-guide__mark";
    mark.setAttribute("aria-hidden", "true");
    mark.textContent = "✦";
    const copy = document.createElement("span");
    copy.className = "rumbo-guide__copy";
    const heading = document.createElement("strong");
    heading.className = "rumbo-guide__title";
    heading.textContent = title;
    const text = document.createElement("span");
    text.className = "rumbo-guide__text";
    text.textContent = description;
    copy.append(heading, text);
    const dismiss = document.createElement("button");
    dismiss.className = "rumbo-guide__dismiss";
    dismiss.type = "button";
    dismiss.textContent = "Entendido";
    dismiss.setAttribute("aria-label", "Cerrar esta ayuda");
    dismiss.addEventListener("click", () => {
      safeSet(localStorage, guideKey, "1");
      guide.remove();
    });
    guide.append(mark, copy, dismiss);
    safeSet(sessionStorage, sessionKey, "1");
    view.prepend(guide);
  }

  let queued = false;
  const scheduleEnhance = () => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => { queued = false; enhance(); });
  };
  new MutationObserver(scheduleEnhance).observe(view, { childList: true });
  window.addEventListener("hashchange", scheduleEnhance);
  scheduleEnhance();
})();
