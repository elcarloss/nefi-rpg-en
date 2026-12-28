// The verse as ammunition: which verse answers each crisis and how
// the references that the game notes down in the journal are read.
//
// The game only quotes 1 Nephi, so the book prefix ("1 Nephi ") adds
// nothing: the internal keys are "capitulo:versiculo" ("3:7").
import { VERSICULOS } from "../data/verses.js";

// Each crisis has its verse. The topics are unique: a verse
// belongs to a single situation, so that the choice has one clear
// answer and the game cannot give two good answers at once.
export const SITUACIONES = {
  temor: {
    versiculo: "1:6",
    titulo: "Fear paralyzes you",
    eco: "The Lord hears those who pray with all their heart."
  },
  miedo: {
    versiculo: "3:7",
    titulo: "Your legs tremble",
    eco: "The Lord never gives commandments without preparing the way."
  },
  duda: {
    versiculo: "4:3",
    titulo: "You do not know if you can",
    eco: "Do not doubt: the angel has spoken."
  },
  confianza: {
    versiculo: "4:6",
    titulo: "Trembling, you decide",
    eco: "The Spirit guides whoever lets themselves be led."
  },
  peligro: {
    versiculo: "7:17",
    titulo: "Bound in the desert",
    eco: "According to your faith, the Lord delivers you."
  },
  afliccion: {
    versiculo: "8:8",
    titulo: "Affliction presses in",
    eco: "After the plea, the field opens."
  }
};

// From the verse to the crises it answers.
export const TEMAS = {};
for (const [situacion, datos] of Object.entries(SITUACIONES)) {
  if (!TEMAS[datos.versiculo]) TEMAS[datos.versiculo] = [];
  TEMAS[datos.versiculo].push(situacion);
}

// The text of a verse, if it exists.
export function textoDeVersiculo(ref) {
  const partes = String(ref || "").split(":");
  if (partes.length !== 2) return "";
  const capitulo = VERSICULOS[partes[0]];
  if (!capitulo) return "";
  return capitulo[partes[1]] || "";
}

// The reference as it is written in the game: "1 Nephi 3:7".
export function referenciaDeVersiculo(ref) {
  const partes = String(ref || "").split(":");
  if (partes.length !== 2) return "";
  return `1 Nephi ${partes[0]}:${partes[1]}`;
}

// Whether the verse exists in the text.
export function existeVersiculo(ref) {
  return !!textoDeVersiculo(ref);
}

// The verse keys that a reference covers.
//
// It accepts what the journal uses: "1 Nephi 3:5", "1 Nephi 3:5-7", "1 Nephi 3:5, 7"
// (the chapter is inherited), "1 Nephi 3:5, 7:8-9" (the chapter changes) and
// "1 Nephi 7:6-7, 15-16". Keys that do not exist in the text are discarded.
export function parsearReferencia(ref) {
  const salida = [];
  if (!ref) return salida;
  let texto = String(ref).trim();
  texto = texto.replace(/^\d+\s+Nephi\s+/i, "").replace(/^Nephi\s+/i, "")
  .replace(/^\d+\s+Nefi\s+/i, "").replace(/^Nefi\s+/i, "");
  let capitulo = null;
  for (const parte of texto.split(",")) {
    const segmento = parte.trim();
    if (!segmento) continue;
    const dos = segmento.split(":");
    const cap = dos.length >= 2 ? Number(dos[0]) : capitulo;
    const rango = dos.length >= 2 ? dos[1] : dos[0];
    if (!Number.isInteger(cap) || cap === null) continue;
    const numeros = String(rango).split("-").map((n) => Number(n));
    if (!numeros.length || numeros.some((n) => !Number.isInteger(n))) continue;
    if (capitulo === null) capitulo = cap;
    const desde = numeros[0];
    const hasta = numeros[numeros.length - 1];
    for (let n = desde; n <= hasta; n++) {
      const clave = `${cap}:${n}`;
      if (existeVersiculo(clave) && !salida.includes(clave)) salida.push(clave);
    }
  }
  return salida;
}

// The verses that are unlocked when reading a reference: those that already
// were there and the new ones.
export function desbloquearVersiculos(ref, desbloqueados) {
  const lista = Array.isArray(desbloqueados) ? desbloqueados.slice() : [];
  for (const clave of parsearReferencia(ref)) {
    if (!lista.includes(clave)) lista.push(clave);
  }
  return lista;
}

// Whether the chosen verse answers the crisis.
export function acierta(ref, situacion) {
  if (!SITUACIONES[situacion] || !ref) return false;
  const temas = TEMAS[ref];
  return Array.isArray(temas) && temas.includes(situacion);
}

// The options of a crisis: the verse that answers it and two distractors
// from among those the player has already read.
//
// The order is always the same for the same verses (there is no chance in the
// game): the right answer does not always come out in the same place and the distractors
// are those that have a topic of their own, which are the most confusing.
export function opcionesParaCrisis(situacion, desbloqueados) {
  const datos = SITUACIONES[situacion];
  if (!datos) return [];
  const lista = Array.isArray(desbloqueados) ? desbloqueados : [];
  if (!lista.includes(datos.versiculo)) return [];
  const candidatos = lista.filter((clave) => clave !== datos.versiculo);
  const conTema = candidatos.filter((clave) => TEMAS[clave] && !TEMAS[clave].includes(situacion));
  const sinTema = candidatos.filter((clave) => !TEMAS[clave]);
  const distractores = conTema.concat(sinTema).slice(0, 2);
  const elegidas = [datos.versiculo].concat(distractores);
  // The right answer is placed in a spot that depends on the crisis: it never
  // always comes out first.
  const posicion = (situacion.length + datos.versiculo.length) % elegidas.length;
  const ordenadas = elegidas.slice(posicion).concat(elegidas.slice(0, posicion));
  return ordenadas.map((ref) => ({
    ref,
    texto: textoDeVersiculo(ref),
    referencia: referenciaDeVersiculo(ref),
    correcta: ref === datos.versiculo
  }));
}
