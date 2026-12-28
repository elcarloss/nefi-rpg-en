#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Redoes the geometry of the 3D models of the characters (.glb).

The models of the game are human figures with a simple skeleton (hips, torso,
head, arms, legs) and animations that rotate those joints. This script rebuilds
the *shapes*: the head stops being a ball and gains skull, jaw, chin, eyes,
nose, mouth, ears and hair; the torso gains shoulders, neck and waist; the arms
and legs are slimmed like a person's, and the hands have palm, fingers and thumb.

What is NOT touched:
  - the skeleton (names, hierarchy and rest pose), so that the animations the
    file already brings keep fitting;
  - the material palette, so that the engine keeps repainting the tunic and the
    cloak by colour;
  - the accessories (arrows, baskets, wings, crown...) are copied as they are.

Usage:
    python3 tools/generate_models.py [--salida modelos] [--solo nefi,angel]
"""

from __future__ import annotations

import argparse
import json
import math
import os
import struct

TAU = math.pi * 2
RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


# --------------------------------------------------------------------------- #
# Mesh: vertices, normals and indices                                               #
# --------------------------------------------------------------------------- #

class Malla:
    def __init__(self) -> None:
        self.posiciones: list[tuple[float, float, float]] = []
        self.normales: list[tuple[float, float, float]] = []
        self.indices: list[int] = []

    def anade(self, puntos) -> list[int]:
        base = len(self.posiciones)
        for p in puntos:
            self.posiciones.append((float(p[0]), float(p[1]), float(p[2])))
        return list(range(base, len(self.posiciones)))

    def caras(self, indices) -> None:
        self.indices.extend(int(i) for i in indices)

    def quad(self, a, b, c, d) -> None:
        """A quadrilateral is stored as two triangles."""
        self.caras((a, b, c))
        self.caras((a, c, d))

    def poligono(self, indices) -> None:
        """A polygon is stored as a fan of triangles."""
        if len(indices) < 3:
            return
        for i in range(1, len(indices) - 1):
            self.caras((indices[0], indices[i], indices[i + 1]))

    def mira_x(self) -> None:
        """Mirrors the mesh on the x axis: it serves for the other hand and the other foot.

        When mirroring, the faces end up backwards, so the order of their
        vertices is inverted so that the normals keep pointing outwards.
        """
        self.posiciones = [(-p[0], p[1], p[2]) for p in self.posiciones]
        indices = []
        for t in range(0, len(self.indices), 3):
            i0, i1, i2 = self.indices[t:t + 3]
            indices.extend((i0, i2, i1))
        self.indices = indices

    def normales_suaves(self) -> None:
        normales = [[0.0, 0.0, 0.0] for _ in self.posiciones]
        for t in range(0, len(self.indices) - 2, 3):
            i0, i1, i2 = self.indices[t], self.indices[t + 1], self.indices[t + 2]
            p0, p1, p2 = self.posiciones[i0], self.posiciones[i1], self.posiciones[i2]
            u = (p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2])
            v = (p2[0] - p0[0], p2[1] - p0[1], p2[2] - p0[2])
            n = normalizar((u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]))
            for idx in (i0, i1, i2):
                normales[idx][0] += n[0]
                normales[idx][1] += n[1]
                normales[idx][2] += n[2]
        self.normales = [normalizar(n) for n in normales]


def normalizar(v):
    x, y, z = v
    largo = math.sqrt(x * x + y * y + z * z)
    if largo < 1e-9:
        return (0.0, 1.0, 0.0)
    return (x / largo, y / largo, z / largo)


def punto_anillo(angulo, rx, rz, cz=0.0, cx=0.0, cy=0.0, dureza=2.0):
    """Point of an elliptical section (almost rectangular if hardness > 2)."""
    c = math.cos(angulo)
    s = math.sin(angulo)
    if dureza == 2.0:
        x = rx * c
        z = rz * s
    else:
        e = 2.0 / dureza
        x = rx * math.copysign(abs(c) ** e, c)
        z = rz * math.copysign(abs(s) ** e, s)
    return (cx + x, cy, cz + z)


def seccion(cy, rx, rz, cz=0.0, cx=0.0, n=16, dureza=2.0, giro=0.0):
    return [punto_anillo(giro + TAU * i / n, rx, rz, cz, cx, cy, dureza) for i in range(n)]


def centro_de(anillo):
    n = len(anillo)
    return (
        sum(p[0] for p in anillo) / n,
        sum(p[1] for p in anillo) / n,
        sum(p[2] for p in anillo) / n,
    )


def cruz(a, b):
    return (a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0])


def normal_tri(p0, p1, p2):
    u = (p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2])
    v = (p2[0] - p0[0], p2[1] - p0[1], p2[2] - p0[2])
    return cruz(u, v)


def costuras(malla, anillos, cerrar=True, invertir=None):
    """Joins consecutive sections (lists of points) with quads.

    The winding of the faces is decided on its own: the normal of the first
    quadrilateral is compared with the outward direction, so it makes no
    difference whether the path goes up or down.
    """
    filas = [malla.anade(anillo) for anillo in anillos]
    n = len(filas[0])
    for a in range(len(filas) - 1):
        f0, f1 = filas[a], filas[a + 1]
        centro = ((centro_de(anillos[a])[0] + centro_de(anillos[a + 1])[0]) / 2,
                  (centro_de(anillos[a])[1] + centro_de(anillos[a + 1])[1]) / 2,
                  (centro_de(anillos[a])[2] + centro_de(anillos[a + 1])[2]) / 2)
        p0 = anillos[a][0]
        fuera = (p0[0] - centro[0], p0[1] - centro[1], p0[2] - centro[2])
        nrm = normal_tri(anillos[a][0], anillos[a][1], anillos[a + 1][1])
        hacia_dentro = (nrm[0] * fuera[0] + nrm[1] * fuera[1] + nrm[2] * fuera[2]) < 0
        if invertir is not None:
            hacia_dentro = not hacia_dentro
        for i in range(n):
            j = (i + 1) % n
            if hacia_dentro:
                malla.quad(f0[i], f0[j], f1[j], f1[i])
            else:
                malla.quad(f0[i], f1[i], f1[j], f0[j])
    if cerrar:
        # The bottom and the lid are oriented towards the outside of the solid.
        for indice, vecino, es_ultimo in (
            (0, anillos[1] if len(anillos) > 1 else None, False),
            (len(anillos) - 1, anillos[-2] if len(anillos) > 1 else None, True),
        ):
            if vecino is None:
                continue
            anillo = anillos[indice]
            centro = centro_de(anillo)
            fuera = (centro[0] - centro_de(vecino)[0],
                     centro[1] - centro_de(vecino)[1],
                     centro[2] - centro_de(vecino)[2])
            nrm = normal_tri(anillo[0], anillo[1], anillo[2])
            if (nrm[0] * fuera[0] + nrm[1] * fuera[1] + nrm[2] * fuera[2]) < 0:
                malla.poligono(tuple(reversed(filas[indice])))
            else:
                malla.poligono(tuple(filas[indice]))


def solid(malla, camino, n=16, dureza=2.0, cerrar=True, mod=None):
    """Solid along a path of (x, y, z, rx, rz).

    `mod(angulo, t)` returns a factor for the radius of each point of the ring
    (t goes from 0 to 1 along the path): with it the folds of the tunic and
    the locks of hair are made.
    """
    filas = []
    total = max(1, len(camino) - 1)
    for i, (x, y, z, rx, rz) in enumerate(camino):
        if mod is None:
            filas.append(seccion(y, rx, rz, z, x, n, dureza))
            continue
        t = i / total
        filas.append([punto_anillo(TAU * k / n, rx * mod(TAU * k / n, t),
                                   rz * mod(TAU * k / n, t), z, x, y, dureza)
                      for k in range(n)])
    costuras(malla, filas, cerrar)
    return filas


def concha(malla, camino, abertura, grosor, n=24, holgura=0.0):
    """Garment open at the front: outer face, inner face and edging of the border.

    The clearance takes the garment away from the body so that the surfaces do
    not mix. `abertura` can be a number or a function of y: that way the veil
    opens towards the face and closes above, covering the crown of the head.
    """
    frente = math.pi / 2
    anillos = []
    for anillo in camino:
        y, rx, rz = anillo[1], anillo[3], anillo[4]
        a = abertura(y) if callable(abertura) else abertura
        ext, inte = [], []
        for k in range(n + 1):
            ang = frente + a + (TAU - 2 * a) * k / n
            ext.append(punto_anillo(ang, rx + holgura, rz + holgura, 0.0, 0.0, y))
            inte.append(punto_anillo(ang, rx - grosor + holgura,
                                     rz - grosor + holgura, 0.0, 0.0, y))
        anillos.append((malla.anade(ext), malla.anade(inte), a))
    for i in range(len(anillos) - 1):
        (e0, i0, a0), (e1, i1, a1) = anillos[i], anillos[i + 1]
        for j in range(n):
            malla.quad(e0[j], e0[j + 1], e1[j + 1], e1[j])       # exterior
            malla.quad(i0[j], i1[j], i1[j + 1], i0[j + 1])       # interior
        if a0 > 1e-4 or a1 > 1e-4:                                # cantos
            malla.quad(e0[0], e1[0], i1[0], i0[0])
            malla.quad(e0[n], i0[n], i1[n], e1[n])
    # Ribete inferior.
    e, inte, _ = anillos[-1]
    for j in range(n):
        malla.quad(e[j], inte[j], inte[j + 1], e[j + 1])


def elipsoide(malla, centro, radios, n=10, m=6):
    """An ellipsoid: n sides and m + 1 rings, from pole to pole."""
    cx, cy, cz = centro
    rx, ry, rz = radios
    anillos = []
    for j in range(m + 1):
        phi = math.pi * j / m
        s = max(math.sin(phi), 0.05)
        y = cy - ry * math.cos(phi)
        anillos.append([(cx + rx * s * math.cos(TAU * i / n), y,
                        cz + rz * s * math.sin(TAU * i / n)) for i in range(n)])
    costuras(malla, anillos, True)
    return anillos


def tubo(malla, camino, n=8, cerrar=True):
    """Sweeps an elliptical ring along a path of (x, y, z, r1, r2).

    The ring is oriented perpendicular to the path, so it works the same for an
    eyebrow (which runs side to side) as for a lock of hair (which falls down).
    """
    anillos = []
    total = len(camino)
    for i, (x, y, z, r1, r2) in enumerate(camino):
        a = camino[max(i - 1, 0)]
        b = camino[min(i + 1, total - 1)]
        d = normalizar((b[0] - a[0], b[1] - a[1], b[2] - a[2]))
        ref = (0.0, 1.0, 0.0) if abs(d[1]) < 0.85 else (0.0, 0.0, 1.0)
        u = normalizar(cruz(d, ref))
        v = cruz(u, d)
        anillo = []
        for k in range(n):
            ang = TAU * k / n
            c, s = math.cos(ang), math.sin(ang)
            anillo.append((x + u[0] * r1 * c + v[0] * r2 * s,
                           y + u[1] * r1 * c + v[1] * r2 * s,
                           z + u[2] * r1 * c + v[2] * r2 * s))
        anillos.append(anillo)
    costuras(malla, anillos, cerrar)
    return anillos


def z_cara(x, y, perfil=None, frente=True):
    """The z of the skull surface at (x, y). The face looks towards +z."""
    rx, rz, cz = perfil_en(y, perfil)
    if rx <= 0:
        return cz
    t = 1.0 - (x / rx) ** 2
    if t <= 0:
        return cz
    return cz + (rz if frente else -rz) * math.sqrt(t)


def disco_cara(malla, cx, cy, rx, ry, relieve, perfil, n=16, anillos=3, almendra=0.0):
    """An almond-shaped patch stuck to the face: eyes, iris and lips.

    Every point rests on the surface of the skull and is raised `relieve`
    towards the centre, so that the piece never sinks into the head.
    """
    centro = malla.anade([(cx, cy, z_cara(cx, cy, perfil) + relieve)])
    filas = []
    for j in range(1, anillos + 1):
        t = j / anillos
        fila = []
        for i in range(n):
            ang = TAU * i / n
            k = 1.0 - almendra * abs(math.cos(ang))
            x = cx + rx * t * math.cos(ang)
            y = cy + ry * t * math.sin(ang) * k
            fila.append((x, y, z_cara(x, y, perfil) + relieve * (1.0 - t * t)))
        filas.append(malla.anade(fila))
    for i in range(n):
        j = (i + 1) % n
        malla.caras((centro[0], filas[0][i], filas[0][j]))
    for a in range(len(filas) - 1):
        for i in range(n):
            j = (i + 1) % n
            malla.quad(filas[a][i], filas[a + 1][i], filas[a + 1][j], filas[a][j])
    return filas


def perfil_ajustado(perfil, mandibula=1.0, frente=1.0):
    """Adjusts the skull profile: jaw (chin) and forehead."""
    salida = []
    for (y, rx, rz, cz) in perfil:
        if y < 0.02:
            k = mandibula
        elif y > 0.10:
            k = frente
        else:
            k = 1.0
        salida.append((y, rx * k, rz * (1.0 + (k - 1.0) * 0.5), cz))
    return salida


# --------------------------------------------------------------------------- #
# Reading and writing of .glb                                                       #
# --------------------------------------------------------------------------- #

TIPOS = {"SCALAR": 1, "VEC2": 2, "VEC3": 3, "VEC4": 4, "MAT4": 16}
TAMANOS = {5120: 1, 5121: 1, 5122: 2, 5123: 2, 5125: 4, 5126: 4}


class Glb:
    def __init__(self, ruta: str) -> None:
        with open(ruta, "rb") as f:
            datos = f.read()
        longitud = struct.unpack("<I", datos[8:12])[0]
        offset = 12
        self.json = None
        self.bin = b""
        while offset < longitud:
            tam, tipo = struct.unpack("<II", datos[offset:offset + 8])
            trozo = datos[offset + 8:offset + 8 + tam]
            if tipo == 0x4E4F534A:
                self.json = json.loads(trozo.decode("utf-8"))
            elif tipo == 0x004E4942:
                self.bin = trozo
            offset += 8 + tam

    def datos_accesor(self, indice: int) -> bytes:
        acc = self.json["accessors"][indice]
        vista = self.json["bufferViews"][acc["bufferView"]]
        base = vista.get("byteOffset", 0) + acc.get("byteOffset", 0)
        n = acc["count"]
        tam = TIPOS[acc["type"]] * TAMANOS[acc["componentType"]]
        paso = vista.get("byteStride") or tam
        if paso == tam:
            return self.bin[base:base + n * tam]
        salida = bytearray()
        for i in range(n):
            inicio = base + i * paso
            salida += self.bin[inicio:inicio + tam]
        return bytes(salida)

    def posiciones(self, indice: int) -> list[tuple[float, float, float]]:
        acc = self.json["accessors"][indice]
        datos = self.datos_accesor(indice)
        comps = TIPOS[acc["type"]]
        paso = comps * TAMANOS[acc["componentType"]]
        valores = struct.unpack("<%df" % (len(datos) // 4), datos)
        return [tuple(valores[i * comps:i * comps + 3]) for i in range(acc["count"])]

    def indices(self, indice: int) -> list[int]:
        acc = self.json["accessors"][indice]
        datos = self.datos_accesor(indice)
        if acc["componentType"] == 5123:
            return list(struct.unpack("<%dH" % (len(datos) // 2), datos))
        if acc["componentType"] == 5125:
            return list(struct.unpack("<%dI" % (len(datos) // 4), datos))
        return list(struct.unpack("<%dB" % len(datos), datos))


class ConstructorGlb:
    """Rewrites a .glb: copies what is needed and changes the geometry."""

    def __init__(self, original: Glb) -> None:
        self.original = original
        self.doc = json.loads(json.dumps(original.json))
        self.binario = bytearray()
        self.accesores: list[dict] = []
        self.vistas: list[dict] = []
        self.mapa: dict[int, int] = {}

    def _agrega(self, datos: bytes) -> int:
        while len(self.binario) % 4:
            self.binario.append(0)
        inicio = len(self.binario)
        self.binario += datos
        self.vistas.append({"buffer": 0, "byteOffset": inicio, "byteLength": len(datos)})
        return len(self.vistas) - 1

    def agrega_accesor(self, valores, tipo, componente=5126) -> int:
        if componente == 5126:
            datos = struct.pack("<%df" % len(valores), *valores)
        elif componente == 5125:
            datos = struct.pack("<%dI" % len(valores), *valores)
        else:
            datos = struct.pack("<%dH" % len(valores), *valores)
        vista = self._agrega(datos)
        acceso = {
            "bufferView": vista,
            "componentType": componente,
            "count": len(valores) // TIPOS[tipo],
            "type": tipo,
        }
        if tipo == "VEC3":
            n = acceso["count"]
            acceso["min"] = [min(valores[i * 3 + c] for i in range(n)) for c in range(3)]
            acceso["max"] = [max(valores[i * 3 + c] for i in range(n)) for c in range(3)]
        self.accesores.append(acceso)
        return len(self.accesores) - 1

    def copia_accesor(self, indice: int) -> int:
        if indice in self.mapa:
            return self.mapa[indice]
        acc = self.original.json["accessors"][indice]
        vista = self._agrega(self.original.datos_accesor(indice))
        nuevo = dict(acc)
        nuevo["bufferView"] = vista
        nuevo.pop("name", None)
        self.accesores.append(nuevo)
        self.mapa[indice] = len(self.accesores) - 1
        return self.mapa[indice]

    def escribe_malla(self, indice_malla: int, piezas) -> None:
        malla = self.doc["meshes"][indice_malla]
        primitivas = []
        for pieza in piezas:
            m = pieza["malla"]
            m.normales_suaves()
            posiciones = []
            for p in m.posiciones:
                posiciones.extend(p)
            normales = []
            for n in m.normales:
                normales.extend(n)
            indices = m.indices
            primitivas.append({
                "attributes": {
                    "POSITION": self.agrega_accesor(posiciones, "VEC3"),
                    "NORMAL": self.agrega_accesor(normales, "VEC3"),
                },
                "indices": self.agrega_accesor(
                    indices, "SCALAR", 5125 if len(indices) > 65535 else 5123),
                "material": pieza["material"],
            })
        malla["primitives"] = primitivas

    def copia_primitiva(self, primitiva) -> dict:
        """Copies a primitive from the original (accessories)."""
        puntos = self.original.posiciones(primitiva["attributes"]["POSITION"])
        indices = self.original.indices(primitiva["indices"])
        m = Malla()
        m.anade(puntos)
        m.indices = list(indices)
        return {"malla": m, "material": primitiva["material"]}

    def ajusta_esqueleto(self, mujer: bool = False) -> None:
        """Brings the shoulders closer to the body: the old models had the arms
        too open and the character looked too wide. In women the shoulder is
        even narrower."""
        hombro = 0.166 if mujer else 0.198
        for nodo in self.doc.get("nodes", []):
            nombre = nodo.get("name", "")
            if nombre.startswith("brazo_"):
                t = nodo.get("translation")
                if t:
                    t[0] = hombro if t[0] > 0 else -hombro

    def finaliza(self, ruta: str) -> None:
        doc = self.doc
        for anim in doc.get("animations", []):
            for muestra in anim.get("samplers", []):
                # The accessors of the animations are copied as they are: only
                # the indices inside the new file change.
                muestra["input"] = self.copia_accesor(muestra["input"])
                muestra["output"] = self.copia_accesor(muestra["output"])
        doc["accessors"] = self.accesores
        doc["bufferViews"] = self.vistas
        doc["buffers"] = [{"byteLength": len(self.binario)}]
        # The materials are drawn on both sides: the garments are fabrics open
        # at the front and are seen from the inside.
        for mat in doc.get("materials", []):
            mat["doubleSided"] = True
        escribir_glb(ruta, doc, bytes(self.binario))


def lineal(valor: int) -> float:
    """An sRGB channel (0-255) in linear, as glTF stores it."""
    c = valor / 255.0
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4


def pinta_modelo(ruta: str, paleta: dict, raiz: str | None = None) -> None:
    """Changes the colour of the materials of an already written .glb.

    The materials are named "c_<color>" (the colour in sRGB), so the palette is
    applied by the source colour. The name of the root node can also be
    changed, which is the one shown in the viewer.
    """
    glb = Glb(ruta)
    doc = json.loads(json.dumps(glb.json))
    for mat in doc.get("materials", []):
        nombre = mat.get("name", "")
        if not nombre.startswith("c_"):
            continue
        nuevo = paleta.get(nombre[2:])
        if not nuevo:
            continue
        mat["name"] = "c_" + nuevo
        pbr = mat.setdefault("pbrMetallicRoughness", {})
        pbr["baseColorFactor"] = [lineal(int(nuevo[i:i + 2], 16))
                                  for i in (0, 2, 4)] + [1.0]
    if raiz:
        for escena in doc.get("scenes", []):
            for indice in escena.get("nodes", [])[:1]:
                doc["nodes"][indice]["name"] = raiz
    escribir_glb(ruta, doc, glb.bin)


def escribir_glb(ruta: str, doc, binario: bytes) -> None:
    """Saves a .glb: the JSON in its chunk and the binary in its own."""
    texto = json.dumps(doc, separators=(",", ":")).encode("utf-8")
    texto += b" " * ((4 - len(texto) % 4) % 4)
    binario = binario + b"\x00" * ((4 - len(binario) % 4) % 4)
    total = 12 + 8 + len(texto) + 8 + len(binario)
    salida = bytearray()
    salida += struct.pack("<III", 0x46546C67, 2, total)
    salida += struct.pack("<II", len(texto), 0x4E4F534A) + texto
    salida += struct.pack("<II", len(binario), 0x004E4942) + binario
    with open(ruta, "wb") as f:
        f.write(salida)


# --------------------------------------------------------------------------- #
# Head profile                                                                      #
# --------------------------------------------------------------------------- #

# (y, rx, rz, cz) from the forehead to the nape. The face looks towards +z.
PERFIL = [
    (-0.056, 0.017, 0.023, 0.017),
    (-0.048, 0.026, 0.035, 0.027),
    (-0.040, 0.036, 0.044, 0.023),
    (-0.030, 0.047, 0.055, 0.018),
    (-0.019, 0.056, 0.063, 0.012),
    (-0.008, 0.064, 0.070, 0.007),
    (0.008, 0.071, 0.077, 0.004),
    (0.026, 0.078, 0.084, 0.001),
    (0.048, 0.083, 0.088, 0.000),
    (0.072, 0.084, 0.089, -0.001),
    (0.100, 0.081, 0.087, -0.003),
    (0.130, 0.074, 0.080, -0.006),
    (0.160, 0.060, 0.065, -0.009),
    (0.185, 0.038, 0.043, -0.011),
    (0.200, 0.015, 0.018, -0.011),
]

Y_CARA = 0.060          # height of the eyes
Y_BOCA = -0.008         # height of the mouth
Y_NARIZ = 0.026         # tip of the nose
Y_CIMA = 0.200          # crown of the head

# A woman's skull: the jaw is narrower and the occiput fuller.
# The proportions are adjusted over the base profile.
PERFIL_MUJER = [
    (-0.056, 0.015, 0.021, 0.017),
    (-0.048, 0.023, 0.032, 0.026),
    (-0.040, 0.032, 0.039, 0.022),
    (-0.030, 0.041, 0.048, 0.017),
    (-0.019, 0.048, 0.055, 0.012),
    (-0.008, 0.055, 0.062, 0.007),
    (0.008, 0.061, 0.068, 0.004),
    (0.026, 0.067, 0.073, 0.001),
    (0.048, 0.071, 0.077, 0.000),
    (0.072, 0.072, 0.078, -0.001),
    (0.100, 0.070, 0.076, -0.003),
    (0.130, 0.065, 0.071, -0.006),
    (0.160, 0.055, 0.061, -0.009),
    (0.185, 0.036, 0.041, -0.011),
    (0.200, 0.014, 0.017, -0.011),
]

# An older person's skull: the forehead sinks a little over the eyebrows, the
# cheekbones stand out and the jaw narrows with age.
PERFIL_MAYOR = [
    (-0.056, 0.016, 0.022, 0.017),
    (-0.048, 0.025, 0.034, 0.026),
    (-0.040, 0.035, 0.042, 0.022),
    (-0.030, 0.045, 0.053, 0.018),
    (-0.019, 0.054, 0.061, 0.012),
    (-0.008, 0.061, 0.068, 0.007),
    (0.008, 0.068, 0.074, 0.004),
    (0.026, 0.075, 0.081, 0.001),
    (0.048, 0.081, 0.086, 0.000),
    (0.072, 0.083, 0.088, -0.001),
    (0.100, 0.078, 0.084, -0.003),
    (0.130, 0.071, 0.077, -0.006),
    (0.160, 0.057, 0.062, -0.009),
    (0.185, 0.036, 0.041, -0.011),
    (0.200, 0.014, 0.017, -0.011),
]


def perfil_en(y, perfil=None):
    """Radius of the skull at height y, interpolating the profile."""
    if perfil is None:
        perfil = PERFIL
    if y <= perfil[0][0]:
        p = perfil[0]
        return p[1], p[2], p[3]
    if y >= perfil[-1][0]:
        p = perfil[-1]
        return p[1], p[2], p[3]
    for i in range(len(perfil) - 1):
        a, b = perfil[i], perfil[i + 1]
        if a[0] <= y <= b[0]:
            t = (y - a[0]) / (b[0] - a[0])
            return (a[1] + (b[1] - a[1]) * t,
                    a[2] + (b[2] - a[2]) * t,
                    a[3] + (b[3] - a[3]) * t)
    return perfil[-1][1:]


# --------------------------------------------------------------------------- #
# The pieces of the body                                                            #
# --------------------------------------------------------------------------- #

def camino_cadera(mujer: bool):
    camino = [
        (0.0, 0.060, 0.0, 0.150, 0.109),
        (0.0, 0.000, 0.0, 0.158, 0.114),
        (0.0, -0.100, 0.0, 0.166, 0.121),
        (0.0, -0.220, 0.0, 0.178, 0.131),
        (0.0, -0.340, 0.0, 0.190, 0.141),
        (0.0, -0.440, 0.0, 0.198, 0.147),
        (0.0, -0.486, 0.0, 0.199, 0.147),
        # The hem trim: a band of cloth that finishes off the skirt.
        (0.0, -0.497, 0.0, 0.207, 0.155),
        (0.0, -0.512, 0.0, 0.208, 0.156),
        (0.0, -0.522, 0.0, 0.203, 0.151),
    ]
    if mujer:
        # An older woman: narrow waist, fuller hips and skirt.
        camino = [
            (0.0, 0.060, 0.0, 0.126, 0.094),
            (0.0, 0.000, 0.0, 0.132, 0.098),
            (0.0, -0.080, 0.0, 0.146, 0.106),
            (0.0, -0.180, 0.0, 0.168, 0.121),
            (0.0, -0.300, 0.0, 0.190, 0.136),
            (0.0, -0.420, 0.0, 0.206, 0.147),
            (0.0, -0.486, 0.0, 0.213, 0.152),
            (0.0, -0.497, 0.0, 0.221, 0.160),
            (0.0, -0.512, 0.0, 0.222, 0.161),
            (0.0, -0.522, 0.0, 0.217, 0.155),
        ]
    return camino


def frente_falda(y_torso: float, mujer: bool) -> float:
    """Z in front of the skirt at height y (in torso coordinates)."""
    yc = y_torso + 0.05
    camino = camino_cadera(mujer)
    for a, b in zip(camino, camino[1:]):
        if b[1] <= yc <= a[1]:
            t = (yc - b[1]) / (a[1] - b[1])
            return (b[4] + (a[4] - b[4]) * t) * 1.06
    return camino[-1][4] * 1.06


def pieza_cadera(mujer: bool):
    tunica, manto = Malla(), Malla()
    camino = camino_cadera(mujer)
    # Vertical folds that open towards the hem. The big folds alternate with
    # thinner ones, but never go past the same width: if the cloth grew more
    # than the clearance of the cloak, the skirt would peek out underneath.
    pliegue = 0.055 if mujer else 0.062

    def plegado(ang, t):
        ancho = 0.72 * math.cos(8 * ang) + 0.28 * math.cos(5 * ang + 0.8)
        return 1.0 + pliegue * t ** 2.0 * ancho

    solid(tunica, camino, 40, mod=plegado)

    # The cloak is the outer garment: the first ring is born gathered under the
    # belt (it stays hidden) and from there it falls in panels down to the hem.
    # The clearance is baked into the radii so it can be tuned ring by ring:
    # that way the inner face never crosses the tunic.
    t0 = 0.020
    rxT = camino[1][3] + (camino[2][3] - camino[1][3]) * (t0 / (camino[1][1] - camino[2][1]))
    rzT = camino[1][4] + (camino[2][4] - camino[1][4]) * (t0 / (camino[1][1] - camino[2][1]))
    manto_camino = [(0.0, t0, 0.0, rxT + 0.008, rzT + 0.008)]
    manto_camino += [(x, y, z, rx + 0.014, rz + 0.014) for x, y, z, rx, rz in camino[1:]]
    def abertura(y):
        avance = min(1.0, max(0.0, (0.0 - y) / 0.512))
        return math.radians((33 + 10 * avance) if mujer else (29 + 8 * avance))

    concha(manto, manto_camino, abertura, 0.006, 28)
    return tunica, manto


def pliegues_tela(ang, t):
    """Soft folds of the clothing: two-stripes that come and go over the chest.

    The amplitude fades at the ends of the garment (the neck and the hem) and
    is small enough for the cloth never to cross the cloak.
    """
    return 1.0 + 0.016 * math.sin(math.pi * t) * math.cos(6 * ang)


def pieza_torso(mujer: bool):
    tunica, manto, piel, cinto = Malla(), Malla(), Malla(), Malla()
    pecho = [
        (0.0, -0.060, 0.0, 0.145, 0.101),
        (0.0, 0.000, 0.0, 0.146, 0.101),
        (0.0, 0.060, 0.0, 0.150, 0.104),
        (0.0, 0.130, 0.0, 0.158, 0.109),
        (0.0, 0.230, 0.0, 0.170, 0.114),
        (0.0, 0.320, 0.0, 0.178, 0.114),
        (0.0, 0.390, 0.0, 0.180, 0.110),
        (0.0, 0.432, 0.0, 0.160, 0.100),
        (0.0, 0.458, 0.0, 0.108, 0.082),
        (0.0, 0.478, 0.0, 0.062, 0.056),
    ]
    cinturon = [
        (0.0, -0.040, 0.0, 0.168, 0.120),
        (0.0, -0.006, 0.0, 0.170, 0.121),
        (0.0, 0.026, 0.0, 0.167, 0.118),
    ]
    cuello = [
        (0.0, 0.40, 0.004, 0.046, 0.043),
        (0.0, 0.46, 0.002, 0.038, 0.036),
        (0.0, 0.52, 0.000, 0.037, 0.035),
        (0.0, 0.56, -0.002, 0.040, 0.038),
    ]
    capa = [
        (0.0, 0.478, 0.0, 0.070, 0.066),
        (0.0, 0.462, 0.0, 0.118, 0.098),
        (0.0, 0.440, 0.0, 0.166, 0.122),
        (0.0, 0.390, 0.0, 0.198, 0.138),
        (0.0, 0.300, 0.0, 0.208, 0.144),
        (0.0, 0.180, 0.0, 0.204, 0.142),
        (0.0, 0.070, 0.0, 0.200, 0.140),
    ]
    if mujer:
        # Narrow and dropped shoulders, tight waist, chest with volume and a
        # lighter cloak: that way the silhouette reads as female and not as a
        # box with shoulder pads.
        pecho = [
            (0.0, -0.060, 0.0, 0.121, 0.090),
            (0.0, 0.000, 0.0, 0.116, 0.087),
            (0.0, 0.060, 0.0, 0.118, 0.088),
            (0.0, 0.140, 0.0, 0.130, 0.094),
            (0.0, 0.190, 0.0, 0.136, 0.098),
            (0.0, 0.240, 0.0, 0.140, 0.101),
            (0.0, 0.290, 0.0, 0.143, 0.099),
            (0.0, 0.340, 0.0, 0.142, 0.095),
            (0.0, 0.390, 0.0, 0.138, 0.090),
            (0.0, 0.422, 0.0, 0.144, 0.086),
            (0.0, 0.452, 0.0, 0.110, 0.074),
            (0.0, 0.475, 0.0, 0.056, 0.050),
        ]
        cinturon = [
            (0.0, -0.040, 0.0, 0.144, 0.106),
            (0.0, -0.006, 0.0, 0.147, 0.108),
            (0.0, 0.026, 0.0, 0.144, 0.105),
        ]
        cuello = [
            (0.0, 0.40, 0.004, 0.040, 0.038),
            (0.0, 0.46, 0.002, 0.033, 0.032),
            (0.0, 0.52, 0.000, 0.032, 0.031),
            (0.0, 0.56, -0.002, 0.035, 0.033),
        ]
        capa = [
            (0.0, 0.475, 0.0, 0.082, 0.074),
            (0.0, 0.462, 0.0, 0.126, 0.108),
            (0.0, 0.440, 0.0, 0.164, 0.128),
            (0.0, 0.390, 0.0, 0.182, 0.132),
            (0.0, 0.300, 0.0, 0.184, 0.132),
            (0.0, 0.180, 0.0, 0.180, 0.130),
            (0.0, 0.075, 0.0, 0.174, 0.126),
        ]
    if mujer:
        # The tunic is woven by hand to be able to push the chest outwards
        # continuously: two soft lobes without a seam or a stuck-on piece.
        filas = []
        for indice, (_x, y, _z, rx, rz) in enumerate(pecho):
            t = indice / max(1, len(pecho) - 1)
            fila = seccion(y, rx, rz, 0.0, 0.0, 32)
            b = 0.0
            if 0.150 < y < 0.370:
                b = math.sin(math.pi * (y - 0.150) / 0.220) ** 2
            nueva = []
            for k, (px, py, pz) in enumerate(fila):
                ang = TAU * k / len(fila)
                # Folds of the cloth: they run over the chest and fade at the edges.
                ancho = pliegues_tela(ang, t)
                if b > 0.0 and pz > 0.0:
                    g = math.exp(-((abs(px) - 0.054) / 0.034) ** 2)
                    pz += 0.017 * b * g
                nueva.append((px * ancho, py, pz * ancho))
            filas.append(nueva)
        costuras(tunica, filas, True)
    else:
        solid(tunica, pecho, 24, mod=pliegues_tela)

    # Neck of the tunic: a band that surrounds the base of the neck.
    solapa = [
        (0.0, 0.462, 0.002, 0.112, 0.090),
        (0.0, 0.476, 0.002, 0.080, 0.068),
        (0.0, 0.488, 0.002, 0.064, 0.056),
    ]
    if mujer:
        solapa = [
            (0.0, 0.458, 0.002, 0.100, 0.080),
            (0.0, 0.474, 0.002, 0.074, 0.062),
            (0.0, 0.486, 0.002, 0.056, 0.050),
        ]
    solid(tunica, solapa, 18)

    # Second turn of the neck: two bands of cloth, not one.
    if mujer:
        segundo = [
            (0.0, 0.448, 0.002, 0.118, 0.079),
            (0.0, 0.434, 0.002, 0.134, 0.085),
        ]
    else:
        segundo = [
            (0.0, 0.452, 0.002, 0.124, 0.090),
            (0.0, 0.438, 0.002, 0.152, 0.100),
        ]
    solid(tunica, segundo, 20)

    if not mujer:
        # Chest seam: a central seam that goes down from the neck to the belt,
        # like hand-sewn tunics.
        def rz_pecho(y):
            for a, b in zip(pecho, pecho[1:]):
                if b[1] <= y <= a[1]:
                    t = (y - b[1]) / (a[1] - b[1])
                    return b[4] + (a[4] - b[4]) * t
            return pecho[-1][4]

        costura = []
        for y in (0.442, 0.380, 0.300, 0.210, 0.120, 0.040, -0.020):
            costura.append((0.0, y, rz_pecho(y) + 0.004, 0.004, 0.004))
        tubo(tunica, costura, 6)

    # Neck: it comes out of the chest and goes into the head.
    solid(piel, cuello, 14)

    # Belt: band, knot and two ends that hang over the skirt.
    solid(cinto, cinturon, 20)
    f0 = frente_falda(-0.004, mujer)
    elipsoide(cinto, (0.052, -0.004, f0 + 0.006), (0.024, 0.022, 0.018), 12, 6)
    tubo(cinto, [
        (0.060, -0.010, frente_falda(-0.010, mujer) + 0.007, 0.015, 0.005),
        (0.068, -0.060, frente_falda(-0.060, mujer) + 0.007, 0.016, 0.005),
        (0.072, -0.130, frente_falda(-0.130, mujer) + 0.007, 0.014, 0.004),
        (0.066, -0.195, frente_falda(-0.195, mujer) + 0.007, 0.010, 0.004),
    ], 8)
    tubo(cinto, [
        (0.034, -0.010, frente_falda(-0.010, mujer) + 0.006, 0.013, 0.005),
        (0.028, -0.050, frente_falda(-0.050, mujer) + 0.006, 0.014, 0.004),
        (0.032, -0.105, frente_falda(-0.105, mujer) + 0.006, 0.011, 0.004),
    ], 8)
    # A second strap, thinner, over the belt.
    if mujer:
        correa = [
            (0.0, 0.038, 0.0, 0.124, 0.092),
            (0.0, 0.052, 0.0, 0.122, 0.091),
        ]
    else:
        correa = [
            (0.0, 0.038, 0.0, 0.154, 0.107),
            (0.0, 0.052, 0.0, 0.156, 0.109),
        ]
    solid(cinto, correa, 20)

    # Cloak: it falls from the shoulders and opens at the front, more and more towards the hem.
    def abertura(y):
        avance = min(1.0, max(0.0, (0.478 - y) / 0.408))
        return math.radians((34 + 12 * avance) if mujer else (30 + 8 * avance))

    concha(manto, capa, abertura, 0.008, 24,
           holgura=0.010 if mujer else 0.012)

    # Trim of the cloak: a band runs along the two edges of the opening.
    holgura = 0.010 if mujer else 0.012

    def radio_manto(y):
        for a, b in zip(capa, capa[1:]):
            if b[1] <= y <= a[1]:
                t = (y - b[1]) / (a[1] - b[1])
                return (b[3] + (a[3] - b[3]) * t, b[4] + (a[4] - b[4]) * t)
        return (capa[-1][3], capa[-1][4])

    def borde(y, lado):
        rx, rz = radio_manto(y)
        ang = math.pi / 2 + lado * abertura(y)
        return punto_anillo(ang, rx + holgura + 0.004, rz + holgura + 0.004,
                            0.0, 0.0, y)

    for lado in (-1, 1):
        camino_borde = []
        for _x, y, _z, _rx, _rz in capa[1:]:
            px, py, pz = borde(y, lado)
            camino_borde.append((px, py, pz, 0.005, 0.005))
        if len(camino_borde) >= 2:
            tubo(manto, camino_borde, 6)

    # Clasp: the fastening that holds the cloak over the chest.
    y_broche = 0.400
    px, py, pz = borde(y_broche, 1)
    elipsoide(manto, (px * 1.02, py, pz * 1.02), (0.010, 0.017, 0.017), 12, 6)
    return tunica, manto, piel, cinto


def pieza_brazo(mujer: bool = False):
    manga = Malla()
    if mujer:
        # The woman's shoulder is round and goes under the tunic: if the sleeve
        # goes straight up, the arm comes out like a box stuck to the side.
        # The offset on x sinks the shoulder towards the body (the right arm is
        # mirrored afterwards, so that it points inwards on both sides).
        solid(manga, [
            (-0.038, 0.030, 0.0, 0.030, 0.030),
            (-0.032, 0.014, 0.0, 0.040, 0.039),
            (-0.020, -0.004, 0.0, 0.046, 0.045),
            (-0.006, -0.020, 0.0, 0.049, 0.048),
            (0.0, -0.040, 0.0, 0.046, 0.046),
            (0.0, -0.100, 0.0, 0.044, 0.044),
            (0.0, -0.200, 0.0, 0.041, 0.041),
            (0.0, -0.300, 0.0, 0.039, 0.039),
        ], 14)
    else:
        solid(manga, [
            (0.0, 0.058, 0.0, 0.040, 0.040),
            (0.0, 0.040, 0.0, 0.058, 0.058),
            (0.0, 0.012, 0.0, 0.064, 0.063),
            (0.0, -0.040, 0.0, 0.060, 0.059),
            (0.0, -0.100, 0.0, 0.056, 0.056),
            (0.0, -0.190, 0.0, 0.052, 0.052),
            (0.0, -0.300, 0.0, 0.047, 0.047),
        ], 14)
    return manga


def pieza_antebrazo(mujer: bool = False):
    manga, piel = Malla(), Malla()
    if mujer:
        solid(manga, [
            # The forearm sleeve starts inside the arm sleeve: if not, the
            # elbow shows a step of cloth.
            (0.0, 0.060, 0.0, 0.037, 0.037),
            (0.0, 0.030, 0.0, 0.039, 0.039),
            (0.0, 0.005, 0.0, 0.044, 0.044),
            (0.0, -0.075, 0.0, 0.044, 0.044),
            (0.0, -0.108, 0.0, 0.041, 0.041),
            # The cuff: the cloth is finished off with a wider turn.
            (0.0, -0.120, 0.0, 0.047, 0.047),
            (0.0, -0.134, 0.0, 0.048, 0.048),
            (0.0, -0.142, 0.0, 0.043, 0.043),
        ], 14)
        solid(piel, [
            (0.0, -0.100, 0.0, 0.038, 0.038),
            (0.0, -0.160, 0.0, 0.037, 0.037),
            (0.0, -0.225, 0.0, 0.032, 0.032),
            (0.0, -0.265, 0.0, 0.028, 0.028),
        ], 14)
        return manga, piel
    solid(manga, [
        (0.0, 0.060, 0.0, 0.050, 0.050),
        (0.0, 0.005, 0.0, 0.052, 0.052),
        (0.0, -0.070, 0.0, 0.049, 0.049),
        (0.0, -0.114, 0.0, 0.047, 0.047),
        # The cuff: the cloth is finished off with a wider turn.
        (0.0, -0.126, 0.0, 0.053, 0.053),
        (0.0, -0.140, 0.0, 0.054, 0.054),
        (0.0, -0.148, 0.0, 0.049, 0.049),
    ], 14)
    solid(piel, [
        (0.0, -0.105, 0.0, 0.043, 0.043),
        (0.0, -0.160, 0.0, 0.041, 0.041),
        (0.0, -0.225, 0.0, 0.036, 0.036),
        (0.0, -0.268, 0.0, 0.030, 0.030),
    ], 14)
    return manga, piel



def pieza_mano():
    piel = Malla()
    # Palm: flat, with the wrist narrower than the knuckles.
    solid(piel, [
        (0.0, 0.016, 0.002, 0.023, 0.027),
        (0.0, -0.002, 0.005, 0.029, 0.022),
        (0.0, -0.030, 0.005, 0.034, 0.020),
        (0.0, -0.052, 0.004, 0.033, 0.018),
    ], 12, dureza=3.0)
    # Fingers: four, of different length, with knuckles and curved towards the palm.
    for i in range(4):
        x = -0.0205 + i * 0.0138
        largo = 0.062 - abs(i - 1.1) * 0.0055
        camino = []
        for j in range(7):
            u = j / 6
            r = 0.0078 * (1.0 - 0.52 * u) * (1.0 + 0.08 * math.sin(u * 3.2))
            camino.append((x + 0.0016 * math.sin(u * 2.6) * (i - 1.5),
                           -0.050 - largo * u,
                           0.003 + 0.018 * u * u,
                           r, r))
        tubo(piel, camino, 8)
    # Thumb.
    camino = []
    for j in range(6):
        u = j / 5
        r = 0.0086 * (1.0 - 0.48 * u)
        camino.append((0.026 + 0.019 * u,
                       -0.034 - 0.032 * u,
                       0.008 + 0.030 * u,
                       r, r))
    tubo(piel, camino, 8)
    return piel


def pieza_muslo():
    tunica = Malla()
    # Narrower sideways than frontally: the thigh always stays inside the
    # skirt (which in the woman measures only 0.132 of radius at hip height)
    # without ceasing to fill the gap of the knee.
    solid(tunica, [
        (0.0, 0.030, 0.0, 0.040, 0.072),
        (0.0, -0.080, 0.0, 0.048, 0.070),
        (0.0, -0.200, 0.0, 0.052, 0.066),
        (0.0, -0.320, 0.0, 0.054, 0.060),
        (0.0, -0.420, 0.0, 0.054, 0.056),
    ], 12)
    return tunica


def pieza_pierna():
    piel = Malla()
    solid(piel, [
        (0.0, 0.060, 0.0, 0.054, 0.054),
        (0.0, 0.000, 0.0, 0.050, 0.050),
        (0.0, -0.070, 0.0, 0.057, 0.057),
        (0.0, -0.160, 0.0, 0.053, 0.053),
        (0.0, -0.260, 0.0, 0.043, 0.043),
        (0.0, -0.340, 0.0, 0.035, 0.035),
        (0.0, -0.400, 0.0, 0.031, 0.031),
    ], 12)
    return piel


def banda_anillo(malla, y0, y1, rx, rz, n=16):
    """A strap around a limb: two ellipses at different heights."""
    fila0 = []
    fila1 = []
    for k in range(n):
        ang = TAU * k / n
        c, s = math.cos(ang), math.sin(ang)
        fila0.append((rx * c, y0, rz * s))
        fila1.append((rx * c, y1, rz * s))
    a = malla.anade(fila0)
    b = malla.anade(fila1)
    for j in range(n):
        j2 = (j + 1) % n
        malla.quad(a[j], b[j], b[j2], a[j2])


def pieza_pie():
    piel, sandal = Malla(), Malla()
    # The foot goes forwards (+z).
    solid(piel, [
        (0.0, 0.012, -0.030, 0.033, 0.038),
        (0.0, -0.008, -0.012, 0.037, 0.050),
        (0.0, -0.030, 0.020, 0.039, 0.068),
        (0.0, -0.046, 0.062, 0.039, 0.076),
        (0.0, -0.054, 0.100, 0.035, 0.068),
        (0.0, -0.056, 0.126, 0.025, 0.050),
    ], 12, dureza=2.8)
    # Toes: the big one, next to the thumb, and the other four, shorter.
    dedos = [
        (0.016, 0.012, 0.010, 0.128, 0.026),
        (0.003, 0.009, 0.009, 0.132, 0.022),
        (-0.007, 0.008, 0.008, 0.130, 0.019),
        (-0.016, 0.007, 0.007, 0.126, 0.016),
        (-0.024, 0.006, 0.006, 0.120, 0.013),
    ]
    for x, rx, ry, z, rz in dedos:
        elipsoide(piel, (x, -0.052, z), (rx, ry, rz), 8, 4)
    # Sole: it follows the sole of the foot and goes up a little by the toe.
    solid(sandal, [
        (0.0, -0.014, -0.004, 0.030, 0.038),
        (0.0, -0.042, 0.020, 0.034, 0.060),
        (0.0, -0.058, 0.062, 0.034, 0.066),
        (0.0, -0.064, 0.096, 0.030, 0.054),
        (0.0, -0.064, 0.118, 0.024, 0.040),
    ], 12, dureza=2.8)
    # Instep strap.
    solid(sandal, [
        (0.0, -0.030, 0.046, 0.041, 0.022),
        (0.0, -0.018, 0.046, 0.042, 0.023),
    ], 12, dureza=2.8)
    # Strap of the toes.
    solid(sandal, [
        (0.0, -0.062, 0.112, 0.031, 0.014),
        (0.0, -0.050, 0.112, 0.032, 0.015),
    ], 12, dureza=2.8)
    # Ankle strap.
    banda_anillo(sandal, 0.004, -0.002, 0.051, 0.051, 16)
    return piel, sandal


# The head                                                                         #
# --------------------------------------------------------------------------- #

def banda_cabeza(malla, y0, y1, a0, a1, holgura=0.009, n=16, perfil=None):
    """A band stuck to the skull, between two angles (radians).

    `holgura` can be a number or a function of the angle: that way the band
    stays stuck to the forehead and separates a little at the sides, above the
    hair.
    """
    fila0 = []
    fila1 = []
    for k in range(n + 1):
        ang = a0 + (a1 - a0) * k / n
        h = holgura(ang) if callable(holgura) else holgura
        rx0, rz0, cz0 = perfil_en(y0, perfil)
        rx1, rz1, cz1 = perfil_en(y1, perfil)
        fila0.append(punto_anillo(ang, rx0 + h, rz0 + h, cz0, 0.0, y0))
        fila1.append(punto_anillo(ang, rx1 + h, rz1 + h, cz1, 0.0, y1))
    a = malla.anade(fila0)
    b = malla.anade(fila1)
    for j in range(n):
        malla.quad(a[j], b[j], b[j + 1], a[j + 1])


def radio_melena(y, perfil, grosor=0.012):
    """The radius of the hair at height y: it follows the skull and falls without closing.

    The skull profile narrows down to the chin, and the hair of the old models
    closed with it until it ended in a point. Here, from the neck downwards,
    the hair falls straight over the shoulders.
    """
    if y >= 0.02:
        rx, rz, cz = perfil_en(y, perfil)
        return rx + grosor, rz + grosor, cz
    rx, rz, cz = perfil_en(0.02, perfil)
    k = min(1.0, (0.02 - y) / 0.14)
    return ((rx + grosor) * (1.0 + 0.10 * k),
            (rz + grosor) * (1.0 + 0.08 * k),
            cz - 0.012 * k)


def radio_barba(y, perfil, grosor=0.011):
    """The radius of the beard: it follows the jaw and hangs without tapering."""
    if y >= -0.020:
        rx, rz, cz = perfil_en(y, perfil)
        return rx + grosor, rz + grosor, cz
    rx, rz, cz = perfil_en(-0.020, perfil)
    k = min(1.0, (-0.020 - y) / 0.12)
    return ((rx + grosor) * (1.0 - 0.45 * k),
            (rz + grosor) * (1.0 - 0.28 * k),
            cz + 0.008 * k)


def radio_velo(y, perfil, grosor=0.014):
    """The radius of the veil and of the hood: it hugs the skull and falls to the shoulders."""
    if y >= 0.06:
        rx, rz, cz = perfil_en(y, perfil)
        return rx + grosor, rz + grosor, cz
    rx, rz, cz = perfil_en(0.06, perfil)
    k = min(1.0, (0.06 - y) / 0.16)
    return ((rx + grosor) * (1.0 + 0.10 * k),
            (rz + grosor) * (1.0 + 0.08 * k),
            cz - 0.014 * k)


def y_top_barba(ang):
    """How far the beard goes up: under the lip on the face, to the sideburn at the sides."""
    d = abs(((ang - math.pi / 2 + math.pi) % TAU) - math.pi)
    return -0.024 + 0.060 * min(1.0, d / 1.2) ** 1.3


def y_fondo_barba(ang, fondo):
    """How far the beard goes down: it hangs under the chin and rises towards the jaw."""
    d = abs(((ang - math.pi / 2 + math.pi) % TAU) - math.pi)
    u = min(1.0, d / math.radians(88))
    return fondo + (0.004 - fondo) * u ** 2.2


def casquete(malla, perfil, corte, grosor=0.016, borde=0.004, n=32, k=7):
    """The hair stuck to the skull: it is born at the crown and goes down to the parting.

    The thickness thins out towards the edge, so that the hair is born from the
    scalp instead of staying like a cap on top of the head.
    """
    for i in range(n):
        t0 = TAU * i / n
        t1 = TAU * (i + 1) / n
        tiras = ([], [])
        for j in range(k + 1):
            u = j / k
            g = borde + (grosor - borde) * (1.0 - u ** 2.5)
            for t, tira in ((t0, tiras[0]), (t1, tiras[1])):
                y = Y_CIMA + (corte(t) - Y_CIMA) * u
                rx, rz, cz = perfil_en(y, perfil)
                tira.append(punto_anillo(t, rx + g, rz + g, cz, 0.0, y))
        a = malla.anade(tiras[0])
        b = malla.anade(tiras[1])
        for j in range(k):
            malla.quad(a[j], b[j], b[j + 1], a[j + 1])


def copete(malla, perfil, grosor=0.016, alto=0.012):
    """The finish of the crown: it closes the cap and gives it volume."""
    rx, rz, cz = perfil_en(Y_CIMA, perfil)
    elipsoide(malla, (0.0, Y_CIMA - 0.004, cz), (rx + grosor, alto, rz + grosor), 12, 5)


def melena(malla, perfil, abertura=math.radians(42), grosor=0.012,
           y_top=0.150, y_fondo=-0.115, n=22, k=7):
    """The long hair: it falls behind the shoulders and leaves the face free."""
    inicio = math.pi / 2 + abertura
    arco = TAU - 2 * abertura
    for i in range(n):
        t0 = inicio + arco * i / n
        t1 = inicio + arco * (i + 1) / n
        tiras = ([], [])
        for j in range(k + 1):
            y = y_top + (y_fondo - y_top) * j / k
            rx, rz, cz = radio_melena(y, perfil, grosor)
            tiras[0].append(punto_anillo(t0, rx, rz, cz, 0.0, y))
            tiras[1].append(punto_anillo(t1, rx, rz, cz, 0.0, y))
        a = malla.anade(tiras[0])
        b = malla.anade(tiras[1])
        for j in range(k):
            malla.quad(a[j], b[j], b[j + 1], a[j + 1])


def mechones(malla, perfil, n, corte, grosor=0.017, radio=0.0055, ondas=0.05,
             y_fondo=None, pasos=7, lados=6, radio_fn=None, fase=0.0,
             a0=0.0, a1=TAU, aplastar=0.45, recorte=0.004):
    """Locks that fall from the crown: they give volume and relief to the hair.

    `a0` and `a1` limit the arc they cover (the long hair leaves the face
    free) and `recorte` makes them end a little before the parting, so that
    they do not peek out as fringes hanging over the forehead.
    """
    for i in range(n):
        t = a0 + (a1 - a0) * (i + 0.5) / n
        if y_fondo is not None:
            y_fin = y_fondo
        else:
            y_fin = corte(t) + recorte + 0.004 * math.sin(i * 2.3)
        camino = []
        for j in range(pasos + 1):
            u = j / pasos
            y = (Y_CIMA - 0.006) + (y_fin - (Y_CIMA - 0.006)) * u
            if radio_fn is not None:
                rx, rz, cz = radio_fn(y, perfil, grosor)
            else:
                rx, rz, cz = perfil_en(y, perfil)
                rx, rz, cz = rx + grosor, rz + grosor, cz
            g = 0.003 * math.sin(math.pi * u)
            ang = t + ondas * math.sin(u * 5.0 + fase + i * 1.7)
            x = (rx + g) * math.cos(ang)
            z = cz + (rz + g) * math.sin(ang)
            r = radio * (0.15 + 0.85 * math.sin(math.pi * min(1.0, 0.12 + u * 0.88)) ** 0.8)
            camino.append((x, y, z, r, r * aplastar))
        tubo(malla, camino, lados)


def pieza_cabeza(pelo_largo=False, barba=False, banda=False, anillo=False,
                  turbante=False, velo=False, pluma=False, capucha=False,
                  perfil=None, mayor=False, canas=None,
                  pelo="corto", barba_estilo="corta", flequillo=False,
                  velo_estilo="velo",
                  cejas=1.0, nariz=1.0, ojos=1.0, boca=1.0,
                  mandibula=1.0, frente=1.0):
    """Returns a mesh for each role: skin, eyes, pupils, hair, lips and the
    headwear (band, ring, turban, veil and plume).

    `perfil` is the skull profile (base, woman's or older person's) and
    `mayor` adds the features of age: more marked eyebrows, furrows on the
    forehead, bags under the eyes and a nasolabial fold.

    The features rest on the surface of the skull (`z_cara`), so they fit the
    same in a wide skull as in a narrow one. `pelo` and `barba_estilo` choose
    the hairstyle and the beard; `cejas`, `nariz`, `ojos`, `boca`, `mandibula`
    and `frente` scale each feature so that two characters do not look alike.
    `velo_estilo` chooses the head garment: "velo" (the blanket) or "cinta" (a
    diadem over the loose hair).
    """
    m = {nombre: Malla() for nombre in
         ("piel", "ojos", "pupilas", "pelo", "labios", "banda", "anillo",
          "turbante", "velo", "pluma", "capucha")}
    piel, m_ojos, m_pupilas = m["piel"], m["ojos"], m["pupilas"]
    m_pelo, m_labios = m["pelo"], m["labios"]
    n = 20
    if perfil is None:
        perfil = PERFIL
    perfil = perfil_ajustado(perfil, mandibula, frente)

    # Skull.
    filas = [seccion(y, rx, rz, cz, 0.0, n) for (y, rx, rz, cz) in perfil]
    costuras(piel, filas, True)

    # --- Eyes: sclera, iris and eyelids ---
    for lado in (-1, 1):
        cx = lado * 0.030
        disco_cara(m_ojos, cx, Y_CARA, 0.0130 * ojos, 0.0070 * ojos, 0.0018,
                   perfil, n=16, anillos=3, almendra=0.45)
        disco_cara(m_pupilas, cx, Y_CARA - 0.0004, 0.0056 * ojos, 0.0058 * ojos,
                   0.0034, perfil, n=12, anillos=2)
        # The line of the eyelashes closes the eye on top.
        camino = []
        for k in range(9):
            t = k / 8
            x = cx + lado * (-0.0138 + 0.0276 * t) * ojos
            y = Y_CARA + 0.0074 * ojos * (1.0 - (2 * t - 1) ** 2) ** 0.6
            camino.append((x, y, z_cara(x, y, perfil) + 0.0026, 0.0012, 0.0012))
        tubo(m_pupilas, camino, 5)
        # The eyelid: a fold of skin above the eye.
        camino = []
        for k in range(9):
            t = k / 8
            x = cx + lado * (-0.0152 + 0.0304 * t) * ojos
            y = Y_CARA + 0.0092 * ojos * (1.0 - (2 * t - 1) ** 2) ** 0.6 + 0.0008
            camino.append((x, y, z_cara(x, y, perfil) + 0.0018, 0.0018, 0.0030))
        tubo(piel, camino, 6)

    # --- Eyebrows ---
    for lado in (-1, 1):
        camino = []
        for k in range(9):
            t = k / 8
            x = lado * (0.012 + 0.038 * t)
            arco = math.sin(math.pi * t)
            y = Y_CARA + 0.0175 + 0.0040 * arco - 0.0030 * t
            g = cejas * (0.55 + 0.45 * arco) * (1.25 if mayor else 1.0)
            camino.append((x, y, z_cara(x, y, perfil) + 0.0028, 0.0022 * g, 0.0034 * g))
        tubo(m_pelo, camino, 6)

    # --- Nose: bridge, tip and wings ---
    camino = []
    for (y, ancho, fondo) in ((0.046, 0.0034, 0.0022), (0.038, 0.0044, 0.0050),
                              (0.030, 0.0060, 0.0090), (0.023, 0.0078, 0.0125),
                              (0.017, 0.0070, 0.0092), (0.012, 0.0045, 0.0042)):
        camino.append((0.0, y, z_cara(0.0, y, perfil) + fondo * nariz * 0.40,
                       ancho * nariz, fondo * nariz * 0.90))
    tubo(piel, camino, 8)
    for lado in (-1, 1):
        x = lado * 0.0060 * nariz
        elipsoide(piel, (x, 0.0148, z_cara(x, 0.0148, perfil) + 0.0006),
                  (0.0038 * nariz, 0.0034, 0.0034), 8, 5)

    # --- Mouth: two lips and the line that separates them ---
    disco_cara(m_labios, 0.0, Y_BOCA + 0.0032, 0.0180 * boca, 0.0038 * boca,
               0.0016, perfil, n=16, anillos=3, almendra=0.55)
    disco_cara(m_labios, 0.0, Y_BOCA - 0.0034, 0.0155 * boca, 0.0048 * boca,
               0.0020, perfil, n=16, anillos=3, almendra=0.50)
    camino = []
    for k in range(9):
        t = k / 8
        x = (-0.0178 + 0.0356 * t) * boca
        y = Y_BOCA + 0.0010 * math.sin(math.pi * t)
        camino.append((x, y, z_cara(x, y, perfil) + 0.0026, 0.0007, 0.0007))
    tubo(m_pupilas, camino, 5)

    # --- Ears: stuck to the skull, with their rim ---
    for lado in (-1, 1):
        y_c = 0.010
        rx_y = perfil_en(y_c, perfil)[0]
        elipsoide(piel, (lado * (rx_y - 0.0015), y_c, -0.008),
                  (0.0070, 0.0250, 0.0125), 10, 7)
        camino = []
        for k in range(9):
            a = math.radians(-110 + 220 * k / 8)
            camino.append((lado * (rx_y + 0.0030), y_c + 0.0235 * math.sin(a),
                           -0.008 - 0.0110 * math.cos(a), 0.0026, 0.0026))
        tubo(piel, camino, 6)

    # --- Features of age ---
    if mayor:
        for (y, extension) in ((0.124, 0.42), (0.138, 0.35)):
            banda_cabeza(piel, y - 0.0013, y + 0.0013,
                         math.pi / 2 - extension, math.pi / 2 + extension,
                         holgura=0.0016, n=14, perfil=perfil)
        for lado in (-1, 1):
            # Bags under the eyes: a soft fold, almost stuck to the skin.
            camino = []
            for k in range(5):
                t = k / 4
                x = lado * (0.020 + 0.017 * t)
                y = Y_CARA - 0.0150 - 0.0022 * math.sin(math.pi * t)
                camino.append((x, y, z_cara(x, y, perfil) + 0.0002, 0.0011, 0.0008))
            tubo(piel, camino, 6)

    # --- Hair ---
    cubierto = capucha or (velo and velo_estilo != "cinta")
    estilo = "rapado" if turbante else pelo
    if not turbante:
        if pelo_largo:
            abertura = math.radians(50 if cubierto else 42)
            inicio = math.pi / 2 + abertura
            arco = TAU - 2 * abertura
            melena(m_pelo, perfil, abertura=abertura,
                   grosor=0.007 if cubierto else 0.012)
            casquete(m_pelo, perfil, corte_pelo,
                     grosor=0.011 if cubierto else 0.015, borde=0.005)
            copete(m_pelo, perfil, grosor=0.010 if cubierto else 0.014)
            # The locks only cover the arc of the long hair: the face stays free.
            # Under the veil the hair is gathered more, so that the cloth covers it.
            mechones(m_pelo, perfil, 46, None,
                     grosor=0.008 if cubierto else 0.015,
                     radio=0.0040 if cubierto else 0.0046,
                     ondas=0.04, y_fondo=-0.098 if cubierto else -0.115,
                     pasos=8, radio_fn=radio_melena,
                     a0=inicio, a1=inicio + arco)
        else:
            if estilo == "rapado":
                casquete(m_pelo, perfil, corte_pelo, grosor=0.007, borde=0.002)
            else:
                casquete(m_pelo, perfil, corte_pelo, grosor=0.015, borde=0.005)
                copete(m_pelo, perfil, grosor=0.015)
                if estilo == "rizado":
                    mechones(m_pelo, perfil, 44, corte_pelo, grosor=0.017,
                             radio=0.0062, ondas=0.30, pasos=8)
                else:
                    mechones(m_pelo, perfil, 48, corte_pelo, grosor=0.015,
                             radio=0.0046, ondas=0.04)
            if estilo == "mono":
                rx, rz, cz = perfil_en(0.14, perfil)
                elipsoide(m_pelo, (0.0, 0.168, cz - rz - 0.008),
                          (0.034, 0.030, 0.030), 10, 6)
            if estilo == "trenzas":
                for lado in (-1, 1):
                    camino = []
                    for j in range(9):
                        u = j / 8
                        r = 0.0150 * (1.0 - 0.35 * u) * (1.0 + 0.18 * math.sin(j * 2.4))
                        camino.append((lado * (0.075 + 0.020 * u),
                                       0.030 - 0.220 * u,
                                       -0.010 + 0.125 * u, r, r))
                    tubo(m_pelo, camino, 8)
        if flequillo:
            for i in range(7):
                t = math.pi / 2 + math.radians(-48 + 16 * i)
                camino = []
                for j in range(5):
                    u = j / 4
                    y = 0.118 - 0.045 * u
                    rx, rz, cz = perfil_en(y, perfil)
                    g = 0.014 - 0.006 * u
                    ang = t + 0.05 * math.sin(i * 2.1)
                    camino.append(((rx + g) * math.cos(ang), y,
                                   cz + (rz + g) * math.sin(ang),
                                   0.0070 * (1.0 - 0.5 * u), 0.0050 * (1.0 - 0.5 * u)))
                tubo(m_pelo, camino, 6)

    # --- Beard ---
    if barba:
        fondo = -0.135 if mayor else -0.115
        if barba_estilo == "larga":
            fondo -= 0.030
        # From ear to ear, going through the chin: the old arc went all the
        # way around the skull and covered the nape.
        a0 = math.radians(-25)
        a1 = math.radians(205)
        for i in range(n):
            t0 = a0 + (a1 - a0) * i / n
            t1 = a0 + (a1 - a0) * (i + 1) / n
            tiras = ([], [])
            for j in range(7):
                u = j / 6
                for t, tira in ((t0, tiras[0]), (t1, tiras[1])):
                    arriba = y_top_barba(t)
                    abajo = y_fondo_barba(t, fondo)
                    y = arriba + (abajo - arriba) * u
                    rx, rz, cz = radio_barba(y, perfil, 0.010 + 0.005 * u)
                    tira.append(punto_anillo(t, rx, rz, cz, 0.0, y))
            a = m_pelo.anade(tiras[0])
            b = m_pelo.anade(tiras[1])
            for j in range(6):
                m_pelo.quad(a[j], b[j], b[j + 1], a[j + 1])
        # Locks: the beard is not a smooth cloth; it falls flat and only at the front.
        for i in range(17):
            ang = a0 + (a1 - a0) * (i + 0.5) / 17
            d = abs(((ang - math.pi / 2 + math.pi) % TAU) - math.pi)
            if d > math.radians(80):
                continue
            camino = []
            for j in range(6):
                u = j / 5
                arriba = max(y_top_barba(ang), -0.032)
                abajo = y_fondo_barba(ang, fondo)
                y = arriba + (abajo - arriba) * u
                rx, rz, cz = radio_barba(y, perfil, 0.012)
                ond = 1.0 + 0.12 * math.sin(i * 1.9)
                r = 0.0038 * ond * (0.35 + 0.65 *
                                    math.sin(math.pi * min(1.0, 0.15 + u * 0.85)))
                camino.append((rx * math.cos(ang), y, cz + rz * math.sin(ang),
                               r, r * 0.60))
            tubo(m_pelo, camino, 6)
        # Moustache: two wings that are born under the nose and go down towards the corners.
        for lado in (-1, 1):
            camino = []
            for k in range(6):
                t = k / 5
                x = lado * (0.003 + 0.023 * t)
                y = Y_BOCA + 0.0100 - 0.0065 * t * t
                camino.append((x, y, z_cara(x, y, perfil) + 0.0022,
                               0.0024, 0.0030 * (1.0 - 0.50 * t)))
            tubo(m_pelo, camino, 6)

    # --- Headwear ---
    if banda:
        media = math.radians(42 if cubierto else 56)
        def _holgura_banda(ang):
            d = abs(((ang - math.pi / 2 + math.pi) % TAU) - math.pi)
            return 0.003 + (0.010 if cubierto else 0.014) * min(1.0, d / media) ** 2
        banda_cabeza(m["banda"], 0.090, 0.103,
                     math.pi / 2 - media, math.pi / 2 + media,
                     holgura=_holgura_banda, n=18, perfil=perfil)

    if anillo:
        banda_cabeza(m["anillo"], 0.152, 0.166, 0.0, TAU, holgura=0.008, n=24,
                     perfil=perfil)

    if turbante:
        concha(m["turbante"], [
            (0.0, 0.055, 0.0, 0.086, 0.091),
            (0.0, 0.095, 0.0, 0.096, 0.101),
            (0.0, 0.135, 0.0, 0.094, 0.099),
            (0.0, 0.170, 0.0, 0.086, 0.091),
            (0.0, 0.198, 0.0, 0.064, 0.068),
            (0.0, 0.218, 0.0, 0.026, 0.030),
        ], math.radians(0.001), 0.012, 20)

    if pluma:
        solid(m["pluma"], [
            (0.0, 0.200, -0.008, 0.014, 0.018),
            (0.0, 0.245, -0.016, 0.011, 0.015),
            (0.0, 0.285, -0.022, 0.008, 0.011),
        ], 8)

    if capucha:
        def _abertura_capucha(y):
            if y <= 0.092:
                return math.radians(50)
            return math.radians(50) * max(0.0, min(1.0, (0.146 - y) / 0.054))
        camino = []
        for y in (0.198, 0.172, 0.132, 0.092, 0.050, 0.010, -0.040, -0.110):
            rx, rz, cz = radio_velo(y, perfil, 0.028)
            camino.append((0.0, y, cz, rx, rz))
        concha(m["capucha"], camino, _abertura_capucha, 0.013, 22)
        rx, rz, cz = perfil_en(Y_CIMA, perfil)
        elipsoide(m["capucha"], (0.0, Y_CIMA - 0.004, cz),
                  (rx + 0.028, 0.018, rz + 0.028), 14, 5)

    if velo:
        if velo_estilo == "cinta":
            # Diadem over the loose hair: it passes through the forehead and
            # separates from the skull at the sides, above the long hair.
            media = math.radians(70)

            def _holgura_cinta(ang):
                d = abs(((ang - math.pi / 2 + math.pi) % TAU) - math.pi)
                return 0.012 + 0.022 * min(1.0, d / media) ** 2

            banda_cabeza(m["velo"], 0.086, 0.104,
                         math.pi / 2 - media, math.pi / 2 + media,
                         holgura=_holgura_cinta, n=20, perfil=perfil)
        else:
            def _abertura_velo(y):
                if y <= 0.092:
                    return math.radians(54)
                return math.radians(54) * max(0.0, min(1.0, (0.150 - y) / 0.058))
            camino = []
            for y in (0.198, 0.172, 0.132, 0.092, 0.050, 0.010, -0.040, -0.110):
                rx, rz, cz = radio_velo(y, perfil, 0.026)
                camino.append((0.0, y, cz, rx, rz))
            concha(m["velo"], camino, _abertura_velo, 0.012, 22)
            rx, rz, cz = perfil_en(Y_CIMA, perfil)
            elipsoide(m["velo"], (0.0, Y_CIMA - 0.004, cz),
                      (rx + 0.026, 0.017, rz + 0.026), 14, 5)

    return m


def corte_pelo(t):
    """Height the hair reaches depending on the angle.

    Angle 0 points to +x, so the forehead (+z) is at pi/2.
    """
    d = abs(((t - math.pi / 2 + math.pi) % TAU) - math.pi)
    if d <= 0.70:
        return 0.104                      # at the forehead, the parting
    if d <= 1.70:
        u = (d - 0.70) / 1.00
        return 0.104 - 0.044 * (u * u * (3 - 2 * u))
    u = min(1.0, (d - 1.70) / (math.pi - 1.70))
    return 0.060 - 0.052 * u              # down to the nape


# --------------------------------------------------------------------------- #
# How each character looks                                                         #
# --------------------------------------------------------------------------- #

# How the head of each one looks: long hair, beard, headgear...
ASPECTO = {
    "nefi":      dict(pelo_largo=False, barba=False, anillo=True,
                      nariz=0.98, ojos=1.05, boca=1.03, cejas=1.02,
                      mandibula=0.97, frente=1.02),
    "lehi":      dict(pelo_largo=False, barba=True, barba_estilo="larga",
                      banda=True, velo=True,
                      perfil=PERFIL_MAYOR, mayor=True,
                      nariz=1.05, ojos=0.97, boca=0.98, cejas=1.08,
                      mandibula=1.02, frente=1.00),
    "sariah":    dict(pelo_largo=True, barba=False, velo=True,
                      perfil=PERFIL_MUJER, mayor=True, canas="9a958c",
                      nariz=1.02, ojos=0.97, boca=0.98, cejas=1.04,
                      mandibula=0.99, frente=1.00),
    "laman":     dict(pelo_largo=True, barba=True, barba_estilo="corta",
                      anillo=True,
                      nariz=1.12, ojos=0.95, boca=1.03, cejas=1.14,
                      mandibula=1.07, frente=0.97),
    "lemuel":    dict(pelo_largo=False, barba=True, barba_estilo="corta",
                      anillo=True,
                      nariz=0.94, ojos=1.03, boca=0.95, cejas=0.97,
                      mandibula=0.98, frente=1.04),
    "sam":       dict(pelo_largo=False, barba=False, anillo=True,
                      pelo="rizado",
                      nariz=0.96, ojos=1.05, boca=1.05, cejas=1.00,
                      mandibula=0.96, frente=1.03),
    "zoram":     dict(pelo_largo=False, barba=False, anillo=True,
                      flequillo=True,
                      nariz=1.04, ojos=0.99, boca=0.99, cejas=1.02,
                      mandibula=1.02, frente=0.99),
    "laban":     dict(pelo_largo=False, barba=True, barba_estilo="corta",
                      banda=True, turbante=True, pluma=True,
                      nariz=1.10, ojos=0.98, boca=1.05, cejas=1.10,
                      mandibula=1.08, frente=0.97),
    "angel":     dict(pelo_largo=True, barba=False, banda=True,
                      nariz=0.95, ojos=1.08, boca=0.96, cejas=0.95,
                      mandibula=0.95, frente=1.03),
    "panadera":  dict(pelo_largo=True, barba=False, velo=True,
                      nariz=1.03, ojos=0.98, boca=0.99, cejas=1.05,
                      mandibula=1.02, frente=0.98),
    "aguadora":  dict(pelo_largo=True, barba=False, velo=True,
                      nariz=0.97, ojos=1.05, boca=1.04, cejas=1.00,
                      mandibula=0.98, frente=1.02),
    "mercader":  dict(pelo_largo=False, barba=True, barba_estilo="corta",
                      turbante=True,
                      nariz=1.05, ojos=0.98, boca=1.02, cejas=1.06,
                      mandibula=1.07, frente=1.00),
    "nino":      dict(pelo_largo=False, barba=False, anillo=True,
                      pelo="rizado",
                      nariz=0.94, ojos=1.08, boca=0.96, cejas=0.95,
                      mandibula=0.94, frente=1.05),
    "ismael":    dict(pelo_largo=False, barba=True, barba_estilo="larga",
                      banda=True, velo=True,
                      nariz=1.04, ojos=0.98, boca=1.00, cejas=1.06,
                      mandibula=1.03, frente=1.00),
    "sacerdote": dict(pelo_largo=False, barba=True, barba_estilo="larga",
                      banda=True, anillo=True, turbante=True,
                      nariz=1.07, ojos=0.98, boca=0.97, cejas=1.08,
                      mandibula=1.03, frente=1.00),
    "pastor":    dict(pelo_largo=True, barba=True, barba_estilo="corta",
                      velo=True,
                      nariz=1.07, ojos=0.97, boca=0.97, cejas=1.06,
                      mandibula=1.05, frente=0.98),
    "guia":      dict(pelo_largo=False, barba=False, capucha=True,
                      nariz=0.98, ojos=1.03, boca=0.97, cejas=0.98,
                      mandibula=0.97, frente=1.02),

    # --- The wives (daughters of Ishmael) and the sons of Lehi from the wilderness ---
    "esposaNefi":   dict(pelo_largo=True, barba=False, velo=True,
                         nariz=0.97, ojos=1.06, boca=1.04, cejas=0.98,
                         mandibula=0.97, frente=1.03),
    "esposaLaman":  dict(pelo_largo=True, barba=False, velo=True,
                         nariz=1.02, ojos=0.99, boca=1.01, cejas=1.05,
                         mandibula=1.02, frente=0.99),
    "esposaLemuel": dict(pelo_largo=True, barba=False, velo=True,
                         nariz=0.96, ojos=1.02, boca=0.97, cejas=0.99,
                         mandibula=1.00, frente=1.01),
    "esposaSam":    dict(pelo_largo=True, barba=False, velo=True,
                         nariz=0.95, ojos=1.07, boca=1.05, cejas=0.96,
                         mandibula=0.96, frente=1.04),
    "esposaZoram":  dict(pelo_largo=True, barba=False, velo=True,
                         nariz=1.03, ojos=0.98, boca=0.98, cejas=1.04,
                         mandibula=1.01, frente=0.99),
    "hijaLehi1":    dict(pelo_largo=True, barba=False, velo=True,
                         velo_estilo="cinta",
                         nariz=0.96, ojos=1.07, boca=1.04, cejas=0.97,
                         mandibula=0.95, frente=1.04),
    "hijaLehi2":    dict(pelo_largo=True, barba=False, velo=True,
                         velo_estilo="cinta",
                         nariz=1.01, ojos=1.00, boca=1.02, cejas=1.01,
                         mandibula=0.98, frente=1.01),
    "maria":        dict(pelo_largo=True, barba=False, velo=True,
                         perfil=PERFIL_MUJER,
                         nariz=0.98, ojos=1.05, boca=1.01, cejas=1.00,
                         mandibula=0.98, frente=1.02),
    "escritor":     dict(pelo_largo=False, barba=True, barba_estilo="corta",
                         anillo=True,
                         nariz=1.01, ojos=1.00, boca=0.99, cejas=1.02,
                         mandibula=1.00, frente=1.00),
    "jacob":        dict(pelo_largo=False, barba=False, anillo=True,
                         nariz=0.99, ojos=1.02, boca=1.00, cejas=1.01,
                         mandibula=0.99, frente=1.00),
    "jose":         dict(pelo_largo=False, barba=False, anillo=True,
                         pelo="rizado",
                         nariz=1.01, ojos=0.99, boca=1.03, cejas=0.98,
                         mandibula=1.01, frente=0.99),
}

# The roles of the loose pieces of the head (the ones that are not skin, eyes,
# pupils nor lips), in the order in which they are in the file.
PAPELES_CABEZA = {
    "nefi":      ["pelo", "anillo"],
    "lehi":      ["banda", "pelo", "velo"],
    "sariah":    ["pelo", "velo"],
    "laman":     ["pelo", "anillo"],
    "lemuel":    ["pelo", "anillo"],
    "sam":       ["pelo", "anillo"],
    "zoram":     ["pelo", "anillo"],
    "laban":     ["pelo", "turbante", "pluma", "banda"],
    "angel":     ["banda", "pelo"],
    "panadera":  ["pelo", "velo"],
    "aguadora":  ["pelo", "velo"],
    "mercader":  ["pelo", "turbante"],
    "nino":      ["pelo", "anillo"],
    "ismael":    ["banda", "pelo", "velo"],
    "sacerdote": ["banda", "pelo", "turbante", "anillo"],
    "pastor":    ["pelo", "velo"],
    "guia":      ["pelo", "capucha"],

    # --- The wives (daughters of Ishmael) and the sons of Lehi from the wilderness ---
    "esposaNefi":   ["pelo", "velo"],
    "esposaLaman":  ["pelo", "velo"],
    "esposaLemuel": ["pelo", "velo"],
    "esposaSam":    ["pelo", "velo"],
    "esposaZoram":  ["pelo", "velo"],
    "hijaLehi1":    ["pelo", "velo"],
    "hijaLehi2":    ["pelo", "velo"],
    "jacob":        ["pelo", "anillo"],
    "jose":         ["pelo", "anillo"],
    "maria":        ["pelo", "velo"],
    "escritor":     ["pelo", "anillo"],
}

# The women wear a wider skirt.
MUJERES = {"sariah", "panadera", "aguadora",
           "esposaNefi", "esposaLaman", "esposaLemuel", "esposaSam", "esposaZoram",
           "hijaLehi1", "hijaLehi2", "maria"}

# The new models: which existing model they come from (same skeleton and same
# animations) and with which palette they are painted. The keys of the palette
# are the colours of the base model (the name of the material, without the
# "c_" prefix) and the values, the new colours.
NUEVOS = {
    "esposaNefi": {
        "base": "sariah", "raiz": "Wife of Nephi",
        "paleta": {"b5553f": "3f6f8f", "d9a35b": "e8dcc0", "2f7d78": "c9d6de",
                   "3a2316": "3a2416", "c08c6a": "c89673"},
    },
    "esposaLaman": {
        "base": "sariah", "raiz": "Wife of Laman",
        "paleta": {"b5553f": "7a3a34", "d9a35b": "d8c8b0", "2f7d78": "b08a7a",
                   "3a2316": "2f1c12", "c08c6a": "b98462",
                   "8a3f38": "98433f"},
    },
    "esposaLemuel": {
        "base": "sariah", "raiz": "Wife of Lemuel",
        "paleta": {"b5553f": "4f6a3a", "d9a35b": "d8cdb0", "2f7d78": "a8b48a",
                   "3a2316": "5a3a20", "c08c6a": "bd8a68"},
    },
    "esposaSam": {
        "base": "sariah", "raiz": "Wife of Sam",
        "paleta": {"b5553f": "8a6a9a", "d9a35b": "e0d0b0", "2f7d78": "c0b0d0",
                   "3a2316": "4a2a18", "c08c6a": "cf9a78",
                   "8a3f38": "a04a46"},
    },
    "esposaZoram": {
        "base": "sariah", "raiz": "Wife of Zoram",
        "paleta": {"b5553f": "6a6a7a", "d9a35b": "d0c8b8", "2f7d78": "a8a8b8",
                   "3a2316": "2f2418", "c08c6a": "b88464",
                   "8a3f38": "7e3a36"},
    },
    "maria": {
        "base": "sariah", "raiz": "Mary",
        "paleta": {"3a2316": "2f1c12", "c08c6a": "c9a077"},
    },
    "escritor": {
        "base": "laman", "raiz": "Scribe",
        "paleta": {"8c6f52": "4a6a8a", "7c2a22": "c8bfa8", "2e2118": "6a5a45",
                   "a9734f": "b5825f", "140d09": "3a2316", "1f1a17": "8a7a4a"},
    },
    "jacob": {
        "base": "nino", "raiz": "Jacob",
        "paleta": {"c46a3a": "4a7a8a", "3f7f6a": "d8cdb0",
                   "2e1c10": "181310", "bd8863": "b47f5c"},
    },
    "jose": {
        "base": "nino", "raiz": "Joseph",
        "paleta": {"c46a3a": "8a7a4a", "3f7f6a": "e0d0b0", "d8b23c": "c9a53c",
                   "2e1c10": "4a2a16", "bd8863": "c08a62"},
    },
    "hijaLehi1": {
        "base": "nino", "raiz": "Daughter of Lehi",
        "paleta": {"c46a3a": "b06a8a", "3f7f6a": "e8dcc0", "d8b23c": "e0c46a",
                   "2e1c10": "3a2414", "bd8863": "c08a66"},
    },
    "hijaLehi2": {
        "base": "nino", "raiz": "Daughter of Lehi",
        "paleta": {"c46a3a": "5a8a7a", "3f7f6a": "e0d8c0", "d8b23c": "c9d9c9",
                   "2e1c10": "5a3218", "bd8863": "ba8460"},
    },
}


# The base models can also be repainted: these are the ones that come from
# their own base and that have some colour changed (the baker's hair, for
# example, came out grey.
PALETAS_BASE = {
    "panadera": {"8b867e": "6b4526"},
}


# --------------------------------------------------------------------------- #
# Reconstruction of a model                                                        #
# --------------------------------------------------------------------------- #

def clasifica_cabeza(primitiva, posiciones) -> str:
    """Deduces what role a piece of the head plays according to its shape."""
    xs = [p[0] for p in posiciones]
    ys = [p[1] for p in posiciones]
    ancho = max(abs(min(xs)), abs(max(xs)))
    ymin = min(ys)
    ymax = max(ys)
    if ancho >= 0.17:
        return "velo"          # wider than the head: it is a blanket
    if ancho <= 0.06 and ymin >= 0.24:
        return "pluma"          # narrow and tall plume
    if ymin >= 0.19 and ymax >= 0.30:
        return "turbante"       # cloth that wraps the head
    if ymin >= 0.16 and ymax <= 0.21 and ancho <= 0.09:
        return "banda"          # narrow band on the forehead
    if ymin >= 0.19 and ymax <= 0.25:
        return "anillo"         # ring around the head
    return "pelo"


def papeles_de_cabeza(nombre: str) -> list[str]:
    """The roles of the loose pieces of the head, in their order.

    The first four pieces of the head are always the skin, the eyes, the
    pupils and the lips; the ones left are the hair and the headwear. The
    order is written by hand because the shape the generator draws is no use
    to deduce it: when generating again, an already generated band looks like
    a cap of hair and they used to get confused.
    """
    return PAPELES_CABEZA.get(nombre, [])


def rol_de_cabeza(nombre: str, indice: int) -> str:
    """The role of the piece `indice` of the head of this model."""
    if indice == 0:
        return "piel"
    if indice == 1:
        return "ojos"
    if indice == 2:
        return "pupilas"
    if indice == 4:
        return "labios"
    papeles = papeles_de_cabeza(nombre)
    sueltos = [i for i in range(1, 12) if i not in (0, 1, 2, 4)]
    if indice in sueltos:
        pos = sueltos.index(indice)
        if pos < len(papeles):
            return papeles[pos]
    return "pelo"


def reconstruye(nombre: str, origen: Glb, destino: str) -> None:
    doc = origen.json
    constru = ConstructorGlb(origen)
    aspect = dict(ASPECTO.get(nombre, {}))
    mujer = nombre in MUJERES
    if mujer and "perfil" not in aspect:
        aspect["perfil"] = PERFIL_MUJER

    mallas = {m["name"]: i for i, m in enumerate(doc["meshes"])}
    mats = {m["name"]: [pr["material"] for pr in m["primitives"]]
            for m in doc["meshes"]}

    def mat(malla, idx):
        return mats[malla][idx]

    # --- hips ---
    tunica, manto = pieza_cadera(mujer)
    constru.escribe_malla(mallas["cadera"], [
        {"malla": tunica, "material": mat("cadera", 0)},
        {"malla": manto, "material": mat("cadera", 1)},
    ])

    # --- torso (the accessories are copied) ---
    tunica, manto, piel, cinto = pieza_torso(mujer)
    piezas = [
        {"malla": tunica, "material": mat("torso", 0)},
        {"malla": cinto, "material": mat("torso", 1)},
        {"malla": manto, "material": mat("torso", 2)},
        {"malla": piel, "material": mat("torso", 3)},
    ]
    for prim in doc["meshes"][mallas["torso"]]["primitives"][4:]:
        # The adornments that were on the head (bands, turbans) are
        # discarded: the new head is smaller and carries its own headgear.
        puntos = origen.posiciones(prim["attributes"]["POSITION"])
        en_la_cabeza = (min(p[1] for p in puntos) > 0.47 and
                        max(p[2] for p in puntos) > 0.02)
        if en_la_cabeza:
            continue
        piezas.append(constru.copia_primitiva(prim))
    constru.escribe_malla(mallas["torso"], piezas)

    # --- head ---
    cabeza = pieza_cabeza(**aspect)
    piezas = []
    for indice, prim in enumerate(doc["meshes"][mallas["cabeza"]]["primitives"]):
        rol = rol_de_cabeza(nombre, indice)
        if not cabeza[rol].posiciones:
            # There is no way to redo that headgear: the original is copied.
            piezas.append(constru.copia_primitiva(prim))
            continue
        piezas.append({"malla": cabeza[rol], "material": prim["material"]})
    constru.escribe_malla(mallas["cabeza"], piezas)

    # Grey hair: the hair (and with it the eyebrows) is painted grey in the
    # material that the hair piece already uses, without adding new materials.
    canas = aspect.get("canas")
    if canas:
        for indice, prim in enumerate(constru.doc["meshes"][mallas["cabeza"]]["primitives"]):
            if rol_de_cabeza(nombre, indice) != "pelo":
                continue
            material = constru.doc["materials"][prim["material"]]
            pbr = material.setdefault("pbrMetallicRoughness", {})
            pbr["baseColorFactor"] = [int(canas[i:i + 2], 16) / 255
                                      for i in (0, 2, 4)] + [1.0]

    # --- limbs ---
    for lado in ("izq", "der"):
        nombre_malla = "brazo_" + lado
        manga = pieza_brazo(mujer)
        # The arm takes the colour of the cloak, like the man's: the tunic
        # sleeve, otherwise, comes out from under the cloak as a block on the
        # shoulder and the woman seems to have shoulder pads.
        material_brazo = mat("torso", 2) if mujer else mat(nombre_malla, 0)
        if lado == "der":
            # The shoulder of the right arm is the mirror of the left one: both
            # sink the shoulder towards the body.
            manga.mira_x()
        constru.escribe_malla(mallas[nombre_malla], [
            {"malla": manga, "material": material_brazo},
        ])

        nombre_malla = "antebrazo_" + lado
        manga, piel = pieza_antebrazo(mujer)
        constru.escribe_malla(mallas[nombre_malla], [
            {"malla": manga, "material": mat(nombre_malla, 0)},
            {"malla": piel, "material": mat(nombre_malla, 1)},
        ])

        nombre_malla = "mano_" + lado
        piel = pieza_mano()
        if lado == "der":
            # The thumb goes towards the inside of the body: the right hand is
            # the mirror of the left one.
            piel.mira_x()
        piezas = [{"malla": piel, "material": mat(nombre_malla, 0)}]
        for prim in doc["meshes"][mallas[nombre_malla]]["primitives"][1:]:
            piezas.append(constru.copia_primitiva(prim))
        constru.escribe_malla(mallas[nombre_malla], piezas)

        nombre_malla = "muslo_" + lado
        tunica = pieza_muslo()
        constru.escribe_malla(mallas[nombre_malla], [
            {"malla": tunica, "material": mat(nombre_malla, 0)},
        ])

        nombre_malla = "pierna_" + lado
        piel = pieza_pierna()
        constru.escribe_malla(mallas[nombre_malla], [
            {"malla": piel, "material": mat(nombre_malla, 0)},
        ])

        nombre_malla = "pie_" + lado
        piel, sandal = pieza_pie()
        if lado == "der":
            # The big toe goes inwards: the right foot is the mirror of the
            # left one.
            piel.mira_x()
        constru.escribe_malla(mallas[nombre_malla], [
            {"malla": piel, "material": mat(nombre_malla, 0)},
            {"malla": sandal, "material": mat(nombre_malla, 1)},
        ])

    constru.ajusta_esqueleto(mujer)
    constru.finaliza(destino)


def crear_base_guia(origen: str, destino: str) -> None:
    """The base model of the man in the white robe.

    It starts from Sariah's one —same skeleton, same hood— and everything is
    painted white: tunic, cloak, hood and belt.
    """
    glb = Glb(origen)
    doc = json.loads(json.dumps(glb.json))
    for mat in doc.get("materials", []):
        nombre = mat.get("name", "").replace("c_", "")
        color = PALETA_GUIA.get(nombre)
        if not color:
            continue
        pbr = mat.setdefault("pbrMetallicRoughness", {})
        pbr["baseColorFactor"] = [int(color[i:i + 2], 16) / 255 for i in (0, 2, 4)] + [1.0]
    escribir_glb(destino, doc, glb.bin)


# The palette of the man in the white robe: what colour each piece of the
# Sariah model used as a base is.
PALETA_GUIA = {
    "b5553f": "f4efe8",   # the tunic, white
    "d9a35b": "f4efe8",   # the cloak, white
    "5b3a29": "d8cfb8",   # the belt, of a dirty white
    "c08c6a": "d9a577",   # the skin
    "3a2316": "2f2418",   # the hair (it stays covered by the hood)
    "2f7d78": "f4efe8",   # the hood, white
}


def main() -> None:
    parser = argparse.ArgumentParser(description="Redoes the 3D models of the characters")
    parser.add_argument("--modelos", default=os.path.join(RAIZ, "models"))
    parser.add_argument("--salida", default=None, help="folder where to write (the source one by default)")
    parser.add_argument("--solo", default=None, help="list of models separated by commas")
    args = parser.parse_args()

    origen = args.modelos
    salida = args.salida or args.modelos
    os.makedirs(salida, exist_ok=True)

    # The man in the white robe does not have his own model yet: it starts
    # from Sariah's, which has the same skeleton and a hood, and is painted
    # white. Once created, the file becomes its own base.
    base_guia = os.path.join(origen, "guia.glb")
    if not os.path.exists(base_guia):
        crear_base_guia(os.path.join(origen, "sariah.glb"), base_guia)
        print("base model created:", base_guia)

    lista = list(ASPECTO)
    if args.solo:
        lista = [x.strip() for x in args.solo.split(",") if x.strip()]

    for nombre in lista:
        ruta = os.path.join(origen, nombre + ".glb")
        if not os.path.exists(ruta):
            print("does not exist:", ruta)
            continue
        destino = os.path.join(salida, nombre + ".glb")
        reconstruye(nombre, Glb(ruta), destino)
        if nombre in PALETAS_BASE:
            pinta_modelo(destino, PALETAS_BASE[nombre])
        print("redone:", nombre)

    # The new models have no file of their own: they are rebuilt from their
    # base (same skeleton and animations) and painted with their palette.
    for nombre, spec in NUEVOS.items():
        if args.solo and nombre not in lista:
            continue
        base = os.path.join(origen, spec["base"] + ".glb")
        if not os.path.exists(base):
            print("the base does not exist:", base)
            continue
        destino = os.path.join(salida, nombre + ".glb")
        reconstruye(nombre, Glb(base), destino)
        pinta_modelo(destino, spec.get("paleta", {}), spec.get("raiz"))
        print("created:", nombre)


if __name__ == "__main__":
    main()
