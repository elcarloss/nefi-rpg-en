// Characters of the game: primitive figures and 3D models (.glb).
//
// The primitive figures are always available, so that the game
// starts instantly. If the character has a 3D model, it is loaded in
// the background and replaces the figure when it arrives. Both cases share
// the same interface (userData), so the rest of the engine does not change.
import * as THREE from "../../vendor/three.module.js";
import { crearEtiqueta, crearBrillo } from "./mundo.js";
import { FICHAS } from "../data/cards.js";
import { cargarModelo, crearPersonajeModelo, animacionPara, tieneModelo } from "./models3d.js";
import { obtenerTexturas, aplicarTextura, proyectarUV, ESCALA } from "./texturas.js";
import { POSTURAS, crearPostura, crearBase } from "./posturas.js";

export { FICHAS };

const POSES = {
  quieto: { bi: 0, bd: 0, cab: 0, cx: 0, cy: 0, dx: 0 },
  orar: { bi: -1.15, bd: -1.15, cab: 0.38, cx: 0.05, cy: 0, dx: 0 },
  alabar: { bi: -2.3, bd: -2.3, cab: -0.3, cx: -0.05, cy: 0, dx: 0 },
  senalar: { bi: 0, bd: -1.45, cab: 0, cx: 0, cy: 0, dx: 0 },
  temblar: { bi: 0.18, bd: 0.18, cab: 0.12, cx: 0, cy: 0, dx: 0.035 },
  arrodillado: { bi: -0.9, bd: -0.9, cab: 0.42, cx: 0.08, cy: -0.42, dx: 0 },
  // Sitting on the ground: the body lowers and the hands rest on the knees.
  sentado: { bi: -0.55, bd: -0.55, cab: 0.06, cx: 0, cy: -0.46, dx: 0 },
  acostado: { bi: 0, bd: 0, cab: 0, cx: -Math.PI / 2, cy: 0.28, dx: 0 },
  golpear: { bi: 0, bd: -1.9, cab: 0, cx: 0.05, cy: 0, dx: 0 },
  reprender: { bi: -0.6, bd: -1.2, cab: 0, cx: 0.02, cy: 0, dx: 0 },
  // Bound: the arms backward, the hands together behind the back and the head down.
  atado: { bi: 0.5, bd: 0.5, zi: 0.45, zd: -0.45, cab: 0.3, cx: 0.06, cy: 0, dx: 0 }
};

function material(color, brillante, opciones = {}) {
  if (brillante) {
    return new THREE.MeshBasicMaterial({ color, fog: false, ...opciones });
  }
  return new THREE.MeshStandardMaterial({ color, roughness: 0.9, ...opciones });
}

// Builds the primitive figure (the always available fallback).
function figuraPrimitiva(f) {
  const cuerpo = new THREE.Group();
  cuerpo.scale.setScalar(f.escala || 1);

  const rep = f.repintar || {};
  const matTunica = material(rep.tunica !== undefined ? rep.tunica : f.tunica, f.brillante);
  const matManto = material(rep.manto !== undefined ? rep.manto : f.manto, f.brillante);
  const matPiel = material(f.piel, f.brillante);
  let matBarba = null;
  let matBaculo = null;

  const falda = new THREE.Mesh(new THREE.CylinderGeometry(0.25, f.mujer ? 0.44 : 0.4, 1.08, 12), matTunica);
  falda.position.y = 0.54;
  cuerpo.add(falda);

  const pecho = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.25, 0.42, 12), matTunica);
  pecho.position.y = 1.16;
  cuerpo.add(pecho);

  const manto = new THREE.Mesh(new THREE.CylinderGeometry(0.31, 0.36, 0.3, 12), matManto);
  manto.position.y = 1.24;
  cuerpo.add(manto);

  const cabeza = new THREE.Group();
  cabeza.position.y = 1.5;
  cuerpo.add(cabeza);
  const rostro = new THREE.Mesh(new THREE.SphereGeometry(0.17, 16, 12), matPiel);
  cabeza.add(rostro);
  let matCabello = null;
  if (f.cabello !== undefined) {
    // Loose hair: a cap that covers the top and the back of the
    // head, a mane falling behind and two locks in front of the
    // ears. The cards that declare it do not wear a turban.
    matCabello = material(f.cabello, f.brillante);
    const casquete = new THREE.Mesh(
      new THREE.SphereGeometry(0.184, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.56),
      matCabello
    );
    casquete.name = "cabello";
    casquete.position.y = 0.012;
    casquete.rotation.x = -0.42;
    cabeza.add(casquete);
    const melena = new THREE.Mesh(new THREE.SphereGeometry(0.17, 12, 10), matCabello);
    melena.name = "cabello";
    melena.scale.set(1.04, 1.7, 0.62);
    melena.position.set(0, -0.2, -0.1);
    cabeza.add(melena);
    for (const lado of [-1, 1]) {
      const mechon = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.32, 0.1), matCabello);
      mechon.name = "cabello";
      mechon.position.set(lado * 0.158, -0.13, 0);
      cabeza.add(mechon);
    }
  } else {
    const turbante = new THREE.Mesh(
      new THREE.SphereGeometry(0.195, 16, 10, 0, Math.PI * 2, 0, Math.PI * (f.mujer ? 0.72 : 0.58)),
      matManto
    );
    turbante.position.y = 0.02;
    cabeza.add(turbante);
    const caida = new THREE.Mesh(
      new THREE.BoxGeometry(f.mujer ? 0.44 : 0.34, f.mujer ? 0.62 : 0.46, 0.1),
      matManto
    );
    caida.position.set(0, f.mujer ? -0.28 : -0.2, -0.15);
    cabeza.add(caida);
  }
  if (f.barba) {
    matBarba = material(0x3a3028, f.brillante);
    const barba = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.3, 8), matBarba);
    barba.rotation.x = Math.PI;
    barba.position.set(0, -0.17, 0.1);
    cabeza.add(barba);
  }

  function crearBrazo(lado) {
    const pivote = new THREE.Group();
    pivote.position.set(lado * 0.33, 1.3, 0);
    const manga = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.085, 0.56, 8), matTunica);
    manga.position.y = -0.28;
    pivote.add(manga);
    const mano = new THREE.Mesh(new THREE.SphereGeometry(0.065, 8, 6), matPiel);
    mano.position.y = -0.58;
    pivote.add(mano);
    return pivote;
  }
  const brazoIzq = crearBrazo(-1);
  const brazoDer = crearBrazo(1);
  cuerpo.add(brazoIzq, brazoDer);

  if (f.baculo) {
    matBaculo = new THREE.MeshStandardMaterial({ color: 0x5a4028, roughness: 0.9 });
    const baculo = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.035, 1.75, 6), matBaculo);
    baculo.position.set(0, -0.45, 0.1);
    baculo.rotation.x = 0.25;
    brazoDer.add(baculo);
  }
  if (f.rico) {
    const cinto = new THREE.Mesh(
      new THREE.CylinderGeometry(0.265, 0.265, 0.1, 12),
      new THREE.MeshStandardMaterial({ color: 0xe2b23c, roughness: 0.35, metalness: 0.8 })
    );
    cinto.position.y = 0.92;
    cuerpo.add(cinto);
    const collar = new THREE.Mesh(
      new THREE.TorusGeometry(0.24, 0.035, 6, 16),
      new THREE.MeshStandardMaterial({ color: 0xe2b23c, roughness: 0.35, metalness: 0.8 })
    );
    collar.rotation.x = Math.PI / 2;
    collar.position.y = 1.36;
    cuerpo.add(collar);
  }

  cuerpo.traverse((o) => {
    if (o.isMesh) {
      o.castShadow = !f.brillante;
      o.receiveShadow = false;
    }
  });

  // Detail textures: the primitive figure carries the same ones as the
  // 3D models, so that the change from one to the other is not noticeable.
  const texturas = obtenerTexturas();
  if (texturas) {
    const roles = new Map([
      [matTunica, "tela"],
      [matManto, "tela"],
      [matPiel, "piel"]
    ]);
    if (matBarba) roles.set(matBarba, "pelo");
    if (matCabello) roles.set(matCabello, "pelo");
    if (matBaculo) roles.set(matBaculo, "madera");
    cuerpo.traverse((o) => {
      if (!o.isMesh) return;
      const rol = roles.get(o.material) || "neutro";
      proyectarUV(o.geometry, ESCALA[rol]);
      aplicarTextura(o.material, rol, texturas);
    });
  }

  return {
    cuerpo,
    cabeza,
    brazoIzq,
    brazoDer,
    materiales: { tunica: [matTunica], manto: [matManto], piel: [matPiel], cabello: matCabello ? [matCabello] : [] }
  };
}

export function crearPersonaje(id, opciones = {}) {
  const f = { ...(FICHAS[id] || FICHAS.vecino), ...opciones };
  const grupo = new THREE.Group();
  const fig = figuraPrimitiva(f);
  grupo.add(fig.cuerpo);

  // The glow of the angels. It is added to its own group so that it
  // survives the change of the primitive figure for the 3D model.
  let brillo = null;
  if (f.brillante) {
    brillo = new THREE.Group();
    const halo = crearBrillo(0xfff6d8, 5.5, 0.75);
    halo.position.y = 1.1;
    brillo.add(halo);
    const luz = new THREE.PointLight(0xfff0c8, 60, 34, 1.6);
    luz.position.y = 1.6;
    // The original intensity is saved so it can be turned off when the
    // angel is hidden: a hidden light still lights up the scene.
    luz.userData.intensidadOriginal = luz.intensity;
    brillo.add(luz);
    fig.cuerpo.add(brillo);
  }
  // A light of its own, without a halo: the character lights up the place where it is. The
  // man in the white robe uses it, who walks through a dark desert.
  if (f.luz) {
    if (!brillo) {
      brillo = new THREE.Group();
      fig.cuerpo.add(brillo);
    }
    const luz = new THREE.PointLight(f.luz.color || 0xfff0c8, f.luz.intensidad || 30, f.luz.alcance || 14, 1.6);
    luz.position.y = f.luz.y || 1.6;
    brillo.add(luz);
  }

  let etiqueta = null;
  // The height of the label above the head and at the feet. In close-ups
  // the name drops to the feet: above the head it covers the face.
  let etiquetaCabeza = 0;
  let etiquetaPies = 0;
  if (!f.sinEtiqueta) {
    etiqueta = crearEtiqueta(f.nombre);
    // The label is placed a little above the head. The 3D models
    // are taller than the primitive figures, so the height is
    // readjusted when the model loads. The animals are placed lower: they are
    // much smaller than people.
    etiqueta.position.y = f.animal ? 0.85 * (f.escala || 1) : 2.05 * (f.escala || 1);
    etiquetaCabeza = etiqueta.position.y;
    etiquetaPies = (f.animal ? 0.18 : 0.32) * (f.escala || 1);
    grupo.add(etiqueta);
  }

  const u = {
    id,
    ficha: f,
    materiales: fig.materiales,
    cuerpo: fig.cuerpo,
    cabeza: fig.cabeza,
    brazoIzq: fig.brazoIzq,
    brazoDer: fig.brazoDer,
    etiqueta,
    etiquetaCabeza,
    etiquetaPies,
    modelo3d: false,
    gesto: "quieto",
    // Manual pose (the bonds of Nephi): if it is set, it takes over the animation.
    postura: null,
    // Base pose (sitting) or grip (the hand on the rod): they are applied on top of the animation.
    superposicion: null,
    // The arm that the primitive figure raises when something has it grabbed.
    agarre: null,
    // The scene can ask for the character to be sitting on the ground.
    sentado: false,
    pose: { ...POSES.quieto },
    paso: 0,
    fase: Math.abs((id.length * 37) % 10),
    moviendose: false,
    velocidad: 0,
    flota: !!f.brillante
  };
  grupo.userData = u;

  // Update of the primitive figure.
  u.actualizarInterno = (dt, t) => {
    const base = POSES[u.gesto] || POSES.quieto;
    // Sitting on the ground, the figure lowers the body and keeps gesturing.
    const objetivo = u.sentado && !u.moviendose ? { ...base, cx: 0, cy: POSES.sentado.cy, dx: 0 } : base;
    const k = Math.min(1, dt * 9);
    for (const clave of Object.keys(objetivo)) {
      const actual = u.pose[clave] || 0;
      u.pose[clave] = actual + (objetivo[clave] - actual) * k;
    }
    u.paso += ((u.moviendose ? 1 : 0) - u.paso) * Math.min(1, dt * 10);
    u.fase += dt * (u.velocidad > 5 ? 11.5 : 8) * u.paso;
    const s = Math.sin(u.fase);
    const p = u.pose;
    fig.cuerpo.position.y = p.cy + Math.abs(s) * 0.05 * u.paso + (u.flota ? 0.25 + Math.sin(t * 2) * 0.08 : 0);
    fig.cuerpo.position.x = p.dx !== 0 ? Math.sin(t * 38) * p.dx : 0;
    fig.cuerpo.rotation.x = p.cx + 0.07 * u.paso;
    fig.cabeza.rotation.x = p.cab;
    fig.brazoIzq.rotation.x = p.bi + s * 0.55 * u.paso;
    fig.brazoDer.rotation.x = p.bd - s * 0.55 * u.paso;
    fig.brazoIzq.rotation.z = p.zi || 0;
    fig.brazoDer.rotation.z = p.zd || 0;
    if (etiqueta) {
      etiqueta.material.opacity = 1;
    }
  };

  // The poses that come from the gesture (praying on the knees) or from the scene (sitting).
  const POSTURA_DEL_GESTO = { arrodillado: "hincado" };
  let controlPostura = null;
  let posturaActiva = null;
  u.actualizar = (dt, t) => {
    const clave = u.sentado && !u.moviendose ? "sentado" : POSTURA_DEL_GESTO[u.gesto] || null;
    if (clave !== posturaActiva) {
      if (controlPostura) controlPostura.soltar();
      controlPostura = null;
      posturaActiva = clave;
    }
    // The 3D models carry the pose in the skeleton; the primitive
    // figure resolves it with its poses.
    if (clave && !controlPostura && u.modelo3d && !u.postura && !u.superposicion) {
      controlPostura = clave === "sentado"
        ? crearBase(grupo, POSTURAS.sentado)
        : crearPostura(grupo, POSTURAS[clave], { respirar: 0.03 });
    }
    u.actualizarInterno(dt, t);
    if (u.superposicion) u.superposicion(dt);
    // The primitive figure has no skeleton: to grip, it raises the arm.
    if (u.agarre && !u.modelo3d) {
      const brazo = u.agarre === "izq" ? u.brazoDer : u.brazoIzq;
      brazo.rotation.set(0, 0, Math.sign(brazo.position.x) * 0.8);
    }
  };

  // If the character has a 3D model, it is loaded in the background and replaces
  // the primitive figure when it becomes available.
  if (tieneModelo(id)) {
    cargarModelo(id).then((gltf) => {
      if (!gltf) return;
      const creado = crearPersonajeModelo(id, f, gltf);
      if (!creado) return;
      const m = creado.grupo;
      // The primitive figure is removed and the model is left in its place.
      grupo.remove(fig.cuerpo);
      grupo.add(m);
      // The glow passes to the model, so that it is not lost on the change.
      if (brillo) {
        fig.cuerpo.remove(brillo);
        m.add(brillo);
      }
      u.modelo3d = true;
      u.raiz = m;
      u.mixer = creado.datos.mixer;
      u.acciones = creado.datos.acciones;
      u.animacionActual = creado.datos.animacionActual;
      // The state of the animation lives in the player, not in the model: that is why
      // the change is forwarded to the userData of the character.
      u.activar = (nombre) => {
        const antes = u.animacionActual;
        creado.datos.activar(nombre);
        u.animacionActual = creado.datos.animacionActual;
        if (u.animacionActual !== antes && u.onAnimacion) {
          u.onAnimacion(u.animacionActual, antes);
        }
      };
      u.puedeAnimar = creado.datos.puedeAnimar;
      u.animacionActual = creado.datos.animacionActual;
      // The materials of the model allow changing the appearance of the character.
      u.materiales = creado.datos.materiales;
      // The engine repaints the clothing (for example, Laban's clothing)
      // over the new materials.
      if (u.alCargarModelo) u.alCargarModelo();
      // The label rises to be over the head of the model. In the
      // animals it stays low, because they are much smaller.
      if (etiqueta) {
        etiqueta.position.y = f.animal ? 0.85 * (f.escala || 1) : 1.95;
        u.etiquetaCabeza = etiqueta.position.y;
      }
      u.actualizarInterno = (dt, t) => {
        // A manual pose (the bonds of Nephi) takes over the animation.
        if (u.postura) {
          u.postura(dt, t);
          return;
        }
        const anim = animacionPara(u, {
          gesto: u.gesto,
          moviendose: u.moviendose,
          velocidad: u.velocidad
        });
        u.activar(anim);
        u.mixer.update(dt);
      };
    });
  }

  return grupo;
}

export function nombreDe(id) {
  return (FICHAS[id] && FICHAS[id].nombre) || id;
}

export function colorDe(id) {
  const f = FICHAS[id];
  if (!f) return "#e6b85c";
  return "#" + new THREE.Color(f.tunica).getHexString();
}
