(() => {
  const standalone = window.matchMedia("(display-mode: standalone)").matches || window.navigator.standalone === true;
  if (standalone) return;

  const ua = window.navigator.userAgent || "";
  const isIOS = /iphone|ipad|ipod/i.test(ua) ||
    (window.navigator.platform === "MacIntel" && window.navigator.maxTouchPoints > 1);
  let installPrompt = window.rumboInstallPrompt || null;
  let panel;
  const DISMISSED_KEY = "rumbo-pwa-install-dismissed-v1";
  const wasDismissed = () => { try { return window.localStorage.getItem(DISMISSED_KEY) === "1"; } catch { return false; } };

  const removePanel = () => {
    if (panel) panel.remove();
    panel = null;
  };

  const showPanel = () => {
    if (panel || wasDismissed() || (!installPrompt && !isIOS)) return;

    panel = document.createElement("aside");
    panel.setAttribute("aria-label", "Instalar Rumbo");
    panel.style.cssText = [
      "position:fixed",
      "z-index:9999",
      "left:16px",
      "right:16px",
      "bottom:calc(16px + env(safe-area-inset-bottom, 0px))",
      "max-width:520px",
      "margin:0 auto",
      "padding:12px 14px",
      "display:flex",
      "align-items:center",
      "gap:10px",
      "border:1px solid #d5e0ec",
      "border-radius:14px",
      "background:#fff",
      "color:#17283f",
      "box-shadow:0 8px 32px rgba(18,42,70,.18)",
      "font:14px/1.4 system-ui,-apple-system,sans-serif"
    ].join(";");

    const message = document.createElement("span");
    message.textContent = isIOS
      ? "Lleva Rumbo a tu pantalla de inicio."
      : "Instala Rumbo para abrirlo como una aplicación.";
    message.style.cssText = "flex:1;min-width:0";

    const action = document.createElement("button");
    action.type = "button";
    action.textContent = isIOS ? "Cómo instalar" : "Instalar";
    action.style.cssText = "border:0;border-radius:9px;padding:9px 12px;background:#257de0;color:#fff;font-weight:600;white-space:nowrap";

    const close = document.createElement("button");
    close.type = "button";
    close.textContent = "×";
    close.setAttribute("aria-label", "Cerrar");
    close.style.cssText = "border:0;background:transparent;color:#526174;font-size:22px;padding:2px 6px";

    action.addEventListener("click", async () => {
      if (installPrompt) {
        installPrompt.prompt();
        try {
          const choice = await installPrompt.userChoice;
          if (choice && choice.outcome === "accepted") removePanel();
        } finally {
          installPrompt = null;
          window.rumboInstallPrompt = null;
          removePanel();
        }
        return;
      }

      message.textContent = "En Safari, pulsa Compartir y después «Añadir a pantalla de inicio». Si no ves esa opción, abre rummbo.web.app directamente en Safari.";
      action.remove();
    });

    close.addEventListener("click", () => {
      try { window.localStorage.setItem(DISMISSED_KEY, "1"); } catch { /* Storage may be unavailable in private browsing. */ }
      removePanel();
    });
    panel.append(message, action, close);
    document.body.appendChild(panel);
  };

  window.addEventListener("beforeinstallprompt", event => {
    event.preventDefault();
    installPrompt = event;
    window.rumboInstallPrompt = event;
    showPanel();
  });

  window.addEventListener("appinstalled", () => {
    installPrompt = null;
    window.rumboInstallPrompt = null;
    removePanel();
  });

  if (installPrompt || isIOS) {
    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", showPanel, { once: true });
    } else {
      showPanel();
    }
  }
})();
