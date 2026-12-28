// Shared logic of the nefi-rpg panel pages: sign in with the game account,
// ask the server for the data and draw the tables.
//
// The account is the same one as in the game (src/engine/cuenta.js): the
// password is derived in the browser and only the fingerprint reaches the
// server. If there is already a session open in this browser, the pages reuse
// it and do not ask for the password again.
import {
  BASE_NUBE,
  crearCliente,
  leerSesion,
  guardarSesion,
  borrarSesion,
  leerClaveLocal,
  guardarClaveLocal,
  borrarClaveLocal,
  descifrarTexto
} from "../engine/cuenta.js";

const nube = crearCliente({ base: BASE_NUBE });

export const $ = (selector, raiz = document) => raiz.querySelector(selector);
export const $$ = (selector, raiz = document) => Array.from(raiz.querySelectorAll(selector));

function conEstado(mensaje, estado) {
  const error = new Error(mensaje);
  error.estado = estado;
  return error;
}

// ---------- Account ----------

// The session already open in this browser (the game's one), with the
// encryption key that was stored when signing in. Null if there is none or it
// has already expired.
export function sesionGuardada() {
  const sesion = leerSesion();
  if (!sesion) return null;
  if (sesion.expira && sesion.expira < Date.now()) {
    salir();
    return null;
  }
  return {
    nombre: sesion.nombre,
    token: sesion.token,
    expira: sesion.expira,
    clave: leerClaveLocal(sesion.nombre)
  };
}

export async function entrar(nombre, clave) {
  const info = await nube.entrar(nombre, clave);
  guardarSesion({ nombre: info.nombre, token: info.token, expira: info.expira });
  guardarClaveLocal(info.nombre, info.claves.cifrado);
  return { nombre: info.nombre, token: info.token, expira: info.expira, clave: info.claves.cifrado };
}

// Sign out of the account in this browser (it also closes the game's one).
export function salir() {
  const sesion = leerSesion();
  borrarSesion();
  if (sesion) borrarClaveLocal(sesion.nombre);
}

// Wires up the sign-in form and returns the two screens, so that the page
// can move from the sign-in screen to the panel and back.
export function montarLogin({ alEntrar }) {
  const formulario = $("#login-form");
  const pantallaLogin = $("#login-screen");
  const pantallaApp = $("#app-screen");
  const usuario = $("#login-usuario");
  const clave = $("#login-clave");
  const boton = $("#btn-login");
  const mensaje = $("#login-error");
  const textoBoton = boton.textContent;

  function mostrarLogin(texto = "", tipo = "error") {
    pantallaApp.hidden = true;
    pantallaLogin.hidden = false;
    mensaje.textContent = texto;
    mensaje.className = tipo === "info" ? "aviso" : "error";
    mensaje.hidden = !texto;
    if (!texto) usuario.focus();
  }

  function mostrarApp() {
    pantallaLogin.hidden = true;
    pantallaApp.hidden = false;
    mensaje.hidden = true;
  }

  async function enviar() {
    const nombre = usuario.value.trim();
    const texto = clave.value;
    if (!nombre || !texto) {
      mensaje.textContent = "Enter your username and password.";
      mensaje.className = "error";
      mensaje.hidden = false;
      return;
    }
    boton.disabled = true;
    boton.textContent = "Signing in…";
    try {
      const sesion = await entrar(nombre, texto);
      clave.value = "";
      mostrarApp();
      await alEntrar(sesion);
    } catch (e) {
      // If the page has already gone back to the sign-in screen with its own
      // notice (for instance, the account has no permission), that notice is
      // not overwritten.
      if (!pantallaLogin.hidden && mensaje.hidden) {
        mensaje.textContent = e.message || "Could not sign in.";
        mensaje.className = "error";
        mensaje.hidden = false;
      }
    } finally {
      boton.disabled = false;
      boton.textContent = textoBoton;
    }
  }

  formulario.addEventListener("submit", (evento) => {
    evento.preventDefault();
    enviar();
  });

  return { mostrarLogin, mostrarApp };
}

// ---------- Requests ----------

// GET request with the session token. Returns the status and the text; it
// does not throw on a 4xx, so that each page decides what to do.
export async function pedir(ruta, token) {
  const cabeceras = {};
  if (token) cabeceras.Authorization = "Bearer " + token;
  let respuesta;
  try {
    respuesta = await fetch(ruta, { headers: cabeceras, cache: "no-store" });
  } catch (e) {
    throw conEstado("Could not reach the server. Check your connection.", 0);
  }
  const texto = await respuesta.text();
  return { estado: respuesta.status, ok: respuesta.ok, texto };
}

// ---------- Visit panel ----------

// The server's visit panel is an HTML page (GET /estadisticas) that is only
// delivered to the computer where the server runs or to the administrator
// account with the session open. Here that page is read and its cards and
// tables are returned already converted into data.
export async function leerEstadisticas(token) {
  const respuesta = await pedir("/estadisticas", token);
  if (respuesta.estado === 401) {
    throw conEstado("Your session is no longer valid. Please sign in again.", 401);
  }
  if (respuesta.estado === 403) {
    throw conEstado("This account cannot see the statistics. Sign in with the administrator account.", 403);
  }
  if (respuesta.estado === 404) {
    throw conEstado("This server does not offer the statistics panel.", 404);
  }
  if (!respuesta.ok) {
    throw conEstado("The server responded with an error (" + respuesta.estado + ").", respuesta.estado);
  }
  return leerPanel(respuesta.texto);
}

export function leerPanel(html) {
  const doc = new DOMParser().parseFromString(html, "text/html");
  const tarjetas = $$(".tarjetas .tarjeta", doc).map((tarjeta) => ({
    etiqueta: normalizar($(".etq", tarjeta)?.textContent || ""),
    valor: ($(".valor", tarjeta)?.textContent || "").trim()
  }));
  const tablas = $$("table", doc).map(leerTabla);
  return { tarjetas, tablas };
}

function leerTabla(tabla) {
  const cabeceras = $$("thead th", tabla);
  const titulos = cabeceras.map((th) => th.textContent.trim());
  const claves = titulos.map(normalizar);
  const numericas = cabeceras.map((th) => th.classList.contains("num"));
  const filas = [];
  let vacia = null;
  for (const fila of $$("tbody tr", tabla)) {
    const celdas = $$("td", fila);
    if (celdas.length === 1 && celdas[0].classList.contains("vacio")) {
      vacia = celdas[0].textContent.trim();
      continue;
    }
    const dato = {};
    claves.forEach((clave, i) => {
      dato[clave] = celdas[i] ? celdas[i].textContent.trim() : "";
    });
    filas.push(dato);
  }
  return { titulos, claves, numericas, filas, vacia };
}

export function valorTarjeta(panel, etiqueta) {
  const tarjeta = panel.tarjetas.find((t) => t.etiqueta === normalizar(etiqueta));
  return tarjeta ? tarjeta.valor : "";
}

// Draws a table with the shape returned by leerTabla (or built by hand with
// the same fields). Everything is written as text: nothing arrives as HTML.
export function pintarTabla(contenedor, tabla) {
  contenedor.textContent = "";
  if (!tabla) {
    const aviso = document.createElement("p");
    aviso.className = "vacio";
    aviso.textContent = "Could not read the table.";
    contenedor.appendChild(aviso);
    return;
  }
  const el = document.createElement("table");
  const cabecera = document.createElement("thead");
  const filaCabecera = document.createElement("tr");
  tabla.titulos.forEach((titulo, i) => {
    const th = document.createElement("th");
    th.textContent = titulo;
    if (tabla.numericas[i]) th.className = "num";
    filaCabecera.appendChild(th);
  });
  cabecera.appendChild(filaCabecera);
  el.appendChild(cabecera);

  const cuerpo = document.createElement("tbody");
  if (!tabla.filas.length) {
    const fila = document.createElement("tr");
    const celda = document.createElement("td");
    celda.className = "vacio";
    celda.colSpan = Math.max(tabla.titulos.length, 1);
    celda.textContent = tabla.vacia || "No data.";
    fila.appendChild(celda);
    cuerpo.appendChild(fila);
  } else {
    for (const dato of tabla.filas) {
      const fila = document.createElement("tr");
      tabla.claves.forEach((clave, i) => {
        const celda = document.createElement("td");
        celda.textContent = dato[clave] === undefined ? "" : dato[clave];
        if (tabla.numericas[i]) celda.className = "num";
        fila.appendChild(celda);
      });
      cuerpo.appendChild(fila);
    }
  }
  el.appendChild(cuerpo);
  contenedor.appendChild(el);
}

// ---------- Save game ----------

// The cloud save game arrives encrypted: it is decrypted here with the key
// derived from the user's password. Returns null if the account has no save
// game yet.
export async function leerPartida(token, clave) {
  const respuesta = await pedir("/api/progreso", token);
  if (respuesta.estado === 401) {
    throw conEstado("Your session is no longer valid. Please sign in again.", 401);
  }
  if (!respuesta.ok) {
    throw conEstado("The server responded with an error (" + respuesta.estado + ").", respuesta.estado);
  }
  let paquete = null;
  try {
    paquete = JSON.parse(respuesta.texto);
  } catch (e) {
    paquete = null;
  }
  if (!paquete || typeof paquete.datos !== "string" || typeof paquete.iv !== "string") return null;
  if (!clave) {
    throw conEstado("This browser is missing the account encryption key. Sign out and sign in again.", 409);
  }
  let texto;
  try {
    texto = await descifrarTexto(paquete, clave);
  } catch (e) {
    throw conEstado("Could not decrypt the save game with the key stored in this browser. Sign out and sign in again.", 409);
  }
  try {
    return { datos: JSON.parse(texto), actualizado: Number(paquete.actualizado) || 0 };
  } catch (e) {
    throw conEstado("The saved game could not be read. Sign out and sign in again.", 409);
  }
}

// ---------- Text ----------

// Without accents, without capitals and without extra spaces: to compare labels.
export function normalizar(texto) {
  return String(texto === undefined || texto === null ? "" : texto)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

// "1 h 05 min", "3 min 20 s", "45 s": the same formats the server uses.
export function segundosDe(texto) {
  const t = normalizar(texto);
  let total = 0;
  const horas = /(\d+)\s*h\b/.exec(t);
  const minutos = /(\d+)\s*min\b/.exec(t);
  const segundos = /(\d+)\s*s\b/.exec(t);
  if (horas) total += Number(horas[1]) * 3600;
  if (minutos) total += Number(minutos[1]) * 60;
  if (segundos) total += Number(segundos[1]);
  return total;
}

export function duracion(segundos) {
  const s = Math.max(0, Math.round(Number(segundos) || 0));
  const h = Math.floor(s / 3600);
  const resto = s % 3600;
  const m = Math.floor(resto / 60);
  const seg = resto % 60;
  if (h) return h + " h " + String(m).padStart(2, "0") + " min";
  if (m) return m + " min " + String(seg).padStart(2, "0") + " s";
  return seg + " s";
}

// "18/12/2026 20:41" (the time of the computer where the server runs).
export function fechaDe(texto) {
  const partes = /^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:\s+(\d{1,2}):(\d{2}))?/.exec(String(texto || "").trim());
  if (!partes) return null;
  const fecha = new Date(
    Number(partes[3]),
    Number(partes[2]) - 1,
    Number(partes[1]),
    Number(partes[4] || 0),
    Number(partes[5] || 0)
  );
  return Number.isNaN(fecha.getTime()) ? null : fecha;
}

export function fechaHora(marca) {
  const numero = Number(marca);
  if (!numero) return "—";
  const fecha = new Date(numero);
  if (Number.isNaN(fecha.getTime())) return "—";
  try {
    return fecha.toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" });
  } catch (e) {
    return fecha.toLocaleString();
  }
}

export function horaLocal() {
  try {
    return new Date().toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
  } catch (e) {
    return new Date().toLocaleTimeString();
  }
}

export function hace(fecha) {
  if (!(fecha instanceof Date) || Number.isNaN(fecha.getTime())) return "—";
  const segundos = Math.round((Date.now() - fecha.getTime()) / 1000);
  if (segundos < 0) return "right now";
  if (segundos < 45) return "a few seconds ago";
  if (segundos < 3600) return "about " + Math.round(segundos / 60) + " min ago";
  if (segundos < 86400) return "about " + Math.round(segundos / 3600) + " h ago";
  return "about " + Math.round(segundos / 86400) + " days ago";
}
