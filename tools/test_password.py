#!/usr/bin/env python3.14
"""Checks whether a password matches the fingerprint stored in the record.

derivarClaves: PBKDF2-HMAC-SHA256, salt from the record, 600000 iterations,
512 bits -> encryption = 0..32, authentication (fingerprint) = 32..64.

The record (salt, iterations and fingerprint) is read from the local game file,
nube_local.json, which is not versioned: no credential is left here.
"""
import base64
import hashlib
import hmac
import json
import os
import sys

LOCAL = os.environ.get("NEFI_LOCAL", "/home/calarcon/Proyectos/nefi-rpg/nube_local.json")
USUARIO = os.environ.get("NEFI_USUARIO", "calarcon")


def ficha() -> dict:
    """The user record: it comes from the local file, not from this code."""
    with open(LOCAL, "r", encoding="utf-8") as archivo:
        return json.load(archivo)["usuarios"][USUARIO]


def huella(clave: str, salt: bytes, iteraciones: int) -> str:
    dk = hashlib.pbkdf2_hmac("sha256", clave.encode(), salt, iteraciones, dklen=64)
    return base64.b64encode(dk[32:64]).decode()


if __name__ == "__main__":
    datos = ficha()
    salt = base64.b64decode(datos["salt"])
    iteraciones = int(datos["iteraciones"])
    guardada = datos["huella"]
    if len(sys.argv) > 1:
        h = huella(sys.argv[1], salt, iteraciones)
        print(f"  computed fingerprint: {h}")
        print(f"  saved fingerprint:    {guardada}")
        print("  MATCH" if h == guardada else "  NO match")
    else:
        print("  usage: probar_contrasena.py <password>")
