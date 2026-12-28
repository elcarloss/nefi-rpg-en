// Loading of the 3D models of the characters (.glb files) and their animations.
//
// The models use a hierarchy of joints and animations that rotate
// those joints. three.js plays those animations with an
// AnimationMixer over the nodes of the model.
//
// There are three kinds of skeleton, and each one has its own animations:
//   - humanoid: idle, caminar, correr, saltar, saludar
//   - quadruped: idle, caminar, correr and one of its own (ladrar, pastar)
//   - bird:       idle, caminar, volar, picotear
//
// The game keeps working with the primitive figures: if a model is not
// available, the character drawn with code is used automatically.

import * as THREE from "../../vendor/three.module.js";
import { GLTFLoader } from "../../vendor/addons/loaders/GLTFLoader.js";
import { FICHAS } from "../data/cards.js";
import { texturizarModelo, nombrePieza } from "./texturas.js";

// Kinds of skeleton that the engine recognizes.
export const TIPO_HUMANOIDE = "humanoide";
export const TIPO_CUADRUPEDO = "cuadrupedo";
export const TIPO_AVE = "ave";

// The colors of the tunic and the cloak are the ones the model itself uses (those
// of the generator), not those of the card: thus the character can be repainted and
// the two garments still told apart.
const MODELOS = {
  // --- The main family ---
  nefi: { archivo: "nefi.glb", escala: 1.017, tunica: "e8dcc0", manto: "2f5f8f" },
  lehi: { archivo: "lehi.glb", escala: 1.066, tunica: "d9ccb0", manto: "6b4a7a" },
  saria: { archivo: "sariah.glb", escala: 1.134, tunica: "b5553f", manto: "d9a35b" },
  laman: { archivo: "laman.glb", escala: 1.037, tunica: "8c6f52", manto: "7c2a22" },
  lemuel: { archivo: "lemuel.glb", escala: 1.079, tunica: "a89a7c", manto: "5e6b2f" },
  sam: { archivo: "sam.glb", escala: 1.09, tunica: "dfd0ac", manto: "a86a32" },

  // --- Those who deal with the family ---
  zoram: { archivo: "zoram.glb", escala: 1.291, tunica: "b7a687", manto: "6f6a60" },
  laban: { archivo: "laban.glb", escala: 1.264, tunica: "6d1f2a", manto: "3d2352" },
  // "pelo" is the hair color in the model: the card can repaint it.
  angel: { archivo: "angel.glb", escala: 1.179, tunica: "fbf9f0", manto: "f1efe6", pelo: "d9b46a", tipo: TIPO_HUMANOIDE },
  angelArbol: { archivo: "angel.glb", escala: 1.179, tunica: "fbf9f0", manto: "f1efe6", pelo: "d9b46a", tipo: TIPO_HUMANOIDE },
  ismaelHija1: { archivo: "panadera.glb", escala: 1.113, tunica: "8a6a8f", manto: "e4d7b8" },
  ismaelHija2: { archivo: "panadera.glb", escala: 1.079, tunica: "8a6a8f", manto: "e4d7b8" },
  jacob: { archivo: "jacob.glb", escala: 1.06, tunica: "4a7a8a", manto: "d8cdb0" },
  jose: { archivo: "jose.glb", escala: 1.0, tunica: "8a7a4a", manto: "e0d0b0" },
  maria: { archivo: "maria.glb", escala: 1.113, tunica: "b5553f", manto: "d9a35b" },
  cordero: { archivo: "nino.glb", escala: 0.946, tunica: "c46a3a", manto: "3f7f6a" },
  juan: { archivo: "angel.glb", escala: 1.113, tunica: "fbf9f0", manto: "f1efe6", tipo: TIPO_HUMANOIDE },
  ismael: { archivo: "ismael.glb", escala: 1.079, tunica: "dcd0b4", manto: "7a5230" },
  ismaelHijo: { archivo: "nino.glb", escala: 1.057, tunica: "c46a3a", manto: "3f7f6a" },
  ismaelEsposa: { archivo: "panadera.glb", escala: 1.167, tunica: "8a6a8f", manto: "e4d7b8" },

  // --- The wives (daughters of Ishmael) and the sons of Lehi in the desert ---
  esposaNefi: { archivo: "esposaNefi.glb", escala: 1.12, tunica: "3f6f8f", manto: "e8dcc0" },
  esposaLaman: { archivo: "esposaLaman.glb", escala: 1.13, tunica: "7a3a34", manto: "d8c8b0" },
  esposaLemuel: { archivo: "esposaLemuel.glb", escala: 1.12, tunica: "4f6a3a", manto: "d8cdb0" },
  esposaSam: { archivo: "esposaSam.glb", escala: 1.11, tunica: "8a6a9a", manto: "e0d0b0" },
  esposaZoram: { archivo: "esposaZoram.glb", escala: 1.12, tunica: "6a6a7a", manto: "d0c8b8" },
  hijaLehi1: { archivo: "hijaLehi1.glb", escala: 1.0, tunica: "b06a8a", manto: "e8dcc0" },
  hijaLehi2: { archivo: "hijaLehi2.glb", escala: 0.94, tunica: "5a8a7a", manto: "e0d8c0" },

  // --- The people of the city ---
  vecino: { archivo: "aguadora.glb", escala: 1.167, tunica: "4a6f8a", manto: "d8d0bd" },
  mercader: { archivo: "mercader.glb", escala: 1.323, tunica: "c9b183", manto: "7a2f5a" },
  escriba: { archivo: "escritor.glb", escala: 1.167, tunica: "4a6a8a", manto: "c8bfa8" },
  sacerdote: { archivo: "sacerdote.glb", escala: 1.205, tunica: "f1ede1", manto: "2d3f7a" },
  siervo: { archivo: "pastor.glb", escala: 1.288, tunica: "9c8562", manto: "6a5a45" },
  nino: { archivo: "nino.glb", escala: 1.291, tunica: "c46a3a", manto: "3f7f6a" },
  panadera: { archivo: "panadera.glb", escala: 1.167, tunica: "8a6a8f", manto: "e4d7b8" },
  aguadora: { archivo: "aguadora.glb", escala: 1.167, tunica: "4a6f8a", manto: "d8d0bd" },
  pastor: { archivo: "pastor.glb", escala: 1.167, tunica: "9c8562", manto: "6a5a45" },

  // --- The man in the white robe: the guide of the vision (1 Nephi 8) ---
  hombreBlanco: { archivo: "guia.glb", escala: 1.05, tunica: "f4efe8", manto: "f4efe8" },

  // --- The twelve apostles (they reuse models of the people of the city) ---
  apostol1: { archivo: "pastor.glb", escala: 1.167, tunica: "9c8562", manto: "6a5a45" },
  apostol2: { archivo: "sacerdote.glb", escala: 1.205, tunica: "f1ede1", manto: "2d3f7a" },
  apostol3: { archivo: "mercader.glb", escala: 1.323, tunica: "c9b183", manto: "7a2f5a" },
  apostol4: { archivo: "ismael.glb", escala: 1.079, tunica: "dcd0b4", manto: "7a5230" },

  // --- The animals ---
  perro: { archivo: "perro.glb", escala: 1.2, tipo: TIPO_CUADRUPEDO },
  vaca: { archivo: "vaca.glb", escala: 1.0, tipo: TIPO_CUADRUPEDO },
  cuervo: { archivo: "cuervo.glb", escala: 1.0, tipo: TIPO_AVE },
  paloma: { archivo: "paloma.glb", escala: 1.0, tipo: TIPO_AVE }
};

// Public list of the characters with a model, for the tests.
export const MODELOS_PUBLICOS = Object.keys(MODELOS);

// Gestures of the script -> animation of the model.
const GESTO_ANIMACION = {
  quieto: "idle",
  orar: "idle",
  alabar: "saludar",
  senalar: "saludar",
  temblar: "idle",
  arrodillado: "idle",
  sentado: "idle",
  acostado: "dormido",
  golpear: "golpear",
  reprender: "reprender",
  // Gestures of their own for the animals.
  picotear: "picotear",
  pastar: "pastar",
  ladrar: "ladrar",
  volar: "volar",
  flotar: "flotar"
};

// Order in which the animations of a model are listed.
const ORDEN = ["idle", "caminar", "correr", "saludar", "saltar"];

const cacheModelos = new Map();
const cachePromesas = new Map();
let cargador = null;

function obtenerCargador() {
  if (!cargador) {
    cargador = new GLTFLoader();
    cargador.setPath("models/");
  }
  return cargador;
}

// Loads a model and returns it as a promise (with cache).
export function cargarModelo(id) {
  const conf = MODELOS[id];
  if (!conf) return Promise.resolve(null);
  if (cachePromesas.has(id)) return cachePromesas.get(id);
  const archivo = archivoDe(id) || conf.archivo;
  const promesa = new Promise((resolve) => {
    try {
      obtenerCargador().load(
        archivo,
        (gltf) => {
          cacheModelos.set(id, gltf);
          resolve(gltf);
        },
        undefined,
        () => resolve(null)
      );
    } catch (e) {
      resolve(null);
    }
  });
  cachePromesas.set(id, promesa);
  return promesa;
}

// Preloads all the models. Returns a map id -> gltf (or null if it fails).
export function precargarModelos(ids) {
  const lista = ids || Object.keys(MODELOS);
  return Promise.all(
    lista.map((id) => cargarModelo(id).then((g) => [id, g]))
  ).then((pares) => {
    const mapa = new Map();
    for (const [id, g] of pares) mapa.set(id, g);
    return mapa;
  });
}

export function tieneModelo(id) {
  return !!MODELOS[id];
}

// The file of the model according to the card: it allows changing it in one single place.
export function archivoDe(id) {
  const f = FICHAS[id];
  if (f && f.modelo) return f.modelo + ".glb";
  return MODELOS[id] ? MODELOS[id].archivo : null;
}

// The kind of skeleton of a model.
export function tipoDe(id) {
  const conf = MODELOS[id];
  if (!conf) return TIPO_HUMANOIDE;
  return conf.tipo || TIPO_HUMANOIDE;
}

// Creates the animated group from the loaded model.
// Returns null if the model does not exist, so that the primitive figure is used.
export function crearPersonajeModelo(id, ficha, gltf) {
  if (!gltf || !gltf.scene) return null;
  const conf = MODELOS[id];
  if (!conf) return null;

  const grupo = new THREE.Group();
  const raiz = gltf.scene.clone(true);

  // Scale: the models come in their own units and the game uses figures
  // of about 1.7 tall.
  raiz.scale.setScalar(conf.escala);

  // The materials of the models are shared between instances: they have to be
  // cloned so that changing the color of one character does not affect the others.
  // One clone is made per source material, so that the pieces that share it
  // are repainted together when the game changes the appearance.
  const clones = new Map();
  const clonar = (m) => {
    if (!clones.has(m)) clones.set(m, m.clone());
    return clones.get(m);
  };
  raiz.traverse((o) => {
    if (!o.isMesh) return;
    o.material = Array.isArray(o.material) ? o.material.map(clonar) : clonar(o.material);
    o.castShadow = true;
    o.receiveShadow = false;
  });
  grupo.add(raiz);

  // The cards that declare "cabello" repaint the hair of the model: thus the
  // angel wears clearly visible hair over the white tunic. It is done before
  // texturing, so that the texture is chosen with the new color.
  if (ficha && ficha.cabello !== undefined && conf.pelo) {
    const color = new THREE.Color(ficha.cabello);
    raiz.traverse((o) => {
      if (!o.isMesh || !/^cabeza/.test(nombrePieza(o))) return;
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      for (const mat of mats) {
        if (!mat || !mat.color || mat.color.getHexString() !== conf.pelo) continue;
        // The model brings a little emission of its own: the ratio is saved.
        const proporcion = mat.emissive ? mat.emissive.r / Math.max(mat.color.r, 1e-6) : 0;
        mat.color.copy(color);
        if (mat.emissive) mat.emissive.copy(color).multiplyScalar(proporcion);
      }
    });
  }

  const mixer = new THREE.AnimationMixer(raiz);
  const clips = {};
  for (const clip of gltf.animations || []) {
    clips[clip.name] = clip;
  }

  // Available actions. Only one is played at a time: the resting one at the
  // beginning and the others when the character moves or makes a gesture.
  const acciones = {};
  for (const [nombre, clip] of Object.entries(clips)) {
    const accion = mixer.clipAction(clip);
    accion.setLoop(THREE.LoopRepeat, Infinity);
    accion.setEffectiveWeight(nombre === "idle" ? 1 : 0);
    accion.enabled = true;
    accion.play();
    acciones[nombre] = accion;
  }

  const u = {
    id,
    ficha,
    modelo3d: true,
    raiz,
    mixer,
    acciones,
    clips,
    animacionActual: "idle",
    escala: conf.escala,
    tipo: conf.tipo || TIPO_HUMANOIDE,
    materiales: null,
    etiqueta: null,
    gesto: "quieto",
    moviendose: false,
    velocidad: 0,
    paso: 0,
    fase: 0
  };

  // The detail textures are applied over the materials that are drawn, and
  // it also saves which ones are the tunic and the cloak: the engine repaints them
  // when Nephi dresses in Laban's clothing.
  const porColor = texturizarModelo(raiz, {
    tunica: conf.tunica,
    manto: conf.manto,
    tipo: u.tipo
  });
  u.materiales = {
    tunica: (porColor && porColor.get(conf.tunica)) || [],
    manto: (porColor && porColor.get(conf.manto)) || []
  };

  // Some cards ask for another color for the tunic and the cloak (the virgin, the
  // Lamb, the daughters of Ishmael): the materials that are drawn are repainted.
  if (ficha && ficha.repintar) {
    const rep = ficha.repintar;
    for (const mat of u.materiales.tunica) if (mat && mat.color && rep.tunica !== undefined) mat.color.set(rep.tunica);
    for (const mat of u.materiales.manto) if (mat && mat.color && rep.manto !== undefined) mat.color.set(rep.manto);
  }

  // Animation change. The previous one is stopped and the new one starts with
  // a short fade so that there is no abrupt jump.
  u.activar = (nombre) => {
    if (!acciones[nombre]) return;
    if (u.animacionActual === nombre) return;
    const anterior = acciones[u.animacionActual];
    const nueva = acciones[nombre];
    if (anterior) {
      anterior.setEffectiveWeight(0);
      anterior.stop();
    }
    nueva.reset();
    nueva.setEffectiveWeight(1);
    nueva.fadeIn(0.25);
    nueva.play();
    u.animacionActual = nombre;
  };

  u.puedeAnimar = (nombre) => !!acciones[nombre];

  u.actualizar = (dt, t) => {
    mixer.update(dt);
  };

  return { grupo, datos: u };
}

// Translates the gesture and the movement of the game into an animation of the model.
export function animacionPara(u, { gesto, moviendose, velocidad }) {
  if (!u || !u.acciones) return "idle";
  // The animals and the angels have their own animations that take
  // priority over the generic gesture.
  const porGesto = GESTO_ANIMACION[gesto] || "idle";
  if (porGesto !== "idle" && u.puedeAnimar(porGesto)) return porGesto;
  const gait = velocidad > 5 ? "correr" : "caminar";
  if (moviendose && u.puedeAnimar(gait)) return gait;
  return "idle";
}

export const ORDEN_ANIMACIONES = ORDEN;
