// Cloudflare Worker: the API of the game accounts over a KV space, and the
// game served as static files.
//
// What is stored:
//   u:<usuario>   the user record: salt, iterations and fingerprint of its password
//   s:<token>     the open session (30 days)
//   p:<usuario>   the already encrypted game (the server cannot read it)
//   n:<dia>       accounts created that day, all over the world
//   rl:<ip>:<dia> accounts created from that computer that day
//   fi:<ip>:<dia> failed attempts from that computer that day
//   vi:<ip>:<dia> visit notices from that computer that day
//   v:<sesion>    the visits to the game (30 days)
//
// The u: and v: keys carry in their metadata a summary of what they store (the
// registration date, the IP, the country, the user and the time connected): that
// way the statistics come from a list of keys, without reading each record.
//
// The fingerprint is a key derived with PBKDF2 from the user's password: it
// serves to check that whoever logs in is the owner of the account, but it
// does not serve to decrypt the game.

const NOMBRE_RE = /^[a-z0-9._-]{3,32}$/;
const HUELLA_RE = /^[A-Za-z0-9+/=]{40,60}$/;
const SAL_RE = /^[A-Za-z0-9+/=]{20,40}$/;
const VISITA_RE = /^[A-Za-z0-9_-]{8,64}$/;
const DIAS_SESION = 30;
const MAX_CUERPO = 300000;
const MAX_PARTIDA = 250000;
const CUENTAS_POR_DIA = 200;
const CUENTAS_POR_EQUIPO = 5;
const FALLIDOS_POR_EQUIPO = 30;
const VISITAS_POR_EQUIPO = 2000;
const LATIDO_MAX = 60;
const ADMIN = "calarcon";       // the only user that can see the statistics
const MAX_VISITAS = 2000;       // visits that are listed at most (they live 30 days)
const MAX_USUARIOS = 1000;      // accounts that are listed at most
const MAX_SIN_RESUMEN = 500;    // old records that are read one by one
const SESIONES_RECIENTES = 100;
const AGENTE_MAX = 120;

function json(datos, estado = 200) {
  return new Response(JSON.stringify(datos), {
    status: estado,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      // The Android app loads the game from its own origin: the API lets it
      // through. What is stored goes encrypted and with a token.
      "Access-Control-Allow-Origin": "*"
    }
  });
}

function error(mensaje, estado = 400) {
  return json({ error: mensaje }, estado);
}

// Comparison in constant time: it does not leak how much has matched.
function igual(a, b) {
  if (typeof a !== "string" || typeof b !== "string" || a.length !== b.length) return false;
  let diferencia = 0;
  for (let i = 0; i < a.length; i++) diferencia |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diferencia === 0;
}

function aleatorio(bytes) {
  const buf = new Uint8Array(bytes);
  crypto.getRandomValues(buf);
  return Array.from(buf, (x) => x.toString(16).padStart(2, "0")).join("");
}

// The body is read in chunks and with its own limit. It is not enough to look
// at the content-length header: a chunked request does not bring it, and that
// is where the size limit used to be passed.
async function cuerpo(req, maximo = MAX_CUERPO) {
  const largo = Number(req.headers.get("content-length") || 0);
  if (largo > maximo) return null;
  if (!req.body) return null;
  const lector = req.body.getReader();
  const trozos = [];
  let total = 0;
  try {
    for (;;) {
      const { done, value } = await lector.read();
      if (done) break;
      total += value.length;
      if (total > maximo) {
        try {
          await lector.cancel();
        } catch (e) {
          /* the body was already closed */
        }
        return null;
      }
      trozos.push(value);
    }
  } catch (e) {
    return null;
  }
  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const trozo of trozos) {
    bytes.set(trozo, offset);
    offset += trozo.length;
  }
  try {
    const datos = JSON.parse(new TextDecoder().decode(bytes));
    if (!datos || typeof datos !== "object" || Array.isArray(datos)) return null;
    return datos;
  } catch (e) {
    return null;
  }
}

// ---------- Counters ----------

// The counters live two days in the KV. The KV is read eventually: two
// requests at the same time may not see each other, and that is why the limits
// are loose.

async function valorContador(env, clave) {
  const texto = await env.NEFI.get(clave);
  const numero = Number(texto);
  return Number.isFinite(numero) && numero > 0 ? numero : 0;
}

async function sumaContador(env, clave) {
  const total = (await valorContador(env, clave)) + 1;
  await env.NEFI.put(clave, String(total), { expirationTtl: 172800 });
  return total;
}

// An attempt that does not work out: a repeated name, a wrong password.
// It is counted apart from the created accounts, so that a typing mistake does
// not use up the account quota but a script that insists hits its limit.
async function intentoFallido(env, ip, hoy) {
  const total = await sumaContador(env, "fi:" + ip + ":" + hoy);
  return total > FALLIDOS_POR_EQUIPO;
}

// ---------- Sessions ----------

async function crearSesion(env, usuario) {
  const token = aleatorio(32);
  const expira = Date.now() + DIAS_SESION * 86400000;
  await env.NEFI.put(
    "s:" + token,
    JSON.stringify({ usuario, expira }),
    { expirationTtl: DIAS_SESION * 86400 }
  );
  return { token, expira };
}

async function sesionDeToken(env, token) {
  if (!token || typeof token !== "string") return null;
  const texto = await env.NEFI.get("s:" + token);
  if (!texto) return null;
  let sesion;
  try {
    sesion = JSON.parse(texto);
  } catch (e) {
    return null;
  }
  if (!sesion || !sesion.usuario || !sesion.expira || sesion.expira < Date.now()) return null;
  return sesion;
}

async function sesionDe(req, env) {
  const cabecera = req.headers.get("authorization") || "";
  const token = cabecera.startsWith("Bearer ") ? cabecera.slice(7).trim() : "";
  return sesionDeToken(env, token);
}

// ---------- Accounts ----------

// The real address of the visitor, only for the per-computer limits: it is
// not stored in the visits.
function ipDe(req) {
  return req.headers.get("CF-Connecting-IP") || "desconocido";
}

// The country the request comes from, according to Cloudflare. "XX" is
// unknown and "T1" is Tor: neither of them is a country.
function paisDe(req) {
  const codigo = (req.headers.get("CF-IPCountry") || "").toUpperCase();
  return /^[A-Z]{2}$/.test(codigo) && codigo !== "XX" ? codigo : "";
}

function hoyDe() {
  return new Date().toISOString().slice(0, 10);
}

async function fichaDe(env, usuario) {
  const texto = await env.NEFI.get("u:" + usuario);
  if (!texto) return null;
  try {
    const ficha = JSON.parse(texto);
    return ficha && ficha.huella ? ficha : null;
  } catch (e) {
    return null;
  }
}

async function registrar(req, env) {
  const datos = await cuerpo(req);
  if (!datos) return error("Invalid data");
  const usuario = String(datos.usuario || "").toLowerCase();
  if (!NOMBRE_RE.test(usuario)) return error("That user is not valid");
  if (typeof datos.salt !== "string" || !SAL_RE.test(datos.salt)) return error("Invalid salt");
  if (typeof datos.huella !== "string" || !HUELLA_RE.test(datos.huella)) return error("Invalid fingerprint");
  const iteraciones = Number(datos.iteraciones);
  if (!Number.isInteger(iteraciones) || iteraciones < 10000 || iteraciones > 2000000) {
    return error("Invalid iterations");
  }

  const ip = ipDe(req);
  const hoy = hoyDe();

  // A name that already exists is not a new account: it does not use up the
  // account quota, it only counts as a failed attempt.
  if (await fichaDe(env, usuario)) {
    if (await intentoFallido(env, ip, hoy)) {
      return error("Too many failed attempts from this computer. Try again later.", 429);
    }
    return error("That user already exists", 409);
  }

  // Limit of accounts per day and per computer: so that nobody fills the KV.
  // The limits are checked before creating, and the counters only go up when
  // the account really exists.
  if ((await valorContador(env, "n:" + hoy)) >= CUENTAS_POR_DIA) {
    return error("Too many accounts have been created today. Try tomorrow.", 429);
  }
  if ((await valorContador(env, "rl:" + ip + ":" + hoy)) >= CUENTAS_POR_EQUIPO) {
    return error("Too many accounts from this computer. Try again later.", 429);
  }

  const creado = Date.now();
  await env.NEFI.put(
    "u:" + usuario,
    JSON.stringify({
      nombre: usuario,
      salt: datos.salt,
      iteraciones,
      huella: datos.huella,
      creado
    }),
    // The registration date also goes in the metadata of the key: the list of
    // registered users is obtained without reading each record.
    { metadata: { creado } }
  );
  await sumaContador(env, "n:" + hoy);
  await sumaContador(env, "rl:" + ip + ":" + hoy);

  // The session is opened in the same step: the player does not have to type
  // their password again (the KV is not immediately readable).
  const sesion = await crearSesion(env, usuario);
  return json(sesion);
}

async function verUsuario(req, env, ruta) {
  const nombre = decodeURIComponent(ruta.slice("/api/usuario/".length)).toLowerCase();
  if (!NOMBRE_RE.test(nombre)) return error("That user does not exist", 404);
  const ficha = await fichaDe(env, nombre);
  if (!ficha) return error("That user does not exist", 404);
  // The salt and the iterations are public: they only serve to derive the
  // same password on any computer. The fingerprint is never returned.
  return json({ usuario: nombre, salt: ficha.salt, iteraciones: ficha.iteraciones });
}

async function entrar(req, env) {
  const datos = await cuerpo(req);
  if (!datos) return error("Invalid data");
  const usuario = String(datos.usuario || "").toLowerCase();
  if (!NOMBRE_RE.test(usuario) || typeof datos.huella !== "string") return error("Invalid data");

  const ip = ipDe(req);
  const hoy = hoyDe();
  const ficha = await fichaDe(env, usuario);
  // A name that does not exist and a wrong password count the same: that way
  // names cannot be tried at will nor passwords brute forced.
  if (!ficha || !igual(ficha.huella, datos.huella)) {
    if (await intentoFallido(env, ip, hoy)) {
      return error("Too many failed attempts from this computer. Try again later.", 429);
    }
    if (!ficha) return error("That user does not exist", 404);
    return error("The password is not correct", 401);
  }
  return json(await crearSesion(env, usuario));
}

// ---------- Game ----------

async function leerProgreso(req, env) {
  const sesion = await sesionDe(req, env);
  if (!sesion) return error("Invalid session", 401);
  const texto = await env.NEFI.get("p:" + sesion.usuario);
  if (!texto) return json({});
  try {
    return json(JSON.parse(texto));
  } catch (e) {
    return json({});
  }
}

async function guardarProgreso(req, env) {
  const sesion = await sesionDe(req, env);
  if (!sesion) return error("Invalid session", 401);
  const datos = await cuerpo(req);
  if (!datos || typeof datos.datos !== "string" || typeof datos.iv !== "string") {
    return error("Invalid data");
  }
  if (datos.datos.length > MAX_PARTIDA) return error("The game is too big");
  const actualizado = Number(datos.actualizado) || Date.now();
  await env.NEFI.put(
    "p:" + sesion.usuario,
    JSON.stringify({
      iv: datos.iv,
      datos: datos.datos,
      actualizado
    })
  );
  return json({ ok: true, actualizado });
}

async function borrarProgreso(req, env) {
  const sesion = await sesionDe(req, env);
  if (!sesion) return error("Invalid session", 401);
  await env.NEFI.delete("p:" + sesion.usuario);
  return json({ ok: true });
}

// ---------- Visits ----------

async function registrarVisita(req, env) {
  const datos = await cuerpo(req);
  if (!datos || typeof datos.sesion !== "string" || !VISITA_RE.test(datos.sesion)) {
    return error("Invalid session");
  }

  // The visits are counted per computer: without a limit, anyone could fill
  // the KV with new keys by sending notices.
  const ip = ipDe(req);
  const hoy = hoyDe();
  if ((await valorContador(env, "vi:" + ip + ":" + hoy)) >= VISITAS_POR_EQUIPO) {
    return error("Too many visit notices from this computer", 429);
  }
  await sumaContador(env, "vi:" + ip + ":" + hoy);

  // The user is not believed blindly: it comes from the open session, if there is one.
  const sesion = await sesionDeToken(env, typeof datos.token === "string" ? datos.token : "");
  const usuario = sesion ? sesion.usuario : "";
  const agente = (req.headers.get("user-agent") || "").slice(0, AGENTE_MAX);
  const pais = paisDe(req);

  const clave = "v:" + datos.sesion;
  const previo = await env.NEFI.get(clave);
  let info = { inicio: Date.now(), ultimo: Date.now(), activo: 0, capitulo: 0, ip, pais, agente, usuario: "" };
  if (previo) {
    try {
      const guardado = JSON.parse(previo);
      if (guardado && typeof guardado === "object") info = Object.assign(info, guardado);
    } catch (e) {
      /* a corrupt record starts from zero */
    }
  }
  const ahora = Date.now();
  const evento = typeof datos.evento === "string" ? datos.evento : "latido";
  const visible = datos.visible !== false;
  // The time is counted between notices, with a limit: if the player was
  // away, the whole absence is not added.
  const hueco = Math.max(ahora - (Number(info.ultimo) || ahora), 0);
  if ((evento === "latido" || evento === "fin") && visible) {
    info.activo = (Number(info.activo) || 0) + Math.min(hueco, LATIDO_MAX * 1000);
  }
  info.ultimo = ahora;
  // The IP and the country are updated on every notice: a phone can change
  // network in the middle of the game.
  info.ip = ip;
  if (pais) info.pais = pais;
  if (agente && !info.agente) info.agente = agente;
  // Without a session the user that was already there is not erased: the
  // player may have logged out in the middle of the game.
  if (usuario) info.usuario = usuario;
  const capitulo = Number(datos.capitulo);
  if (Number.isInteger(capitulo) && capitulo > 0) info.capitulo = capitulo;
  await env.NEFI.put(clave, JSON.stringify(info), {
    expirationTtl: 2592000,
    // A summary in the metadata of the key: the statistics come from the
    // list of keys, without reading each visit.
    metadata: resumenDe(info)
  });
  return json({ ok: true });
}

// The summary that goes in the metadata of a visit (1024 bytes fit).
function resumenDe(info) {
  const resumen = {
    i: info.inicio,
    u: info.ultimo,
    a: info.activo,
    c: info.capitulo,
    ip: info.ip,
    p: info.pais,
    us: info.usuario,
    ag: info.agente
  };
  if (JSON.stringify(resumen).length > 900) delete resumen.ag;
  return resumen;
}

// ---------- Statistics ----------

function numero(valor) {
  const n = Number(valor);
  return Number.isFinite(n) && n > 0 ? n : 0;
}

function texto(valor, maximo) {
  return typeof valor === "string" ? valor.slice(0, maximo) : "";
}

// A visit, coming from the summary of its key or from the whole record. The
// time comes out in seconds and the marks in milliseconds.
function visitaDe(fuente, esResumen) {
  const v = esResumen
    ? {
        inicio: fuente.i,
        ultimo: fuente.u,
        activo: fuente.a,
        capitulo: fuente.c,
        ip: fuente.ip,
        pais: fuente.p,
        usuario: fuente.us,
        agente: fuente.ag
      }
    : fuente;
  return {
    inicio: Math.round(numero(v.inicio)),
    ultimo: Math.round(numero(v.ultimo)),
    tiempo: Math.round(numero(v.activo) / 1000),
    capitulo: Math.floor(numero(v.capitulo)),
    ip: texto(v.ip, 45),
    pais: texto(v.pais, 2),
    usuario: texto(v.usuario, 32),
    agente: texto(v.agente, AGENTE_MAX)
  };
}

// Lists the keys with a prefix, page by page and with a limit.
async function listarClaves(env, prefijo, tope) {
  const claves = [];
  let cursor;
  let completa = true;
  for (;;) {
    const pagina = await env.NEFI.list(cursor ? { prefix: prefijo, cursor } : { prefix: prefijo });
    for (const clave of pagina.keys || []) claves.push(clave);
    if (pagina.list_complete) break;
    completa = false;
    if (claves.length >= tope || !pagina.cursor) break;
    cursor = pagina.cursor;
  }
  const truncado = claves.length > tope || (!completa && claves.length >= tope);
  return { claves: claves.slice(0, tope), truncado };
}

// The visits before the summaries have no metadata: their record is read one
// by one, with a limit and twenty by twenty.
async function leerFichas(env, claves) {
  const fichas = [];
  for (let i = 0; i < claves.length; i += 20) {
    const textos = await Promise.all(claves.slice(i, i + 20).map((clave) => env.NEFI.get(clave.name)));
    for (const texto of textos) {
      if (!texto) continue;
      try {
        const ficha = JSON.parse(texto);
        if (ficha && typeof ficha === "object") fichas.push(ficha);
      } catch (e) {
        /* a corrupt record does not count */
      }
    }
  }
  return fichas;
}

// With the visits and the list of registered users come out the summary, the
// rows per user, the rows per IP and the recent sessions.
function resumir(visitas, registrados) {
  const ips = new Map();
  const porUsuario = new Map();
  let tiempo = 0;
  for (const v of visitas) {
    tiempo += v.tiempo;
    const ip = v.ip || "desconocida";
    let fila = ips.get(ip);
    if (!fila) {
      fila = { ip, pais: "", agente: "", visitas: 0, tiempo: 0, ultimo: 0, usuarios: [] };
      ips.set(ip, fila);
    }
    fila.visitas++;
    fila.tiempo += v.tiempo;
    if (v.ultimo >= fila.ultimo) {
      fila.ultimo = v.ultimo;
      if (v.agente) fila.agente = v.agente;
    }
    if (v.pais && !fila.pais) fila.pais = v.pais;
    if (!v.usuario) continue;
    if (!fila.usuarios.includes(v.usuario)) fila.usuarios.push(v.usuario);
    let u = porUsuario.get(v.usuario);
    if (!u) {
      u = { nombre: v.usuario, creado: 0, visitas: 0, tiempo: 0, ultimo: 0, ips: [] };
      porUsuario.set(v.usuario, u);
    }
    u.visitas++;
    u.tiempo += v.tiempo;
    if (v.ultimo > u.ultimo) u.ultimo = v.ultimo;
    if (!u.ips.includes(ip)) u.ips.push(ip);
  }

  const usuarios = [];
  const vistos = new Set();
  for (const r of registrados) {
    vistos.add(r.nombre);
    const u = Object.assign({ visitas: 0, tiempo: 0, ultimo: 0, ips: [] }, porUsuario.get(r.nombre) || {});
    u.nombre = r.nombre;
    u.creado = r.creado;
    usuarios.push(u);
  }
  // A user that appears in the visits and not in the list (the list is
  // capped) is also counted.
  for (const [nombre, u] of porUsuario) if (!vistos.has(nombre)) usuarios.push(u);

  const porUltimo = (a, b) => b.ultimo - a.ultimo;
  usuarios.sort((a, b) => porUltimo(a, b) || a.nombre.localeCompare(b.nombre));
  // A geolocator per IP would be hooked here: each row already brings the
  // address and the country; it would be enough to add city, latitude and
  // longitude.
  const listaIps = Array.from(ips.values()).sort(porUltimo);
  const sesiones = visitas.slice().sort((a, b) => b.inicio - a.inicio).slice(0, SESIONES_RECIENTES);

  return {
    resumen: {
      visitas: visitas.length,
      visitantes: ips.size,
      usuarios: usuarios.length,
      tiempo,
      media: visitas.length ? Math.round(tiempo / visitas.length) : 0
    },
    usuarios,
    ips: listaIps,
    sesiones
  };
}

// Only calarcon, and with their session open: the statistics carry the IP
// addresses the game is played from.
async function estadisticas(req, env) {
  const sesion = await sesionDe(req, env);
  if (!sesion) return error("Invalid session", 401);
  if (sesion.usuario !== ADMIN) return error("Only calarcon can see the statistics", 403);

  const listaVisitas = await listarClaves(env, "v:", MAX_VISITAS);
  const listaUsuarios = await listarClaves(env, "u:", MAX_USUARIOS);

  const visitas = [];
  const antiguas = [];
  let sinResumen = 0;
  for (const clave of listaVisitas.claves) {
    const meta = clave.metadata;
    if (meta && typeof meta === "object") {
      visitas.push(visitaDe(meta, true));
    } else {
      sinResumen++;
      if (antiguas.length < MAX_SIN_RESUMEN) antiguas.push(clave);
    }
  }
  for (const ficha of await leerFichas(env, antiguas)) visitas.push(visitaDe(ficha, false));

  const registrados = listaUsuarios.claves.map((clave) => ({
    nombre: clave.name.slice(2),
    creado: clave.metadata && typeof clave.metadata === "object" ? numero(clave.metadata.creado) : 0
  }));

  return json({
    generado: Date.now(),
    ...resumir(visitas, registrados),
    truncado: listaVisitas.truncado || listaUsuarios.truncado || sinResumen > antiguas.length
  });
}

// ---------- Routes ----------

// The geolocator is a service that runs on the computer where the game is,
// not in the cloud: from here it cannot be reached.
function sinGeolocalizador() {
  return error(
    "The geolocator only works on the local server of the game.",
    503
  );
}

async function api(req, env, ruta) {
  if (ruta === "/api/salud" && req.method === "GET") {
    return json({ ok: true, servicio: "nefi-rpg-en" });
  }
  if (ruta === "/api/visita" && req.method === "POST") return registrarVisita(req, env);
  if (ruta === "/api/estadisticas" && req.method === "GET") return estadisticas(req, env);
  if (ruta === "/api/ubicacion" && req.method === "POST") return sinGeolocalizador();
  if (ruta === "/api/ubicaciones" && req.method === "GET") return sinGeolocalizador();
  if (ruta === "/api/registro" && req.method === "POST") return registrar(req, env);
  if (ruta.startsWith("/api/usuario/") && req.method === "GET") return verUsuario(req, env, ruta);
  if (ruta === "/api/sesion" && req.method === "POST") return entrar(req, env);
  if (ruta === "/api/progreso") {
    if (req.method === "GET") return leerProgreso(req, env);
    if (req.method === "POST") return guardarProgreso(req, env);
    if (req.method === "DELETE") return borrarProgreso(req, env);
  }
  return error("Not found", 404);
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (req.method === "OPTIONS") {
      return new Response(null, {
        status: 204,
        headers: {
          "Access-Control-Allow-Origin": "*",
          "Access-Control-Allow-Methods": "GET, POST, DELETE, OPTIONS",
          "Access-Control-Allow-Headers": "Content-Type, Authorization",
          "Access-Control-Max-Age": "86400"
        }
      });
    }
    if (url.pathname.startsWith("/api/")) return api(req, env, url.pathname);
    // The rest is the game.
    return env.ASSETS.fetch(req);
  }
};
