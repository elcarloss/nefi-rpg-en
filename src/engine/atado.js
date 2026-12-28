// Nephi's bonds (1 Nephi 7:16-18): the ropes that tie him while
// the scene lasts.
//
// The script activates it with `atado: true` (they tie him), `atado: false` (the
// bonds fall) and `acercar` (those who rush at him or step in).
//
// The postures the characters take live in posturas.js.
import * as THREE from "../../vendor/three.module.js";

// The axes the ropes use to orient themselves.
const EJE_Y = new THREE.Vector3(0, 1, 0);
const EJE_Z = new THREE.Vector3(0, 0, 1);

// The ropes: a ring on each wrist and each ankle, and a span that joins
// them. They live in world space, so they follow the skeleton nodes
// while Nephi is tied and, when he is freed, they fall to the ground.
export function crearCuerdas() {
  const grupo = new THREE.Group();
  // Dark rope, so it stands out well against the desert sand.
  const mat = new THREE.MeshStandardMaterial({ color: 0x5a3d22, roughness: 0.95 });
  const anillo = (radio, grosor) => {
    const m = new THREE.Mesh(new THREE.TorusGeometry(radio, grosor, 8, 18), mat);
    m.castShadow = true;
    return m;
  };
  const tramo = () => {
    const geo = new THREE.CylinderGeometry(0.028, 0.028, 1, 6);
    geo.translate(0, 0.5, 0);
    const m = new THREE.Mesh(geo, mat);
    m.castShadow = true;
    return m;
  };
  const partes = {
    munecaIzq: anillo(0.08, 0.028),
    munecaDer: anillo(0.08, 0.028),
    tobilloIzq: anillo(0.085, 0.03),
    tobilloDer: anillo(0.085, 0.03),
    unionManos: tramo(),
    unionPies: tramo()
  };
  const piezas = Object.values(partes);
  for (const p of piezas) grupo.add(p);
  grupo.visible = false;

  // Height at which each piece rests on the ground.
  const REPOSO = 0.03;
  const estado = { modo: "oculto", escala: 0, caida: 0, velocidad: 0, alto: 0, espera: 0 };
  const v = new THREE.Vector3();

  const ocultar = () => {
    estado.modo = "oculto";
    estado.escala = 0;
    grupo.visible = false;
  };

  const colocar = (puntos) => {
    const anilloEn = (parte, dato) => {
      if (!dato) {
        parte.visible = false;
        return;
      }
      parte.position.copy(dato.p).sub(grupo.position);
      parte.quaternion.setFromUnitVectors(EJE_Z, dato.e);
      parte.scale.setScalar(estado.escala);
      parte.visible = estado.escala > 0.02;
    };
    const unir = (parte, a, b) => {
      if (!a || !b) {
        parte.visible = false;
        return;
      }
      const largo = a.p.distanceTo(b.p);
      parte.position.copy(a.p).sub(grupo.position);
      v.copy(b.p).sub(a.p).normalize();
      parte.quaternion.setFromUnitVectors(EJE_Y, v);
      parte.scale.set(1, Math.max(0.01, largo * estado.escala), 1);
      parte.visible = estado.escala >= 0.99;
    };
    anilloEn(partes.munecaIzq, puntos.munecaIzq);
    anilloEn(partes.munecaDer, puntos.munecaDer);
    anilloEn(partes.tobilloIzq, puntos.tobilloIzq);
    anilloEn(partes.tobilloDer, puntos.tobilloDer);
    unir(partes.unionManos, puntos.munecaIzq, puntos.munecaDer);
    unir(partes.unionPies, puntos.tobilloIzq, puntos.tobilloDer);
  };

  return {
    grupo,
    estado,
    // Starts tightening: the rings grow to their size.
    mostrar(instantaneo = false) {
      estado.modo = instantaneo ? "visible" : "apareciendo";
      estado.escala = instantaneo ? 1 : 0;
      estado.caida = 0;
      estado.velocidad = 0;
      estado.espera = 0;
      for (const parte of piezas) parte.userData.inicio = null;
      grupo.rotation.set(0, 0, 0);
      grupo.visible = true;
    },
    // The bonds come loose: each piece falls on its own to the ground and
    // stays there a moment before disappearing.
    soltar() {
      if (estado.modo !== "visible" && estado.modo !== "apareciendo") return;
      let alto = 0;
      for (const parte of piezas) {
        parte.userData.inicio = parte.position.clone();
        parte.userData.escala0 = parte.scale.clone();
        alto = Math.max(alto, parte.position.y - REPOSO);
      }
      estado.alto = Math.max(0.05, alto);
      estado.modo = "cayendo";
      estado.caida = 0;
      estado.velocidad = 0;
      estado.espera = 0;
    },
    ocultar,
    // datos: { origen, puntos } with the points in world space.
    actualizar(dt, datos) {
      if (estado.modo === "oculto") return;
      if (estado.modo === "cayendo") {
        estado.velocidad += 9.8 * dt;
        estado.caida += estado.velocidad * dt;
        for (const parte of piezas) {
          const inicio = parte.userData.inicio;
          if (!inicio) continue;
          parte.position.y = Math.max(REPOSO, inicio.y - estado.caida);
        }
        if (estado.caida >= estado.alto) {
          estado.modo = "suelo";
          estado.espera = 2.6;
        }
        return;
      }
      if (estado.modo === "suelo") {
        // On the ground: they stay a while and at the end shrink until they disappear.
        estado.espera -= dt;
        if (estado.espera <= 0) {
          ocultar();
        } else if (estado.espera < 0.5) {
          const k = Math.max(0.02, estado.espera / 0.5);
          for (const parte of piezas) {
            const base = parte.userData.escala0;
            if (base) parte.scale.copy(base).multiplyScalar(k);
          }
        }
        return;
      }
      if (estado.modo === "apareciendo") {
        estado.escala = Math.min(1, estado.escala + dt / 0.45);
        if (estado.escala >= 1) estado.modo = "visible";
      }
      grupo.position.copy(datos.origen);
      colocar(datos.puntos);
    }
  };
}
