import json
import urllib.parse

d = json.load(open("/home/calarcon/Proyectos/nefi-rpg/nube_local.json"))

u = d["usuarios"]["calarcon"]
print("=== record sheet for calarcon (what goes to u:calarcon) ===")
for k, v in u.items():
    s = str(v)
    print(f"  {k} = {s[:60]}{'...' if len(s) > 60 else ''}")

print()
print("=== progress (what goes to p:calarcon) ===")
p = d["progresos"]["calarcon"]
print("  type:", type(p).__name__)
if isinstance(p, dict):
    for k, v in p.items():
        s = json.dumps(v, ensure_ascii=False) if not isinstance(v, str) else v
        print(f"  {k}: {len(s)} chars -> {s[:120]}...")
elif isinstance(p, str):
    print(f"  string of {len(p)} chars -> {p[:120]}...")

# The Worker expects these exact formats:
#   u:<usuario>  -> JSON {nombre, salt, iteraciones, huella, creado}
#   p:<usuario>  -> encrypted text (the JSON that the client saves)
print()
print("=== how the Worker serializes the progress (lines 296-320) ===")
