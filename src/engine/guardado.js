// Saving the game on this device.
//
// Each account has its own slot, so several people can
// play on the same device without stepping on each other. The old slot (the one the
// game used before accounts) is kept so it can be imported.

// This version has its own slots: the Spanish version (elcarloss/nefi-rpg)
// uses "nefi-rpg-v1" and "nefi-rpg-partida-", and both can be opened in the
// same browser. If they shared the keys, one version would overwrite the
// saved game of the other.
const CLAVE_LOCAL = "nefi-rpg-en-v1";
const PREFIJO = "nefi-rpg-en-partida-";

function memoria() {
  try {
    return typeof localStorage === "undefined" ? null : localStorage;
  } catch (e) {
    return null;
  }
}

export function casilla(cuenta) {
  return cuenta ? PREFIJO + cuenta : null;
}

// Returns the saved game. Without an account the old slot is read.
export function cargarGuardado(cuenta) {
  const mem = memoria();
  if (!mem) return null;
  try {
    const texto = mem.getItem(cuenta ? PREFIJO + cuenta : CLAVE_LOCAL);
    return texto ? JSON.parse(texto) : null;
  } catch (e) {
    return null;
  }
}

// Saves the game. Without an account nothing is saved: in guest mode the
// game is lost when the tab is closed.
export function guardar(datos, cuenta) {
  if (!cuenta) return false;
  const mem = memoria();
  if (!mem) return false;
  try {
    mem.setItem(PREFIJO + cuenta, JSON.stringify(datos));
    return true;
  } catch (e) {
    return false;
  }
}

export function borrarGuardado(cuenta) {
  const mem = memoria();
  if (!mem) return;
  try {
    mem.removeItem(cuenta ? PREFIJO + cuenta : CLAVE_LOCAL);
  } catch (e) {
    /* no storage */
  }
}

// The game from the old slot (no account) to import it when creating
// an account: if the player had already played, they do not lose their progress.
export function cargarGuardadoLocal() {
  return cargarGuardado(null);
}

export function borrarGuardadoLocal() {
  borrarGuardado(null);
}

export function listarCuentas() {
  const mem = memoria();
  if (!mem) return [];
  const cuentas = [];
  try {
    for (let i = 0; i < mem.length; i++) {
      const clave = mem.key(i);
      if (clave && clave.startsWith(PREFIJO)) cuentas.push(clave.slice(PREFIJO.length));
    }
  } catch (e) {
    return cuentas;
  }
  return cuentas.sort();
}
