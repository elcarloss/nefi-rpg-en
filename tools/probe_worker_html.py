import urllib.request
import urllib.error
import re

BASE = "https://nefi-rpg-en.davburgos7.workers.dev"

req = urllib.request.Request(BASE + "/", method="GET",
                             headers={"User-Agent": "curl/8"})
with urllib.request.urlopen(req, timeout=40) as r:
    html = r.read().decode("utf-8", "replace")

print(f"  html length: {len(html)}")
m = re.search(r'<meta\s+name="nube"\s+content="([^"]*)"', html)
print(f"  cloud meta in the Worker: {m.group(1)!r}" if m else "  cloud meta: NOT FOUND")
for pat in ["chapters 1 to 22", "script src", "main.js"]:
    print(f"  '{pat}': {html.count(pat)}")
