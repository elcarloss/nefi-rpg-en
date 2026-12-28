// Detail textures of the scenery: the ground, the walls, the tents, the
// baskets, the jars, the altars and the foliage.
//
// The characters already brought their own texture (engine/texturas.js). What is missing
// is the scenery: without this, the ground is a plain sheet of color and the tents
// and the pots are patches of a single tone. Here they are drawn by code, as
// the character ones are: there are no files to download and it costs nothing.
//
// All the textures are multiplied over the material color, so that the
// palette of each scene is kept and only weave, grain and relief are gained.
import * as THREE from "../../vendor/three.module.js";
import { pintar, pintarNormal, ruido } from "./texturas.js";

const TAU = Math.PI * 2;

// How large the tile of each texture is, in world units.
export const ESCALA = {
  terreno: 7,
  piedra: 1.6,
  ladrillo: 1.2,
  lienzo: 1.4,
  mimbre: 0.34,
  barro: 0.5,
  madera: 0.9,
  hoja: 0.9,
  agua: 9
};

// Strength of the relief of each texture.
const RELIEVE = { terreno: 0.5, piedra: 0.9, ladrillo: 0.7, lienzo: 0.6, mimbre: 1, barro: 0.35, madera: 0.5, hoja: 0.4 };

// ---------- The patterns ----------
// They all return a brightness close to 1: the texture only shades the color.

// The ground: patches of earth, fine grain and a few loose pebbles.
function terreno(u, v) {
  const manchas = ruido(u * 4, v * 4, 4, 4, 101);
  const grano = ruido(u * 46, v * 46, 46, 46, 103);
  const guijarros = ruido(u * 18, v * 18, 18, 18, 107);
  const piedra = guijarros > 0.86 ? 0.06 : 0;
  return 0.86 + 0.1 * manchas + 0.05 * grano + piedra;
}

function alturaTerreno(u, v) {
  return ruido(u * 46, v * 46, 46, 46, 103) * 0.6 + ruido(u * 18, v * 18, 18, 18, 107) * 0.3;
}

// The blocks of the wall: courses with joints and grain from the quarry.
function piedra(u, v) {
  const filas = 5;
  const fila = Math.floor(v * filas);
  const desfase = (fila % 2) * 0.5;
  const bx = (u * filas + desfase) % 1;
  const by = (v * filas) % 1;
  const junta = Math.min(bx, 1 - bx, by, 1 - by);
  const grano = ruido(u * 34, v * 34, 34, 34, 113);
  const manchas = ruido(u * 6, v * 6, 6, 6, 127);
  return 0.78 + 0.09 * grano + 0.07 * manchas + 0.06 * Math.min(1, junta * 7);
}

function alturaPiedra(u, v) {
  const filas = 5;
  const fila = Math.floor(v * filas);
  const desfase = (fila % 2) * 0.5;
  const bx = (u * filas + desfase) % 1;
  const by = (v * filas) % 1;
  const junta = Math.min(bx, 1 - bx, by, 1 - by);
  return Math.min(1, junta * 7) * 0.8 + ruido(u * 34, v * 34, 34, 34, 113) * 0.4;
}

// The adobe of the houses of Jerusalem: small bricks and straw in the mortar.
function ladrillo(u, v) {
  const filas = 8;
  const fila = Math.floor(v * filas);
  const desfase = (fila % 2) * 0.5;
  const bx = (u * filas + desfase) % 1;
  const by = (v * filas) % 1;
  const junta = Math.min(bx, 1 - bx, by, 1 - by);
  const grano = ruido(u * 40, v * 40, 40, 40, 131);
  const paja = ruido(u * 9, v * 9, 9, 9, 137);
  return 0.84 + 0.08 * grano + 0.05 * paja + 0.05 * Math.min(1, junta * 9);
}

function alturaLadrillo(u, v) {
  const filas = 8;
  const fila = Math.floor(v * filas);
  const desfase = (fila % 2) * 0.5;
  const bx = (u * filas + desfase) % 1;
  const by = (v * filas) % 1;
  const junta = Math.min(bx, 1 - bx, by, 1 - by);
  return Math.min(1, junta * 9) * 0.7 + ruido(u * 40, v * 40, 40, 40, 131) * 0.4;
}

// The canvas of the tents: the weave of the fabric and stains from the weather.
function trama(u, v) {
  const x = u * 16;
  const y = v * 16;
  const sobre = ((Math.floor(x) + Math.floor(y)) & 1) === 0;
  const a = (x % 1);
  const b = (y % 1);
  return sobre ? Math.sin(a * Math.PI) : Math.sin(b * Math.PI);
}

function lienzo(u, v) {
  const hilos = 0.93 + 0.07 * trama(u, v);
  const manchas = 0.95 + 0.07 * ruido(u * 5, v * 5, 5, 5, 149);
  const desgaste = 0.97 + 0.05 * ruido(u * 2, v * 2, 2, 2, 151);
  return hilos * manchas * desgaste;
}

function alturaLienzo(u, v) {
  return trama(u, v) * 0.9 + ruido(u * 5, v * 5, 5, 5, 149) * 0.5;
}

// The wicker of the basket: woven hoops that rise and fall.
function mimbre(u, v) {
  const aros = Math.sin(v * TAU * 9);
  const horne = Math.sin(u * TAU * 18 + Math.floor(v * 9) * 1.7);
  const fibra = ruido(u * 30, v * 30, 30, 30, 157);
  return 0.8 + 0.1 * aros + 0.06 * horne + 0.06 * fibra;
}

function alturaMimbre(u, v) {
  const aros = Math.sin(v * TAU * 9);
  const horne = Math.sin(u * TAU * 18 + Math.floor(v * 9) * 1.7);
  return (aros * 0.5 + horne * 0.3 + 1) * 0.7;
}

// The clay of the jars: clay with darker speckles and the shine of the glaze.
function barro(u, v) {
  const motas = ruido(u * 26, v * 26, 26, 26, 163);
  const vetas = ruido(u * 7, v * 7, 7, 7, 167);
  const brillo = 0.97 + 0.05 * ruido(u * 3, v * 3, 3, 3, 173);
  return (0.84 + 0.09 * motas + 0.07 * vetas) * brillo;
}

function alturaBarro(u, v) {
  return ruido(u * 26, v * 26, 26, 26, 163) * 0.5 + ruido(u * 7, v * 7, 7, 7, 167) * 0.3;
}

// The wood: grain and knots.
function madera(u, v) {
  const onda = ruido(u * 3, v * 1, 3, 1, 179);
  const veta = 0.5 + 0.5 * Math.sin(TAU * (u * 7 + onda * 1.6));
  const nudo = ruido(u * 5, v * 5, 5, 5, 181);
  const fino = ruido(u * 50, v * 8, 50, 8, 191);
  return 0.82 + 0.12 * veta + 0.04 * nudo + 0.04 * fino;
}

function alturaMadera(u, v) {
  const onda = ruido(u * 3, v * 1, 3, 1, 179);
  return 0.5 + 0.5 * Math.sin(TAU * (u * 7 + onda * 1.6));
}

// The leaf: uneven green with the veins.
function hoja(u, v) {
  const nervio = Math.abs(Math.sin(u * TAU * 3));
  const manchas = ruido(u * 12, v * 12, 12, 12, 197);
  const grano = ruido(u * 40, v * 40, 40, 40, 199);
  return 0.82 + 0.1 * manchas + 0.05 * grano + 0.05 * (1 - nervio);
}

// The water: relief only, the color is set by the material.
function agua(u, v) {
  const ondas = Math.sin(u * TAU * 4 + v * TAU * 2) * 0.5 + 0.5;
  const rizado = ruido(u * 12, v * 12, 12, 12, 211);
  return 0.94 + 0.05 * ondas + 0.04 * rizado;
}

function alturaAgua(u, v) {
  const ondas = Math.sin(u * TAU * 4 + v * TAU * 2) * 0.5 + 0.5;
  return ondas * 0.6 + ruido(u * 12, v * 12, 12, 12, 211) * 0.5;
}

// ---------- Textures ----------
function crearTextura(lienzo, color) {
  const t = new THREE.CanvasTexture(lienzo);
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  if (color) t.colorSpace = THREE.SRGBColorSpace;
  t.needsUpdate = true;
  return t;
}

const PATRONES = {
  terreno: { brillo: terreno, altura: alturaTerreno },
  piedra: { brillo: piedra, altura: alturaPiedra },
  ladrillo: { brillo: ladrillo, altura: alturaLadrillo },
  lienzo: { brillo: lienzo, altura: alturaLienzo },
  mimbre: { brillo: mimbre, altura: alturaMimbre },
  barro: { brillo: barro, altura: alturaBarro },
  madera: { brillo: madera, altura: alturaMadera },
  hoja: { brillo: hoja, altura: null },
  agua: { brillo: agua, altura: alturaAgua },
};

let cache = null;
let probado = false;

// The textures are drawn only once, the first time they are needed.
export function obtenerTexturasEscenario() {
  if (!probado) {
    probado = true;
    try {
      cache = {};
      for (const [rol, patron] of Object.entries(PATRONES)) {
        const lienzo = pintar(patron.brillo);
        if (!lienzo) {
          cache = null;
          break;
        }
        const normal = patron.altura ? pintarNormal(patron.altura, 2.2) : null;
        cache[rol] = {
          mapa: crearTextura(lienzo, true),
          normal: normal ? crearTextura(normal, false) : null,
          relieve: RELIEVE[rol] || 0
        };
      }
    } catch (e) {
      cache = null;
    }
  }
  return cache;
}

// The variants: a copy of the texture with a different repetition. The copies
// share the image (and the GPU memory), so repeating a tile
// more tightly costs nothing.
const variantes = new Map();

function variante(textura, repeticion) {
  const repX = Array.isArray(repeticion) ? repeticion[0] : repeticion;
  const repY = Array.isArray(repeticion) ? repeticion[1] : repeticion;
  const clave = textura.uuid + ":" + repX + "x" + repY;
  let copia = variantes.get(clave);
  if (!copia) {
    copia = textura.clone();
    copia.wrapS = THREE.RepeatWrapping;
    copia.wrapT = THREE.RepeatWrapping;
    copia.repeat.set(repX, repY);
    copia.needsUpdate = true;
    variantes.set(clave, copia);
  }
  return copia;
}

// Puts the detail texture of a scenery material, without touching its color.
// The repetition is in tiles per tile: 2 means that the tile repeats
// twice along the piece.
export function aplicarTexturaEscenario(material, rol, repeticion = 1, relieve = 1) {
  const texturas = obtenerTexturasEscenario();
  const t = texturas && texturas[rol];
  if (!t || !material || !("map" in material)) return false;
  material.map = variante(t.mapa, repeticion);
  if (t.normal && "normalMap" in material) {
    material.normalMap = variante(t.normal, repeticion);
    if (material.normalScale) material.normalScale.set(t.relieve * relieve, t.relieve * relieve);
  }
  material.needsUpdate = true;
  return true;
}

// How many times a texture tile fits in a piece: it is used so that
// the weave comes out the same size in all of them, neither too fine nor too coarse.
export function repeticiones(medida, rol) {
  const escala = ESCALA[rol] || 1;
  return Math.max(1, Math.round(medida / escala));
}

// Only for the tests: it allows redrawing the textures with another
// canvas and looking at the resulting pixels.
export function reiniciarTexturasEscenario() {
  cache = null;
  probado = false;
  variantes.clear();
}
