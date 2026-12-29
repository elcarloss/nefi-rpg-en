// Data, logic and geometry tests. Run them with: node tools/tests.mjs
// They need no browser: the 3D world is built with a simulated canvas.
const ctxFalso = new Proxy(
  {},
  {
    get: (t, k) => (k in t ? t[k] : () => ({ addColorStop() {}, measureText: () => ({ width: 40 }) })),
    set: () => true
  }
);
globalThis.document = { createElement: () => ({ width: 64, height: 64, getContext: () => ctxFalso }) };
globalThis.window = { devicePixelRatio: 1, matchMedia: () => ({ matches: false }), addEventListener() {} };

const J = await import("../src/game.js");
const { CAPITULOS, DIALOGOS, OBJETOS, TEXTO_FINAL, ABARCAN } = await import("../src/data/script.js");
const { ESCENAS, alturaMar } = await import("../src/data/map.js");
const { VERSICULOS } = await import("../src/data/verses.js");
const { construirEscena } = await import("../src/scenes.js");
const { resolverColision, estaLibre } = await import("../src/engine/colisiones.js");
const C = await import("../src/engine/cuenta.js");
const G = await import("../src/engine/guardado.js");
const THREE = await import("../vendor/three.module.js");

let fallos = 0;
let comprobaciones = 0;
function comprobar(condicion, mensaje) {
  comprobaciones++;
  if (!condicion) {
    fallos++;
    console.error("  FAIL: " + mensaje);
  }
}
function seccion(titulo) {
  console.log("\n" + titulo);
}

// ---------- 1. Script ----------
seccion("1. Script validation");
const errores = J.validarGuion(VERSICULOS);
comprobar(errores.length === 0, "Errors in the script:\n   " + errores.join("\n   "));
console.log("   chapters: " + CAPITULOS.length + ", steps: " + CAPITULOS.reduce((a, c) => a + c.pasos.length, 0) + ", dialogues: " + Object.keys(DIALOGOS).length);

let lineas = 0;
let citas = 0;
function recorrerLineas(lista, id) {
  for (const l of lista) {
    if (l.eleccion) {
      for (const op of l.eleccion) {
        comprobar(op.t && op.t.length > 0, id + ": option without text");
        recorrerLineas(op.sigue || [], id);
      }
      continue;
    }
    lineas++;
    if (l.v) citas++;
    const texto = J.textoDeLinea(l, VERSICULOS);
    comprobar(texto.length > 0, id + ": line without text");
    comprobar(!/\b(undefined|NaN|\[object)/.test(texto), id + ": text with unresolved values");
  }
}
for (const [id, d] of Object.entries(DIALOGOS)) recorrerLineas(d.lineas, id);
console.log("   dialogue lines: " + lineas + ", 1 Nephi citations: " + citas);
const totalVersiculos = Object.values(VERSICULOS).reduce((a, c) => a + Object.keys(c).length, 0);
comprobar(totalVersiculos >= 100, "At least 100 verses were expected to be loaded, there are " + totalVersiculos);

// ---------- 2. Simulated playthrough ----------
seccion("2. Simulated playthrough of all chapters");
let estadoFinal = null;
let estado = J.crearEstado(1);
for (const cap of CAPITULOS) {
  estado.capitulo = cap.id;
  estado.paso = 0;
  estado.progreso = 0;
  estado.eventosHechos = [];
  estado.retoSuperado = false;
  estado.terminado = false;
  let vueltas = 0;
  const aplicar = (lista) => {
    for (const l of lista) {
      if (l.eleccion) {
        const op = l.eleccion[0];
        J.aplicarEfectos(estado, op.ef);
        aplicar(op.sigue || []);
      } else {
        J.aplicarEfectos(estado, l.ef);
      }
    }
  };
  while (!estado.terminado && vueltas < 100) {
    vueltas++;
    const paso = J.pasoActual(estado);
    // A challenge "at the start" is overcome before the events of the step.
    if (paso.reto && paso.reto.alInicio && !estado.retoSuperado) {
      const exito = J.obtenerDialogo(paso.reto.exito);
      if (exito) aplicar(exito.lineas);
      J.superarReto(estado);
    }
    const pendientes = (paso.eventos || []).filter((e) => !estado.eventosHechos.includes(J.claveEvento(e.tipo, e.id)));
    if (!pendientes.length) {
      comprobar(false, "Chapter " + cap.id + ", step " + paso.id + ": no pending events");
      break;
    }
    const e = pendientes[0];
    const encontrado = J.buscarEvento(estado, e.tipo, e.id);
    comprobar(!!encontrado, "Chapter " + cap.id + ": could not find " + e.tipo + ":" + e.id);
    J.marcarEvento(estado, encontrado.clave);
    const dialogo = J.obtenerDialogo(e.dialogo);
    aplicar(dialogo.lineas);
    estado.progreso += e.suma === undefined ? 1 : e.suma;
    if (J.eventosCompletos(estado) && !J.pasoCompletado(estado)) {
      // The step has a challenge or a task: in the simulated playthrough
      // they are taken as overcome.
      if (paso.reto) {
        const exito = J.obtenerDialogo(paso.reto.exito);
        if (exito) aplicar(exito.lineas);
        J.superarReto(estado);
      }
      if (paso.labor) {
        const exitoLabor = J.obtenerDialogo(paso.labor.exito);
        if (exitoLabor) aplicar(exitoLabor.lineas);
        J.superarLabor(estado);
      }
    }
    if (J.pasoCompletado(estado)) J.avanzarPaso(estado);
  }
  comprobar(estado.terminado, "Chapter " + cap.id + " was not completed");
  console.log("   chapter " + cap.id + " (" + cap.titulo + "): " + vueltas + " events, journal: " + estado.diario.length + " entries");
  estadoFinal = estado;
}
comprobar(estadoFinal.inventario.includes("planchas"), "At the end of chapter 5 the brass plates must be in the inventory");
comprobar(!estadoFinal.inventario.includes("bienes"), "Laban's goods must not remain in the inventory");
comprobar(estadoFinal.diario.length >= 25, "The final journal should have at least 25 entries, it has " + estadoFinal.diario.length);
comprobar(estadoFinal.fe > 0 && estadoFinal.obediencia > 0 && estadoFinal.amor > 0, "The three attributes should have gone up");
console.log("   final attributes: faith " + estadoFinal.fe + ", obedience " + estadoFinal.obediencia + ", love " + estadoFinal.amor);
console.log("   final inventory: " + estadoFinal.inventario.join(", "));
// ---------- 3. Scene geometry ----------
seccion("3. Geometry: characters, zones and reachability");
function alcanzables(mundo, inicio) {
  const lim = ESCENAS[mundo.clave].limites;
  const paso = 0.5;
  const nx = Math.floor((lim.maxX - lim.minX) / paso) + 1;
  const nz = Math.floor((lim.maxZ - lim.minZ) / paso) + 1;
  const libre = new Uint8Array(nx * nz);
  for (let i = 0; i < nx; i++) {
    for (let j = 0; j < nz; j++) {
      const x = lim.minX + i * paso;
      const z = lim.minZ + j * paso;
      const [rx, rz] = resolverColision(x, z, 0.4, lim, mundo.obstaculos);
      libre[i * nz + j] = Math.abs(rx - x) < 1e-6 && Math.abs(rz - z) < 1e-6 ? 1 : 0;
    }
  }
  const visto = new Uint8Array(nx * nz);
  const cola = [];
  let arranque = -1;
  for (let k = 0; k < nx * nz && arranque < 0; k++) {
    const i = Math.floor(k / nz);
    const j = k % nz;
    const x = lim.minX + i * paso;
    const z = lim.minZ + j * paso;
    if (libre[k] && Math.hypot(x - inicio.x, z - inicio.z) < 1.2) arranque = k;
  }
  if (arranque < 0) return { error: "the starting point is blocked" };
  visto[arranque] = 1;
  cola.push(arranque);
  while (cola.length) {
    const k = cola.pop();
    const i = Math.floor(k / nz);
    const j = k % nz;
    const vecinos = [
      [i + 1, j],
      [i - 1, j],
      [i, j + 1],
      [i, j - 1]
    ];
    for (const [a, b] of vecinos) {
      if (a < 0 || b < 0 || a >= nx || b >= nz) continue;
      const n = a * nz + b;
      if (libre[n] && !visto[n]) {
        visto[n] = 1;
        cola.push(n);
      }
    }
  }
  return {
    error: null,
    cerca(x, z, radio) {
      const i0 = Math.max(0, Math.floor((x - radio - lim.minX) / paso));
      const i1 = Math.min(nx - 1, Math.ceil((x + radio - lim.minX) / paso));
      const j0 = Math.max(0, Math.floor((z - radio - lim.minZ) / paso));
      const j1 = Math.min(nz - 1, Math.ceil((z + radio - lim.minZ) / paso));
      for (let i = i0; i <= i1; i++) {
        for (let j = j0; j <= j1; j++) {
          if (!visto[i * nz + j]) continue;
          if (Math.hypot(lim.minX + i * paso - x, lim.minZ + j * paso - z) <= radio) return true;
        }
      }
      return false;
    }
  };
}

for (const clave of Object.keys(ESCENAS)) {
  const datos = ESCENAS[clave];
  const mundo = construirEscena(clave, { noche: clave === "ciudad4" });
  comprobar(mundo.obstaculos.length > 5, clave + ": the scene has too few obstacles");
  const mapa = alcanzables(mundo, datos.inicio);
  comprobar(!mapa.error, clave + ": " + mapa.error);
  if (mapa.error) continue;
  for (const [id, p] of Object.entries(datos.npcs || {})) {
    const libre = estaLibre(p.x, p.z, 0.3, mundo.obstaculos);
    comprobar(libre, clave + ": the character " + id + " is inside an obstacle");
    comprobar(mapa.cerca(p.x, p.z, 2.2), clave + ": cannot get next to " + id);
  }
  for (const [id, z] of Object.entries(datos.zonas || {})) {
    comprobar(mapa.cerca(z.x, z.z, z.r), clave + ": the zone " + id + " is not reachable");
  }
  for (const o of datos.oraciones || []) {
    comprobar(mapa.cerca(o.x, o.z, 2.2), clave + ": the prayer place " + o.id + " is not reachable");
  }
  console.log("   " + clave + ": " + mundo.obstaculos.length + " obstacles, " + Object.keys(datos.npcs || {}).length + " characters, " + Object.keys(datos.zonas || {}).length + " zones");
}

// Chase route of chapter 3.
const cap3 = CAPITULOS.find((c) => c.id === 3);
const pasoHuir = cap3.pasos.find((p) => p.persecucion);
if (pasoHuir) {
  const mundo = construirEscena("ciudad3", {});
  const mapa = alcanzables(mundo, ESCENAS.ciudad3.inicio);
  for (const [x, z] of pasoHuir.persecucion.ruta) {
    comprobar(mapa.cerca(x, z, 1.2), "ciudad3: the chase route goes through a blocked point (" + x + ", " + z + ")");
  }
  const inicioSiervos = Object.entries(ESCENAS.ciudad3.npcs).filter(([id]) => pasoHuir.persecucion.siervos.includes(id));
  for (const [id, p] of inicioSiervos) {
    const [x, z] = pasoHuir.persecucion.ruta[0];
    const d = Math.hypot(p.x - x, p.z - z);
    const t = (pasoHuir.persecucion.espera || 0) + d / pasoHuir.persecucion.velocidad;
    console.log("   chase: " + id + " takes " + t.toFixed(1) + " s to reach the first point of the route");
    comprobar(t > 2, "ciudad3: " + id + " would reach the player too soon");
  }
}

// ---------- 4. New elements ----------
seccion("4. The Liahona and the tree of life");
// The Liahona does not appear in the Book of Mormon until 1 Nephi 16: no
// earlier chapter may mention it or place it, and the 16th must.
const mencionaLiahona = /liahona/i;
function textosDeDialogo(d) {
  const textos = [];
  const visitar = (lista) => {
    for (const l of lista) {
      if (l.eleccion) {
        for (const op of l.eleccion) {
          textos.push(op.t);
          visitar(op.sigue || []);
        }
        continue;
      }
      textos.push(J.textoDeLinea(l, VERSICULOS), l.ref);
      if (l.ef && l.ef.diario) textos.push(l.ef.diario.ref, l.ef.diario.texto);
    }
  };
  visitar(d.lineas);
  return textos;
}
function usaLiahona(d) {
  const visitar = (lista) => {
    for (const l of lista) {
      if (l.eleccion) {
        for (const op of l.eleccion) if (visitar(op.sigue || [])) return true;
        continue;
      }
      if ((l.ef && l.ef.objeto === "liahona") || l.sonido === "liahona") return true;
    }
    return false;
  };
  return visitar(d.lineas);
}
const uneTextos = (lista) => lista.filter((t) => typeof t === "string").join(" ");
for (const cap of CAPITULOS.filter((c) => c.id < 16)) {
  const propios = Object.entries(DIALOGOS).filter(([id]) => id.startsWith("c" + cap.id + "_"));
  const textos = [cap.titulo, cap.cita, cap.intro];
  for (const p of cap.pasos) {
    textos.push(p.objetivo, p.dia);
    if (p.reto) textos.push(p.reto.texto, p.reto.textoExito, p.reto.textoFallo, p.reto.etiquetaVida, p.reto.etiquetaTiempo);
  }
  for (const [, d] of propios) textos.push(...textosDeDialogo(d));
  comprobar(!mencionaLiahona.test(uneTextos(textos)), "Chapter " + cap.id + " must not mention the Liahona");
  const coloca = cap.pasos.some((p) => p.liahona) || propios.some(([, d]) => usaLiahona(d));
  comprobar(!coloca, "Chapter " + cap.id + " must not place the Liahona in any step or dialogue");
}
// The dialogues without a chapter (the prayers) are used from the first one.
const genericos = Object.entries(DIALOGOS).filter(([id]) => !/^c\d+_/.test(id));
comprobar(!mencionaLiahona.test(uneTextos(genericos.flatMap(([, d]) => textosDeDialogo(d)))), "The dialogues without a chapter must not mention the Liahona");
comprobar(!genericos.some(([, d]) => usaLiahona(d)), "The dialogues without a chapter must not hand over the Liahona nor play its effect");
const cap16Liahona = CAPITULOS.find((c) => c.id === 16);
const pasoLiahona = cap16Liahona.pasos.find((p) => p.liahona);
comprobar(!!pasoLiahona, "Chapter 16 must have a step with the Liahona route");
if (pasoLiahona) {
  comprobar(Array.isArray(pasoLiahona.liahona) && pasoLiahona.liahona.length >= 2, "The Liahona route needs several points");
  const escenaLiahona = J.escenaDePaso(cap16Liahona, cap16Liahona.pasos.indexOf(pasoLiahona));
  const mundoLiahona = construirEscena(escenaLiahona, {});
  const mapaLiahona = alcanzables(mundoLiahona, ESCENAS[escenaLiahona].inicio);
  comprobar(!mapaLiahona.error, escenaLiahona + ": " + mapaLiahona.error);
  if (!mapaLiahona.error) {
    for (const [x, z] of pasoLiahona.liahona) {
      comprobar(mapaLiahona.cerca(x, z, 2), escenaLiahona + ": the Liahona route goes through an unreachable point (" + x + ", " + z + ")");
    }
    const zona = ESCENAS[escenaLiahona].zonas[pasoLiahona.guia.zona];
    comprobar(mapaLiahona.cerca(zona.x, zona.z, zona.r), escenaLiahona + ": the Liahona zone is not reachable");
  }
  // The scene must not create its own decorative Liahona: the engine creates it.
  comprobar(!mundoLiahona.especiales.liahona, escenaLiahona + ": the scene must not create its own Liahona; the engine creates it");
}
const cap8 = CAPITULOS.find((c) => c.id === 8);
comprobar(!!cap8, "Chapter 8 must exist");
comprobar(cap8 && (cap8.escena === "arbol" || cap8.escena === "vision"), "Chapter 8 must take place in the valley of the tree");
if (cap8) {
  const mundoArbol = construirEscena(cap8.escena, {});
  comprobar(!!mundoArbol.especiales.arbol, "arbol: the scene must contain the tree of life");
  const mapaArbol = alcanzables(mundoArbol, ESCENAS.arbol.inicio);
  comprobar(!mapaArbol.error, "arbol: " + mapaArbol.error);
  if (!mapaArbol.error) {
    for (const [id, z] of Object.entries(ESCENAS.arbol.zonas)) {
      comprobar(mapaArbol.cerca(z.x, z.z, z.r), "arbol: the zone " + id + " is not reachable");
    }
  }
}

// Every chapter must quote at least one real verse.
for (const cap of CAPITULOS) {
  let citas = 0;
  for (const d of Object.values(DIALOGOS)) {
    const visitar = (lista) => {
      for (const l of lista) {
        if (l.eleccion) { for (const op of l.eleccion) visitar(op.sigue || []); continue; }
        if (l.v) citas++;
      }
    };
    visitar(d.lineas);
  }
  if (citas === 0) comprobar(false, "No dialogue quotes verses");
}

// ---------- 5. The new worlds of chapters 5 to 8 ----------
seccion("5. The new worlds of chapters 5 to 8");
const { ambienteDeCapitulo, TEMAS_DISPONIBLES } = await import("../src/engine/ambientes.js");

// The chapters 5 to 8 must use the new scenes, not the old ones.
const escenasPorCapitulo = {};
for (const cap of CAPITULOS) escenasPorCapitulo[cap.id] = cap.escena;
comprobar(escenasPorCapitulo[5] === "campamento", "Chapter 5 must take place in the camp");
comprobar(escenasPorCapitulo[6] === "campamento", "Chapter 6 must take place in the camp");
comprobar(escenasPorCapitulo[7] === "campamento", "Chapter 7 must start in the camp of the valley, with Lehi");
comprobar(escenasPorCapitulo[8] === "vision", "Chapter 8 must take place in the valley of the vision");

// Every new scene must exist in the map and have its zones and characters.
for (const clave of ["campamento", "desiertoSur", "casaIsmael", "vision"]) {
  comprobar(!!ESCENAS[clave], "The scene " + clave + " must exist in the map");
  comprobar(Object.keys(ESCENAS[clave].zonas || {}).length >= 4, clave + ": must have at least four zones");
  comprobar(Object.keys(ESCENAS[clave].npcs || {}).length >= 6, clave + ": must have at least six characters");
}

// The orchard of the camp: the fruit trees do not block the characters.
const mundoCampamento = construirEscena("campamento", {});
comprobar(mundoCampamento.obstaculos.length > 30, "campamento: the scene has too few obstacles");
const mapaCampamento = alcanzables(mundoCampamento, ESCENAS.campamento.inicio);
comprobar(!mapaCampamento.error, "campamento: " + mapaCampamento.error);
if (!mapaCampamento.error) {
  for (const [id, z] of Object.entries(ESCENAS.campamento.zonas)) {
    comprobar(mapaCampamento.cerca(z.x, z.z, z.r), "campamento: the zone " + id + " is not reachable");
  }
}

// The valley of the vision must have the tree of life and the vapor of darkness.
const mundoVision = construirEscena("vision", {});
comprobar(!!mundoVision.especiales.arbol, "vision: the scene must contain the tree of life");
comprobar(mundoVision.animados.length >= 2, "vision: the scene must have animated elements");

// The rebellion of chapter 7 takes place in the southern desert: the chapter starts
// in the valley and passes through Ishmael's house before returning to the desert. There
// there is no Liahona: the step only takes Nephi as far as where the group stops.
const cap7Desierto = CAPITULOS.find((c) => c.id === 7);
comprobar(J.escenaDePaso(cap7Desierto, 0) === "campamento", "Chapter 7 must start in the camp of the valley");
const pasoRebelion = cap7Desierto.pasos.find((p) => p.id === "rebelion");
comprobar(!!pasoRebelion, "Chapter 7 must have the 'rebelion' step");
if (pasoRebelion) {
  const escenaRebelion = J.escenaDePaso(cap7Desierto, cap7Desierto.pasos.indexOf(pasoRebelion));
  comprobar(escenaRebelion === "desiertoSur", "The rebellion of chapter 7 must take place in the southern desert, not in " + escenaRebelion);
  comprobar(!pasoRebelion.liahona, "The rebellion of chapter 7 must not carry the Liahona");
  const mundoDesiertoSur = construirEscena(escenaRebelion, {});
  const mapaDesiertoSur = alcanzables(mundoDesiertoSur, ESCENAS[escenaRebelion].inicio);
  comprobar(!mapaDesiertoSur.error, "desiertoSur: " + mapaDesiertoSur.error);
  if (!mapaDesiertoSur.error) {
    const zona = ESCENAS[escenaRebelion].zonas[pasoRebelion.guia.zona];
    comprobar(mapaDesiertoSur.cerca(zona.x, zona.z, zona.r), "desiertoSur: the rebellion zone is not reachable");
  }
}

// The music: every chapter of the second half must have its own theme.
const temasPorCapitulo = {};
for (const cap of CAPITULOS) {
  const amb = ambienteDeCapitulo(cap.id);
  temasPorCapitulo[cap.id] = amb.tema;
  comprobar(TEMAS_DISPONIBLES.includes(amb.tema), "Chapter " + cap.id + " uses a nonexistent theme: " + amb.tema);
  comprobar(!!amb.paisaje, "Chapter " + cap.id + " needs a landscape");
}
comprobar(temasPorCapitulo[5] === "campamento", "Chapter 5 must use the camp theme");
comprobar(temasPorCapitulo[6] === "anales", "Chapter 6 must use the annals theme");
comprobar(temasPorCapitulo[7] === "liahona", "Chapter 7 must use the Liahona theme");
comprobar(temasPorCapitulo[8] === "tinieblas", "Chapter 8 must use the darkness theme");
// The four new chapters must not share a theme among themselves.
const temasNuevos = [5, 6, 7, 8].map((id) => temasPorCapitulo[id]);
comprobar(new Set(temasNuevos).size === 4, "Chapters 5 to 8 must have four different themes");
console.log("   themes per chapter: " + Object.entries(temasPorCapitulo).map(([k, v]) => k + "=" + v).join(", "));

// The sound effects quoted in the script must exist in the audio engine.
const efectosUsados = new Set();
for (const d of Object.values(DIALOGOS)) {
  const visitar = (lista) => {
    for (const l of lista) {
      if (l.eleccion) { for (const op of l.eleccion) visitar(op.sigue || []); continue; }
      if (l.sonido) efectosUsados.add(l.sonido);
    }
  };
  visitar(d.lineas);
}
const { crearAudio } = await import("../src/engine/audio.js");
const motorAudio = crearAudio();
for (const efecto of efectosUsados) {
  comprobar(typeof motorAudio[efecto] === "function", "The sound effect '" + efecto + "' does not exist in the audio engine");
}
console.log("   sound effects in the script: " + [...efectosUsados].sort().join(", "));

// The sounds of the game feel: the stats that go up and down, the
// hit, the footsteps and the creak of the boat.
for (const efecto of ["sube", "baja", "golpe", "pasoSuave", "crujido"]) {
  comprobar(typeof motorAudio[efecto] === "function", "The audio engine needs the sound '" + efecto + "'");
}

// The chapters 5 to 8 must have at least five steps each.
for (const id of [5, 6, 7, 8]) {
  const cap = CAPITULOS.find((c) => c.id === id);
  comprobar(cap.pasos.length >= 5, "Chapter " + id + " needs at least five steps");
}

// ---------- 6. The 3D models of the characters ----------
seccion("6. The 3D models of the characters");
const { FICHAS: FICHAS_PERSONAJE } = await import("../src/data/cards.js");
const { archivoDe, tieneModelo } = await import("../src/engine/models3d.js");

// Every character with a model must have its .glb file in the models/ folder.
import fs from "node:fs";
import path from "node:path";
const carpetaModelos = path.resolve("models");
let conModelo = 0;
for (const [id, f] of Object.entries(FICHAS_PERSONAJE)) {
  if (!f.modelo) continue;
  conModelo++;
  const archivo = archivoDe(id);
  comprobar(!!archivo, "The card " + id + " declares a model but has no file");
  const completa = path.join(carpetaModelos, archivo);
  comprobar(fs.existsSync(completa), "Missing the model " + completa);
  comprobar(tieneModelo(id), "The character " + id + " should have a model");
  // The file must be a valid GLB.
  const cab = fs.readFileSync(completa);
  comprobar(cab.length > 1000, "The model " + archivo + " looks empty");
  comprobar(cab.toString("ascii", 0, 4) === "glTF", "The model " + archivo + " is not a valid GLB");
}
comprobar(conModelo >= 20, "At least 20 characters should have a model, there are " + conModelo);
console.log("   characters with a 3D model: " + conModelo);

// The characters without a model keep using the primitive figures.
for (const id of Object.keys(FICHAS_PERSONAJE)) {
  if (!FICHAS_PERSONAJE[id].modelo) {
    comprobar(!tieneModelo(id), "The character " + id + " should not have a model");
  }
}

// The six main models of the family group.
for (const id of ["nefi", "lehi", "saria", "laman", "lemuel", "sam"]) {
  comprobar(tieneModelo(id), "The character " + id + " should have a 3D model");
}

// The glTF loader must be vendored (the game does not use a CDN).
comprobar(fs.existsSync(path.resolve("vendor/addons/loaders/GLTFLoader.js")), "Falta vendor/addons/loaders/GLTFLoader.js");
comprobar(fs.existsSync(path.resolve("vendor/addons/utils/BufferGeometryUtils.js")), "Falta vendor/addons/utils/BufferGeometryUtils.js");
comprobar(fs.existsSync(path.resolve("vendor/addons/utils/SkeletonUtils.js")), "Falta vendor/addons/utils/SkeletonUtils.js");

// The loader must not depend on the network.
const gltf = fs.readFileSync(path.resolve("vendor/addons/loaders/GLTFLoader.js"), "utf8");
comprobar(!/from ['"]three['"]/.test(gltf), "The loader should import three from vendor/, not from the package");
comprobar(gltf.includes("../../three.module.js"), "The loader should point to the local three.js");

// ---------- 7. The angel, the animals and the temptation ----------
seccion("7. The angel, the animals and the temptation");

// The angel, Laban and Zoram have their own model.
for (const id of ["angel", "angelArbol", "laban", "zoram"]) {
  comprobar(tieneModelo(id), "The character " + id + " should have a 3D model");
  comprobar(!!FICHAS_PERSONAJE[id].modelo, "The card " + id + " should declare its model");
}

// Laban must be able to be asleep (chapter 4) and the angel to float.
const glbAngel = JSON.parse(fs.readFileSync(path.join(carpetaModelos, "angel.glb")).toString("latin1").slice(20, 20 + fs.readFileSync(path.join(carpetaModelos, "angel.glb")).readUInt32LE(12)));
comprobar(glbAngel.animations.some((a) => a.name === "flotar"), "The angel's model should have the 'flotar' animation");
comprobar(glbAngel.animations.some((a) => a.name === "aparecer"), "The angel's model should have the 'aparecer' animation");

// The angels never appear without hair: the card declares the hair color,
// the model brings its mesh to the head and both representations paint it.
for (const id of ["angel", "angelArbol"]) {
  const f = FICHAS_PERSONAJE[id];
  comprobar(f.cabello !== undefined, "The card " + id + " should declare the color of its hair");
  const luzPelo = new THREE.Color(f.cabello).getHSL({}).l;
  const luzTunica = new THREE.Color(f.tunica).getHSL({}).l;
  comprobar(
    luzPelo < 0.5 && luzTunica > 0.85,
    "The hair of " + id + " must contrast with the white robe (hair " + luzPelo.toFixed(2) + ", robe " + luzTunica.toFixed(2) + ")"
  );
}

// The angel's model brings the hair mesh to the head.
const matPeloAngel = glbAngel.materials.findIndex((m) => m.name === "c_d9b46a");
const nodoCabezaAngel = glbAngel.nodes.find((n) => n.name === "cabeza" && n.mesh !== undefined);
const mallaCabezaAngel = nodoCabezaAngel ? glbAngel.meshes[nodoCabezaAngel.mesh] : null;
comprobar(matPeloAngel >= 0, "The angel's model should bring a material for the hair");
comprobar(
  !!mallaCabezaAngel && mallaCabezaAngel.primitives.some((p) => p.material === matPeloAngel),
  "The head of the angel's model should bring the hair mesh"
);

// The primitive figure (the fallback drawn if the model does not load)
// also has hair, and no turban.
const { crearPersonaje } = await import("../src/engine/personajes.js");
for (const id of ["angel", "angelArbol"]) {
  const figura = crearPersonaje(id);
  const u = figura.userData;
  const cabellos = [];
  u.cabeza.traverse((o) => {
    if (o.isMesh && o.name === "cabello") cabellos.push(o);
  });
  const hexPelo = new THREE.Color(FICHAS_PERSONAJE[id].cabello).getHexString();
  comprobar(cabellos.length >= 3, "The primitive figure of " + id + " should have hair (meshes: " + cabellos.length + ")");
  comprobar(cabellos.every((m) => m.material.color.getHexString() === hexPelo), "All the hair of " + id + " should be the color of the card");
  comprobar(
    u.materiales.cabello.length === 1 && cabellos.every((m) => m.material === u.materiales.cabello[0]),
    "The engine should be able to repaint the hair of " + id
  );
  // The cap rises above the head and the mane falls below.
  const alcance = cabellos.map((m) => {
    m.geometry.computeBoundingBox();
    const caja = m.geometry.boundingBox;
    return { arriba: caja.max.y * m.scale.y + m.position.y, abajo: caja.min.y * m.scale.y + m.position.y };
  });
  comprobar(Math.max(...alcance.map((a) => a.arriba)) > 0.17, "The hair of " + id + " must cover the top of the head");
  comprobar(Math.min(...alcance.map((a) => a.abajo)) < -0.17, "The hair of " + id + " must fall below the head");
  const conManto = u.cabeza.children.filter((o) => o.isMesh && o.material === u.materiales.manto[0]);
  comprobar(conManto.length === 0, "The head of " + id + " should not have a turban");
}

// The 3D model: the card repaints the hair of the head with its color, and nothing else.
const { crearPersonajeModelo } = await import("../src/engine/models3d.js");
const gltfDePrueba = () => {
  const escena = new THREE.Group();
  const cabeza = new THREE.Group();
  cabeza.name = "cabeza";
  // The loader leaves the pieces with several materials as child meshes.
  const matPelo = new THREE.MeshStandardMaterial({ color: 0xd9b46a });
  matPelo.emissive.copy(matPelo.color).multiplyScalar(0.08);
  const pelo = new THREE.Mesh(new THREE.SphereGeometry(0.2, 8, 6), matPelo);
  pelo.name = "malla_0";
  const piel = new THREE.Mesh(new THREE.SphereGeometry(0.17, 8, 6), new THREE.MeshStandardMaterial({ color: 0xe9bd98 }));
  piel.name = "malla_1";
  cabeza.add(pelo, piel);
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.25, 1, 8), new THREE.MeshStandardMaterial({ color: 0xf4efe8 }));
  torso.name = "torso";
  escena.add(cabeza, torso);
  return { scene: escena, animations: [] };
};
const mallaDe = (raiz, nombre) => {
  let encontrada = null;
  raiz.traverse((o) => {
    if (!encontrada && o.isMesh && o.name === nombre) encontrada = o;
  });
  return encontrada;
};
const modeloAngel = crearPersonajeModelo("angel", FICHAS_PERSONAJE.angel, gltfDePrueba());
comprobar(!!modeloAngel, "crearPersonajeModelo should create the test angel");
if (modeloAngel) {
  const pelo = mallaDe(modeloAngel.grupo, "malla_0");
  const piel = mallaDe(modeloAngel.grupo, "malla_1");
  const torso = mallaDe(modeloAngel.grupo, "torso");
  const hexPelo = new THREE.Color(FICHAS_PERSONAJE.angel.cabello).getHexString();
  comprobar(pelo.material.color.getHexString() === hexPelo, "The hair of the angel's model should be repainted with the color of the card");
  comprobar(piel.material.color.getHexString() === "e9bd98", "The skin of the head should not be repainted");
  comprobar(torso.material.color.getHexString() === "f4efe8", "The angel's robe should not be repainted");
  const emision = pelo.material.emissive.r / pelo.material.color.r;
  comprobar(Math.abs(emision - 0.08) < 1e-6, "The repainted hair should keep its emission ratio (" + emision.toFixed(4) + ")");
}
// John uses the same model, but keeps his golden hair.
const modeloJuan = crearPersonajeModelo("juan", FICHAS_PERSONAJE.juan, gltfDePrueba());
comprobar(
  !!modeloJuan && mallaDe(modeloJuan.grupo, "malla_0").material.color.getHexString() === "d9b46a",
  "John should keep the golden hair of the model"
);

// Every scene where the angel appears uses the card that declares the hair.
let aparicionesAngel = 0;
const contarApariciones = (lista) => {
  for (const l of lista) {
    if ((l.mostrar || []).includes("angel")) aparicionesAngel++;
    for (const op of l.eleccion || []) contarApariciones(op.sigue || []);
  }
};
for (const d of Object.values(DIALOGOS)) contarApariciones(d.lineas);
for (const c of CAPITULOS) for (const p of c.pasos) if ((p.mostrar || []).includes("angel")) aparicionesAngel++;
comprobar(aparicionesAngel >= 5, "The angel should appear in at least five moments of the script, it appears in " + aparicionesAngel);
console.log("   appearances of the angel in the script: " + aparicionesAngel);

const glbLaban = JSON.parse(fs.readFileSync(path.join(carpetaModelos, "laban.glb")).toString("latin1").slice(20, 20 + fs.readFileSync(path.join(carpetaModelos, "laban.glb")).readUInt32LE(12)));
comprobar(glbLaban.animations.some((a) => a.name === "dormido"), "Laban's model should have the 'dormido' animation");

// The animals: each one with its skeleton type and its animations.
const { tipoDe, TIPO_HUMANOIDE, TIPO_CUADRUPEDO, TIPO_AVE } = await import("../src/engine/models3d.js");
comprobar(tipoDe("perro") === TIPO_CUADRUPEDO, "The dog should be a quadruped");
comprobar(tipoDe("vaca") === TIPO_CUADRUPEDO, "The cow should be a quadruped");
comprobar(tipoDe("cuervo") === TIPO_AVE, "The raven should be a bird");
comprobar(tipoDe("paloma") === TIPO_AVE, "The dove should be a bird");
comprobar(tipoDe("mercader") === TIPO_HUMANOIDE, "The merchant should be humanoid");

for (const [archivo, anims] of [["perro.glb", ["ladrar"]], ["vaca.glb", ["pastar"]], ["cuervo.glb", ["volar", "picotear"]], ["paloma.glb", ["volar", "picotear"]]]) {
  const buf = fs.readFileSync(path.join(carpetaModelos, archivo));
  const gl = JSON.parse(buf.toString("utf8", 20, 20 + buf.readUInt32LE(12)));
  const nombres = gl.animations.map((a) => a.name);
  for (const a of anims) {
    comprobar(nombres.includes(a), "The model " + archivo + " should have the '" + a + "'");
  }
}

// The animals must be spread across the scenarios.
let conAnimales = 0;
for (const [escena, datos] of Object.entries(ESCENAS)) {
  for (const [id, p] of Object.entries(datos.npcs || {})) {
    const f = FICHAS_PERSONAJE[p.ficha || id];
    if (f && f.animal) conAnimales++;
  }
}
comprobar(conAnimales >= 15, "At least 15 animals should be spread across the scenarios, there are " + conAnimales);
console.log("   animals spread across the scenarios: " + conAnimales);

// The temptation of the merchant: a step that diverts Nephi from his purpose.
const cap1 = CAPITULOS.find((c) => c.id === 1);
const pasoMercader = cap1.pasos.find((p) => p.id === "mercader");
comprobar(!!pasoMercader, "Chapter 1 should have a step with the merchant");
if (pasoMercader) {
  comprobar(!!pasoMercader.objetivo, "The merchant's step needs a goal");
  const ev = (pasoMercader.eventos || []).find((e) => e.id === "mercader");
  comprobar(!!ev, "The merchant's step should have an event to talk to him");
  const dlg = DIALOGOS[ev && ev.dialogo];
  comprobar(!!dlg, "The merchant's dialogue should exist");
  if (dlg) {
    const eleccion = dlg.lineas.find((l) => l.eleccion);
    comprobar(!!eleccion, "The merchant's dialogue should offer a choice");
    if (eleccion) {
      comprobar(eleccion.eleccion.length >= 2, "The merchant's choice should have at least two options");
      // Every option must be able to leave Nephi with faith, obedience or love.
      const conEfecto = eleccion.eleccion.filter((o) => o.ef && (o.ef.fe || o.ef.amor || o.ef.obediencia));
      comprobar(conEfecto.length === eleccion.eleccion.length, "All the merchant's options should affect the attributes");
    }
  }
}

seccion("8. The decoration of the scenarios");

// Counts the meshes of a group of objects.
const contarMallas = (raiz) => {
  let n = 0;
  raiz.traverse((o) => { if (o.isMesh) n++; });
  return n;
};

// Groups the children of a group by the geometry they use.
const gruposDe = (raiz) => {
  const salida = [];
  raiz.children.forEach((g) => {
    if (g.type !== "Group") return;
    const hijos = g.children.filter((c) => c.isMesh);
    if (!hijos.length) return;
    salida.push({
      hijos: hijos.map((c) => ({ geometria: c.geometry && c.geometry.type })),
    });
  });
  return salida;
};

// The city by day: a market with stalls, baskets, jars, benches,
// carpets, camels and vegetation.
const ciudad = construirEscena("ciudad1", {});
const mallasCiudad = contarMallas(ciudad.grupo);
comprobar(mallasCiudad > 700, "The city should have plenty of decoration, it has " + mallasCiudad);
const gruposCiudad = gruposDe(ciudad.grupo);
const conCilindros = gruposCiudad.filter((g) => g.hijos.filter((c) => c.geometria === "CylinderGeometry").length >= 3);
const conCajas = gruposCiudad.filter((g) => g.hijos.filter((c) => c.geometria === "BoxGeometry").length >= 3);
const conEsferas = gruposCiudad.filter((g) => g.hijos.filter((c) => c.geometria === "SphereGeometry").length >= 3);
comprobar(conCilindros.length >= 4, "The city should have the market stalls, there are " + conCilindros.length);
comprobar(conCajas.length >= 6, "The city should have benches and carpets, there are " + conCajas.length);
comprobar(conEsferas.length >= 4, "The city should have camels and jars, there are " + conEsferas.length);

// At night, the city is left without a market: in chapter 4 Nephi slips
// into Laban's house.
const ciudadNoche = construirEscena("ciudad4", { noche: true });
const mallasNoche = contarMallas(ciudadNoche.grupo);
comprobar(mallasNoche < mallasCiudad, "The city at night should have less decoration than by day");
comprobar(mallasNoche > 380, "The city at night should keep the lighting, it has " + mallasNoche);

// The four old scenarios receive props.
for (const clave of ["desierto", "valle", "liahona", "arbol"]) {
  const esc = construirEscena(clave, {});
  const m = contarMallas(esc.grupo);
  comprobar(m > 250, "The scenario " + clave + " should have decoration, it has " + m + " meshes");
}

// The three new worlds, denser.
for (const clave of ["campamento", "desiertoSur", "vision"]) {
  const esc = construirEscena(clave, {});
  const m = contarMallas(esc.grupo);
  comprobar(m > 380, "The scenario " + clave + " should have decoration, it has " + m + " meshes");
}

// Ishmael's house: wall, house, courtyard, well, props and camels.
const casaIsmael = construirEscena("casaIsmael", {});
const mallasCasaIsmael = contarMallas(casaIsmael.grupo);
comprobar(mallasCasaIsmael > 250, "casaIsmael should have decoration, it has " + mallasCasaIsmael + " meshes");

// The decoration must not invade the characters.
for (const [clave, datos] of Object.entries(ESCENAS)) {
  const esc = construirEscena(clave, {});
  for (const [id, p] of Object.entries(datos.npcs || {})) {
    for (const o of esc.obstaculos) {
      if (o.tipo !== "circulo") continue;
      if (Math.hypot(p.x - o.x, p.z - o.z) < o.r + 0.4) {
        comprobar(false, "In " + clave + ", " + id + " is inside an obstacle");
      }
    }
  }
}

seccion("9. The dialogue choices");

// With a choice on screen, the action key must choose an
// option: otherwise the dialogue seems frozen and the player stays
// pressing the key with nothing happening.

// The dialogue of chapter 4 where the Spirit asks Nephi to kill Laban.
const cap4Prueba = CAPITULOS.find((c) => c.id === 4);
comprobar(!!cap4Prueba, "Chapter 4 should exist");
const dialogoEspiritu = DIALOGOS["c4_espiritu"];
comprobar(!!dialogoEspiritu, "The Spirit's dialogue should exist");

if (dialogoEspiritu) {
  const lineaEleccion = dialogoEspiritu.lineas.find((l) => l.eleccion);
  comprobar(!!lineaEleccion, "The Spirit's dialogue should offer a choice");
  if (lineaEleccion) {
    comprobar(lineaEleccion.eleccion.length >= 2, "The choice should have at least two options");
    // Every option must say something and have its consequence.
    for (const op of lineaEleccion.eleccion) {
      comprobar(!!op.t, "Every option should have its text");
      comprobar(!!op.sigue, "Every option should continue the dialogue");
      const tieneAtributo = op.ef && (op.ef.fe || op.ef.obediencia || op.ef.amor);
      comprobar(!!tieneAtributo, "Every option should change some attribute");
    }
  }
}

// The fade: the line that turns it on must be followed by another that
// turns it off, otherwise the game stays in the dark.
for (const [id, dlg] of Object.entries(DIALOGOS)) {
  const lineas = dlg.lineas || [];
  for (let i = 0; i < lineas.length; i++) {
    if (!lineas[i].fundido) continue;
    comprobar(i < lineas.length - 1, "The dialogue " + id + " turns the screen off in its last line");
    if (i < lineas.length - 1) {
      comprobar(!lineas[i + 1].fundido, "The dialogue " + id + " has two fades in a row");
    }
  }
}

// The black screen must not cover the dialogue. When the script turns the
// screen off in the middle of a dialogue, the line that waits for the player must
// stay visible and be clickable: if the fade covers it, the player is left
// with a black screen and the clicks are lost in the fade.
import { readFileSync } from "node:fs";
const css = readFileSync(new URL("../styles.css", import.meta.url), "utf8");
const zIndiceDe = (selector) => {
  const bloque = css.match(new RegExp(selector + "\\s*\\{[^}]*\\}"));
  if (!bloque) return null;
  const m = bloque[0].match(/z-index:\s*(\d+)/);
  return m ? Number(m[1]) : null;
};
const zDialogo = zIndiceDe("#dialogo");
const zFundido = zIndiceDe("#fundido");
comprobar(zDialogo !== null, "The dialogue should declare its z-index in styles.css");
comprobar(zFundido !== null, "The fade should declare its z-index in styles.css");
comprobar(
  zDialogo !== null && zFundido !== null && zDialogo > zFundido,
  "The dialogue must stay above the fade (dialogue " + zDialogo + ", fade " + zFundido + ")"
);

// The final screen lights up with the fade in place: if the panel stays
// below, the player sees the screen in black and cannot click anything.
const zFinal = zIndiceDe("#final");
comprobar(zFinal !== null, "The final screen should declare its z-index in styles.css");
comprobar(
  zFinal !== null && zFundido !== null && zFinal > zFundido,
  "The final screen must stay above the fade (final " + zFinal + ", fade " + zFundido + ")"
);

// ---------- 10. The detail textures of the characters ----------
seccion("10. The detail textures of the characters");

const T = await import("../src/engine/texturas.js");

// In the tests there is no real canvas: the module must notice and
// leave the characters without texture, without breaking.
let texturasPrueba = "rompio";
try {
  texturasPrueba = T.obtenerTexturas();
} catch (e) {
  texturasPrueba = "rompio";
}
comprobar(texturasPrueba === null || typeof texturasPrueba === "object", "obtenerTexturas must not break without a canvas");

// The UV projection leaves one UV per vertex, with finite values.
const caja = new THREE.BoxGeometry(0.6, 1.2, 0.4);
comprobar(T.proyectarUV(caja, 0.3), "proyectarUV should work on a box");
comprobar(!!caja.attributes.uv, "The box should end up with UVs");
comprobar(caja.attributes.uv.count === caja.attributes.position.count, "The UVs go one per vertex");
let finitas = true;
for (let i = 0; i < caja.attributes.uv.count * 2; i++) {
  if (!Number.isFinite(caja.attributes.uv.array[i])) finitas = false;
}
comprobar(finitas, "The UVs should be finite");

// A full cylinder ring: the texture seam falls at the 180
// degrees. If it is not fixed, the UVs of the triangles that cross it jump from
// one end to the other and the texture is crushed in that strip.
const costura = new THREE.BufferGeometry();
const radio = 0.15;
const punto = (grados, y) => [Math.sin((grados * Math.PI) / 180) * radio, y, Math.cos((grados * Math.PI) / 180) * radio];
const columnas = [0, 45, 90, 135, 180, 225, 270, 315];
const posiciones = [];
for (const y of [0, 0.4]) for (const g of columnas) posiciones.push(...punto(g, y));
const indicesCostura = [];
for (let c = 0; c < columnas.length - 1; c++) {
  const a = c;
  const b = c + 1;
  const a2 = c + columnas.length;
  const b2 = b + columnas.length;
  indicesCostura.push(a, b, a2, b, b2, a2);
}
costura.setAttribute("position", new THREE.BufferAttribute(new Float32Array(posiciones), 3));
costura.setIndex(indicesCostura);
comprobar(T.proyectarUV(costura, 0.3), "proyectarUV should accept a custom geometry");
const uvCostura = costura.attributes.uv;
let saltoCostura = 0;
for (let t = 0; t + 2 < indicesCostura.length; t += 3) {
  const us = [0, 1, 2].map((k) => uvCostura.getX(costura.index.getX(t + k)));
  saltoCostura = Math.max(saltoCostura, Math.max(...us) - Math.min(...us));
}
comprobar(saltoCostura < 1, "No triangle should cross the texture seam (jump " + saltoCostura.toFixed(3) + ")");

// Every piece carries the texture that matches its name and its color.
const ctxTela = { piel: "b98260", tunica: "e8dcc0", manto: "2f5f8f", tipo: "humanoide" };
comprobar(T.rolDePieza("torso", "e8dcc0", ctxTela) === "tela", "The tunic should carry a cloth weave");
comprobar(T.rolDePieza("brazo_izq", "2f5f8f", ctxTela) === "tela", "The mantle should carry a cloth weave");
comprobar(T.rolDePieza("cabeza", "b98260", ctxTela) === "piel", "The face should carry skin");
comprobar(T.rolDePieza("pie_izq", "321104", ctxTela) === "cuero", "The sandals should carry leather");
comprobar(T.rolDePieza("cabeza", "060301", ctxTela) === "pelo", "The hair should carry its texture");
comprobar(T.rolDePieza("mano_der", "281105", ctxTela) === "madera", "The staff should carry wood grain");
comprobar(T.rolDePieza("torso", "061b57", ctxTela) === "tela", "The priest's bands should carry cloth");
comprobar(T.rolDePieza("cuerpo", "76370d", { tipo: "cuadrupedo" }) === "pelaje", "The dog should carry directionless fur");
comprobar(T.rolDePieza("cabeza", "76370d", { tipo: "cuadrupedo" }) === "pelaje", "The dog's head too");
comprobar(T.ESCALA.pelaje > 0, "The fur needs its own scale");
comprobar(!!T.ESCALA.tela && !!T.ESCALA.pelo && !!T.ESCALA.cuero && !!T.ESCALA.madera && !!T.ESCALA.neutro && !!T.ESCALA.piel, "All the roles have a scale");
comprobar(T.rolDePieza("mandibula", "ceb17a", { tipo: "cuadrupedo" }) === "neutro", "The dog's jaw without a weave");
comprobar(T.rolDePieza("ala_izq", "05060a", { tipo: "ave" }) === "pelo", "The raven's wings should carry feathers");
comprobar(T.rolDePieza("pata_izq", "060608", { tipo: "ave" }) === "neutro", "The raven's feet without a weave");

// The name of the piece: the loader leaves the pieces with several materials as
// a group with the node's name.
comprobar(T.nombrePieza({ name: "torso", parent: { name: "Nefi" } }) === "torso", "A loose mesh is named after its node");
comprobar(T.nombrePieza({ name: "malla_0", parent: { name: "cabeza" } }) === "cabeza", "A piece with several materials takes the name of the group");

// texturizarModelo returns the materials that are drawn grouped by color:
// from there come the tunic and the mantle that the engine repaints.
const raizPrueba = new THREE.Group();
const matTunicaPrueba = new THREE.MeshStandardMaterial({ color: 0xe8dcc0 });
const mallaPrueba = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.25, 1, 12), matTunicaPrueba);
mallaPrueba.name = "torso";
raizPrueba.add(mallaPrueba);
const porColorPrueba = T.texturizarModelo(raizPrueba, { tunica: "e8dcc0", manto: "2f5f8f", tipo: "humanoide" });
comprobar(!!porColorPrueba, "texturizarModelo should return the materials by color");
comprobar(!!porColorPrueba && porColorPrueba.get("e8dcc0").includes(matTunicaPrueba), "The tunic should be the material that is drawn");

// A material that does not accept relief (that of the shining figures, which is a
// MeshBasicMaterial) receives the color map but not the normal map: giving it one
// makes the drawing fail.
const texturasFalsas = { tela: { mapa: { id: "mapa" }, normal: { id: "normal" }, relieve: 0.6 } };
const matBasico = new THREE.MeshBasicMaterial({ color: 0xffffff });
comprobar(T.aplicarTextura(matBasico, "tela", texturasFalsas), "aplicarTextura should accept a basic material");
comprobar(matBasico.map === texturasFalsas.tela.mapa, "The basic material should receive the color map");
comprobar(!("normalMap" in matBasico), "The basic material should not have a normal map");
const matEstandar = new THREE.MeshStandardMaterial({ color: 0xffffff });
comprobar(T.aplicarTextura(matEstandar, "tela", texturasFalsas), "aplicarTextura should accept a standard material");
comprobar(matEstandar.map === texturasFalsas.tela.mapa, "The standard material should receive the color map");
comprobar(matEstandar.normalMap === texturasFalsas.tela.normal, "The standard material should receive the normal map");
comprobar(matEstandar.normalScale.x === 0.6, "The relief should be adjusted to that of the role");
comprobar(T.aplicarTextura(matBasico, "inventado", texturasFalsas) === false, "A role without a texture should not touch the material");

// The primitive figure of the angel can be textured without breaking: all its
// materials are basic.
let materialesBrillantes = 0;
let brillantesConRelieve = 0;
crearPersonaje("angel").traverse((o) => {
  if (!o.isMesh || !o.material || !o.material.isMeshBasicMaterial) return;
  materialesBrillantes++;
  T.aplicarTextura(o.material, "pelo", texturasFalsas);
  if ("normalMap" in o.material) brillantesConRelieve++;
});
comprobar(materialesBrillantes > 0, "The angel's figure should use basic materials");
comprobar(brillantesConRelieve === 0, "No shining material of the angel should end up with a normal map");

// ---------- 11. The chapters 9 to 18 ----------
seccion("11. The chapters 9 to 22: scenes, verses and Zoram");

// Every new chapter exists, with its quote, its introduction and at least five steps.
const escenasDeCapitulo = {
  9: "campamento",
  10: "campamento",
  11: "visionNefi",
  12: "visionNefi",
  13: "visionNefi",
  14: "visionNefi",
  15: "campamento",
  16: "campamento",
  17: "costa",
  18: "costa",
  19: "santuario",
  20: "vina",
  21: "islas",
  22: "juicio"
};
for (const [id, escena] of Object.entries(escenasDeCapitulo)) {
  const cap = CAPITULOS.find((c) => c.id === Number(id));
  comprobar(!!cap, "Missing chapter " + id);
  if (!cap) continue;
  comprobar(cap.escena === escena, "Chapter " + id + " must take place in " + escena + ", not in " + cap.escena);
  comprobar(cap.pasos.length >= 5, "Chapter " + id + " needs at least five steps");
  comprobar(!!cap.intro && cap.intro.length > 60, "Chapter " + id + " needs an introduction");
  comprobar(cap.cita === "1 Nephi " + id, "Chapter " + id + " must cite 1 Nephi " + id);
}
comprobar(CAPITULOS.length === 22, "The game must have the 22 chapters of 1 Nephi, there are " + CAPITULOS.length);

// No chapter may start inside the zone of its first event: otherwise,
// the dialogue fires before the player has seen the scene.
for (const cap of CAPITULOS) {
  const datos = ESCENAS[cap.escena];
  const ini = (datos && datos.inicio) || cap.inicio;
  for (const ev of cap.pasos[0].eventos || []) {
    if (ev.tipo !== "zona") continue;
    const z = (datos.zonas || {})[ev.id];
    if (!z) continue;
    const d = Math.hypot(ini.x - z.x, ini.z - z.z);
    comprobar(d > z.r + 0.4, "Chapter " + cap.id + " starts inside the zone " + ev.id + " of its first step");
  }
}
comprobar(TEXTO_FINAL.join(" ").includes("chapters 1 to 22"), "The final text must talk about chapters 1 to 22");
comprobar(!TEXTO_FINAL.join(" ").includes("chapters 1 to 8"), "The final text cannot stay at chapters 1 to 8");

// The environments of each step must exist.
const { AMBIENTES } = await import("../src/engine/mundo.js");
for (const cap of CAPITULOS) {
  for (const paso of cap.pasos) {
    const nombre = paso.ambiente || cap.ambiente;
    comprobar(!!AMBIENTES[nombre], "Chapter " + cap.id + ", step " + paso.id + ", uses a nonexistent environment: " + nombre);
  }
}

// The scene changes halfway through the chapter: chapter 16 leaves the valley toward the
// desert of the Liahona, and the route of the sphere must be followable.
const cap16 = CAPITULOS.find((c) => c.id === 16);
const pasoPartida = cap16 && cap16.pasos.find((p) => p.escena === "desiertoLiahona");
comprobar(!!pasoPartida, "Chapter 16 must move to the desert of the Liahona");
if (pasoPartida) {
  const mundoDesiertoLiahona = construirEscena("desiertoLiahona", {});
  const mapaDesiertoLiahona = alcanzables(mundoDesiertoLiahona, ESCENAS.desiertoLiahona.inicio);
  comprobar(!mapaDesiertoLiahona.error, "desiertoLiahona: " + mapaDesiertoLiahona.error);
  if (!mapaDesiertoLiahona.error) {
    for (const [x, z] of pasoPartida.liahona || []) {
      comprobar(mapaDesiertoLiahona.cerca(x, z, 2), "desiertoLiahona: the Liahona route goes through an unreachable point");
    }
  }
}

// The verses of 1 Nephi 9 to 18: all of them, not one less.
const versiculosPorCapitulo = { 9: 6, 10: 22, 11: 36, 12: 23, 13: 42, 14: 30, 15: 36, 16: 39, 17: 55, 18: 25, 19: 24, 20: 22, 21: 26, 22: 31 };
for (const [cap, cuantos] of Object.entries(versiculosPorCapitulo)) {
  const hay = Object.keys(VERSICULOS[cap] || {}).length;
  comprobar(hay === cuantos, "1 Nephi " + cap + " should have " + cuantos + " verses, there are " + hay);
}

// Zoram cannot appear before he is introduced alongside Laban (chapter 4).
// In Lehi's tent he is there from chapter 5, but in the scenes of the
// earlier chapters he must start hidden and no step may show him.
for (const cap of CAPITULOS.filter((c) => c.id < 4)) {
  for (let i = 0; i < cap.pasos.length; i++) {
    const clave = J.escenaDePaso(cap, i);
    const zoram = (ESCENAS[clave].npcs || {}).zoram;
    const paso = cap.pasos[i];
    comprobar(!zoram || zoram.oculto === true, "Zoram must not be seen in " + clave + " (chapter " + cap.id + ")");
    comprobar(!(paso.mostrar || []).includes("zoram"), "The step " + paso.id + " of chapter " + cap.id + " must not show Zoram");
  }
}
// And from chapter 5, in the tent he is seen with the family.
for (const cap of CAPITULOS.filter((c) => c.id >= 5)) {
  cap.pasos.forEach((paso, i) => {
    if (J.escenaDePaso(cap, i) !== "tienda") return;
    comprobar((paso.mostrar || []).includes("zoram"), "In the tent of chapter " + cap.id + ", step " + paso.id + ", Zoram must be with the family");
  });
}
comprobar(!!ESCENAS.ciudad4.npcs.zoram, "Zoram must be introduced in Laban's house (chapter 4)");
for (const clave of ["campamento", "vision", "desiertoLiahona", "costa", "travesia"]) {
  comprobar(!!ESCENAS[clave].npcs.zoram, "Zoram must accompany the family in " + clave);
}

// The new scenes bring what the script asks of them.
const mundoVisionNefi = construirEscena("visionNefi", {});
for (const esp of ["arbol", "cielos", "edificio", "cruz"]) {
  comprobar(!!mundoVisionNefi.especiales[esp], "visionNefi: missing the special " + esp);
}
for (const id of ["maria", "cordero", "juan"]) {
  comprobar(!!ESCENAS.visionNefi.npcs[id].oculto, "visionNefi: " + id + " must start hidden");
}
const mundoCosta = construirEscena("costa", {});
const cascoCosta = mundoCosta.obstaculos.find((o) => o.minX !== undefined && o.maxZ - o.minZ > 20);
comprobar(!!cascoCosta, "costa: the boat under construction must take up space on the beach");
// The boat is not seen at the start of chapter 17: it appears when the Lord
// commands it to be built, first under construction, and it is replaced by the
// finished one when the work is done.
comprobar(!!mundoCosta.especiales.barco && mundoCosta.especiales.barco.visible === false,
  "costa: the boat under construction must start hidden");
comprobar(!!mundoCosta.especiales.barcoTerminado && mundoCosta.especiales.barcoTerminado.visible === false,
  "costa: the finished boat must start hidden");
comprobar(mundoCosta.obstaculos.some((o) => o.especial === "barco"), "costa: missing the obstacle of the boat under construction");
comprobar(mundoCosta.obstaculos.some((o) => o.especial === "barcoTerminado"), "costa: missing the obstacle of the finished boat");
const cap17 = CAPITULOS.find((c) => c.id === 17);
if (cap17) {
  const pasos17 = cap17.pasos;
  const iMandato = pasos17.findIndex((p) => p.id === "mandato");
  comprobar(iMandato > 0, "Chapter 17 must have the step of the command");
  for (let i = 0; i <= iMandato; i++) {
    comprobar(!(pasos17[i].mostrar || []).includes("barco"), "The boat cannot be shown before the command (step " + pasos17[i].id + ")");
  }
  for (let i = iMandato + 1; i < pasos17.length; i++) {
    comprobar((pasos17[i].mostrar || []).includes("barco"), "The boat must be seen during the construction (step " + pasos17[i].id + ")");
  }
}
const lineasMandato = DIALOGOS.c17_mandato.lineas;
comprobar(lineasMandato.some((l) => (l.mostrar || []).includes("barco")), "The command of the Lord must show the boat under construction");
const lineasMano = DIALOGOS.c17_mano.lineas;
comprobar(lineasMano.some((l) => (l.mostrar || []).includes("barcoTerminado") && (l.ocultar || []).includes("barco")),
  "When the work is finished the finished boat must be shown instead of the boat under construction");
const mundoMar = construirEscena("travesia", {});
comprobar(!!mundoMar.especiales.tormenta, "travesia: missing the storm");
comprobar(!!mundoMar.especiales.tormenta && mundoMar.especiales.tormenta.visible === false, "travesia: the storm must start hidden");

// Nobody boards the boat until the Lord commands it (1 Nephi 18:5-6):
// at the start of the chapter, the deck is empty.
const cap18 = CAPITULOS.find((c) => c.id === 18);
const pasoConstruccion = cap18.pasos.find((p) => p.id === "construccion");
const pasoEmbarque = cap18.pasos.find((p) => p.id === "embarque");
// The chapter starts on the coast, with the finished boat on the shore, and
// the boarding is the step that moves to the boat at sea.
comprobar(cap18.escena === "costa", "Chapter 18 must start on the coast");
// The chapter starts on the shore, with the finished boat in front: from the
// first moment the boat that the introduction says everyone will take is seen.
// That is why the chapter has its own entry point in the scene.
comprobar(!!cap18.inicioEscena, "Chapter 18 must have its own entry point on the coast");
const inicio18 = cap18.inicioEscena;
const astillero18 = ESCENAS.costa.zonas.astillero;
comprobar(
  Math.hypot(inicio18.x - astillero18.x, inicio18.z - astillero18.z) < 25,
  "Chapter 18 must start on the shore, near the boat, not in the camp"
);
comprobar(
  Math.hypot(inicio18.x - ESCENAS.costa.inicio.x, inicio18.z - ESCENAS.costa.inicio.z) > 5,
  "The entry point of chapter 18 must be different from that of the scene"
);
// When the boat sets sail the scene changes: the chapter's own entry point is only
// valid for its scene. In the crossing the player must appear on the
// deck, not in the water (and everyone on board).
comprobar(
  alturaMar(ESCENAS.travesia.inicio.x, ESCENAS.travesia.inicio.z) > 0,
  "The start of the crossing must be on the deck of the boat"
);
comprobar(
  alturaMar(inicio18.x, inicio18.z) < 0,
  "The entry point of chapter 18 belongs to the coast, not to the crossing"
);
comprobar(J.escenaDePaso(cap18, 0) === "costa", "The first step of chapter 18 must be on the coast");
comprobar(J.escenaDePaso(cap18, 1) === "costa", "The boarding is done on the coast, with the boat on the shore");
comprobar(J.escenaDePaso(cap18, 2) === "travesia", "The departure is already on the boat, at sea");
comprobar(J.escenaDePaso(cap18, cap18.pasos.length - 1) === "travesia", "Chapter 18 must end on the boat");
// The departure is the cut: when the boat sets sail, the whole family goes on board.
const pasoZarpa = cap18.pasos.find((p) => p.id === "zarpa");
comprobar(!!pasoZarpa, "Chapter 18 must have the departure step");
comprobar(
  !!pasoZarpa && ABARCAN.every((id) => (pasoZarpa.mostrar || []).includes(id)),
  "When the boat sets sail, the family goes on board"
);
comprobar(
  !!pasoZarpa && ABARCAN.every((id) => ESCENAS.travesia.npcs[id]),
  "Those who go on board must be in the boat scene"
);
comprobar(
  (pasoConstruccion.mostrar || []).includes("barcoTerminado"),
  "On the coast the finished boat must be seen"
);
comprobar(
  (pasoConstruccion.ocultar || []).includes("barco"),
  "On the coast the half-built hull must not be seen"
);
for (const [id, p] of Object.entries(ESCENAS.travesia.npcs)) {
  comprobar(!!p.oculto, "travesia: " + id + " must start hidden: nobody boards too early");
}
comprobar(
  !ABARCAN.some((id) => (pasoConstruccion.mostrar || []).includes(id)),
  "The construction step must not show the family: nobody has boarded yet"
);
// The boarding is told in the dialogue: the voice of the Lord and the climb aboard.
const lineasEmbarque = DIALOGOS.c18_embarque.lineas;
comprobar(!!DIALOGOS.c18_embarque, "Chapter 18 needs the boarding dialogue");
comprobar(
  lineasEmbarque.some((l) => l.v && l.v[0] === 18 && l.v[1] === 5),
  "The boarding must cite 1 Nephi 18:5, the voice of the Lord"
);
comprobar(
  lineasEmbarque.some((l) => l.t && l.t.indexOf("they all go up") >= 0),
  "The boarding must tell that everyone boards the boat"
);
comprobar(!!DIALOGOS.c18_zarpa, "Chapter 18 needs the departure dialogue");
comprobar(
  DIALOGOS.c18_zarpa.lineas.some((l) => l.v && l.v[0] === 18 && l.v[1] === 8),
  "The departure must cite 1 Nephi 18:8, the departure to the sea"
);
comprobar(
  ABARCAN.every((id) => ESCENAS.travesia.npcs[id]),
  "Those who board must be in the boat scene"
);
// If the game is resumed later on, the family stays on board.
for (const id of ["rebelion", "tempestad", "oracion", "liberacion", "llegada"]) {
  const paso = cap18.pasos.find((p) => p.id === id);
  comprobar(
    !!paso && (paso.mostrar || []).includes("lehi"),
    "The step " + id + " must show the family, who already rides on the boat"
  );
}
comprobar(alturaMar(0, 0) === 1.3, "On the boat one walks on the deck");
comprobar(alturaMar(30, 0) < 0, "Outside the boat is the sea");

// Everything the script shows must be shown and hidden again.
const mostrados = new Set();
const ocultados = new Set();
for (const cap of CAPITULOS) {
  for (const paso of cap.pasos) {
    for (const id of paso.mostrar || []) mostrados.add(id);
    for (const id of paso.ocultar || []) ocultados.add(id);
  }
}
for (const d of Object.values(DIALOGOS)) {
  const visitar = (lista) => {
    for (const l of lista) {
      for (const id of l.mostrar || []) mostrados.add(id);
      for (const id of l.ocultar || []) ocultados.add(id);
      if (l.eleccion) for (const op of l.eleccion) visitar(op.sigue || []);
    }
  };
  visitar(d.lineas);
}
for (const id of ["maria", "cordero", "juan", "cielos", "edificio", "cruz", "tormenta"]) {
  comprobar(mostrados.has(id), "No step nor dialogue shows " + id);
  comprobar(ocultados.has(id), "No step nor dialogue hides " + id);
}

// The objects that are earned in this part of the story.
for (const objeto of ["liahona", "arco", "barco"]) {
  comprobar(!!OBJETOS[objeto], "Missing the object " + objeto + " in the inventory");
}

// The text of the script cannot have stuck-together words nor letters of another alphabet.
const textoProhibido = /[\u0400-\u04ff\u0370-\u03ff\u4e00-\u9fff\u3040-\u30ff]/;
const palabraPegada = /[a-záéíóúüñ][A-ZÁÉÍÓÚÜÑ]/;
let textosVistos = 0;
for (const [id, d] of Object.entries(DIALOGOS)) {
  const visitar = (lista) => {
    for (const l of lista) {
      if (l.eleccion) {
        for (const op of l.eleccion) {
          if (op.t) revisarTexto(op.t, id);
          visitar(op.sigue || []);
        }
        continue;
      }
      if (l.t) revisarTexto(l.t, id);
      if (l.ef && l.ef.diario && l.ef.diario.texto) revisarTexto(l.ef.diario.texto, id);
    }
  };
  visitar(d.lineas);
}
function revisarTexto(texto, id) {
  textosVistos++;
  comprobar(!textoProhibido.test(texto), "The dialogue " + id + " has letters of another alphabet: " + texto.slice(0, 60));
  comprobar(!palabraPegada.test(texto), "The dialogue " + id + " has a stuck-together word: " + texto.slice(0, 60));
}
console.log("   texts reviewed: " + textosVistos);

// ---------- 12. Ishmael and his house ----------
seccion("12. Ishmael: an older man, and his house on the outskirts of Jerusalem");

// Ishmael cannot be a boy: he has his own model of an older man.
comprobar(FICHAS_PERSONAJE.ismael.modelo === "ismael", "Ishmael must use his own model, not that of a boy");
comprobar(archivoDe("ismael") === "ismael.glb", "Ishmael must load models/ismael.glb");
comprobar(!!FICHAS_PERSONAJE.ismael.barba, "Ishmael must have a beard");

const leerGlb = (nombre) => {
  const buf = fs.readFileSync(path.join(carpetaModelos, nombre));
  return JSON.parse(buf.toString("utf8", 20, 20 + buf.readUInt32LE(12)));
};
// The lowest point of the hair piece on the head: if it goes below the chin,
// the model has a beard.
const minYPelo = (gl, material) => {
  const nodo = gl.nodes.find((n) => n.name === "cabeza");
  const prim = gl.meshes[nodo.mesh].primitives.find((pr) => gl.materials[pr.material].name === material);
  return prim ? gl.accessors[prim.attributes.POSITION].min[1] : null;
};

const glIsmael = leerGlb("ismael.glb");
comprobar(glIsmael.nodes[0].name === "Ismael", "The root node of ismael.glb should be called Ismael");
for (const a of ["idle", "caminar", "correr", "saltar", "saludar"]) {
  comprobar(glIsmael.animations.some((x) => x.name === a), "ismael.glb should have the animation '" + a + "'");
}
const coloresIsmael = glIsmael.materials.map((m) => m.name.replace("c_", ""));
comprobar(coloresIsmael.includes("dcd0b4"), "ismael.glb should carry Ishmael's tunic color");
comprobar(coloresIsmael.includes("7a5230"), "ismael.glb should carry Ishmael's mantle color");
const barbaIsmael = minYPelo(glIsmael, "c_ece8e0");
comprobar(barbaIsmael !== null && barbaIsmael < -0.1, "Ishmael's model should have a long beard (minY " + barbaIsmael + ")");
const peloNino = minYPelo(leerGlb("nino.glb"), "c_2e1c10");
comprobar(peloNino !== null && peloNino > 0, "The boy model should not have a beard (minY " + peloNino + ")");
// Ishmael does not carry Lehi's staff.
const manoIsmael = glIsmael.nodes.find((n) => n.name === "mano_der");
comprobar(glIsmael.meshes[manoIsmael.mesh].primitives.length === 1, "ismael.glb should not carry Lehi's staff in the hand");

// Chapter 7 passes through Ishmael's house before returning to the desert.
const cap7Ismael = CAPITULOS.find((c) => c.id === 7);
const escenasCap7 = cap7Ismael.pasos.map((p, i) => J.escenaDePaso(cap7Ismael, i));
comprobar(escenasCap7[0] === "campamento", "Chapter 7 must start in the valley, with Lehi");
comprobar(escenasCap7.includes("casaIsmael"), "Chapter 7 must pass through Ishmael's house");
comprobar(escenasCap7[escenasCap7.length - 1] === "campamento", "Chapter 7 must end in Lehi's tent");
const primeraCasa = escenasCap7.indexOf("casaIsmael");
const primerDesierto = escenasCap7.indexOf("desiertoSur");
comprobar(primeraCasa >= 0 && primerDesierto > primeraCasa, "Nephi cannot see Ishmael in the desert before going to his house");

// The scene of the house exists and has what the script asks of it.
const datosCasa = ESCENAS.casaIsmael;
comprobar(!!datosCasa, "The casaIsmael scene must exist");
for (const id of ["ismael", "ismaelEsposa", "ismaelHijo", "ismaelHija1", "ismaelHija2"]) {
  comprobar(!!(datosCasa.npcs || {})[id], "casaIsmael: missing " + id);
}
comprobar(!!(datosCasa.zonas || {}).patio, "casaIsmael: missing the courtyard zone");
const mundoCasa = construirEscena("casaIsmael", {});
comprobar(mundoCasa.obstaculos.length > 20, "casaIsmael: the scene has too few obstacles");
const mapaCasa = alcanzables(mundoCasa, datosCasa.inicio);
comprobar(!mapaCasa.error, "casaIsmael: " + mapaCasa.error);
if (!mapaCasa.error) {
  for (const [id, z] of Object.entries(datosCasa.zonas)) {
    comprobar(mapaCasa.cerca(z.x, z.z, z.r), "casaIsmael: the zone " + id + " is not reachable");
  }
}

// In the southern desert neither Lehi nor Sariah are: they stay in the valley.
comprobar(!ESCENAS.desiertoSur.npcs.lehi, "desiertoSur: Lehi must not be in the southern desert");
comprobar(!ESCENAS.desiertoSur.npcs.saria, "desiertoSur: Sariah must not be in the southern desert");

// Ishmael's family cannot be seen in the valley before Nephi brings them.
const familiaIsmael = ["ismael", "ismaelEsposa", "ismaelHijo", "ismaelHija1", "ismaelHija2"];
for (const cap of CAPITULOS.filter((c) => c.id < 7)) {
  for (let i = 0; i < cap.pasos.length; i++) {
    const clave = J.escenaDePaso(cap, i);
    const p = (ESCENAS[clave].npcs || {}).ismael;
    comprobar(!p || p.oculto, "Ishmael must not be seen in " + clave + " (chapter " + cap.id + ")");
  }
}
const ultimoPaso7 = cap7Ismael.pasos[cap7Ismael.pasos.length - 1];
for (const id of familiaIsmael) {
  comprobar(!!ESCENAS.campamento.npcs[id] && !!ESCENAS.campamento.npcs[id].oculto, "campamento: " + id + " must start hidden");
  comprobar((ultimoPaso7.mostrar || []).includes(id), "The last step of chapter 7 must show " + id);
  for (const idCap of [9, 10, 15, 16]) {
    const cap = CAPITULOS.find((c) => c.id === idCap);
    comprobar((cap.pasos[0].mostrar || []).includes(id), "Chapter " + idCap + " must show " + id + " in its first step");
  }
}

// ---------- 13. Nephi's bonds (1 Nephi 7:16-18) ----------
seccion("13. Nephi's bonds: they bind him, he prays and is set free");
const { POSTURAS, buscarNodo, crearPostura } = await import("../src/engine/posturas.js");
const { crearCuerdas } = await import("../src/engine/atado.js");

// The bound posture takes the hands behind the back, the feet together and the head down.
for (const nombre of ["brazo_izq", "brazo_der", "muslo_izq", "muslo_der", "torso", "cabeza"]) {
  comprobar(!!POSTURAS.atado[nombre], "POSTURAS.atado: missing " + nombre);
}
comprobar(POSTURAS.atado.gesto === "atado", "The bound posture must mark the 'atado' gesture");
const abajo = new THREE.Vector3(0, -1, 0);
const dirBrazo = abajo.clone().applyQuaternion(POSTURAS.atado.brazo_izq);
comprobar(dirBrazo.z < -0.2 && dirBrazo.y < -0.5, "The bound arms must stay behind the back and downward (z " + dirBrazo.z.toFixed(2) + ", y " + dirBrazo.y.toFixed(2) + ")");
const dirMuslo = abajo.clone().applyQuaternion(POSTURAS.atado.muslo_izq);
comprobar(Math.abs(dirMuslo.x) < 0.1 && dirMuslo.y < -0.95, "The bound feet must stay together");
const dirAgarre = abajo.clone().applyQuaternion(POSTURAS.atar.brazo_izq);
comprobar(dirAgarre.z > 0.5, "The brothers must reach their arms towards Nephi (z " + dirAgarre.z.toFixed(2) + ")");

// buscarNodo finds the skeleton nodes by their name.
const raizFalsa = new THREE.Group();
for (const nombre of Object.keys(POSTURAS.atado)) {
  if (nombre === "gesto") continue;
  const n = new THREE.Group();
  n.name = nombre;
  raizFalsa.add(n);
}
const nodoBrazo = buscarNodo(raizFalsa, "brazo_izq");
comprobar(nodoBrazo === raizFalsa.children[0], "buscarNodo should find the left arm");
comprobar(buscarNodo(raizFalsa, "mano_der") === null, "buscarNodo must not invent nodes");

// crearPostura takes the nodes to the posture and, on release, returns them.
const personajeFalso = { userData: { modelo3d: true, raiz: raizFalsa, postura: null } };
const control = crearPostura(personajeFalso, POSTURAS.atado, { duracion: 0.5 });
comprobar(typeof personajeFalso.userData.postura === "function", "crearPostura must install the posture in the character");
const poseInicial = nodoBrazo.quaternion.clone();
for (let i = 0; i < 40 && personajeFalso.userData.postura; i++) personajeFalso.userData.postura(0.05, i * 0.05);
comprobar(nodoBrazo.quaternion.angleTo(poseInicial) > 0.3, "The posture must take the arm to its place");
control.soltar();
for (let i = 0; i < 80 && personajeFalso.userData.postura; i++) personajeFalso.userData.postura(0.05, i * 0.05);
comprobar(personajeFalso.userData.postura === null, "On release, the posture must disappear");
comprobar(nodoBrazo.quaternion.angleTo(poseInicial) < 0.01, "On release, the arm returns to its initial pose");

// Without a 3D model, the primitive figure changes gesture.
const figuraFalsa = { userData: { modelo3d: false, gesto: "quieto" } };
const controlFigura = crearPostura(figuraFalsa, POSTURAS.atado);
comprobar(figuraFalsa.userData.gesto === "atado", "The primitive figure must adopt the bound gesture");
controlFigura.soltar();
comprobar(figuraFalsa.userData.gesto === "quieto", "On release, the figure returns to the still gesture");

// The ropes: six pieces that follow the wrists and the ankles and fall when released.
const cuerdas = crearCuerdas();
comprobar(cuerdas.grupo.children.length === 6, "The ropes must have six pieces");
comprobar(cuerdas.estado.modo === "oculto" && !cuerdas.grupo.visible, "The ropes start hidden");
cuerdas.mostrar(true);
const origen = new THREE.Vector3(3, 0.4, -5);
const eje = new THREE.Vector3(0, 1, 0);
const puntos = {
  munecaIzq: { p: new THREE.Vector3(3.06, 1.3, -5.2), e: eje },
  munecaDer: { p: new THREE.Vector3(2.94, 1.3, -5.2), e: eje },
  tobilloIzq: { p: new THREE.Vector3(3.05, 0.45, -5), e: eje },
  tobilloDer: { p: new THREE.Vector3(2.95, 0.45, -5), e: eje }
};
cuerdas.actualizar(0.016, { origen, puntos });
comprobar(cuerdas.grupo.children.every((c) => c.visible), "Bound, all the pieces of the ropes are seen");
comprobar(cuerdas.grupo.position.equals(origen), "The ropes follow the player");
cuerdas.soltar();
comprobar(cuerdas.estado.modo === "cayendo", "On release, the ropes fall");
let minimo = Infinity;
let pasosCaida = 0;
while (cuerdas.estado.modo === "cayendo" && pasosCaida < 400) {
  cuerdas.actualizar(0.02, { origen, puntos });
  for (const pieza of cuerdas.grupo.children) minimo = Math.min(minimo, pieza.position.y);
  pasosCaida++;
}
comprobar(cuerdas.estado.modo === "suelo", "The ropes must end up on the ground");
comprobar(minimo >= 0.02, "No piece of the ropes must sink below the ground (minimum " + minimo.toFixed(3) + ")");
comprobar(cuerdas.grupo.visible, "The ropes stay visible on the ground");
for (let i = 0; i < 400 && cuerdas.estado.modo !== "oculto"; i++) cuerdas.actualizar(0.02, { origen, puntos });
comprobar(cuerdas.estado.modo === "oculto" && !cuerdas.grupo.visible, "The ropes end up disappearing");
cuerdas.mostrar(true);
cuerdas.actualizar(0.016, { origen, puntos });
comprobar(cuerdas.grupo.children.every((c) => c.visible), "The ropes must be able to show again");
cuerdas.ocultar();

// The script of chapter 7: they bind him, he cannot walk, he prays and is set free.
const cap7Atado = CAPITULOS.find((c) => c.id === 7);
const pasoAtado = cap7Atado.pasos.find((p) => p.id === "atado");
comprobar(!!pasoAtado, "Chapter 7 must have the 'atado' step");
comprobar(pasoAtado.atado === true, "The 'atado' step must start with Nephi bound");
comprobar(!pasoAtado.guia, "Bound, Nephi cannot walk: the step must not have a guide");
comprobar((pasoAtado.eventos || []).some((e) => e.tipo === "clamar" && e.dialogo === "c7_atado"), "Bound, the only event must be praying to the Lord");
comprobar(!!ESCENAS.desiertoSur.npcs.laman && !!ESCENAS.desiertoSur.npcs.lemuel, "Laman and Lemuel must be in the southern desert");

const recorrer = (lineas, fn) => {
  for (const l of lineas || []) {
    fn(l);
    if (l.eleccion) for (const op of l.eleccion) recorrer(op.sigue, fn);
    recorrer(l.sigue, fn);
  }
};
const lineasDe = (clave) => {
  const vistas = [];
  recorrer(DIALOGOS[clave].lineas, (l) => vistas.push(l));
  return vistas;
};
const atan = lineasDe("c7_rebelion").filter((l) => l.atado === true);
comprobar(atan.length === 1, "c7_rebelion must have a line that binds Nephi");
comprobar((atan[0].por || ["laman", "lemuel"]).every((id) => !!ESCENAS.desiertoSur.npcs[id]), "Those who bind Nephi must exist in the scene");
// The bonds do not fall when he prays, but when the challenge that comes next is overcome.
comprobar(!lineasDe("c7_atado").some((l) => l.atado === false), "c7_atado must not release the bonds before the challenge");
comprobar(!lineasDe("c7_atado").some((l) => l.atado === true), "c7_atado must not bind Nephi again");
const sueltan = lineasDe("c7_atado_exito").filter((l) => l.atado === false);
comprobar(sueltan.length === 1, "c7_atado_exito must release the bonds when the challenge is overcome");
comprobar(sueltan.every((l) => l.sonido === "desatado"), "The bonds must sound when they fall");
comprobar(!!pasoAtado.reto && pasoAtado.reto.tipo === "liberarse", "The 'atado' step must have the challenge of freeing oneself");
const acercan = [];
for (const clave of Object.keys(DIALOGOS).filter((c) => c.startsWith("c7_"))) {
  recorrer(DIALOGOS[clave].lineas, (l) => {
    if (l.acercar) acercan.push([clave, l.acercar]);
  });
}
comprobar(acercan.length >= 2, "Chapter 7 must have approaches (those who throw themselves at Nephi)");
for (const [clave, ids] of acercan) {
  // The dialogue can be an event of the step or one of the challenge's.
  const usa = (p) => (p.eventos || []).some((e) => e.dialogo === clave) ||
    (!!p.reto && [p.reto.intro, p.reto.exito, p.reto.fallo].includes(clave));
  const indice = cap7Atado.pasos.findIndex(usa);
  const escena = indice >= 0 ? J.escenaDePaso(cap7Atado, indice) : null;
  for (const id of ids) {
    comprobar(!!(escena && (ESCENAS[escena].npcs || {})[id]), clave + ": " + id + " is not in " + escena);
  }
}

// The engine connects the bonds: it blocks movement and makes those who throw themselves run.
const mainJs = fs.readFileSync(path.resolve("src/main.js"), "utf8");
comprobar(mainJs.includes("engine/atado.js"), "main.js must import the bonds module");
comprobar(mainJs.includes("!G.atado"), "main.js must block movement while Nephi is bound");
comprobar(mainJs.includes("e.tipo === \"clamar\""), "main.js must offer praying to the Lord while Nephi is bound");
comprobar(mainJs.includes("velocidadRuta"), "main.js must make those who throw themselves at Nephi run");
const personajesJs = fs.readFileSync(path.resolve("src/engine/personajes.js"), "utf8");
comprobar(personajesJs.includes("postura: null"), "personajes.js must start without a manual posture");
comprobar(personajesJs.includes("if (u.postura)"), "personajes.js must let the manual posture take command");

// ---------- 14. The challenges ----------
seccion("14. The challenges: no level is passed without overcoming them");
const { crearBatalla, TIPOS_RETO } = await import("../src/engine/reto.js");

const cap1Reto = CAPITULOS.find((c) => c.id === 1);
const pasoReto = cap1Reto.pasos.find((p) => p.reto);
comprobar(!!pasoReto, "Chapter 1 must have a step with a challenge");
comprobar(!!pasoReto && TIPOS_RETO.includes(pasoReto.reto.tipo), "The challenge of chapter 1 must be of a known type");

// The step with a challenge is not completed until it is overcome.
const estadoReto = J.crearEstado(1);
estadoReto.paso = cap1Reto.pasos.indexOf(pasoReto);
estadoReto.progreso = pasoReto.requeridos || 1;
comprobar(J.eventosCompletos(estadoReto), "With the events done, the step must have its events complete");
comprobar(!J.pasoCompletado(estadoReto), "The step with a challenge must not be completed without overcoming it");
J.superarReto(estadoReto);
comprobar(J.pasoCompletado(estadoReto), "After overcoming the challenge, the step must be completed");

// A seeded random: the tests must come out the same on every run.
function azarFijo(semilla) {
  let s = semilla >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

// A player who does not move loses; one who goes toward the nearest stone wins.
function botEscudo(b) {
  let mejor = null;
  let mejorDistancia = Infinity;
  for (const p of b.piedras) {
    const d = Math.hypot(p.x - b.objetivo.x, p.y - b.objetivo.y);
    if (d < mejorDistancia) {
      mejorDistancia = d;
      mejor = p;
    }
  }
  if (!mejor) return [0, 0];
  const dx = mejor.x - b.objetivo.x;
  const dy = mejor.y - b.objetivo.y;
  const d = Math.hypot(dx, dy) || 1;
  const mx = b.objetivo.x + (dx / d) * 48 - b.jugador.x;
  const my = b.objetivo.y + (dy / d) * 48 - b.jugador.y;
  const largo = Math.hypot(mx, my);
  return largo < 2 ? [0, 0] : [mx / largo, my / largo];
}

function jugarReto(datos, semilla, bot) {
  const b = crearBatalla(datos, azarFijo(semilla));
  // The timed challenges end at their duration; the one of the bonds, when they all break.
  const tope = b.duracion ? b.duracion + 2 : 120;
  let t = 0;
  while (b.estado === "jugando" && t < tope) {
    const [mx, my] = bot ? bot(b) : [0, 0];
    b.actualizar(1 / 60, mx, my);
    t += 1 / 60;
  }
  return b;
}

for (const semilla of [1, 2, 3, 4, 5, 6, 7, 8]) {
  const quieto = jugarReto(pasoReto.reto, semilla, null);
  comprobar(quieto.estado === "perdido", "Seed " + semilla + ": a player who does not move must lose");
  const bot = jugarReto(pasoReto.reto, semilla, botEscudo);
  comprobar(bot.estado === "ganado", "Seed " + semilla + ": the bot should win, it ended at " + bot.estado + " with life " + bot.objetivo.vida);
}

// The heart cannot cover Lehi by standing on top of him.
const bTope = crearBatalla(pasoReto.reto, azarFijo(9));
for (let i = 0; i < 180; i++) bTope.actualizar(1 / 60, 1, 0);
const separacion = Math.hypot(bTope.jugador.x - bTope.objetivo.x, bTope.jugador.y - bTope.objetivo.y);
comprobar(separacion >= bTope.objetivo.r + bTope.jugador.r, "The heart must not be able to end up on top of Lehi");

// ---------- The dodging challenges: the escape and the storm ----------
const pasoHuirReto = CAPITULOS.find((c) => c.id === 3).pasos.find((p) => p.id === "huir");
const pasoTempestad = CAPITULOS.find((c) => c.id === 18).pasos.find((p) => p.id === "tempestad");
comprobar(!!pasoHuirReto.reto && pasoHuirReto.reto.tipo === "esquivar", "The escape step must have a dodging challenge");
comprobar(!!pasoHuirReto.reto && pasoHuirReto.reto.alInicio === true, "The escape challenge must go at the start of the step");
comprobar(!!pasoHuirReto.persecucion, "The race through the city must remain in the escape step");
comprobar(!!pasoTempestad.reto && pasoTempestad.reto.variante === "tempestad", "The storm step must have a challenge to dodge the storm");

const DIRECCIONES = [
  [0, 0], [1, 0], [-1, 0], [0, 1], [0, -1],
  [0.7071, 0.7071], [-0.7071, 0.7071], [0.7071, -0.7071], [-0.7071, -0.7071]
];

// A player who dodges: it tries the nine directions and keeps the one
// that leaves it farthest from all the stones that come.
function botEsquivar(b) {
  const j = b.jugador;
  let mejor = DIRECCIONES[0];
  let mejorPuntos = -Infinity;
  for (const dir of DIRECCIONES) {
    let puntos = 400;
    for (const p of b.peligros) {
      // The smallest distance to the stone in the next second and a half.
      let lejos = Infinity;
      for (let t = 0; t <= 1.5; t += 0.02) {
        const x = Math.min(b.ancho - j.r, Math.max(j.r, j.x + dir[0] * 185 * t));
        const y = Math.min(b.alto - j.r, Math.max(j.r, j.y + dir[1] * 185 * t));
        const d = Math.hypot(p.x + p.vx * t - x, p.y + p.vy * t - y) - p.r - j.r - 6;
        if (d < lejos) lejos = d;
      }
      if (lejos < 0) lejos *= 100;
      if (lejos < puntos) puntos = lejos;
    }
    // With no collisions in sight: better to stay near the center.
    const x = Math.min(b.ancho - j.r, Math.max(j.r, j.x + dir[0] * 185 * 0.4));
    const y = Math.min(b.alto - j.r, Math.max(j.r, j.y + dir[1] * 185 * 0.4));
    puntos -= 0.02 * Math.hypot(x - b.ancho / 2, y - b.alto / 2);
    if (puntos > mejorPuntos) {
      mejorPuntos = puntos;
      mejor = dir;
    }
  }
  return mejor;
}

// A player like a person: he only reacts to a stone when it has been in
// sight for a moment, and steps aside from the path of the one that arrives first.
function botHumano(b, espera = 0.4) {
  const j = b.jugador;
  let mejor = null;
  let tMin = Infinity;
  for (const p of b.peligros) {
    if (b.tiempo - p.t0 < espera) continue;
    const rx = p.x - j.x;
    const ry = p.y - j.y;
    const v2 = p.vx * p.vx + p.vy * p.vy;
    if (v2 < 1) continue;
    const t = Math.max(0, -(rx * p.vx + ry * p.vy) / v2);
    const d = Math.hypot(rx + p.vx * t, ry + p.vy * t);
    if (d < p.r + j.r + 16 && t < tMin) {
      tMin = t;
      mejor = p;
    }
  }
  if (!mejor) {
    const dx = b.ancho / 2 - j.x;
    const dy = b.alto / 2 - j.y;
    return Math.hypot(dx, dy) > 30 ? [Math.sign(dx), Math.sign(dy)] : [0, 0];
  }
  const v = Math.hypot(mejor.vx, mejor.vy);
  let mx = -mejor.vy / v;
  let my = mejor.vx / v;
  if ((j.x - mejor.x) * mx + (j.y - mejor.y) * my < 0) {
    mx = -mx;
    my = -my;
  }
  // If the wall does not let him step aside, he does it the other way.
  const dentro = (x, y) => x > j.r + 20 && x < b.ancho - j.r - 20 && y > j.r + 20 && y < b.alto - j.r - 20;
  if (!dentro(j.x + mx * 40, j.y + my * 40)) {
    mx = -mx;
    my = -my;
  }
  return [mx, my];
}

// In the storm: it places itself in the gap of the wave that arrives first and moves away from the lightning.
function botTempestad(b) {
  const j = b.jugador;
  let mx = 0;
  let my = 0;
  let ola = null;
  let tOla = Infinity;
  let rayo = null;
  let tRayo = Infinity;
  for (const p of b.peligros) {
    if (p.tipo === "ola") {
      const t = (j.x - p.x) / p.vx;
      if (t > -0.3 && t < tOla) { tOla = t; ola = p; }
    } else if (!p.golpeado && Math.abs(p.x - j.x) < p.ancho / 2 + j.r + 12 && p.t < tRayo) {
      tRayo = p.t;
      rayo = p;
    }
  }
  if (ola && Math.abs(ola.hueco - j.y) > 5) my = Math.sign(ola.hueco - j.y);
  if (rayo) mx = rayo.x > b.ancho / 2 ? -1 : 1;
  else if (Math.abs(j.x - b.ancho / 2) > 40) mx = Math.sign(b.ancho / 2 - j.x);
  return [mx, my];
}

for (const semilla of [1, 2, 3, 4, 5, 6, 7, 8]) {
  const quieto = jugarReto(pasoHuirReto.reto, semilla, null);
  comprobar(quieto.estado === "perdido", "Escape, seed " + semilla + ": a player who does not move must lose");
  const bot = jugarReto(pasoHuirReto.reto, semilla, botEsquivar);
  comprobar(bot.estado === "ganado", "Escape, seed " + semilla + ": the bot should win, it ended at " + bot.estado + " with life " + bot.vida);
  const persona = jugarReto(pasoHuirReto.reto, semilla, (b) => botHumano(b, 0.4));
  comprobar(persona.estado === "ganado", "Escape, seed " + semilla + ": a player who reacts like a person should win, it ended at " + persona.estado + " with life " + persona.vida);
  const quieto2 = jugarReto(pasoTempestad.reto, semilla, null);
  comprobar(quieto2.estado === "perdido", "Storm, seed " + semilla + ": a player who does not move must lose");
  const bot2 = jugarReto(pasoTempestad.reto, semilla, botTempestad);
  comprobar(bot2.estado === "ganado", "Storm, seed " + semilla + ": the bot should win, it ended at " + bot2.estado + " with life " + bot2.vida);
}

// ---------- The challenge of the bonds ----------
// It is only worth pulling when the rope is red, and in the opposite direction.
function botLiberarse(b) {
  const c = b.activa;
  if (c && c.estado === "tirando" && c.t >= c.ventana * 0.5) return [-c.dx, -c.dy];
  return [0, 0];
}

for (const semilla of [1, 2, 3, 4, 5, 6, 7, 8]) {
  const quieto = jugarReto(pasoAtado.reto, semilla, null);
  comprobar(quieto.estado === "perdido", "Bonds, seed " + semilla + ": a player who does not pull must lose");
  const bot = jugarReto(pasoAtado.reto, semilla, botLiberarse);
  comprobar(bot.estado === "ganado", "Bonds, seed " + semilla + ": the bot should win, it ended at " + bot.estado + " with " + bot.logrados + " of " + bot.necesarias);
  comprobar(bot.logrados === bot.necesarias, "Bonds, seed " + semilla + ": all the ropes must end up broken");
}
const siempre = jugarReto(pasoAtado.reto, 1, (b) => {
  const c = b.activa;
  return c ? [-c.dx, -c.dy] : [0, 0];
});
comprobar(siempre.estado === "perdido", "Pulling too early must not count: the one who holds the pull loses");
const aFavor = jugarReto(pasoAtado.reto, 1, (b) => {
  const c = b.activa;
  return c && c.estado === "tirando" ? [c.dx, c.dy] : [0, 0];
});
comprobar(aFavor.estado === "perdido", "Pulling in favor of the rope must make you lose");

// ---------- The great vision at the end of chapter 1 ----------
// When crossing the south door, Lehi's vision returns. It is no longer a
// minigame: the chapter closes with the vision told, which is what
// the text says, and the pillar appears on screen.
const pasoVision = cap1Reto.pasos[cap1Reto.pasos.length - 1];
comprobar(pasoVision.id === "salida", "Chapter 1 must end with the exit step");
comprobar(!pasoVision.reto, "Chapter 1 must not end with a minigame: it is too difficult");
comprobar(!!DIALOGOS.c1_salida, "The exit dialogue must exist");
const salidaVision = DIALOGOS.c1_salida.lineas;
comprobar(
  salidaVision.some((l) => l.v && l.v[0] === 1 && l.v[1] === 8),
  "The exit must quote 1 Nephi 1:8, the vision of the pillar"
);
comprobar(
  salidaVision.some((l) => l.mostrar && l.mostrar.includes("pilar")),
  "When crossing the south door, the pillar of fire must be seen"
);
comprobar(
  salidaVision.some((l) => l.ocultar && l.ocultar.includes("pilar")),
  "The vision ends and the pillar goes out"
);
comprobar(
  salidaVision.some((l) => l.ef && l.ef.diario),
  "The exit must leave the vision noted in the journal"
);

// The main engine presents the challenge and does not advance without overcoming it.
const mainReto = fs.readFileSync(path.resolve("src/main.js"), "utf8");
comprobar(mainReto.includes("engine/retoUI.js"), "main.js must import the challenge interface");
comprobar(mainReto.includes("J.superarReto"), "main.js must mark the challenge as overcome");
comprobar(mainReto.includes("retoUI.activo()"), "main.js must stop the 3D world while a challenge is played");
comprobar(mainReto.includes("retoPendiente"), "main.js must know which challenge is pending in the step");
comprobar(mainReto.includes("alInicio"), "main.js must present the challenges that go at the start of the step");
comprobar(mainReto.includes("inicioEscena"), "main.js must respect the entry point of the chapter");
const retoUiJs = fs.readFileSync(path.resolve("src/engine/retoUI.js"), "utf8");
comprobar(
  retoUiJs.includes("dibujarLiberarse") && retoUiJs.includes("dibujarEsquivar") && retoUiJs.includes("dibujarResistir"),
  "The challenge interface must draw the four types"
);
const indexHtml = fs.readFileSync(path.resolve("index.html"), "utf8");
comprobar(indexHtml.includes('id="reto-vida-etiqueta"') && indexHtml.includes('id="reto-tiempo-etiqueta"'), "The challenge bars must be able to change their name");
// The input must be able to hand the action over to the minigame: without it
// the arrow can never be loosed in the hunt.
const entradaJs = fs.readFileSync(path.resolve("src/engine/entrada.js"), "utf8");
comprobar(entradaJs.includes("consumirAccion"), "The input must be able to consume the action");
comprobar(retoUiJs.includes("consumirAccion"), "The challenge interface must pass the action to the battle");
comprobar(retoUiJs.includes("dibujarCazar"), "The challenge interface must draw the hunt with its bow and arrow");

// ---------- The feel of the game ----------
// The camera frames whoever speaks, the characters turn and greet, the
// text is written with a cursor and only says "continue" when it is whole,
// the objective writes itself and the bars move with sound.
seccion("28. The feel: camera, gestures, text and HUD");
comprobar(mainReto.includes("G.enfoque = foco") && mainReto.includes("yawParaEncuadre"),
  "The camera must frame whoever speaks");
comprobar(mainReto.includes("mirarA(") && mainReto.includes("saludarA("),
  "Whoever speaks must turn towards Nephi and greet");
comprobar(mainReto.includes("function sacudir") && mainReto.includes("sacudir(0.22)"),
  "The camera must shake when you are hit");
comprobar(mainReto.includes("audio.pasoSuave()"), "Walking must make a sound");
comprobar(mainReto.includes("audio.crujido()"), "The boat must creak during the crossing");
const uiJs = fs.readFileSync(path.resolve("src/engine/ui.js"), "utf8");
comprobar(uiJs.includes('el.dlgContinuar.classList.add("oculto")'),
  "The continue indicator only appears when the line is whole");
comprobar(uiJs.includes('el.dlgTexto.classList.add("escribiendo")'),
  "The text must be written with a cursor");
comprobar(uiJs.includes("escribirObjetivo"), "The objective must be written letter by letter");
comprobar(uiJs.includes('caja.classList.add(sube ? "subio" : "bajo")'),
  "The bars must animate also when they go down");
const estilosJs = fs.readFileSync(path.resolve("styles.css"), "utf8");
comprobar(estilosJs.includes("#dlg-texto.escribiendo::after") && estilosJs.includes(".stat.bajo b"),
  "The styles must have the text cursor and the animation of the bars");
console.log("   feel: camera, gestures, cursor, objective and bars");

// The narration is short throughout the game: every line must fit in a
// single line of the dialogue box, and what does not fit, in the journal.
const guionTexto = await fs.promises.readFile(path.resolve("src/data/script.js"), "utf8");
const narraciones = [...guionTexto.matchAll(/narracion: true, t: "([^"]*)"/g)].map((m) => m[1]);
comprobar(narraciones.length >= 400, "The script must have its narrations (" + narraciones.length + ")");
const largas = narraciones.filter((t) => t.length > 100);
comprobar(largas.length === 0,
  "The narrations must fit on one line: " + largas.length + " are too long");
for (const t of largas.slice(0, 3)) console.log("   too long: " + t);
console.log("   game narrations: " + narraciones.length + ", the longest of " +
  Math.max(...narraciones.map((t) => t.length)) + " characters");

// ---------- 15. The music ----------
seccion("15. The music: new tracks, action and intensity");
const { TEMAS, partituraDe, crearAmbientes } = await import("../src/engine/ambientes.js");

const temasPrimeros = { 1: "plaza", 2: "arena", 3: "mision" };
for (const [cap, tema] of Object.entries(temasPrimeros)) {
  comprobar(ambienteDeCapitulo(Number(cap)).tema === tema, "Chapter " + cap + " must use the theme " + tema);
  comprobar(TEMAS_DISPONIBLES.includes(tema), "The theme " + tema + " is not in the engine");
}
comprobar(new Set(Object.values(temasPrimeros)).size === 3, "The first three chapters must have three different themes");

const sumaPulsos = (lista) => (lista || []).reduce((a, n) => a + n[1], 0);
for (const tema of [...Object.values(temasPrimeros), "accion"]) {
  const conf = TEMAS[tema];
  const part = partituraDe(tema);
  let total = 0;
  conf.secciones.forEach((sec, i) => {
    const mel = sumaPulsos(sec.notas);
    comprobar(mel > 0 && mel % conf.compas === 0, tema + ", section " + (i + 1) + ": the melody does not last a whole number of measures (" + mel + ")");
    for (const capa of ["bajo", "arpegio", "bordon", "quinta"]) {
      if (sec[capa]) comprobar(sumaPulsos(sec[capa]) === mel, tema + ", section " + (i + 1) + ": the layer " + capa + " does not measure the same as the melody");
    }
    for (const patron of sec.percusion) {
      comprobar(patron.length === conf.compas, tema + ", section " + (i + 1) + ": percussion pattern of " + patron.length + " beats");
      comprobar(/^[DTsd.]+$/.test(patron), tema + ", section " + (i + 1) + ": unknown character in the percussion");
    }
    total += mel;
  });
  comprobar(part.total === total, tema + ": the score does not last as long as the theme");
  comprobar(part.eventos.every((e, i) => i === 0 || e.p >= part.eventos[i - 1].p), tema + ": the events are not sorted by beat");
  comprobar(
    part.eventos.every((e) => e.p >= 0 && e.p < part.total && (e.voz === "percusion" || (e.vol > 0 && e.vol <= 0.2))),
    tema + ": event outside the score or with volume out of range"
  );
  const melodia = part.eventos.filter((e) => e.voz === "melodia");
  const bajo = part.eventos.filter((e) => e.voz === "bajo");
  comprobar(melodia.every((e) => e.midi >= 48 && e.midi <= 80), tema + ": the melody goes out of the intended range");
  comprobar(bajo.length > 0 && bajo.every((e) => e.midi >= 36 && e.midi <= 56), tema + ": the bass goes out of the intended range");
  comprobar(part.eventos.some((e) => e.voz === "octava" && e.capa === "tension"), tema + ": the melody an octave up is missing for the chase");
  comprobar(part.eventos.some((e) => e.voz === "arpegioRapido" && e.capa === "maximo"), tema + ": the fast arpeggio is missing for the chase");
}

// The new tracks are longer, with more notes, more tones and more rhythms than the ones they replace.
const metricas = (tema) => {
  const part = partituraDe(tema);
  const mel = part.eventos.filter((e) => e.voz === "melodia");
  return {
    tonos: new Set(mel.map((e) => e.midi)).size,
    duraciones: new Set(mel.map((e) => e.d)).size,
    notas: mel.length,
    segundos: part.total * part.pulso
  };
};
for (const [nuevo, viejo] of [["plaza", "jerusalen"], ["arena", "desierto"]]) {
  const a = metricas(nuevo);
  const b = metricas(viejo);
  comprobar(a.tonos > b.tonos, nuevo + " should have more distinct notes than " + viejo + " (" + a.tonos + " and " + b.tonos + ")");
  comprobar(a.duraciones > b.duraciones, nuevo + " should have more distinct rhythms than " + viejo);
  comprobar(a.notas > b.notas * 5, nuevo + " should have many more notes than " + viejo);
  comprobar(a.segundos >= 35 && a.segundos > b.segundos * 2, nuevo + " should last at least twice as long as " + viejo);
}
const pulsoAccion = partituraDe("accion").pulso;
for (const tema of Object.values(temasPrimeros)) {
  comprobar(pulsoAccion < partituraDe(tema).pulso, "The action music must be faster than that of the theme " + tema);
}

// The desert dust: the wind bed gain has to be low.
const ambientesJs = fs.readFileSync(path.resolve("src/engine/ambientes.js"), "utf8");
const polvo = /desierto:\s*\{\s*filtro:\s*380,\s*ganancia:\s*([\d.]+)/.exec(ambientesJs);
comprobar(!!polvo && Number(polvo[1]) <= 0.04, "The desert dust must sound lower (gain " + (polvo ? polvo[1] : "?") + ")");
comprobar(typeof motorAudio.accion === "function" && typeof motorAudio.intensidad === "function", "The audio engine must offer accion() and intensidad()");

// A simulated AudioContext: it records every scheduled note and every command of a parameter.
function crearCtxFalso() {
  let reloj = 0;
  const parametros = [];
  const inicios = [];
  const objetivos = [];
  const nodo = (extra = {}) => ({
    connect(destino) {
      (this.destinos ||= []).push(destino);
      return destino;
    },
    disconnect() {},
    ...extra
  });
  const param = (valor) => {
    const p = {
      value: valor,
      eventos: [],
      setValueAtTime(v, t) {
        if (!(t >= 0)) throw new Error("negative time");
        this.eventos.push(t);
      },
      linearRampToValueAtTime(v, t) {
        if (!(t >= 0)) throw new Error("tiempo negativo");
        this.eventos.push(t);
      },
      exponentialRampToValueAtTime(v, t) {
        if (!(v > 0)) throw new Error("exponential ramp to " + v);
        if (!(t >= 0)) throw new Error("tiempo negativo");
        this.eventos.push(t);
      },
      setTargetAtTime(v, t, tc) {
        if (!(tc > 0)) throw new Error("non-positive time constant");
        this.eventos.push(t);
        objetivos.push({ v, t, tc, reloj });
      },
      cancelScheduledValues() {}
    };
    parametros.push(p);
    return p;
  };
  const ctx = {
    sampleRate: 8000,
    destination: nodo(),
    get currentTime() {
      return reloj;
    },
    createGain: () => nodo({ gain: param(1) }),
    createOscillator: () => {
      const o = nodo({ type: "sine", frequency: param(440), detune: param(0) });
      o.start = (t = reloj) => {
        if (!(t >= reloj - 0.02)) throw new Error("note scheduled in the past: " + t + " < " + reloj);
        inicios.push({ t, reloj, hz: o.frequency.value, tipo: o.type });
      };
      o.stop = () => {};
      return o;
    },
    createBiquadFilter: () => nodo({ type: "lowpass", frequency: param(350), Q: param(1) }),
    createBuffer: (canales, largo) => ({ getChannelData: () => new Float32Array(largo) }),
    createBufferSource: () => {
      const f = nodo({ buffer: null, loop: false });
      f.start = (t = reloj) => {
        if (!(t >= reloj - 0.02)) throw new Error("noise scheduled in the past");
        inicios.push({ t, reloj, hz: 0, tipo: "ruido" });
      };
      f.stop = () => {};
      return f;
    },
    avanzar(segundos) {
      reloj += segundos;
    }
  };
  return { ctx, parametros, inicios, objetivos };
}

const { ctx: ctxAudio, parametros, inicios, objetivos } = crearCtxFalso();
const maestro = ctxAudio.createGain();
const motor = crearAmbientes(ctxAudio, maestro);
const esperar = (ms) => new Promise((resolver) => setTimeout(resolver, ms));
// The audio clock only advances when we move it; each step lets the real timer run.
const avanzar = async (segundos, pasos = 1) => {
  for (let i = 0; i < pasos; i++) {
    ctxAudio.avanzar(segundos / pasos);
    await esperar(120);
  }
};
const notasEn = (desde, hasta) => inicios.filter((n) => n.tipo !== "ruido" && n.t >= desde && n.t < hasta).length;
// The smallest jump between two note instants: the beat, or half a beat with the chase.
const saltoMinimo = (desde, hasta) => {
  const tiempos = [...new Set(inicios.filter((n) => n.t >= desde && n.t < hasta).map((n) => Math.round(n.t * 1e4) / 1e4))].sort((a, b) => a - b);
  let min = Infinity;
  for (let i = 1; i < tiempos.length; i++) min = Math.min(min, tiempos[i] - tiempos[i - 1]);
  return min;
};

// Chapter 3, with the chase: the music alone, then with the servants on top.
motor.cambiar(ambienteDeCapitulo(3));
comprobar(motor.error === null, "The ambience of chapter 3 should not give an error: " + motor.error);
await avanzar(0.4, 2);
await avanzar(2.0, 8);
comprobar(motor.error === null, "Scheduling the music of chapter 3 should not give an error: " + motor.error);
const tranquilas = notasEn(0.4, 2.4);
comprobar(tranquilas >= 10, "The music of chapter 3 should schedule notes, it scheduled " + tranquilas);
const saltoTranquilo = saltoMinimo(0.4, 2.4);

motor.intensidad(1);
await avanzar(2.4, 10);
const peligrosas = notasEn(2.8, 4.8);
comprobar(peligrosas > tranquilas * 1.5, "With the chase close there must be more instrumentation (" + peligrosas + " vs " + tranquilas + ")");
const valoresObjetivo = objetivos.map((o) => o.v);
comprobar(valoresObjetivo.includes(1) && valoresObjetivo.includes(1.2), "The chase must raise the tension and maximum layers");
const saltoPeligro = saltoMinimo(2.8, 4.8);
comprobar(saltoPeligro < saltoTranquilo * 0.6, "With the chase the music must speed up and the fast arpeggio must come in (" + saltoPeligro.toFixed(3) + " s vs " + saltoTranquilo.toFixed(3) + " s)");

motor.intensidad(0);
await avanzar(2.0, 8);
await avanzar(2.0, 8);
const calmadas = notasEn(7.2, 9.2);
comprobar(calmadas > tranquilas * 0.6 && calmadas < tranquilas * 1.4, "When the chase ends, the instrumentation must return to normal (" + calmadas + " vs " + tranquilas + ")");

// A challenge: the music changes to the action one and then the chapter's returns.
motor.evento("accion");
comprobar(motor.error === null, "The action music should not give an error: " + motor.error);
await avanzar(2.4, 10);
const saltoAccion = saltoMinimo(9.4, 11.4);
comprobar(saltoAccion > 0 && saltoAccion < saltoTranquilo, "The action music must be faster than that of the chapter (" + saltoAccion.toFixed(3) + " s vs " + saltoTranquilo.toFixed(3) + " s)");
motor.evento(null);
comprobar(motor.error === null, "When removing the action music it should not give an error: " + motor.error);
await avanzar(1.6, 7);
comprobar(notasEn(12.0, 13.0) > 0, "When removing the action music the chapter's must return");

// A long jerk (the clock jumps) must not pile up the delayed music.
const antesDelTiron = inicios.length;
ctxAudio.avanzar(3);
await esperar(150);
comprobar(inicios.length - antesDelTiron <= 40, "After a jerk, the delayed music must not pile up (" + (inicios.length - antesDelTiron) + " notes)");
comprobar(motor.error === null, "The jerk should not give an error: " + motor.error);

// The note envelopes are scheduled in order (otherwise they sound like clicks).
const desordenados = parametros.filter((p) => p.eventos.some((t, i) => i > 0 && t < p.eventos[i - 1] - 1e-9));
comprobar(desordenados.length === 0, "The envelopes must be scheduled in order (" + desordenados.length + " out of order)");

motor.silenciar();
await esperar(150);
const trasSilenciar = inicios.length;
await avanzar(1.0, 4);
comprobar(inicios.length === trasSilenciar, "With the sound muted no music must be scheduled");

// All the chapters, also those that continue with the old themes.
for (let cap = 1; cap <= CAPITULOS.length; cap++) {
  motor.cambiar(ambienteDeCapitulo(cap));
  comprobar(motor.error === null, "The ambience of chapter " + cap + " should not give an error: " + motor.error);
}
motor.silenciar();

comprobar(mainReto.includes("audio.accion(true)") && mainReto.includes("audio.accion(false)"), "The challenges must put on and remove the action music");
comprobar(mainReto.includes("audio.intensidad("), "The chase must raise the intensity of the melody");

// ---------- 16. Clothing, hitboxes and the family mission ----------
seccion("16. Laban's clothing, the hitboxes and the mission of chapter 1");

// The clothing: Laban's clothing is saved with the game and only lasts through chapter 4.
const estadoRopa = J.crearEstado(4);
comprobar(estadoRopa.aspecto === null, "A new game starts with the normal clothing");
const lineaRopa = DIALOGOS.c4_espiritu.lineas.find((l) => l.ef && l.ef.aspecto);
comprobar(!!lineaRopa, "The Spirit's dialogue must give Nephi Laban's clothing");
J.aplicarEfectos(estadoRopa, lineaRopa.ef);
comprobar(
  estadoRopa.aspecto && estadoRopa.aspecto.tunica === lineaRopa.ef.aspecto.tunica && estadoRopa.aspecto.manto === lineaRopa.ef.aspecto.manto,
  "Laban's clothing must be saved in the state"
);
const guardadoRopa = JSON.parse(JSON.stringify(estadoRopa));
comprobar(!!J.aspectoDe(guardadoRopa), "When saving and continuing in chapter 4, Nephi still wears Laban's clothing");
comprobar(J.aspectoDe(estadoRopa).tunica === lineaRopa.ef.aspecto.tunica, "In chapter 4 Nephi wears Laban's clothing");
guardadoRopa.capitulo = 5;
comprobar(J.aspectoDe(guardadoRopa) === null, "When starting chapter 5, Nephi must recover his normal clothing");
for (const cap of [1, 2, 3, 6, 18]) {
  comprobar(J.aspectoDe({ ...guardadoRopa, capitulo: cap }) === null, "In chapter " + cap + " Nephi must wear his normal clothing");
}
comprobar(J.aspectoDe(null) === null, "Without a saved game, Nephi wears his normal clothing");
comprobar(J.aspectoDe(estadoFinal) === null, "At the end of the run, Nephi wears his normal clothing");
comprobar(estadoFinal.inventario.includes("ropas"), "Laban's clothing remain in the inventory");
comprobar(
  /function terminarCapitulo[\s\S]*?aplicarAspecto\(\)/.test(mainReto) && /function iniciarCapitulo[\s\S]*?aplicarAspecto\(\)/.test(mainReto),
  "The clothing must be updated when changing chapter and when continuing"
);

// The hitboxes: rotated boxes in the collision engine.
const cajaLarga = { tipo: "caja", x: 0, z: 0, ancho: 2, fondo: 0.5, rot: Math.PI / 2 };
const cajaDiagonal = { tipo: "caja", x: 0, z: 0, ancho: 2, fondo: 0.5, rot: Math.PI / 4 };
const limitesPrueba = { minX: -50, maxX: 50, minZ: -50, maxZ: 50 };
comprobar(!estaLibre(0, 0.8, 0.4, [cajaLarga]), "A rotated bench must block lengthwise");
comprobar(estaLibre(0.8, 0, 0.4, [cajaLarga]), "A rotated bench must not block across");
comprobar(!estaLibre(0.7, -0.7, 0.4, [cajaDiagonal]), "A diagonal bench must block along its diagonal");
comprobar(estaLibre(0.7, 0.7, 0.4, [cajaDiagonal]), "A diagonal bench must not block outside its diagonal");
const [fx, fz] = resolverColision(0, 0.1, 0.4, limitesPrueba, [cajaDiagonal]);
// On the axes of the bench, the player ends up on the edge (at 0.25 + 0.4 from the center).
const localZ = fx * Math.sin(Math.PI / 4) + fz * Math.cos(Math.PI / 4);
comprobar(Math.abs(localZ - 0.65) < 1e-6, "The collision must push the player out through the nearest side of the bench");
// A long jump (a jerk of the clock, a push) does not cross a bench either
// if it is traversed from where it comes from.
const salto = resolverColision(0, -3, 0.4, limitesPrueba, [cajaLarga], [0, 3]);
comprobar(salto[1] > 0.25, "A 6 m jump traversed step by step must not cross the bench (it ends at z = " + salto[1].toFixed(2) + ")");
const sinOrigen = resolverColision(0, -3, 0.4, limitesPrueba, [cajaLarga]);
comprobar(sinOrigen[1] < -0.25, "Without indicating the origin a point is resolved, not a path: the jump does cross it");
comprobar(
  /resolverColision\(nx, nz, 0\.4, [^;]*\[p\.x, p\.z\]\)/.test(mainReto),
  "The movement must travel the path from where Nephi was"
);

// Every bench and every market stall is an obstacle, and it cannot be crossed walking.
// The longest step the game gives: running at 6.6 m/s with the worst dt (0.05 s).
const pasoJuego = 6.6 * 0.05;
// It tries to cross a rotated box through its short side, as in the game, and tells
// at what distance from the center Nephi ends up (on the playing side it is positive).
const cruzar = (mundo, limites, o, holgura) => {
  const c = Math.cos(o.rot || 0);
  const s = Math.sin(o.rot || 0);
  const lado = (px, pz) => (px - o.x) * s + (pz - o.z) * c;
  const en = (dist) => [o.x + s * dist, o.z + c * dist];
  const lejos = o.fondo / 2 + holgura;
  const inicio = [en(lejos), en(-lejos)].find((p) => estaLibre(p[0], p[1], 0.4, mundo.obstaculos));
  if (!inicio) return null;
  const sg = Math.sign(lado(inicio[0], inicio[1]));
  // Walking in a straight line to the other side, one step after another.
  let [x, z] = inicio;
  for (let i = 0; i < 60; i++) [x, z] = resolverColision(x - sg * s * pasoJuego, z - sg * c * pasoJuego, 0.4, limites, mundo.obstaculos);
  const andando = lado(x, z) * sg;
  // With Nephi stuck to the obstacle, a push from a character (0.72 m) inwards.
  const borde = o.fondo / 2 + 0.4;
  const [ex, ez] = resolverColision(...en(sg * (borde - 0.72)), 0.4, limites, mundo.obstaculos, en(sg * borde));
  return { andando, empujado: lado(ex, ez) * sg };
};
const bancosPorEscena = { ciudad1: 6, ciudad3: 6, campamento: 5, casaIsmael: 2, vision: 5 };
for (const [clave, cuantos] of Object.entries(bancosPorEscena)) {
  const mundo = construirEscena(clave, {});
  const limites = ESCENAS[clave].limites;
  const bancos = mundo.obstaculos.filter((o) => o.banco === true);
  comprobar(bancos.length === cuantos, clave + ": should have " + cuantos + " benches with hitbox, there are " + bancos.length);
  for (const b of bancos) {
    comprobar(!estaLibre(b.x, b.z, 0.4, mundo.obstaculos), clave + ": the center of a bench should be blocked");
    const fin = cruzar(mundo, limites, b, 1.25);
    comprobar(!!fin, clave + ": a bench has no free space on either side");
    if (!fin) continue;
    comprobar(fin.andando > 0.25, clave + ": a bench must not be crossable walking (it ends at " + fin.andando.toFixed(2) + " m)");
    comprobar(fin.empujado > 0.25, clave + ": a push must not take Nephi to the other side of a bench (it ends at " + fin.empujado.toFixed(2) + " m)");
  }
}
for (const clave of ["ciudad1", "ciudad3"]) {
  const mundo = construirEscena(clave, {});
  const limites = ESCENAS[clave].limites;
  const puestos = mundo.obstaculos.filter((o) => o.tipo === "caja" && o.ancho > 2.5 && o.fondo > 1.5);
  comprobar(puestos.length === 8, clave + ": the eight market stalls must have their hitbox, there are " + puestos.length);
  comprobar(puestos.every((o) => !estaLibre(o.x, o.z, 0.4, mundo.obstaculos)), clave + ": the center of a stall should be blocked");
  for (const o of puestos) {
    const fin = cruzar(mundo, limites, o, 1);
    comprobar(!!fin, clave + ": a stall has no free space on either side");
    if (!fin) continue;
    comprobar(fin.andando > o.fondo / 2, clave + ": a stall must not be crossable walking (it ends at " + fin.andando.toFixed(2) + " m)");
    comprobar(fin.empujado > o.fondo / 2, clave + ": a push must not take Nephi to the other side of a stall (it ends at " + fin.empujado.toFixed(2) + " m)");
  }
}
comprobar(
  construirEscena("ciudad4", { noche: true }).obstaculos.every((o) => o.ancho === undefined),
  "At night there is no market: the city is left without stalls or benches"
);

// No character ends up inside a hitbox when the script moves it.
const mundosHitbox = {};
for (const cap of CAPITULOS) {
  cap.pasos.forEach((paso, i) => {
    const clave = J.escenaDePaso(cap, i);
    if (!mundosHitbox[clave]) mundosHitbox[clave] = construirEscena(clave, { noche: clave === "ciudad4" });
    for (const [id, destino] of Object.entries(paso.mover || {})) {
      comprobar(
        estaLibre(destino.x, destino.z, 0.3, mundosHitbox[clave].obstaculos),
        "Chapter " + cap.id + ", step " + paso.id + ": " + id + " ends up inside an obstacle"
      );
    }
  });
}

// The mission of chapter 1: talk once with Sariah, Laman, Lemuel and Sam.
const estadoFamilia = J.crearEstado(1);
const cap1Familia = CAPITULOS.find((c) => c.id === 1);
estadoFamilia.paso = cap1Familia.pasos.findIndex((p) => p.id === "familia");
const hablar = (id) => {
  const suma = J.registrarEvento(estadoFamilia, "hablar", id);
  if (suma !== null) estadoFamilia.progreso += suma;
  return suma;
};
comprobar(hablar("saria") === 1, "The first talk with Sariah must count");
comprobar(hablar("saria") === null, "Talking again with Sariah must not count");
comprobar(hablar("saria") === null && hablar("saria") === null, "Insisting with the same character must not count");
comprobar(estadoFamilia.progreso === 1, "Talking four times with the same person must not complete the step: " + estadoFamilia.progreso);
comprobar(!J.eventosCompletos(estadoFamilia), "The family step must not be completed with a single person");
comprobar(hablar("mercader") === null, "A character that is not part of the step must not count");
comprobar(J.buscarEvento(estadoFamilia, "hablar", "saria") === null, "With someone you already spoke to it must not offer you the dialogue again");
comprobar(hablar("laman") === 1 && hablar("lemuel") === 1 && hablar("sam") === 1, "Each brother must count once");
comprobar(estadoFamilia.progreso === 4 && J.eventosCompletos(estadoFamilia) && J.pasoCompletado(estadoFamilia), "With the four, the step must be completed");

// In no step is the same character or the same zone counted twice.
for (const cap of CAPITULOS) {
  for (const paso of cap.pasos) {
    const claves = (paso.eventos || []).map((e) => J.claveEvento(e.tipo, e.id));
    comprobar(new Set(claves).size === claves.length, "Chapter " + cap.id + ", step " + paso.id + ": it has a repeated event");
  }
}
comprobar(mainReto.includes("J.registrarEvento"), "Each event of the step must count only once");
comprobar(/function revisarInteraccion[\s\S]*?J\.buscarEvento/.test(mainReto), "The dialogue must not be offered to someone already spoken to in the step");
comprobar(/function revisarZonas[\s\S]*?J\.buscarEvento/.test(mainReto), "An already visited zone must not repeat its event");

// ---------- 17. The kneeling prayer, Lehi's tent and the iron bar ----------
seccion("17. The kneeling prayer, Lehi's tent and the iron bar");

const P = await import("../src/engine/posturas.js");
const { crearBarraHierro } = await import("../src/engine/mundo.js");

// A skeleton like the one of the 3D models: the root, the hip and the bones with
// their measurements (in model units).
const crearEsqueleto = () => {
  const nodo = (nombre, x, y, z, padre) => {
    const n = new THREE.Group();
    n.name = nombre;
    n.position.set(x, y, z);
    if (padre) padre.add(n);
    return n;
  };
  const raiz = nodo("raiz", 0, 0, 0, null);
  const cadera = nodo("cadera", 0, 0.9, 0, raiz);
  const torso = nodo("torso", 0, 0.05, 0, cadera);
  nodo("cabeza", 0, 0.56, 0, torso);
  for (const [lado, signo] of [["izq", 1], ["der", -1]]) {
    const brazo = nodo("brazo_" + lado, 0.242 * signo, 0.4, 0, torso);
    const antebrazo = nodo("antebrazo_" + lado, 0.02, -0.27, 0, brazo);
    nodo("mano_" + lado, 0, -0.25, 0, antebrazo);
    const muslo = nodo("muslo_" + lado, 0.085 * signo, -0.02, 0, cadera);
    const pierna = nodo("pierna_" + lado, 0, -0.42, 0, muslo);
    nodo("pie_" + lado, 0, -0.4, 0, pierna);
  }
  return raiz;
};
const conEsqueleto = () => {
  const grupo = new THREE.Group();
  const raiz = crearEsqueleto();
  grupo.add(raiz);
  grupo.userData = { modelo3d: true, raiz, gesto: "quieto" };
  return grupo;
};
const posicionMundial = (nodo) => {
  nodo.updateWorldMatrix(true, true);
  return nodo.getWorldPosition(new THREE.Vector3());
};
const nodoDe = P.buscarNodo;

// The postures that exist and the gesture each one asks for.
for (const clave of ["atado", "atar", "hincado", "sentado"]) {
  comprobar(!!P.POSTURAS[clave], "The posture " + clave + " should exist");
}
comprobar(P.POSTURAS.hincado.gesto === "arrodillado", "Praying on the knees must use the 'arrodillado' gesture");
comprobar(P.POSTURAS.sentado.gesto === "sentado", "Sitting must use the 'sentado' gesture");
comprobar(P.POSTURAS.hincado.rodilla > 0 && P.POSTURAS.hincado.rodilla < 0.15, "The kneeling knee must end up almost at floor level");

const esqueleto = crearEsqueleto();
for (const nombre of ["cadera", "torso", "cabeza", "brazo_izq", "antebrazo_der", "mano_izq", "muslo_der", "pierna_izq", "pie_der"]) {
  comprobar(nodoDe(esqueleto, nombre) !== null, "buscarNodo should find " + nombre);
}
comprobar(nodoDe(esqueleto, "inventado") === null, "buscarNodo should not invent nodes");
comprobar(nodoDe(null, "cadera") === null, "buscarNodo without a root should not fail");

// Praying on the knees: the knees and the shins on the ground, the body
// bowed down and the hands together in front of the chest.
{
  const p = conEsqueleto();
  const u = p.userData;
  const control = P.crearPostura(p, P.POSTURAS.hincado, { duracion: 0.5 });
  comprobar(control.activa === false, "The posture should not be active before advancing");
  for (let i = 0; i < 30; i++) u.postura(0.05, i * 0.05);
  comprobar(control.activa, "The posture should be active when the transition ends");
  const rodilla = posicionMundial(nodoDe(u.raiz, "pierna_izq"));
  const tobillo = posicionMundial(nodoDe(u.raiz, "pie_izq"));
  comprobar(Math.abs(rodilla.y - P.POSTURAS.hincado.rodilla) < 0.01, "The knee must end up at floor level (y = " + rodilla.y.toFixed(3) + ")");
  comprobar(Math.abs(tobillo.y - P.POSTURAS.hincado.rodilla) < 0.01, "The shin must go along the ground (ankle y = " + tobillo.y.toFixed(3) + ")");
  comprobar(rodilla.z > 0.1, "The thigh must go forward");
  comprobar(tobillo.z < rodilla.z - 0.3, "The shin must go backward");
  const torso = nodoDe(u.raiz, "torso");
  const manos = ["mano_izq", "mano_der"].map((n) => torso.worldToLocal(posicionMundial(nodoDe(u.raiz, n))));
  const separacion = manos[0].distanceTo(manos[1]);
  comprobar(separacion < 0.12, "The hands must come together in front of the chest (" + separacion.toFixed(3) + " apart)");
  comprobar(manos.every((m) => m.z > 0.15 && m.y > 0.1), "The hands must end up in front of the body and above the waist");
  control.soltar();
  for (let i = 0; i < 30 && u.postura; i++) u.postura(0.05, i * 0.05);
  comprobar(u.postura === null, "When released, the posture must end");
  const rodillaDePie = posicionMundial(nodoDe(u.raiz, "pierna_izq"));
  comprobar(Math.abs(rodillaDePie.y - 0.46) < 0.01, "When released, the knee must return to its height (y = " + rodillaDePie.y.toFixed(3) + ")");
}

// Sitting: the base posture only fixes the hip and the legs; the torso follows
// the animation.
{
  const p = conEsqueleto();
  const u = p.userData;
  const control = P.crearBase(p, P.POSTURAS.sentado, { duracion: 0.6 });
  const cadera = nodoDe(u.raiz, "cadera");
  const torso = nodoDe(u.raiz, "torso");
  const qTorso = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), 0.5);
  const animar = () => {
    // The animation leaves its pose in every frame: the base posture starts from there.
    u.raiz.traverse((o) => o.quaternion.identity());
    cadera.position.y = 0.9;
    torso.quaternion.copy(qTorso);
    if (u.superposicion) u.superposicion(0.05);
  };
  for (let i = 0; i < 30; i++) animar();
  const rodilla = posicionMundial(nodoDe(u.raiz, "pierna_izq"));
  comprobar(Math.abs(rodilla.y - P.POSTURAS.sentado.rodilla) < 0.01, "Sitting, the knee must end up at floor level (y = " + rodilla.y.toFixed(3) + ")");
  comprobar(rodilla.z > 0.3, "Sitting, the thigh must go forward");
  comprobar(torso.quaternion.angleTo(qTorso) < 1e-6, "The sitting posture must not touch the torso: the animation still commands");
  control.soltar();
  for (let i = 0; i < 30; i++) animar();
  comprobar(u.superposicion === null, "When released, the base posture must end");
  const rodillaDePie = posicionMundial(nodoDe(u.raiz, "pierna_izq"));
  comprobar(Math.abs(rodillaDePie.y - 0.46) < 0.01, "When released, the knee must return to its height (y = " + rodillaDePie.y.toFixed(3) + ")");
}

// The grip: the hand reaches the point of the world it is asked for and stays there.
{
  const p = conEsqueleto();
  const u = p.userData;
  const objetivo = new THREE.Vector3(-0.45, 1.2, 0.35);
  const control = P.crearAgarre(p, "der", () => objetivo);
  for (let i = 0; i < 30; i++) u.superposicion(0.05);
  const mano = posicionMundial(nodoDe(u.raiz, "mano_der"));
  const distancia = mano.distanceTo(objetivo);
  comprobar(distancia < 0.06, "The hand must reach the grip point (it stays " + distancia.toFixed(3) + " m away)");
  const otra = posicionMundial(nodoDe(u.raiz, "mano_izq"));
  comprobar(Math.abs(otra.x - 0.262) < 1e-3 && Math.abs(otra.y - 0.83) < 1e-3, "The grip of the right hand must not move the left one");
  control.soltar();
  for (let i = 0; i < 30 && u.superposicion; i++) u.superposicion(0.05);
  comprobar(u.superposicion === null, "When released, the grip must end");
}

// Without a 3D model, the primitive figure solves the posture with its gesture and
// the grip by raising the arm.
{
  const fig = crearPersonaje("nefi");
  const u = fig.userData;
  const postura = P.crearPostura(fig, P.POSTURAS.hincado);
  comprobar(u.gesto === "arrodillado", "Without a 3D model, praying on the knees must set the 'arrodillado' gesture");
  postura.soltar();
  comprobar(u.gesto === "quieto", "When released, the figure is still again");
  const agarre = P.crearAgarre(fig, "izq", () => null);
  u.superposicion(0.05);
  comprobar(u.agarre === "izq", "Without a 3D model, the grip must mark the arm that is raised");
  agarre.soltar();
  u.superposicion(0.05);
  comprobar(u.agarre === null, "When released, the figure lowers the arm");
}

// The engine: the "arrodillado" gesture puts Nephi on his knees and the scene
// sits him with "sentado"; if he walks, he gets up.
{
  const fig = crearPersonaje("nefi");
  const u = fig.userData;
  const creado = crearPersonajeModelo("nefi", FICHAS_PERSONAJE.nefi, { scene: crearEsqueleto(), animations: [] });
  comprobar(!!creado && !!creado.grupo, "It should be possible to create the test model of Nephi");
  if (creado) {
    const escala = creado.grupo.children[0].scale.x;
    const cadera = nodoDe(creado.grupo, "cadera");
    fig.remove(u.cuerpo);
    fig.add(creado.grupo);
    u.modelo3d = true;
    u.raiz = creado.grupo;
    // As in the engine: with a 3D model, the animation leaves its pose in every
    // frame and the manual posture commands over it.
    u.actualizarInterno = (dt, t) => {
      u.raiz.traverse((o) => o.quaternion.identity());
      cadera.position.y = 0.9;
      if (u.postura) u.postura(dt, t);
    };
    u.gesto = "arrodillado";
    for (let i = 0; i < 30; i++) u.actualizar(0.05, i * 0.05);
    const hincado = posicionMundial(nodoDe(u.raiz, "pierna_izq")).y;
    comprobar(Math.abs(hincado - P.POSTURAS.hincado.rodilla * escala) < 0.01, "With the 'arrodillado' gesture, Nephi must kneel (knee at " + hincado.toFixed(3) + ")");
    u.gesto = "quieto";
    u.sentado = true;
    for (let i = 0; i < 40; i++) u.actualizar(0.05, i * 0.05);
    const sentado = posicionMundial(nodoDe(u.raiz, "pierna_izq")).y;
    comprobar(Math.abs(sentado - P.POSTURAS.sentado.rodilla * escala) < 0.01, "With 'sentado', the character must sit on the ground (knee at " + sentado.toFixed(3) + ")");
    u.moviendose = true;
    for (let i = 0; i < 40; i++) u.actualizar(0.05, i * 0.05);
    const dePie = posicionMundial(nodoDe(u.raiz, "pierna_izq")).y;
    comprobar(Math.abs(dePie - 0.46 * escala) < 0.01, "When walking, the character must stand up (knee at " + dePie.toFixed(3) + ")");
  }
}

// The kneeling prayer: the dialogue and the scenes where it is used.
const oracion3 = DIALOGOS.oracion_3;
comprobar(!!oracion3, "The dialogue oracion_3 must exist");
comprobar(!!oracion3 && oracion3.lineas.some((l) => l.gesto && l.gesto.nefi === "arrodillado"), "oracion_3 must put Nephi on his knees");
comprobar(!!DIALOGOS.oracion_2 && DIALOGOS.oracion_2.lineas.some((l) => l.gesto && l.gesto.nefi === "orar"), "oracion_2 must still be the standing prayer");
for (const clave of ["arbol", "vision"]) {
  const o = (ESCENAS[clave].oraciones || [])[0];
  comprobar(!!o && o.dialogo === "oracion_3", clave + ": the prayer in the valley must be on the knees");
}
for (const clave of ["ciudad3", "visionNefi"]) {
  const o = (ESCENAS[clave].oraciones || [])[0];
  comprobar(!!o && o.dialogo === "oracion_2", clave + ": the prayer must still be standing");
}

// Lehi's tent: the level where the family talks take place.
const datosTienda = ESCENAS.tienda;
comprobar(!!datosTienda && datosTienda.base === "tienda", "The scene of Lehi's tent must exist");
comprobar(!!datosTienda && datosTienda.altura(3, -2) === 0, "The floor of the tent must be flat");
const mundoTienda = construirEscena("tienda", { planchas: true });
comprobar(mundoTienda.obstaculos.length >= 16, "The tent should have its furniture with hitbox (it has " + mundoTienda.obstaculos.length + ")");
const mapaTienda = alcanzables(mundoTienda, datosTienda.inicio);
comprobar(!mapaTienda.error, "tienda: " + mapaTienda.error);
if (!mapaTienda.error) {
  const zona = datosTienda.zonas.tienda;
  comprobar(mapaTienda.cerca(zona.x, zona.z, zona.r), "tienda: the talk zone is not reachable");
  for (const [id, p] of Object.entries(datosTienda.npcs)) {
    comprobar(p.sentado === true, "In the tent, " + id + " must be seated");
    comprobar(mapaTienda.cerca(p.x, p.z, 2.2), "tienda: you cannot get next to " + id);
  }
}
for (const id of ["zoram", "ismael", "ismaelEsposa", "ismaelHijo", "ismaelHija1", "ismaelHija2"]) {
  comprobar(!!datosTienda.npcs[id] && datosTienda.npcs[id].oculto === true, "In the tent, " + id + " must start hidden");
}
for (const id of ["lehi", "saria", "sam", "laman", "lemuel"]) {
  comprobar(!!datosTienda.npcs[id] && datosTienda.npcs[id].oculto !== true, "In the tent, " + id + " must be there from the start");
}

// The talks: the steps that go to the tent and how to leave it.
const pasosTienda = [];
for (const cap of CAPITULOS) {
  cap.pasos.forEach((paso, i) => {
    if (J.escenaDePaso(cap, i) === "tienda") pasosTienda.push({ cap, paso, i });
  });
}
const capitulosTienda = new Set(pasosTienda.map((p) => p.cap.id));
comprobar(pasosTienda.length >= 10, "The talks in the tent must be spread over several chapters (there are " + pasosTienda.length + " steps)");
comprobar(capitulosTienda.size >= 6, "The talks must take place in several chapters (there are " + capitulosTienda.size + ")");
for (const { cap, paso, i } of pasosTienda) {
  comprobar(!paso.mover, "The step " + paso.id + " of chapter " + cap.id + " must not move anyone: the family is already seated");
  for (const e of paso.eventos || []) {
    const valido = (e.tipo === "hablar" && !!datosTienda.npcs[e.id]) || (e.tipo === "zona" && !!datosTienda.zonas[e.id]);
    comprobar(valido, "The step " + paso.id + " of chapter " + cap.id + " has an event that is not from the tent (" + e.tipo + ":" + e.id + ")");
  }
  const siguiente = cap.pasos[i + 1];
  // The chapter can end in the tent; if not, the next step returns
  // to a scene that has an exit from the tent.
  if (!siguiente) continue;
  const escenaSiguiente = J.escenaDePaso(cap, i + 1);
  const tieneSalida = !!(ESCENAS[escenaSiguiente].salidas && ESCENAS[escenaSiguiente].salidas.tienda);
  comprobar(escenaSiguiente === "tienda" || tieneSalida, "After the talk " + paso.id + " of chapter " + cap.id + " you must return to a scene with an exit from the tent (it goes to " + escenaSiguiente + ")");
}

// The exits of the tent: next to the door, with the camera outside and the
// tent behind Nephi, never between the camera and him.
const puertaTienda = { valle: { x: 14, z: -17 }, campamento: { x: 14, z: -20 } };
for (const [clave, tienda] of Object.entries(puertaTienda)) {
  const salida = ESCENAS[clave].salidas && ESCENAS[clave].salidas.tienda;
  comprobar(!!salida, clave + ": it must have an exit from the tent");
  if (!salida) continue;
  const mundo = construirEscena(clave, {});
  const radio = 9 * 0.38; // Lehi's tent obstacle
  const d = Math.hypot(salida.x - tienda.x, salida.z - tienda.z);
  comprobar(estaLibre(salida.x, salida.z, 0.4, mundo.obstaculos), clave + ": the tent exit is inside an obstacle");
  comprobar(d > radio && d < radio + 2.5, clave + ": the exit must be next to the tent door (" + d.toFixed(2) + " m from the center)");
  // The camera is placed behind Nephi, who looks towards the tent.
  const mira = (Math.sin(salida.yaw) * (tienda.x - salida.x) + Math.cos(salida.yaw) * (tienda.z - salida.z)) / d;
  comprobar(mira > 0.8, clave + ": when leaving, Nephi must look towards the tent");
  const yaw = salida.yaw + Math.PI;
  const cam = { x: salida.x + Math.sin(yaw) * Math.cos(0.34) * 9.5, z: salida.z + Math.cos(yaw) * Math.cos(0.34) * 9.5 };
  const ax = salida.x - cam.x, az = salida.z - cam.z;
  const t = Math.max(0, Math.min(1, ((tienda.x - cam.x) * ax + (tienda.z - cam.z) * az) / (ax * ax + az * az)));
  const dist = Math.hypot(tienda.x - (cam.x + ax * t), tienda.z - (cam.z + az * t));
  comprobar(dist > radio, clave + ": the tent must not end up between the camera and Nephi when leaving (" + dist.toFixed(2) + " m from the line of sight)");
  comprobar(Math.hypot(cam.x - tienda.x, cam.z - tienda.z) > radio, clave + ": the camera must end up outside the tent");
  comprobar(estaLibre(cam.x, cam.z, 0.4, mundo.obstaculos), clave + ": the camera ends up inside an obstacle");
}

// The iron bar: a tube on posts, with its path for those who
// walk holding it. It does not get in the way.
const barraPrueba = crearBarraHierro({ puntos: [[-10, 0], [0, 0], [10, 0]], altura: () => 0 });
const rutaPrueba = barraPrueba.userData.ruta;
comprobar(Array.isArray(rutaPrueba) && rutaPrueba.length >= 24, "The bar must save its path");
comprobar(Math.abs(barraPrueba.userData.largo - 20) < 0.5, "The bar must measure what its path measures (" + barraPrueba.userData.largo.toFixed(2) + ")");
comprobar(barraPrueba.userData.alto === 1.05, "The bar must be at hand height");
comprobar(!barraPrueba.userData.obstaculos, "The bar must not get in the way");
comprobar(Math.abs(rutaPrueba[0][0] + 10) < 0.01 && Math.abs(rutaPrueba[rutaPrueba.length - 1][0] - 10) < 0.01, "The path must go from the first point to the last");
const mallasBarra = [];
barraPrueba.traverse((o) => { if (o.isMesh) mallasBarra.push(o); });
comprobar(mallasBarra.some((m) => m.geometry.type === "TubeGeometry"), "The bar must be a tube");
comprobar(mallasBarra.filter((m) => m.geometry.type === "CylinderGeometry").length >= 2, "The bar must go on posts");

for (const clave of ["arbol", "vision", "visionNefi"]) {
  const mundo = construirEscena(clave, {});
  const barra = mundo.especiales.barra;
  const arbol = mundo.especiales.arbol;
  comprobar(!!barra && Array.isArray(barra.userData.ruta), clave + ": the scene must have the iron bar with its path");
  if (!barra || !arbol) continue;
  const ruta = barra.userData.ruta;
  const fin = ruta[ruta.length - 1];
  comprobar(Math.hypot(fin[0] - arbol.position.x, fin[1] - arbol.position.z) < 4, clave + ": the bar must reach the tree of life");
  comprobar(ruta[0][0] < -25, clave + ": the bar must come from the west, from the vapor of darkness");
  const mapa = alcanzables(mundo, ESCENAS[clave].inicio);
  comprobar(!mapa.error, clave + ": " + mapa.error);
  if (!mapa.error) {
    for (const [x, z] of ruta) comprobar(mapa.cerca(x, z, 1), clave + ": the bar passes through a blocked spot (" + x.toFixed(1) + ", " + z.toFixed(1) + ")");
  }
  const frutos = arbol.userData.frutos;
  comprobar(!!frutos && frutos.children.length > 0, clave + ": the tree must expose its fruits");
  comprobar(!!arbol.userData.materialFruto, clave + ": the tree must expose the material of its fruits");
  if (frutos) comprobar(frutos.children.some((f) => f.position.y <= 1.6), clave + ": there must be fruits at hand height");
}

// Those who walk holding the bar: in the vision of chapter 8.
const caminantes = ESCENAS.vision.caminantes;
const idsCaminantes = Object.keys(caminantes || {});
comprobar(idsCaminantes.length >= 3, "The vision must have characters who walk holding the bar");
const cap8Vision = CAPITULOS.find((c) => c.id === 8);
const usadosCap8 = new Set();
for (const paso of cap8Vision.pasos) for (const e of paso.eventos || []) usadosCap8.add(e.id);
for (const id of idsCaminantes) {
  comprobar(!!ESCENAS.vision.npcs[id], "The walker " + id + " must be in the vision scene");
  comprobar(caminantes[id] > 0 && caminantes[id] < 1, "The walker " + id + " must start halfway along the path");
  comprobar(!usadosCap8.has(id), "The walker " + id + " must not be someone you have to talk to in chapter 8");
}
for (const clave of Object.keys(ESCENAS)) {
  if (clave !== "vision") comprobar(!ESCENAS[clave].caminantes, clave + ": the walkers of the bar are only in the vision");
}

// The engine: the loop moves the walkers, they take the bar with the right
// hand, they take a fruit and eat it; and in the tent the camera centers
// on whoever speaks.
comprobar(mainReto.includes("actualizarCaminantes(dt)"), "The loop must update the walkers");
const enTomar = mainReto.indexOf("function tomarBarra");
comprobar(enTomar >= 0 && mainReto.indexOf('crearAgarre(npc, "der"', enTomar) > 0, "The walkers must take the bar with the right hand");
comprobar(mainReto.includes("frutoCercano") && mainReto.includes("darFruto"), "The walkers must take a fruit from the tree and eat it");
comprobar(mainReto.includes("const hablante = linea.q && posicionDe(linea.q)"), "The camera must center on whoever speaks, in any scene");
comprobar(mainReto.includes('G.claveEscena === "tienda"'), "In the tent, the camera opens to one side if Nephi covers whoever speaks");

console.log("   talks in the tent: " + pasosTienda.length + " steps in " + capitulosTienda.size + " chapters; bar walkers: " + idsCaminantes.join(", "));

// ---------- 18. The accounts, the cloud and the guest mode ----------
seccion("18. The accounts, the cloud and the guest mode");

// A fake storage: the game saves in localStorage, which does not exist in Node.
const almacen = new Map();
globalThis.localStorage = {
  getItem: (k) => (almacen.has(k) ? almacen.get(k) : null),
  setItem: (k, v) => almacen.set(k, String(v)),
  removeItem: (k) => almacen.delete(k),
  key: (i) => Array.from(almacen.keys())[i] ?? null,
  get length() { return almacen.size; }
};

// The username.
comprobar(C.normalizarUsuario("  Nefi  ") === "nefi", "The username is normalized to lowercase");
comprobar(C.normalizarUsuario("NEFI") === C.normalizarUsuario("nefi"), "The username is case insensitive");
comprobar(C.usuarioValido("nefi"), "A normal username is valid");
comprobar(C.usuarioValido("the-family.1"), "A username with a dot and a dash is valid");
comprobar(!C.usuarioValido("ab"), "A username of less than 3 characters is not valid");
comprobar(!C.usuarioValido("with space"), "A username with spaces is not valid");
comprobar(!C.usuarioValido("correo@ejemplo.com"), "An email is not a valid username");
comprobar(!C.usuarioValido("a".repeat(33)), "A username of more than 32 characters is not valid");

// The derivation of the keys: same key and same salt, same keys.
const sal = C.aleatorio(16);
const claves = await C.derivarClaves("clave-de-prueba", sal, 10000);
const otras = await C.derivarClaves("clave-de-prueba", sal, 10000);
comprobar(claves.cifrado.length === 32, "The encryption key is 32 bytes");
comprobar(claves.autenticacion.length === 32, "The fingerprint is 32 bytes");
comprobar(claves.cifrado.every((b, i) => b === otras.cifrado[i]), "The same key and salt give the same encryption key");
comprobar(claves.autenticacion.every((b, i) => b === otras.autenticacion[i]), "The same key and salt give the same fingerprint");
comprobar(!claves.cifrado.every((b, i) => b === claves.autenticacion[i]), "The encryption key and the fingerprint are different");
const conOtraClave = await C.derivarClaves("otra-clave", sal, 10000);
comprobar(conOtraClave.cifrado.some((b, i) => b !== claves.cifrado[i]), "A different key gives a different encryption key");
const conOtraSal = await C.derivarClaves("clave-de-prueba", C.aleatorio(16), 10000);
comprobar(conOtraSal.cifrado.some((b, i) => b !== claves.cifrado[i]), "A different salt gives a different encryption key");

// Base64 round trip.
const bytes = C.aleatorio(37);
comprobar(C.deBase64(C.aBase64(bytes)).every((b, i) => b === bytes[i]), "The base64 round trip is the same");

// Encrypting and decrypting the saved game.
const partida = JSON.stringify({ version: 1, estado: { capitulo: 7, diario: [{ ref: "1 Nephi 7:16", texto: "Y happened ".repeat(200) }] } });
const paquete = await C.cifrarTexto(partida, claves.cifrado);
comprobar(typeof paquete.iv === "string" && paquete.iv.length > 0, "The encrypted package carries the iv");
comprobar(typeof paquete.datos === "string" && paquete.datos.length > 0, "The encrypted package carries the data");
comprobar(!paquete.datos.includes("Nephi"), "The encrypted text does not let the saved game be seen");
comprobar((await C.descifrarTexto(paquete, claves.cifrado)) === partida, "The saved game decrypts just as it was");
let falloDescifrado = false;
try {
  await C.descifrarTexto(paquete, conOtraClave.cifrado);
} catch (e) {
  falloDescifrado = true;
}
comprobar(falloDescifrado, "With another key the saved game cannot be decrypted");
let falloPaquete = false;
try {
  await C.descifrarTexto({ iv: "xx", datos: "yy" }, claves.cifrado);
} catch (e) {
  falloPaquete = true;
}
comprobar(falloPaquete, "A broken package cannot be decrypted");
const tamano = await C.cifrarTexto(partida.repeat(40), claves.cifrado);
comprobar(tamano.datos.length < partida.length * 40, "The compressed saved game takes up less than uncompressed");

// The guest mode: without an account nothing is saved.
almacen.clear();
const partidaCompleta = { version: 1, estado: { capitulo: 3 }, maxCapitulo: 3 };
comprobar(G.guardar(partidaCompleta, null) === false, "Without an account, saving returns false");
comprobar(almacen.size === 0, "Without an account nothing is written to storage");
comprobar(G.cargarGuardado(null) === null, "Without an account there is no saved game");

// Each account has its own slot.
comprobar(G.guardar(partidaCompleta, "nefi") === true, "With an account, the game is saved");
comprobar(G.guardar({ ...partidaCompleta, maxCapitulo: 9 }, "sariah") === true, "The second account also saves");
comprobar(G.cargarGuardado("nefi").maxCapitulo === 3, "The first account recovers its game");
comprobar(G.cargarGuardado("sariah").maxCapitulo === 9, "The second account recovers its own");
comprobar(G.cargarGuardado("nefi").maxCapitulo !== G.cargarGuardado("sariah").maxCapitulo, "The accounts do not overwrite each other");
comprobar(G.listarCuentas().length === 2, "Both accounts are listed");
G.borrarGuardado("nefi");
comprobar(G.cargarGuardado("nefi") === null, "When deleting an account, its game disappears");
comprobar(G.cargarGuardado("sariah") !== null, "When deleting an account, the others remain");

// The old slot is kept so it can be imported.
almacen.clear();
almacen.set("nefi-rpg-en-v1", JSON.stringify(partidaCompleta));
comprobar(G.cargarGuardadoLocal().maxCapitulo === 3, "The old game can be read to import it");
comprobar(G.cargarGuardado("nefi") === null, "The old game does not appear in an account's slot");

// The session saved on the device.
almacen.clear();
comprobar(C.leerSesion() === null, "Without a saved session there is none");
C.guardarSesion({ nombre: "nefi", token: "abc", expira: 123 });
const sesion = C.leerSesion();
comprobar(sesion && sesion.nombre === "nefi" && sesion.token === "abc", "The session is saved and read");
comprobar(JSON.parse(almacen.get(C.CLAVE_SESION)).api === C.BASE_NUBE, "The session saves the API that issued it");
almacen.set(C.CLAVE_SESION, JSON.stringify({ nombre: "nefi", token: "local", expira: 123 }));
comprobar(C.leerSesion() === null, "An old session without an API is not reused");
almacen.set(C.CLAVE_SESION, JSON.stringify({ nombre: "nefi", token: "ajeno", expira: 123, api: "https://otro.example" }));
comprobar(C.leerSesion() === null, "A session from another API is not reused in this one");
C.guardarSesion({ nombre: "nefi", token: "abc", expira: 123 });
C.borrarSesion();
comprobar(C.leerSesion() === null, "When logging out, the session is deleted");

// The game (Worker) and a local panel opened in the same origin do not share
// session or encryption key.
{
  const previoAlmacen = globalThis.localStorage;
  const previoDocument = globalThis.document;
  const previoLocation = globalThis.location;
  const guardado = new Map();
  globalThis.localStorage = {
    getItem: (k) => (guardado.has(k) ? guardado.get(k) : null),
    setItem: (k, v) => guardado.set(k, String(v)),
    removeItem: (k) => guardado.delete(k)
  };
  try {
    globalThis.location = { origin: "https://lmrpg.elnodo.cc" };
    globalThis.document = { querySelector: () => ({ content: "https://nefi-rpg-en.davburgos7.workers.dev" }) };
    const worker = await import(new URL("../src/engine/cuenta.js?prueba=worker", import.meta.url).href);
    globalThis.document = { querySelector: () => null };
    const local = await import(new URL("../src/engine/cuenta.js?prueba=local", import.meta.url).href);
    comprobar(worker.BASE_NUBE === "https://nefi-rpg-en.davburgos7.workers.dev" && local.BASE_NUBE === "",
      "The game Worker and the local panel use different APIs");
    worker.guardarSesion({ nombre: "calarcon", token: "token-worker", expira: 123 });
    local.guardarSesion({ nombre: "calarcon", token: "token-local", expira: 123 });
    comprobar(worker.leerSesion()?.token === "token-worker" && local.leerSesion()?.token === "token-local",
      "Entering the local panel does not overwrite the Worker's session");
    worker.guardarClaveLocal("calarcon", new Uint8Array([1, 2, 3]));
    local.guardarClaveLocal("calarcon", new Uint8Array([4, 5, 6]));
    comprobar(worker.leerClaveLocal("calarcon")[0] === 1 && local.leerClaveLocal("calarcon")[0] === 4,
      "The Worker and the local panel do not share the encryption key");
    local.borrarSesion();
    comprobar(worker.leerSesion()?.token === "token-worker", "Logging out of the local panel does not close the game's session");
  } finally {
    globalThis.localStorage = previoAlmacen;
    globalThis.document = previoDocument;
    globalThis.location = previoLocation;
  }
}

// The game code: the guest leaves no trace and the account panel exists.
const mainTexto = fs.readFileSync(new URL("../src/main.js", import.meta.url), "utf8");
comprobar(mainTexto.includes("if (!cuenta) return;"), "Without an account, guardarProgreso saves nothing");
comprobar(mainTexto.includes('id: "invitado"'), "The title offers play as a guest");
comprobar(mainTexto.includes("the game is not saved"), "The title warns that without an account nothing is saved");
comprobar(mainTexto.includes("restaurarCuenta()"), "On startup the session of this device is recovered");
comprobar(mainTexto.includes("programarSubida()"), "The changes are uploaded to the cloud");
comprobar(mainTexto.includes("cifrarTexto"), "The game is encrypted before uploading it");
comprobar(mainTexto.includes("descifrarTexto"), "The game is decrypted when downloading it");
const html = fs.readFileSync(new URL("../index.html", import.meta.url), "utf8");
comprobar(html.includes('id="cuenta-usuario"') && html.includes('id="cuenta-clave"'), "The account panel asks for username and password");
comprobar(html.includes('id="titulo-nota"'), "The title has room to warn about the guest mode");

// The Worker: the API and what the server saves.
const worker = fs.readFileSync(new URL("../cloud/src/index.js", import.meta.url), "utf8");
comprobar(worker.includes('ruta === "/api/registro"'), "The Worker creates accounts");
comprobar(worker.includes('ruta === "/api/sesion"'), "The Worker opens sessions");
comprobar(worker.includes('ruta === "/api/progreso"'), "The Worker saves the game");
comprobar(worker.includes("huella: ficha.huella") === false, "The Worker does not return the user's fingerprint");
comprobar(worker.includes("iteraciones: ficha.iteraciones"), "The Worker returns the salt and the iterations");
comprobar(worker.includes("Bearer "), "The Worker asks for the token in the header");
comprobar(worker.includes("CUENTAS_POR_EQUIPO"), "The Worker limits the accounts per device");
comprobar(worker.includes('env.ASSETS.fetch(req)'), "The Worker also serves the game");


// ---------- 19. The cloud Worker ----------
seccion("19. The cloud Worker: the fake KV");

// The Worker really runs, against a fake in-memory KV: that way
// it checks what it does, not what it seems to do.
const Worker = (await import("../cloud/src/index.js")).default;

function entornoDePrueba() {
  const mapa = new Map();
  const metadatos = new Map();
  const kv = {
    mapa,
    metadatos,
    async get(clave) { return mapa.has(clave) ? mapa.get(clave) : null; },
    async put(clave, valor, opciones) {
      mapa.set(clave, valor);
      if (opciones && opciones.metadata !== undefined) metadatos.set(clave, opciones.metadata);
    },
    async delete(clave) { mapa.delete(clave); metadatos.delete(clave); },
    // The list of keys: in pages of a thousand and with their metadata, like the KV.
    async list({ prefix = "", cursor } = {}) {
      const nombres = [...mapa.keys()].filter((k) => k.startsWith(prefix)).sort();
      const desde = cursor ? Number(cursor) : 0;
      const pagina = nombres.slice(desde, desde + 1000);
      const completa = desde + pagina.length >= nombres.length;
      return {
        keys: pagina.map((name) => ({ name, metadata: metadatos.has(name) ? metadatos.get(name) : null })),
        list_complete: completa,
        cursor: completa ? "" : String(desde + pagina.length)
      };
    }
  };
  return {
    kv,
    env: {
      NEFI: kv,
      ASSETS: { async fetch() { return new Response("the game", { status: 200 }); } }
    }
  };
}

async function llamar(entorno, ruta, opciones = {}) {
  const cabeceras = Object.assign({ "CF-Connecting-IP": "10.0.0.1" }, opciones.headers || {});
  const peticion = new Request(
    "https://juego.example" + ruta,
    Object.assign({}, opciones, { headers: cabeceras })
  );
  const respuesta = await Worker.fetch(peticion, entorno.env);
  let cuerpo = null;
  try {
    cuerpo = await respuesta.json();
  } catch (e) {
    cuerpo = null;
  }
  return { estado: respuesta.status, cuerpo };
}

const cuerpoJson = (datos) => ({
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify(datos)
});
const HUELLA = "a".repeat(44);
const SAL = "s".repeat(24);
const cuenta = (usuario, huella = HUELLA) => cuerpoJson({ usuario, salt: SAL, iteraciones: 600000, huella });

// The health check.
const p1 = entornoDePrueba();
comprobar((await llamar(p1, "/api/salud")).estado === 200, "The Worker answers the health check");

// Creating the account.
const creado = await llamar(p1, "/api/registro", cuenta("nefi"));
comprobar(creado.estado === 200 && typeof creado.cuerpo.token === "string", "The Worker creates the account and opens the session");
comprobar(creado.cuerpo.expira > Date.now(), "The session says when it expires");

// The public card: the salt and the iterations, never the fingerprint.
const publica = await llamar(p1, "/api/usuario/nefi");
comprobar(publica.estado === 200 && publica.cuerpo.salt === SAL && publica.cuerpo.iteraciones === 600000,
  "The Worker returns the salt and the iterations");
comprobar(publica.cuerpo.huella === undefined, "The Worker does not return the fingerprint");
comprobar((await llamar(p1, "/api/usuario/otro")).estado === 404, "A user that does not exist has no card");

// A repeated name is not a new account.
const repetido = await llamar(p1, "/api/registro", cuenta("nefi"));
comprobar(repetido.estado === 409, "A repeated user is told that it already exists");

// And that is why the team still has its five accounts.
let creadas = 0;
for (let i = 2; i <= 6; i++) {
  const r = await llamar(p1, "/api/registro", cuenta("nefi" + i));
  if (r.estado === 200) creadas++;
}
comprobar(creadas === 4, "The repeated name does not use up the team's account quota");
const sexta = await llamar(p1, "/api/registro", cuenta("nefi7"));
comprobar(sexta.estado === 429, "The sixth account from the same team does not go through");

// Signing in: the right fingerprint opens the session, the wrong one does not.
const mala = await llamar(p1, "/api/sesion", cuerpoJson({ usuario: "nefi", huella: "b".repeat(44) }));
comprobar(mala.estado === 401, "A wrong password does not open a session");
const buena = await llamar(p1, "/api/sesion", cuerpoJson({ usuario: "nefi", huella: HUELLA }));
comprobar(buena.estado === 200 && typeof buena.cuerpo.token === "string", "With the right fingerprint the session opens");
const token = buena.cuerpo.token;

// The game goes back and forth, and only its owner sees it.
const guardado = await llamar(p1, "/api/progreso", {
  method: "POST",
  headers: { "Content-Type": "application/json", Authorization: "Bearer " + token },
  body: JSON.stringify({ iv: "iv-de-prueba", datos: "datos-cifrados", actualizado: 1234 })
});
comprobar(guardado.estado === 200 && guardado.cuerpo.ok === true, "The encrypted game is saved");
const leido = await llamar(p1, "/api/progreso", { headers: { Authorization: "Bearer " + token } });
comprobar(leido.cuerpo.datos === "datos-cifrados" && leido.cuerpo.iv === "iv-de-prueba", "The encrypted game comes back as it was");
const otro = await llamar(p1, "/api/sesion", cuerpoJson({ usuario: "nefi2", huella: HUELLA }));
const ajeno = await llamar(p1, "/api/progreso", { headers: { Authorization: "Bearer " + otro.cuerpo.token } });
comprobar(ajeno.estado === 200 && ajeno.cuerpo.datos === undefined, "A user does not see another one's game");
comprobar((await llamar(p1, "/api/progreso")).estado === 401, "Without a token there is no game");
comprobar((await llamar(p1, "/api/progreso", { method: "DELETE", headers: { Authorization: "Bearer " + token } })).estado === 200,
  "The game can be deleted");
comprobar((await llamar(p1, "/api/progreso", { headers: { Authorization: "Bearer " + token } })).cuerpo.datos === undefined,
  "The deleted game is no longer there");

// The cap of the body is not skipped by removing the length header.
const enorme = JSON.stringify({ iv: "aa", datos: "x".repeat(400000) });
const conLargo = await llamar(p1, "/api/progreso", {
  method: "POST",
  headers: { "Content-Type": "application/json", Authorization: "Bearer " + token },
  body: enorme
});
comprobar(conLargo.estado === 400, "A 400 KB game is not saved");
const flujo = new ReadableStream({
  start(c) { c.enqueue(new TextEncoder().encode(enorme)); c.close(); }
});
const porTrozos = await llamar(p1, "/api/progreso", {
  method: "POST",
  headers: { "Content-Type": "application/json", Authorization: "Bearer " + token },
  body: flujo,
  duplex: "half"
});
comprobar(porTrozos.estado === 400, "The body without content-length also respects the cap");
const mediana = new ReadableStream({
  start(c) { c.enqueue(new TextEncoder().encode(JSON.stringify({ iv: "aa", datos: "x".repeat(260000) }))); c.close(); }
});
const porTrozosMedio = await llamar(p1, "/api/progreso", {
  method: "POST",
  headers: { "Content-Type": "application/json", Authorization: "Bearer " + token },
  body: mediana,
  duplex: "half"
});
comprobar(porTrozosMedio.estado === 400, "Without content-length the game's cap is respected too");

// The visits: with a valid identifier, and capped per team.
const visitaMala = await llamar(p1, "/api/visita", cuerpoJson({ sesion: "corto" }));
comprobar(visitaMala.estado === 400, "An invalid visit identifier is not saved");
const visita = await llamar(p1, "/api/visita", cuerpoJson({ sesion: "visit-session-1234", evento: "inicio", capitulo: 3 }));
comprobar(visita.estado === 200, "The visit is registered");
comprobar(p1.kv.mapa.has("v:visit-session-1234"), "The visit stays in the KV");
comprobar(JSON.parse(p1.kv.mapa.get("v:visit-session-1234")).capitulo === 3, "The visit keeps the chapter");

// The Worker's visits keep the visitor's IP, be it IPv4 or IPv6: it is the one
// used by the statistics and the per-team caps.
const pIp = entornoDePrueba();
await Worker.fetch(new Request("https://juego.example/api/visita", {
  method: "POST",
  headers: { "Content-Type": "application/json", "CF-Connecting-IP": "2806:288:26:dc6c:467:e9ff:fea9:8bf9" },
  body: JSON.stringify({ sesion: "sesion-ipv6-1234", evento: "inicio" })
}), pIp.env);
const registroIp = pIp.kv.mapa.get("v:sesion-ipv6-1234");
comprobar(typeof registroIp === "string" && JSON.parse(registroIp).ip === "2806:288:26:dc6c:467:e9ff:fea9:8bf9",
  "The Worker keeps the visitor's IP in the visits");

const p2 = entornoDePrueba();
let codigoVisita = 0;
for (let i = 0; i < 2001; i++) {
  const r = await Worker.fetch(new Request("https://juego.example/api/visita", {
    method: "POST",
    headers: { "Content-Type": "application/json", "CF-Connecting-IP": "10.0.0.9" },
    body: JSON.stringify({ sesion: "sesion-de-visita-" + i })
  }), p2.env);
  codigoVisita = r.status;
}
comprobar(codigoVisita === 429, "The visit notices are capped per team");

// The attempts to sign in with the wrong password are capped too.
const p3 = entornoDePrueba();
let codigoEntrada = 0;
for (let i = 0; i < 31; i++) {
  codigoEntrada = (await llamar(p3, "/api/sesion", cuerpoJson({ usuario: "nadie", huella: HUELLA }))).estado;
}
comprobar(codigoEntrada === 429, "The failed sign-in attempts are capped");

// And everybody's accounts have a daily cap.
const p4 = entornoDePrueba();
let codigoDia = 0;
for (let i = 0; i < 201; i++) {
  codigoDia = (await llamar(p4, "/api/registro", {
    method: "POST",
    headers: { "Content-Type": "application/json", "CF-Connecting-IP": "10.1.0." + i },
    body: JSON.stringify({ usuario: "usr" + i, salt: SAL, iteraciones: 600000, huella: HUELLA })
  })).estado;
}
comprobar(codigoDia === 429, "Everybody's accounts have a daily cap");

// The local server is the mirror of the Worker: it carries the same caps.
const servidor = fs.readFileSync(new URL("../tools/servidor.py", import.meta.url), "utf8");
comprobar(servidor.includes("CUENTAS_POR_DIA = 200") && servidor.includes("CUENTAS_POR_EQUIPO = 5"),
  "The local server has the same caps as the Worker");
comprobar(servidor.includes("intento_fallido"), "The local server counts the failed attempts");
comprobar(servidor.includes("VISITAS_POR_EQUIPO"), "The local server caps the visit notices");
comprobar(servidor.includes("SAL_RE") && servidor.includes("HUELLA_RE"),
  "The local server validates the salt and the fingerprint like the Worker");
comprobar(servidor.includes("CF-Connecting-IP") && servidor.includes("def ip_cliente"),
  "The local server takes the visitor's real IP when it comes through the tunnel");
comprobar(!servidor.includes("ip = self.client_address[0]"),
  "The local server no longer records the socket's IP in the visits nor in the caps");
comprobar(servidor.includes("def ip_para_reporte") && servidor.includes('ETIQUETA_IPV6 = "IPv6"'),
  "The local server reports only IPv4 and labels the IPv6 ones");
comprobar(servidor.includes('"ip": ip_para_reporte(ip)') && servidor.includes('"origen": ip'),
  "The visit keeps the reported IP and, apart from it, the real address");
// ---------- 20. Chapters 19 to 22: the closing of 1 Nephi ----------
seccion("20. Chapters 19 to 22: the plates, the vineyard, the islands and the judgment");

// The four chapters that close 1 Nephi: each one with its world and its steps.
const cierreDeNefi = [
  { id: 19, escena: "santuario", pasos: 7 },
  { id: 20, escena: "vina", pasos: 6 },
  { id: 21, escena: "islas", pasos: 6 },
  { id: 22, escena: "juicio", pasos: 6 }
];
for (const info of cierreDeNefi) {
  const cap = CAPITULOS.find((c) => c.id === info.id);
  comprobar(!!cap, "Missing chapter " + info.id);
  if (!cap) continue;
  comprobar(cap.cita === "1 Nephi " + info.id, "Chapter " + info.id + " must cite 1 Nephi " + info.id);
  comprobar(cap.escena === info.escena, "Chapter " + info.id + " must take place in " + info.escena);
  comprobar(cap.pasos.length === info.pasos, "Chapter " + info.id + " must have " + info.pasos + " steps, it has " + cap.pasos.length);
  comprobar(cap.intro.length > 100, "Chapter " + info.id + " needs an introduction");
  // No chapter can start inside the zone of its first event.
  const datos = ESCENAS[info.escena];
  const ini = (datos && datos.inicio) || cap.inicio;
  for (const ev of cap.pasos[0].eventos || []) {
    if (ev.tipo !== "zona") continue;
    const z = (datos.zonas || {})[ev.id];
    if (!z) continue;
    const d = Math.hypot(ini.x - z.x, ini.z - z.z);
    comprobar(d > z.r + 0.4, "Chapter " + info.id + " starts inside the zone " + ev.id);
  }
}

// Chapter 19 changes scene at the end: from the sanctuary to the mountains.
const cap19 = CAPITULOS.find((c) => c.id === 19);
comprobar(!!cap19, "Chapter 19 is missing");
if (cap19) {
  const ultimo = cap19.pasos.length - 1;
  comprobar(cap19.pasos[ultimo].escena === "montes", "Chapter 19 must end in the mountains");
  comprobar(J.escenaDePaso(cap19, ultimo) === "montes", "The last step of chapter 19 must be in the mountains");
  comprobar(J.escenaDePaso(cap19, 0) === "santuario", "Chapter 19 starts in the sanctuary");
  comprobar(!!(ESCENAS.montes.salidas || {}).santuario, "The mountains must have an exit from the sanctuary");
}

// The new worlds bring what the script asks of them.
const mundoSantuario = construirEscena("santuario", {});
comprobar(!!mundoSantuario.especiales.arbol, "santuario: the tree of life is missing");
const mundoMontes = construirEscena("montes", {});
comprobar(!!mundoMontes.especiales.voz, "montes: the voice of the Lord is missing");
const mundoVina = construirEscena("vina", {});
comprobar(!!mundoVina.especiales.barra, "vina: the iron rod is missing");
const mundoIslas = construirEscena("islas", {});
comprobar(!!mundoIslas.especiales.voz, "islas: the voice of the Lord is missing");
const mundoJuicio = construirEscena("juicio", {});
comprobar(!!mundoJuicio.especiales.barra, "juicio: the iron rod is missing");
comprobar(!!mundoJuicio.especiales.vid, "juicio: the great vine is missing");

// The twelve apostles have a model, and they are where the story puts them.
for (const id of ["apostol1", "apostol2", "apostol3", "apostol4"]) {
  comprobar(!!FICHAS_PERSONAJE[id], "Missing the card " + id);
  comprobar(tieneModelo(id), "The character " + id + " should have a model");
}
comprobar(!!ESCENAS.vina.npcs.apostol1 && !!ESCENAS.juicio.npcs.apostol4, "The apostles must be in the vineyard and in the judgment");
comprobar(!!ESCENAS.islas.npcs.apostol1, "The apostles must be in the islands");

// The new dialogues quote verses that really exist.
const dialogosNuevos = ["c19_planchas", "c19_arbol", "c19_cumbres", "c20_fuente", "c20_apostoles", "c21_isla", "c21_mar", "c22_explanada", "c22_juan"];
for (const id of dialogosNuevos) {
  const d = DIALOGOS[id];
  comprobar(!!d, "Missing the dialogue " + id);
  if (!d) continue;
  const citas = d.lineas.filter((l) => l.v);
  comprobar(citas.length > 0, "The dialogue " + id + " must quote a verse of 1 Nephi");
  for (const l of citas) {
    const lista = VERSICULOS[l.v[0]] || {};
    comprobar(!!lista[l.v[1]], "The dialogue " + id + " quotes a verse that does not exist: " + l.v.join(":"));
  }
}

// The terrain cannot overflow: if a height blows up, the mesh
// breaks with infinite values and the world stops being drawn.
for (const [clave, datos] of Object.entries(ESCENAS)) {
  const fnAltura = datos.altura;
  if (typeof fnAltura !== "function") continue;
  let mayor = 0;
  let desbordada = null;
  for (let i = 0; i <= 40 && !desbordada; i++) {
    for (let j = 0; j <= 40; j++) {
      const x = -115 + (230 * i) / 40;
      const z = -115 + (230 * j) / 40;
      const v = fnAltura(x, z);
      if (!Number.isFinite(v)) {
        desbordada = x + "," + z + " = " + v;
        break;
      }
      mayor = Math.max(mayor, Math.abs(v));
    }
  }
  comprobar(!desbordada, "The height of the scene " + clave + " overflows: " + (desbordada || ""));
  comprobar(mayor < 120, "The height of the scene " + clave + " reaches " + mayor.toFixed(1) + " units");
}

// Every new chapter leaves its mark in the journal.
const diarioFinal = estadoFinal.diario.length;
comprobar(diarioFinal >= 40, "The final journal should have at least 40 entries, it has " + diarioFinal);
const conRef = estadoFinal.diario.filter((e) => /^1 Nephi (19|20|21|22):/.test(e.ref || "")).length;
comprobar(conRef >= 10, "The journal should keep at least ten entries from chapters 19 to 22, there are " + conRef);

// The game ends where 1 Nephi ends.
const ultimoCapitulo = CAPITULOS[CAPITULOS.length - 1];
comprobar(ultimoCapitulo.id === 22, "The last chapter of the game must be the 22nd");
comprobar(ultimoCapitulo.cita === "1 Nephi 22", "The last chapter must cite 1 Nephi 22");
comprobar(TEXTO_FINAL.join(" ").includes("chapters 1 to 22"), "The final text must talk about chapters 1 to 22");
console.log("   closing of 1 Nephi: " + cierreDeNefi.map((i) => i.id).join(", ") + " (" + dialogosNuevos.length + " new dialogues)");

// ---------- 21. The statistics: calarcon only ----------
seccion("21. The game statistics: calarcon only");

// The shape of the data, without a browser.
const E = await import("../src/engine/estadisticas.js");
comprobar(E.ADMIN === "calarcon", "The administrator of the statistics is calarcon");
comprobar(E.esAdministrador("calarcon") && E.esAdministrador(" Calarcon "), "calarcon is the administrator, with capital letters or without them");
comprobar(!E.esAdministrador("nefi") && !E.esAdministrador("calarcon2") && !E.esAdministrador("") && !E.esAdministrador(null),
  "The other users are not administrators");
comprobar(E.duracion(0) === "0 s" && E.duracion(59) === "59 s", "The short durations go in seconds");
comprobar(E.duracion(60) === "1 min 00 s" && E.duracion(3661) === "1 h 01 min", "The long durations go in minutes and hours");
comprobar(E.duracion(-5) === "0 s" && E.duracion("nothing") === "0 s", "A duration that is not a number counts as zero");
comprobar(E.fecha(0) === "—" && E.fecha(null) === "—", "Without a date a dash is shown");
comprobar(E.fecha(new Date(2026, 0, 2, 3, 4).getTime()) === "02/01/2026 03:04", "The date is shown as day, month, year and time");
comprobar(E.navegador("Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/120.0.0.0 Safari/537.36") === "Chrome 120 · Windows",
  "Chrome on Windows is recognized");
comprobar(E.navegador("Mozilla/5.0 (Android 14; Mobile) Chrome/120.0.0.0 Mobile Safari/537.36") === "Chrome 120 · Android",
  "Chrome on Android is recognized");
comprobar(E.navegador("Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) Version/17.0 Mobile/15E148 Safari/604.1") === "Safari 17 · iOS",
  "Safari on iPhone is recognized");
comprobar(E.navegador("Mozilla/5.0 (X11; Linux x86_64; rv:121.0) Gecko/20100101 Firefox/121.0") === "Firefox 121 · Linux",
  "Firefox on Linux is recognized");
comprobar(E.navegador("") === "—" && E.navegador("curl/8.0") === "Other", "An unknown browser is shown as Other");
comprobar(E.paisNombre("").startsWith("—") && E.paisNombre("MX").startsWith("MX"), "The country is shown with its code and its name");

// The Worker: the visits keep who and where from, and only calarcon's session
// gets the statistics.
const p5 = entornoDePrueba();
const admin = await llamar(p5, "/api/registro", cuenta("calarcon"));
const tokenAdmin = admin.cuerpo.token;
const jugador = await llamar(p5, "/api/registro", cuenta("nefi"));
const tokenNefi = jugador.cuerpo.token;
comprobar(admin.estado === 200 && jugador.estado === 200, "The two accounts of the test are created");

const visitaCon = (sesion, ip, pais, agente, token) => llamar(p5, "/api/visita", {
  method: "POST",
  headers: { "Content-Type": "application/json", "CF-Connecting-IP": ip, "CF-IPCountry": pais, "User-Agent": agente },
  body: JSON.stringify({ sesion, evento: "inicio", capitulo: 2, token })
});
const CHROME = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/120.0.0.0 Safari/537.36";
const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) Version/17.0 Mobile/15E148 Safari/604.1";
const v1 = await visitaCon("visita-decalarcon-0001", "201.1.2.3", "MX", CHROME, tokenAdmin);
const v2 = await visitaCon("visita-de-nefi-0002", "201.1.2.3", "MX", CHROME, tokenNefi);
const v3 = await visitaCon("guest-visit-0003", "198.51.100.7", "US", IPHONE, "");
comprobar(v1.estado === 200 && v2.estado === 200 && v3.estado === 200, "The three visits are registered");

const ficha1 = JSON.parse(p5.kv.mapa.get("v:visita-decalarcon-0001"));
comprobar(ficha1.usuario === "calarcon", "The visit keeps the user of the session");
comprobar(ficha1.ip === "201.1.2.3" && ficha1.pais === "MX", "The visit keeps the IP and the country");
comprobar(ficha1.agente.includes("Chrome/120"), "The visit keeps the browser");
comprobar(JSON.parse(p5.kv.mapa.get("v:guest-visit-0003")).usuario === "", "The visit without a session belongs to a guest");
await visitaCon("visita-token-falso-0004", "198.51.100.7", "US", "curl/8.0", "token-que-no-existe");
comprobar(JSON.parse(p5.kv.mapa.get("v:visita-token-falso-0004")).usuario === "", "A fake token does not attribute the visit to anyone");
comprobar(p5.kv.metadatos.get("v:visita-decalarcon-0001").us === "calarcon", "The visit's key carries its summary in the metadata");
// A phone that changes network in the middle of the game: the visit moves to the new IP.
await visitaCon("guest-visit-0003", "198.51.100.7", "US", IPHONE, "");
comprobar(JSON.parse(p5.kv.mapa.get("v:guest-visit-0003")).ip === "198.51.100.7", "The visit changes IP if the player changes network");
comprobar(p5.kv.metadatos.get("u:calarcon").creado > 0, "The user's key carries the registration date in the metadata");

comprobar((await llamar(p5, "/api/estadisticas")).estado === 401, "Without a session there are no statistics");
comprobar((await llamar(p5, "/api/estadisticas", { headers: { Authorization: "Bearer " + tokenNefi } })).estado === 403,
  "A normal player does not see the statistics");
comprobar((await llamar(p5, "/api/estadisticas", { headers: { Authorization: "Bearer not-a-token" } })).estado === 401,
  "A token that does not exist does not open the statistics");
const est = await llamar(p5, "/api/estadisticas", { headers: { Authorization: "Bearer " + tokenAdmin } });
comprobar(est.estado === 200, "calarcon sees the statistics");
const d = est.cuerpo;
comprobar(d.resumen.visitas === 4, "The summary counts the four visits");
comprobar(d.resumen.visitantes === 2, "The summary counts two different IPs");
comprobar(d.resumen.usuarios === 2, "The summary counts the two registered users");
comprobar(d.resumen.tiempo === 0 && d.resumen.media === 0, "With no time played, the time connected is zero");
comprobar(d.truncado === false, "The statistics are not truncated");
const filaIp = d.ips.find((x) => x.ip === "201.1.2.3");
comprobar(filaIp && filaIp.visitas === 2 && filaIp.pais === "MX" && filaIp.usuarios.includes("calarcon") && filaIp.usuarios.includes("nefi"),
  "The row of the IP groups its visits and its users");
const filaInvitado = d.ips.find((x) => x.ip === "198.51.100.7");
comprobar(filaInvitado && filaInvitado.visitas === 2 && filaInvitado.usuarios.length === 0 && filaInvitado.pais === "US",
  "The IP of the guests has no users");
const filaAdmin = d.usuarios.find((u) => u.nombre === "calarcon");
comprobar(filaAdmin && filaAdmin.visitas === 1 && filaAdmin.creado > 0 && filaAdmin.ips[0] === "201.1.2.3",
  "calarcon's row brings its visits, its registration date and its IP");
comprobar(d.usuarios.map((u) => u.nombre).sort().join(",") === "calarcon,nefi", "The user rows are the two accounts");
comprobar(d.sesiones.length === 4 && d.sesiones[0].inicio >= d.sesiones[3].inicio, "The recent sessions go from the newest to the oldest");

// The time connected: a long visit and an old card without a summary.
const marca = Date.now() - 60000;
await p5.kv.put("v:visita-larga-0005", "{}", {
  metadata: { i: marca, u: marca, a: 65000, c: 7, ip: "203.0.113.9", p: "ES", us: "nefi", ag: "curl/8.0" }
});
await p5.kv.put("v:visita-antigua-0006", JSON.stringify({
  inicio: marca, ultimo: marca, activo: 120000, capitulo: 1, ip: "203.0.113.9", pais: "", usuario: "", agente: "curl/7.0"
}));
const est2 = await llamar(p5, "/api/estadisticas", { headers: { Authorization: "Bearer " + tokenAdmin } });
comprobar(est2.cuerpo.resumen.visitas === 6, "The old card without metadata counts too");
comprobar(est2.cuerpo.resumen.tiempo === 185 && est2.cuerpo.resumen.media === 31, "The time connected adds up 65 s and 120 s");
comprobar(est2.cuerpo.resumen.visitantes === 3, "The old visits add their IP to the summary");
comprobar(est2.cuerpo.ips.find((x) => x.ip === "203.0.113.9").visitas === 2, "The IP of the old card groups the two visits");
comprobar(est2.cuerpo.usuarios.find((u) => u.nombre === "nefi").tiempo === 65, "nefi's time is the one of its long visit");
comprobar(est2.cuerpo.truncado === false, "With few old cards nothing is truncated");

// With more than 2000 visits, the list is capped and says so.
const p6 = entornoDePrueba();
const admin6 = await llamar(p6, "/api/registro", cuenta("calarcon"));
for (let i = 0; i < 2001; i++) {
  await p6.kv.put("v:visita-" + i, "{}", {
    metadata: { i: 1, u: 1, a: 0, c: 0, ip: "10.0.0." + (i % 5), p: "", us: "", ag: "" }
  });
}
const est6 = await llamar(p6, "/api/estadisticas", { headers: { Authorization: "Bearer " + admin6.cuerpo.token } });
comprobar(est6.estado === 200 && est6.cuerpo.truncado === true && est6.cuerpo.resumen.visitas === 2000,
  "With more than 2000 visits the list is capped and says so");
comprobar(est6.cuerpo.resumen.visitantes === 5, "The capped visits still group the IPs well");

// The game and the two servers: the pieces are in their place.
const mainStats = fs.readFileSync(new URL("../src/main.js", import.meta.url), "utf8");
comprobar(mainStats.includes("esAdministrador(cuenta.nombre)"), "The game only offers the statistics to the administrator");
comprobar(mainStats.includes("nube.estadisticas(cuenta.token)"), "The game asks for the statistics with its session");
comprobar(mainStats.includes("visitas.cuenta(cuenta.token)") && mainStats.includes("visitas.cuenta(null)"),
  "The visits carry the session when entering and drop it when leaving");
const visitasTexto = fs.readFileSync(new URL("../src/engine/visitas.js", import.meta.url), "utf8");
comprobar(visitasTexto.includes("      token,"), "The visit notice carries the token of the session");
const htmlStats = fs.readFileSync(new URL("../index.html", import.meta.url), "utf8");
comprobar(htmlStats.includes('id="estadisticas"') && htmlStats.includes('id="estadisticas-contenido"'),
  "The statistics panel exists in the page");
comprobar(servidor.includes('ruta == "/api/estadisticas"') && servidor.includes('ADMIN = "calarcon"') && servidor.includes("def resumir_visitas"),
  "The local server has the same statistics endpoint");
comprobar(worker.includes('ruta === "/api/estadisticas"') && worker.includes('const ADMIN = "calarcon"'),
  "The Worker has the statistics endpoint");
console.log("   calarcon: " + d.resumen.visitas + " visits, " + d.resumen.usuarios + " users, " + d.resumen.visitantes + " IPs");

// ---------- 22. Choose Level ----------
seccion("22. Choose Level: direct list of the available levels");

const libros = J.librosDe(CAPITULOS);
comprobar(libros.length === 1 && libros[0].nombre === "1 Nephi", "All the chapters are of the book 1 Nephi");
comprobar(libros[0].capitulos.length === CAPITULOS.length, "The book 1 Nephi groups the " + CAPITULOS.length + " chapters");
comprobar(CAPITULOS.every((c) => J.libroDe(c) === "1 Nephi"), "Every chapter says which book it comes from");
comprobar(J.libroDe({ cita: "1 Nephi 2 and 3:1-8" }) === "1 Nephi", "A citation that spans two chapters is still of 1 Nephi");
comprobar(J.libroDe({ cita: "2 Nephi 5" }) === "2 Nephi" && J.libroDe({ cita: "Mosiah 3" }) === "Mosiah", "The book is taken from the beginning of the citation");
comprobar(J.libroDe({}) === "" && J.libroDe(null) === "", "A chapter without a citation does not invent a book");
const dosLibros = J.librosDe([{ id: 1, cita: "1 Nephi 1" }, { id: 2, cita: "2 Nephi 1" }, { id: 3, cita: "1 Nephi 2" }]);
comprobar(dosLibros.length === 2 && dosLibros[0].nombre === "1 Nephi" && dosLibros[0].capitulos.length === 2 &&
  dosLibros[1].nombre === "2 Nephi" && dosLibros[1].capitulos.length === 1,
  "With two books, each one groups its chapters in order");

// The game: "Choose Level" opens the list of available levels directly.
const mainNiveles = fs.readFileSync(new URL("../src/main.js", import.meta.url), "utf8");
comprobar(mainNiveles.includes('id: "niveles", texto: "Choose Level"'), "The title and the pause menu offer «Choose Level»");
comprobar(mainNiveles.includes('const id = await ui.menu(acciones, "Choose Level");') && mainNiveles.includes("elegirNivel()"),
  "«Choose Level» opens the list of available levels");
comprobar(mainNiveles.includes("CAPITULOS.map((c) => ({"), "The level list comes from the chapters created so far");
comprobar(!mainNiveles.includes("elegirLibro()") && !mainNiveles.includes("opcionesDeLibro"),
  "The menu does not go through an intermediate screen of books");
console.log("   available levels: " + CAPITULOS.length);

// ---------- 23. The visits panel: the country of every IP ----------
seccion("23. The visits panel: the Country column");

const PAISES = await import("../src/admin/paises.js");

// Only the public is queried: the local, the private and the reserved are left without a country.
for (const ip of ["127.0.0.1", "10.0.0.5", "172.16.1.250", "172.31.255.255", "192.168.1.10", "169.254.1.1",
  "100.64.0.1", "0.0.0.0", "192.0.2.1", "198.51.100.7", "203.0.113.9", "224.0.0.1", "255.255.255.255"]) {
  comprobar(!PAISES.ipPublica(ip), "The IP " + ip + " must not be queried");
}
for (const ip of ["8.8.8.8", "1.1.1.1", "189.203.10.5", "172.15.0.1", "172.32.0.1", "100.63.255.255", "100.128.0.1", "11.0.0.1"]) {
  comprobar(PAISES.ipPublica(ip), "The IP " + ip + " must be queried");
}
for (const texto of ["", "—", "IPv6", "this computer", "unknown", "1.2.3", "1.2.3.4.5", "256.1.1.1", "01.2.3.4", "1.2.3.-4", "a.b.c.d", null, undefined]) {
  comprobar(!PAISES.ipPublica(texto), "The text " + String(texto) + " is not a public IP");
}

// The visitor table: without the computer column and with «Country» behind the IP.
const tablaServidor = {
  titulos: ["Computer", "IP", "Browser", "Visits", "Time", "Chapter", "Last time"],
  claves: ["equipo", "ip", "navegador", "visitas", "tiempo", "capitulo", "ultima vez"],
  numericas: [false, false, false, true, true, true, true],
  filas: [
    { equipo: "this computer", ip: "127.0.0.1", navegador: "Chrome 120 · Windows", visitas: "3", tiempo: "2 min 00 s", capitulo: "7", "ultima vez": "20/12/2026 08:00" },
    { equipo: "—", ip: "189.203.10.5", navegador: "Safari 17 · iOS", visitas: "1", tiempo: "45 s", capitulo: "—", "ultima vez": "19/12/2026 21:10" },
    { equipo: "—", ip: "IPv6", navegador: "Firefox 121 · Linux", visitas: "2", tiempo: "1 min 05 s", capitulo: "3", "ultima vez": "18/12/2026 12:30" }
  ],
  vacia: "There are no registered visits yet."
};
const conPais = PAISES.tablaVisitantes(tablaServidor);
comprobar(!conPais.titulos.includes("Computer") && !conPais.claves.includes("equipo"), "The visitor table no longer brings the computer column");
comprobar(conPais.titulos.join("|") === "IP|Country|Browser|Visits|Time|Chapter|Last time",
  "The Country column goes behind the IP: " + conPais.titulos.join("|"));
comprobar(conPais.numericas.join(",") === "false,false,false,true,true,true,true", "Only the numeric columns stay aligned to the right");
comprobar(conPais.filas.length === 3 && conPais.filas.every((f) => !("equipo" in f) && f.pais === ""),
  "The rows bring no computer and their country starts empty");
comprobar(conPais.filas[1].ip === "189.203.10.5" && conPais.filas[1].visitas === "1" && conPais.filas[1]["ultima vez"] === "19/12/2026 21:10",
  "The other data of every row are kept");
comprobar(conPais.vacia === tablaServidor.vacia, "The empty table keeps its message");
comprobar(tablaServidor.titulos[0] === "Computer" && tablaServidor.filas[0].equipo === "this computer", "The original table is not modified");

// The query to ipwho.is, with a fake service.
const pedidos = [];
const buscarFalso = (url) => {
  pedidos.push(url);
  const ip = url.split("/").pop();
  if (ip === "9.9.9.9") return Promise.resolve({ ok: false, json: async () => ({}) });
  if (ip === "7.7.7.7") return Promise.reject(new Error("no network"));
  return Promise.resolve({ ok: true, json: async () => ({ ip, success: true, country: "Mexico", country_code: "MX" }) });
};
const r1 = await PAISES.consultarPaises(["189.203.10.5", "127.0.0.1", "192.168.1.10", "IPv6", "189.203.10.5", "8.8.8.8"], { buscar: buscarFalso });
comprobar(r1.paises.get("189.203.10.5") === "MX" && r1.paises.get("8.8.8.8") === "MX", "The public IPs bring their country code");
comprobar(!r1.paises.has("127.0.0.1") && !r1.paises.has("192.168.1.10") && !r1.paises.has("IPv6"),
  "The local IPs, the private ones and the IPv6 label are not queried");
comprobar(pedidos.length === 2 && pedidos.every((u) => u.startsWith("https://ipwho.is/")),
  "Every public IP is queried only once in ipwho.is: " + pedidos.join(", "));
comprobar(r1.fallidas.length === 0 && r1.limite === 0, "With no failures and no limit there is nothing to retry");
comprobar(almacen.has("nefi-rpg-en:paises"), "What was queried is stored in this browser");

// When the panel is opened again, what was queried is not asked for again; what is from
// more than a month ago, is.
const PAISES2 = await import("../src/admin/paises.js?recarga=1");
const pedidos2 = [];
const recargar = (url) => {
  pedidos2.push(url);
  return Promise.resolve({ ok: true, json: async () => ({ success: true, country_code: "US" }) });
};
const r2 = await PAISES2.consultarPaises(["189.203.10.5", "8.8.8.8", "127.0.0.1"], { buscar: recargar });
comprobar(pedidos2.length === 0 && r2.paises.get("8.8.8.8") === "MX" && !r2.paises.has("127.0.0.1"),
  "When the panel is opened again, what was queried is not asked for again");
almacen.set("nefi-rpg-en:paises", JSON.stringify({
  paises: { "8.8.8.8": ["MX", Date.now() - 40 * 86400000], "1.1.1.1": ["AU", Date.now()] },
  bloqueadoHasta: 0
}));
const PAISES3 = await import("../src/admin/paises.js?recarga=2");
const r2b = await PAISES3.consultarPaises(["8.8.8.8", "1.1.1.1"], { buscar: recargar });
comprobar(pedidos2.length === 1 && pedidos2[0].endsWith("/8.8.8.8") && r2b.paises.get("8.8.8.8") === "US" && r2b.paises.get("1.1.1.1") === "AU",
  "What was stored more than a month ago is queried again: " + pedidos2.join(", "));

// What fails can be retried; what the service answers without a country, cannot.
const r3 = await PAISES.consultarPaises(["9.9.9.9", "7.7.7.7"], { buscar: buscarFalso });
comprobar(r3.paises.get("9.9.9.9") === "" && r3.paises.get("7.7.7.7") === "", "A query that fails leaves the country empty");
comprobar(r3.fallidas.join(",") === "9.9.9.9,7.7.7.7", "The failed queries are retried when refreshing: " + r3.fallidas.join(","));
const sinPais = await PAISES.consultarPaises(["5.5.5.5"], {
  buscar: async () => ({ ok: true, json: async () => ({ ip: "5.5.5.5", success: false, message: "Reserved range" }) })
});
comprobar(sinPais.paises.get("5.5.5.5") === "" && sinPais.fallidas.length === 0, "If the service answers without a country, it is not retried");
const colgado = (url, init) => new Promise((resolver, rechazar) => {
  init.signal.addEventListener("abort", () => rechazar(new Error("abortado")));
});
const r4 = await PAISES.consultarPaises(["4.4.4.4"], { buscar: colgado, espera: 30 });
comprobar(r4.fallidas.join(",") === "4.4.4.4" && r4.paises.get("4.4.4.4") === "", "A query that does not answer is cut off and retried later");

// The queries go four by four, not all at once.
let enCurso = 0;
let maximo = 0;
const lento = async () => {
  enCurso++;
  maximo = Math.max(maximo, enCurso);
  await new Promise((resolver) => setTimeout(resolver, 5));
  enCurso--;
  return { ok: true, json: async () => ({ success: true, country_code: "US" }) };
};
await PAISES.consultarPaises(Array.from({ length: 10 }, (_, i) => "11.0.0." + i), { buscar: lento });
comprobar(maximo > 1 && maximo <= 4, "At most there are four queries at a time, there were " + maximo);

// The query limit: with a 429 the querying stops and it waits for what
// Retry-After says.
const limitados = [];
const limitar = (url) => {
  limitados.push(url);
  return Promise.resolve({ ok: false, status: 429, headers: { get: (nombre) => (nombre === "Retry-After" ? "600" : null) } });
};
const r5 = await PAISES.consultarPaises(["9.9.9.9", "7.7.7.7", "6.6.6.6", "4.4.4.4", "3.3.3.3"], { buscar: limitar });
comprobar(limitados.length === 4 && r5.fallidas.length === 5 && r5.limite === 600,
  "With a 429 the querying stops and it waits for what Retry-After says: " + limitados.length + " consultas, " + r5.fallidas.length + " pendientes");
const sinInsistir = [];
const r6 = await PAISES.consultarPaises(["9.9.9.9", "3.3.3.3"], {
  buscar: (url) => { sinInsistir.push(url); return Promise.resolve({ ok: true, json: async () => ({ success: true, country_code: "US" }) }); }
});
comprobar(sinInsistir.length === 0 && r6.fallidas.length === 2 && r6.limite > 0 && r6.limite <= 600, "While the block lasts nothing is queried");
const r7 = await PAISES.consultarPaises(["3.3.3.3"], { buscar: lento, ahora: () => Date.now() + 601000 });
comprobar(r7.paises.get("3.3.3.3") === "US" && r7.limite === 0, "Once the wait is over it is queried again");

// The panel page uses the table without the computer column and with «Country».
const panelHtml = fs.readFileSync(new URL("../stats-dashboard.html", import.meta.url), "utf8");
comprobar(panelHtml.includes("tablaVisitantes(panel.tablas[0])"), "The statistics panel paints the table without the computer column and with Country");
comprobar(panelHtml.includes("await pintarPaises(visitantes, turno)") && panelHtml.includes("paisNombre(codigo)"),
  "The panel queries the country of every IP and shows it with its name");
comprobar(panelHtml.includes("duracion(limite)"), "The panel warns when ipwho.is reaches its query limit");
comprobar(!panelHtml.includes("Visitors by Computer"), "The panel header no longer speaks about computers");
console.log("   ipwho.is: " + pedidos.length + " queries in the test, " + r1.paises.size + " public IPs");

// ---------- 24. The location the player shares ----------
seccion("24. The location the player shares");

const { crearUbicacion } = await import("../src/engine/ubicacion.js");

// Sharing the location: the player asks for it, and what is sent carries the
// consent and the visit the player is in.
const enviados = [];
const ubicacion = crearUbicacion({
  geolocalizar: () => Promise.resolve({ latitude: 20.12, longitude: -87.45, accuracy_m: 25 }),
  enviar: (cuerpo) => { enviados.push(cuerpo); return Promise.resolve({ ok: true }); },
  sesion: () => "sesion-de-prueba-0001"
});
const resultadoBueno = await ubicacion.compartir("token-de-cuenta");
comprobar(resultadoBueno.ok === true && typeof resultadoBueno.mensaje === "string", "Sharing the location returns a result, never an exception");
comprobar(enviados.length === 1, "The position is sent only once");
comprobar(enviados[0].consent === true, "The position is sent with the explicit consent");
comprobar(enviados[0].latitude === 20.12 && enviados[0].longitude === -87.45, "The coordinates arrive as they were asked for");
comprobar(enviados[0].accuracy_m === 25, "The accuracy arrives with the coordinates");
comprobar(enviados[0].sesion === "sesion-de-prueba-0001", "The position goes with the visit the player is in");
comprobar(ubicacion.enCurso() === false, "When it finishes there is no request in progress");

// A position that does not exist is not sent: it warns and that is all.
const malos = [];
const ubicacionMala = crearUbicacion({
  geolocalizar: () => Promise.resolve({ latitude: 120, longitude: -87.45, accuracy_m: 25 }),
  enviar: (cuerpo) => { malos.push(cuerpo); return { ok: true }; }
});
const resultadoMalo = await ubicacionMala.compartir("");
comprobar(resultadoMalo.ok === false && malos.length === 0, "An impossible latitude is not sent");

// If the browser does not give permission, what it said is told.
const ubicacionError = crearUbicacion({
  geolocalizar: () => Promise.reject(new Error("You did not give permission to share the location.")),
  enviar: () => ({ ok: true })
});
const resultadoError = await ubicacionError.compartir("");
comprobar(resultadoError.ok === false && /permission/.test(resultadoError.mensaje), "The browser's warning is shown as it is");

// If the sending fails, the game goes on: it warns and nothing breaks.
const ubicacionRota = crearUbicacion({
  geolocalizar: () => Promise.resolve({ latitude: 20.12, longitude: -87.45, accuracy_m: 25 }),
  enviar: () => { throw new Error("The server answered with an error (500)."); }
});
const resultadoRoto = await ubicacionRota.compartir("");
comprobar(resultadoRoto.ok === false && /500/.test(resultadoRoto.mensaje), "A failing server does not break the game");

// Two requests at once, no: the second one waits.
let resolverEnvio = null;
const ubicacionLenta = crearUbicacion({
  geolocalizar: () => Promise.resolve({ latitude: 20.12, longitude: -87.45, accuracy_m: 25 }),
  enviar: () => new Promise((resolver) => { resolverEnvio = () => resolver({ ok: true }); })
});
const primera = ubicacionLenta.compartir("");
const segunda = await ubicacionLenta.compartir("");
comprobar(segunda.ok === false && /already being requested/.test(segunda.mensaje), "Two locations are not asked for at the same time");
resolverEnvio();
const resultadoLento = await primera;
comprobar(resultadoLento.ok === true && ubicacionLenta.enCurso() === false, "The first location is kept and the module is free");

// The panel's map: one point per visitor, with its color depending on where it comes from.
const marcadoresMapa = [];
const ventana = globalThis.window;
ventana.L = {
  map: () => ({ attributionControl: { setPrefix() {}, addAttribution() {} } }),
  layerGroup: () => {
    const grupo = { addTo: () => grupo, clearLayers() {} };
    return grupo;
  },
  geoJSON: () => ({ addTo() {} }),
  circleMarker: (posicion, opciones) => {
    const marcador = { posicion, opciones, addTo() {}, bindPopup() {} };
    marcadoresMapa.push(marcador);
    return marcador;
  }
};
const documentoPrevio = globalThis.document;
globalThis.document = { createElement: () => ({ className: "", textContent: "", appendChild() {} }) };
const { pintarMapa } = await import("../src/admin/mapa.js");
const resultadoMapa = pintarMapa({}, [
  { visitor_id: "visitante-0001", source: "gps", latitude: 20.12, longitude: -87.45, country: "Mexico", region: "Quintana Roo", city: "Cancun", updated_at: 1800000000, location_count: 3 },
  { visitor_id: "visitante-0002", source: "ip", latitude: 37.3, longitude: -121.8, updated_at: 1800000000, location_count: 0 }
]);
comprobar(resultadoMapa.ok === true && marcadoresMapa.length === 2, "The map paints one point per visitor");
comprobar(marcadoresMapa[0].opciones.fillColor === "#f4a261" && marcadoresMapa[1].opciones.fillColor === "#56cfe1",
  "The GPS goes in orange and the IP estimate in light blue");
comprobar(marcadoresMapa[0].opciones.radius > marcadoresMapa[1].opciones.radius,
  "The point grows with the times the player has shared their position");
globalThis.document = documentoPrevio;

// The pieces in their place: the game, the server and the panel.
const mainUbicacion = await fs.promises.readFile(new URL("../src/main.js", import.meta.url), "utf8");
comprobar(mainUbicacion.includes('id: "ubicacion"') && mainTexto.includes("Share location"),
  "The game offers to share the location in the menu");
comprobar(mainUbicacion.includes("crearUbicacion") && mainTexto.includes("ubicacion.compartir"),
  "The game shares the location with the module of the engine");
comprobar(!mainUbicacion.includes("geolocation") || mainTexto.includes("motor/ubicacion.js"),
  "The game does not ask for the position on its own: only when it is chosen");

const visitasUbicacion = await fs.promises.readFile(new URL("../src/engine/visitas.js", import.meta.url), "utf8");
comprobar(visitasUbicacion.includes("sesion,"), "The visits show their session identifier");

const servidorUbicacion = await fs.promises.readFile(new URL("../tools/servidor.py", import.meta.url), "utf8");
comprobar(servidorUbicacion.includes('ruta == "/api/ubicacion"') && servidorUbicacion.includes('ruta == "/api/ubicaciones"'),
  "The server has the routes of the location and of the points");
comprobar(servidorUbicacion.includes("Explicit consent is required"), "The server demands the consent");
comprobar(servidorUbicacion.includes("UBICACIONES_POR_EQUIPO") && servidorUbicacion.includes("avisar_geo"),
  "The server sets a cap on the locations and geolocates the new visits");

const geoTextoUbicacion = await fs.promises.readFile(new URL("../tools/geolocator.py", import.meta.url), "utf8");
comprobar(geoTextoUbicacion.includes("/api/v1/visitors/location") && geoTextoUbicacion.includes("/api/v1/visitors/ip"),
  "The geolocator's client talks with the two routes of the service");

const panelUbicacion = await fs.promises.readFile(new URL("../stats-dashboard.html", import.meta.url), "utf8");
comprobar(panelUbicacion.includes('id="mapa-visitas"') && panelUbicacion.includes("vendor/leaflet.js"),
  "The statistics panel brings the map");
comprobar(panelUbicacion.includes("mostrarMapa") && panelUbicacion.includes('pedir("/api/ubicaciones", token)'),
  "The panel asks the server for the points and paints them on the map");

for (const ruta of ["../vendor/leaflet.js", "../vendor/leaflet.css", "../src/data/world.geojson", "../src/admin/mapa.js"]) {
  const existe = await fs.promises.readFile(new URL(ruta, import.meta.url), "utf8");
  comprobar(existe.length > 0, "Missing the file " + ruta);
}
const mundo = JSON.parse(await fs.promises.readFile(new URL("../src/data/world.geojson", import.meta.url), "utf8"));
comprobar(mundo.type === "FeatureCollection" && mundo.features.length > 100, "The world map can be read");

// In the cloud the geolocator is not there: the Worker says it plainly, instead of
// leaving the player believing that their position was saved.
const pGeo = entornoDePrueba();
const sinGeo = await llamar(pGeo, "/api/ubicacion", cuerpoJson({ consent: true, latitude: 20, longitude: -87 }));
comprobar(sinGeo.estado === 503 && /geolocator/.test(sinGeo.cuerpo.error),
  "In the cloud it is warned that the geolocator is not there");

console.log("   locations: " + enviados.length + " position shared in the test");

seccion("26. The hitboxes of the props");
// The camp props block the way: basket, jug, bundle and the
// walls of the tent (with the door free).
const M = await import("../src/engine/mundo.js");
const cesto = M.crearCesto({ x: 3, z: 4, escala: 1 });
comprobar(cesto.userData.obstaculos.length === 1, "The basket has no hitbox");
comprobar(!estaLibre(3, 4, 0.3, cesto.userData.obstaculos), "The basket does not block the way");
const jarra = M.crearJarra({ x: 3, z: 4 });
comprobar(!estaLibre(3, 4, 0.3, jarra.userData.obstaculos), "The jug does not block the way");
const fardo = M.crearFardo({ x: 3, z: 4 });
comprobar(!estaLibre(3, 4, 0.3, fardo.userData.obstaculos), "The bundle does not block the way");
const arbolFruta = M.crearArbolFruta({ x: 3, z: 4 });
comprobar(!estaLibre(3, 4, 0.3, arbolFruta.userData.obstaculos), "The fruit tree does not block the way");
const tienda = M.crearTienda({ x: 0, z: 0, ancho: 8, fondo: 6, alto: 3 });
const obsTienda = tienda.userData.obstaculos;
comprobar(obsTienda.length === 6, "The tent should have five walls and the pole, there are " + obsTienda.length);
// The door is taken on one side of the pole that holds it in the middle.
comprobar(estaLibre(0.8, 3, 0.3, obsTienda), "The door of the tent is blocked");
comprobar(!estaLibre(0, -3, 0.3, obsTienda), "The tent is walked through from the back");
comprobar(!estaLibre(4, 0, 0.3, obsTienda), "The tent is walked through from the side");
// The rotated tent: the walls turn with it.
const tiendaGirada = M.crearTienda({ x: 0, z: 0, ancho: 8, fondo: 6, alto: 3, rot: Math.PI / 2 });
comprobar(estaLibre(3, 0.8, 0.3, tiendaGirada.userData.obstaculos), "The door of the rotated tent is blocked");
comprobar(!estaLibre(0, 4, 0.3, tiendaGirada.userData.obstaculos), "The rotated tent is walked through from the side");
console.log("   hitbox: basket, jug, bundle, tree and tent");

seccion("27. The fine details of the clothing");
// The clothing is not a flat shape: the skirt has folds and a hem, the tunic
// has a seam and two turns of the collar, the mantle has a hem and a clasp, and the
// sleeve ends with a cuff.
const glRopa = leerGlb("nefi.glb");
const pieza = (gl, malla, indice) => {
  const nodo = gl.nodes.find((n) => n.name === malla);
  const prim = gl.meshes[nodo.mesh].primitives[indice];
  return gl.accessors[prim.attributes.POSITION];
};
const falda = pieza(glRopa, "cadera", 0);
const tunica = pieza(glRopa, "torso", 0);
const manto = pieza(glRopa, "torso", 2);
const manga = pieza(glRopa, "antebrazo_izq", 0);
const cinturon = pieza(glRopa, "torso", 1);
// The hem at the bottom: the skirt goes down below the ankles of the mantle.
comprobar(falda.min[1] <= -0.515, "The skirt should end with a hem below -0.515, it reaches " + falda.min[1]);
comprobar(falda.count >= 380, "The skirt should have folds and a hem, it has " + falda.count + " vertices");
comprobar(tunica.count >= 360, "The tunic should have folds, a double collar and a seam, it has " + tunica.count + " vertices");
comprobar(manto.count >= 500, "The mantle should have a hem and a clasp, it has " + manto.count + " vertices");
comprobar(manga.count >= 90, "The sleeve should end with a cuff, it has " + manga.count + " vertices");
// The second strap: the belt goes up over the chest.
comprobar(cinturon.max[1] >= 0.05, "The belt should have a second strap, it reaches " + cinturon.max[1]);
console.log("   clothing: folds, hem, seam, double collar, clasp and cuff");

seccion("25. The scenery textures");
// They are drawn with a fake canvas that keeps the pixels: that way one can
// check that every texture comes out clear (it only shades the color of the material) and
// that none of them stays white or dim.
const lienzos = [];
const documentoFalso = {
  createElement: () => {
    const lienzo = {
      width: 0,
      height: 0,
      datos: null,
      getContext() {
        return {
          createImageData(w, h) {
            return { width: w, height: h, data: new Uint8ClampedArray(w * h * 4) };
          },
          putImageData(imagen) {
            lienzo.datos = imagen.data;
          }
        };
      }
    };
    lienzos.push(lienzo);
    return lienzo;
  }
};
const documentoAntes = globalThis.document;
globalThis.document = documentoFalso;
const TE = await import("../src/engine/texturasEscenario.js");
TE.reiniciarTexturasEscenario();
const texturasEscenario = TE.obtenerTexturasEscenario();
globalThis.document = documentoAntes;
comprobar(!!texturasEscenario, "The scenery textures have not been drawn");
const rolesEscenario = Object.keys(texturasEscenario || {});
comprobar(rolesEscenario.length >= 8, "Missing scenery textures: there are " + rolesEscenario.length);
for (const rol of rolesEscenario) {
  const t = texturasEscenario[rol];
  const pixeles = t.mapa && t.mapa.image ? t.mapa.image.datos : null;
  comprobar(!!pixeles && pixeles.length > 0, "The texture " + rol + " has no pixels");
  if (!pixeles) continue;
  let suma = 0;
  for (let i = 0; i < pixeles.length; i += 4) suma += pixeles[i];
  const medio = suma / (pixeles.length / 4) / 255;
  comprobar(medio > 0.78 && medio < 1.01, "The texture " + rol + " is too dark (average " + medio.toFixed(2) + ")");
  comprobar(!!t.normal === (rol !== "hoja"), "The texture " + rol + " should (or should not) have a bump map");
}
comprobar(lienzos.length >= rolesEscenario.length, "Not all the scenery canvases have been drawn");
// The repeats: a tighter tile is a copy, not a new canvas.
const rep = TE.repeticiones(3.5, "piedra");
comprobar(rep >= 1, "The repeat of the texture must be at least 1");
console.log("   scenery textures: " + rolesEscenario.length + " (" + rolesEscenario.join(", ") + ")");

// ---------- 28. The verse as ammunition ----------
seccion("29. The verse as ammunition");
const V = await import("../src/engine/versiculos.js");
const R = await import("../src/engine/rezar.js");

// The journal references are read the way the game writes them.
comprobar(V.parsearReferencia("1 Nephi 1:6").join() === "1:6", "A simple reference must give a single key");
comprobar(V.parsearReferencia("1 Nephi 1:5-14").join() === "1:6,1:8,1:9,1:10,1:11,1:13,1:14",
  "A range must give the verses that exist: " + V.parsearReferencia("1 Nephi 1:5-14").join());
comprobar(V.parsearReferencia("1 Nephi 7:6-7, 15-16").join() === "7:6,7:7,7:15,7:16",
  "The list must inherit the chapter: " + V.parsearReferencia("1 Nephi 7:6-7, 15-16").join());
comprobar(V.parsearReferencia("1 Nephi 3:5, 7").join() === "3:5,3:7",
  "A loose verse must inherit the chapter: " + V.parsearReferencia("1 Nephi 3:5, 7").join());
comprobar(V.parsearReferencia("1 Nephi 3:5, 7:8-9").join() === "3:5,7:8,7:9",
  "An explicit chapter must change: " + V.parsearReferencia("1 Nephi 3:5, 7:8-9").join());
comprobar(V.parsearReferencia("1 Nephi 3:3").length === 0, "A verse that does not exist must not appear");
comprobar(V.parsearReferencia("").length === 0, "An empty reference gives no verses");
comprobar(V.parsearReferencia(null).length === 0, "A null reference gives no verses");

// Every crisis has its verse, and that verse does not serve another.
for (const [situacion, datos] of Object.entries(V.SITUACIONES)) {
  comprobar(!!datos.versiculo, "The situation " + situacion + " needs a verse");
  comprobar(!!datos.eco, "The situation " + situacion + " needs an echo");
  comprobar(V.existeVersiculo(datos.versiculo), "The verse " + datos.versiculo + " does not exist in the text");
  comprobar(V.acierta(datos.versiculo, situacion), "The verse " + datos.versiculo + " must answer " + situacion);
  comprobar(!V.acierta(datos.versiculo, situacion === "miedo" ? "temor" : "miedo"),
    "The verse " + datos.versiculo + " must not answer another situation");
  comprobar(V.TEMAS[datos.versiculo].length === 1, "The verse " + datos.versiculo + " must have a single theme");
}

// The options of a crisis: the right one and two distractors, always the same.
const leidos = ["1:6", "3:7", "4:3", "4:6", "7:17", "8:8", "1:18", "2:4", "3:13"];
for (const situacion of Object.keys(V.SITUACIONES)) {
  const opciones = V.opcionesParaCrisis(situacion, leidos);
  comprobar(opciones.length === 3, "The crisis " + situacion + " should give three options and gives " + opciones.length);
  const aciertos = opciones.filter((o) => o.correcta);
  comprobar(aciertos.length === 1, "The crisis " + situacion + " must have a single right answer");
  comprobar(aciertos[0] && aciertos[0].ref === V.SITUACIONES[situacion].versiculo,
    "The right answer of " + situacion + " must be " + V.SITUACIONES[situacion].versiculo);
  for (const op of opciones) comprobar(!!op.texto && op.texto.length > 0, "The option " + op.ref + " must have text");
  const otra = V.opcionesParaCrisis(situacion, leidos);
  comprobar(opciones.map((o) => o.ref).join() === otra.map((o) => o.ref).join(),
    "The options of " + situacion + " must always be the same");
}
// Without the verse that answers there is no crisis that can be solved.
comprobar(V.opcionesParaCrisis("temor", ["1:18", "2:4"]).length === 0,
  "Without the right verse there are no options");
comprobar(V.opcionesParaCrisis("inventada", leidos).length === 0, "An invented situation gives no options");

// To pray: the right answer raises the faith and leaves an echo; the wrong one lowers it.
const rAcierto = R.rezar(leidos, "temor", "1:6");
comprobar(rAcierto.acierto === true, "The right verse must be a right answer");
comprobar(rAcierto.fe === 2, "The right answer must raise the faith: " + rAcierto.fe);
comprobar(rAcierto.eco === V.SITUACIONES.temor.eco, "The right answer must leave the echo of the situation");
const rFallo = R.rezar(leidos, "temor", "1:18");
comprobar(rFallo.acierto === false, "A verse that does not answer is a failure");
comprobar(rFallo.fe === -2, "The failure must lower the faith: " + rFallo.fe);
comprobar(!rFallo.eco, "The failure leaves no echo");
const rInvalido = R.rezar(leidos, "inventada", "1:6");
comprobar(rInvalido.invalido === true && rInvalido.fe === 0, "A situation that does not exist changes nothing");
const rBloqueado = R.rezar(leidos, "temor", "9:9");
comprobar(rBloqueado.invalido === true && rBloqueado.fe === 0, "A verse that was not read cannot be the right answer");
const rRendicion = R.rendirse();
comprobar(rRendicion.rendido === true && rRendicion.fe === -1, "Giving up costs faith");
comprobar(!rRendicion.eco, "Giving up leaves no echo");
const rConsulta = R.consultarDiario();
comprobar(rConsulta.consultado === true && rConsulta.fe === -1, "Consulting the journal costs faith");

// The state of the game keeps the verses, the echoes and the crises.
const estadoCrisis = J.crearEstado(1);
comprobar(Array.isArray(estadoCrisis.versiculos) && estadoCrisis.versiculos.length === 0, "The game starts without verses");
comprobar(J.desbloquearVersiculo(estadoCrisis, "1 Nephi 1:5-14"), "The journal references unlock verses");
comprobar(estadoCrisis.versiculos.includes("1:6"), "The verse 1:6 must stay unlocked");
comprobar(!J.desbloquearVersiculo(estadoCrisis, "1 Nephi 1:6"), "A verse already unlocked is not repeated");
comprobar(J.registrarEco(estadoCrisis, "An echo"), "The echo is saved in the game");
comprobar(!J.registrarEco(estadoCrisis, "An echo"), "A repeated echo is not saved twice");
comprobar(!J.crisisResuelta(estadoCrisis, "c1_predica:temor"), "An unsolved crisis is not solved");
J.marcarCrisis(estadoCrisis, "c1_predica:temor");
comprobar(J.crisisResuelta(estadoCrisis, "c1_predica:temor"), "The solved crisis is remembered");
comprobar(!J.crisisConsultada(estadoCrisis, "c1_predica:temor"), "The consultation of the journal is remembered");
J.marcarConsulta(estadoCrisis, "c1_predica:temor");
comprobar(J.crisisConsultada(estadoCrisis, "c1_predica:temor"), "The consultation of the journal is remembered");
// Failing a crisis has to be noticed: with the faith at zero, otherwise it would cost nothing.
const estadoFallo = J.crearEstado(1);
J.aplicarFe(estadoFallo, -2);
comprobar(estadoFallo.fe === -2, "Failing a crisis must leave the faith negative: " + estadoFallo.fe);
J.aplicarFe(estadoFallo, 2);
comprobar(estadoFallo.fe === 0, "The faith goes back to zero after a right answer: " + estadoFallo.fe);

// The crises of the script: six, and the verse that answers is already read
// when they arrive.
function lineasDeDialogo(dialogo) {
  const salida = [];
  for (const linea of dialogo.lineas) {
    if (linea.eleccion) {
      for (const op of linea.eleccion) for (const s of op.sigue || []) salida.push(s);
      continue;
    }
    salida.push(linea);
  }
  return salida;
}
const leidosPorCapitulo = new Map();
const crisisVistas = [];
for (const cap of CAPITULOS) {
  const leidos = new Set(leidosPorCapitulo.get(cap.id - 1) || []);
  for (const paso of cap.pasos) {
    for (const evento of paso.eventos || []) {
      const dialogo = DIALOGOS[evento.dialogo];
      if (!dialogo) continue;
      for (const linea of lineasDeDialogo(dialogo)) {
        if (linea.v) {
          const [c, a, b] = linea.v;
          for (let n = a; n <= (b || a); n++) leidos.add(c + ":" + n);
        }
        if (linea.ef && linea.ef.diario) {
          for (const clave of V.parsearReferencia(linea.ef.diario.ref)) leidos.add(clave);
        }
        if (linea.crisis) {
          const situacion = linea.crisis.situacion;
          crisisVistas.push({ id: evento.dialogo, situacion });
          comprobar(!!V.SITUACIONES[situacion], "The crisis of " + evento.dialogo + " has an unknown situation: " + situacion);
          comprobar(!!linea.crisis.texto && linea.crisis.texto.length > 0, "The crisis of " + evento.dialogo + " needs its text");
          const justo = V.SITUACIONES[situacion] && V.SITUACIONES[situacion].versiculo;
          comprobar(leidos.has(justo), "In the crisis " + situacion + " (" + evento.dialogo + ") the verse " + justo + " has not been read yet");
          comprobar(V.opcionesParaCrisis(situacion, Array.from(leidos)).length === 3,
            "In the crisis " + situacion + " (" + evento.dialogo + ") there are not three options");
        }
      }
    }
  }
  leidosPorCapitulo.set(cap.id, new Set(leidos));
}
comprobar(crisisVistas.length === 6, "The game should have six crises and it has " + crisisVistas.length);
const capitulosDeCrisis = new Set();
for (const c of crisisVistas) {
  for (const cap of CAPITULOS) {
    for (const paso of cap.pasos) {
      for (const evento of paso.eventos || []) if (evento.dialogo === c.id) capitulosDeCrisis.add(cap.id);
    }
  }
}
comprobar([...capitulosDeCrisis].every((id) => id <= 8), "The crises should be in chapters 1 to 8: " + [...capitulosDeCrisis].join(", "));
console.log("   crisis: " + crisisVistas.length + " (" + crisisVistas.map((c) => c.situacion).join(", ") + ")");

// ---------- 30. The river of the valley and the tents ----------
seccion("30. The river of the valley of Lemuel");
// The river water, at the height where the sheet is in the valley scenes.
const NIVEL_AGUA = -0.95;
for (const clave of ["valle", "campamento"]) {
  const datos = ESCENAS[clave];
  const altura = datos.altura;
  const rio = datos.zonas.rio;
  comprobar(altura(rio.x, rio.z) > NIVEL_AGUA, clave + ": the zone of the river stays under the water");
  // And the water is next to it: less than four units from the bank.
  let distancia = Infinity;
  for (let d = 0; d <= 12; d += 0.1) {
    if (altura(rio.x, rio.z - d) <= NIVEL_AGUA || altura(rio.x, rio.z + d) <= NIVEL_AGUA) {
      distancia = d;
      break;
    }
  }
  comprobar(distancia < 4, clave + ": the zone of the river is far from the water (" + distancia.toFixed(1) + ")");
  // No character of the family stays inside the water.
  for (const [id, p] of Object.entries(datos.npcs || {})) {
    comprobar(altura(p.x, p.z) > NIVEL_AGUA, clave + ": the character " + id + " is inside the water");
  }
}

// The tents: their four walls. No character can end up inside, which
// is how the water seller used to appear stuck inside a tent.
function tiendasDe(mundo) {
  const cajas = mundo.obstaculos.filter((o) => o.tipo === "caja" && o.ancho !== undefined && o.fondo !== undefined);
  const grupos = [];
  for (const o of cajas) {
    let grupo = grupos.find((g) => Math.hypot(g.x - o.x, g.z - o.z) < 7);
    if (!grupo) {
      grupo = { x: 0, z: 0, n: 0, cajas: [] };
      grupos.push(grupo);
    }
    grupo.x += o.x;
    grupo.z += o.z;
    grupo.n++;
    grupo.cajas.push(o);
  }
  const tiendas = [];
  for (const g of grupos.filter((g) => g.n >= 3)) {
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
    for (const c of g.cajas) {
      const rot = c.rot || 0;
      const ex = (Math.abs(c.ancho * Math.cos(rot)) + Math.abs(c.fondo * Math.sin(rot))) / 2;
      const ez = (Math.abs(c.ancho * Math.sin(rot)) + Math.abs(c.fondo * Math.cos(rot))) / 2;
      minX = Math.min(minX, c.x - ex);
      maxX = Math.max(maxX, c.x + ex);
      minZ = Math.min(minZ, c.z - ez);
      maxZ = Math.max(maxZ, c.z + ez);
    }
    tiendas.push({ minX, maxX, minZ, maxZ });
  }
  return tiendas;
}
for (const clave of Object.keys(ESCENAS)) {
  const datos = ESCENAS[clave];
  const mundo = construirEscena(clave, { noche: clave === "ciudad4" });
  const tiendas = tiendasDe(mundo);
  for (const [id, p] of Object.entries(datos.npcs || {})) {
    for (const t of tiendas) {
      if (p.x > t.minX - 0.3 && p.x < t.maxX + 0.3 && p.z > t.minZ - 0.3 && p.z < t.maxZ + 0.3) {
        comprobar(false, clave + ": the character " + id + " is inside a tent");
      }
    }
  }
}
console.log("   the river Laman: wide bed and water in sight in the valley and in the camp");

// The animals have no name: a raven does not need a sign on top.
const { FICHAS } = await import("../src/data/cards.js");
for (const [id, f] of Object.entries(FICHAS)) {
  if (f.animal) comprobar(f.sinEtiqueta === true, "The animal " + id + " carries the name on top");
}

// The name of a character drops to the feet when the camera has it close:
// over the head it covered the face in the close-ups.
const mainEtiquetas = await fs.promises.readFile(new URL("../src/main.js", import.meta.url), "utf8");
comprobar(mainEtiquetas.includes("colocarEtiqueta"), "The engine should place the label according to the camera");
comprobar(mainEtiquetas.includes("etiquetaPies"), "The engine should drop the label to the feet");
const personajesEtiquetas = await fs.promises.readFile(new URL("../src/engine/personajes.js", import.meta.url), "utf8");
comprobar(personajesEtiquetas.includes("etiquetaPies"), "The characters should know the height of the label at the feet");

// Zoram does not appear in Laban's house until Nephi goes for the treasure.
comprobar(ESCENAS.ciudad4.npcs.zoram.oculto === true, "Zoram should start hidden in Laban's house");
const cap4 = CAPITULOS.find((c) => c.id === 4);
const pasoTesoro = cap4.pasos.find((p) => p.id === "tesoro");
comprobar((pasoTesoro.mostrar || []).includes("zoram"), "The treasure step should make Zoram appear");
const pasosAntesDelTesoro = cap4.pasos.filter((p) => p.id !== "tesoro");
for (const paso of pasosAntesDelTesoro) {
  const muestra = (paso.mostrar || []).includes("zoram");
  comprobar(!muestra, "Zoram should not appear in the step " + paso.id);
}


// ---------- 31. The labors: one job per chapter ----------
seccion("31. The labors");
const LAB = await import("../src/engine/labores.js");
const RETO = await import("../src/engine/reto.js");

// The catalogue: every labor has text, reward and parameters.
comprobar(LAB.TIPOS_LABOR.length >= 4, "There should be at least four labors");
for (const tipo of LAB.TIPOS_LABOR) {
  const labor = LAB.LABORES[tipo];
  comprobar(!!labor.texto && labor.texto.length > 10, "The labor " + tipo + " needs its text");
  comprobar(!!labor.textoExito && !!labor.textoFallo, "The labor " + tipo + " needs its success text and its failure text");
  comprobar(!!labor.parametros && Object.keys(labor.parametros).length > 0, "The labor " + tipo + " needs its parameters");
  const recompensa = LAB.recompensaDe(tipo);
  comprobar(!!recompensa.atributos && !!recompensa.recursos, "The labor " + tipo + " needs a reward");
  const datos = LAB.datosDeLabor(tipo);
  comprobar(datos.tipo === tipo, "The data of the labor " + tipo + " must carry their type");
  comprobar(RETO.TIPOS_RETO.includes(tipo), "The challenge engine must know the type " + tipo);
}
comprobar(LAB.datosDeLabor("inventada") === null, "A labor that does not exist gives no data");
comprobar(LAB.recompensaDe("inventada").atributos !== undefined, "A labor that does not exist gives no reward");

// To fell: the blow lands if the heart is over the vein.
const talar = RETO.crearBatalla({ tipo: "talar", golpes: 3, fallos: 2, duracion: 60 }, () => 0.5);
for (let i = 0; i < 3; i++) {
  talar.jugador.y = talar.vetaY;
  talar.actualizar(0.016, 0, 0, true);
}
comprobar(talar.acierto === 3, "The blow over the vein should count: " + talar.acierto);
comprobar(talar.estado === "ganado", "With three blows the trunk should be felled: " + talar.estado);
const talarFallo = RETO.crearBatalla({ tipo: "talar", golpes: 5, fallos: 2, duracion: 60 }, () => 0.5);
talarFallo.jugador.y = talarFallo.vetaY + 90;
talarFallo.actualizar(0.016, 0, 0, true);
comprobar(talarFallo.fallos === 1 && talarFallo.vida === 1, "A blow off the target should cost a chance: " + talarFallo.vida);
for (let i = 0; i < 2; i++) {
  talarFallo.jugador.y = talarFallo.vetaY + 90;
  talarFallo.actualizar(0.016, 0, 0, true);
}
comprobar(talarFallo.estado === "perdido", "Without chances the job is lost: " + talarFallo.estado);

// To mine: the path has to be repeated, square by square.
const minar = RETO.crearBatalla({ tipo: "minar", rondas: 1, largo: 3, vida: 2 }, () => 0.5);
comprobar(minar.mostrados === 3, "The vein should have three squares: " + minar.mostrados);
comprobar(minar.fase === "mostrando", "First the path is taught: " + minar.fase);
for (let i = 0; i < 60; i++) minar.actualizar(0.05);
comprobar(minar.fase === "repitiendo", "Afterwards the path has to be repeated: " + minar.fase);
for (const celda of minar.secuencia) {
  const cw = minar.ancho / 4;
  const ch = minar.alto / 3;
  minar.jugador.x = cw * (celda.c + 0.5);
  minar.jugador.y = ch * (celda.f + 0.5);
  minar.actualizar(0.016);
}
comprobar(minar.estado === "ganado", "Repeating the vein wins the job: " + minar.estado);

// To sew: inside the seam and outside the tear.
const coser = RETO.crearBatalla({ tipo: "coser", duracion: 30, vida: 2, puntadas: 4, margen: 0.4 }, () => 0.5);
coser.jugador.y = coser.bandaY;
coser.jugador.x = coser.ancho / 2;
while (Math.abs(coser.jugador.x - coser.rotoX) < coser.rotoAncho / 2 + 2) coser.actualizar(0.016);
coser.jugador.y = coser.bandaY;
coser.actualizar(0.016, 0, 0, true);
comprobar(coser.puntadas === 1, "Sewing inside the seam should count: " + coser.puntadas);
// Outside the seam, the cloth opens.
const coserFuera = RETO.crearBatalla({ tipo: "coser", duracion: 30, vida: 2, puntadas: 4, margen: 0.4 }, () => 0.5);
coserFuera.jugador.y = coserFuera.bandaY + 120;
for (let i = 0; i < 40; i++) coserFuera.actualizar(0.05);
comprobar(coserFuera.vida < 2, "Leaving the seam should unsew: " + coserFuera.vida);
// And the tear breaks the stitch.
const coserRoto = RETO.crearBatalla({ tipo: "coser", duracion: 30, vida: 1, puntadas: 4 }, () => 0.5);
coserRoto.jugador.y = coserRoto.bandaY;
coserRoto.jugador.x = coserRoto.rotoX;
coserRoto.actualizar(0.016);
comprobar(coserRoto.vida === 0 && coserRoto.estado === "perdido", "The tear breaks the stitch: " + coserRoto.estado);

// Not to look: moving is looking back.
const quieto = RETO.crearBatalla({ tipo: "no_mirar", duracion: 2, vida: 1 }, () => 0.5);
for (let i = 0; i < 60; i++) quieto.actualizar(0.05);
comprobar(quieto.estado === "ganado", "Staying still wins the job: " + quieto.estado);
const mirando = RETO.crearBatalla({ tipo: "no_mirar", duracion: 2, vida: 1 }, () => 0.5);
mirando.actualizar(0.016, 0, 1, false);
comprobar(mirando.estado === "perdido", "Moving is looking back: " + mirando.estado);

// To hunt: the prey runs away, but if you are in range the shot counts.
const cazar = RETO.crearBatalla({ tipo: "cazar", presas: 2, duracion: 90, radio: 24, vida: 2 }, () => 0.5);
cazar.animal.x = cazar.jugador.x + 8;
cazar.animal.y = cazar.jugador.y;
cazar.actualizar(0.016, 0, 0, true);
comprobar(cazar.cazas === 1, "Shooting at range should count: " + cazar.cazas);
// A shot at the air only costs the miss, not a life: the hunt was unwinnable
// before, because holding the key killed the player in three frames.
{
  const cazaLejos = RETO.crearBatalla({ tipo: "cazar", presas: 2, duracion: 90, radio: 24, vida: 2 }, () => 0.5);
  cazaLejos.animal.x = cazaLejos.jugador.x - 200;
  cazaLejos.animal.y = cazaLejos.jugador.y;
  cazaLejos.actualizar(0.016, 0, 0, true);
  comprobar(cazaLejos.vida === 2, "A shot at the air must not cost a life: " + cazaLejos.vida);
  comprobar(cazaLejos.fallos === 1, "A shot at the air must count as a miss: " + cazaLejos.fallos);
  // The arrow leaves the bow and flies.
  comprobar(cazaLejos.flecha && cazaLejos.flecha.viva, "The arrow must leave the bow");
}

// The hunt must be winnable: chasing the prey and shooting when in range has
// to finish it. The prey used to flee in a straight line, corner itself
// against the edge and escape before the heart could ever reach it.
{
  const caza = RETO.crearBatalla({ tipo: "cazar", presas: 3, duracion: 90, radio: 24, vida: 3 }, () => 0.5);
  let fotogramas = 0;
  while (caza.estado === "jugando" && fotogramas < 60 * 90) {
    const dx = caza.animal.x - caza.jugador.x;
    const dy = caza.animal.y - caza.jugador.y;
    const d = Math.hypot(dx, dy) || 1;
    caza.actualizar(1 / 60, dx / d, dy / d, d <= caza.radio);
    fotogramas++;
  }
  comprobar(caza.estado === "ganado", "The hunt must be winnable: " + caza.estado);
  comprobar(caza.cazas === 3, "The hunt must catch three prey: " + caza.cazas);
}

// Holding the key down must not kill the player in a few frames.
{
  const caza = RETO.crearBatalla({ tipo: "cazar", presas: 3, duracion: 90, radio: 24, vida: 3 }, () => 0.5);
  for (let i = 0; i < 120; i++) caza.actualizar(1 / 60, 0, 0, true);
  comprobar(caza.estado === "jugando", "Holding the key must not lose the hunt at once: " + caza.estado);
}

// The prey must not corner itself against the edge and escape while the
// heart is still chasing it.
{
  const caza = RETO.crearBatalla({ tipo: "cazar", presas: 3, duracion: 90, radio: 24, vida: 3 }, () => 0.5);
  let vidas = 3;
  for (let i = 0; i < 60 * 10; i++) {
    const dx = caza.animal.x - caza.jugador.x;
    const dy = caza.animal.y - caza.jugador.y;
    const d = Math.hypot(dx, dy) || 1;
    caza.actualizar(1 / 60, dx / d, dy / d, false);
    if (caza.vida < vidas) break;
  }
  comprobar(caza.vida === 3, "The prey must not escape while it is being chased: " + caza.vida);
}

// The hunt must not break when the prey is fleeing in the open (away from
// the walls). That branch read a counter that was never declared, so the
// hunt died with a ReferenceError the moment the heart got close to the
// prey: the arrow never left the bow and the challenge could not be passed.
// A constant random number never reached it, which is why it went unnoticed.
{
  let semilla = 987654321;
  const azarVariable = () => {
    semilla = (semilla * 1103515245 + 12345) % 2147483648;
    return semilla / 2147483648;
  };
  const caza = RETO.crearBatalla({ tipo: "cazar", presas: 3, duracion: 90, radio: 24, huida: 78, vida: 3 }, azarVariable);
  let fallo = null;
  try {
    for (let i = 0; i < 60 * 10; i++) {
      // The prey stays in the open, so it jumps aside instead of turning
      // along the wall: that is the branch that was broken.
      caza.animal.x = Math.min(300, Math.max(100, caza.animal.x));
      caza.animal.y = Math.min(200, Math.max(60, caza.animal.y));
      const dx = caza.animal.x - caza.jugador.x;
      const dy = caza.animal.y - caza.jugador.y;
      const d = Math.hypot(dx, dy) || 1;
      caza.actualizar(1 / 60, dx / d, dy / d, false);
    }
  } catch (e) {
    fallo = e;
  }
  comprobar(fallo === null, "The hunt must not break while the prey flees: " + (fallo && fallo.message));
  comprobar(caza.estado !== "perdido" || caza.vida > 0, "The hunt must stay playable: " + caza.estado);
}

// To sow: the seed goes on its little mound, and nowhere else.
const sembrar = RETO.crearBatalla({ tipo: "sembrar", columnas: 3, filas: 2, radio: 26, duracion: 60, vida: 2 }, () => 0.5);
const montoncito = sembrar.montoncitos[0];
sembrar.jugador.x = montoncito.x;
sembrar.jugador.y = montoncito.y;
sembrar.actualizar(0.016, 0, 0, true);
comprobar(sembrar.sembradas === 1 && montoncito.sembrado, "Sowing on the little mound should count: " + sembrar.sembradas);
sembrar.jugador.x = sembrar.ancho / 2;
sembrar.jugador.y = sembrar.alto / 2;
sembrar.actualizar(0.016, 0, 0, true);
comprobar(sembrar.vida === 1, "Sowing off the spot should lose the seed: " + sembrar.vida);

// To row: with the helm in its place, the boat follows the course.
const remar = RETO.crearBatalla({ tipo: "remar", duracion: 2, vida: 2, zona: 44, margen: 0.3 }, () => 0.5);
for (let i = 0; i < 80; i++) {
  // The helm is corrected: the player brings the bow back to its place.
  const err = remar.jugador.x - remar.ancho / 2;
  remar.actualizar(0.05, Math.abs(err) > 4 ? (err > 0 ? -1 : 1) : 0, 0);
}
comprobar(remar.estado === "ganado", "Keeping the helm should win the crossing: " + remar.estado);
const remarFuera = RETO.crearBatalla({ tipo: "remar", duracion: 30, vida: 2, zona: 44, margen: 0.3 }, () => 0.5);
for (let i = 0; i < 40; i++) remarFuera.actualizar(0.05, 1, 0);
comprobar(remarFuera.vida < 2, "Drifting off the course should make the boat heel over: " + remarFuera.vida);

// The script: the labors are placed and their dialogues exist.
const conLabor = [];
for (const cap of CAPITULOS) {
  for (const paso of cap.pasos) {
    if (!paso.labor) continue;
    conLabor.push({ cap, paso });
    comprobar(LAB.TIPOS_LABOR.includes(paso.labor.tipo), "The step " + paso.id + " has an unknown labor: " + paso.labor.tipo);
    for (const clave of ["intro", "exito", "fallo"]) {
      comprobar(!!DIALOGOS[paso.labor[clave]], "The step " + paso.id + " is missing the dialogue " + clave + " of the labor");
    }
  }
}
comprobar(conLabor.length >= 4, "There should be at least four steps with a labor, there are " + conLabor.length);
const capitulosConLabor = new Set(conLabor.map((c) => c.cap.id));
comprobar(capitulosConLabor.size >= 3, "The labors should be in several chapters: " + [...capitulosConLabor].join(", "));

// The state: the labor is done once, gives its reward and the step goes on.
const estadoLabor = J.crearEstado(1);
comprobar(estadoLabor.laborHecho === false, "The game starts with no labor done");
J.aplicarEfectos(estadoLabor, { fe: 1 });
J.sumarRecursos(estadoLabor, { mineral: 2 });
J.sumarRecursos(estadoLabor, { mineral: 1, lena: 3 });
comprobar(estadoLabor.fe === 1, "The reward of the labor should raise the faith: " + estadoLabor.fe);
comprobar(estadoLabor.recursos.mineral === 3, "The ore should accumulate: " + estadoLabor.recursos.mineral);
comprobar(estadoLabor.recursos.lena === 3, "The flax should accumulate: " + estadoLabor.recursos.lena);
J.superarLabor(estadoLabor);
comprobar(estadoLabor.laborHecho === true, "The labor done should be noted down");
console.log("   labors: " + conLabor.length + " steps (" + conLabor.map((c) => c.paso.labor.tipo).join(", ") + ")");

// ---------- 32. The hidden objects ----------
seccion("32. The hidden objects");
const OBJ = await import("../src/engine/objetos.js");
const objetosDelGuion = [];
for (const cap of CAPITULOS) {
  for (const paso of cap.pasos) {
    if (!paso.objeto) continue;
    objetosDelGuion.push({ cap, paso });
    const datos = OBJ.objetoDe(paso.objeto.id);
    comprobar(!!datos, "The object " + paso.objeto.id + " is not in the catalogue");
    if (!datos) continue;
    comprobar(!!datos.pista && datos.pista.length > 10, "The object " + paso.objeto.id + " needs its clue");
    comprobar(!!datos.nombre && datos.nombre.length > 3, "The object " + paso.objeto.id + " needs its name");
    comprobar(!!DIALOGOS[paso.objeto.dialogo], "The object " + paso.objeto.id + " is missing its dialogue");
    // The step has to have the event of the object: without it, the chapter would
    // end without finding it.
    const evento = (paso.eventos || []).find((e) => e.tipo === "objeto" && e.id === paso.objeto.id);
    comprobar(!!evento, "The step " + paso.id + " should have the event of the object");
  }
}
comprobar(objetosDelGuion.length >= 20, "There should be an object per chapter, there are " + objetosDelGuion.length);
const capitulosConObjeto = new Set(objetosDelGuion.map((o) => o.cap.id));
comprobar(capitulosConObjeto.size >= 20, "The objects should be in all the chapters: " + [...capitulosConObjeto].size);
// One object per chapter and none repeated.
const ids = objetosDelGuion.map((o) => o.paso.objeto.id);
comprobar(new Set(ids).size === ids.length, "There are no two chapters with the same object");
// The object can be reached from the zone the step marks and it is not
// inside any obstacle.
for (const { cap, paso } of objetosDelGuion) {
  const clave = J.escenaDePaso(cap, cap.pasos.indexOf(paso));
  const mundo = construirEscena(clave, { noche: clave === "ciudad4" });
  const libre = estaLibre(paso.objeto.x, paso.objeto.z, 0.7, mundo.obstaculos);
  comprobar(libre, "Chapter " + cap.id + ": the object " + paso.objeto.id + " is inside an obstacle");
  const mapa = alcanzables(mundo, ESCENAS[clave].inicio);
  comprobar(!mapa.error, "Chapter " + cap.id + ": " + mapa.error);
  if (!mapa.error) {
    const zona = (paso.guia && paso.guia.zona && (ESCENAS[clave].zonas || {})[paso.guia.zona]) || null;
    const cerca = zona ? mapa.cerca(paso.objeto.x, paso.objeto.z, zona.r + 2) : mapa.cerca(paso.objeto.x, paso.objeto.z, 3);
    comprobar(cerca, "Chapter " + cap.id + ": the object " + paso.objeto.id + " cannot be reached from where the step marks");
  }
}
// The game notes the objects found.
const estadoObjetos = J.crearEstado(1);
comprobar(estadoObjetos.objetosHallados.length === 0, "The game starts without objects");
comprobar(J.marcarObjeto(estadoObjetos, "monedas"), "The object found should be noted down");
comprobar(!J.marcarObjeto(estadoObjetos, "monedas"), "An object already found is not noted down twice");
comprobar(J.objetoHallado(estadoObjetos, "monedas"), "The object should show up as found");
console.log("   objects: " + objetosDelGuion.length + " in " + capitulosConObjeto.size + " chapters");

// ---------- 33. The family and the cost of failing ----------
seccion("33. The family and the cost of failing");
const FAM = await import("../src/engine/familia.js");
const COS = await import("../src/engine/costes.js");

// The three virtues decide how the house stands.
const conAtributos = (fe, obediencia, amor) => {
  const e = J.crearEstado(1);
  e.fe = fe;
  e.obediencia = obediencia;
  e.amor = amor;
  return e;
};
const alto = conAtributos(3, 4, 4);
const bajo = conAtributos(1, 0, 0);
comprobar(FAM.estadoDeLaFamilia(alto).unidad, "With high obedience the family should stay together");
comprobar(!FAM.estadoDeLaFamilia(bajo).unidad, "With low obedience the family should not stay together");
comprobar(FAM.estadoDeLaFamilia(bajo).seAdelantan, "With low obedience Laman and Lemuel fall away");
comprobar(!FAM.estadoDeLaFamilia(alto).seAdelantan, "With high obedience nobody falls away");
comprobar(FAM.estadoDeLaFamilia(alto).teAvisa, "With high love they warn you");
comprobar(!FAM.estadoDeLaFamilia(bajo).teAvisa, "With low love nobody warns you");
comprobar(FAM.estadoDeLaFamilia(conAtributos(9, 2, 2)).rezaSinCrisis, "With very high faith you pray without a crisis");
comprobar(!FAM.estadoDeLaFamilia(conAtributos(2, 2, 2)).rezaSinCrisis, "With little faith you have to choose the verse");
comprobar(FAM.seAdelanta("laman", bajo), "Laman falls away with low obedience");
comprobar(!FAM.seAdelanta("nefi", bajo), "Nephi does not fall away from himself");
comprobar(!FAM.seAdelanta("laman", alto), "Laman does not fall away with high obedience");

// The branch of chapter 7: with low obedience there is another dialogue and another challenge.
const eventoAlto = { tipo: "clamar", id: "atado", dialogo: "c7_atado", dialogoBaja: "c7_atado_flechas" };
comprobar(J.dialogoDeEvento(eventoAlto, alto) === "c7_atado", "With high obedience the dialogue is the usual one");
comprobar(J.dialogoDeEvento(eventoAlto, bajo) === "c7_atado_flechas", "With low obedience the dialogue is the other one");
comprobar(J.dialogoDeEvento({ tipo: "zona", id: "x", dialogo: "c1_x" }, bajo) === "c1_x", "An event without a low version is not changed");
const retoAlto = { tipo: "liberarse", tipoBaja: "esquivar", varianteBaja: "persecucion", intro: "i", exito: "e", fallo: "f", introBaja: "ib", exitoBaja: "eb", falloBaja: "fb" };
comprobar(J.tipoDeReto(retoAlto, alto) === "liberarse", "With high obedience the challenge is the usual one");
comprobar(J.tipoDeReto(retoAlto, bajo) === "esquivar", "With low obedience the challenge is the other one");
comprobar(J.retoDeEstado(retoAlto, bajo).variante === "persecucion", "The challenge of the low branch carries its variant");
comprobar(J.retoDeEstado(retoAlto, alto).variante === undefined, "The usual challenge does not change its variant");
comprobar(J.dialogoDeReto(retoAlto, bajo, "intro") === "ib", "The challenge of the low branch has its intro");
comprobar(J.dialogoDeReto(retoAlto, alto, "intro") === "i", "The usual challenge has its intro");

// The cost of failing: first the food, then the faith, and at the end a brother.
const estadoCoste = J.crearEstado(1);
estadoCoste.fe = 4;
estadoCoste.obediencia = 3;
estadoCoste.recursos.comida = 2;
const costeComida = COS.aplicarCoste(estadoCoste, 1);
comprobar(costeComida && costeComida.tipo === "comida", "The first cost is the food: " + (costeComida && costeComida.tipo));
comprobar(estadoCoste.recursos.comida === 1, "The food is lost: " + estadoCoste.recursos.comida);
comprobar(COS.aplicarCoste(estadoCoste, 1) === null, "The cost is charged once per chapter");
estadoCoste.recursos.comida = 0;
const costeFe = COS.aplicarCoste(estadoCoste, 2);
comprobar(costeFe && costeFe.tipo === "fe", "Without food, the next cost is the faith: " + (costeFe && costeFe.tipo));
comprobar(estadoCoste.fe === 2, "The faith is left at half: " + estadoCoste.fe);
const costeHermano = COS.aplicarCoste(estadoCoste, 3);
comprobar(costeHermano && costeHermano.tipo === "hermano", "The last thing is that a brother leaves: " + (costeHermano && costeHermano.tipo));
comprobar(estadoCoste.perdioHermano === true, "The brother who leaves is noted down");
comprobar(estadoCoste.obediencia === 1, "The obedience lowers with the brother: " + estadoCoste.obediencia);
comprobar(COS.aplicarCoste(estadoCoste, 4) === null, "A brother only leaves once: after that there is nothing left to lose");

console.log("   family: obedience, love and faith rule; the failure is charged");

console.log("\n" + comprobaciones + " comprobaciones, " + fallos + " fallos");
process.exit(fallos ? 1 : 0);
