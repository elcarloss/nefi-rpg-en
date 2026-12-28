"""Client of the geolocation service.

Talks with the application that lives in ../geolocalizador (FastAPI) to store
the visits by IP and the positions that players share by hand. The service
stores the points and serves them in its own panel; this client only sends
and queries.

Where the address and the key come from:
  GEO_URL   the service address (http://127.0.0.1:8098 by default)
  GEO_KEY   the project key. If it is not in the environment, the one saved
            when the project was registered is read
            (../geolocalizador/data/<proyecto>.key)

If the service is not running or the key is not valid, the game does not
break: the request is reported in ultimo_error and it goes on as if nothing.
"""
import json
import os
import urllib.error
import urllib.request

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RUTA_CLAVE = os.path.join(os.path.dirname(RAIZ), "geolocalizador", "data", "nefi-rpg-en.key")
URL_POR_DEFECTO = "http://127.0.0.1:8098"
TIMEOUT = 6


def leer_clave():
    """The project key: the one from the environment or the one from the file.

    If GEO_KEY is set in the environment, it wins (even when empty: that way
    the geolocator can be turned off without deleting the file).
    """
    if "GEO_KEY" in os.environ:
        return os.environ["GEO_KEY"].strip()
    try:
        with open(RUTA_CLAVE, "r", encoding="utf-8") as archivo:
            return archivo.read().strip()
    except OSError:
        return ""


class Geo:
    """Client of the geolocation service."""

    def __init__(self, url=None, clave=None):
        self.url = (url or os.environ.get("GEO_URL") or URL_POR_DEFECTO).rstrip("/")
        self.clave = (leer_clave() if clave is None else clave).strip()
        self.ultimo_error = ""

    def configurado(self):
        """True if there is a project key to talk to the service."""
        return bool(self.clave)

    def _pedir(self, ruta, datos=None):
        """Asks the service. Returns the data, or None if something fails."""
        self.ultimo_error = ""
        if not self.clave:
            self.ultimo_error = "The geolocator has no project key."
            return None
        cabeceras = {"X-API-Key": self.clave, "Accept": "application/json"}
        cuerpo = None
        metodo = "GET"
        if datos is not None:
            cuerpo = json.dumps(datos).encode("utf-8")
            cabeceras["Content-Type"] = "application/json"
            metodo = "POST"
        peticion = urllib.request.Request(
            self.url + ruta, data=cuerpo, headers=cabeceras, method=metodo
        )
        try:
            with urllib.request.urlopen(peticion, timeout=TIMEOUT) as respuesta:
                return json.loads(respuesta.read().decode("utf-8"))
        except urllib.error.HTTPError as error:
            detalle = ""
            try:
                leido = json.loads(error.read().decode("utf-8"))
                detalle = str(leido.get("error", ""))
            except Exception:
                detalle = ""
            self.ultimo_error = detalle or (
                "The geolocator answered with an error (%d)." % error.code
            )
            return None
        except (urllib.error.URLError, OSError, ValueError):
            self.ultimo_error = "Could not contact the geolocator."
            return None

    def registrar_ip(self, visitante, ip):
        """Stores the visit of an IP. True if the service accepted it."""
        datos = self._pedir("/api/v1/visitors/ip", {
            "visitor_id": visitante,
            "ip": ip,
        })
        return bool(datos and datos.get("ok"))

    def registrar_gps(self, visitante, latitud, longitud, precision):
        """Stores the position the player shared. True if it was accepted."""
        datos = self._pedir("/api/v1/visitors/location", {
            "visitor_id": visitante,
            "consent": True,
            "latitude": latitud,
            "longitude": longitud,
            "accuracy_m": precision,
        })
        return bool(datos and datos.get("ok"))

    def visitantes(self, limite=500):
        """The stored points: each one with its place and its origin."""
        datos = self._pedir("/api/v1/visitors?limit=%d" % max(1, min(1000, int(limite))))
        if not datos or not isinstance(datos.get("visitors"), list):
            return []
        return datos["visitors"]
