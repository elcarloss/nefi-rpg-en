// Game accounts and cloud saving.
//
// The user's password never leaves the browser. Two keys are derived from it
// with PBKDF2-HMAC-SHA256: one to encrypt the game (AES-GCM) and another
// to prove to the server that we are us (the fingerprint). The server
// stores only the fingerprint and the encrypted text: it cannot read the game or
// know the password.
//
// The module works the same in the browser and in Node (the tests use it),
// which is why it does not touch the DOM and only uses the global WebCrypto.

// The API URL. On the site it is empty (the API is on the same origin);
// in the Android app it is set in the "nube" meta tag of index.html.
function baseNube() {
  try {
    if (typeof document !== "undefined" && document.querySelector) {
      const meta = document.querySelector('meta[name="nube"]');
      if (meta && meta.content) {
        const limpia = meta.content.trim().replace(/\/+$/, "");
        try {
          const url = new URL(limpia);
          if (typeof location !== "undefined" && url.origin === location.origin) return "";
          return url.href.replace(/\/+$/, "");
        } catch (e) {
          return limpia;
        }
      }
    }
  } catch (e) {
    /* no document: same origin */
  }
  return "";
}

export const BASE_NUBE = baseNube();
export const ITERACIONES = 600000;
// The session and the encryption keys have their own names: the Spanish
// version (elcarloss/nefi-rpg) uses "nefi-rpg-sesion-v1" and "nefi-rpg-clave-",
// and both versions can be open in the same browser.
export const CLAVE_SESION = "nefi-rpg-en-sesion-v1";
export const PREFIJO_CLAVE = "nefi-rpg-en-clave-";

// A user is 3 to 32 characters: letters, numbers, dot, hyphen or underscore.
// They are stored in lowercase so that "Nephi" and "nephi" are the same account.
const NOMBRE_RE = /^[a-z0-9._-]{3,32}$/;

export function normalizarUsuario(nombre) {
  return String(nombre === undefined || nombre === null ? "" : nombre).trim().toLowerCase();
}

export function usuarioValido(nombre) {
  return NOMBRE_RE.test(normalizarUsuario(nombre));
}

export function aleatorio(cantidad) {
  const bytes = new Uint8Array(cantidad);
  crypto.getRandomValues(bytes);
  return bytes;
}

export function aBase64(bytes) {
  let texto = "";
  for (let i = 0; i < bytes.length; i++) texto += String.fromCharCode(bytes[i]);
  return btoa(texto);
}

export function deBase64(texto) {
  const crudo = atob(texto);
  const bytes = new Uint8Array(crudo.length);
  for (let i = 0; i < crudo.length; i++) bytes[i] = crudo.charCodeAt(i);
  return bytes;
}

// Derives the two keys from the user's password and a random salt.
export async function derivarClaves(clave, salt, iteraciones = ITERACIONES) {
  const texto = new TextEncoder().encode(clave);
  const material = await crypto.subtle.importKey("raw", texto, "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", salt, iterations: iteraciones, hash: "SHA-256" },
    material,
    512
  );
  const bytes = new Uint8Array(bits);
  return { cifrado: bytes.slice(0, 32), autenticacion: bytes.slice(32, 64) };
}

async function claveAes(bytes) {
  return crypto.subtle.importKey("raw", bytes, { name: "AES-GCM" }, false, ["encrypt", "decrypt"]);
}

// The game is compressed before encrypting it: it goes from 16 KB to about 6 KB.
async function comprimir(bytes) {
  if (typeof CompressionStream === "undefined") return bytes;
  const flujo = new Blob([bytes]).stream().pipeThrough(new CompressionStream("gzip"));
  return new Uint8Array(await new Response(flujo).arrayBuffer());
}

async function descomprimir(bytes) {
  if (typeof DecompressionStream === "undefined") return bytes;
  // It is read chunk by chunk so that corrupted data gives a catchable error
  // and not a stray exception inside the promise.
  const flujo = new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip"));
  const lector = flujo.getReader();
  const trozos = [];
  let largo = 0;
  try {
    for (;;) {
      const { done, value } = await lector.read();
      if (done) break;
      trozos.push(value);
      largo += value.length;
    }
  } catch (e) {
    throw new Error("The saved data is not encrypted with this account.");
  }
  const salida = new Uint8Array(largo);
  let offset = 0;
  for (const trozo of trozos) {
    salida.set(trozo, offset);
    offset += trozo.length;
  }
  return salida;
}

export async function cifrarTexto(texto, claveCifrado) {
  const iv = aleatorio(12);
  const datos = await comprimir(new TextEncoder().encode(texto));
  const cifrado = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, await claveAes(claveCifrado), datos);
  return { v: 1, iv: aBase64(iv), datos: aBase64(new Uint8Array(cifrado)) };
}

export async function descifrarTexto(paquete, claveCifrado) {
  if (!paquete || typeof paquete.datos !== "string" || typeof paquete.iv !== "string") {
    throw new Error("The encrypted package is not valid.");
  }
  // First it is decrypted and then decompressed: the other way round, gunzip
  // receives the encrypted text and fails.
  const plano = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv: deBase64(paquete.iv) },
    await claveAes(claveCifrado),
    deBase64(paquete.datos)
  );
  const bytes = await descomprimir(new Uint8Array(plano));
  return new TextDecoder().decode(bytes);
}

// ---------- Session saved on this device ----------

function almacenamiento() {
  try {
    return typeof localStorage === "undefined" ? null : localStorage;
  } catch (e) {
    return null;
  }
}

// Each API keeps its session separate: entering the local panel does not overwrite the session
// of the game Worker even if both are opened on the same origin.
function claveSesion() {
  return CLAVE_SESION + (BASE_NUBE ? "|" + encodeURIComponent(BASE_NUBE) : "");
}

export function guardarSesion(info) {
  const mem = almacenamiento();
  if (!mem) return false;
  try {
    mem.setItem(claveSesion(), JSON.stringify({
      nombre: info.nombre,
      token: info.token,
      expira: info.expira || 0,
      api: BASE_NUBE
    }));
    return true;
  } catch (e) {
    return false;
  }
}

export function leerSesion() {
  const mem = almacenamiento();
  if (!mem) return null;
  try {
    const texto = mem.getItem(claveSesion());
    if (!texto) return null;
    const datos = JSON.parse(texto);
    if (!datos || typeof datos.nombre !== "string" || typeof datos.token !== "string") return null;
    // The session belongs to the API that issued it. An old session without
    // an origin, or issued by another server, is not reused here.
    if (typeof datos.api !== "string" || datos.api !== BASE_NUBE) return null;
    return datos;
  } catch (e) {
    return null;
  }
}

export function borrarSesion() {
  const mem = almacenamiento();
  if (!mem) return;
  try {
    mem.removeItem(claveSesion());
  } catch (e) {
    /* no storage */
  }
}

// Each API has its own encryption key: the Worker's and the local server's
// must not share a slot even if they are opened on the same origin.
function claveDeCifrado(nombre) {
  const servidor = BASE_NUBE ? encodeURIComponent(BASE_NUBE) + ":" : "";
  return PREFIJO_CLAVE + servidor + nombre;
}

// The encryption key stays on this device (like the local game):
// that way synchronization can continue on its own after reloading the page.
// The server never sees it.
export function guardarClaveLocal(nombre, bytes) {
  const mem = almacenamiento();
  if (!mem) return false;
  try {
    mem.setItem(claveDeCifrado(nombre), aBase64(bytes));
    return true;
  } catch (e) {
    return false;
  }
}

export function leerClaveLocal(nombre) {
  const mem = almacenamiento();
  if (!mem) return null;
  try {
    const texto = mem.getItem(claveDeCifrado(nombre));
    return texto ? deBase64(texto) : null;
  } catch (e) {
    return null;
  }
}

export function borrarClaveLocal(nombre) {
  const mem = almacenamiento();
  if (!mem) return;
  try {
    mem.removeItem(claveDeCifrado(nombre));
  } catch (e) {
    /* no storage */
  }
}

// ---------- API client ----------

export function crearCliente({ base = "" } = {}) {
  async function pedir(ruta, opciones) {
    let respuesta;
    try {
      respuesta = await fetch(base + ruta, opciones);
    } catch (e) {
      const fallo = new Error("Could not contact the server. Check your connection.");
      fallo.sinRed = true;
      throw fallo;
    }
    let cuerpo = null;
    try {
      cuerpo = await respuesta.json();
    } catch (e) {
      cuerpo = null;
    }
    if (!respuesta.ok) {
      const error = new Error((cuerpo && cuerpo.error) || ("Error " + respuesta.status));
      error.estado = respuesta.status;
      throw error;
    }
    return cuerpo;
  }

  const json = (cuerpo) => ({
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(cuerpo)
  });

  return {
    // Creates the account and returns the session already open: that way the player
    // does not have to type the password again.
    async registrar(nombre, clave) {
      const usuario = normalizarUsuario(nombre);
      if (!usuarioValido(usuario)) {
        throw new Error("The user must be 3 to 32 characters: letters, numbers, dot, hyphen or underscore.");
      }
      if (typeof clave !== "string" || clave.length < 4) {
        throw new Error("The password must be at least 4 characters.");
      }
      const salt = aleatorio(16);
      const claves = await derivarClaves(clave, salt);
      const cuerpo = await pedir("/api/registro", json({
        usuario,
        salt: aBase64(salt),
        iteraciones: ITERACIONES,
        huella: aBase64(claves.autenticacion)
      }));
      return { ...cuerpo, nombre: usuario, claves };
    },

    async entrar(nombre, clave) {
      const usuario = normalizarUsuario(nombre);
      if (!usuarioValido(usuario)) throw new Error("That user does not have a valid format.");
      if (typeof clave !== "string" || clave.length === 0) throw new Error("Enter the password.");
      // The salt is public: it is only used to derive the same key on any
      // device. With the salt and the password you get the fingerprint the server expects.
      const ficha = await pedir("/api/usuario/" + encodeURIComponent(usuario));
      const claves = await derivarClaves(clave, deBase64(ficha.salt), ficha.iteraciones || ITERACIONES);
      const cuerpo = await pedir("/api/sesion", json({
        usuario,
        huella: aBase64(claves.autenticacion)
      }));
      return { ...cuerpo, nombre: usuario, claves };
    },

    async progreso(token) {
      return pedir("/api/progreso", { headers: { Authorization: "Bearer " + token } });
    },

    // The game statistics: the server only gives them to calarcon's session.
    async estadisticas(token) {
      return pedir("/api/estadisticas", { headers: { Authorization: "Bearer " + token } });
    },

    async guardar(token, paquete) {
      return pedir("/api/progreso", {
        ...json(paquete),
        headers: { "Content-Type": "application/json", Authorization: "Bearer " + token }
      });
    },

    async borrar(token) {
      return pedir("/api/progreso", {
        method: "DELETE",
        headers: { Authorization: "Bearer " + token }
      });
    }
  };
}
