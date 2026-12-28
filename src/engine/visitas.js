// Visit log: tells the server when a game starts, continues and ends,
// and with which session open (to know whose visit it is).
// It never throws errors: if the server does not accept it, the game goes on.

const LATIDO_MS = 30000;

function nuevoId() {
  try {
    if (window.crypto && window.crypto.randomUUID) return window.crypto.randomUUID();
  } catch (e) {
    /* no crypto: the identifier below is used */
  }
  return "s" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 12);
}

export function crearVisitas() {
  const sesion = nuevoId();
  let capitulo = 0;
  let token = "";
  let reloj = null;

  function enviar(evento) {
    const cuerpo = JSON.stringify({
      sesion,
      evento,
      capitulo,
      token,
      visible: document.visibilityState !== "hidden"
    });
    try {
      // When closing the tab the normal fetch is cancelled: sendBeacon delivers it.
      if (evento === "fin" && navigator.sendBeacon) {
        const paquete = new Blob([cuerpo], { type: "application/json" });
        if (navigator.sendBeacon("/api/visita", paquete)) return;
      }
      fetch("/api/visita", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: cuerpo,
        keepalive: evento === "fin"
      }).catch(() => {});
    } catch (e) {
      /* no log */
    }
  }

  function empezarLatidos() {
    if (reloj !== null) return;
    reloj = setInterval(() => enviar("latido"), LATIDO_MS);
  }

  function pararLatidos() {
    if (reloj === null) return;
    clearInterval(reloj);
    reloj = null;
  }

  // Time is only counted while the tab is visible: when it is hidden
  // the server is notified so it does not add the absence.
  function iniciar() {
    enviar("inicio");
    if (document.visibilityState !== "hidden") empezarLatidos();
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "hidden") {
        pararLatidos();
        enviar("pausa");
      } else {
        enviar("vuelve");
        empezarLatidos();
      }
    });
    window.addEventListener("pagehide", () => {
      pararLatidos();
      enviar("fin");
    });
    // If the tab comes back from the browser cache, the session continues.
    window.addEventListener("pageshow", (e) => {
      if (!e.persisted) return;
      enviar("inicio");
      if (document.visibilityState !== "hidden") empezarLatidos();
    });
  }

  return {
    iniciar,
    capitulo: (n) => { capitulo = Number(n) || 0; },
    // The identifier of this visit. It is used by the visits and the location
    // that the player shares: it is a random code, with no personal data.
    sesion,
    // The session used to play: the server uses it to know whose
    // visit it is. Without a session, the visit belongs to a guest.
    cuenta: (nuevo) => { token = typeof nuevo === "string" ? nuevo : ""; }
  };
}
