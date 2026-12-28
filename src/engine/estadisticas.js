// The game statistics section, which only the user calarcon can see.
//
// Here lives what does not touch the DOM: who can see it and how the data
// sent by the server is shaped. The panel is drawn by src/engine/ui.js and the data
// is computed by the server (cloud/src/index.js and its mirror tools/servidor.py),
// which only gives it to that user's session.

export const ADMIN = "calarcon";

// The account name is stored in lowercase: "Calarcon" and "calarcon" are
// the same account.
export function esAdministrador(nombre) {
  return String(nombre === undefined || nombre === null ? "" : nombre).trim().toLowerCase() === ADMIN;
}

export function duracion(segundos) {
  const s = Math.max(0, Math.floor(Number(segundos) || 0));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = s % 60;
  if (h) return h + " h " + String(m).padStart(2, "0") + " min";
  if (m) return m + " min " + String(r).padStart(2, "0") + " s";
  return r + " s";
}

export function fecha(ms) {
  const n = Number(ms) || 0;
  if (n <= 0) return "—";
  const d = new Date(n);
  const dos = (x) => String(x).padStart(2, "0");
  return dos(d.getDate()) + "/" + dos(d.getMonth() + 1) + "/" + d.getFullYear() +
    " " + dos(d.getHours()) + ":" + dos(d.getMinutes());
}

// Short name of the browser and the system, from the User-Agent.
export function navegador(agente) {
  const a = String(agente || "");

  const version = (patron) => {
    const m = patron.exec(a);
    return m ? m[1] : "";
  };

  let nombre;
  if (a.includes("Edg/")) nombre = "Edge " + version(/Edg\/(\d+)/);
  else if (a.includes("OPR/")) nombre = "Opera " + version(/OPR\/(\d+)/);
  else if (a.includes("Firefox/") || a.includes("FxiOS/")) {
    nombre = "Firefox " + (version(/Firefox\/(\d+)/) || version(/FxiOS\/(\d+)/));
  } else if (a.includes("Chrome/") || a.includes("CriOS/")) {
    nombre = "Chrome " + (version(/Chrome\/(\d+)/) || version(/CriOS\/(\d+)/));
  } else if (a.includes("Safari/") && a.includes("Version/")) nombre = "Safari " + version(/Version\/(\d+)/);
  else nombre = a ? "Other" : "—";

  let sistema;
  if (a.includes("Windows")) sistema = "Windows";
  else if (a.includes("Android")) sistema = "Android";
  else if (a.includes("iPhone") || a.includes("iPad")) sistema = "iOS";
  else if (a.includes("Mac OS X")) sistema = "macOS";
  else if (a.includes("CrOS")) sistema = "Chrome OS";
  else if (a.includes("Linux")) sistema = "Linux";
  else sistema = "";

  return (nombre.trim() + " · " + sistema).replace(/ · $/, "").trim();
}

// The country that Cloudflare gives with each request (CF-IPCountry) is a code of
// two letters: here it is shown with its name. An IP geolocator would give
// also the city and the coordinates.
export function paisNombre(codigo) {
  const c = String(codigo || "").trim().toUpperCase();
  if (!/^[A-Z]{2}$/.test(c)) return "—";
  try {
    const nombre = new Intl.DisplayNames(["en"], { type: "region" }).of(c);
    return nombre && nombre !== c ? c + " · " + nombre : c;
  } catch (e) {
    return c;
  }
}
