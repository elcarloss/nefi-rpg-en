// HTML interface over the canvas: HUD, dialogue, journal, menus and fades.
import { OBJETOS } from "../data/script.js";
import { duracion, fecha, navegador, paisNombre } from "./estadisticas.js";

export { OBJETOS };

const $ = (id) => document.getElementById(id);

export function crearInterfaz({ audio } = {}) {
  const el = {
    hud: $("hud"),
    hudNum: $("hud-num"),
    hudTitulo: $("hud-titulo"),
    objTexto: $("hud-obj-texto"),
    progreso: $("hud-progreso"),
    inventario: $("hud-inventario"),
    prompt: $("prompt"),
    ayuda: $("ayuda"),
    dia: $("dia"),
    dialogo: $("dialogo"),
    dlgNombre: $("dlg-nombre"),
    dlgRef: $("dlg-ref"),
    dlgTexto: $("dlg-texto"),
    dlgOpciones: $("dlg-opciones"),
    dlgContinuar: $("dlg-continuar"),
    fundido: $("fundido"),
    aviso: $("aviso"),
    intro: $("intro"),
    titulo: $("titulo"),
    menu: $("menu"),
    diario: $("diario"),
    crisis: $("crisis"),
    final: $("final"),
    error: $("error")
  };

  let escritura = null;
  let escrituraObj = null;
  let resolverLinea = null;
  let resolverOpciones = null;
  let textoCompleto = false;
  let inventarioPrevio = [];
  let avisoTimer = null;

  // ---------- HUD ----------
  function mostrarHud(visible) {
    el.hud.classList.toggle("oculto", !visible);
  }

  // The objective types itself out, letter by letter: the player sees that the task
  // has changed without having to read a whole panel.
  function escribirObjetivo(texto) {
    if (escrituraObj) {
      clearInterval(escrituraObj);
      escrituraObj = null;
    }
    if (!texto) {
      el.objTexto.textContent = "";
      return;
    }
    let i = 0;
    el.objTexto.textContent = "";
    el.objTexto.classList.add("escribiendo");
    const paso = Math.max(1, Math.ceil(texto.length / 90));
    escrituraObj = setInterval(() => {
      i = Math.min(texto.length, i + paso);
      el.objTexto.textContent = texto.slice(0, i);
      if (i >= texto.length) {
        clearInterval(escrituraObj);
        escrituraObj = null;
        el.objTexto.classList.remove("escribiendo");
      }
    }, 16);
  }

  function actualizarHud({ cita, titulo, objetivo, progreso, stats, inventario }) {
    if (cita !== undefined) el.hudNum.textContent = cita;
    if (titulo !== undefined) el.hudTitulo.textContent = titulo;
    if (objetivo !== undefined && el.objTexto.dataset.objetivo !== objetivo) {
      // The objective types out letter by letter: you notice it has changed.
      el.objTexto.dataset.objetivo = objetivo;
      escribirObjetivo(objetivo);
    }
    if (progreso !== undefined) el.progreso.textContent = progreso;
    if (stats) {
      for (const clave of ["fe", "obediencia", "amor"]) {
        const nodo = $("st-" + clave);
        const valor = String(stats[clave] ?? 0);
        if (nodo.textContent !== valor) {
          const antes = Number(nodo.textContent || 0);
          nodo.textContent = valor;
          const caja = nodo.parentElement;
          const sube = Number(valor) > antes;
          caja.classList.remove("subio", "bajo");
          void caja.offsetWidth;
          caja.classList.add(sube ? "subio" : "bajo");
          // A brief sound: you hear that something has changed.
          if (audio) {
            if (sube && audio.sube) audio.sube();
            else if (!sube && audio.baja) audio.baja();
          }
        }
      }
    }
    if (inventario) {
      el.inventario.innerHTML = "";
      for (const id of inventario) {
        const chip = document.createElement("span");
        chip.className = "inv" + (inventarioPrevio.includes(id) ? "" : " nuevo");
        chip.textContent = OBJETOS[id] || id;
        el.inventario.appendChild(chip);
      }
      inventarioPrevio = inventario.slice();
    }
  }

  function mostrarPrompt(texto) {
    if (!texto) {
      el.prompt.classList.add("oculto");
      return;
    }
    const tecla = document.body.classList.contains("tactil") ? "" : "<kbd>E</kbd>";
    el.prompt.innerHTML = tecla + texto;
    el.prompt.classList.remove("oculto");
  }

  function mostrarDia(texto) {
    if (!texto) {
      el.dia.classList.add("oculto");
      return;
    }
    el.dia.textContent = texto;
    el.dia.classList.remove("oculto");
  }

  function mostrarAyuda() {
    el.ayuda.classList.remove("oculto");
    el.ayuda.classList.remove("desvanecer");
    setTimeout(() => el.ayuda.classList.add("desvanecer"), 9000);
  }

  function aviso(texto, ms = 2600) {
    el.aviso.textContent = texto;
    el.aviso.classList.remove("oculto");
    clearTimeout(avisoTimer);
    avisoTimer = setTimeout(() => el.aviso.classList.add("oculto"), ms);
  }

  // ---------- Fundido ----------
  function fundido(activo, ms = 600) {
    el.fundido.classList.toggle("activo", activo);
    return new Promise((r) => setTimeout(r, ms));
  }

  // ---------- Dialogue ----------
  function detenerEscritura() {
    if (escritura) {
      clearInterval(escritura);
      escritura = null;
    }
  }

  function mostrarLinea(linea, texto) {
    return new Promise((resolver) => {
      el.dialogo.classList.remove("oculto");
      el.dlgOpciones.innerHTML = "";
      el.dlgOpciones.classList.add("oculto");
      // While the line is being typed it does not say "continue": the indicator
      // appears when all the text is there, which is when you can go on.
      el.dlgContinuar.classList.add("oculto");
      el.dlgContinuar.textContent = "Continue ▸";
      const esNarracion = !!linea.narracion;
      el.dlgNombre.textContent = esNarracion ? "" : linea.nombre || "";
      el.dlgNombre.style.color = linea.color || "";
      el.dlgRef.textContent = linea.ref || "";
      el.dlgTexto.className = "";
      if (esNarracion) el.dlgTexto.classList.add("narracion");
      if (linea.cita) el.dlgTexto.classList.add("cita");
      el.dlgTexto.classList.add("escribiendo");
      el.dlgTexto.textContent = "";
      textoCompleto = false;
      let i = 0;
      const paso = Math.max(1, Math.ceil(texto.length / 220));
      escritura = setInterval(() => {
        i = Math.min(texto.length, i + paso);
        el.dlgTexto.textContent = texto.slice(0, i);
        if (i >= texto.length) {
          detenerEscritura();
          textoCompleto = true;
          el.dlgTexto.classList.remove("escribiendo");
          el.dlgContinuar.classList.remove("oculto");
        }
      }, 16);
      resolverLinea = () => {
        if (!textoCompleto) {
          detenerEscritura();
          el.dlgTexto.textContent = texto;
          el.dlgTexto.classList.remove("escribiendo");
          textoCompleto = true;
          el.dlgContinuar.classList.remove("oculto");
          return;
        }
        resolverLinea = null;
        resolver();
      };
    });
  }

  function mostrarOpciones(opciones) {
    return new Promise((resolver) => {
      el.dlgOpciones.innerHTML = "";
      el.dlgOpciones.classList.remove("oculto");
      // With the options on screen the player has to choose: they are told
      // how, because otherwise the dialogue seems stuck.
      el.dlgContinuar.classList.remove("oculto");
      el.dlgContinuar.textContent = "Choose with 1-" + opciones.length + " or click ▸";
      opciones.forEach((op, i) => {
        const b = document.createElement("button");
        const num = document.createElement("span");
        num.className = "num";
        num.textContent = String(i + 1);
        const txt = document.createElement("span");
        txt.textContent = op.t;
        b.append(num, txt);
        b.addEventListener("click", (e) => {
          e.stopPropagation();
          elegir(i);
        });
        el.dlgOpciones.appendChild(b);
      });
      resolverOpciones = resolver;
    });
  }

  function elegir(indice) {
    if (!resolverOpciones) return false;
    if (indice < 0 || indice >= el.dlgOpciones.children.length) return false;
    const r = resolverOpciones;
    resolverOpciones = null;
    el.dlgOpciones.innerHTML = "";
    el.dlgOpciones.classList.add("oculto");
    el.dlgContinuar.textContent = "Continue ▸";
    r(indice);
    return true;
  }

  function avanzar() {
    if (resolverLinea) {
      resolverLinea();
      return true;
    }
    // With a choice on screen, continuing with the action key chooses
    // the first option: otherwise the dialogue seems frozen.
    if (resolverOpciones) return elegir(0);
    return false;
  }

  el.dialogo.addEventListener("click", () => avanzar());

  function ocultarDialogo() {
    detenerEscritura();
    resolverLinea = null;
    resolverOpciones = null;
    el.dialogo.classList.add("oculto");
  }

  async function reproducir(dialogo, { textoDe, alMostrar, alElegir, alTerminar, alLeer }) {
    const lineas = dialogo.lineas.slice();
    for (let i = 0; i < lineas.length; i++) {
      const linea = lineas[i];
      if (linea.eleccion) {
        const indice = await mostrarOpciones(linea.eleccion);
        const op = linea.eleccion[indice];
        if (op.ef && alElegir) await alElegir(op.ef);
        lineas.splice(i, 1, ...(op.sigue || []));
        i -= 1;
        continue;
      }
      if (alMostrar) await alMostrar(linea);
      await mostrarLinea(linea, textoDe(linea));
      // When the line has been read: this is where the crisis happens, with the
      // line already read.
      if (alLeer) await alLeer(linea);
    }
    ocultarDialogo();
    if (alTerminar) await alTerminar();
  }

  // ---------- Layers ----------
  function botonesEn(contenedor, acciones) {
    contenedor.innerHTML = "";
    return new Promise((resolver) => {
      acciones.forEach((a) => {
        const b = document.createElement("button");
        b.textContent = a.texto;
        if (a.principal) b.classList.add("principal");
        if (a.deshabilitado) b.disabled = true;
        b.addEventListener("click", () => {
          contenedor.innerHTML = "";
          resolver(a.id);
        });
        contenedor.appendChild(b);
      });
    });
  }

  function introCapitulo({ cita, titulo, texto }) {
    $("intro-cita").textContent = cita;
    $("intro-titulo").textContent = titulo;
    $("intro-texto").textContent = texto;
    el.intro.classList.remove("oculto");
    return new Promise((resolver) => {
      const boton = $("intro-boton");
      boton.onclick = () => {
        el.intro.classList.add("oculto");
        resolver();
      };
    });
  }

  function titulo(acciones) {
    el.titulo.classList.remove("oculto");
    return botonesEn($("titulo-acciones"), acciones).then((id) => {
      el.titulo.classList.add("oculto");
      return id;
    });
  }

  function menu(acciones, titulo = "Menu") {
    el.menu.querySelector("h3").textContent = titulo;
    el.menu.classList.remove("oculto");
    return botonesEn($("menu-acciones"), acciones).then((id) => {
      el.menu.classList.add("oculto");
      return id;
    });
  }

  function diario({ entradas, inventario, stats, versiculos = [], ecos = [], objetos = [], falta = null }) {
    const caja = $("diario-contenido");
    caja.innerHTML = "";
    const bloque = (titulo, nodos) => {
      const div = document.createElement("div");
      div.className = "diario-bloque";
      const h = document.createElement("h4");
      h.textContent = titulo;
      div.appendChild(h);
      if (!nodos.length) {
        const vacio = document.createElement("div");
        vacio.className = "diario-vacio";
        vacio.textContent = "Nothing yet.";
        div.appendChild(vacio);
      }
      nodos.forEach((n) => div.appendChild(n));
      caja.appendChild(div);
    };
    const items = entradas.map((e) => {
      const d = document.createElement("div");
      d.className = "diario-item";
      const r = document.createElement("span");
      r.className = "ref";
      r.textContent = e.ref;
      const t = document.createElement("span");
      t.className = "txt";
      t.textContent = e.texto;
      d.append(r, t);
      return d;
    });
    bloque("What you have lived", items);
    // The hidden objects you have already found: the collection of the journey.
    const objetosNodos = objetos.map((o) => {
      const d = document.createElement("div");
      d.className = "diario-item";
      const t = document.createElement("span");
      t.className = "txt";
      t.textContent = o.nombre + (o.uso ? " — " + o.uso : "");
      d.appendChild(t);
      return d;
    });
    bloque("What you have found", objetosNodos);
    // And what you are still missing, with the family's hint.
    if (falta) {
      const d = document.createElement("div");
      d.className = "diario-item";
      const r = document.createElement("span");
      r.className = "ref";
      r.textContent = "You are missing: " + falta.nombre;
      const t = document.createElement("span");
      t.className = "txt";
      t.textContent = falta.pista;
      d.append(r, t);
      bloque("What you are missing", [d]);
    }
    // The verses you have read: they are the ammunition for the crises.
    const vers = versiculos.map((v) => {
      const d = document.createElement("div");
      d.className = "diario-item";
      const r = document.createElement("span");
      r.className = "ref";
      r.textContent = v.referencia || v.ref;
      const t = document.createElement("span");
      t.className = "txt";
      t.textContent = v.texto || "";
      d.append(r, t);
      return d;
    });
    bloque("The verses you carry", vers);
    // The phrases the game leaves you when you win a crisis.
    const ecosNodos = ecos.map((eco) => {
      const d = document.createElement("div");
      d.className = "diario-item";
      const t = document.createElement("span");
      t.className = "txt";
      t.textContent = eco;
      d.appendChild(t);
      return d;
    });
    bloque("What the game repeats to you", ecosNodos);
    const inv = inventario.map((id) => {
      const d = document.createElement("div");
      d.className = "diario-item";
      const t = document.createElement("span");
      t.className = "txt";
      t.textContent = OBJETOS[id] || id;
      d.appendChild(t);
      return d;
    });
    bloque("What you carry with you", inv);
    const st = document.createElement("div");
    st.className = "diario-item";
    const stTxt = document.createElement("span");
    stTxt.className = "txt";
    stTxt.textContent = `Faith: ${stats.fe} · Obedience: ${stats.obediencia} · Love: ${stats.amor}`;
    st.appendChild(stTxt);
    bloque("How you are doing", [st]);
    el.diario.classList.remove("oculto");
    return new Promise((resolver) => {
      $("diario-cerrar").onclick = () => {
        el.diario.classList.add("oculto");
        resolver();
      };
    });
  }

  // ---------- Crisis ----------
  // Choose a verse from those already read. Returns { tipo: "versiculo", ref }
  // or { tipo: "diario" } or { tipo: "rendirse" }.
  function crisis({ encabezado, texto, opciones, eco, pista = false, puedeConsultar = true, puedeRendirse = true }) {
    $("crisis-titulo").textContent = encabezado || "";
    $("crisis-texto").textContent = texto || "";
    const caja = $("crisis-versiculos");
    caja.innerHTML = "";
    const ecoNodo = $("crisis-eco");
    ecoNodo.textContent = eco || "";
    ecoNodo.classList.toggle("oculto", !eco);
    $("crisis-resultado").classList.add("oculto");
    $("crisis-continuar").classList.add("oculto");
    $("crisis-acciones").classList.remove("oculto");
    $("crisis-diario").classList.toggle("oculto", !puedeConsultar);
    $("crisis-rendirse").classList.toggle("oculto", !puedeRendirse);
    el.crisis.classList.remove("oculto");
    return new Promise((resolver) => {
      const terminar = (resultado) => {
        el.crisis.classList.add("oculto");
        resolver(resultado);
      };
      (opciones || []).forEach((op) => {
        const b = document.createElement("button");
        const ref = document.createElement("span");
        ref.className = "ref";
        ref.textContent = (op.referencia || op.ref) + (pista && op.correcta ? " ✦" : "");
        const txt = document.createElement("span");
        txt.className = "txt";
        txt.textContent = op.texto || "";
        b.append(ref, txt);
        if (pista && op.correcta) b.classList.add("pista");
        b.addEventListener("click", () => terminar({ tipo: "versiculo", ref: op.ref }));
        caja.appendChild(b);
      });
      $("crisis-diario").onclick = () => terminar({ tipo: "diario" });
      $("crisis-rendirse").onclick = () => terminar({ tipo: "rendirse" });
    });
  }

  // The result of the crisis: what happened with the verse you chose.
  function crisisResultado({ texto, eco, elegido }) {
    const resultado = $("crisis-resultado");
    resultado.textContent = texto || "";
    resultado.classList.remove("oculto");
    // The verse you chose stays marked: you can see which one it was.
    const botones = $("crisis-versiculos").querySelectorAll("button");
    for (const b of botones) {
      b.disabled = true;
      const ref = b.querySelector(".ref");
      if (elegido && ref && ref.textContent === elegido) b.classList.add("elegido");
    }
    const ecoNodo = $("crisis-eco");
    ecoNodo.textContent = eco || "";
    ecoNodo.classList.toggle("oculto", !eco);
    $("crisis-acciones").classList.add("oculto");
    const boton = $("crisis-continuar");
    boton.classList.remove("oculto");
    el.crisis.classList.remove("oculto");
    return new Promise((resolver) => {
      boton.onclick = () => {
        boton.classList.add("oculto");
        el.crisis.classList.add("oculto");
        resolver();
      };
    });
  }

  function final({ parrafos, stats, acciones }) {
    const caja = $("final-texto");
    caja.innerHTML = "";
    parrafos.forEach((p) => {
      const n = document.createElement("p");
      n.textContent = p;
      caja.appendChild(n);
    });
    const st = $("final-stats");
    st.innerHTML = "";
    for (const [nombre, valor] of [["Fe", stats.fe], ["Obediencia", stats.obediencia], ["Amor", stats.amor]]) {
      const d = document.createElement("div");
      const b = document.createElement("b");
      b.textContent = String(valor);
      const s = document.createElement("span");
      s.textContent = nombre;
      d.append(b, s);
      st.appendChild(d);
    }
    el.final.classList.remove("oculto");
    return botonesEn($("final-acciones"), acciones).then((id) => {
      el.final.classList.add("oculto");
      return id;
    });
  }

  // ---------- Account ----------
  // Panel to create the account, sign in or see how synchronization is going.
  // Returns the action the player chose.
  function cuenta({ modo = "acceso", nombre = "", estado = "", problema = "" } = {}) {
    const caja = $("cuenta");
    const info = $("cuenta-info");
    const cajaError = $("cuenta-error");
    const botones = $("cuenta-acciones");
    const etiquetaUsuario = $("cuenta-etq-usuario");
    const entradaUsuario = $("cuenta-usuario");
    const etiquetaClave = $("cuenta-etq-clave");
    const entradaClave = $("cuenta-clave");
    const conSesion = modo === "sesion";

    caja.classList.remove("oculto");
    info.textContent = estado || "";
    cajaError.textContent = problema || "";
    cajaError.classList.toggle("oculto", !problema);
    etiquetaUsuario.classList.toggle("oculto", conSesion);
    etiquetaClave.classList.toggle("oculto", conSesion);
    entradaUsuario.classList.toggle("oculto", conSesion);
    entradaClave.classList.toggle("oculto", conSesion);
    if (conSesion) entradaUsuario.value = nombre;

    return new Promise((resolver) => {
      const cerrar = (resultado) => {
        caja.classList.add("oculto");
        botones.innerHTML = "";
        entradaClave.removeEventListener("keydown", alPulsar);
        entradaUsuario.removeEventListener("keydown", alPulsar);
        resolver(resultado);
      };
      const alPulsar = (e) => {
        if (e.key !== "Enter") return;
        e.preventDefault();
        cerrar({ accion: "entrar", usuario: entradaUsuario.value.trim(), clave: entradaClave.value });
      };
      const acciones = conSesion
        ? [
            { id: "subir", texto: "Save to the cloud" },
            { id: "bajar", texto: "Load from the cloud" },
            { id: "salir", texto: "Sign out of the account" },
            { id: "volver", texto: "Back" }
          ]
        : [
            { id: "entrar", texto: "Sign in" },
            { id: "crear", texto: "Create account" },
            { id: "volver", texto: "Back" }
          ];
      for (const a of acciones) {
        const b = document.createElement("button");
        b.textContent = a.texto;
        b.addEventListener("click", () => {
          if (a.id === "entrar" || a.id === "crear") {
            cerrar({ accion: a.id, usuario: entradaUsuario.value.trim(), clave: entradaClave.value });
            return;
          }
          cerrar({ accion: a.id });
        });
        botones.appendChild(b);
      }
      entradaClave.addEventListener("keydown", alPulsar);
      entradaUsuario.addEventListener("keydown", alPulsar);
      if (!conSesion) {
        entradaUsuario.focus();
        entradaClave.value = "";
      }
    });
  }

  // ---------- Statistics ----------
  // calarcon's panel: the summary, the registered users, the IPs from
  // which the game is played and the recent sessions. It is called once to show
  // "Loading…" and again with the data; it returns "actualizar" or nothing.

  function crear(etiqueta, clase, texto) {
    const nodo = document.createElement(etiqueta);
    if (clase) nodo.className = clase;
    if (texto !== undefined) nodo.textContent = texto;
    return nodo;
  }

  function bloqueEstadisticas(titulo, contenido) {
    const bloque = crear("div", "est-bloque");
    bloque.appendChild(crear("h4", "", titulo));
    bloque.appendChild(contenido);
    return bloque;
  }

  function tablaEstadisticas(columnas, filas, vacio) {
    const caja = crear("div", "est-tabla");
    if (!filas.length) {
      caja.appendChild(crear("p", "est-vacio", vacio));
      return caja;
    }
    const tabla = crear("table");
    const cabecera = crear("tr");
    for (const c of columnas) cabecera.appendChild(crear("th", c.num ? "num" : "", c.titulo));
    tabla.appendChild(crear("thead")).appendChild(cabecera);
    const cuerpo = crear("tbody");
    for (const fila of filas) {
      const tr = crear("tr");
      columnas.forEach((c, i) => tr.appendChild(crear("td", (c.num ? "num " : "") + (c.clase || ""), fila[i])));
      cuerpo.appendChild(tr);
    }
    tabla.appendChild(cuerpo);
    caja.appendChild(tabla);
    return caja;
  }

  function pintarEstadisticas(contenido, datos) {
    const r = datos.resumen || {};
    const tarjetas = crear("div", "est-tarjetas");
    for (const [etiqueta, valor] of [
      ["Visits", String(r.visitas ?? 0)],
      ["Visitors", String(r.visitantes ?? 0)],
      ["Registered users", String(r.usuarios ?? 0)],
      ["Time connected", duracion(r.tiempo)],
      ["Average duration", duracion(r.media)]
    ]) {
      const tarjeta = crear("div", "est-tarjeta");
      tarjeta.appendChild(crear("b", "", valor));
      tarjeta.appendChild(crear("span", "", etiqueta));
      tarjetas.appendChild(tarjeta);
    }
    contenido.appendChild(tarjetas);

    contenido.appendChild(bloqueEstadisticas("Registered users", tablaEstadisticas(
      [
        { titulo: "User", clase: "est-usuario" },
        { titulo: "Created" },
        { titulo: "Visits", num: true },
        { titulo: "Time", num: true },
        { titulo: "Last seen" },
        { titulo: "IPs" }
      ],
      (datos.usuarios || []).map((u) => [
        u.nombre,
        fecha(u.creado),
        String(u.visitas),
        duracion(u.tiempo),
        fecha(u.ultimo),
        (u.ips || []).join(", ") || "—"
      ]),
      "No registered accounts yet."
    )));

    contenido.appendChild(bloqueEstadisticas("Where they connect from", tablaEstadisticas(
      [
        { titulo: "IP", clase: "est-ip" },
        { titulo: "Country" },
        { titulo: "Browser" },
        { titulo: "Visits", num: true },
        { titulo: "Time", num: true },
        { titulo: "Last seen" },
        { titulo: "Users" }
      ],
      (datos.ips || []).map((v) => [
        v.ip,
        paisNombre(v.pais),
        navegador(v.agente),
        String(v.visitas),
        duracion(v.tiempo),
        fecha(v.ultimo),
        (v.usuarios || []).join(", ") || "guest"
      ]),
      "No visits recorded yet."
    )));

    contenido.appendChild(bloqueEstadisticas("Recent sessions", tablaEstadisticas(
      [
        { titulo: "Start" },
        { titulo: "Duration", num: true },
        { titulo: "Chapter", num: true },
        { titulo: "User" },
        { titulo: "IP", clase: "est-ip" },
        { titulo: "Browser" }
      ],
      (datos.sesiones || []).map((s) => [
        fecha(s.inicio),
        duracion(s.tiempo),
        s.capitulo ? String(s.capitulo) : "—",
        s.usuario || "guest",
        s.ip || "—",
        navegador(s.agente)
      ]),
      "No visits recorded yet."
    )));

    contenido.appendChild(crear("p", "est-nota",
      "Time is only counted while the tab is visible. Visits are kept for 30 days." +
      (datos.truncado ? " There are more visits than are shown: only the first 2000 are listed." : "") +
      " IP addresses are personal data: only calarcon can see them."));
  }

  // If the player closes the panel while the data is loading, the second
  // call no longer opens it.
  let estadisticasAbierta = false;

  function estadisticas({ cargando = false, datos = null, problema = "" } = {}) {
    const caja = $("estadisticas");
    const contenido = $("estadisticas-contenido");
    const yaAbierta = estadisticasAbierta;
    contenido.innerHTML = "";
    if (cargando) {
      contenido.appendChild(crear("p", "est-nota", "Loading statistics…"));
    } else if (problema) {
      contenido.appendChild(crear("p", "est-error", problema));
    } else if (datos) {
      pintarEstadisticas(contenido, datos);
    }
    if (yaAbierta || cargando) {
      caja.classList.remove("oculto");
      estadisticasAbierta = true;
    }
    return new Promise((resolver) => {
      if (!estadisticasAbierta) {
        resolver();
        return;
      }
      $("estadisticas-cerrar").onclick = () => {
        caja.classList.add("oculto");
        estadisticasAbierta = false;
        resolver();
      };
      $("estadisticas-actualizar").onclick = () => resolver("actualizar");
    });
  }

  function error(texto) {
    el.error.textContent = texto;
    el.error.classList.remove("oculto");
  }

  function mostrarBoton(id, visible) {
    $(id).classList.toggle("oculto", !visible);
  }

  return {
    el,
    mostrarHud,
    actualizarHud,
    mostrarPrompt,
    mostrarDia,
    mostrarAyuda,
    aviso,
    fundido,
    reproducir,
    avanzar,
    elegir,
    ocultarDialogo,
    introCapitulo,
    titulo,
    menu,
    diario,
    crisis,
    crisisResultado,
    final,
    cuenta,
    estadisticas,
    error,
    mostrarBoton,
    get dialogoActivo() {
      return !!(resolverLinea || resolverOpciones);
    },
    get opcionesActivas() {
      return !!resolverOpciones;
    }
  };
}
