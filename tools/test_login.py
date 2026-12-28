#!/usr/bin/env python3.14
"""Real login against the Worker with a password, and reading of the game.

If the fingerprint matches, the Worker returns a session; with that session
the game is downloaded (p:calarcon) and it is checked that the IV and the
encrypted data are the same as the ones in the local backup.

The record (salt, iterations and fingerprint) is read from the local game file,
nube_local.json, which is not versioned: no credential is left here.
"""
import base64
import hashlib
import json
import os
import sys
import urllib.error
import urllib.request

BASE = "https://nefi-rpg-en.davburgos7.workers.dev"
USUARIO = os.environ.get("NEFI_USUARIO", "calarcon")
LOCAL = os.environ.get("NEFI_LOCAL", "/home/calarcon/Proyectos/nefi-rpg/nube_local.json")


def ficha() -> dict:
    """The user record: it comes from the local file, not from this code."""
    with open(LOCAL, "r", encoding="utf-8") as archivo:
        return json.load(archivo)["usuarios"][USUARIO]


def huella(clave: str, salt: bytes, iteraciones: int) -> str:
    dk = hashlib.pbkdf2_hmac("sha256", clave.encode(), salt, iteraciones, dklen=64)
    return base64.b64encode(dk[32:64]).decode()


def post(path, data, headers=None):
    h = {"Content-Type": "application/json", "User-Agent": "curl/8"}
    if headers:
        h.update(headers)
    req = urllib.request.Request(BASE + path, data=json.dumps(data).encode(),
                                 method="POST", headers=h)
    try:
        with urllib.request.urlopen(req, timeout=40) as r:
            return r.status, json.loads(r.read().decode())
    except urllib.error.HTTPError as e:
        return e.code, json.loads(e.read().decode() or "{}")
    except Exception as e:
        return None, {"excepcion": repr(e)}


def get(path, headers):
    req = urllib.request.Request(BASE + path, method="GET",
                                 headers={**headers, "User-Agent": "curl/8"})
    try:
        with urllib.request.urlopen(req, timeout=40) as r:
            return r.status, r.read().decode()
    except urllib.error.HTTPError as e:
        return e.code, e.read().decode()


if len(sys.argv) < 2:
    print("  usage: login_prueba.py <password>")
    sys.exit(1)

clave = sys.argv[1]
datos = ficha()
salt = base64.b64decode(datos["salt"])
iteraciones = int(datos["iteraciones"])
guardada = datos["huella"]
h = huella(clave, salt, iteraciones)
print(f"  computed fingerprint == saved one ? {h == guardada}")
if h != guardada:
    print(f"  -> the password is not the one of {USUARIO}")
    sys.exit(2)

st, cuerpo = post("/api/sesion", {"usuario": USUARIO, "huella": h})
print(f"  POST /api/sesion -> {st}  {json.dumps(cuerpo, ensure_ascii=False)[:200]}")

sesion = cuerpo.get("sesion") or cuerpo.get("token")
if not sesion:
    print("  -> no session was obtained")
    sys.exit(3)

auth = {"Authorization": "Bearer " + sesion}
st, prog = get("/api/progreso", auth)
print(f"  GET /api/progreso -> {st}  {prog[:180]}")

local = json.load(open("/home/calarcon/Proyectos/nefi-rpg/nube_local.json"))
lp = local["progresos"]["calarcon"]
try:
    remoto = json.loads(prog)
    print()
    print("  iv  local == remote:", lp["iv"] == remoto.get("iv"))
    print("  data local == remote:", lp["datos"] == remoto.get("datos"))
    print("  updated remote:", remoto.get("actualizado"), " local:", lp["actualizado"])
except Exception as e:
    print("  (could not compare)", e)
