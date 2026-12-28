// The chapter objects: one thing hidden per chapter that must be found in
// order to go on. Each one is something of the family: what they leave behind,
// what they carry, what they find or what they build.
//
// The object is declared in the script step (with its place in the scene) and
// its name, its hint and its colour are here.
import * as THREE from "../../vendor/three.module.js";
import { crearBrillo } from "./mundo.js";

export const OBJETOS = {
  monedas: {
    nombre: "the pouch of coins",
    pista: "They left it by the door, where the weight goes unnoticed.",
    uso: "What they left behind in Jerusalem.",
    color: 0xd8b45a
  },
  semillas: {
    nombre: "the skin of seeds",
    pista: "It is where the first altar was planted, by the water.",
    uso: "What they carry into the wilderness: the orchard of tomorrow.",
    color: 0x8fbf5a
  },
  llave: {
    nombre: "the key to Laban's house",
    pista: "It fell into the cleft, where the stones move.",
    uso: "The door Laban refuses to open.",
    color: 0xc9b98a
  },
  espada: {
    nombre: "Laban's sword",
    pista: "He dropped it by the rock, where the treasure was hidden.",
    uso: "The weapon Nephi girded on after Laban's death.",
    color: 0x9aa4ad
  },
  semillas_todas: {
    nombre: "the seeds of every kind",
    pista: "They are in the little mounds of the orchard, by the river.",
    uso: "With this the orchard of the valley begins.",
    color: 0x7fce5a
  },
  punzon: {
    nombre: "the writing stylus",
    pista: "It is where the plates were engraved, by the lectern.",
    uso: "With it Nephi writes the history of his people.",
    color: 0x8a6a44
  },
  ligaduras: {
    nombre: "the cut cord",
    pista: "It falls near the place where they bound you, in the wilderness.",
    uso: "The proof that the Lord heard the cry.",
    color: 0xb08d5a
  },
  fruto: {
    nombre: "the fruit of the tree of life",
    pista: "It is on the branch that overhangs the spring, inside the clearing.",
    uso: "What sustains the family in the wilderness.",
    color: 0xe0b13c
  },
  ascendencia: {
    nombre: "the scroll of the genealogy",
    pista: "It is by the lectern, where the lineage of the ancestors is copied.",
    uso: "The lineage that is engraved on the plates.",
    color: 0xd9c9a4
  },
  liahona: {
    nombre: "the sphere of the Liahona",
    pista: "They left it at the entrance of the tent, where the Lord spoke.",
    uso: "The compass that points the way.",
    color: 0x6fa8c9
  },
  aceituna: {
    nombre: "the olive",
    pista: "It falls by the olive tree, where the allegory begins.",
    uso: "The house of Israel is like an olive tree.",
    color: 0x9fae52
  },
  vara: {
    nombre: "the iron rod",
    pista: "It is on the bank of the river of the vision.",
    uso: "The rod that sustains those who have faith.",
    color: 0x8a8a92
  },
  piedra_nombre: {
    nombre: "the stone with the name",
    pista: "It is at the edge of the road, where the people sang the name of the city.",
    uso: "The name of the city: Nephihah.",
    color: 0xa8a294
  },
  libro: {
    nombre: "the book of the gentiles",
    pista: "It falls by the river, where the Jew teaches it.",
    uso: "The book that the Lord gives to the gentiles.",
    color: 0xd9c9a4
  },
  estandarte: {
    nombre: "the banner of the great church",
    pista: "It is on the shore of the many waters, beside the tents.",
    uso: "The great and abominable church.",
    color: 0x8a5a8a
  },
  barra: {
    nombre: "the iron bar",
    pista: "It is where the olive tree gives shade, by the pit.",
    uso: "The word of God, which does not perish.",
    color: 0x7f8894
  },
  flecha: {
    nombre: "the new arrow",
    pista: "It is on the ground, where you left it while carving the bow.",
    uso: "The straight arrow of the wooden bow.",
    color: 0xcbb28a
  },
  mineral: {
    nombre: "the ore ingot",
    pista: "It is at the mouth of the mine, by the forge.",
    uso: "The ore from which the tools are made.",
    color: 0x9a8f86
  },
  timon: {
    nombre: "the wooden tiller",
    pista: "It is at the bow, where the tiller is held.",
    uso: "The tiller with which the course is kept.",
    color: 0x8a5f38
  },
  tabernaculo: {
    nombre: "the stone of the tabernacle",
    pista: "It is on the hillside, where the mountains rise.",
    uso: "The stone on which the tabernacle is raised.",
    color: 0xb0a894
  },
  copa: {
    nombre: "the cup of the waters of life",
    pista: "It is by the fountain of the vineyard, where the water springs.",
    uso: "The water of life that the Lamb gives.",
    color: 0x5fa8c8
  },
  angular: {
    nombre: "the cornerstone",
    pista: "It is at the base of the city, where the house was founded.",
    uso: "The cornerstone of the temple.",
    color: 0xc0b49a
  },
  vida: {
    nombre: "the book of life",
    pista: "It is near the judgment platform, where the destiny is read.",
    uso: "The book where those who accept the Lamb are written.",
    color: 0xe8dcbc
  }
};

export const TIPOS_OBJETO = Object.keys(OBJETOS);

// The object of an id, or null if it does not exist.
export function objetoDe(id) {
  return OBJETOS[id] || null;
}

// The hidden object in the world: a small piece with a soft light, so that it
// can be seen from afar and looked for.
export function crearObjetoMundo(objeto) {
  const grupo = new THREE.Group();
  const color = objeto.color || 0xe0c070;
  const mat = new THREE.MeshStandardMaterial({
    color,
    roughness: 0.42,
    metalness: 0.35,
    emissive: color,
    emissiveIntensity: 0.22
  });
  const pieza = new THREE.Mesh(new THREE.IcosahedronGeometry(0.26, 1), mat);
  pieza.position.y = 0.42;
  pieza.castShadow = true;
  grupo.add(pieza);
  const halo = crearBrillo(color, 1.5, 0.5);
  halo.position.y = 0.42;
  grupo.add(halo);
  grupo.userData.pieza = pieza;
  grupo.userData.halo = halo;
  return grupo;
}

// The object pulses slowly: you can see that it is there.
export function animarObjeto(grupo, t) {
  if (!grupo) return;
  const halo = grupo.userData.halo;
  if (halo) halo.material.opacity = 0.34 + 0.16 * Math.sin(t * 2.4);
  const pieza = grupo.userData.pieza;
  if (pieza) pieza.rotation.y = t * 0.7;
}
