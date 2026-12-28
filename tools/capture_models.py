#!/usr/bin/env python3.14
"""Captures the character models to see them at a glance.

Serves the project folder with a static server and opens the viewer
(tools/viewer.html) in a headless browser, taking a picture of each model.
It is used to review anatomy changes without opening the game.

Usage:
    python3.14 tools/capture_models.py --modelos sariah,lehi --salida /tmp/tomas
    python3.14 tools/capture_models.py --modelos sariah --salida /tmp/tomas --angulo 0.6
    python3.14 tools/capture_models.py --modelos nefi --salida /tmp/tomas --animacion caminar --tiempo 0.4

With --raiz another folder is served (for example, one with the new models and
links to vendor/ and tools/) to compare without touching the game's ones.
"""

import argparse
import http.server
import os
import socketserver
import threading

from playwright.sync_api import sync_playwright

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
VISOR = "tools/viewer.html"


class Servidor(socketserver.TCPServer):
    allow_reuse_address = True


def servir(puerto: int, raiz: str) -> http.server.HTTPServer:
    manejador = http.server.SimpleHTTPRequestHandler

    class ConRaiz(manejador):
        def __init__(self, *args, **kwargs):
            super().__init__(*args, directory=raiz)

    servidor = Servidor(("127.0.0.1", puerto), ConRaiz)
    hilo = threading.Thread(target=servidor.serve_forever, daemon=True)
    hilo.start()
    return servidor


def main() -> None:
    parser = argparse.ArgumentParser(description="Captures images of the 3D models")
    parser.add_argument("--modelos", required=True, help="comma separated list")
    parser.add_argument("--salida", default="/tmp/modelos", help="folder where to write")
    parser.add_argument("--puerto", type=int, default=8799)
    parser.add_argument("--zoom", type=float, default=2.2)
    parser.add_argument("--alto", type=float, default=0.95)
    parser.add_argument("--angulo", type=float, default=0.0, help="rotation in radians")
    parser.add_argument("--ancho", type=int, default=520)
    parser.add_argument("--alto_img", type=int, default=760)
    parser.add_argument("--raiz", default=RAIZ,
                        help="folder that is served (the project by default)")
    parser.add_argument("--carpeta", default="models/",
                        help="folder of the models inside the root")
    parser.add_argument("--animacion", default=None,
                        help="clip that is played frozen (e.g. walking)")
    parser.add_argument("--tiempo", type=float, default=0.0,
                        help="instant of the clip, in seconds")
    args = parser.parse_args()

    os.makedirs(args.salida, exist_ok=True)
    servidor = servir(args.puerto, args.raiz)

    nombres = [x.strip() for x in args.modelos.split(",") if x.strip()]
    with sync_playwright() as p:
        navegador = p.chromium.launch(args=["--no-sandbox"])
        try:
            for nombre in nombres:
                pagina = navegador.new_page(
                    viewport={"width": args.ancho, "height": args.alto_img},
                    device_scale_factor=2,
                )
                url = (f"http://127.0.0.1:{args.puerto}/{VISOR}"
                       f"?m={nombre}.glb&z={args.zoom}&y={args.alto}&a={args.angulo}"
                       f"&d={args.carpeta}")
                if args.animacion:
                    url += f"&c={args.animacion}&t={args.tiempo}"
                pagina.goto(url, wait_until="load")
                pagina.wait_for_function("window.__listo === true", timeout=30000)
                pagina.wait_for_timeout(900)
                destino = os.path.join(args.salida, nombre + ".png")
                pagina.screenshot(path=destino)
                print("captured:", destino)
                pagina.close()
        finally:
            navegador.close()
            servidor.shutdown()


if __name__ == "__main__":
    main()
