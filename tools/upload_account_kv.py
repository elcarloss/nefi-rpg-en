#!/usr/bin/env python3.14
"""Uploads the account and the game of a user from the local backend to the Worker's KV.

Writes two keys in the NEFI namespace:
  u:<usuario>  -> {nombre, salt, iteraciones, huella, creado}
  p:<usuario>  -> {iv, datos, actualizado}

The game is encrypted with AES-GCM in the browser: the server only stores the
encrypted text, it cannot read it. Uploading it as is is safe.
"""
import json
import subprocess
import sys
import tempfile
import os

W = "/home/calarcon/Proyectos/nefi-rpg/nube"
USUARIO = sys.argv[1] if len(sys.argv) > 1 else "calarcon"

local = json.load(open("/home/calarcon/Proyectos/nefi-rpg/nube_local.json"))
ficha = local["usuarios"].get(USUARIO)
prog = local["progresos"].get(USUARIO)

if not ficha:
    print(f"  ERROR: '{USUARIO}' is not in nube_local.json")
    sys.exit(1)

# u:<usuario>  -> JSON with the record
u_json = json.dumps({
    "nombre": ficha["nombre"],
    "salt": ficha["salt"],
    "iteraciones": int(ficha["iteraciones"]),
    "huella": ficha["huella"],
    "creado": ficha["creado"],
}, ensure_ascii=False)

# p:<usuario>  -> JSON with the encrypted game (the Worker parses it with JSON.parse)
p_json = json.dumps({
    "iv": prog["iv"],
    "datos": prog["datos"],
    "actualizado": int(prog["actualizado"]),
}, ensure_ascii=False)

print(f"  u:{USUARIO}  {len(u_json)} chars")
print(f"  p:{USUARIO}  {len(p_json)} chars")
print()


def put(clave, valor):
    # wrangler kv key put --remote; the value is passed through stdin so it is
    # not exposed in the process list.
    with tempfile.NamedTemporaryFile("w", suffix=".json", delete=False) as f:
        f.write(valor)
        tmp = f.name
    try:
        cmd = ["env", "-u", "CLOUDFLARE_API_TOKEN", "wrangler", "kv", "key",
               "put", clave, "--binding", "NEFI", "--remote",
               "--path", tmp]
        r = subprocess.run(cmd, cwd=W, capture_output=True, text=True, timeout=180)
        ok = r.returncode == 0
        print(f"  [{'OK' if ok else 'FAILED'}] {clave}")
        if not ok:
            print("   ", (r.stderr or r.stdout)[:400])
        return ok
    finally:
        os.unlink(tmp)


ok_u = put(f"u:{USUARIO}", u_json)
ok_p = put(f"p:{USUARIO}", p_json)
print()
print("  RESULT:", "BOTH UPLOADED" if (ok_u and ok_p) else "REVIEW")
