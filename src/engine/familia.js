// The family: the three virtues are not decorative numbers, they are the state
// of the household.
//
//  - high `obediencia`: the family follows you, waits for you and warns you.
//  - low `obediencia`: Laman and Lemuel get ahead of you and the world changes
//    without you.
//  - high `amor`: they tell you things (the hints and the warnings).
//  - low `amor`: nobody tells you anything.
//  - high `fe`: you know the verse by heart and the crisis calms by itself.
// The threshold from which a virtue counts as high.
export const UMBRAL_ALTO = 2;
// With high faith they give you a hint in the crisis; with very high faith the
// crisis calms by itself, because you know the verse by heart.
export const UMBRAL_PISTA = 3;
export const UMBRAL_FE = 8;

// How the family is right now, according to the three attributes.
export function estadoDeLaFamilia(estado) {
  const fe = (estado && estado.fe) || 0;
  const obediencia = (estado && estado.obediencia) || 0;
  const amor = (estado && estado.amor) || 0;
  return {
    fe,
    obediencia,
    amor,
    // The unity of the family: they follow you or they go off on their own.
    unidad: obediencia >= UMBRAL_ALTO,
    // Laman and Lemuel get ahead of you when obedience is hurt.
    seAdelantan: obediencia < UMBRAL_ALTO,
    // Nobody warns you of anything if love has cooled.
    teAvisa: amor >= UMBRAL_ALTO,
    // With high faith they give you a hint in the crisis.
    pistaEnCrisis: fe >= UMBRAL_PISTA,
    // With very high faith you know the verse: the crisis is settled without
    // choosing.
    rezaSinCrisis: fe >= UMBRAL_FE
  };
}

// Those who go ahead when the family does not listen to you.
export const SE_ADELANTAN = ["laman", "lemuel"];

// Whether this character goes ahead of you (because obedience is low).
export function seAdelanta(id, estado) {
  if (!SE_ADELANTAN.includes(id)) return false;
  return estadoDeLaFamilia(estado).seAdelantan;
}

// Whether the family warns you (the hints, the warnings).
export function teAvisan(estado) {
  return estadoDeLaFamilia(estado).teAvisa;
}

// Whether you can pray without a crisis.
export function rezaSinCrisis(estado) {
  return estadoDeLaFamilia(estado).rezaSinCrisis;
}

// The summary for the journal and the HUD.
export function resumenDeLaFamilia(estado) {
  const f = estadoDeLaFamilia(estado);
  const partes = [];
  partes.push(f.unidad ? "The family follows you." : f.seAdelantan ? "Laman and Lemuel have gone ahead." : "The family goes its own way.");
  partes.push(f.teAvisa ? "They warn you of what is happening." : "Nobody warns you of anything.");
  if (f.rezaSinCrisis) partes.push("You know the verses by heart.");
  return partes.join(" ");
}
