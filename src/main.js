// Main engine: loop, camera, player, events, steps and saving.
import * as THREE from "../vendor/three.module.js";
import { crearEntrada } from "./engine/entrada.js";
import { crearAudio } from "./engine/audio.js";
import { cargarGuardado, guardar, borrarGuardado, cargarGuardadoLocal, borrarGuardadoLocal } from "./engine/guardado.js";
import {
  BASE_NUBE,
  crearCliente,
  cifrarTexto,
  descifrarTexto,
  leerSesion,
  guardarSesion,
  borrarSesion,
  leerClaveLocal,
  guardarClaveLocal,
  borrarClaveLocal
} from "./engine/cuenta.js";
import { crearInterfaz } from "./engine/ui.js";
import { crearPersonaje, FICHAS } from "./engine/personajes.js";
import { crearCuerdas } from "./engine/atado.js";
import { crearPostura, crearAgarre, POSTURAS, buscarNodo } from "./engine/posturas.js";
import { precargarModelos } from "./engine/models3d.js";
import { AMBIENTES, mezclarAmbiente, crearCielo, crearLuces, crearNiebla, crearMarcador, crearOrbe, crearLiahona, crearArbolVida } from "./engine/mundo.js";
import { construirEscena, liberarEscena } from "./scenes.js";
import { CAPITULOS, TEXTO_FINAL } from "./data/script.js";
import { ESCENAS } from "./data/map.js";
import { VERSICULOS } from "./data/verses.js";
import * as J from "./game.js";
import { resolverColision } from "./engine/colisiones.js";
import { crearVisitas } from "./engine/visitas.js";
import { crearUbicacion } from "./engine/ubicacion.js";
import { esAdministrador } from "./engine/estadisticas.js";
import { crearRetoUI } from "./engine/retoUI.js";
import { opcionesParaCrisis, SITUACIONES, referenciaDeVersiculo, textoDeVersiculo } from "./engine/versiculos.js";
import { rezar, rendirse, consultarDiario } from "./engine/rezar.js";
import { datosDeLabor, recompensaDe } from "./engine/labores.js";
import { objetoDe, crearObjetoMundo, animarObjeto } from "./engine/objetos.js";
import { seAdelanta, teAvisan, rezaSinCrisis, resumenDeLaFamilia, estadoDeLaFamilia } from "./engine/familia.js";
import { aplicarCoste, textoDelCoste } from "./engine/costes.js";

const visitas = crearVisitas();
// Location is only requested when the player chooses it: the module does
// nothing until compartir() is called.
const ubicacion = crearUbicacion({ sesion: () => visitas.sesion });

// The account the game is being played with. Without an account the game runs
// in guest mode: the game is not saved anywhere.
const nube = crearCliente({ base: BASE_NUBE });
let cuenta = null;        // {name, token, expires}
let claveCifrado = null;  // the key the game is encrypted with
let nubeTimer = null;
const lienzo = document.getElementById("lienzo");

let render;
try {
  render = new THREE.WebGLRenderer({ canvas: lienzo, antialias: true, powerPreference: "high-performance" });
} catch (e) {
  ui.error("Your browser could not start WebGL. Try another browser or enable hardware acceleration.");
  throw e;
}
render.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
render.shadowMap.enabled = true;
render.shadowMap.type = THREE.PCFShadowMap;
render.toneMapping = THREE.ACESFilmicToneMapping;
// With the cinematic filter the terrain grew very dark: the low evening sun
// left the ground almost black. With more exposure the landscape reads.
render.toneMappingExposure = 1.35;

const escena = new THREE.Scene();
const camara = new THREE.PerspectiveCamera(55, 1, 0.3, 1800);
const entrada = crearEntrada({ lienzo });
const audio = crearAudio();
// The interface needs the audio for the game's notices.
const ui = crearInterfaz({ audio });
const retoUI = crearRetoUI({ entrada, ui, audio });

// Where the angel appears in each scene. He is placed next to the rock, the
// hollow or the tree, which is where Nephi sees him in the vision.
const ANGEL = {
  ciudad1: { x: 5.2, z: 16.4, yaw: 2.2 },
  ciudad3: { x: -30, z: 41.2, yaw: 0 },
  arbol: { x: 0, z: -3.5, yaw: 0 },
  vision: { x: 0, z: -5, yaw: 0 },
  visionNefi: { x: 4.5, z: -17, yaw: 0 },
  costa: { x: 3, z: 9, yaw: 0 }
};

const G = {
  modo: "titulo",
  estado: null,
  cap: null,
  mundo: null,
  claveEscena: null,
  jugador: crearPersonaje("nefi"),
  npcs: {},
  especiales: {},
  seguidores: [],
  // Those who walk holding the iron rod.
  caminantes: [],
  // The hidden object of the chapter, while it is not found.
  objetoMundo: null,
  obstaculos: [],
  historial: [],
  ambienteActual: null,
  ambienteDesde: null,
  ambienteObjetivo: null,
  ambienteT: 1,
  camara: { yaw: Math.PI, pitch: 0.44, dist: 9.5 },
  camaraMira: new THREE.Vector3(),
  persecucion: null,
  orbe: null,
  orbeRuta: null,
  liahona: null,
  liahonaRuta: [],
  marcador: null,
  tiempo: 0,
  enfoque: null,
  objetivoCercano: null,
  // The camera with intention: when someone speaks, the camera places itself
  // behind Nephi to see his face, and then the player commands.
  enfoqueGiro: null,
  enfoqueAjuste: 0,
  // The camera height the player had chosen, to return to it.
  enfoquePitch: null,
  // Camera shake (a blow, a storm): it fades by itself.
  sacudida: 0,
  // The characters that have already greeted in this dialogue.
  saludados: new Set(),
  fondoNegro: false,
  maxCapitulo: 1,
  // Nephi's bonds (1 Nephi 7:16-18).
  atado: false,
  // While the account panel is open the game stays still.
  cuentasAbierto: false,
  posturaAtado: null,
  cuerdas: crearCuerdas()
};
escena.add(G.cuerdas.grupo);
// Nephi's 3D model arrives later: when its materials change, the clothes he
// wears must be painted again.
G.jugador.userData.alCargarModelo = aplicarAspecto;

let cielo = null;
let luces = null;
let niebla = null;

function aplicarAmbiente(amb) {
  if (!cielo) {
    cielo = crearCielo(amb);
    escena.add(cielo);
    luces = crearLuces(escena, amb);
    niebla = crearNiebla(escena, amb);
  }
  cielo.userData.aplicar(amb);
  luces.aplicar(amb);
  niebla(amb);
  G.ambienteActual = amb;
}

function altura(x, z) {
  return G.mundo ? G.mundo.altura(x, z) : 0;
}

// ---------- World ----------
function prepararMundo(clave, ambiente) {
  if (G.mundo) {
    escena.remove(G.mundo.grupo);
    liberarEscena(G.mundo);
  }
  // Nephi's bonds do not survive a scene change.
  G.atado = false;
  G.posturaAtado = null;
  G.cuerdas.ocultar();
  G.mundo = construirEscena(clave, {
    noche: ambiente === "noche",
    // The brass plates are in Lehi's tent since Nephi brings them.
    planchas: !!(G.estado && G.estado.inventario.includes("planchas"))
  });
  G.claveEscena = clave;
  escena.add(G.mundo.grupo);
  G.obstaculos = G.mundo.obstaculos;
  G.npcs = {};
  const tabla = ESCENAS[clave].npcs || {};
  for (const [id, p] of Object.entries(tabla)) {
    const g = crearPersonaje(p.ficha || id);
    g.position.set(p.x, altura(p.x, p.z), p.z);
    g.rotation.y = p.yaw || 0;
    g.userData.gesto = p.gesto || "quieto";
    // In the tent, the family is sitting on the ground.
    g.userData.sentado = !!p.sentado;
    // Characters that only appear at a moment of the script (the virgin, the
    // Lamb, John) start hidden and the script shows them when it is time.
    g.visible = !p.oculto;
    g.userData.ruta = null;
    g.userData.velocidad = 0;
    G.mundo.grupo.add(g);
    G.npcs[id] = g;
  }

  G.especiales = { ...G.mundo.especiales };
  const angel = crearPersonaje("angel");
  angel.visible = false;
  // The angel starts hidden: his light too, so it doesn't bathe the city.
  angel.traverse((o) => {
    if (o.isLight) {
      o.userData.intensidadOriginal = o.intensity;
      o.intensity = 0;
    }
  });
  const pa = ANGEL[clave] || { x: 0, z: 0, yaw: 0 };
  angel.position.set(pa.x, altura(pa.x, pa.z) + 0.5, pa.z);
  angel.rotation.y = pa.yaw;
  G.mundo.grupo.add(angel);
  G.especiales.angel = angel;

  G.marcador = crearMarcador();
  G.marcador.visible = false;
  G.mundo.grupo.add(G.marcador);

  G.orbe = crearOrbe({ x: 0, z: 0 });
  G.orbe.visible = false;
  G.mundo.grupo.add(G.orbe);
  G.orbeRuta = null;

  // The Liahona only exists where the game places it.
  G.liahona = null;

  G.mundo.grupo.add(G.jugador);
  prepararCaminantes();
  G.historial = [];
  G.seguidores = [];
  G.persecucion = null;
  G.enfoque = null;
  // Without pursuit there is no danger: the melody returns to its normal intensity.
  audio.intensidad(0);
  aplicarAmbiente(AMBIENTES[ambiente] || AMBIENTES.dia);
  G.ambienteDesde = G.ambienteActual;
  G.ambienteObjetivo = G.ambienteActual;
  G.ambienteT = 1;
}

function colocarEnInicio(clave, cap, desde) {
  const datos = ESCENAS[clave];
  // If coming from another scene that has an exit to this one, appear there:
  // next to the door of Lehi's tent when leaving it.
  const salida = datos && datos.salidas && desde ? datos.salidas[desde] : null;
  // A chapter can have its own entry point in the scene (chapter 18 starts on
  // the shore, with the boat in front). It only counts at the start of the
  // chapter: otherwise, when changing scene in the middle of the chapter (when
  // setting sail, for example) the player would appear on the shore, in the water.
  const propio = !desde && cap && cap.inicioEscena;
  const ini = salida || propio || (datos && datos.inicio) || cap.inicio;
  colocarJugador(ini.x, ini.z, ini.yaw || 0);
}

function colocarJugador(x, z, yaw) {
  G.jugador.position.set(x, altura(x, z), z);
  G.jugador.rotation.y = yaw;
  G.camara.yaw = yaw + Math.PI;
  G.camara.pitch = 0.34;
  G.historial = [{ x, z }];
  G.camaraMira.set(x, altura(x, z) + 1.3, z);
}

function mostrarEntidad(id, visible) {
  // The scene's specials (the angel, the pillar of fire, the open heavens, the
  // vision building, the tempest) and the characters.
  const e = G.especiales[id];
  if (e) {
    e.visible = visible;
    // Specials with volume (the boat) only obstruct while they are visible.
    if (e.userData && e.userData.obstaculos) {
      for (const o of e.userData.obstaculos) {
        const i = G.obstaculos.indexOf(o);
        if (visible && i < 0) G.obstaculos.push(o);
        else if (!visible && i >= 0) G.obstaculos.splice(i, 1);
      }
    }
    // The angel's light shines even when the group is hidden, so it must be
    // turned off by hand: otherwise it bathes the square at night.
    if (id === "angel") {
      e.traverse((o) => {
        if (o.isLight) o.intensity = visible ? o.userData.intensidadOriginal : 0;
      });
    }
    return;
  }
  const n = G.npcs[id];
  if (n) n.visible = visible;
}

function posicionDe(id) {
  if (id === "nefi") return G.jugador.position;
  // Any special of the scene (the angel, the pillar, the cross, the building)
  // or a character.
  const e = G.especiales[id];
  if (e) return e.position;
  const n = G.npcs[id];
  return n ? n.position : null;
}

// A character's name goes above his head, but in close-ups it covered his
// face: when the camera is close, or when the character is the one speaking,
// the name moves down to his feet.
function colocarEtiqueta(npc) {
  const etiqueta = npc.userData.etiqueta;
  if (!etiqueta) return;
  const d = npc.position.distanceTo(camara.position);
  // Very close to the camera the sign covers the whole screen: it is hidden.
  if (d < 6) {
    etiqueta.visible = false;
    return;
  }
  etiqueta.visible = npc.position.distanceTo(G.jugador.position) < 26;
  const cerca = G.enfoque === npc.userData.id || d < 11;
  etiqueta.position.y = cerca ? npc.userData.etiquetaPies : npc.userData.etiquetaCabeza;
}

function ponerGesto(id, gesto) {
  if (id === "nefi") {
    G.jugador.userData.gesto = gesto;
    return;
  }
  const n = G.npcs[id];
  if (n) n.userData.gesto = gesto;
}

function estaCaminando(id) {
  const n = G.npcs[id];
  return !!(n && n.userData.ruta && n.userData.ruta.length);
}

// The camera angle that leaves the speaker in front of Nephi, like an
// over-the-shoulder framing.
function yawParaEncuadre(id) {
  const p = posicionDe(id);
  const j = G.jugador.position;
  if (!p) return null;
  return Math.atan2(-(p.x - j.x), -(p.z - j.z));
}

// The speaker turns toward Nephi and greets him: a character who keeps
// looking away while speaking looks like a piece of furniture.
function mirarA(id, objetivo) {
  if (id === "nefi") {
    G.jugador.userData.mirando = objetivo;
    return;
  }
  const n = G.npcs[id];
  if (n) n.userData.mirando = objetivo;
}

function saludarA(id) {
  if (!G.npcs[id] || G.saludados.has(id)) return;
  G.saludados.add(id);
  ponerGesto(id, "alabar");
  setTimeout(() => {
    const n = G.npcs[id];
    if (n && n.userData.gesto === "alabar") ponerGesto(id, "quieto");
  }, 1300);
}

// The camera trembles: a blow, a thunder, a tree that falls.
function sacudir(amplitud) {
  G.sacudida = Math.max(G.sacudida, amplitud || 0.12);
}

function moverNpc(id, destino, rapido = false) {
  const n = G.npcs[id];
  if (!n) return;
  const ruta = (destino.via || []).map(([x, z]) => ({ x, z }));
  ruta.push({ x: destino.x, z: destino.z });
  n.userData.ruta = ruta;
  n.userData.yawFinal = destino.yaw;
  // Those who throw themselves on Nephi go running, not walking.
  n.userData.velocidadRuta = rapido ? 6.6 : 3.4;
}

// ---------- Nephi's bonds (1 Nephi 7:16-18) ----------
const esperar = (ms) => new Promise((resolver) => setTimeout(resolver, ms));

// Waits for the given characters to finish their route.
async function esperarLlegada(ids, ms = 12000) {
  const t0 = performance.now();
  while (performance.now() - t0 < ms) {
    if (ids.every((id) => !estaCaminando(id))) return true;
    await esperar(60);
  }
  return false;
}

// Places the given characters at the player's sides, looking at him.
function rodearJugador(ids, distancia = 0.95, rapido = false) {
  const p = G.jugador.position;
  const base = G.jugador.rotation.y;
  const lista = ids.filter((id) => G.npcs[id] && G.npcs[id].visible);
  lista.forEach((id, i) => {
    const lado = i % 2 === 0 ? 1 : -1;
    const ang = base + lado * (Math.PI / 2 - 0.3) + Math.floor(i / 2) * lado * 0.6;
    const x = p.x + Math.sin(ang) * distancia;
    const z = p.z + Math.cos(ang) * distancia;
    moverNpc(id, { x, z, yaw: Math.atan2(p.x - x, p.z - z) }, rapido);
  });
  return lista;
}

// A character's materials, to be able to make them transparent.
function materialesDe(n) {
  const lista = new Set();
  n.traverse((o) => {
    if (!o.isMesh || !o.material) return;
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    for (const m of mats) lista.add(m);
  });
  return lista;
}

// The character fades: appears or disappears before the player's eyes.
async function desvanecer(id, duracion = 1200, aparecer = false) {
  const n = G.npcs[id];
  if (!n) return;
  const mats = materialesDe(n);
  for (const m of mats) {
    m.transparent = true;
    m.opacity = aparecer ? 0 : 1;
    m.depthWrite = !aparecer;
  }
  const t0 = performance.now();
  while (performance.now() - t0 < duracion) {
    const t = Math.min(1, (performance.now() - t0) / duracion);
    for (const m of mats) m.opacity = aparecer ? t : 1 - t;
    await esperar(30);
  }
  for (const m of mats) {
    m.opacity = 1;
    m.transparent = false;
    m.depthWrite = true;
  }
  if (!aparecer) n.visible = false;
}

// The skeleton points where the ropes go, in world space.
function puntosDe(personaje) {
  const u = personaje.userData;
  const p = new THREE.Vector3();
  const e = new THREE.Vector3();
  const deNodo = (nodo) => {
    if (!nodo) return null;
    nodo.getWorldPosition(p);
    e.set(0, 1, 0).transformDirection(nodo.matrixWorld);
    return { p: p.clone(), e: e.clone() };
  };
  if (u.modelo3d && u.raiz) {
    return {
      munecaIzq: deNodo(buscarNodo(u.raiz, "mano_izq")),
      munecaDer: deNodo(buscarNodo(u.raiz, "mano_der")),
      tobilloIzq: deNodo(buscarNodo(u.raiz, "pie_izq")),
      tobilloDer: deNodo(buscarNodo(u.raiz, "pie_der"))
    };
  }
  const local = (objeto, x, y, z) => ({ p: objeto.localToWorld(new THREE.Vector3(x, y, z)), e: new THREE.Vector3(0, 1, 0) });
  return {
    munecaIzq: local(u.brazoIzq, 0, -0.58, 0),
    munecaDer: local(u.brazoDer, 0, -0.58, 0),
    tobilloIzq: local(u.cuerpo, -0.09, 0.09, 0),
    tobilloDer: local(u.cuerpo, 0.09, 0.09, 0)
  };
}

// Ties Nephi without animation (when resuming the game in the middle of the episode).
function atarSinAnimacion() {
  if (G.atado) return;
  G.atado = true;
  G.posturaAtado = crearPostura(G.jugador, POSTURAS.atado, { duracion: 0.02, oscilar: 0.05 });
  G.cuerdas.mostrar(true);
}

// Laman and Lemuel throw themselves on Nephi, hold his wrists and tie him.
async function animarAtado(por) {
  G.enfoque = "nefi";
  sacudir(0.16);
  const ids = rodearJugador(por, 0.95, true);
  if (!ids.length) {
    atarSinAnimacion();
    return;
  }
  await esperarLlegada(ids);
  const posturas = ids.map((id) => crearPostura(G.npcs[id], POSTURAS.atar, { duracion: 0.4, oscilar: 0.22 }));
  await esperar(420);
  audio.cadenas();
  G.atado = true;
  // With the ropes on, Nephi struggles a little so the bond is noticeable.
  G.posturaAtado = crearPostura(G.jugador, POSTURAS.atado, { duracion: 0.5, oscilar: 0.05 });
  G.cuerdas.mostrar();
  await esperar(1200);
  for (const postura of posturas) postura.soltar();
  rodearJugador(ids, 1.7);
  await esperar(450);
  ui.aviso("They have tied you with ropes.", 2600);
}

// The bonds of the hands and feet fall to the ground.
async function soltarAtado() {
  if (!G.atado) return;
  G.atado = false;
  if (G.posturaAtado) G.posturaAtado.soltar();
  G.posturaAtado = null;
  G.cuerdas.soltar();
  await esperar(1000);
}

// Those who throw themselves on Nephi, or get between him and his brothers.
async function animarAcercar(ids) {
  const lista = rodearJugador(ids, 1.05, true);
  if (!lista.length) return;
  await esperarLlegada(lista);
  await esperar(250);
}

function actualizarCuerdas(dt) {
  const c = G.cuerdas;
  if (!c || c.estado.modo === "oculto") return;
  const p = G.jugador.position;
  c.actualizar(dt, { origen: p, puntos: puntosDe(G.jugador) });
}

// ---------- Those who walk holding the iron rod ----------
// In Lehi's vision (chapter 8), some of those in the valley
// walk holding the rod from the mist of darkness to the tree of
// life, take a fruit and eat it.
const VELOCIDAD_BARRA = 1.9;
const DISTANCIA_BARRA = 0.42;
const vBarra = new THREE.Vector3();
const vFruto = new THREE.Vector3();

// A point on the rod's path: 0 is the west end and 1 the tree.
function puntoDeRuta(ruta, s) {
  const n = ruta.length;
  const f = Math.max(0, Math.min(1, s)) * (n - 1);
  const i = Math.min(n - 2, Math.floor(f));
  const k = f - i;
  const a = ruta[i];
  const b = ruta[i + 1];
  const dx = b[0] - a[0];
  const dz = b[1] - a[1];
  const d = Math.hypot(dx, dz) || 1;
  return { x: a[0] + dx * k, z: a[1] + dz * k, dx: dx / d, dz: dz / d };
}

// The place where the one walking holding the rod walks: at one side, with the
// rod always to his right. direccion = 1 toward the tree, -1 back.
function sitioEnBarra(ruta, s, direccion) {
  const p = puntoDeRuta(ruta, s);
  return {
    x: p.x + p.dz * direccion * DISTANCIA_BARRA,
    z: p.z - p.dx * direccion * DISTANCIA_BARRA,
    yaw: Math.atan2(p.dx * direccion, p.dz * direccion),
    punto: p
  };
}

function situarEnBarra(npc, c) {
  const sitio = sitioEnBarra(c.barra.userData.ruta, c.s, c.direccion);
  npc.position.x = sitio.x;
  npc.position.z = sitio.z;
  npc.rotation.y = sitio.yaw;
  c.punto = sitio.punto;
}

// The point of the rod that the walker has beside him.
function puntoDeAgarre(npc) {
  const c = npc.userData.caminante;
  if (!c || !c.punto) return null;
  return vBarra.set(c.punto.x, altura(c.punto.x, c.punto.z) + c.barra.userData.alto, c.punto.z);
}

// The fruit that hangs most within the walker's reach.
function frutoCercano(npc) {
  const arbol = G.especiales.arbol;
  const frutos = arbol && arbol.userData.frutos;
  if (!frutos) return null;
  let mejor = null;
  let mejorD = Infinity;
  for (const f of frutos.children) {
    // Only those that hang at hand height.
    if (!f.visible || f.position.y > 1.6) continue;
    f.getWorldPosition(vFruto);
    const d = Math.hypot(vFruto.x - npc.position.x, vFruto.z - npc.position.z);
    if (d < mejorD) {
      mejorD = d;
      mejor = f;
    }
  }
  return mejor;
}

function puntoDeFruto(npc) {
  const c = npc.userData.caminante;
  if (!c || !c.fruto) return null;
  c.fruto.getWorldPosition(vFruto);
  return vFruto;
}

function puntoDeBoca(npc) {
  const cabeza = npc.userData.raiz ? buscarNodo(npc.userData.raiz, "cabeza") : null;
  if (!cabeza) return null;
  cabeza.updateWorldMatrix(true, false);
  return vFruto.set(0, 0.05, 0.2).applyMatrix4(cabeza.matrixWorld);
}

// The free hand: first rises toward the fruit, then carries it to the mouth.
const objetivoMano = (npc) => (npc.userData.caminante.fase === "alcanzar" ? puntoDeFruto(npc) : puntoDeBoca(npc));

function soltarAgarre(c) {
  if (c.control) c.control.soltar();
  c.control = null;
}

// Takes the rod with the right hand. Cannot until the previous arm has
// finished releasing.
function tomarBarra(npc, c) {
  if (npc.userData.superposicion) return false;
  c.control = crearAgarre(npc, "der", () => puntoDeAgarre(npc));
  return true;
}

// The fruit passes from the tree to the walker's hand.
function darFruto(npc, c) {
  const arbol = G.especiales.arbol;
  const mat = arbol && arbol.userData.materialFruto;
  const mano = npc.userData.raiz ? buscarNodo(npc.userData.raiz, "mano_izq") : null;
  c.fruto.visible = false;
  if (!mano || !mat) return;
  const fruta = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 8), mat);
  fruta.position.set(0, -0.06, 0.07);
  mano.add(fruta);
  c.mano = fruta;
}

function quitarFruto(c) {
  if (!c.mano) return;
  c.mano.removeFromParent();
  c.mano.geometry.dispose();
  c.mano = null;
}

// Walks in a straight line to a point; returns true on arrival.
function moverHacia(npc, x, z, vel, dt) {
  const dx = x - npc.position.x;
  const dz = z - npc.position.z;
  const d = Math.hypot(dx, dz);
  if (d < 0.1) return true;
  const paso = Math.min(d, vel * dt);
  npc.position.x += (dx / d) * paso;
  npc.position.z += (dz / d) * paso;
  npc.rotation.y = Math.atan2(dx, dz);
  npc.userData.moviendose = true;
  npc.userData.velocidad = vel;
  return false;
}

function prepararCaminantes() {
  G.caminantes = [];
  const barra = G.especiales.barra;
  const tabla = ESCENAS[G.claveEscena].caminantes;
  if (!barra || !barra.userData.ruta || !tabla) return;
  for (const [id, avance] of Object.entries(tabla)) {
    const npc = G.npcs[id];
    if (!npc) continue;
    const c = { fase: "ida", t: 0, s: avance, direccion: 1, barra, punto: null, fruto: null, mano: null, control: null };
    npc.userData.caminante = c;
    G.caminantes.push(npc);
    situarEnBarra(npc, c);
    tomarBarra(npc, c);
  }
}

// On reaching the tree, lets go of the rod and goes toward the fruit.
function irPorFruto(npc, c) {
  const fruto = frutoCercano(npc);
  if (!fruto) {
    // No fruit left at hand: returns the way he came.
    c.fase = "regreso";
    return;
  }
  soltarAgarre(c);
  c.fruto = fruto;
  c.fase = "fruto";
}

function actualizarCaminantes(dt) {
  for (const npc of G.caminantes) {
    if (!npc.visible) continue;
    const u = npc.userData;
    const c = u.caminante;
    const ruta = c.barra.userData.ruta;
    const largo = c.barra.userData.largo;
    u.moviendose = false;
    if (c.fase === "ida" || c.fase === "vuelta") {
      c.s += ((c.fase === "ida" ? 1 : -1) * VELOCIDAD_BARRA * dt) / largo;
      const fin = c.fase === "ida" ? c.s >= 1 : c.s <= 0;
      c.s = Math.max(0, Math.min(1, c.s));
      situarEnBarra(npc, c);
      if (!fin) {
        u.moviendose = true;
        u.velocidad = VELOCIDAD_BARRA;
      } else if (c.fase === "ida") {
        irPorFruto(npc, c);
      } else {
        // At the end of the route he lets go of the rod and rests.
        soltarAgarre(c);
        c.fase = "espera";
        c.t = 2.5;
      }
      continue;
    }
    if (c.fase === "fruto") {
      const arbol = G.especiales.arbol;
      if (!c.fruto || !arbol) {
        c.fase = "regreso";
        continue;
      }
      // The fruit turns with the crown: it always goes toward where it is now.
      c.fruto.getWorldPosition(vFruto);
      const dx = vFruto.x - arbol.position.x;
      const dz = vFruto.z - arbol.position.z;
      const d = Math.hypot(dx, dz) || 1;
      if (moverHacia(npc, vFruto.x + (dx / d) * 0.3, vFruto.z + (dz / d) * 0.3, VELOCIDAD_BARRA * 1.2, dt)) {
        npc.rotation.y = Math.atan2(arbol.position.x - npc.position.x, arbol.position.z - npc.position.z);
        c.fase = "alcanzar";
        c.t = 0;
      }
      continue;
    }
    if (c.fase === "alcanzar") {
      if (!c.control && !u.superposicion) c.control = crearAgarre(npc, "izq", objetivoMano);
      c.t += dt;
      if (c.t >= 0.8) {
        darFruto(npc, c);
        c.fase = "comer";
        c.t = 0;
      }
      continue;
    }
    if (c.fase === "comer") {
      c.t += dt;
      if (c.mano) c.mano.scale.setScalar(Math.max(0.02, 1 - c.t / 1.9));
      if (c.t >= 2.4) {
        quitarFruto(c);
        soltarAgarre(c);
        c.fase = "regreso";
      }
      continue;
    }
    if (c.fase === "regreso") {
      // Returns to the end of the rod, on the other side, and takes it again.
      const sitio = sitioEnBarra(ruta, 1, -1);
      if (moverHacia(npc, sitio.x, sitio.z, VELOCIDAD_BARRA, dt)) {
        npc.rotation.y = sitio.yaw;
        c.s = 1;
        c.direccion = -1;
        situarEnBarra(npc, c);
        if (tomarBarra(npc, c)) c.fase = "vuelta";
      }
      continue;
    }
    if (c.fase === "espera") {
      c.t -= dt;
      if (c.t <= 0) c.fase = "cruzar";
      continue;
    }
    if (c.fase === "cruzar") {
      // Goes around the end of the rod to take it again from the other side.
      const sitio = sitioEnBarra(ruta, 0, 1);
      if (moverHacia(npc, sitio.x, sitio.z, VELOCIDAD_BARRA, dt)) {
        npc.rotation.y = sitio.yaw;
        c.s = 0;
        c.direccion = 1;
        situarEnBarra(npc, c);
        if (c.fruto) c.fruto.visible = true;
        c.fruto = null;
        if (tomarBarra(npc, c)) c.fase = "ida";
      }
    }
  }
}

// ---------- State and steps ----------
function estadoInicialDe(capitulo) {
  const estado = J.crearEstado(capitulo);
  if (capitulo >= 5) estado.inventario = ["planchas"];
  // From chapter 17 they already have the Liahona and the wooden bow, and
  // from 18 the boat is finished.
  if (capitulo >= 17) estado.inventario.push("liahona", "arco");
  if (capitulo >= 18) estado.inventario.push("barco");
  return estado;
}

function actualizarHud() {
  if (!G.cap || !G.estado) return;
  const paso = J.pasoActual(G.estado);
  let progreso = "";
  if (paso && (paso.requeridos || 1) > 1) {
    progreso = `${Math.min(G.estado.progreso, paso.requeridos)} of ${paso.requeridos}`;
  }
  ui.actualizarHud({
    cita: G.cap.cita,
    titulo: G.cap.titulo,
    objetivo: paso ? paso.objetivo : "Chapter complete. Explore the place as much as you like.",
    progreso,
    stats: G.estado,
    inventario: G.estado.inventario
  });
  ui.mostrarDia(paso && paso.dia ? paso.dia : null);
}

function guardarProgreso() {
  if (!G.estado) return;
  // Without an account nothing is saved: guest mode leaves no trace.
  if (!cuenta) return;
  guardar(
    { version: 1, estado: G.estado, maxCapitulo: G.maxCapitulo, actualizado: Date.now() },
    cuenta.nombre
  );
  programarSubida();
}

async function aplicarPaso() {
  const paso = J.pasoActual(G.estado);
  const cap = G.cap;
  if (!paso) {
    G.marcador.visible = false;
    G.orbe.visible = false;
    G.persecucion = null;
    actualizarHud();
    return;
  }
  const clave = J.escenaDePaso(cap, G.estado.paso);
  if (G.claveEscena !== clave) {
    const anterior = G.claveEscena;
    prepararMundo(clave, paso.ambiente || cap.ambiente);
    colocarEnInicio(clave, cap, anterior);
  }
  const ambiente = AMBIENTES[paso.ambiente || cap.ambiente];
  // The soundscape follows the scene and the time of the step.
  audio.ambiente(paso.ambiente || cap.ambiente, J.escenaDePaso(cap, G.estado.paso));
  if (ambiente && ambiente !== G.ambienteObjetivo) {
    G.ambienteDesde = G.ambienteActual;
    G.ambienteObjetivo = ambiente;
    G.ambienteT = 0;
  }
  G.tiempoPaso = 0;
  G.pistaDicha = false;
  for (const id of paso.mostrar || []) mostrarEntidad(id, true);
  for (const id of paso.ocultar || []) mostrarEntidad(id, false);
  // The hidden object of the chapter: it appears in the world and the family
  // says where it is.
  if (G.objetoMundo && G.mundo) {
    G.mundo.grupo.remove(G.objetoMundo);
    G.objetoMundo = null;
  }
  if (paso.objeto && !J.objetoHallado(G.estado, paso.objeto.id)) {
    const datos = objetoDe(paso.objeto.id);
    if (datos && G.mundo) {
      const malla = crearObjetoMundo(datos);
      malla.userData.id = paso.objeto.id;
      malla.position.set(paso.objeto.x, altura(paso.objeto.x, paso.objeto.z), paso.objeto.z);
      G.mundo.grupo.add(malla);
      G.objetoMundo = malla;
      if (teAvisan(G.estado)) ui.aviso("You search for " + datos.nombre + ". " + datos.pista, 4600);
    }
  }
  // Those who appear fading in, like the man in the white robe.
  if (paso.aparecer) await Promise.all(paso.aparecer.map((id) => desvanecer(id, 1200, true)));
  // A step can start with Nephi already tied (for example, when resuming the game).
  if (paso.atado) atarSinAnimacion();
  for (const [id, destino] of Object.entries(paso.mover || {})) moverNpc(id, destino);

  const anteriores = G.seguidores;
  // If obedience is low, Laman and Lemuel get ahead of you: they don't follow you.
  G.seguidores = (paso.seguir || []).filter((id) => G.npcs[id] && !seAdelanta(id, G.estado));
  for (const id of anteriores) {
    if (G.seguidores.includes(id)) continue;
    const p = (ESCENAS[G.claveEscena].npcs || {})[id];
    if (p && G.npcs[id]) moverNpc(id, { x: p.x, z: p.z, yaw: p.yaw });
  }
  // When starting a step with followers, if they come from another scene we bring them closer to the player.
  if (G.seguidores.length) {
    const px = G.jugador.position.x;
    const pz = G.jugador.position.z;
    for (let i = 0; i < G.seguidores.length; i++) {
      const n = G.npcs[G.seguidores[i]];
      if (!n) continue;
      const d = Math.hypot(n.position.x - px, n.position.z - pz);
      if (d > 18) {
        const ang = G.jugador.rotation.y + Math.PI + (i - (G.seguidores.length - 1) / 2) * 0.45;
        const r = 1.8 + i * 0.45;
        const nx = px + Math.sin(ang) * r;
        const nz = pz + Math.cos(ang) * r;
        n.position.set(nx, altura(nx, nz), nz);
        n.rotation.y = G.jugador.rotation.y;
        n.userData.ruta = null;
      }
    }
  }

  G.persecucion = paso.persecucion
    ? { ...paso.persecucion, activo: false, t: 0, indice: {} }
    : null;
  if (paso.persecucion) {
    for (const id of paso.persecucion.siervos) {
      const s = G.npcs[id];
      if (s) {
        s.visible = true;
        s.userData.ruta = null;
        s.userData.gesto = "quieto";
      }
    }
  }
  if (paso.orbe) {
    G.orbeRuta = paso.orbe.map(([x, z]) => [x, z]);
    G.orbe.position.set(G.orbeRuta[0][0], altura(G.orbeRuta[0][0], G.orbeRuta[0][1]) + 1.6, G.orbeRuta[0][1]);
    G.orbe.visible = true;
  } else {
    G.orbe.visible = false;
    G.orbeRuta = null;
  }
  aplicarLiahona(paso.liahona || null);
  actualizarMarcador();
  actualizarHud();
  guardarProgreso();
}

function actualizarMarcador() {
  if (!G.estado) {
    if (G.marcador) G.marcador.visible = false;
    return;
  }
  const paso = J.pasoActual(G.estado);
  if (!paso || !paso.guia || !G.marcador) {
    if (G.marcador) G.marcador.visible = false;
    return;
  }
  let pos = null;
  // If the object has been missing for a long time, the marker is placed on top
  // of it: nobody gets stuck searching.
  if (paso.objeto && !J.objetoHallado(G.estado, paso.objeto.id) && G.tiempoPaso > 40) {
    pos = { x: paso.objeto.x, z: paso.objeto.z };
  } else if (paso.guia.zona) {
    const z = (ESCENAS[G.claveEscena].zonas || {})[paso.guia.zona];
    if (z) pos = { x: z.x, z: z.z };
  } else if (paso.guia.npc) {
    const n = G.npcs[paso.guia.npc];
    if (n) pos = { x: n.position.x, z: n.position.z };
  } else if (paso.guia.x !== undefined) {
    pos = paso.guia;
  }
  if (!pos) {
    G.marcador.visible = false;
    return;
  }
  G.marcador.visible = true;
  G.marcador.position.set(pos.x, altura(pos.x, pos.z), pos.z);
}

// ---------- Dialogues ----------
function prepararLinea(linea) {
  if (linea.narracion) return;
  const ficha = FICHAS[linea.q];
  linea.nombre = ficha ? ficha.nombre : "";
  linea.color = ficha ? "#" + new THREE.Color(ficha.tunica).getHexString() : "";
  linea.ref = linea.ref || J.referenciaDe(linea.v);
}

function cambiarAspecto(aspecto) {
  const m = G.jugador.userData.materiales;
  if (!m) return;
  // The tunic and the mantle can be in several pieces: they are all repainted.
  const repintar = (materiales, color) => {
    if (color === undefined) return;
    for (const mat of materiales || []) {
      if (mat && mat.color) mat.color.set(color);
    }
  };
  repintar(m.tunica, aspecto.tunica);
  repintar(m.manto, aspecto.manto);
}

// Nephi's clothing: his usual one, or Laban's clothing while chapter 4 lasts
// (they are saved with the game and recovered at the start of 5).
const ROPA_NORMAL = { tunica: FICHAS.nefi.tunica, manto: FICHAS.nefi.manto };

function aplicarAspecto() {
  cambiarAspecto(J.aspectoDe(G.estado) || ROPA_NORMAL);
}

// The verses the player has just read become available to pray: a verse
// quoted or noted in the journal.
function desbloquearVersiculosDeLinea(linea) {
  if (linea.v) {
    const [c, a, b] = linea.v;
    for (let n = a; n <= (b || a); n++) J.desbloquearVersiculo(G.estado, `${c}:${n}`);
  }
  if (linea.ef && linea.ef.diario && linea.ef.diario.ref) {
    J.desbloquearVersiculo(G.estado, linea.ef.diario.ref);
  }
}

// The objects found and the one missing, for the journal.
function objetosParaDiario() {
  const hallados = (G.estado.objetosHallados || []).map((id) => objetoDe(id)).filter(Boolean);
  const paso = J.pasoActual(G.estado);
  const pendiente =
    paso && paso.objeto && !J.objetoHallado(G.estado, paso.objeto.id) ? objetoDe(paso.objeto.id) : null;
  return { objetos: hallados, falta: pendiente };
}

// The verses you carry, for the journal.
function versiculosParaDiario() {
  return J.versiculosDe(G.estado).map((ref) => ({
    ref,
    referencia: referenciaDeVersiculo(ref),
    texto: textoDeVersiculo(ref)
  }));
}

// The crisis: you must pray a verse from those already read. If you get it
// right, faith rises and you keep an echo that the game will repeat later; if
// you fail, the crisis strikes you. Consulting the journal costs faith, and only once per crisis.
async function crisisDe(linea, dialogoId) {
  const situacion = linea.crisis.situacion;
  const datos = SITUACIONES[situacion];
  if (!datos) return;
  const id = `${dialogoId || "dialogo"}:${situacion}`;
  if (J.crisisResuelta(G.estado, id)) return;
  const desbloqueados = J.versiculosDe(G.estado);
  const opciones = opcionesParaCrisis(situacion, desbloqueados);
  // If the player has not yet read the verse that answers, there is no crisis:
  // he cannot be asked to guess what he does not know.
  if (!opciones.length) return;
  J.marcarCrisis(G.estado, id);
  // With very high faith you know the verse by heart: the crisis calms itself.
  if (rezaSinCrisis(G.estado)) {
    J.registrarEco(G.estado, datos.eco);
    J.aplicarFe(G.estado, 2);
    actualizarHud();
    guardarProgreso();
    await ui.crisisResultado({
      texto: "You know the verse by heart. The crisis calms by itself.",
      eco: datos.eco
    });
    return;
  }
  for (;;) {
    const op = await ui.crisis({
      encabezado: datos.titulo,
      texto: linea.crisis.texto || "",
      opciones,
      eco: (G.estado.ecos || []).includes(datos.eco) ? datos.eco : "",
      pista: estadoDeLaFamilia(G.estado).pistaEnCrisis,
      puedeConsultar: !J.crisisConsultada(G.estado, id),
      puedeRendirse: true
    });
    if (op.tipo === "diario") {
      const coste = consultarDiario();
      J.marcarConsulta(G.estado, id);
      J.aplicarFe(G.estado, coste.fe);
      actualizarHud();
      guardarProgreso();
      await ui.diario({
        entradas: G.estado.diario,
        inventario: G.estado.inventario,
        stats: G.estado,
        versiculos: versiculosParaDiario(),
        ecos: G.estado.ecos || []
      });
      continue;
    }
    if (op.tipo === "rendirse") {
      const r = rendirse();
      J.aplicarFe(G.estado, r.fe);
      actualizarHud();
      guardarProgreso();
      await ui.crisisResultado({ texto: "You do not pray. The crisis strikes you and you are left without strength." });
      break;
    }
    const r = rezar(desbloqueados, situacion, op.ref);
    J.aplicarFe(G.estado, r.fe);
    if (r.acierto) J.registrarEco(G.estado, r.eco);
    actualizarHud();
    guardarProgreso();
    await ui.crisisResultado(
      r.acierto
        ? {
            texto: "That verse was the right one. Faith sustains you and the crisis calms.",
            eco: r.eco,
            elegido: referenciaDeVersiculo(op.ref)
          }
        : {
            texto: "That verse is not the one needed. The crisis strikes you.",
            elegido: referenciaDeVersiculo(op.ref)
          }
    );
    break;
  }
}

async function reproducirDialogo(dialogo, id) {
  // Each dialogue starts from zero: the speaker greets again.
  G.saludados = new Set();
  try {
    await ui.reproducir(dialogo, {
      textoDe: (linea) => J.textoDeLinea(linea, VERSICULOS),
      alMostrar: async (linea) => {
        const cambios = J.aplicarEfectos(G.estado, linea.ef);
        if (cambios.length) {
          actualizarHud();
          const nuevo = cambios.find((c) => c.startsWith("objeto:"));
          if (nuevo) {
            audio.paso();
            ui.aviso("You keep with you: " + (J.OBJETOS ? J.OBJETOS[nuevo.slice(7)] : nuevo.slice(7)));
          }
        }
        if (linea.ef && linea.ef.aspecto) aplicarAspecto();
        if (linea.gesto) for (const [id, gesto] of Object.entries(linea.gesto)) ponerGesto(id, gesto);
        if (linea.mostrar) for (const id of linea.mostrar) mostrarEntidad(id, true);
        if (linea.ocultar) for (const id of linea.ocultar) mostrarEntidad(id, false);
        // A character who sets out (the man in the white robe).
        if (linea.mover) for (const [id, destino] of Object.entries(linea.mover)) moverNpc(id, destino);
        // A character who fades: appears or disappears.
        // A whole group fades at once: entering the boat are
        // nineteen characters, and one after another would take half an hour.
        if (linea.desvanecer) await Promise.all(linea.desvanecer.map((id) => desvanecer(id, 1200, false)));
        if (linea.aparecer) await Promise.all(linea.aparecer.map((id) => desvanecer(id, 1200, true)));
        // Nephi's bonds: they tie him, release him, or throw themselves on him.
        if (linea.atado === true) await animarAtado(linea.por || ["laman", "lemuel"]);
        if (linea.atado === false) await soltarAtado();
        if (linea.acercar) await animarAcercar(linea.acercar);
        if (linea.sonido && audio[linea.sonido]) audio[linea.sonido]();
        // The fade to black turns on here and turns off when showing the next
        // line. The line that turns it on waits for the player in black:
        // that is why the dialogue must be seen above the fade.
        if (linea.fundido) {
          G.fondoNegro = true;
          await ui.fundido(true, 700);
        } else if (G.fondoNegro) {
          G.fondoNegro = false;
          await ui.fundido(false, 700);
        }
        // The camera frames the speaker, in any scene: the player stays in the
        // foreground and the speaker, facing him. In the tent the speakers are
        // sitting and Nephi, standing, can cover them: the camera centers on
        // the speaker.
        const hablante = linea.q && posicionDe(linea.q) ? linea.q : null;
        const foco = linea.enfocar || hablante;
        if (foco && foco !== G.enfoque) {
          G.enfoque = foco;
          G.enfoqueGiro = yawParaEncuadre(foco);
          G.enfoqueAjuste = 1.2;
          // The camera saves the height it had to return to it later.
          if (G.enfoquePitch === null) G.enfoquePitch = G.camara.pitch;
        }
        if (hablante) {
          mirarA(hablante, "nefi");
          saludarA(hablante);
          // Nephi also turns toward the one speaking to him.
          mirarA("nefi", hablante);
        }
        if (linea.sacudida) sacudir(linea.sacudida);
        prepararLinea(linea);
      },
      alElegir: async (ef) => {
        J.aplicarEfectos(G.estado, ef);
        if (ef && ef.aspecto) aplicarAspecto();
        actualizarHud();
      },
      alLeer: async (linea) => {
        // What the player has just read becomes available to pray.
        desbloquearVersiculosDeLinea(linea);
        if (linea.crisis) await crisisDe(linea, id);
      },
      alTerminar: async () => {
        G.enfoque = null;
        G.enfoqueAjuste = 0;
      }
    });
  } catch (error) {
    // A dialogue effect can fail (a character that does not exist, a strange
    // material): the dialogue is interrupted, but the game goes on.
    console.error("The dialogue was interrupted:", error);
  } finally {
    // Whatever happens, the camera stays with the player.
    G.enfoque = null;
    G.enfoqueAjuste = 0;
    // Whatever happens, the screen does not stay dark: if the dialogue is
    // interrupted with a fade on, it turns off before leaving.
    if (G.fondoNegro) {
      G.fondoNegro = false;
      await ui.fundido(false, 500);
    }
  }
}

// The challenge still to be overcome in the current step, if any. Those that
// go "at the start" are presented as soon as the step begins; the others, when their events end.
function retoPendiente() {
  const paso = J.pasoActual(G.estado);
  if (!paso || !paso.reto || G.estado.retoSuperado) return null;
  return paso.reto.alInicio || J.eventosCompletos(G.estado) ? paso.reto : null;
}

// When a step's events end: if it has a challenge, it must be overcome before advancing.
async function resolverPaso() {
  if (J.pasoCompletado(G.estado)) {
    G.modo = "transicion";
    await completarPaso();
    if (G.modo === "transicion") G.modo = "jugando";
    return;
  }
  const reto = retoPendiente();
  if (reto) {
    G.modo = "reto";
    await presentarReto(reto);
    return;
  }
  // The chapter's task: the work that must be done before continuing.
  const labor = laborPendiente();
  if (labor) {
    G.modo = "labor";
    await presentarLabor(labor);
  }
}

// The cost of failing: paid once per chapter. Food is lost, or half of faith,
// or a brother leaves.
async function cobrarCoste() {
  const coste = aplicarCoste(G.estado, G.cap ? G.cap.id : 0);
  if (!coste) return;
  actualizarHud();
  guardarProgreso();
  ui.aviso(textoDelCoste(coste), 4600);
}

// The task of the current step, if there is one and it is still missing.
function laborPendiente() {
  const paso = J.pasoActual(G.estado);
  if (!paso || !paso.labor || G.estado.laborHecho) return null;
  return paso.labor;
}

// The work: it is played, gives its reward and the step continues. If it fails,
// it can be tried again (the cost of failing will be given by step 9 of the plan).
async function presentarLabor(labor) {
  const datos = datosDeLabor(labor.tipo);
  if (!datos) return;
  for (;;) {
    G.modo = "labor";
    const resultado = await retoUI.play(datos);
    if (resultado === "salir") {
      await mostrarTitulo();
      return;
    }
    if (resultado === "ganado") {
      const recompensa = recompensaDe(labor.tipo);
      J.aplicarEfectos(G.estado, recompensa.atributos);
      J.sumarRecursos(G.estado, recompensa.recursos);
      J.superarLabor(G.estado);
      actualizarHud();
      guardarProgreso();
      G.modo = "dialogo";
      if (labor.exito) await reproducirDialogo(J.obtenerDialogo(labor.exito), labor.exito);
      await resolverPaso();
      return;
    }
    G.modo = "dialogo";
    if (labor.fallo) await reproducirDialogo(J.obtenerDialogo(labor.fallo), labor.fallo);
    // Failing is also charged: the work is lost and something is lost with you.
    await cobrarCoste();
    const op = await ui.menu(
      [
        { id: "reintentar", texto: "Try again", principal: true },
        { id: "titulo", texto: "Back to title" }
      ],
      "The work did not go well"
    );
    if (op === "titulo") {
      await mostrarTitulo();
      return;
    }
  }
}

// A step with a challenge does not advance until the player overcomes it. If he
// loses, he can try again or return to the title; he never advances a level without it.
// A challenge is an important event: while it lasts, action music plays.
async function presentarReto(reto) {
  audio.accion(true);
  try {
    return await jugarReto(reto);
  } finally {
    audio.accion(false);
  }
}

async function jugarReto(reto) {
  for (;;) {
    G.modo = "dialogo";
    const idIntro = J.dialogoDeReto(reto, G.estado, "intro");
    const intro = J.obtenerDialogo(idIntro);
    if (intro) await reproducirDialogo(intro, idIntro);
    G.modo = "reto";
    const resultado = await retoUI.play(J.retoDeEstado(reto, G.estado));
    if (resultado === "salir") {
      await mostrarTitulo();
      return;
    }
    if (resultado === "ganado") {
      G.modo = "dialogo";
      const idExito = J.dialogoDeReto(reto, G.estado, "exito");
      const exito = J.obtenerDialogo(idExito);
      if (exito) await reproducirDialogo(exito, idExito);
      J.superarReto(G.estado);
      if (!J.eventosCompletos(G.estado)) {
        // The challenge went to the start of the step: its events are still missing.
        G.modo = "jugando";
        return;
      }
      G.modo = "transicion";
      await completarPaso();
      if (G.modo === "transicion") G.modo = "jugando";
      return;
    }
    G.modo = "dialogo";
    const idFallo = J.dialogoDeReto(reto, G.estado, "fallo");
    const fallo = J.obtenerDialogo(idFallo);
    if (fallo) await reproducirDialogo(fallo, idFallo);
    // Failing has a cost: there is no free retry.
    await cobrarCoste();
    const op = await ui.menu(
      [
        { id: "reintentar", texto: "Try again", principal: true },
        { id: "titulo", texto: "Back to title" }
      ],
      "You have not overcome the challenge"
    );
    if (op === "titulo") {
      await mostrarTitulo();
      return;
    }
  }
}

// When starting a step, or resuming a game left halfway through a
// challenge, the pending one is presented.
async function revisarRetoPendiente() {
  const reto = retoPendiente();
  if (reto) {
    G.modo = "reto";
    await presentarReto(reto);
    actualizarHud();
    guardarProgreso();
    return;
  }
  const labor = laborPendiente();
  if (!labor) return;
  G.modo = "labor";
  await presentarLabor(labor);
  actualizarHud();
  guardarProgreso();
}

async function dispararEvento(evento, tipo, id) {
  if (G.modo !== "jugando") return;
  // Each character or zone of the step counts only once: if the event was
  // already done, the dialogue is not repeated nor does it add to progress.
  let suma = 0;
  if (tipo === "oracion") {
    G.estado.oracionesHechas.push(id);
  } else {
    suma = J.registrarEvento(G.estado, tipo, id);
    if (suma === null) return;
  }
  G.modo = "dialogo";
  ui.mostrarPrompt(null);
  G.objetivoCercano = null;
  if (tipo === "objeto") {
    // The object found: it is noted and stops being in the world, before
    // telling what the dialogue says.
    J.marcarObjeto(G.estado, id);
    if (G.objetoMundo && G.mundo) {
      G.mundo.grupo.remove(G.objetoMundo);
      G.objetoMundo = null;
    }
    actualizarHud();
  }
  const idDialogo = J.dialogoDeEvento(evento, G.estado);
  const dialogo = J.obtenerDialogo(idDialogo);
  if (dialogo) await reproducirDialogo(dialogo, idDialogo);
  if (tipo !== "oracion") {
    G.estado.progreso += suma;
    await resolverPaso();
  }
  actualizarHud();
  guardarProgreso();
  if (G.modo === "dialogo") G.modo = "jugando";
}

async function completarPaso() {
  const termino = J.avanzarPaso(G.estado);
  if (termino) {
    await terminarCapitulo();
    return;
  }
  const clave = J.escenaDePaso(G.cap, G.estado.paso);
  if (clave !== G.claveEscena) {
    await ui.fundido(true, 600);
    await aplicarPaso();
    await ui.fundido(false, 600);
  } else {
    await aplicarPaso();
  }
  // The step that begins may have a challenge at the start.
  await revisarRetoPendiente();
}

async function terminarCapitulo() {
  const id = G.cap.id;
  const siguiente = CAPITULOS.find((c) => c.id === id + 1);
  G.maxCapitulo = Math.max(G.maxCapitulo, id + 1);
  if (!siguiente) {
    await mostrarFinal();
    return;
  }
  const estado = G.estado;
  estado.capitulo = siguiente.id;
  estado.paso = 0;
  estado.progreso = 0;
  estado.eventosHechos = [];
  estado.retoSuperado = false;
  estado.terminado = false;
  G.cap = siguiente;
  // When changing chapter, Nephi recovers his normal clothing.
  aplicarAspecto();
  audio.capitulo(siguiente.id);
  await ui.fundido(true, 700);
  const claveSiguiente = J.escenaDePaso(siguiente, 0);
  prepararMundo(claveSiguiente, (siguiente.pasos[0].ambiente || siguiente.ambiente));
  colocarEnInicio(claveSiguiente, siguiente);
  await aplicarPaso();
  G.modo = "intro";
  await ui.fundido(false, 700);
  await ui.introCapitulo({ cita: siguiente.cita, titulo: siguiente.titulo, texto: siguiente.intro });
  G.modo = "jugando";
  await revisarRetoPendiente();
}

// The echoes won in crises: phrases that the game repeats to you and that
// stay with you until the end.
function parrafosDeEcos() {
  const ecos = G.estado.ecos || [];
  if (!ecos.length) return [];
  const salida = ["The phrases the game has repeated to you along the way:"];
  for (const eco of ecos) salida.push("«" + eco + "»");
  return salida;
}

async function mostrarFinal() {
  G.modo = "final";
  await ui.fundido(true, 700);
  ui.mostrarHud(false);
  const op = await ui.final({
    parrafos: TEXTO_FINAL.concat(parrafosDeEcos()),
    stats: G.estado,
    acciones: [
      { id: "titulo", texto: "Back to title", principal: true },
      { id: "seguir", texto: "Keep exploring the place" }
    ]
  });
  if (op === "titulo") {
    await mostrarTitulo();
    return;
  }
  ui.mostrarHud(true);
  actualizarHud();
  await ui.fundido(false, 600);
  G.modo = "jugando";
}

// ---------- Chapters and menus ----------
async function iniciarCapitulo(id, estadoGuardado) {
  const cap = CAPITULOS.find((c) => c.id === id) || CAPITULOS[0];
  G.cap = cap;
  visitas.capitulo(cap.id);
  if (estadoGuardado && estadoGuardado.capitulo === id && !estadoGuardado.terminado) {
    G.estado = estadoGuardado;
  } else {
    G.estado = estadoInicialDe(id);
  }
  G.maxCapitulo = Math.max(G.maxCapitulo, id);
  aplicarAspecto();
  audio.capitulo(id);
  ui.ocultarDialogo();
  G.modo = "intro";
  await ui.fundido(true, 500);
  ui.mostrarHud(true);
  const paso = J.pasoActual(G.estado);
  const clave = J.escenaDePaso(cap, G.estado.paso);
  prepararMundo(clave, (paso && paso.ambiente) || cap.ambiente);
  colocarEnInicio(clave, cap);
  await aplicarPaso();
  await ui.fundido(false, 500);
  await ui.introCapitulo({ cita: cap.cita, titulo: cap.titulo, texto: cap.intro });
  G.modo = "jugando";
  if (id === 1) ui.mostrarAyuda();
  await revisarRetoPendiente();
}

// Shows the available levels (the chapters created so far).
async function elegirNivel() {
  const acciones = CAPITULOS.map((c) => ({
    id: "cap" + c.id,
    texto: c.id + ". " + c.titulo,
    deshabilitado: c.id > G.maxCapitulo
  }));
  acciones.push({ id: "volver", texto: "Back" });
  const id = await ui.menu(acciones, "Choose Level");
  if (id === "volver") return null;
  return Number(id.slice(3));
}

function accionesDelMenu() {
  const acciones = [
    { id: "continuar", texto: "Continue", principal: true },
    { id: "reiniciar", texto: "Restart chapter" },
    { id: "niveles", texto: "Choose Level" },
    { id: "ubicacion", texto: "Share location" },
    { id: "sonido", texto: audio.activo ? "Sound: yes" : "Sound: no" }
  ];
  if (cuenta) acciones.push({ id: "cuenta", texto: "My account (" + cuenta.nombre + ")" });
  if (esAdmin()) acciones.push({ id: "estadisticas", texto: "Statistics" });
  acciones.push({ id: "titulo", texto: "Back to title" });
  return acciones;
}

// Sharing the location is the player's business: the button is the consent.
// What is saved is a point on the map and neither the name nor the account.
async function compartirUbicacion() {
  const respuesta = await ubicacion.compartir(cuenta ? cuenta.token : "");
  ui.aviso(respuesta.mensaje, respuesta.ok ? 3400 : 4600);
}

async function abrirMenu() {
  if (G.modo !== "jugando") return;
  G.modo = "pausa";
  if (!cuenta) ui.aviso("Guest mode: this game will not be saved", 3200);
  const op = await ui.menu(accionesDelMenu());
  if (op === "continuar") {
    G.modo = "jugando";
  } else if (op === "reiniciar") {
    await iniciarCapitulo(G.cap.id, null);
  } else if (op === "niveles") {
    const n = await elegirNivel();
    if (n) await iniciarCapitulo(n, null);
    else {
      // "Back" returns to the pause menu, not to the game.
      G.modo = "jugando";
      await abrirMenu();
    }
  } else if (op === "cuenta") {
    await abrirCuenta();
    G.modo = "jugando";
  } else if (op === "estadisticas") {
    await abrirEstadisticas();
    G.modo = "jugando";
  } else if (op === "ubicacion") {
    await compartirUbicacion();
    G.modo = "jugando";
  } else if (op === "sonido") {
    audio.alternar();
    // Reopen the menu: the mode must be returned to "jugando" before,
    // because abrirMenu() only starts if the game is running.
    G.modo = "jugando";
    await abrirMenu();
  } else if (op === "titulo") {
    await mostrarTitulo();
  }
}

async function abrirDiario() {
  if (G.modo !== "jugando") return;
  G.modo = "diario";
  await ui.diario({
    entradas: G.estado.diario,
    inventario: G.estado.inventario,
    stats: G.estado,
    versiculos: versiculosParaDiario(),
    ecos: G.estado.ecos || [],
    ...objetosParaDiario()
  });
  G.modo = "jugando";
}

// ---------- Account and cloud game ----------

function hayCuenta() {
  return !!(cuenta && claveCifrado);
}

// When opening the game the session of this device is recovered: the player
// does not have to log in to his account every time.
function restaurarCuenta() {
  const sesion = leerSesion();
  if (!sesion) return null;
  const clave = leerClaveLocal(sesion.nombre);
  if (!clave) return null;
  cuenta = sesion;
  claveCifrado = clave;
  visitas.cuenta(cuenta.token);
  return cuenta;
}

function estadoNube() {
  if (!cuenta) return "Guest session: the game is not saved anywhere.";
  return "Session of " + cuenta.nombre + ". The game is saved on this device and in the cloud, encrypted.";
}

function paqueteNube() {
  if (!G.estado) return null;
  return { version: 1, estado: G.estado, maxCapitulo: G.maxCapitulo, actualizado: Date.now() };
}

// Uploads the game to the cloud. The text is encrypted with the user's key:
// the server only saves a text it cannot read.
async function subirNube(avisar = true) {
  if (!hayCuenta() || !G.estado) return false;
  try {
    const cifrado = await cifrarTexto(JSON.stringify(paqueteNube()), claveCifrado);
    await nube.guardar(cuenta.token, { ...cifrado, actualizado: Date.now() });
    if (avisar) ui.aviso("Game saved to the cloud");
    return true;
  } catch (e) {
    if (avisar) ui.aviso("Could not save to the cloud: " + (e.message || e), 3400);
    return false;
  }
}

// Downloads the game from the cloud and decrypts it with the user's key.
async function bajarNube(avisar = true) {
  if (!hayCuenta()) return null;
  try {
    const paquete = await nube.progreso(cuenta.token);
    if (!paquete || !paquete.datos) {
      if (avisar) ui.aviso("There is no saved game in the cloud");
      return null;
    }
    const datos = JSON.parse(await descifrarTexto(paquete, claveCifrado));
    if (avisar) ui.aviso("Game downloaded from the cloud");
    return datos;
  } catch (e) {
    if (avisar) ui.aviso("Could not read the cloud: " + (e.message || e), 3400);
    return null;
  }
}

// On entering, this device's copy is compared with the cloud's and the most
// recent is kept: if the cloud lags behind, the one from here is uploaded.
async function reconciliarNube() {
  if (!hayCuenta()) return;
  const local = cargarGuardado(cuenta.nombre);
  try {
    const paquete = await nube.progreso(cuenta.token);
    if (paquete && paquete.datos) {
      const remoto = JSON.parse(await descifrarTexto(paquete, claveCifrado));
      const marcaLocal = (local && local.actualizado) || 0;
      const marcaRemota = paquete.actualizado || 0;
      if (marcaRemota > marcaLocal) {
        guardar(remoto, cuenta.nombre);
        ui.aviso("Game recovered from the cloud");
      } else if (marcaLocal > marcaRemota) {
        await subirNube(false);
      }
    } else if (local && local.estado) {
      await subirNube(false);
    }
  } catch (e) {
    // Without network it continues with this device's copy.
  }
}

// The upload is grouped: it is done a while after the last change to not
// call the server on every step.
function programarSubida() {
  if (!hayCuenta()) return;
  if (nubeTimer) clearTimeout(nubeTimer);
  nubeTimer = setTimeout(() => {
    nubeTimer = null;
    subirNube(false);
  }, 4000);
}

async function terminarAcceso(info) {
  cuenta = { nombre: info.nombre, token: info.token, expira: info.expira };
  claveCifrado = info.claves.cifrado;
  guardarSesion(cuenta);
  guardarClaveLocal(cuenta.nombre, claveCifrado);
  visitas.cuenta(cuenta.token);
  // If there was a saved game before accounts, it is imported: progress
  // already made is not lost.
  const antigua = cargarGuardadoLocal();
  if (antigua && antigua.estado) {
    guardar(antigua, cuenta.nombre);
    borrarGuardadoLocal();
    ui.aviso("Your previous game has been imported");
  }
  await reconciliarNube();
}

function salirCuenta() {
  if (cuenta) {
    borrarSesion();
    borrarClaveLocal(cuenta.nombre);
    visitas.cuenta(null);
  }
  cuenta = null;
  claveCifrado = null;
  ui.aviso("You have signed out of your account");
}

// Account panel: enter, create or exit. If something fails it reopens with
// the reason, so the player can try again.
async function abrirCuenta() {
  const modo = G.modo;
  G.modo = "pausa";
  G.cuentasAbierto = true;
  try {
    if (cuenta) {
      const accion = await ui.cuenta({ modo: "sesion", nombre: cuenta.nombre, estado: estadoNube() });
      if (accion.accion === "subir") {
        await subirNube();
      } else if (accion.accion === "bajar") {
        const datos = await bajarNube();
        if (datos && datos.estado) {
          guardar(datos, cuenta.nombre);
          await iniciarCapitulo(datos.estado.capitulo, datos.estado);
        }
      } else if (accion.accion === "salir") {
        salirCuenta();
      }
      return;
    }
    let problema = "";
    for (;;) {
      const accion = await ui.cuenta({ modo: "acceso", problema });
      if (accion.accion === "volver") return;
      try {
        if (accion.accion === "crear") {
          await terminarAcceso(await nube.registrar(accion.usuario, accion.clave));
        } else if (accion.accion === "entrar") {
          await terminarAcceso(await nube.entrar(accion.usuario, accion.clave));
        }
        return;
      } catch (e) {
        problema = (e && e.message) || "Could not start the session.";
      }
    }
  } finally {
    G.cuentasAbierto = false;
    // If the panel did not open a chapter, the previous mode is returned.
    if (G.modo === "pausa") G.modo = modo;
  }
}

// Only calarcon sees the statistics section. The server also checks it:
// this only hides the button from others.
function esAdmin() {
  return !!cuenta && esAdministrador(cuenta.nombre);
}

// Statistics panel: the data is given by the server to calarcon's session.
async function abrirEstadisticas() {
  if (!esAdmin()) return;
  const modo = G.modo;
  G.modo = "pausa";
  try {
    for (;;) {
      ui.estadisticas({ cargando: true });
      let datos = null;
      let problema = "";
      let caducada = false;
      try {
        datos = await nube.estadisticas(cuenta.token);
      } catch (e) {
        if (e && e.estado === 401) {
          caducada = true;
          problema = "Your session is no longer valid. Sign in again from My account.";
          salirCuenta();
        } else {
          problema = (e && e.message) || "Could not load the statistics.";
        }
      }
      const accion = await ui.estadisticas({ datos, problema });
      if (accion !== "actualizar" || caducada) break;
    }
  } finally {
    if (G.modo === "pausa") G.modo = modo;
  }
}

async function mostrarTitulo() {
  G.modo = "titulo";
  G.cap = null;
  G.estado = null;
  aplicarAspecto();
  ui.mostrarHud(false);
  ui.ocultarDialogo();
  await ui.fundido(true, 500);
  prepararMundo("valle", "atardecer");
  colocarJugador(2, -13, 0.6);
  G.camara.dist = 15;
  G.camara.pitch = 0.34;
  // Without an account there is no game to continue: in guest mode nothing is saved.
  const g = cuenta ? cargarGuardado(cuenta.nombre) : null;
  G.maxCapitulo = g && g.maxCapitulo ? g.maxCapitulo : 1;
  const acciones = [];
  if (cuenta) {
    if (g && g.estado) acciones.push({ id: "continuar", texto: "Continue", principal: true });
    acciones.push({ id: "nuevo", texto: g && g.estado ? "Start over" : "Start", principal: !(g && g.estado) });
    acciones.push({ id: "niveles", texto: "Choose Level" });
    acciones.push({ id: "cuenta", texto: "My account (" + cuenta.nombre + ")" });
  } else {
    acciones.push({ id: "cuenta", texto: "Create account or sign in", principal: true });
    acciones.push({ id: "invitado", texto: "Play as guest" });
    acciones.push({ id: "niveles", texto: "Choose Level" });
  }
  acciones.push({ id: "ubicacion", texto: "Share location" });
  if (esAdmin()) acciones.push({ id: "estadisticas", texto: "Statistics" });
  document.getElementById("titulo-nota").textContent = cuenta
    ? "Session of " + cuenta.nombre + ". The game is saved on this device and in the cloud, encrypted."
    : "Without an account, the game is not saved: it is lost when closing the tab. Create an account to keep it and continue on another device.";
  await ui.fundido(false, 500);
  const id = await ui.titulo(acciones);
  G.camara.dist = 9.5;
  if (id === "continuar") {
    await iniciarCapitulo(g.estado.capitulo, g.estado);
  } else if (id === "nuevo") {
    if (cuenta) borrarGuardado(cuenta.nombre);
    await iniciarCapitulo(1, null);
  } else if (id === "cuenta") {
    await abrirCuenta();
    await mostrarTitulo();
  } else if (id === "estadisticas") {
    await abrirEstadisticas();
    await mostrarTitulo();
  } else if (id === "ubicacion") {
    // The notice is seen over the title itself: there is no need to redraw it.
    await compartirUbicacion();
  } else if (id === "invitado") {
    ui.aviso("Guest mode: your game will not be saved", 3200);
    await iniciarCapitulo(1, null);
  } else if (id === "niveles") {
    const n = await elegirNivel();
    if (n) await iniciarCapitulo(n, null);
    else await mostrarTitulo();
  } else {
    await mostrarTitulo();
  }
}

// ---------- Movement ----------
// The obstacles of a special (the ship in the shipyard and the finished one)
// only get in the way while that special is visible. Before the command of
// the Lord there is no ship and nothing blocking the beach.
function obstaculosActivos() {
  return G.obstaculos.filter(
    (o) => !o.especial || (G.especiales[o.especial] && G.especiales[o.especial].visible)
  );
}

function resolver(x, z, r) {
  return resolverColision(x, z, r, ESCENAS[G.claveEscena].limites, obstaculosActivos());
}

function actualizarJugador(dt) {
  if (G.cuentasAbierto) return;
  const e = entrada.actualizar();
  const p = G.jugador.position;
  const u = G.jugador.userData;
  const yaw = G.camara.yaw;
  const dx = -Math.sin(yaw) * e.moverY + Math.cos(yaw) * e.moverX;
  const dz = -Math.cos(yaw) * e.moverY - Math.sin(yaw) * e.moverX;
  const largo = Math.hypot(dx, dz);
  // Bound with ropes, Nephi cannot walk.
  if (G.modo === "jugando" && largo > 0.05 && !G.atado) {
    const vel = (e.correr ? 6.6 : 4.2) * Math.min(1, largo);
    let nx = p.x + (dx / largo) * vel * dt;
    let nz = p.z + (dz / largo) * vel * dt;
    // The characters make way for Nephi...
    for (const id of Object.keys(G.npcs)) {
      const n = G.npcs[id];
      if (!n.visible || n.userData.gesto === "acostado") continue;
      const ddx = nx - n.position.x;
      const ddz = nz - n.position.z;
      const d = Math.hypot(ddx, ddz);
      if (d < 0.72 && d > 1e-4) {
        nx = n.position.x + (ddx / d) * 0.72;
        nz = n.position.z + (ddz / d) * 0.72;
      }
    }
    // ...and obstacles rule: the path is traveled from where Nephi
    // was, so no push passes him to the other side of a bench.
    [nx, nz] = resolverColision(nx, nz, 0.4, ESCENAS[G.claveEscena].limites, obstaculosActivos(), [p.x, p.z]);
    p.x = nx;
    p.z = nz;
    G.jugador.rotation.y = Math.atan2(dx, dz);
    u.moviendose = true;
    u.velocidad = vel;
    // Footsteps: a short sound every so often, so walking can be heard.
    G.pasoT = (G.pasoT || 0) - dt;
    if (G.pasoT <= 0) {
      G.pasoT = u.velocidad > 5 ? 0.3 : 0.44;
      audio.pasoSuave();
    }
  } else {
    u.moviendose = false;
    // If someone speaks to him, Nephi turns toward him while standing still.
    const mirando = u.mirando;
    if (mirando) {
      const destino = mirando === "nefi" ? G.jugador.position : posicionDe(mirando);
      if (destino) {
        const hacia = Math.atan2(destino.x - p.x, destino.z - p.z);
        const actual = G.jugador.rotation.y;
        const d = Math.atan2(Math.sin(hacia - actual), Math.cos(hacia - actual));
        G.jugador.rotation.y = actual + d * Math.min(1, dt * 4);
      }
    }
  }
  p.y = altura(p.x, p.z);
  u.actualizar(dt, G.tiempo);
  // Nephi's name also drops to his feet when the camera is close to him:
  // in a close-up it was covering his face.
  colocarEtiqueta(G.jugador);
}

function moverPorRuta(dt, npc) {
  const u = npc.userData;
  let moviendose = false;
  if (u.ruta && u.ruta.length) {
    const destino = u.ruta[0];
    const dx = destino.x - npc.position.x;
    const dz = destino.z - npc.position.z;
    const d = Math.hypot(dx, dz);
    const vel = u.velocidadRuta || 3.4;
    if (d < 0.18) {
      u.ruta.shift();
      if (!u.ruta.length && u.yawFinal !== undefined) npc.rotation.y = u.yawFinal;
    } else {
      const paso = Math.min(d, vel * dt);
      npc.position.x += (dx / d) * paso;
      npc.position.z += (dz / d) * paso;
      npc.rotation.y = Math.atan2(dx, dz);
      u.velocidad = vel;
      moviendose = true;
    }
  }
  u.moviendose = moviendose;
}

function moverSeguidor(dt, npc, indice) {
  const u = npc.userData;
  const p = G.jugador.position;
  const h = G.historial;
  if (!h.length || Math.hypot(p.x - h[h.length - 1].x, p.z - h[h.length - 1].z) > 0.3) {
    h.push({ x: p.x, z: p.z });
    if (h.length > 500) h.shift();
  }
  const distancia = (indice + 1) * 1.5;
  let acum = 0;
  let objetivo = h[0];
  for (let k = h.length - 1; k > 0; k--) {
    acum += Math.hypot(h[k].x - h[k - 1].x, h[k].z - h[k - 1].z);
    if (acum >= distancia) {
      objetivo = h[k - 1];
      break;
    }
  }
  const dx = objetivo.x - npc.position.x;
  const dz = objetivo.z - npc.position.z;
  const d = Math.hypot(dx, dz);
  if (d > 0.3) {
    const vel = Math.min(6.8, 2.2 + d * 2.4);
    const paso = Math.min(d, vel * dt);
    npc.position.x += (dx / d) * paso;
    npc.position.z += (dz / d) * paso;
    npc.rotation.y = Math.atan2(dx, dz);
    u.velocidad = vel;
    u.moviendose = true;
  } else {
    u.moviendose = false;
  }
}

function actualizarNpcs(dt) {
  const pers = G.persecucion && G.persecucion.activo ? G.persecucion.siervos : [];
  for (const id of Object.keys(G.npcs)) {
    const npc = G.npcs[id];
    if (!npc.visible) continue;
    if (npc.userData.caminante) {
      // movement is handled by the iron bar
    } else if (pers.includes(id)) {
      // movement is handled by the pursuit
    } else if (G.seguidores.includes(id)) {
      moverSeguidor(dt, npc, G.seguidores.indexOf(id));
    } else {
      moverPorRuta(dt, npc);
    }
    // The one speaking turns toward Nephi: the body accompanies the voice.
    const mirando = npc.userData.mirando;
    if (mirando && !npc.userData.moviendose) {
      const destino = mirando === "nefi" ? G.jugador.position : posicionDe(mirando);
      if (destino) {
        const hacia = Math.atan2(destino.x - npc.position.x, destino.z - npc.position.z);
        const actual = npc.rotation.y;
        const d = Math.atan2(Math.sin(hacia - actual), Math.cos(hacia - actual));
        npc.rotation.y = actual + d * Math.min(1, dt * 5);
      }
    }
    npc.position.y = altura(npc.position.x, npc.position.z);
    npc.userData.actualizar(dt, G.tiempo);
    colocarEtiqueta(npc);
  }
  if (G.especiales.angel && G.especiales.angel.visible) {
    // The angel floats above the ground while it is on stage.
    const angel = G.especiales.angel;
    const ua = angel.userData;
    if (ua.modelo3d && ua.puedeAnimar && ua.puedeAnimar("flotar")) {
      ua.gesto = "flotar";
      ua.moviendose = false;
      ua.velocidad = 0;
      // Rises and falls slowly, as if not touching the ground.
      angel.position.y = altura(angel.position.x, angel.position.z) + 0.55 + Math.sin(G.tiempo * 1.3) * 0.12;
    }
    ua.actualizar(dt, G.tiempo);
  }
}

// ---------- Pursuit ----------
function actualizarPersecucion(dt) {
  const p = G.persecucion;
  if (!p) {
    audio.intensidad(0);
    return;
  }
  if (!p.activo) {
    audio.intensidad(0);
    // The wait only runs while the player can move (not during a dialogue or a challenge).
    if (G.modo !== "jugando") return;
    p.t += dt;
    if (p.t < p.espera) return;
    p.activo = true;
    audio.tension();
    ui.aviso("Laban's servants are chasing you! Run with Shift.", 3200);
  }
  const jugador = G.jugador.position;
  let minima = Infinity;
  for (const id of p.siervos) {
    const s = G.npcs[id];
    if (!s) continue;
    const i = p.indice[id] || 0;
    let destino = jugador;
    if (p.ruta && i < p.ruta.length) destino = { x: p.ruta[i][0], z: p.ruta[i][1] };
    const dx = destino.x - s.position.x;
    const dz = destino.z - s.position.z;
    const d = Math.hypot(dx, dz);
    if (p.ruta && i < p.ruta.length && d < 0.8) {
      p.indice[id] = i + 1;
    } else if (d > 0.05) {
      const paso = Math.min(d, p.velocidad * dt);
      s.position.x += (dx / d) * paso;
      s.position.z += (dz / d) * paso;
      s.rotation.y = Math.atan2(dx, dz);
      s.userData.moviendose = true;
      s.userData.velocidad = p.velocidad;
    }
    minima = Math.min(minima, Math.hypot(jugador.x - s.position.x, jugador.z - s.position.z));
  }
  // The melody becomes more intense the closer the servants are:
  // 0.4 at the start of the run and 1 when they are right on him (at 3 m or less).
  audio.intensidad(0.4 + 0.6 * Math.max(0, Math.min(1, (14 - minima) / 11)));
  if (minima < 1.25 && G.modo === "jugando") {
    // They have caught you: the camera shakes and the blow is heard.
    sacudir(0.22);
    audio.golpe();
    // If the step's challenge was already overcome, it does not repeat: only the race starts again.
    const superado = G.estado.retoSuperado;
    J.reiniciarPaso(G.estado);
    G.estado.retoSuperado = superado;
    const z = (ESCENAS[G.claveEscena].zonas || {}).puertaLaban;
    if (z) colocarJugador(z.x, z.z, 0);
    for (const id of p.siervos) {
      const s = G.npcs[id];
      const base = (ESCENAS[G.claveEscena].npcs || {})[id];
      if (s && base) {
        s.position.set(base.x, altura(base.x, base.z), base.z);
        s.userData.moviendose = false;
      }
    }
    p.activo = false;
    p.t = 0;
    p.indice = {};
    ui.aviso("Laban's servants reached you. Try again!", 3000);
  }
}

// ---------- The Liahona ----------
function aplicarLiahona(ruta) {
  if (!ruta) {
    if (G.liahona) {
      G.liahona.visible = false;
      G.liahona = null;
    }
    return;
  }
  if (!G.liahona) {
    const l = crearLiahona({ x: 0, z: 0 });
    G.mundo.grupo.add(l);
    G.liahona = l;
    G.liahonaRuta = [];
  }
  G.liahonaRuta = ruta.map(([x, z]) => [x, z]);
  const [x0, z0] = G.liahonaRuta[0];
  G.liahona.position.set(x0, altura(x0, z0) + 2.2, z0);
  G.liahona.visible = true;
}

function actualizarLiahona(dt) {
  if (!G.liahona || !G.liahona.visible) return;
  G.liahona.userData.actualizar(G.tiempo);
  if (!G.liahonaRuta || !G.liahonaRuta.length) return;
  const p = G.jugador.position;
  const o = G.liahona.position;
  if (Math.hypot(o.x - p.x, o.z - p.z) > 5.5) return;
  const destino = G.liahonaRuta[0];
  const dx = destino[0] - o.x;
  const dz = destino[1] - o.z;
  const dd = Math.hypot(dx, dz);
  if (dd < 0.4) {
    G.liahonaRuta.shift();
    return;
  }
  const vel = Math.min(6.2, Math.max(2.8, dd * 1.1));
  const paso = Math.min(dd, vel * dt);
  o.x += (dx / dd) * paso;
  o.z += (dz / dd) * paso;
  o.y = altura(o.x, o.z) + 2.2;
}

// ---------- Guide orb ----------
function actualizarOrbe(dt) {
  if (!G.orbe || !G.orbe.visible) return;
  G.orbe.userData.actualizar(G.tiempo);
  if (!G.orbeRuta || !G.orbeRuta.length) return;
  const p = G.jugador.position;
  const o = G.orbe.position;
  const d = Math.hypot(o.x - p.x, o.z - p.z);
  if (d > 6) return;
  const destino = G.orbeRuta[0];
  const dx = destino[0] - o.x;
  const dz = destino[1] - o.z;
  const dd = Math.hypot(dx, dz);
  if (dd < 0.35) {
    G.orbeRuta.shift();
    return;
  }
  const vel = Math.min(5.4, Math.max(2.4, d * 0.9));
  const paso = Math.min(dd, vel * dt);
  o.x += (dx / dd) * paso;
  o.z += (dz / dd) * paso;
  o.y = altura(o.x, o.z) + 1.6;
}

// ---------- Zones and interaction ----------
function revisarZonas() {
  const paso = J.pasoActual(G.estado);
  if (!paso) return;
  const p = G.jugador.position;
  for (const e of paso.eventos || []) {
    if (e.tipo !== "zona") continue;
    // A zone already visited does not trigger its event again.
    if (!J.buscarEvento(G.estado, e.tipo, e.id)) continue;
    const z = (ESCENAS[G.claveEscena].zonas || {})[e.id];
    if (!z) continue;
    if (Math.hypot(p.x - z.x, p.z - z.z) > z.r) continue;
    if (e.esperar && estaCaminando(e.esperar)) continue;
    dispararEvento(e, "zona", e.id);
    return;
  }
}

// The hidden object: if the player steps on it, he finds it and the step continues.
function revisarObjetos() {
  const paso = J.pasoActual(G.estado);
  if (!paso || !paso.objeto) return;
  const o = paso.objeto;
  if (J.objetoHallado(G.estado, o.id)) return;
  const p = G.jugador.position;
  if (Math.hypot(p.x - o.x, p.z - o.z) > 2.4) return;
  const evento = (paso.eventos || []).find((e) => e.tipo === "objeto" && e.id === o.id);
  if (!evento) return;
  dispararEvento(evento, "objeto", o.id);
}

function revisarInteraccion() {
  const paso = J.pasoActual(G.estado);
  const p = G.jugador.position;
  // Bound, the only possible action is to cry out to the Lord.
  if (G.atado) {
    const clamar = ((paso && paso.eventos) || []).find((e) => e.tipo === "clamar" && J.buscarEvento(G.estado, e.tipo, e.id));
    G.objetivoCercano = clamar ? { tipo: "clamar", id: clamar.id, evento: clamar, texto: "Cry out to the Lord" } : null;
    ui.mostrarPrompt(G.objetivoCercano ? G.objetivoCercano.texto : null);
    return;
  }
  let mejor = null;
  let mejorD = 2.5;
  for (const e of (paso && paso.eventos) || []) {
    if (e.tipo !== "hablar") continue;
    // Whoever you already spoke with in this step does not offer the dialogue again:
    // you must speak once with each one.
    if (!J.buscarEvento(G.estado, e.tipo, e.id)) continue;
    const n = G.npcs[e.id];
    if (!n || !n.visible || estaCaminando(e.id)) continue;
    const d = Math.hypot(p.x - n.position.x, p.z - n.position.z);
    if (d < mejorD) {
      mejorD = d;
      mejor = { tipo: "hablar", id: e.id, evento: e, texto: "Talk to " + n.userData.ficha.nombre };
    }
  }
  for (const o of ESCENAS[G.claveEscena].oraciones || []) {
    if (G.estado.oracionesHechas.includes(o.id)) continue;
    const d = Math.hypot(p.x - o.x, p.z - o.z);
    if (d < 2.3 && d < mejorD) {
      mejorD = d;
      mejor = { tipo: "oracion", id: o.id, evento: o, texto: "Pray" };
    }
  }
  G.objetivoCercano = mejor;
  ui.mostrarPrompt(mejor ? mejor.texto : null);
}

// ---------- Camera and environment ----------
function actualizarCamara(dt) {
  const c = G.camara;
  const { giro, inclinacion } = entrada.consumirCamara();
  if (G.modo === "jugando") {
    c.yaw -= giro;
    c.pitch = Math.max(0.16, Math.min(1.05, c.pitch + inclinacion));
  } else if (G.modo === "titulo") {
    c.yaw += dt * 0.1;
  }
  // In the tent, those speaking are seated and Nephi, standing, can block them:
  // if he ends up between the camera and the speaker, the camera opens to one side.
  if (G.enfoque && G.claveEscena === "tienda") {
    const foco = posicionDe(G.enfoque);
    if (foco && foco !== G.jugador.position) {
      const hacia = Math.atan2(G.jugador.position.x - foco.x, G.jugador.position.z - foco.z);
      const desfase = Math.atan2(Math.sin(c.yaw - hacia), Math.cos(c.yaw - hacia));
      if (Math.abs(desfase) < 0.8) {
        // Toward the center of the tent, to see the family behind the speaker.
        const lado = foco.x > 0.5 ? -1 : foco.x < -0.5 ? 1 : desfase >= 0 ? 1 : -1;
        const abrir = Math.atan2(Math.sin(hacia + lado * 0.8 - c.yaw), Math.cos(hacia + lado * 0.8 - c.yaw));
        c.yaw += abrir * Math.min(1, dt * 4);
      }
    }
  }
  // When changing speaker, the camera places itself behind Nephi so
  // the speaker can be seen. It is only a nudge: afterwards the player is in control.
  if (G.enfoqueAjuste > 0 && G.enfoqueGiro !== null) {
    G.enfoqueAjuste -= dt;
    const d = Math.atan2(Math.sin(G.enfoqueGiro - c.yaw), Math.cos(G.enfoqueGiro - c.yaw));
    c.yaw += d * Math.min(1, dt * 3.2);
    // A bit higher, to see the speaker above the stalls. Not in
    // the tent: there the camera looks from above and the interior of
    // the canvas must be respected.
    if (G.claveEscena !== "tienda" && c.pitch < 0.40) {
      c.pitch += (0.40 - c.pitch) * Math.min(1, dt * 2.4);
    }
  } else if (G.enfoquePitch !== null) {
    // Returns to the height the player had chosen.
    c.pitch += (G.enfoquePitch - c.pitch) * Math.min(1, dt * 2.4);
    G.enfoquePitch = null;
  }
  const objetivo = (G.enfoque && posicionDe(G.enfoque)) || G.jugador.position;
  let mirar = new THREE.Vector3(objetivo.x, objetivo.y + 1.4, objetivo.z);
  let dist = G.enfoque ? 6.2 : c.dist;
  if (G.enfoque && G.enfoque !== "nefi") {
    // Two-shot framing: Nephi in the foreground and the speaker facing him. The
    // camera steps a bit to one side, so Nephi does not block the speaker,
    // and pulls back if there is a large distance between the two.
    const p = G.jugador.position;
    const dx = objetivo.x - p.x;
    const dz = objetivo.z - p.z;
    const sep = Math.hypot(dx, dz) || 1;
    const lado = 0.55;
    mirar = new THREE.Vector3(
      p.x + dx * 0.62 + (-dz / sep) * lado,
      p.y + (objetivo.y - p.y) * 0.62 + 1.35,
      p.z + dz * 0.62 + (dx / sep) * lado
    );
    dist = Math.max(5.4, Math.min(11, 4.8 + sep * 0.55));
  }
  const desplazamiento = new THREE.Vector3(
    Math.sin(c.yaw) * Math.cos(c.pitch) * dist,
    Math.sin(c.pitch) * dist,
    Math.cos(c.yaw) * Math.cos(c.pitch) * dist
  );
  const meta = new THREE.Vector3(mirar.x, mirar.y, mirar.z).add(desplazamiento);
  camara.position.lerp(meta, Math.min(1, dt * 6));
  G.camaraMira.lerp(mirar, Math.min(1, dt * 8));
  camara.lookAt(G.camaraMira);
  // The ship's wood creaks with the swell: on the voyage there is no silence.
  if (G.claveEscena === "travesia") {
    G.crujidoT = (G.crujidoT || 0) - dt;
    if (G.crujidoT <= 0) {
      G.crujidoT = 3.4 + Math.random() * 2.6;
      audio.crujido();
    }
  }
  // The shake: a blow makes the camera tremble and fades by itself.
  if (G.sacudida > 0.001) {
    G.sacudida *= Math.pow(0.02, dt);
    camara.position.x += (Math.random() - 0.5) * G.sacudida;
    camara.position.y += (Math.random() - 0.5) * G.sacudida;
    camara.position.z += (Math.random() - 0.5) * G.sacudida;
  } else {
    G.sacudida = 0;
  }
  if (cielo) cielo.position.copy(camara.position);
  if (luces) luces.seguir(G.jugador.position.x, G.jugador.position.y, G.jugador.position.z);
}

function actualizarAmbiente(dt) {
  if (G.ambienteT >= 1 || !G.ambienteObjetivo) return;
  G.ambienteT = Math.min(1, G.ambienteT + dt / 2.6);
  const t = G.ambienteT * G.ambienteT * (3 - 2 * G.ambienteT);
  aplicarAmbiente(mezclarAmbiente(G.ambienteDesde, G.ambienteObjetivo, t));
}

// ---------- Loop ----------
let ultimo = performance.now();
function cuadro(ahora) {
  requestAnimationFrame(cuadro);
  const dt = Math.min(0.05, Math.max(0, (ahora - ultimo) / 1000));
  ultimo = ahora;
  // While a challenge is being played, the 3D world is covered by the combat box.
  if (!G.mundo || retoUI.activo()) return;
  // Safety: a dialogue fade only makes sense while there is a dialogue.
  // If it was left on outside of it, it is turned off so the screen does not
  // stay black forever.
  if (G.fondoNegro && G.modo !== "dialogo") {
    G.fondoNegro = false;
    ui.fundido(false, 400);
  }
  G.tiempo += dt;
  // The time the player has been on the step: used to finally help
  // whoever cannot find the object.
  if (G.estado && J.pasoActual(G.estado)) G.tiempoPaso = (G.tiempoPaso || 0) + dt;

  actualizarJugador(dt);
  actualizarCaminantes(dt);
  actualizarNpcs(dt);
  if (G.modo === "jugando") {
    revisarZonas();
    revisarObjetos();
    revisarInteraccion();
    actualizarPersecucion(dt);
  } else if (G.modo === "dialogo") {
    ui.mostrarPrompt(null);
  }
  actualizarOrbe(dt);
  actualizarLiahona(dt);
  actualizarCuerdas(dt);
  actualizarMarcador();
  if (G.marcador && G.marcador.visible) G.marcador.userData.actualizar(G.tiempo);
  if (G.mundo) for (const fn of G.mundo.animados) fn(G.tiempo);
  if (G.objetoMundo) animarObjeto(G.objetoMundo, G.tiempo);
  // If the object does not appear, the family ends up saying where it is.
  if (!G.pistaDicha && G.tiempoPaso > 40 && G.objetoMundo) {
    G.pistaDicha = true;
    const datos = objetoDe(G.objetoMundo.userData.id || "");
    if (datos) {
      ui.aviso(teAvisan(G.estado) ? "Your family tells you where to look: " + datos.pista : "The object is shining around here.", 5200);
    }
  }
  actualizarAmbiente(dt);
  actualizarCamara(dt);
  render.render(escena, camara);
}

function ajustar() {
  const ancho = window.innerWidth;
  const alto = window.innerHeight;
  render.setSize(ancho, alto, false);
  camara.aspect = ancho / alto;
  camara.updateProjectionMatrix();
}
window.addEventListener("resize", ajustar);
ajustar();

// ---------- Input events ----------
entrada.on("accion", () => {
  audio.iniciar();
  if (G.modo === "intro") {
    document.getElementById("intro-boton").click();
    return;
  }
  if (ui.dialogoActivo) {
    // Continue advances the line, or chooses the first option if there is a
    // choice on screen.
    audio.clic();
    ui.avanzar();
    return;
  }
  if (G.modo === "jugando" && G.objetivoCercano) {
    const o = G.objetivoCercano;
    dispararEvento(o.evento, o.tipo, o.id);
  }
});
entrada.on("opcion", (n) => {
  if (ui.opcionesActivas) ui.elegir(n - 1);
});
entrada.on("diario", () => abrirDiario());
entrada.on("pausa", () => abrirMenu());
entrada.on("sonido", () => {
  const activo = audio.alternar();
  ui.aviso(activo ? "Sound on" : "Sound muted", 1400);
});
window.addEventListener("pointerdown", () => audio.iniciar(), { once: true });
// In the background (hidden tab or Android app) the sound stops.
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "hidden") audio.suspender();
  else audio.reanudar();
});
document.getElementById("btn-diario").addEventListener("click", () => abrirDiario());
document.getElementById("btn-pausa").addEventListener("click", () => abrirMenu());
document.getElementById("intro-boton").addEventListener("keydown", (e) => {
  if (e.code === "Enter" || e.code === "Space") e.preventDefault();
});

window.__juego = G;
window.__juegoApi = {
  iniciarCapitulo,
  mostrarTitulo,
  aplicarPaso,
  aplicarLiahona,
  terminarCapitulo,
  audio,
  J,
  ui,
  render,
  escena,
  camara,
  THREE,
  entrada,
  audio,
  ESCENAS,
  CAPITULOS,
  resolver: (x, z) => resolver(x, z, 0.4),
  retoUI,
  reproducirDialogo,
  revisarRetoPendiente
};

const parametros = new URLSearchParams(window.location.search);
const capParam = Number(parametros.get("cap"));

// The 3D character models start loading so that, when the
// player enters a chapter, they are already ready and the change from
// the primitive figure to the model is not seen.
precargarModelos();
visitas.iniciar();
restaurarCuenta();

if (capParam >= 1 && capParam <= CAPITULOS.length) {
  iniciarCapitulo(capParam, null);
} else {
  mostrarTitulo();
}
requestAnimationFrame(cuadro);
