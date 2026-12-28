// The cost of failing: if you fail a challenge or a labour, there is no free
// retry. You go back to the camp with something lost, and the retries are over.
//
// The costs come in order: first the food (one day less), then the faith (half
// of it), and if nothing is left, a brother leaves.
export const TIPOS_COSTE = ["comida", "fe", "hermano"];

// What can be lost with each cost.
export const DESCRIPCION_COSTE = {
  comida: "One day of food less: the packs are heavier.",
  fe: "Faith is hurt: half of it, and a doubtful heart.",
  hermano: "A brother has gone. He does not say where."
};

// Applies the first cost that can be paid and returns what has happened.
// The cost is applied only once per chapter: the same thing cannot be lost
// twenty times.
export function aplicarCoste(estado, capitulo) {
  if (!estado) return null;
  if (!Array.isArray(estado.penalizaciones)) estado.penalizaciones = [];
  const id = String(capitulo);
  if (estado.penalizaciones.includes(id)) return null;

  const recursos = estado.recursos || (estado.recursos = {});
  if ((recursos.comida || 0) > 0) {
    recursos.comida -= 1;
    estado.penalizaciones.push(id);
    return { tipo: "comida", texto: DESCRIPCION_COSTE.comida, cambios: ["comida"] };
  }
  const fe = estado.fe || 0;
  // Faith is only paid if there is plenty: that way it is not lost twice in a
  // row.
  if (fe >= 4) {
    estado.fe = Math.floor(fe / 2);
    estado.penalizaciones.push(id);
    return { tipo: "fe", texto: DESCRIPCION_COSTE.fe, cambios: ["fe"] };
  }
  // The last resort: a brother leaves. Only once in the whole game: a brother
  // leaving is a serious matter.
  if (!estado.perdioHermano) {
    estado.obediencia = Math.max(0, (estado.obediencia || 0) - 2);
    estado.perdioHermano = true;
    estado.penalizaciones.push(id);
    return { tipo: "hermano", texto: DESCRIPCION_COSTE.hermano, cambios: ["obediencia"] };
  }
  // There is nothing left to lose: you try again with no cost.
  return null;
}

// The text that corresponds to the player according to the cost.
export function textoDelCoste(coste) {
  if (!coste) return "";
  return coste.texto;
}
