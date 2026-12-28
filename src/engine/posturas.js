// Poses of the characters: they place the bones of the 3D model in a pose
// with a smooth transition, and return them to the animation when they are
// released.
//
// There are three kinds:
//   - Full pose (crearPostura): it takes over the whole animation. It is used
//     for the bonds and for praying on the knees.
//   - Base pose (crearBase): it only fixes the hips and the legs, and lets
//     the animation keep moving the torso, the head and the arms. It is used for
//     sitting on the ground.
//   - Grip (crearAgarre): it takes the hand to a point in the world and keeps it
//     there. It is used to walk holding the iron rod.
import * as THREE from "../../vendor/three.module.js";

const ABAJO = new THREE.Vector3(0, -1, 0);
const EJE_X = new THREE.Vector3(1, 0, 0);
const EJE_Y = new THREE.Vector3(0, 1, 0);

// Rotation that takes a limb hanging downward (-Y) to the given direction.
const hacia = (x, y, z) => new THREE.Quaternion().setFromUnitVectors(ABAJO, new THREE.Vector3(x, y, z).normalize());
const giroX = (angulo) => new THREE.Quaternion().setFromAxisAngle(EJE_X, angulo);
// Rotation of a child bone so that it points in a direction of the world, given the
// rotation of its parent.
const relativo = (padre, x, y, z) => padre.clone().invert().multiply(hacia(x, y, z));

// Skeleton measurements (in model units): from shoulder to elbow, and from
// elbow to the center of the hand.
const BRAZO = 0.27;
const ANTEBRAZO = 0.285;

// Sets up the arm (shoulder, elbow and hand) so that the center of the hand falls
// on the given point, in torso space. The elbow hangs down and a little
// backward. It writes the rotations of the arm and of the forearm into destino.
function plantearBrazo(hombro, punto, qBrazo, qAntebrazo) {
  const dir = punto.clone().sub(hombro);
  let d = dir.length();
  if (d < 1e-4) {
    dir.set(0, -1, 0);
    d = 1e-4;
  } else {
    dir.divideScalar(d);
  }
  d = Math.min(BRAZO + ANTEBRAZO - 0.004, Math.max(Math.abs(BRAZO - ANTEBRAZO) + 0.004, d));
  const a = (BRAZO * BRAZO - ANTEBRAZO * ANTEBRAZO + d * d) / (2 * d);
  const h = Math.sqrt(Math.max(0, BRAZO * BRAZO - a * a));
  const polo = new THREE.Vector3(0, -1, -0.45);
  polo.addScaledVector(dir, -polo.dot(dir));
  if (polo.lengthSq() < 1e-8) polo.set(0, 0, -1);
  polo.normalize();
  const codo = hombro.clone().addScaledVector(dir, a).addScaledVector(polo, h);
  const mano = hombro.clone().addScaledVector(dir, d);
  qBrazo.copy(hacia(codo.x - hombro.x, codo.y - hombro.y, codo.z - hombro.z));
  qAntebrazo.copy(relativo(qBrazo, mano.x - codo.x, mano.y - codo.y, mano.z - codo.z));
}

// The rotations of the arm on one side to leave the hand at a point of the torso.
function brazoHasta(lado, x, y, z) {
  const qBrazo = new THREE.Quaternion();
  const qAntebrazo = new THREE.Quaternion();
  plantearBrazo(new THREE.Vector3(lado * 0.23, 0.4, 0), new THREE.Vector3(x, y, z), qBrazo, qAntebrazo);
  return { brazo: qBrazo, antebrazo: qAntebrazo };
}

// Kneeling: the thighs forward, the shins along the ground backward,
// the body leaning forward and the hands together in front of the chest.
const MUSLO_HINCADO = hacia(0, -Math.cos(0.35), Math.sin(0.35));
const ESPINILLA_HINCADA = relativo(MUSLO_HINCADO, 0, 0, -1);
const MANOS_HINCADAS = { x: 0, y: 0.28, z: 0.25 };
const BRAZO_IZQ_HINCADO = brazoHasta(1, MANOS_HINCADAS.x, MANOS_HINCADAS.y, MANOS_HINCADAS.z);
const BRAZO_DER_HINCADO = brazoHasta(-1, MANOS_HINCADAS.x, MANOS_HINCADAS.y, MANOS_HINCADAS.z);

// Sitting on the ground, on the heels.
const MUSLO_SENTADO = hacia(0, -Math.cos(1.08), Math.sin(1.08));
const ESPINILLA_SENTADA = relativo(MUSLO_SENTADO, 0, 0, -1);

// "rodilla" is the height of the center of the knee above the ground: with it the
// hips lower is calculated.
const RODILLA = 0.07;

export const POSTURAS = {
  // Nephi bound: the hands behind the back, the feet together and the head down.
  atado: {
    gesto: "atado",
    brazo_izq: hacia(-0.39, -0.82, -0.43),
    brazo_der: hacia(0.39, -0.82, -0.43),
    muslo_izq: hacia(-0.045, -1, 0),
    muslo_der: hacia(0.045, -1, 0),
    torso: giroX(0.1),
    cabeza: giroX(0.28)
  },
  // The brothers: the arms extended toward Nephi, surrounding his wrists.
  atar: {
    gesto: "reprender",
    brazo_izq: hacia(0.12, -0.5, 0.86),
    brazo_der: hacia(-0.12, -0.5, 0.86),
    antebrazo_izq: giroX(-0.55),
    antebrazo_der: giroX(-0.55)
  },
  // Praying on the knees.
  hincado: {
    gesto: "arrodillado",
    rodilla: RODILLA,
    muslo_izq: MUSLO_HINCADO,
    muslo_der: MUSLO_HINCADO,
    pierna_izq: ESPINILLA_HINCADA,
    pierna_der: ESPINILLA_HINCADA,
    pie_izq: giroX(Math.PI / 2),
    pie_der: giroX(Math.PI / 2),
    torso: giroX(0.2),
    cabeza: giroX(0.4),
    brazo_izq: BRAZO_IZQ_HINCADO.brazo,
    brazo_der: BRAZO_DER_HINCADO.brazo,
    antebrazo_izq: BRAZO_IZQ_HINCADO.antebrazo,
    antebrazo_der: BRAZO_DER_HINCADO.antebrazo
  },
  // Sitting on the ground: only the hips and the legs; the rest keeps animating.
  sentado: {
    gesto: "sentado",
    rodilla: RODILLA,
    muslo_izq: MUSLO_SENTADO,
    muslo_der: MUSLO_SENTADO,
    pierna_izq: ESPINILLA_SENTADA,
    pierna_der: ESPINILLA_SENTADA,
    pie_izq: giroX(Math.PI / 2),
    pie_der: giroX(Math.PI / 2)
  }
};

// Looks for a skeleton node by name.
export function buscarNodo(raiz, nombre) {
  let encontrado = null;
  if (!raiz) return null;
  raiz.traverse((o) => {
    if (!encontrado && o.name === nombre) encontrado = o;
  });
  return encontrado;
}

// Gathers the bones that the pose moves and how much the hips must lower
// for the knees to touch the ground.
function preparar(personaje, postura) {
  const u = personaje.userData;
  const nodos = [];
  for (const [nombre, objetivo] of Object.entries(postura)) {
    if (nombre === "gesto" || nombre === "rodilla") continue;
    const nodo = buscarNodo(u.raiz, nombre);
    if (nodo) nodos.push({ nodo, inicio: nodo.quaternion.clone(), objetivo });
  }
  const estado = { nodos, cadera: null, bajar: 0, inicioY: 0 };
  const cadera = buscarNodo(u.raiz, "cadera");
  const muslo = buscarNodo(u.raiz, "muslo_izq");
  const pierna = buscarNodo(u.raiz, "pierna_izq");
  if (cadera && muslo && pierna && postura.rodilla !== undefined && postura.muslo_izq) {
    const eje = new THREE.Vector3(0, -1, 0).applyQuaternion(postura.muslo_izq);
    const alturaCadera = -muslo.position.y + pierna.position.length() * -eje.y + postura.rodilla;
    estado.cadera = cadera;
    estado.bajar = Math.max(0, cadera.position.y - alturaCadera);
    estado.inicioY = cadera.position.y;
  }
  return estado;
}

// Advances the transition and returns how much of the pose is applied (0 to 1).
function avanzar(estado, dt, duracion) {
  const paso = dt / Math.max(0.01, duracion);
  estado.k = estado.meta > estado.k ? Math.min(estado.meta, estado.k + paso) : Math.max(estado.meta, estado.k - paso);
  return estado.k * estado.k * (3 - 2 * estado.k);
}

// Places the bones halfway (k = 0, the starting pose; k = 1, the pose).
function aplicar(estado, s) {
  for (const { nodo, inicio, objetivo } of estado.nodos) {
    nodo.quaternion.copy(inicio).slerp(objetivo, s);
  }
  if (estado.cadera) estado.cadera.position.y = estado.inicioY - estado.bajar * s;
}

// Applies a pose to a character and returns the control to release it.
// In the 3D models the animation is stopped and the skeleton nodes are taken
// to the pose; in the primitive figures it is enough to change the gesture.
export function crearPostura(personaje, postura, { duracion = 0.55, oscilar = 0, respirar = 0 } = {}) {
  const u = personaje.userData;
  if (!u.modelo3d || !u.raiz) {
    // Without a 3D model the primitive figure animates its own gesture.
    u.gesto = postura.gesto || "quieto";
    return {
      soltar() {
        u.gesto = "quieto";
      },
      get activa() {
        return true;
      }
    };
  }
  const estado = preparar(personaje, postura);
  estado.k = 0;
  estado.meta = 1;
  const q = new THREE.Quaternion();
  const torso = estado.nodos.find((n) => n.nodo.name === "torso");
  const cabeza = estado.nodos.find((n) => n.nodo.name === "cabeza");
  u.postura = (dt, t) => {
    const s = avanzar(estado, dt, duracion);
    aplicar(estado, s);
    if (s >= 1) {
      // With the pose already reached, a sway so that the struggle can be seen.
      if (oscilar) {
        q.setFromAxisAngle(EJE_Y, Math.sin(t * 9) * oscilar);
        for (const { nodo } of estado.nodos) nodo.quaternion.multiply(q);
      }
      // And a slow breathing, so that the one praying does not stay frozen.
      if (respirar) {
        const aire = Math.sin(t * 1.7);
        if (torso) {
          q.setFromAxisAngle(EJE_X, aire * respirar);
          torso.nodo.quaternion.multiply(q);
        }
        if (cabeza) {
          q.setFromAxisAngle(EJE_X, Math.sin(t * 1.7 + 0.7) * respirar * 0.6);
          cabeza.nodo.quaternion.multiply(q);
        }
      }
    }
    if (estado.meta === 0 && estado.k <= 0) u.postura = null;
  };
  return {
    soltar() {
      estado.meta = 0;
    },
    get activa() {
      return estado.k > 0;
    }
  };
}

// Base pose: it is applied on top of the animation, so the character can
// keep gesturing with the torso and the arms (sitting, for example).
export function crearBase(personaje, postura, { duracion = 0.6 } = {}) {
  const u = personaje.userData;
  if (!u.modelo3d || !u.raiz) {
    return {
      soltar() {},
      get activa() {
        return false;
      }
    };
  }
  const estado = preparar(personaje, postura);
  estado.k = 0;
  estado.meta = 1;
  u.superposicion = (dt) => {
    // It always starts from the pose the animation leaves in this frame: so
    // the pose comes in and goes out without jumps.
    const s = avanzar(estado, dt, duracion);
    for (const { nodo, objetivo } of estado.nodos) nodo.quaternion.slerp(objetivo, s);
    if (estado.cadera) estado.cadera.position.y -= estado.bajar * s;
    if (estado.meta === 0 && estado.k <= 0) u.superposicion = null;
  };
  return {
    soltar() {
      estado.meta = 0;
    },
    get activa() {
      return estado.k > 0;
    }
  };
}

// Grip: it takes the hand of the given side ("izq" or "der") to a point in the world and
// keeps it there, with the elbow hanging. The point is returned by objetivo() in
// every frame; if it returns null, the arm follows the animation.
export function crearAgarre(personaje, lado, objetivo, { duracion = 0.35 } = {}) {
  const u = personaje.userData;
  const estado = { k: 0, meta: 1, nodos: null };
  const inv = new THREE.Matrix4();
  const punto = new THREE.Vector3();
  const qBrazo = new THREE.Quaternion();
  const qAntebrazo = new THREE.Quaternion();
  u.superposicion = (dt) => {
    const s = avanzar(estado, dt, duracion);
    // The 3D model may arrive after the grip is requested: meanwhile, the
    // primitive figure raises the arm, and the grip stays in force when
    // the model replaces it.
    if (!u.modelo3d || !u.raiz) {
      u.agarre = estado.meta > 0 ? lado : null;
    } else {
      u.agarre = null;
      if (!estado.nodos) {
        const brazo = buscarNodo(u.raiz, "brazo_" + lado);
        const antebrazo = buscarNodo(u.raiz, "antebrazo_" + lado);
        const torso = buscarNodo(u.raiz, "torso");
        if (brazo && antebrazo && torso) estado.nodos = { brazo, antebrazo, torso };
      }
      const { brazo, antebrazo, torso } = estado.nodos || {};
      const mundo = objetivo(personaje);
      if (brazo && mundo) {
        // The point in the world, in torso space.
        torso.updateWorldMatrix(true, false);
        inv.copy(torso.matrixWorld).invert();
        punto.copy(mundo).applyMatrix4(inv);
        plantearBrazo(brazo.position, punto, qBrazo, qAntebrazo);
        brazo.quaternion.slerp(qBrazo, s);
        antebrazo.quaternion.slerp(qAntebrazo, s);
      }
    }
    if (estado.meta === 0 && estado.k <= 0) u.superposicion = null;
  };
  return {
    soltar() {
      estado.meta = 0;
    },
    get activa() {
      return estado.k > 0;
    }
  };
}
