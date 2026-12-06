// Aviso discreto del estado de la conexión (no se imprime ni sale en los PDF).
window.addEventListener("DOMContentLoaded", () => {
  const st = document.createElement("style");
  st.textContent = "#__net{position:fixed;left:14px;bottom:14px;z-index:2147483000;padding:7px 14px;border-radius:999px;font:600 13px system-ui,sans-serif;box-shadow:0 2px 10px rgba(0,0,0,.22);transition:opacity .35s;pointer-events:none;opacity:0}@media print{#__net{display:none!important}}";
  document.head.appendChild(st);
  const b = document.createElement("div");
  b.id = "__net";
  b.setAttribute("role", "status");
  document.body.appendChild(b);
  let t;
  const show = (online, first) => {
    clearTimeout(t);
    if (online) {
      if (first) { b.style.opacity = "0"; return; }
      b.textContent = "Conexión recuperada · sincronizando con la nube";
      b.style.background = "#e6f4ea"; b.style.color = "#1e6b3a"; b.style.opacity = "1";
      t = setTimeout(() => (b.style.opacity = "0"), 4000);
    } else {
      b.textContent = "Sin conexión · tus cambios se guardan en este equipo y se subirán al reconectar";
      b.style.background = "#fff3cd"; b.style.color = "#7a5b00"; b.style.opacity = "1";
    }
  };
  window.addEventListener("online", () => show(true, false));
  window.addEventListener("offline", () => show(false, false));
  show(navigator.onLine, true);
});
