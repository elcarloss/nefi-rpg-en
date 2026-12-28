#!/usr/bin/env python3
"""Server of the game, without cache, with visit log.

Usage: python3 tools/servidor.py [port] [ip]

It always listens on 127.0.0.1 (this computer) and, besides that, on the private
IP of the local network, so that other computers can play. If an IP is passed,
it listens on it instead of the private one; with 0.0.0.0, on all interfaces.

The visitor's IP is taken from the CF-Connecting-IP header that Cloudflare sets
when the request comes from a trusted proxy: through the tunnel, the socket IP
is the one of cloudflared and not the player's. See REDES_PROXY.

In the visits only one IPv4 is reported: if the visitor arrives with IPv6 the
"IPv6" label is stored, and its real address stays apart, in "origen", only to
count visitors and apply the per-computer limits.

Own routes:
  POST /api/visita    registers the start, the heartbeats and the end of a visit
  GET  /estadisticas  visit panel (only from this computer)
  POST /api/borrar    empties the statistics (only from this computer)
  POST /api/ubicacion      stores the position the player shares by hand
  GET  /api/ubicaciones    the points of the map (only the calarcon session)

And the accounts API, which is the local mirror of the Cloudflare Worker's one
(cloud/src/index.js):
  POST   /api/registro          creates the account and opens the session
  GET    /api/usuario/<nombre>  the public salt of the user
  POST   /api/sesion             logs in with the password fingerprint
  GET    /api/progreso           the encrypted game of the user
  POST   /api/progreso           saves the encrypted game
  DELETE /api/progreso           deletes the game of the user
  GET    /api/estadisticas       the game statistics (only the calarcon session)

The visits are stored in visitas.json and the accounts in nube_local.json, in the
root of the project. Those files hold data of this computer: they are neither
served over HTTP nor versioned. The tests use other paths, with the variables
NEFI_VISITAS and NEFI_NUBE.
"""
import html
import hashlib
import http.server
import ipaddress
import json
import math
import os
import re
import secrets
import signal
import socket
import sys
import threading
import time
from functools import partial
from urllib.parse import unquote, urlsplit

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import geolocator

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ARCHIVO_VISITAS = os.environ.get("NEFI_VISITAS", os.path.join(RAIZ, "visitas.json"))
ARCHIVO_NUBE = os.environ.get("NEFI_NUBE", os.path.join(RAIZ, "nube_local.json"))

LATIDO_MAX = 60      # seconds that are added at most between two notices
CUERPO_MAX = 4096    # maximum bytes accepted in a POST
CUERPO_PARTIDA = 300000  # the encrypted game is bigger than a visit
SESIONES_RECIENTES = 100
ID_SESION = re.compile(r"^[A-Za-z0-9_-]{8,64}$")
# The visitor identifier in the geolocator: a random code, with no personal
# data, that the browser keeps in a cookie.
ID_VISITANTE = re.compile(r"^[A-Za-z0-9._:-]{8,128}$")
COOKIE_VISITANTE = "nefi_visitante"
EVENTOS = ("inicio", "latido", "pausa", "vuelve", "fin")
LOCALES = ("127.0.0.1", "::1")
ADMIN = "calarcon"   # the only user that can see the statistics
AGENTE_MAX = 120
# What is stored and shown instead of an IPv6 address.
ETIQUETA_IPV6 = "IPv6"

# When the game is published through the Cloudflare tunnel, the connection does
# not come from the visitor but from cloudflared: the socket IP is always the
# same. Cloudflare sends the visitor's real IP in the CF-Connecting-IP header,
# and it is only believed if the request comes from a trusted proxy: loopback
# and the Docker network where cloudflared usually runs. If it were always
# believed, any computer of the network could make up an IP to dirty the
# statistics or to skip the per-computer limits.
# The list is changed with the NEFI_PROXY_IPS variable (networks separated by commas).
def _redes_proxy():
    redes = []
    for texto in os.environ.get("NEFI_PROXY_IPS", "127.0.0.0/8,::1/128,172.17.0.0/16").split(","):
        texto = texto.strip()
        if not texto:
            continue
        try:
            redes.append(ipaddress.ip_network(texto, strict=False))
        except ValueError:
            print("NEFI_PROXY_IPS: %r is ignored, it is not a valid network" % texto,
                  file=sys.stderr, flush=True)
    return tuple(redes)


REDES_PROXY = _redes_proxy()


def _direccion(ip):
    """The IP as an ipaddress object, or None if it is not a valid IP.

    An IPv4 mapped into IPv6 (::ffff:127.0.0.1) is returned as IPv4.
    """
    try:
        direccion = ipaddress.ip_address(str(ip).strip())
    except ValueError:
        return None
    if direccion.version == 6 and direccion.ipv4_mapped:
        return direccion.ipv4_mapped
    return direccion


def ip_de_proxy(ip):
    """True if the connection comes from a trusted proxy (see REDES_PROXY)."""
    direccion = _direccion(ip)
    return direccion is not None and any(direccion in red for red in REDES_PROXY)


def ip_valida(texto):
    """The IP in normalized form, or None if the text is not an IP."""
    direccion = _direccion(texto)
    return None if direccion is None else str(direccion)


def ip_para_reporte(ip):
    """The IP that is stored and shown in the visits: IPv4 only.

    IPv6 addresses are no use to geolocate, so the ETIQUETA_IPV6 label is
stored instead. The real address is stored apart, in "origen", only to
count visitors and apply the per-computer limits.
    """
    direccion = _direccion(ip)
    if direccion is None:
        return ""
    return str(direccion) if direccion.version == 4 else ETIQUETA_IPV6


def ip_es_privada(ip):
    """True if the IP is from the local network (private or loopback)."""
    direccion = _direccion(ip)
    return direccion is not None and (direccion.is_private or direccion.is_loopback)


def ip_global(ip):
    """True if the IP is public: the only one that can be geolocated."""
    direccion = _direccion(ip)
    if direccion is None:
        return False
    if direccion.is_private or direccion.is_loopback or direccion.is_link_local:
        return False
    if direccion.is_multicast or direccion.is_reserved or direccion.is_unspecified:
        return False
    return bool(direccion.is_global)


def avisar_geo(geo, visitante, ip):
    """Sends a new visit to the geolocator, without waiting for an answer.

    Local and private IPs are not sent: they cannot be geolocated. The request
    goes in a separate thread so that the game does not wait.
    """
    if geo is None or not ip_global(ip):
        return False
    threading.Thread(target=geo.registrar_ip, args=(visitante, ip), daemon=True).start()
    return True


# The same limits and the same shapes as the Worker (cloud/src/index.js), so
# that what is tested locally is what happens in the cloud.
CUENTAS_POR_DIA = 200
CUENTAS_POR_EQUIPO = 5
FALLIDOS_POR_EQUIPO = 30
VISITAS_POR_EQUIPO = 2000
UBICACIONES_POR_EQUIPO = 50
SAL_RE = re.compile(r"^[A-Za-z0-9+/=]{20,40}$")
HUELLA_RE = re.compile(r"^[A-Za-z0-9+/=]{40,60}$")


def ip_privada():
    """IP of the local network: the one that would be used to go out to the internet.

    Connecting a UDP socket sends nothing; it only makes the system choose the
    route and return the source IP.
    """
    s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
    try:
        s.connect(("1.1.1.1", 80))
        ip = s.getsockname()[0]
    except OSError:
        return None
    finally:
        s.close()
    return None if ip.startswith("127.") else ip


class Nube:
    """Accounts and games: the local mirror of the Cloudflare Worker's API.

    It stores the same as the KV: the user record with its fingerprint and the
    already encrypted game. It serves to test the game on this computer
    without deploying anything to the internet.
    """

    def __init__(self, archivo):
        self.archivo = archivo
        self.bloqueo = threading.Lock()
        self.datos = {"usuarios": {}, "sesiones": {}, "progresos": {}, "contadores": {}}
        self._cargar()

    def _cargar(self):
        try:
            with open(self.archivo, "r", encoding="utf-8") as f:
                datos = json.load(f)
        except (OSError, ValueError):
            return
        if not isinstance(datos, dict):
            return
        for seccion in ("usuarios", "sesiones", "progresos", "contadores"):
            if isinstance(datos.get(seccion), dict):
                self.datos[seccion] = datos[seccion]

    def _guardar(self):
        try:
            with open(self.archivo, "w", encoding="utf-8") as f:
                json.dump(self.datos, f, ensure_ascii=False, indent=1)
        except OSError:
            pass

    # The counters go in the same file: they mimic the ones the KV carries.

    def contador(self, clave):
        with self.bloqueo:
            try:
                return int(self.datos["contadores"].get(clave, 0) or 0)
            except (TypeError, ValueError):
                return 0

    def sumar_contador(self, clave):
        with self.bloqueo:
            # The value is read here inside and not with contador(): the lock
            # cannot be taken twice in the same thread.
            try:
                total = int(self.datos["contadores"].get(clave, 0) or 0) + 1
            except (TypeError, ValueError):
                total = 1
            self.datos["contadores"][clave] = total
            self._guardar()
            return total

    def intento_fallido(self, ip, dia):
        """An attempt that does not work out: a repeated name, a wrong password."""
        return self.sumar_contador("fi:%s:%s" % (ip, dia)) > FALLIDOS_POR_EQUIPO

    def registrar(self, usuario, salt, iteraciones, huella):
        with self.bloqueo:
            if usuario in self.datos["usuarios"]:
                return None, "That user already exists"
            self.datos["usuarios"][usuario] = {
                "nombre": usuario,
                "salt": salt,
                "iteraciones": iteraciones,
                "huella": huella,
                "creado": time.time(),
            }
            self._guardar()
        return self.crear_sesion(usuario), None

    def usuario(self, nombre):
        with self.bloqueo:
            ficha = self.datos["usuarios"].get(nombre)
        return dict(ficha) if ficha else None

    def usuarios(self):
        # The list of accounts: name and registration date (in seconds).
        with self.bloqueo:
            return [
                {"nombre": nombre, "creado": ficha.get("creado") or 0}
                for nombre, ficha in self.datos["usuarios"].items()
            ]

    def crear_sesion(self, usuario):
        token = secrets.token_hex(24)
        expira = time.time() + 30 * 86400
        with self.bloqueo:
            self.datos["sesiones"][token] = {"usuario": usuario, "expira": expira}
            self._guardar()
        return {"token": token, "expira": expira * 1000}

    def sesion(self, token):
        with self.bloqueo:
            sesion = self.datos["sesiones"].get(token)
            if not sesion:
                return None
            if sesion["expira"] < time.time():
                del self.datos["sesiones"][token]
                return None
            return sesion["usuario"]

    def progreso(self, usuario):
        with self.bloqueo:
            dato = self.datos["progresos"].get(usuario)
        return dict(dato) if dato else None

    def guardar_progreso(self, usuario, iv, datos, actualizado):
        with self.bloqueo:
            self.datos["progresos"][usuario] = {
                "iv": iv,
                "datos": datos,
                "actualizado": actualizado,
            }
            self._guardar()

    def borrar_progreso(self, usuario):
        with self.bloqueo:
            self.datos["progresos"].pop(usuario, None)
            self._guardar()


class Visitas:
    """Visit sessions: in memory and stored in visitas.json."""

    def __init__(self, archivo):
        self.archivo = archivo
        self.temporal = os.path.join(os.path.dirname(archivo), "." + os.path.basename(archivo) + ".tmp")
        self.bloqueo = threading.Lock()
        self.sucio = False
        self.sesiones = {}
        self.pendientes = set()
        self._cargar()

    def _cargar(self):
        try:
            with open(self.archivo, "r", encoding="utf-8") as f:
                datos = json.load(f)
        except (OSError, ValueError):
            return
        if not isinstance(datos, dict) or not isinstance(datos.get("sesiones"), dict):
            return
        # The visits saved before only IPv4 was reported are converted when
        # they are loaded: the real address moves to "origen" and "ip" stays as
        # the IPv4 or as the label. If something changed, the file is written
        # again on the next save.
        cambio = False
        for sesion, s in datos["sesiones"].items():
            if not isinstance(sesion, str) or not ID_SESION.match(sesion) or not isinstance(s, dict):
                continue
            try:
                limpia = self._limpia(s)
            except (TypeError, ValueError, OverflowError):
                continue
            if "origen" not in s or limpia["ip"] != s.get("ip"):
                cambio = True
            self.sesiones[sesion] = limpia
        self.sucio = cambio

    @staticmethod
    def _limpia(s):
        """Returns the session with only the fields the panel uses."""
        def numero(valor):
            if isinstance(valor, bool) or not isinstance(valor, (int, float)):
                return 0
            return valor
        # "origen" is the real address (IPv4 or IPv6) and "ip" is what is
        # reported. The old visits have no "origen": their "ip" was the real
        # address.
        origen = str(s.get("origen") or s.get("ip", ""))[:45]
        origen = ip_valida(origen) or origen
        return {
            "ip": ip_para_reporte(origen),
            "origen": origen,
            "equipo": str(s.get("equipo", ""))[:120],
            "agente": str(s.get("agente", ""))[:300],
            "inicio": numero(s.get("inicio")),
            "ultimo": numero(s.get("ultimo")),
            "activo": numero(s.get("activo")),
            "capitulo": int(numero(s.get("capitulo"))),
            "usuario": str(s.get("usuario", ""))[:32],
            "pais": str(s.get("pais", ""))[:2],
        }

    def registrar(self, sesion, ip, agente, evento, capitulo, visible, usuario="", pais=""):
        """Creates the session or updates it. Returns True if it is new.

        ip is the real address of the visitor: it is stored in "origen" and
        what is reported is its IPv4, or the label if it is IPv6.
        """
        ahora = time.time()
        with self.bloqueo:
            s = self.sesiones.get(sesion)
            nueva = s is None
            if nueva:
                s = {
                    "ip": ip_para_reporte(ip),
                    "origen": ip,
                    "equipo": "",
                    "agente": agente[:300],
                    "inicio": ahora,
                    "ultimo": ahora,
                    "activo": 0,
                    "capitulo": 0,
                    "usuario": usuario,
                    "pais": pais,
                }
                self.sesiones[sesion] = s
            else:
                # The time is counted between notices, with a limit: if the
                # player was away, the whole absence is not added.
                hueco = max(ahora - s["ultimo"], 0)
                if evento in ("latido", "fin") and visible:
                    s["activo"] += min(hueco, LATIDO_MAX)
                s["ultimo"] = ahora
                # The IP and the country are updated on every notice: a phone
                # can change network in the middle of the game.
                s["ip"] = ip_para_reporte(ip)
                s["origen"] = ip
                if pais:
                    s["pais"] = pais
                # Without a session the user that was already there is not
                # erased: the player may have logged out in the middle of the game.
                if usuario:
                    s["usuario"] = usuario
            if capitulo > s["capitulo"]:
                s["capitulo"] = capitulo
            self.sucio = True
            # Only the name of the computers of the local network is looked
            # up: a public IP has no name to show, and the query would be made
            # to the provider's DNS with the visitor's IP.
            if not s["equipo"] and ip not in self.pendientes and ip_es_privada(ip):
                self.pendientes.add(ip)
                threading.Thread(target=self._resolver, args=(ip,), daemon=True).start()
        return nueva

    def _resolver(self, ip):
        """Looks up the name of the computer in the network (reverse DNS), without blocking."""
        try:
            nombre = socket.gethostbyaddr(ip)[0]
        except OSError:
            return
        with self.bloqueo:
            for s in self.sesiones.values():
                if s["origen"] == ip and not s["equipo"]:
                    s["equipo"] = nombre[:120]
            self.sucio = True

    def guardar(self):
        """Writes the file atomically, and only if something changed."""
        with self.bloqueo:
            if not self.sucio:
                return
            datos = {"version": 1, "sesiones": self.sesiones}
            self.sucio = False
        try:
            with open(self.temporal, "w", encoding="utf-8") as f:
                json.dump(datos, f, ensure_ascii=False)
            os.chmod(self.temporal, 0o600)
            os.replace(self.temporal, self.archivo)
        except OSError as e:
            print("The visits could not be saved: %s" % e, file=sys.stderr, flush=True)
            with self.bloqueo:
                self.sucio = True

    def listar(self):
        with self.bloqueo:
            return [dict(s) for s in self.sesiones.values()]

    def borrar(self):
        with self.bloqueo:
            self.sesiones.clear()
            self.sucio = True
        self.guardar()

    def hilo_guardado(self):
        while True:
            time.sleep(5)
            self.guardar()


# ---------- Statistics panel ----------

def duracion(segundos):
    s = int(max(segundos, 0))
    h, resto = divmod(s, 3600)
    m, s = divmod(resto, 60)
    if h:
        return "%d h %02d min" % (h, m)
    if m:
        return "%d min %02d s" % (m, s)
    return "%d s" % s


def fecha(marca):
    if not marca:
        return "—"
    return time.strftime("%d/%m/%Y %H:%M", time.localtime(marca))


# A number from the stored data: whatever is not a finite number counts as 0.
def numero(valor):
    if isinstance(valor, bool) or not isinstance(valor, (int, float)) or not math.isfinite(valor):
        return 0
    return valor if valor > 0 else 0


def decimal(valor):
    """A number from the ones that arrive: None if it is not a real number."""
    if isinstance(valor, bool) or not isinstance(valor, (int, float)):
        return None
    if not math.isfinite(valor):
        return None
    return float(valor)


# A visit with the same units the Worker sends: milliseconds and seconds.
def visita_de(s):
    return {
        "inicio": int(round(numero(s.get("inicio")) * 1000)),
        "ultimo": int(round(numero(s.get("ultimo")) * 1000)),
        "tiempo": int(round(numero(s.get("activo")))),
        "capitulo": int(numero(s.get("capitulo"))),
        "ip": str(s.get("ip", ""))[:45],
        "pais": str(s.get("pais", ""))[:2],
        "usuario": str(s.get("usuario", ""))[:32],
        "agente": str(s.get("agente", ""))[:AGENTE_MAX],
    }


# The summary, the rows per user, the rows per IP and the recent sessions.
# It is the same calculation the Worker does (cloud/src/index.js), so that the
# game panel sees the same data with one server or with the other.
def resumir_visitas(sesiones, registrados):
    visitas = [visita_de(s) for s in sesiones]
    ips = {}
    por_usuario = {}
    tiempo = 0
    for v in visitas:
        tiempo += v["tiempo"]
        ip = v["ip"] or "desconocida"
        fila = ips.get(ip)
        if fila is None:
            fila = ips[ip] = {
                "ip": ip,
                "pais": "",
                "agente": "",
                "visitas": 0,
                "tiempo": 0,
                "ultimo": 0,
                "usuarios": [],
            }
        fila["visitas"] += 1
        fila["tiempo"] += v["tiempo"]
        if v["ultimo"] >= fila["ultimo"]:
            fila["ultimo"] = v["ultimo"]
            if v["agente"]:
                fila["agente"] = v["agente"]
        if v["pais"] and not fila["pais"]:
            fila["pais"] = v["pais"]
        usuario = v["usuario"]
        if not usuario:
            continue
        if usuario not in fila["usuarios"]:
            fila["usuarios"].append(usuario)
        u = por_usuario.get(usuario)
        if u is None:
            u = por_usuario[usuario] = {
                "nombre": usuario,
                "creado": 0,
                "visitas": 0,
                "tiempo": 0,
                "ultimo": 0,
                "ips": [],
            }
        u["visitas"] += 1
        u["tiempo"] += v["tiempo"]
        u["ultimo"] = max(u["ultimo"], v["ultimo"])
        if ip not in u["ips"]:
            u["ips"].append(ip)

    usuarios = []
    vistos = set()
    for r in registrados:
        vistos.add(r["nombre"])
        u = dict(por_usuario.get(r["nombre"]) or {"visitas": 0, "tiempo": 0, "ultimo": 0, "ips": []})
        u["nombre"] = r["nombre"]
        u["creado"] = int(round(numero(r.get("creado")) * 1000))
        usuarios.append(u)
    # A user that appears in the visits and not in the list is also counted.
    for nombre, u in por_usuario.items():
        if nombre not in vistos:
            usuarios.append(u)

    usuarios.sort(key=lambda u: (-u["ultimo"], u["nombre"]))
    # A geolocator per IP would be hooked here: each row already brings the
    # address and the country; it would be enough to add city, latitude and
    # longitude.
    lista_ips = sorted(ips.values(), key=lambda f: -f["ultimo"])
    recientes = sorted(visitas, key=lambda v: -v["inicio"])[:SESIONES_RECIENTES]
    return {
        "resumen": {
            "visitas": len(visitas),
            "visitantes": len(ips),
            "usuarios": len(usuarios),
            "tiempo": tiempo,
            "media": int(round(tiempo / len(visitas))) if visitas else 0,
        },
        "usuarios": usuarios,
        "ips": lista_ips,
        "sesiones": recientes,
    }


def navegador(agente):
    """Short name of the browser and of the system, from the User-Agent."""
    a = agente or ""

    def version(patron):
        m = re.search(patron, a)
        return m.group(1) if m else ""

    if "Edg/" in a:
        nombre = "Edge " + version(r"Edg/(\d+)")
    elif "OPR/" in a:
        nombre = "Opera " + version(r"OPR/(\d+)")
    elif "Firefox/" in a or "FxiOS/" in a:
        nombre = "Firefox " + (version(r"Firefox/(\d+)") or version(r"FxiOS/(\d+)"))
    elif "Chrome/" in a or "CriOS/" in a:
        nombre = "Chrome " + (version(r"Chrome/(\d+)") or version(r"CriOS/(\d+)"))
    elif "Safari/" in a and "Version/" in a:
        nombre = "Safari " + version(r"Version/(\d+)")
    else:
        nombre = "Other" if a else "—"

    if "Windows" in a:
        sistema = "Windows"
    elif "Android" in a:
        sistema = "Android"
    elif "iPhone" in a or "iPad" in a:
        sistema = "iOS"
    elif "Mac OS X" in a:
        sistema = "macOS"
    elif "CrOS" in a:
        sistema = "Chrome OS"
    elif "Linux" in a:
        sistema = "Linux"
    else:
        sistema = ""
    return (nombre + " · " + sistema).strip(" ·")


def pagina_estadisticas(sesiones, borradas=False):
    """HTML of the panel: summary, visitors and recent sessions."""
    e = html.escape
    visitantes = {}
    for s in sesiones:
        # It is grouped by the real address ("origen") and not by the reported
        # IP: that way the visitors that arrive with IPv6 do not all count as one.
        origen = s.get("origen") or s["ip"]
        v = visitantes.get(origen)
        if v is None:
            v = visitantes[origen] = {
                "ip": s["ip"],
                "origen": origen,
                "equipo": s["equipo"],
                "agente": s["agente"],
                "visitas": 0,
                "activo": 0,
                "ultimo": s["ultimo"],
                "capitulo": s["capitulo"],
            }
        v["visitas"] += 1
        v["activo"] += s["activo"]
        v["capitulo"] = max(v["capitulo"], s["capitulo"])
        if not v["equipo"] and s["equipo"]:
            v["equipo"] = s["equipo"]
        if s["ultimo"] >= v["ultimo"]:
            v["ultimo"] = s["ultimo"]
            v["agente"] = s["agente"]

    total = sum(v["activo"] for v in visitantes.values())
    media = total / len(sesiones) if sesiones else 0
    ordenados = sorted(visitantes.values(), key=lambda v: v["ultimo"], reverse=True)
    recientes = sorted(sesiones, key=lambda s: s["inicio"], reverse=True)[:SESIONES_RECIENTES]

    def equipo_de(v):
        if v["equipo"]:
            return v["equipo"]
        return "this computer" if v["origen"] in LOCALES else "—"

    def capitulo_de(n):
        return str(n) if n else "—"

    filas_visitantes = "".join(
        f"<tr><td>{e(equipo_de(v))}</td><td>{e(v['ip'])}</td>"
        f"<td title=\"{e(v['agente'])}\">{e(navegador(v['agente']))}</td>"
        f"<td class=\"num\">{v['visitas']}</td>"
        f"<td class=\"num\">{e(duracion(v['activo']))}</td>"
        f"<td class=\"num\">{capitulo_de(v['capitulo'])}</td>"
        f"<td class=\"num\">{e(fecha(v['ultimo']))}</td></tr>"
        for v in ordenados
    ) or '<tr><td class="vacio" colspan="7">There are no registered visits yet.</td></tr>'

    filas_sesiones = "".join(
        f"<tr><td>{e(fecha(s['inicio']))}</td>"
        f"<td class=\"num\">{e(duracion(s['activo']))}</td>"
        f"<td class=\"num\">{capitulo_de(s['capitulo'])}</td>"
        f"<td>{e(s['equipo'] or s['ip'])}</td>"
        f"<td>{e(navegador(s['agente']))}</td></tr>"
        for s in recientes
    ) or '<tr><td class="vacio" colspan="5">There are no registered visits yet.</td></tr>'

    aviso = '<p class="aviso">Statistics cleared.</p>' if borradas else ""

    return f"""<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Visit statistics — The Journey of Nephi</title>
<style>
:root {{ --oro: #e6b85c; --texto: #f6eedc; --tenue: #cbbd9f; --fondo: rgba(22, 16, 10, 0.84); }}
* {{ box-sizing: border-box; }}
body {{ margin: 0; background: #0d0a07; color: var(--texto);
  font-family: "Segoe UI", system-ui, -apple-system, "Helvetica Neue", Arial, sans-serif; }}
main {{ max-width: 1100px; margin: 0 auto; padding: 28px 20px 60px; }}
h1 {{ font-family: Georgia, serif; font-size: 2rem; margin: 0 0 4px; }}
h2 {{ font-size: 0.95rem; color: var(--oro); letter-spacing: 0.12em; text-transform: uppercase; margin: 30px 0 10px; }}
.sub {{ color: var(--tenue); margin: 0 0 22px; }}
.tarjetas {{ display: grid; grid-template-columns: repeat(auto-fit, minmax(170px, 1fr)); gap: 12px; }}
.tarjeta {{ background: var(--fondo); border: 1px solid rgba(230, 184, 92, 0.35); border-radius: 10px; padding: 14px 16px; }}
.tarjeta .etq {{ color: var(--tenue); font-size: 0.78rem; letter-spacing: 0.12em; text-transform: uppercase; }}
.tarjeta .valor {{ font-size: 1.6rem; color: var(--oro); margin-top: 4px; }}
.tabla {{ overflow-x: auto; }}
table {{ width: 100%; border-collapse: collapse; background: var(--fondo);
  border: 1px solid rgba(230, 184, 92, 0.25); border-radius: 10px; }}
th, td {{ text-align: left; padding: 9px 12px; border-bottom: 1px solid rgba(230, 184, 92, 0.14);
  font-size: 0.92rem; vertical-align: top; }}
th {{ color: var(--oro); font-size: 0.78rem; letter-spacing: 0.1em; text-transform: uppercase; }}
tr:last-child td {{ border-bottom: none; }}
.num {{ text-align: right; white-space: nowrap; }}
.vacio {{ color: var(--tenue); }}
.aviso {{ background: rgba(143, 209, 158, 0.14); border: 1px solid rgba(143, 209, 158, 0.5);
  border-radius: 10px; padding: 10px 14px; margin: 0 0 18px; }}
button {{ background: var(--fondo); color: var(--texto); border: 1px solid rgba(230, 184, 92, 0.45);
  border-radius: 10px; padding: 10px 16px; font-size: 0.95rem; cursor: pointer; }}
button:hover {{ border-color: var(--oro); }}
a {{ color: var(--oro); }}
.pie {{ margin-top: 28px; display: flex; gap: 18px; align-items: center; flex-wrap: wrap; }}
.nota {{ color: var(--tenue); font-size: 0.82rem; margin-top: 14px; }}
</style>
</head>
<body>
<main>
<h1>Visit statistics</h1>
<p class="sub">The Journey of Nephi · this panel is only seen from the computer where the server runs</p>
{aviso}
<section class="tarjetas">
  <div class="tarjeta"><div class="etq">Visits</div><div class="valor">{len(sesiones)}</div></div>
  <div class="tarjeta"><div class="etq">Visitors</div><div class="valor">{len(visitantes)}</div></div>
  <div class="tarjeta"><div class="etq">Total time</div><div class="valor">{e(duracion(total))}</div></div>
  <div class="tarjeta"><div class="etq">Average duration</div><div class="valor">{e(duracion(media))}</div></div>
</section>

<h2>Visitors</h2>
<div class="tabla"><table>
<thead><tr><th>Computer</th><th>IP</th><th>Browser</th><th class="num">Visits</th><th class="num">Time</th><th class="num">Chapter</th><th class="num">Last time</th></tr></thead>
<tbody>{filas_visitantes}</tbody>
</table></div>

<h2>Recent sessions</h2>
<div class="tabla"><table>
<thead><tr><th>Start</th><th class="num">Duration</th><th class="num">Chapter</th><th>Computer or IP</th><th>Browser</th></tr></thead>
<tbody>{filas_sesiones}</tbody>
</table></div>
<p class="nota">The {SESIONES_RECIENTES} most recent sessions are shown. The time only counts while the tab is in view.</p>

<div class="pie">
  <a href="/">Back to the game</a>
  <form method="post" action="/api/borrar" onsubmit="return confirm('Clear all the statistics? It cannot be undone.')">
    <button type="submit">Clear statistics</button>
  </form>
</div>
</main>
</body>
</html>
"""


# ---------- HTTP server ----------

class Manejador(http.server.SimpleHTTPRequestHandler):
    """Serves the game and its own routes. It does not serve hidden files nor data."""

    visitas = None
    hosts_validos = frozenset()
    geo = None
    _cookie = None

    def end_headers(self):
        self.send_header("Cache-Control", "no-store, must-revalidate")
        self.send_header("Pragma", "no-cache")
        self.send_header("Expires", "0")
        self.send_header("X-Content-Type-Options", "nosniff")
        if self._cookie:
            self.send_header("Set-Cookie", self._cookie)
        super().end_headers()

    def log_message(self, formato, *args):
        pass

    # --- utilities ---

    def responder(self, codigo, tipo, cuerpo="", cabeceras=()):
        datos = cuerpo.encode("utf-8")
        self.send_response(codigo)
        self.send_header("Content-Type", tipo)
        if codigo != 204:
            self.send_header("Content-Length", str(len(datos)))
        for nombre, valor in cabeceras:
            self.send_header(nombre, valor)
        self.end_headers()
        if codigo != 204 and self.command != "HEAD":
            self.wfile.write(datos)

    def texto(self, codigo, mensaje):
        self.responder(codigo, "text/plain; charset=utf-8", mensaje)

    def host_valido(self):
        """Only requests aimed at this machine are accepted.

        That way a page on the internet cannot reach the panel or the game by
        hanging a domain name that points at this IP.
        """
        host = (self.headers.get("Host") or "").strip().lower()
        if not host:
            return True
        if host.startswith("["):
            host = host.split("]")[0] + "]"
        else:
            host = host.split(":")[0]
        return host in self.hosts_validos

    def ip_cliente(self):
        """The IP of whoever made the request.

        Behind the Cloudflare tunnel the connection arrives from cloudflared, so
        the socket IP does not say who the visitor is: the CF-Connecting-IP
        header that Cloudflare sets is used, and only if the request comes from
        a trusted proxy (see REDES_PROXY).

        It returns the real address, be it IPv4 or IPv6. What is stored and
        shown in the visits comes from ip_para_reporte().
        """
        par = ip_valida(self.client_address[0]) or self.client_address[0]
        if not ip_de_proxy(par):
            return par
        valor = self.headers.get("CF-Connecting-IP")
        if not valor:
            # Other proxies leave the IP at the end of X-Forwarded-For; what
            # comes before was put by the client and is not trustworthy.
            reenviadas = self.headers.get("X-Forwarded-For") or ""
            valor = reenviadas.split(",")[-1]
        return ip_valida(valor) or par

    def es_local(self):
        return self.client_address[0] in LOCALES

    def es_local_sin_tunel(self):
        """True if the request comes from this computer and not from the Cloudflare tunnel.

        The tunnel enters from this same machine, so by the address it cannot
        be known where it comes from: it is looked at whether it brings the
        headers that Cloudflare sets. A browser from here can fake them, but
        with that it can only take away the access, never give it.
        """
        if self.headers.get("CF-Ray") or self.headers.get("CF-Connecting-IP"):
            return False
        return self.client_address[0] in LOCALES

    def pais_de(self):
        # The country that Cloudflare gives with every request, if it arrives through the tunnel.
        if self.client_address[0] not in LOCALES:
            return ""
        codigo = (self.headers.get("CF-IPCountry") or "").strip().upper()
        return codigo if re.match(r"^[A-Z]{2}$", codigo) and codigo != "XX" else ""

    def mismo_origen(self):
        """Stops a foreign page from clearing the statistics from the browser."""
        sitio = self.headers.get("Sec-Fetch-Site")
        if sitio is not None and sitio != "same-origin":
            return False
        origen = self.headers.get("Origin")
        if origen is not None:
            host = urlsplit(origen).hostname
            if host is None or host.lower() not in self.hosts_validos:
                return False
        return True

    def ruta_oculta(self, ruta):
        """Routes that are not served: hidden files, tools/ and visitas.json."""
        partes = [p for p in unquote(ruta).split("/") if p not in ("", ".")]
        if any(p.startswith(".") for p in partes):
            return True
        if partes and partes[0] in ("tools", "visitas.json", "nube_local.json"):
            return True
        return False

    def leer_json(self, maximo=CUERPO_MAX):
        try:
            largo = int(self.headers.get("Content-Length"))
        except (TypeError, ValueError):
            return None
        if largo < 0 or largo > maximo:
            return None
        try:
            return json.loads(self.rfile.read(largo).decode("utf-8"))
        except (OSError, ValueError, UnicodeDecodeError):
            return None

    # --- requests ---

    def do_GET(self):
        self._atender(True)

    def do_HEAD(self):
        self._atender(False)

    def _atender(self, escritura):
        if not self.host_valido():
            return self.texto(403, "Host not allowed\n")
        ruta = urlsplit(self.path).path
        if ruta == "/estadisticas":
            return self._panel()
        if ruta.startswith("/api/usuario/"):
            return self._ver_usuario(ruta)
        if ruta == "/api/progreso":
            return self._leer_progreso()
        if ruta == "/api/estadisticas":
            return self._estadisticas()
        if ruta == "/api/ubicaciones":
            return self._ubicaciones()
        if ruta.startswith("/api/") or self.ruta_oculta(ruta):
            return self.texto(404, "Not found\n")
        if escritura:
            return super().do_GET()
        return super().do_HEAD()

    def _obtener_usuario_remoto(self):
        """Tries to get the username from the Bearer token of the session."""
        auth = self.headers.get("Authorization", "")
        if not auth.startswith("Bearer "):
            return None
        token = auth[len("Bearer "):].strip()
        try:
            return self.nube.sesion(token)
        except Exception:
            return None

    def _es_admin_calarcon_remoto(self):
        """Returns True if the current session belongs to the calarcon user."""
        usuario = self._obtener_usuario_remoto()
        return usuario is not None and usuario.lower() == "calarcon"

    def _panel(self):
        if not self.es_local() and not self._es_admin_calarcon_remoto():
            return self.texto(
                403,
                "The statistics are only seen from this computer.\n"
                "Open http://127.0.0.1:%d/estadisticas on the computer where the server runs.\n"
                % self.server.server_address[1],
            )
        borradas = "borradas=1" in urlsplit(self.path).query
        pagina = pagina_estadisticas(self.visitas.listar(), borradas)
        self.responder(
            200,
            "text/html; charset=utf-8",
            pagina,
            [("X-Frame-Options", "DENY"), ("Content-Security-Policy", "frame-ancestors 'none'")],
        )

    def do_POST(self):
        if not self.host_valido():
            return self.texto(403, "Host not allowed\n")
        ruta = urlsplit(self.path).path
        if ruta == "/api/visita":
            return self._registrar_visita()
        if ruta == "/api/borrar":
            return self._borrar_visitas()
        if ruta == "/api/registro":
            return self._registrar_cuenta()
        if ruta == "/api/sesion":
            return self._entrar()
        if ruta == "/api/progreso":
            return self._guardar_progreso()
        if ruta == "/api/ubicacion":
            return self._ubicacion()
        self.texto(404, "Not found\n")

    def do_OPTIONS(self):
        self.send_response(204)
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, DELETE, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type, Authorization")
        self.send_header("Access-Control-Max-Age", "86400")
        self.send_header("Content-Length", "0")
        self.end_headers()

    def do_DELETE(self):
        if not self.host_valido():
            return self.texto(403, "Host not allowed\n")
        ruta = urlsplit(self.path).path
        if ruta == "/api/progreso":
            return self._borrar_progreso()
        self.texto(404, "Not found\n")

    # --- API de cuentas ---

    def _json(self, codigo, datos):
        cuerpo = json.dumps(datos, ensure_ascii=False).encode("utf-8")
        self.send_response(codigo)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(cuerpo)))
        # The Android app loads the game from its own origin.
        self.send_header("Access-Control-Allow-Origin", "*")
        self.end_headers()
        if self.command != "HEAD":
            self.wfile.write(cuerpo)

    def _error_json(self, mensaje, codigo=400):
        self._json(codigo, {"error": mensaje})

    def _registrar_cuenta(self):
        datos = self.leer_json(CUERPO_PARTIDA)
        if not isinstance(datos, dict):
            return self._error_json("Invalid data")
        usuario = str(datos.get("usuario") or "").lower()
        sal = datos.get("salt")
        huella = datos.get("huella")
        iteraciones = datos.get("iteraciones")
        if not re.match(r"^[a-z0-9._-]{3,32}$", usuario):
            return self._error_json("That user is not valid")
        if not isinstance(sal, str) or not SAL_RE.match(sal):
            return self._error_json("Invalid salt")
        if not isinstance(huella, str) or not HUELLA_RE.match(huella):
            return self._error_json("Invalid fingerprint")
        if not isinstance(iteraciones, int) or not 10000 <= iteraciones <= 2000000:
            return self._error_json("Invalid iterations")

        ip = self.ip_cliente()
        dia = time.strftime("%Y-%m-%d")

        # A name that already exists is not a new account: it does not use up
        # the account quota, it only counts as a failed attempt.
        if self.nube.usuario(usuario):
            if self.nube.intento_fallido(ip, dia):
                return self._error_json(
                    "Too many failed attempts from this computer. Try again later.", 429
                )
            return self._error_json("That user already exists", 409)

        # The limits are checked before creating, and the counters only go up
        # when the account really exists.
        if self.nube.contador("n:" + dia) >= CUENTAS_POR_DIA:
            return self._error_json(
                "Too many accounts have been created today. Try tomorrow.", 429
            )
        if self.nube.contador("rl:%s:%s" % (ip, dia)) >= CUENTAS_POR_EQUIPO:
            return self._error_json(
                "Too many accounts from this computer. Try again later.", 429
            )

        sesion, problema = self.nube.registrar(usuario, sal, iteraciones, huella)
        if problema:
            return self._error_json(problema, 409)
        self.nube.sumar_contador("n:" + dia)
        self.nube.sumar_contador("rl:%s:%s" % (ip, dia))
        self._json(200, sesion)

    def _ver_usuario(self, ruta):
        nombre = unquote(ruta[len("/api/usuario/"):]).lower()
        if not re.match(r"^[a-z0-9._-]{3,32}$", nombre):
            return self._error_json("That user does not exist", 404)
        ficha = self.nube.usuario(nombre)
        if not ficha:
            return self._error_json("That user does not exist", 404)
        self._json(200, {
            "usuario": nombre,
            "salt": ficha["salt"],
            "iteraciones": ficha["iteraciones"],
        })

    def _entrar(self):
        datos = self.leer_json()
        if not isinstance(datos, dict):
            return self._error_json("Invalid data")
        usuario = str(datos.get("usuario") or "").lower()
        huella = datos.get("huella")
        if not re.match(r"^[a-z0-9._-]{3,32}$", usuario) or not isinstance(huella, str):
            return self._error_json("Invalid data")
        ip = self.ip_cliente()
        dia = time.strftime("%Y-%m-%d")
        ficha = self.nube.usuario(usuario)
        # A name that does not exist and a wrong password count the same: that
        # way names cannot be tried at will nor passwords brute forced.
        if not ficha or not secrets.compare_digest(ficha["huella"], huella):
            if self.nube.intento_fallido(ip, dia):
                return self._error_json(
                    "Too many failed attempts from this computer. Try again later.", 429
                )
            if not ficha:
                return self._error_json("That user does not exist", 404)
            return self._error_json("The password is not correct", 401)
        self._json(200, self.nube.crear_sesion(usuario))

    def _usuario_de_sesion(self):
        cabecera = self.headers.get("Authorization") or ""
        if not cabecera.startswith("Bearer "):
            return None
        return self.nube.sesion(cabecera[len("Bearer "):].strip())

    def _leer_progreso(self):
        usuario = self._usuario_de_sesion()
        if not usuario:
            return self._error_json("Invalid session", 401)
        self._json(200, self.nube.progreso(usuario) or {})

    def _guardar_progreso(self):
        usuario = self._usuario_de_sesion()
        if not usuario:
            return self._error_json("Invalid session", 401)
        datos = self.leer_json(CUERPO_PARTIDA)
        if not isinstance(datos, dict):
            return self._error_json("Invalid data")
        iv = datos.get("iv")
        texto = datos.get("datos")
        if not isinstance(iv, str) or not isinstance(texto, str):
            return self._error_json("Invalid data")
        if len(texto) > 250000:
            return self._error_json("The game is too big")
        actualizado = datos.get("actualizado")
        if not isinstance(actualizado, (int, float)):
            actualizado = time.time() * 1000
        self.nube.guardar_progreso(usuario, iv, texto, actualizado)
        self._json(200, {"ok": True, "actualizado": actualizado})

    def _borrar_progreso(self):
        usuario = self._usuario_de_sesion()
        if not usuario:
            return self._error_json("Invalid session", 401)
        self.nube.borrar_progreso(usuario)
        self._json(200, {"ok": True})

    def _estadisticas(self):
        # The game statistics: only the calarcon session sees them.
        usuario = self._usuario_de_sesion()
        if not usuario:
            return self._error_json("Invalid session", 401)
        if usuario != ADMIN:
            return self._error_json("Only calarcon can see the statistics", 403)
        datos = resumir_visitas(self.visitas.listar(), self.nube.usuarios())
        self._json(200, {"generado": int(time.time() * 1000), **datos, "truncado": False})

    def _registrar_visita(self):
        datos = self.leer_json()
        if not isinstance(datos, dict):
            return self.texto(400, "Invalid data\n")
        sesion = datos.get("sesion")
        evento = datos.get("evento")
        if not isinstance(sesion, str) or not ID_SESION.match(sesion):
            return self.texto(400, "Invalid session\n")
        if evento not in EVENTOS:
            return self.texto(400, "Invalid event\n")
        capitulo = datos.get("capitulo")
        if isinstance(capitulo, bool) or not isinstance(capitulo, int) or not 1 <= capitulo <= 99:
            capitulo = 0
        visible = datos.get("visible", True) is not False
        # The visits are counted per computer: without a limit, anyone could
        # fill the store of new keys by sending notices. The limit counts by
        # the real address, be it IPv4 or IPv6; what is reported is another thing.
        ip = self.ip_cliente()
        dia = time.strftime("%Y-%m-%d")
        if self.nube.contador("vi:%s:%s" % (ip, dia)) >= VISITAS_POR_EQUIPO:
            return self.texto(429, "Too many visit notices from this computer\n")
        self.nube.sumar_contador("vi:%s:%s" % (ip, dia))
        # The user is not believed blindly: it comes from the open session, if there is one.
        token = datos.get("token")
        usuario = self.nube.sesion(token) if isinstance(token, str) and token else ""
        nueva = self.visitas.registrar(
            sesion,
            ip,
            self.headers.get("User-Agent", ""),
            evento,
            capitulo,
            visible,
            usuario or "",
            self.pais_de(),
        )
        # A new visit is geolocated by IP, in the background: the game does not
        # wait for the service to answer.
        if nueva:
            avisar_geo(self.geo, self._visitante(), ip)
        self.responder(204, "text/plain; charset=utf-8")

    # --- Location ---

    def _visitante(self):
        """An opaque and stable identifier of this browser.

        It goes in a cookie: the same browser keeps the same identifier even
        if it closes the game and opens it again, so that a new point does not
        appear on the map every time. If the browser does not store cookies, a
        digest of the address and of the browser is used, which gives the same
        result in practice.
        """
        valor = ""
        for parte in (self.headers.get("Cookie") or "").split(";"):
            nombre, _, contenido = parte.strip().partition("=")
            if nombre == COOKIE_VISITANTE:
                valor = unquote(contenido).strip()
        if not ID_VISITANTE.match(valor):
            valor = "v" + hashlib.sha256(
                ("%s|%s" % (self.ip_cliente(), self.headers.get("User-Agent", ""))).encode("utf-8")
            ).hexdigest()[:24]
            self._cookie = "%s=%s; Path=/; Max-Age=31536000; SameSite=Lax" % (
                COOKIE_VISITANTE,
                valor,
            )
        return valor

    def _ubicacion(self):
        """Stores the position the player shared by hand."""
        datos = self.leer_json()
        if not isinstance(datos, dict):
            return self._error_json("Invalid data")
        # Without explicit consent nothing is stored.
        if datos.get("consent") is not True:
            return self._error_json("Explicit consent is required")
        latitud = decimal(datos.get("latitude"))
        longitud = decimal(datos.get("longitude"))
        precision = decimal(datos.get("accuracy_m"))
        if latitud is None or latitud < -90 or latitud > 90:
            return self._error_json("Invalid latitude")
        if longitud is None or longitud < -180 or longitud > 180:
            return self._error_json("Invalid longitude")
        if precision is None or precision < 0:
            precision = 0
        if precision > 100000:
            precision = 100000
        if not self.geo or not self.geo.configurado():
            return self._error_json(
                "The geolocator is not configured on this server", 503
            )
        # A limit per computer and day: without it, anyone could fill the map
        # by sending positions non stop.
        ip = self.ip_cliente()
        dia = time.strftime("%Y-%m-%d")
        if self.nube.contador("ug:%s:%s" % (ip, dia)) >= UBICACIONES_POR_EQUIPO:
            return self._error_json(
                "Too many locations from this computer. Try again later.", 429
            )
        self.nube.sumar_contador("ug:%s:%s" % (ip, dia))
        visitante = self._visitante()
        if not self.geo.registrar_gps(visitante, latitud, longitud, precision):
            return self._error_json(
                self.geo.ultimo_error or "The location could not be saved.", 502
            )
        self._json(200, {"ok": True, "mensaje": "Location shared."})

    def _ubicaciones(self):
        """The points of the map.

        Just like the statistics panel: from this computer they are seen
        without more. From another machine, or through the Cloudflare tunnel,
        the calarcon session is needed.
        """
        if not self.es_local_sin_tunel():
            usuario = self._usuario_de_sesion()
            if not usuario:
                return self._error_json("Invalid session", 401)
            if usuario != ADMIN:
                return self._error_json("Only calarcon can see the locations", 403)
        if not self.geo or not self.geo.configurado():
            return self._error_json(
                "The geolocator is not configured on this server", 503
            )
        visitantes = self.geo.visitantes()
        self._json(200, {
            "generado": int(time.time() * 1000),
            "count": len(visitantes),
            "visitantes": visitantes,
        })

    def _borrar_visitas(self):
        if not self.es_local() or not self.mismo_origen():
            return self.texto(403, "It can only be cleared from this computer\n")
        self.visitas.borrar()
        self.responder(303, "text/plain; charset=utf-8", "", [("Location", "/estadisticas?borradas=1")])


def main():
    puerto = 8766
    if len(sys.argv) > 1:
        try:
            puerto = int(sys.argv[1])
        except ValueError:
            print("The port must be a number: python3 tools/servidor.py 8766", file=sys.stderr)
            sys.exit(2)
    ip = sys.argv[2] if len(sys.argv) > 2 else ip_privada()

    if ip == "0.0.0.0":
        hosts = ["0.0.0.0"]          # it already includes the loopback
    else:
        hosts = ["127.0.0.1"]
        if ip and ip not in hosts:
            hosts.append(ip)

    Manejador.visitas = Visitas(ARCHIVO_VISITAS)
    Manejador.nube = Nube(ARCHIVO_NUBE)
    Manejador.geo = geolocator.Geo()
    Manejador.hosts_validos = frozenset(
        ["localhost", "127.0.0.1", "[::1]", "0.0.0.0"]
        + [h.lower() for h in hosts]
        + [socket.gethostname().lower(), socket.getfqdn().lower()]
    )

    servidores = []
    for h in hosts:
        try:
            servidores.append(
                http.server.ThreadingHTTPServer((h, puerto), partial(Manejador, directory=RAIZ))
            )
        except OSError as e:
            print("Could not listen on %s:%d (%s)" % (h, puerto, e), file=sys.stderr, flush=True)
    if not servidores:
        sys.exit(1)

    def detener(signum, marco):
        raise SystemExit(0)

    signal.signal(signal.SIGINT, detener)
    signal.signal(signal.SIGTERM, detener)

    for servidor in servidores:
        threading.Thread(target=servidor.serve_forever, daemon=True).start()
    threading.Thread(target=Manejador.visitas.hilo_guardado, daemon=True).start()

    for h in hosts:
        etiqueta = "On the local network:" if h == ip and h != "127.0.0.1" else "Game at"
        print("%s http://%s:%d/" % (etiqueta, h, puerto), flush=True)
    print("Statistics: http://127.0.0.1:%d/estadisticas" % puerto, flush=True)
    if Manejador.geo and Manejador.geo.configurado():
        print("Geolocator: %s" % Manejador.geo.url, flush=True)
    else:
        print(
            "Geolocator: without project key (GEO_KEY or "
            "../geolocalizador/data/nefi-rpg-en.key)",
            flush=True,
        )

    try:
        while True:
            time.sleep(3600)
    except SystemExit:
        pass
    finally:
        for servidor in servidores:
            servidor.shutdown()
        Manejador.visitas.guardar()


if __name__ == "__main__":
    main()
