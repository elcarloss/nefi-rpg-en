// The country of every visitor of the statistics panel, from their IP.
//
// The IP is looked up in ipwho.is (https://ipwho.is/<ip>), which returns the
// country code. Only public IPs are queried: local and private ones never go
// anywhere and their cell is left empty. The server does not expose IPv6
// either (it labels them as "IPv6"), so those rows are not queried either.
//
// The free plan of ipwho.is limits the queries per day (those coming from a
// browser, by domain), so what has been queried is stored in this browser for
// a month: when the panel is refreshed only what is missing is asked for. If
// the service answers 429, querying stops for the time stated by Retry-After;
// if the browser does not let that header be read, for one hour.

const API = "https://ipwho.is/";
const ESPERA = 8000;              // milliseconds before giving up on a query
const A_LA_VEZ = 4;               // simultaneous queries at most
const CLAVE = "nefi-rpg-en:paises";  // where what has been queried is stored in this browser
const DIAS = 30;                  // how long a queried country lasts
const BLOQUEO_SIN_AVISO = 3600;   // wait, in seconds, when the Retry-After of a 429 cannot be read

// The IPv4 ranges that are not public: this network, the private ones
// (RFC 1918), loopback, link local, carrier grade NAT (RFC 6598),
// documentation, testing, multicast and reserved ones.
const RESERVADOS = [
  "0.0.0.0/8",
  "10.0.0.0/8",
  "100.64.0.0/10",
  "127.0.0.0/8",
  "169.254.0.0/16",
  "172.16.0.0/12",
  "192.0.0.0/24",
  "192.0.2.0/24",
  "192.88.99.0/24",
  "192.168.0.0/16",
  "198.18.0.0/15",
  "198.51.100.0/24",
  "203.0.113.0/24",
  "224.0.0.0/4",
  "240.0.0.0/4"
];

// The four octets of a well written IPv4, or null.
function octetos(texto) {
  const partes = String(texto === undefined || texto === null ? "" : texto).trim().split(".");
  if (partes.length !== 4) return null;
  const numeros = partes.map((parte) => (/^(0|[1-9]\d{0,2})$/.test(parte) ? Number(parte) : -1));
  return numeros.some((n) => n < 0 || n > 255) ? null : numeros;
}

function numeroDe(oct) {
  return oct[0] * 16777216 + oct[1] * 65536 + oct[2] * 256 + oct[3];
}

const RANGOS = RESERVADOS.map((cidr) => {
  const [base, bits] = cidr.split("/");
  const desde = numeroDe(octetos(base));
  return [desde, desde + 2 ** (32 - Number(bits)) - 1];
});

// True if the text is a public IPv4. Everything else (a local or private IP,
// the "IPv6" label, a dash, an empty text) returns false.
export function ipPublica(texto) {
  const oct = octetos(texto);
  if (!oct) return false;
  const numero = numeroDe(oct);
  return !RANGOS.some(([desde, hasta]) => numero >= desde && numero <= hasta);
}

// The server's visitor table, without the "Equipo" column and with an empty
// "País" column after the IP (the column keys stay in Spanish because they
// are the server's own). Returns a new table with the same shape that
// pintarTabla uses; the original one is not touched.
export function tablaVisitantes(tabla) {
  if (!tabla || !Array.isArray(tabla.claves)) return tabla;
  const equipo = tabla.claves.indexOf("equipo");
  const yaTienePais = tabla.claves.includes("pais");
  const titulos = [];
  const claves = [];
  const numericas = [];
  tabla.claves.forEach((clave, i) => {
    if (i === equipo) return;
    titulos.push(tabla.titulos[i]);
    claves.push(clave);
    numericas.push(tabla.numericas[i]);
    if (clave === "ip" && !yaTienePais) {
      titulos.push("Country");
      claves.push("pais");
      numericas.push(false);
    }
  });
  const filas = tabla.filas.map((fila) => {
    const nueva = {};
    for (const clave of claves) nueva[clave] = clave === "pais" && !yaTienePais ? "" : fila[clave];
    return nueva;
  });
  return { titulos, claves, numericas, filas, vacia: tabla.vacia };
}

// ---------- What has been queried ----------

// What is already known: IP -> [country code, date in milliseconds]. It lives
// in memory and is copied to localStorage; if the browser does not let it be
// stored, it stays only in memory. A query that fails is not stored, so that
// it can be retried.
let memoria = null;
let sucio = false;

function leer() {
  if (memoria) return memoria;
  memoria = { paises: new Map(), bloqueadoHasta: 0 };
  try {
    const guardado = JSON.parse(localStorage.getItem(CLAVE) || "null");
    if (guardado && typeof guardado === "object") {
      if (guardado.paises && typeof guardado.paises === "object") {
        for (const [ip, valor] of Object.entries(guardado.paises)) {
          if (ipPublica(ip) && Array.isArray(valor)) memoria.paises.set(ip, [String(valor[0] || ""), Number(valor[1]) || 0]);
        }
      }
      memoria.bloqueadoHasta = Number(guardado.bloqueadoHasta) || 0;
    }
  } catch (e) {
    // Without storage, or with data that cannot be read: start from scratch.
  }
  const vence = Date.now() - DIAS * 86400000;
  for (const [ip, [, fecha]] of memoria.paises) {
    if (!(fecha > vence)) {
      memoria.paises.delete(ip);
      sucio = true;
    }
  }
  return memoria;
}

function guardar() {
  if (!memoria || !sucio) return;
  const datos = { paises: {}, bloqueadoHasta: memoria.bloqueadoHasta };
  for (const [ip, [codigo, fecha]] of memoria.paises) datos.paises[ip] = [codigo, fecha];
  sucio = false;
  try {
    localStorage.setItem(CLAVE, JSON.stringify(datos));
  } catch (e) {
    // Could not save: the next time it will be queried again.
  }
}

// Queries the country of each IP. Returns { paises, fallidas, limite }: paises
// is a Map from IP to country code (with "" when it could not be found),
// fallidas the IPs that are still pending and limite the seconds left before
// ipwho.is accepts queries again (0 if there is no limit).
export async function consultarPaises(ips, opciones = {}) {
  const buscar = opciones.buscar || ((url, init) => fetch(url, init));
  const espera = opciones.espera || ESPERA;
  const ahora = opciones.ahora || (() => Date.now());
  const { paises } = leer();
  const textos = (ips || []).map((ip) => String(ip === undefined || ip === null ? "" : ip).trim());
  const publicas = [...new Set(textos)].filter(ipPublica);
  const pendientes = publicas.filter((ip) => !paises.has(ip));
  const fallidas = [];
  let limite = 0;
  for (let i = 0; i < pendientes.length; i += A_LA_VEZ) {
    if (memoria.bloqueadoHasta > ahora()) {
      fallidas.push(...pendientes.slice(i));
      break;
    }
    const tanda = pendientes.slice(i, i + A_LA_VEZ);
    const resultados = await Promise.all(tanda.map((ip) => consultar(ip, buscar, espera)));
    resultados.forEach((resultado, j) => {
      if (!resultado.respondida) fallidas.push(tanda[j]);
      if (resultado.espera > limite) limite = resultado.espera;
    });
    if (limite > 0) {
      memoria.bloqueadoHasta = ahora() + limite * 1000;
      sucio = true;
      fallidas.push(...pendientes.slice(i + tanda.length));
      break;
    }
  }
  guardar();
  const restante = memoria.bloqueadoHasta > ahora() ? Math.ceil((memoria.bloqueadoHasta - ahora()) / 1000) : 0;
  return {
    paises: new Map(publicas.map((ip) => [ip, (paises.get(ip) || [""])[0]])),
    fallidas,
    limite: restante
  };
}

async function consultar(ip, buscar, espera) {
  const control = new AbortController();
  const reloj = setTimeout(() => control.abort(), espera);
  try {
    const respuesta = await buscar(API + encodeURIComponent(ip), { signal: control.signal });
    if (respuesta.status === 429) {
      const aviso = respuesta.headers && typeof respuesta.headers.get === "function"
        ? Number(respuesta.headers.get("Retry-After"))
        : NaN;
      return { respondida: false, espera: Number.isFinite(aviso) && aviso > 0 ? aviso : BLOQUEO_SIN_AVISO };
    }
    if (!respuesta.ok) return { respondida: false, espera: 0 };
    const datos = await respuesta.json();
    const codigo = datos && datos.success === true ? String(datos.country_code || "").toUpperCase() : "";
    leer().paises.set(ip, [/^[A-Z]{2}$/.test(codigo) && codigo !== "XX" ? codigo : "", Date.now()]);
    sucio = true;
    return { respondida: true, espera: 0 };
  } catch (e) {
    return { respondida: false, espera: 0 };
  } finally {
    clearTimeout(reloj);
  }
}
