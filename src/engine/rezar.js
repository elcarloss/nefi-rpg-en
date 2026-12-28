// Praying: the central mechanic of the game. In a crisis the player chooses one
// of the verses they have already read; if the verse answers the crisis, faith
// rises and the crisis calms down; if not, the crisis strikes.
//
// Here lives the pure rule, with no interface: the crisis modules and the
// tests use it as is.
import { SITUACIONES, acierta } from "./versiculos.js";

export const FE_ACIERTO = 2;
export const FE_FALLO = -2;
export const FE_RENDICION = -1;
// Consulting the journal costs once per crisis, not every time it is opened.
export const COSTE_CONSULTA_FE = 1;

// Pray with a verse.
//
// It returns what happens: { acierto, fe, eco }. If the situation does not
// exist, or the verse is not among the ones read, nothing happens:
// { acierto: false, fe: 0, eco: null, invalido: true }.
export function rezar(desbloqueados, situacion, elegido) {
  if (!SITUACIONES[situacion]) return { acierto: false, fe: 0, eco: null, invalido: true };
  const lista = Array.isArray(desbloqueados) ? desbloqueados : [];
  if (!elegido || !lista.includes(elegido)) return { acierto: false, fe: 0, eco: null, invalido: true };
  if (acierta(elegido, situacion)) {
    return { acierto: true, fe: FE_ACIERTO, eco: SITUACIONES[situacion].eco };
  }
  return { acierto: false, fe: FE_FALLO, eco: null };
}

// Give up: do not pray and let the crisis strike.
export function rendirse() {
  return { acierto: false, fe: FE_RENDICION, eco: null, rendido: true };
}

// Consult the journal in the middle of a crisis: it costs faith, but it shows
// the verses you carry with you.
export function consultarDiario() {
  return { acierto: false, fe: -COSTE_CONSULTA_FE, eco: null, consultado: true };
}
