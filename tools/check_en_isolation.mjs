#!/usr/bin/env node
// Comprobación de que la versión en inglés tiene su propia cuenta y su propia
// partida, y de que no se pisa con la versión en español.
import { createHash, randomBytes } from "node:crypto";

const BASE_EN = "https://nefi-rpg-en.davburgos7.workers.dev";
const BASE_ES = "https://nefi-rpg.davburgos7.workers.dev";

function b64(buf) { return Buffer.from(buf).toString("base64"); }
function unb64(s) { return Buffer.from(s, "base64"); }

async function derivar(clave, salt, iteraciones) {
  const claveBytes = await crypto.subtle.importKey(
    "raw", new TextEncoder().encode(clave), { name: "PBKDF2" }, false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", salt, iterations: iteraciones, hash: "SHA-256" }, claveBytes, 512);
  const b = new Uint8Array(bits);
  return { autenticacion: b.slice(0, 32), cifrado: b.slice(32) };
}

async function registrar(base, usuario, clave) {
  const salt = randomBytes(16);
  const k = await derivar(clave, salt, 600000);
  const r = await fetch(base + "/api/registro", {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      usuario, salt: b64(salt), iteraciones: 600000, huella: b64(k.autenticacion)
    })
  });
  return { status: r.status, body: await r.text() };
}

async function entrar(base, usuario, clave) {
  const ficha = await (await fetch(base + "/api/usuario/" + usuario)).json();
  const k = await derivar(clave, unb64(ficha.salt), ficha.iteraciones || 600000);
  const r = await fetch(base + "/api/sesion", {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ usuario, huella: b64(k.autenticacion) })
  });
  return { status: r.status, body: await r.text(), ficha };
}

// El servidor guarda la partida cifrada: {datos, iv} en base64, como hace el
// juego en el navegador. Aqui se cifra igual, para comprobar el viaje entero.
async function cifrar(base, usuario, clave, marca) {
  const ficha = await (await fetch(base + "/api/usuario/" + usuario)).json();
  const k = await derivar(clave, unb64(ficha.salt), ficha.iteraciones || 600000);
  const iv = randomBytes(12);
  const claveCifrado = await crypto.subtle.importKey(
    "raw", k.cifrado, { name: "AES-GCM" }, false, ["encrypt"]);
  const texto = new TextEncoder().encode(JSON.stringify({ marca }));
  const cifrado = new Uint8Array(await crypto.subtle.encrypt(
    { name: "AES-GCM", iv }, claveCifrado, texto));
  return { datos: b64(cifrado), iv: b64(iv) };
}

async function guardar(base, token, cuerpo) {
  const r = await fetch(base + "/api/progreso", {
    method: "POST",
    headers: { "Content-Type": "application/json", "Authorization": "Bearer " + token },
    body: JSON.stringify(cuerpo)
  });
  return { status: r.status, body: await r.text() };
}

async function cargar(base, token, usuario) {
  const r = await fetch(base + "/api/progreso", {
    headers: { "Authorization": "Bearer " + token }
  });
  return { status: r.status, body: await r.text() };
}

const usuario = "pruebingen" + Date.now().toString().slice(-6);
const clave = "Prueba1234";
const marca = "MARCADOR-EN-" + Date.now();

let fallos = 0;
function comprobar(ok, texto) {
  console.log((ok ? "  ok   " : "  FALLO") + " " + texto);
  if (!ok) fallos++;
}

console.log("1. Alta de cuenta en la version en ingles");
const alta = await registrar(BASE_EN, usuario, clave);
console.log("   -> " + alta.status + " " + alta.body.slice(0, 200));
comprobar(alta.status === 200 || alta.status === 201, "the account is created in the English Worker");

console.log("2. Entrada y guardado de la partida");
const ses = await entrar(BASE_EN, usuario, clave);
console.log("   -> " + ses.status + " " + ses.body.slice(0, 160));
comprobar(ses.status === 200, "the account can be entered in the English Worker");

let token = null;
try { token = JSON.parse(ses.body).token; } catch (e) { /* ignore */ }
comprobar(!!token, "the session returns a token");

if (token) {
  const cuerpo = await cifrar(BASE_EN, usuario, clave, marca);
  const g = await guardar(BASE_EN, token, cuerpo);
  console.log("   -> guardar " + g.status + " " + g.body.slice(0, 120));
  comprobar(g.status === 200, "the game is saved in the English Worker");

  const c = await cargar(BASE_EN, token);
  console.log("   -> cargar " + c.status + " " + c.body.slice(0, 200));
  comprobar(c.status === 200 && c.body.includes(cuerpo.datos),
    "the game comes back with the encrypted payload");
}

console.log("3. El español NO tiene esa cuenta (KV separado)");
const esUsuario = await fetch(BASE_ES + "/api/usuario/" + usuario);
console.log("   -> " + esUsuario.status + " " + (await esUsuario.text()).slice(0, 160));
comprobar(esUsuario.status === 404, "the account does not exist in the Spanish Worker");

console.log("4. El español sigue vivo");
const salud = await fetch(BASE_ES + "/api/salud");
comprobar(salud.status === 200, "the Spanish Worker still answers");

console.log(fallos === 0 ? "\nTODO CORRECTO" : "\n" + fallos + " FALLOS");
process.exit(fallos === 0 ? 0 : 1);
