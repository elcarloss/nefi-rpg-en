// Pure game logic (without three.js): steps, events, effects and script validation.
import { CAPITULOS, DIALOGOS, OBJETOS } from "./data/script.js";
import { FICHAS } from "./data/cards.js";
import { TIPOS_RETO, VARIANTES_ESQUIVAR } from "./engine/reto.js";
import { desbloquearVersiculos as desbloquearRefs, SITUACIONES } from "./engine/versiculos.js";
import { validarLabor } from "./engine/labores.js";
import { TIPOS_OBJETO } from "./engine/objetos.js";
import { estadoDeLaFamilia } from "./engine/familia.js";
import { ESCENAS } from "./data/map.js";

export { OBJETOS };

export const ATRIBUTOS = ["fe", "obediencia", "amor"];

export function crearEstado(capitulo = 1) {
  return {
    version: 1,
    capitulo,
    paso: 0,
    progreso: 0,
    eventosHechos: [],
    oracionesHechas: [],
    fe: 0,
    obediencia: 0,
    amor: 0,
    inventario: [],
    diario: [],
    // The chapter's work: it is done once and gives its reward.
    laborHecho: false,
    // The hidden objects you have already found, one per chapter.
    objetosHallados: [],
    // The chapters in which you have already paid a cost for failing.
    penalizaciones: [],
    // If a brother has left because of the cost of failing.
    perdioHermano: false,
    // What is gathered from the work: firewood, ore, water, seeds and food.
    recursos: { lena: 0, mineral: 0, agua: 0, semillas: 0, comida: 0 },
    // The verses the player has already read: they are the ammunition for crises.
    versiculos: [],
    // The phrases the game repeats to you when you win a crisis.
    ecos: [],
    // The crises already resolved and those already consulted in the journal.
    crisisHechas: [],
    crisisConsultadas: [],
    // The clothing Nephi wears (Laban's clothes in chapter 4); null = his own.
    aspecto: null,
    // A step with a challenge is not completed until the player overcomes it.
    retoSuperado: false,
    terminado: false
  };
}

export function capituloDe(estado) {
  if (!estado) return null;
  return CAPITULOS.find((c) => c.id === estado.capitulo) || null;
}

// The book a chapter comes from: "1 Nephi 3" and "1 Nephi 2 and 3:1-8" are from
// the book "1 Nephi".
export function libroDe(capitulo) {
  const cita = String((capitulo && capitulo.cita) || "");
  const m = /^(.*?)\s+\d/.exec(cita);
  return m ? m[1].trim() : "";
}

// The chapters grouped by book, in the order they appear. The main
// menu shows the books; the chapters are seen when entering one.
export function librosDe(capitulos) {
  const grupos = new Map();
  for (const c of capitulos) {
    const nombre = libroDe(c);
    if (!grupos.has(nombre)) grupos.set(nombre, []);
    grupos.get(nombre).push(c);
  }
  return Array.from(grupos, ([nombre, caps]) => ({ nombre, capitulos: caps }));
}

// A step's scene is the last one indicated up to that step.
export function escenaDePaso(capitulo, indice) {
  if (!capitulo) return null;
  let escena = capitulo.escena;
  for (let i = 0; i <= indice && i < capitulo.pasos.length; i++) {
    if (capitulo.pasos[i].escena) escena = capitulo.pasos[i].escena;
  }
  return escena;
}

export function pasoActual(estado) {
  const cap = capituloDe(estado);
  if (!cap || estado.terminado) return null;
  return cap.pasos[estado.paso] || null;
}

export function claveEvento(tipo, id) {
  return tipo + ":" + id;
}

export function buscarEvento(estado, tipo, id) {
  const paso = pasoActual(estado);
  if (!paso) return null;
  const clave = claveEvento(tipo, id);
  const evento = (paso.eventos || []).find((e) => claveEvento(e.tipo, e.id) === clave);
  if (!evento) return null;
  if (estado.eventosHechos.includes(clave)) return null;
  return { paso, evento, clave };
}

export function marcarEvento(estado, clave) {
  if (!estado.eventosHechos.includes(clave)) estado.eventosHechos.push(clave);
}

export function aplicarEfectos(estado, ef) {
  const cambios = [];
  if (!ef) return cambios;
  for (const a of ATRIBUTOS) {
    if (typeof ef[a] === "number" && ef[a] !== 0) {
      estado[a] = Math.max(0, estado[a] + ef[a]);
      cambios.push(a);
    }
  }
  if (ef.objeto && !estado.inventario.includes(ef.objeto)) {
    estado.inventario.push(ef.objeto);
    cambios.push("objeto:" + ef.objeto);
  }
  if (ef.aspecto) {
    estado.aspecto = { tunica: ef.aspecto.tunica, manto: ef.aspecto.manto };
    cambios.push("aspecto");
  }
  if (ef.quitarObjeto) {
    if (estado.inventario.includes(ef.quitarObjeto)) {
      estado.inventario = estado.inventario.filter((o) => o !== ef.quitarObjeto);
      cambios.push("quitar:" + ef.quitarObjeto);
    }
  }
  if (ef.diario) {
    const yaEsta = estado.diario.some((d) => d.ref === ef.diario.ref && d.texto === ef.diario.texto);
    if (!yaEsta) {
      estado.diario.push({ ref: ef.diario.ref, texto: ef.diario.texto });
      cambios.push("diario");
    }
  }
  return cambios;
}

// Marks the event as done and returns how much it adds to the step's progress.
// Returns null if that event is not from the current step or was already done: each
// character or zone counts only once per step.
export function registrarEvento(estado, tipo, id) {
  const encontrado = buscarEvento(estado, tipo, id);
  if (!encontrado) return null;
  marcarEvento(estado, encontrado.clave);
  return encontrado.evento.suma === undefined ? 1 : encontrado.evento.suma;
}

// The clothing Nephi wears. Laban's clothes (the appearance set by the script in
// chapter 4) are kept during that chapter, even if the game is saved and
// continued; from chapter 5 onward Nephi wears his own again.
export function aspectoDe(estado) {
  if (!estado || estado.capitulo !== 4) return null;
  const a = estado.aspecto;
  if (!a || typeof a.tunica !== "number" || typeof a.manto !== "number") return null;
  return { tunica: a.tunica, manto: a.manto };
}

// The step's events are already done (the challenge, if any, is still pending).
export function eventosCompletos(estado) {
  const paso = pasoActual(estado);
  if (!paso) return false;
  return estado.progreso >= (paso.requeridos || 1);
}

export function pasoCompletado(estado) {
  const paso = pasoActual(estado);
  if (!paso || !eventosCompletos(estado)) return false;
  // A pending challenge or work stops the step: you do not move to another chapter
  // without having overcome them.
  if (paso.reto && estado.retoSuperado !== true) return false;
  if (paso.labor && estado.laborHecho !== true) return false;
  return true;
}

export function superarReto(estado) {
  estado.retoSuperado = true;
}

// The step's work is done: the reward is given and the step can continue.
export function superarLabor(estado) {
  estado.laborHecho = true;
}

// What is gathered from a work task.
export function sumarRecursos(estado, recursos) {
  if (!estado || !recursos) return;
  if (!estado.recursos || typeof estado.recursos !== "object") estado.recursos = {};
  for (const [clave, cantidad] of Object.entries(recursos)) {
    const n = Number(cantidad);
    if (!Number.isFinite(n) || n === 0) continue;
    estado.recursos[clave] = (estado.recursos[clave] || 0) + n;
  }
}

export function avanzarPaso(estado) {
  const cap = capituloDe(estado);
  if (!cap) return true;
  estado.paso += 1;
  estado.progreso = 0;
  estado.eventosHechos = [];
  estado.retoSuperado = false;
  estado.laborHecho = false;
  if (estado.paso >= cap.pasos.length) {
    estado.terminado = true;
    return true;
  }
  return false;
}

export function reiniciarPaso(estado) {
  estado.progreso = 0;
  estado.eventosHechos = [];
  estado.retoSuperado = false;
  estado.laborHecho = false;
}

export function totalPasos(estado) {
  const cap = capituloDe(estado);
  return cap ? cap.pasos.length : 0;
}

// ---------- Dialogues ----------
export function obtenerDialogo(id) {
  return DIALOGOS[id] || null;
}

export function referenciaDe(v) {
  if (!v || v.length < 2) return "";
  const [c, a, b] = v;
  return b ? `1 Nephi ${c}:${a}-${b}` : `1 Nephi ${c}:${a}`;
}

export function textoDeLinea(linea, versiculos) {
  if (linea.t) return linea.t;
  if (linea.v && versiculos) {
    const [c, a, b] = linea.v;
    const lista = versiculos[String(c)] || {};
    const partes = [];
    for (let n = a; n <= (b || a); n++) {
      if (lista[n]) partes.push(lista[n]);
    }
    if (partes.length) return partes.join(" ");
  }
  return "";
}

export function opcionesDe(linea) {
  return linea.eleccion || [];
}

// ---------- The family in the script ----------

// The event's dialogue: with low obedience there is another version of the scene.
export function dialogoDeEvento(evento, estado) {
  if (!evento) return null;
  if (evento.dialogoBaja && !estadoDeLaFamilia(estado).unidad) return evento.dialogoBaja;
  return evento.dialogo || null;
}

// The challenge type: with low obedience the challenge is another one.
export function tipoDeReto(reto, estado) {
  if (!reto) return null;
  if (reto.tipoBaja && !estadoDeLaFamilia(estado).unidad) return reto.tipoBaja;
  return reto.tipo || null;
}

// The challenge that corresponds to this state, with its type and variant.
export function retoDeEstado(reto, estado) {
  if (!reto) return null;
  const datos = Object.assign({}, reto);
  datos.tipo = tipoDeReto(reto, estado);
  if (reto.tipoBaja && datos.tipo === reto.tipoBaja && reto.varianteBaja) datos.variante = reto.varianteBaja;
  return datos;
}

// The challenge's dialogue (intro, success or failure): with low obedience there is another one.
export function dialogoDeReto(reto, estado, clave) {
  if (!reto) return null;
  if (reto[clave + "Baja"] && !estadoDeLaFamilia(estado).unidad) return reto[clave + "Baja"];
  return reto[clave] || null;
}

// ---------- Verses and crises ----------

// The cost of a crisis can leave faith below zero: otherwise, at
// the start of the game, with faith at zero, failing would cost nothing.
export function aplicarFe(estado, delta) {
  if (!estado || typeof delta !== "number" || delta === 0) return;
  estado.fe = (estado.fe || 0) + delta;
}

// The verses the player has read. Games saved before
// this mechanic do not have the field: an empty list is returned.
export function versiculosDe(estado) {
  return estado && Array.isArray(estado.versiculos) ? estado.versiculos : [];
}

// The verses covered by a reference are unlocked. Returns whether any
// new one has been added.
export function desbloquearVersiculo(estado, ref) {
  if (!estado) return false;
  if (!Array.isArray(estado.versiculos)) estado.versiculos = [];
  const antes = estado.versiculos.length;
  estado.versiculos = desbloquearRefs(ref, estado.versiculos);
  return estado.versiculos.length !== antes;
}

// The chapter's hidden object, when it is found.
export function marcarObjeto(estado, id) {
  if (!estado || !id) return false;
  if (!Array.isArray(estado.objetosHallados)) estado.objetosHallados = [];
  if (estado.objetosHallados.includes(id)) return false;
  estado.objetosHallados.push(id);
  return true;
}

export function objetoHallado(estado, id) {
  return !!(estado && Array.isArray(estado.objetosHallados) && estado.objetosHallados.includes(id));
}

// The echo won by getting a crisis right: a phrase the game repeats.
export function registrarEco(estado, eco) {
  if (!estado || !eco) return false;
  if (!Array.isArray(estado.ecos)) estado.ecos = [];
  if (estado.ecos.includes(eco)) return false;
  estado.ecos.push(eco);
  return true;
}

export function crisisResuelta(estado, id) {
  return !!(estado && Array.isArray(estado.crisisHechas) && estado.crisisHechas.includes(id));
}

export function marcarCrisis(estado, id) {
  if (!estado || !id) return;
  if (!Array.isArray(estado.crisisHechas)) estado.crisisHechas = [];
  if (!estado.crisisHechas.includes(id)) estado.crisisHechas.push(id);
}

// Consulting the journal in a crisis is only allowed once.
export function crisisConsultada(estado, id) {
  return !!(estado && Array.isArray(estado.crisisConsultadas) && estado.crisisConsultadas.includes(id));
}

export function marcarConsulta(estado, id) {
  if (!estado || !id) return;
  if (!Array.isArray(estado.crisisConsultadas)) estado.crisisConsultadas = [];
  if (!estado.crisisConsultadas.includes(id)) estado.crisisConsultadas.push(id);
}

// ---------- Script validation ----------
export function validarGuion(versiculos) {
  const errores = [];
  const aviso = (m) => errores.push(m);
  const idsCap = new Set();
  for (const cap of CAPITULOS) {
    if (idsCap.has(cap.id)) aviso(`Duplicate chapter: ${cap.id}`);
    idsCap.add(cap.id);
    if (!cap.titulo || !cap.cita || !cap.intro) aviso(`Chapter ${cap.id}: missing title, quote or intro`);
    if (!Array.isArray(cap.pasos) || !cap.pasos.length) {
      aviso(`Chapter ${cap.id}: no steps`);
      continue;
    }
    const idsPaso = new Set();
    let escenaActual = cap.escena;
    for (const paso of cap.pasos) {
      if (!paso.id) aviso(`Chapter ${cap.id}: step without id`);
      if (idsPaso.has(paso.id)) aviso(`Chapter ${cap.id}: duplicate step ${paso.id}`);
      idsPaso.add(paso.id);
      if (!paso.objetivo) aviso(`Chapter ${cap.id}, step ${paso.id}: no objective`);
      if (paso.escena) escenaActual = paso.escena;
      const escena = escenaActual;
      const datos = ESCENAS[escena];
      if (!datos) {
        aviso(`Chapter ${cap.id}, step ${paso.id}: unknown scene ${escena}`);
        continue;
      }
      const eventos = paso.eventos || [];
      if (!eventos.length) aviso(`Chapter ${cap.id}, step ${paso.id}: no events`);
      const sumaTotal = eventos.reduce((a, e) => a + (e.suma === undefined ? 1 : e.suma), 0);
      if (sumaTotal < (paso.requeridos || 1)) {
        aviso(`Chapter ${cap.id}, step ${paso.id}: the events do not reach the required amount`);
      }
      for (const e of eventos) {
        if (!["zona", "hablar", "oracion", "clamar", "objeto"].includes(e.tipo)) aviso(`Step ${paso.id}: invalid event type ${e.tipo}`);
        if (e.tipo === "objeto") {
          // The hidden object must be in this step and in its place.
          if (!paso.objeto) aviso(`Step ${paso.id}: the "objeto" event needs the step's object`);
          else if (paso.objeto.id !== e.id) aviso(`Step ${paso.id}: the "objeto" event ${e.id} does not match the object ${paso.objeto.id}`);
        }
        // "clamar" does not need a destination: it is Nephi's prayer while he is
        // bound. "objeto" neither: its place is in the step itself.
        if (e.tipo !== "clamar" && e.tipo !== "objeto") {
          const destino = e.tipo === "zona" ? datos.zonas : datos.npcs;
          if (!destino || !destino[e.id]) aviso(`Step ${paso.id}: ${e.tipo} "${e.id}" does not exist in scene ${escena}`);
        }
        if (!DIALOGOS[e.dialogo]) aviso(`Step ${paso.id}: unknown dialogue ${e.dialogo}`);
        if (e.tipo === "oracion") aviso(`Step ${paso.id}: prayer should not go in steps`);
      }
      if (paso.guia) {
        if (paso.guia.zona && !(datos.zonas || {})[paso.guia.zona]) aviso(`Step ${paso.id}: guide to nonexistent zone`);
        if (paso.guia.npc && !(datos.npcs || {})[paso.guia.npc]) aviso(`Step ${paso.id}: guide to nonexistent npc`);
      }
      for (const id of paso.seguir || []) {
        if (!(datos.npcs || {})[id]) aviso(`Step ${paso.id}: follow nonexistent npc ${id}`);
      }
      for (const [id, destino] of Object.entries(paso.mover || {})) {
        if (!(datos.npcs || {})[id]) aviso(`Step ${paso.id}: move nonexistent npc ${id}`);
        if (!destino || typeof destino.x !== "number" || typeof destino.z !== "number") {
          aviso(`Step ${paso.id}: move ${id} without valid coordinates`);
        }
        if (destino && destino.via && !Array.isArray(destino.via)) {
          aviso(`Step ${paso.id}: ${id}'s path is not a list`);
        }
      }
      if (paso.liahona) {
        if (!Array.isArray(paso.liahona) || !paso.liahona.length) {
          aviso(`Step ${paso.id}: the liahona needs a route`);
        } else {
          for (const p of paso.liahona) {
            if (!Array.isArray(p) || p.length !== 2 || typeof p[0] !== "number" || typeof p[1] !== "number") {
              aviso(`Step ${paso.id}: invalid liahona point`);
            }
          }
        }
      }
      if (paso.labor) {
        validarLabor(paso.labor, `Chapter ${cap.id}, step ${paso.id}, work`, aviso);
      }
      if (paso.objeto) {
        const donde = `Chapter ${cap.id}, step ${paso.id}, object`;
        if (!TIPOS_OBJETO.includes(paso.objeto.id)) aviso(`${donde}: unknown object ${paso.objeto.id}`);
        if (typeof paso.objeto.x !== "number" || typeof paso.objeto.z !== "number") aviso(`${donde}: the object needs its place`);
        else {
          const lim = ESCENAS[escena].limites;
          if (paso.objeto.x < lim.minX || paso.objeto.x > lim.maxX || paso.objeto.z < lim.minZ || paso.objeto.z > lim.maxZ) {
            aviso(`${donde}: the object is outside the scene`);
          }
        }
        if (!DIALOGOS[paso.objeto.dialogo]) aviso(`${donde}: unknown dialogue ${paso.objeto.dialogo}`);
      }
      if (paso.reto) {
        const r = paso.reto;
        const donde = `Chapter ${cap.id}, step ${paso.id}, challenge`;
        if (!r.id) aviso(`${donde}: no id`);
        if (!TIPOS_RETO.includes(r.tipo)) aviso(`${donde}: unknown type ${r.tipo}`);
        for (const clave of ["intro", "exito", "fallo"]) {
          if (!DIALOGOS[r[clave]]) aviso(`${donde}: unknown dialogue ${r[clave]}`);
        }
        for (const clave of [
          "duracion", "vida", "ritmo", "ritmoMin", "ritmoRayos", "ritmoRayosMin", "velocidad", "velocidadMax",
          "tirones", "esperaMin", "esperaMax", "ventana", "ventanaMin",
          "empuje", "empujeMax", "velocidadJugador", "aviso", "foco", "focoMin", "margen", "margenMin",
          // The hunt: the prey, the range of the arrow and how far it flees.
          "presas", "radio", "huida", "enfriamiento", "cambio"
        ]) {
          if (r[clave] !== undefined && (typeof r[clave] !== "number" || !(r[clave] > 0))) {
            aviso(`${donde}: ${clave} must be a positive number`);
          }
        }
        if (r.alInicio !== undefined && typeof r.alInicio !== "boolean") aviso(`${donde}: alInicio must be true or false`);
        if (r.tipo === "esquivar" && r.variante !== undefined && !VARIANTES_ESQUIVAR.includes(r.variante)) {
          aviso(`${donde}: unknown variant ${r.variante}`);
        }
      }
      const conocidos = new Set(["angel", "pilar", ...(datos.especiales || []), ...Object.keys(datos.npcs || {})]);
      for (const id of paso.mostrar || []) {
        if (!conocidos.has(id)) aviso(`Step ${paso.id}: show nonexistent npc ${id}`);
      }
      for (const id of paso.ocultar || []) {
        if (!conocidos.has(id)) aviso(`Step ${paso.id}: hide nonexistent npc ${id}`);
      }
    }
  }

  for (const [id, d] of Object.entries(DIALOGOS)) {
    if (!Array.isArray(d.lineas) || !d.lineas.length) {
      aviso(`Dialogue ${id}: no lines`);
      continue;
    }
    d.lineas.forEach((l, i) => {
      const donde = `Dialogue ${id}, line ${i + 1}`;
      if (l.eleccion) {
        if (!Array.isArray(l.eleccion) || l.eleccion.length < 2 || l.eleccion.length > 4) {
          aviso(`${donde}: the choice needs between 2 and 4 options`);
          return;
        }
        for (const op of l.eleccion) {
          if (!op.t) aviso(`${donde}: option without text`);
          for (const s of op.sigue || []) validarLinea(s, donde, aviso, versiculos);
        }
        return;
      }
      validarLinea(l, donde, aviso, versiculos);
    });
  }

  for (const [escena, datos] of Object.entries(ESCENAS)) {
    for (const [id, p] of Object.entries(datos.npcs || {})) {
      if (!FICHAS[p.ficha || id]) aviso(`Scene ${escena}: npc ${id} has no card`);
      if (p.x < datos.limites.minX || p.x > datos.limites.maxX || p.z < datos.limites.minZ || p.z > datos.limites.maxZ) {
        aviso(`Scene ${escena}: npc ${id} outside the limits`);
      }
    }
    for (const [id, z] of Object.entries(datos.zonas || {})) {
      if (z.x < datos.limites.minX || z.x > datos.limites.maxX || z.z < datos.limites.minZ || z.z > datos.limites.maxZ) {
        aviso(`Scene ${escena}: zone ${id} outside the limits`);
      }
    }
    for (const o of datos.oraciones || []) {
      if (!DIALOGOS[o.dialogo]) aviso(`Scene ${escena}: prayer ${o.id} with unknown dialogue`);
    }
  }
  return errores;
}

function validarLinea(l, donde, aviso, versiculos) {
  if (l.eleccion) {
    aviso(`${donde}: nested choice not allowed`);
    return;
  }
  const tieneTexto = typeof l.t === "string" && l.t.length > 0;
  const tieneVersiculo = Array.isArray(l.v) && l.v.length >= 2;
  if (!tieneTexto && !tieneVersiculo) aviso(`${donde}: no text`);
  if (l.q && l.q !== "narrador" && !FICHAS[l.q]) aviso(`${donde}: unknown character ${l.q}`);
  if (!l.narracion && !l.q) aviso(`${donde}: missing speaker`);
  if (l.ref && !/^1 Nephi \d+:\d+(-\d+)?(, ?\d+(:\d+(-\d+)?)?)*$/.test(l.ref)) aviso(`${donde}: reference with invalid format ${l.ref}`);
  // Nephi's bonds: who ties him and who lunges at him.
  if (l.atado !== undefined && typeof l.atado !== "boolean") aviso(`${donde}: "atado" must be true or false`);
  for (const clave of ["por", "acercar"]) {
    if (l[clave] === undefined) continue;
    if (!Array.isArray(l[clave]) || !l[clave].length) aviso(`${donde}: "${clave}" must be a list of characters`);
    else for (const id of l[clave]) if (!FICHAS[id]) aviso(`${donde}: "${clave}" with an unknown character ${id}`);
  }
  if (tieneVersiculo) {
    const [c, a, b] = l.v;
    if (versiculos) {
      const lista = versiculos[String(c)];
      if (!lista) aviso(`${donde}: chapter ${c} without loaded verses`);
      else {
        for (let n = a; n <= (b || a); n++) {
          if (!lista[n]) aviso(`${donde}: missing 1 Nephi ${c}:${n}`);
        }
      }
    }
    if (b !== undefined && b < a) aviso(`${donde}: invalid verse range`);
  }
  // The crisis: the verse that must be prayed at that moment.
  if (l.crisis !== undefined) {
    if (!l.crisis || typeof l.crisis !== "object" || Array.isArray(l.crisis)) {
      aviso(`${donde}: "crisis" must be an object`);
    } else {
      if (!SITUACIONES[l.crisis.situacion]) aviso(`${donde}: crisis with unknown situation ${l.crisis.situacion}`);
      if (l.crisis.texto !== undefined && typeof l.crisis.texto !== "string") aviso(`${donde}: the crisis text must be text`);
    }
  }
  if (l.ef) validarEfectos(l.ef, donde, aviso);
}

function validarEfectos(ef, donde, aviso) {
  for (const a of ATRIBUTOS) {
    if (ef[a] !== undefined && typeof ef[a] !== "number") aviso(`${donde}: effect ${a} not numeric`);
  }
  if (ef.objeto && !OBJETOS[ef.objeto]) aviso(`${donde}: unknown object ${ef.objeto}`);
  if (ef.diario && (!ef.diario.ref || !ef.diario.texto)) aviso(`${donde}: incomplete journal entry`);
  if (ef.aspecto) {
    for (const clave of ["tunica", "manto"]) {
      if (typeof ef.aspecto[clave] !== "number") aviso(`${donde}: the appearance needs numeric ${clave}`);
    }
  }
}
