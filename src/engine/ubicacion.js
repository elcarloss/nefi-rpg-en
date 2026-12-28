// Sharing the player's location: it is only asked for when they decide to.
//
// The module never throws errors: it returns { ok, mensaje } so that the game
// can notify calmly and go on. The position is given by the browser (GPS) and
// the server sends it along with the player's explicit consent.
//
// For the tests the three pieces can be changed: geolocalizar (asks
// the browser), enviar (sends the position) and sesion (the visit the
// player is in).

const ESPERA_MS = 12000;        // milliseconds waited for the position
const MAX_PRECISION = 100000;   // meters: beyond this it is not a real position

function mensajeDe(error) {
  const codigo = error && error.code;
  if (codigo === 1) return "You did not give permission to share the location.";
  if (codigo === 2) return "Could not find the location.";
  if (codigo === 3) return "Getting the location took too long.";
  return (error && error.message) || "Could not share the location.";
}

function decimal(valor) {
  if (typeof valor !== "number" || !isFinite(valor)) return null;
  return valor;
}

export function crearUbicacion({ geolocalizar, enviar, sesion } = {}) {
  let enCurso = false;

  function idSesion() {
    if (typeof sesion === "function") return String(sesion() || "");
    return String(sesion || "");
  }

  // The browser's position, as a promise.
  function pedirPosicion() {
    if (typeof geolocalizar === "function") return Promise.resolve(geolocalizar());
    return new Promise((resolver, rechazar) => {
      if (!navigator.geolocation) {
        rechazar(new Error("This browser does not know how to ask for the location."));
        return;
      }
      navigator.geolocation.getCurrentPosition(
        (posicion) => resolver({
          latitude: posicion.coords.latitude,
          longitude: posicion.coords.longitude,
          accuracy_m: posicion.coords.accuracy
        }),
        (error) => rechazar(new Error(mensajeDe(error))),
        { enableHighAccuracy: false, timeout: ESPERA_MS, maximumAge: 60000 }
      );
    });
  }

  // The coordinates must be real numbers and be within their range.
  function validar(posicion) {
    if (!posicion || typeof posicion !== "object") {
      return { ok: false, mensaje: "The location arrived empty." };
    }
    const latitud = decimal(posicion.latitude);
    const longitud = decimal(posicion.longitude);
    if (latitud === null || latitud < -90 || latitud > 90) {
      return { ok: false, mensaje: "The latitude is not valid." };
    }
    if (longitud === null || longitud < -180 || longitud > 180) {
      return { ok: false, mensaje: "The longitude is not valid." };
    }
    let precision = decimal(posicion.accuracy_m);
    if (precision === null || precision < 0) precision = 0;
    if (precision > MAX_PRECISION) precision = MAX_PRECISION;
    return {
      ok: true,
      datos: { latitude: latitud, longitude: longitud, accuracy_m: precision }
    };
  }

  // Sending to the server, with its time limit.
  async function mandar(datos, token) {
    const cuerpo = Object.assign(
      { consent: true, sesion: idSesion() },
      datos
    );
    if (typeof enviar === "function") {
      const respuesta = await enviar(cuerpo, token);
      if (respuesta === false) throw new Error("The server did not accept the location.");
      if (respuesta && typeof respuesta === "object") {
        if (respuesta.ok === false) {
          throw new Error(respuesta.mensaje || respuesta.error || "The server did not accept the location.");
        }
        return respuesta;
      }
      return { ok: true };
    }
    const control = new AbortController();
    const reloj = setTimeout(() => control.abort(), ESPERA_MS);
    try {
      const respuesta = await fetch("/api/ubicacion", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(cuerpo),
        signal: control.signal
      });
      const texto = await respuesta.text();
      let datosRespuesta = null;
      try {
        datosRespuesta = texto ? JSON.parse(texto) : null;
      } catch (e) {
        datosRespuesta = null;
      }
      if (!respuesta.ok) {
        const mensaje = datosRespuesta && (datosRespuesta.error || datosRespuesta.mensaje);
        throw new Error(mensaje || ("The server responded with an error (" + respuesta.status + ")."));
      }
      return datosRespuesta || { ok: true };
    } catch (e) {
      if (e && e.name === "AbortError") throw new Error("The server took too long.");
      throw e;
    } finally {
      clearTimeout(reloj);
    }
  }

  // Share the location. Returns { ok, mensaje } and never throws.
  async function compartir(token) {
    if (enCurso) {
      return { ok: false, mensaje: "The location is already being requested." };
    }
    enCurso = true;
    try {
      const posicion = await pedirPosicion();
      const revisado = validar(posicion);
      if (!revisado.ok) return { ok: false, mensaje: revisado.mensaje };
      const respuesta = await mandar(revisado.datos, token);
      return {
        ok: true,
        mensaje: (respuesta && respuesta.mensaje) || "Location shared."
      };
    } catch (e) {
      return {
        ok: false,
        mensaje: (e && e.message) || "Could not share the location."
      };
    } finally {
      enCurso = false;
    }
  }

  return {
    compartir,
    enCurso: () => enCurso
  };
}
