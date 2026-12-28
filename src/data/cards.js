// Character sheets (pure data, no three.js).
//
// The "modelo" field indicates the .glb file used by the character. If it is
// present, the engine draws the 3D model instead of the primitive figure.
export const FICHAS = {
  // --- The main family ---
  nefi: { nombre: "Nephi", tunica: 0x2f6f9e, manto: 0xe8dcc0, piel: 0xd9a577, escala: 1.0, joven: true, modelo: "nefi" },
  lehi: { nombre: "Lehi", tunica: 0x7a4a2a, manto: 0xa89c84, piel: 0xc99868, barba: true, baculo: true, escala: 1.03, modelo: "lehi" },
  saria: { nombre: "Sariah", tunica: 0x8a4a6a, manto: 0xdccdb4, piel: 0xd9a577, mujer: true, escala: 0.95, modelo: "sariah" },
  laman: { nombre: "Laman", tunica: 0x6a2f2a, manto: 0x3a2a24, piel: 0xc99868, barba: true, escala: 1.05, modelo: "laman" },
  lemuel: { nombre: "Lemuel", tunica: 0x4a5a34, manto: 0x2f2a22, piel: 0xc99868, barba: true, escala: 1.04, modelo: "lemuel" },
  sam: { nombre: "Sam", tunica: 0x4f7a52, manto: 0xd8cdb0, piel: 0xd4a070, joven: true, escala: 0.98, modelo: "sam" },

  // --- Those who deal with the family ---
  zoram: { nombre: "Zoram", tunica: 0x5a5a66, manto: 0x8a8478, piel: 0xc99868, escala: 1.0, modelo: "zoram" },
  laban: { nombre: "Laban", tunica: 0x4a2a5a, manto: 0x8a2f3a, piel: 0xc48f60, barba: true, escala: 1.1, rico: true, modelo: "laban" },
  // "cabello" is the hair color: it is painted on the primitive figure and
  // repaints the hair of the 3D model, so that it is not confused with the white robe.
  angel: { nombre: "Angel", tunica: 0xffffff, manto: 0xffffff, piel: 0xfff4e0, cabello: 0x8a5a22, brillante: true, escala: 1.08, sinEtiqueta: true, modelo: "angel" },
  ismael: { nombre: "Ishmael", tunica: 0xdcd0b4, manto: 0x7a5230, piel: 0xc0905f, barba: true, escala: 1.03, modelo: "ismael" },
  ismaelHijo: { nombre: "Ishmael's Son", tunica: 0x7a5a8a, manto: 0xa89a7a, piel: 0xd4a070, joven: true, escala: 0.96, modelo: "nino" },
  ismaelEsposa: { nombre: "Ishmael's Wife", tunica: 0x8a6a7a, manto: 0xd8c8b0, piel: 0xd9a577, mujer: true, escala: 0.94, modelo: "panadera" },

  // --- The people of the city ---
  vecino: { nombre: "Neighbour", tunica: 0x8a7a5a, manto: 0xcbbfa4, piel: 0xc99868, escala: 1.0, mujer: true, modelo: "aguadora" },
  mercader: { nombre: "Merchant", tunica: 0x9a6a2a, manto: 0xe0d2b0, piel: 0xc48f60, barba: true, escala: 1.0, modelo: "mercader" },
  escriba: { nombre: "Scribe", tunica: 0x3a4a5a, manto: 0x6a5a4a, piel: 0xd4a070, barba: true, escala: 1.0, modelo: "escritor" },
  sacerdote: { nombre: "Priest", tunica: 0x5a2a4a, manto: 0xd8c070, piel: 0xc99868, escala: 1.02, modelo: "sacerdote" },
  siervo: { nombre: "Laban's Servant", tunica: 0x4a4a4a, manto: 0x6a2a2a, piel: 0xc48f60, escala: 1.02, modelo: "pastor" },
  nino: { nombre: "Boy", tunica: 0x4f7a52, manto: 0xd8cdb0, piel: 0xd4a070, joven: true, escala: 0.9, modelo: "nino" },
  panadera: { nombre: "Baker", tunica: 0xb5553f, manto: 0xd9a35b, piel: 0xc08c6a, mujer: true, escala: 1.0, modelo: "panadera" },
  aguadora: { nombre: "Water Carrier", tunica: 0xb5553f, manto: 0x2f7d78, piel: 0xc08c6a, mujer: true, escala: 1.0, modelo: "aguadora" },
  pastor: { nombre: "Shepherd", tunica: 0x8c6f52, manto: 0x5e4a2a, piel: 0xb07a55, barba: true, escala: 1.0, modelo: "pastor" },

  // The man in the white robe from Lehi's vision (1 Nephi 8:5-8): the one who
  // steps in front of him and commands him to follow. He carries no name tag:
  // he is a figure from the vision, not someone from the camp.
  hombreBlanco: { nombre: "The Man in the White Robe", tunica: 0xf4efe8, manto: 0xf4efe8, piel: 0xd9a577, escala: 1.05, sinEtiqueta: true, modelo: "guia", luz: { color: 0xfff2d8, intensidad: 26, alcance: 13 } },

  // --- The animals ---
  // No name: a raven does not need you to put "Raven" on top of it.
  perro: { nombre: "Dog", tunica: 0x8a5a2a, manto: 0x8a5a2a, piel: 0x8a5a2a, escala: 0.8, animal: true, sinEtiqueta: true, modelo: "perro" },
  vaca: { nombre: "Cow", tunica: 0xf4efe8, manto: 0xf4efe8, piel: 0xf4efe8, escala: 1.0, animal: true, sinEtiqueta: true, modelo: "vaca" },
  cuervo: { nombre: "Raven", tunica: 0x1a1a20, manto: 0x1a1a20, piel: 0x1a1a20, escala: 0.6, animal: true, sinEtiqueta: true, modelo: "cuervo" },
  paloma: { nombre: "Dove", tunica: 0x8a8a92, manto: 0x8a8a92, piel: 0x8a8a92, escala: 0.5, animal: true, sinEtiqueta: true, modelo: "paloma" },

  angelArbol: { nombre: "Angel of the Lord", tunica: 0xffffff, manto: 0xffffff, piel: 0xfff4e0, cabello: 0x8a5a22, brillante: true, escala: 1.08, sinEtiqueta: true, modelo: "angel" },

  // --- Ishmael's family and the children of the wilderness ---
  ismaelHija1: { nombre: "Ishmael's Daughter", tunica: 0x6a8a9a, manto: 0xe8dcc0, piel: 0xd9a577, mujer: true, escala: 0.94, modelo: "panadera", repintar: { tunica: 0x6a8a9a, manto: 0xe8dcc0 } },
  ismaelHija2: { nombre: "Ishmael's Daughter", tunica: 0x9a6a4a, manto: 0xe0d0b0, piel: 0xd4a070, mujer: true, escala: 0.92, modelo: "panadera", repintar: { tunica: 0x9a6a4a, manto: 0xe0d0b0 } },
  jacob: { nombre: "Jacob", tunica: 0x4a7a8a, manto: 0xd8cdb0, piel: 0xbd8863, joven: true, escala: 0.84, modelo: "jacob" },
  jose: { nombre: "Joseph", tunica: 0x8a7a4a, manto: 0xe0d0b0, piel: 0xbd8863, joven: true, escala: 0.8, modelo: "jose" },

  // --- The wives (the daughters of Ishmael, 1 Nephi 16:7) and the daughters of
  // Lehi born in the wilderness (1 Nephi 17:1-2). Each one has her own model. ---
  esposaNefi: { nombre: "Nephi's Wife", tunica: 0x3f6f8f, manto: 0xe8dcc0, piel: 0xc08c6a, mujer: true, escala: 0.95, modelo: "esposaNefi" },
  esposaLaman: { nombre: "Laman's Wife", tunica: 0x7a3a34, manto: 0xd8c8b0, piel: 0xc08c6a, mujer: true, escala: 0.95, modelo: "esposaLaman" },
  esposaLemuel: { nombre: "Lemuel's Wife", tunica: 0x4f6a3a, manto: 0xd8cdb0, piel: 0xc08c6a, mujer: true, escala: 0.95, modelo: "esposaLemuel" },
  esposaSam: { nombre: "Sam's Wife", tunica: 0x8a6a9a, manto: 0xe0d0b0, piel: 0xc08c6a, mujer: true, escala: 0.94, modelo: "esposaSam" },
  esposaZoram: { nombre: "Zoram's Wife", tunica: 0x6a6a7a, manto: 0xd0c8b8, piel: 0xc08c6a, mujer: true, escala: 0.95, modelo: "esposaZoram" },
  hijaLehi1: { nombre: "Lehi's Daughter", tunica: 0xb06a8a, manto: 0xe8dcc0, piel: 0xbd8863, mujer: true, joven: true, escala: 0.82, modelo: "hijaLehi1" },
  hijaLehi2: { nombre: "Lehi's Daughter", tunica: 0x5a8a7a, manto: 0xe0d8c0, piel: 0xbd8863, mujer: true, joven: true, escala: 0.78, modelo: "hijaLehi2" },

  // --- The twelve apostles that Nephi sees in the vision of the judgment ---
  // They reuse the models of the people of the city and the wilderness, with
  // other colors: the four that appear on stage are men.
  apostol1: { nombre: "Apostle", tunica: 0x4a6a9a, manto: 0xe8dcc0, piel: 0xd9a577, barba: true, escala: 1.0, modelo: "pastor", repintar: { tunica: 0x4a6a9a, manto: 0xe8dcc0 } },
  apostol2: { nombre: "Apostle", tunica: 0x5a7a4a, manto: 0xd8c8b0, piel: 0xc99868, barba: true, escala: 1.02, modelo: "sacerdote", repintar: { tunica: 0x5a7a4a, manto: 0xd8c8b0 } },
  apostol3: { nombre: "Apostle", tunica: 0x6a5a7a, manto: 0xe4d8c0, piel: 0xd4a070, barba: true, escala: 0.99, modelo: "mercader", repintar: { tunica: 0x6a5a7a, manto: 0xe4d8c0 } },
  apostol4: { nombre: "Apostle", tunica: 0x8a6a3a, manto: 0xe0d0b0, piel: 0xc48f60, barba: true, escala: 1.01, modelo: "ismael", repintar: { tunica: 0x8a6a3a, manto: 0xe0d0b0 } },

  // --- Those whom Nephi sees in the vision ---
  // "repintar" changes the color of the tunic and the robe of the 3D model: thus
  // the virgin and the Lamb go in white and blue, and John in white.
  maria: { nombre: "Mary", tunica: 0xf4efe8, manto: 0x4a6a9a, piel: 0xd9a577, mujer: true, escala: 0.95, modelo: "maria", repintar: { tunica: 0xf4efe8, manto: 0x4a6a9a } },
  cordero: { nombre: "The Lamb of God", tunica: 0xf4efe8, manto: 0xf4efe8, piel: 0xd9a577, joven: true, escala: 0.72, modelo: "nino", repintar: { tunica: 0xf4efe8, manto: 0xf4efe8 } },
  juan: { nombre: "John", tunica: 0xf4efe8, manto: 0xf4efe8, piel: 0xd9a577, escala: 1.0, modelo: "angel" }
};
