// Pure challenge logic (no DOM or three.js): can be simulated in tests.
//
// A challenge is a trial the player has to pass to move up a level.
// All of them are played in an Undertale-style battle box, with a heart
// that the player moves:
//
//  - "proteger": someone is in the center and stones are thrown at them from the edges;
//    the heart gets in the way. If they hold out for the set time, the challenge is passed;
//    if the stones hit the character too many times, it is lost.
//  - "esquivar": nothing covers the heart: it has to hold out without being touched.
//    In the "persecucion" variant, stones are aimed at it from behind and from the
//    sides; in the "tempestad" variant, waves with a gap pass by and lightning falls.
//  - "liberarse": the heart is tied with ropes that tighten in turn;
//    you have to pull in the opposite direction at the right moment.
//  - "resistir": the vision weighs down. The pillar of fire is in the center and from
//    the edges come pushes that drive the heart against the walls;
//    you have to hold out and always return to the center until the vision passes.

// Challenges are combat trials; labours are work: in some you have to
// hold out, in others you need steady hands or memory. Both are played in the
// same box and with the same heart.
export const TIPOS_RETO = [
  "proteger",
  "esquivar",
  "liberarse",
  "resistir",
  "talar",
  "minar",
  "coser",
  "no_mirar",
  "cazar",
  "sembrar",
  "remar"
];
export const VARIANTES_ESQUIVAR = ["persecucion", "tempestad"];

export function crearBatalla(datos = {}, azar = Math.random) {
  switch (datos.tipo) {
    case "proteger":
      return crearProteger(datos, azar);
    case "esquivar":
      return crearEsquivar(datos, azar);
    case "liberarse":
      return crearLiberarse(datos, azar);
    case "resistir":
      return crearResistir(datos, azar);
    case "talar":
      return crearTalar(datos, azar);
    case "minar":
      return crearMinar(datos, azar);
    case "coser":
      return crearCoser(datos, azar);
    case "no_mirar":
      return crearNoMirar(datos, azar);
    case "cazar":
      return crearCazar(datos, azar);
    case "sembrar":
      return crearSembrar(datos, azar);
    case "remar":
      return crearRemar(datos, azar);
    default:
      throw new Error("Unknown challenge type: " + datos.tipo);
  }
}

// Does hazard p reach a circle at (x, y) of radius r within dt seconds?
// With dt = 0 it answers whether it touches it right now.
export function tocaPeligro(p, x, y, r, dt = 0) {
  if (p.tipo === "piedra") {
    return Math.hypot(p.x + p.vx * dt - x, p.y + p.vy * dt - y) < p.r + r;
  }
  if (p.tipo === "ola") {
    if (Math.abs(p.x + p.vx * dt - x) >= p.ancho / 2 + r) return false;
    const margen = r * 0.5;
    return y < p.hueco - p.huecoAlto / 2 + margen || y > p.hueco + p.huecoAlto / 2 - margen;
  }
  // lightning: only deals damage while falling, and only once
  const t = p.t + dt;
  if (p.golpeado || t < p.aviso || t > p.aviso + p.caida) return false;
  return Math.abs(p.x - x) < p.ancho / 2 + r * 0.3;
}

function crearProteger(d, azar) {
  const ancho = d.ancho || 400;
  const alto = d.alto || 260;
  const duracion = d.duracion || 24;
  const vida = d.vida || 6;
  const ritmo = d.ritmo || 1.2;
  const ritmoMin = d.ritmoMin || 0.7;
  const velocidad = d.velocidad || 62;
  const velocidadMax = d.velocidadMax || 92;
  const velocidadJugador = d.velocidadJugador || 185;

  const objetivo = { x: ancho / 2, y: alto / 2, r: 16, vida, vidaMax: vida };
  const jugador = { x: ancho / 2 - 90, y: alto / 2, r: 9 };
  const piedras = [];
  let tiempo = 0;
  let siguiente = 0.8;
  let bloqueadas = 0;
  let estado = "jugando";
  let golpe = 0;

  const avance = () => Math.min(1, tiempo / duracion);

  function lanzar() {
    const lado = Math.floor(azar() * 4) % 4;
    const t = azar();
    let x;
    let y;
    if (lado === 0) { x = t * ancho; y = 0; }
    else if (lado === 1) { x = ancho; y = t * alto; }
    else if (lado === 2) { x = t * ancho; y = alto; }
    else { x = 0; y = t * alto; }
    // Aims at Lehi with a small deviation.
    const dx = objetivo.x - x + (azar() - 0.5) * 14;
    const dy = objetivo.y - y + (azar() - 0.5) * 14;
    const largo = Math.hypot(dx, dy) || 1;
    const v = (velocidad + (velocidadMax - velocidad) * avance()) * (0.85 + azar() * 0.3);
    piedras.push({ tipo: "piedra", x, y, vx: (dx / largo) * v, vy: (dy / largo) * v, r: 6 });
  }

  function moverJugador(dt, mx, my) {
    const largo = Math.hypot(mx, my);
    const k = largo > 1 ? 1 / largo : 1;
    jugador.x += mx * k * velocidadJugador * dt;
    jugador.y += my * k * velocidadJugador * dt;
    jugador.x = Math.min(ancho - jugador.r, Math.max(jugador.r, jugador.x));
    jugador.y = Math.min(alto - jugador.r, Math.max(jugador.r, jugador.y));
    // The heart cannot cover Lehi by getting on top of him: you have to go around him.
    const ox = jugador.x - objetivo.x;
    const oy = jugador.y - objetivo.y;
    const distancia = Math.hypot(ox, oy);
    const minimo = objetivo.r + jugador.r + 4;
    if (distancia < minimo) {
      if (distancia < 1e-6) {
        jugador.x = objetivo.x - minimo;
        jugador.y = objetivo.y;
      } else {
        jugador.x = objetivo.x + (ox / distancia) * minimo;
        jugador.y = objetivo.y + (oy / distancia) * minimo;
      }
    }
  }

  function actualizar(dt, moverX = 0, moverY = 0) {
    if (estado !== "jugando") return estado;
    tiempo += dt;
    if (golpe > 0) golpe = Math.max(0, golpe - dt);
    moverJugador(dt, moverX, moverY);
    if (tiempo >= siguiente) {
      lanzar();
      siguiente = tiempo + (ritmo + (ritmoMin - ritmo) * avance()) * (0.85 + azar() * 0.3);
    }
    for (let i = piedras.length - 1; i >= 0; i--) {
      const p = piedras[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (Math.hypot(p.x - jugador.x, p.y - jugador.y) < p.r + jugador.r) {
        piedras.splice(i, 1);
        bloqueadas++;
      } else if (Math.hypot(p.x - objetivo.x, p.y - objetivo.y) < p.r + objetivo.r) {
        piedras.splice(i, 1);
        objetivo.vida--;
        golpe = 0.35;
      } else if (p.x < -20 || p.x > ancho + 20 || p.y < -20 || p.y > alto + 20) {
        piedras.splice(i, 1);
      }
    }
    if (objetivo.vida <= 0) estado = "perdido";
    else if (tiempo >= duracion) estado = "ganado";
    return estado;
  }

  return {
    tipo: "proteger",
    ancho,
    alto,
    duracion,
    objetivo,
    jugador,
    piedras,
    actualizar,
    get tiempo() { return tiempo; },
    get bloqueadas() { return bloqueadas; },
    get estado() { return estado; },
    get golpe() { return golpe; },
    get vida() { return objetivo.vida; },
    get vidaMax() { return objetivo.vidaMax; }
  };
}

function crearEsquivar(d, azar) {
  const ancho = d.ancho || 400;
  const alto = d.alto || 260;
  const duracion = d.duracion || 20;
  const vida = d.vida || 3;
  const ritmo = d.ritmo || 0.9;
  const ritmoMin = d.ritmoMin || 0.5;
  const ritmoRayos = d.ritmoRayos || 2.6;
  const ritmoRayosMin = d.ritmoRayosMin || 1.6;
  const velocidad = d.velocidad || 85;
  const velocidadMax = d.velocidadMax || 125;
  const velocidadJugador = d.velocidadJugador || 185;
  const variante = d.variante === "tempestad" ? "tempestad" : "persecucion";
  // After a hit there is a breather, so the same wave does not count twice.
  const respiro = 0.6;
  // Stones are born at least this distance from the heart.
  const distanciaMin = 120;
  const huecoAlto = d.hueco || 74;

  const jugador = { x: ancho / 2, y: alto / 2, r: 9, vx: 0, vy: 0, vida, vidaMax: vida };
  const peligros = [];
  let tiempo = 0;
  let siguiente = 0.8;
  let siguienteOla = 1;
  let siguienteRayo = 2.2;
  let esquivados = 0;
  let rayos = 0;
  let estado = "jugando";
  let golpe = 0;
  let invulnerable = 0;

  const avance = () => Math.min(1, tiempo / duracion);
  const velocidadActual = () => velocidad + (velocidadMax - velocidad) * avance();
  const intervalo = (de, a) => (de + (a - de) * avance()) * (0.85 + azar() * 0.3);

  function lanzarPiedra() {
    // They come from behind and from the sides: the path ahead is clear.
    // They never appear on top of the heart: there is always time to react.
    let x = 0;
    let y = 0;
    let lejos = -1;
    for (let i = 0; i < 8; i++) {
      const lado = azar();
      let px;
      let py;
      if (lado < 0.6) { px = 0; py = azar() * alto; }
      else if (lado < 0.8) { px = azar() * ancho; py = 0; }
      else { px = azar() * ancho; py = alto; }
      const d = Math.hypot(jugador.x - px, jugador.y - py);
      if (d > lejos) { lejos = d; x = px; y = py; }
      if (d >= distanciaMin) break;
    }
    // Aims at the heart, anticipating its movement.
    const v = velocidadActual() * (0.85 + azar() * 0.3);
    const t = (Math.hypot(jugador.x - x, jugador.y - y) / v) * azar() * 0.8;
    const dx = jugador.x + jugador.vx * t + (azar() - 0.5) * 16 - x;
    const dy = jugador.y + jugador.vy * t + (azar() - 0.5) * 16 - y;
    const largo = Math.hypot(dx, dy) || 1;
    peligros.push({ tipo: "piedra", x, y, vx: (dx / largo) * v, vy: (dy / largo) * v, r: 6, t0: tiempo });
  }

  function lanzarOla() {
    const direccion = azar() < 0.5 ? 1 : -1;
    const margen = huecoAlto / 2 + 6;
    peligros.push({
      tipo: "ola",
      x: direccion > 0 ? -10 : ancho + 10,
      vx: direccion * velocidadActual() * (0.9 + azar() * 0.2),
      vy: 0,
      ancho: 12,
      hueco: margen + azar() * (alto - margen * 2),
      huecoAlto,
      t0: tiempo
    });
  }

  function lanzarRayo() {
    const x = Math.min(ancho - 30, Math.max(30, jugador.x + (azar() - 0.5) * 120));
    peligros.push({ tipo: "rayo", x, y: 0, vx: 0, vy: 0, ancho: 44, t: 0, t0: tiempo, aviso: 1, caida: 0.3, golpeado: false, cayo: false });
  }

  function herir() {
    if (invulnerable > 0) return;
    jugador.vida--;
    golpe = 0.35;
    invulnerable = respiro;
  }

  function fuera(p) {
    if (p.tipo === "piedra") return p.x < -20 || p.x > ancho + 20 || p.y < -20 || p.y > alto + 20;
    if (p.tipo === "ola") return p.x < -30 || p.x > ancho + 30;
    return p.t >= p.aviso + p.caida;
  }

  function actualizar(dt, moverX = 0, moverY = 0) {
    if (estado !== "jugando") return estado;
    tiempo += dt;
    if (golpe > 0) golpe = Math.max(0, golpe - dt);
    if (invulnerable > 0) invulnerable = Math.max(0, invulnerable - dt);

    const largo = Math.hypot(moverX, moverY);
    const k = largo > 1 ? 1 / largo : 1;
    jugador.vx = moverX * k * velocidadJugador;
    jugador.vy = moverY * k * velocidadJugador;
    jugador.x = Math.min(ancho - jugador.r, Math.max(jugador.r, jugador.x + jugador.vx * dt));
    jugador.y = Math.min(alto - jugador.r, Math.max(jugador.r, jugador.y + jugador.vy * dt));

    if (variante === "tempestad") {
      if (tiempo >= siguienteOla) {
        lanzarOla();
        siguienteOla = tiempo + intervalo(ritmo, ritmoMin);
      }
      if (tiempo >= siguienteRayo) {
        lanzarRayo();
        siguienteRayo = tiempo + intervalo(ritmoRayos, ritmoRayosMin);
      }
    } else if (tiempo >= siguiente) {
      lanzarPiedra();
      siguiente = tiempo + intervalo(ritmo, ritmoMin);
    }

    for (let i = peligros.length - 1; i >= 0; i--) {
      const p = peligros[i];
      if (p.tipo === "piedra") { p.x += p.vx * dt; p.y += p.vy * dt; }
      else if (p.tipo === "ola") p.x += p.vx * dt;
      else {
        p.t += dt;
        if (!p.cayo && p.t >= p.aviso) { p.cayo = true; rayos++; }
      }
      if (tocaPeligro(p, jugador.x, jugador.y, jugador.r)) {
        if (p.tipo === "rayo") p.golpeado = true;
        else peligros.splice(i, 1);
        herir();
        continue;
      }
      if (fuera(p)) {
        peligros.splice(i, 1);
        esquivados++;
      }
    }

    if (jugador.vida <= 0) estado = "perdido";
    else if (tiempo >= duracion) estado = "ganado";
    return estado;
  }

  return {
    tipo: "esquivar",
    variante,
    ancho,
    alto,
    duracion,
    jugador,
    peligros,
    actualizar,
    get tiempo() { return tiempo; },
    get esquivados() { return esquivados; },
    get rayos() { return rayos; },
    get estado() { return estado; },
    get golpe() { return golpe; },
    get vida() { return jugador.vida; },
    get vidaMax() { return jugador.vidaMax; }
  };
}

function crearLiberarse(d, azar) {
  const ancho = d.ancho || 400;
  const alto = d.alto || 260;
  const vida = d.vida || 3;
  const tirones = d.tirones || 2;
  const esperaMin = d.esperaMin || 0.7;
  const esperaMax = d.esperaMax || 1.5;
  const ventana = d.ventana || 0.9;
  const ventanaMin = d.ventanaMin || 0.55;
  const centro = { x: ancho / 2, y: alto / 2 };

  const jugador = { x: centro.x, y: centro.y, r: 9, vida, vidaMax: vida };
  // One rope per side of the box: right, bottom, left and top.
  const cuerdas = [0, Math.PI / 2, Math.PI, -Math.PI / 2].map((ang) => ({
    ang,
    dx: Math.cos(ang),
    dy: Math.sin(ang),
    estado: "floja",
    t: 0,
    espera: 0,
    ventana: 0,
    tirones: 0
  }));
  const necesarias = cuerdas.length * tirones;
  // The ropes tighten in random order.
  const cola = cuerdas.slice();
  for (let i = cola.length - 1; i > 0; i--) {
    const j = Math.floor(azar() * (i + 1)) % (i + 1);
    const c = cola[i];
    cola[i] = cola[j];
    cola[j] = c;
  }
  let activa = null;
  let logrados = 0;
  let tiempo = 0;
  let estado = "jugando";
  let golpe = 0;
  let acierto = 0;
  let ultimoTiron = { dx: 0, dy: 0 };
  let direccionPrevia = null;

  function siguiente() {
    if (activa) return;
    const c = cola.shift();
    if (!c) return;
    activa = c;
    c.estado = "tensando";
    c.t = 0;
    c.espera = esperaMin + azar() * (esperaMax - esperaMin);
    c.ventana = ventana + (ventanaMin - ventana) * (logrados / necesarias);
  }

  function fallar() {
    jugador.vida--;
    golpe = 0.35;
    if (activa) {
      activa.estado = "floja";
      activa.t = 0;
      cola.push(activa);
      activa = null;
    }
  }

  function tirar(dirX, dirY) {
    const c = activa;
    // Too early does nothing: you have to wait until the rope turns red.
    if (!c || c.estado !== "tirando") return;
    if (dirX * -c.dx + dirY * -c.dy >= 0.7) {
      c.tirones++;
      logrados++;
      acierto = 0.25;
      ultimoTiron = { dx: -c.dx, dy: -c.dy };
      c.estado = c.tirones >= tirones ? "rota" : "floja";
      c.t = 0;
      activa = null;
      if (c.estado === "floja") cola.push(c);
    } else {
      fallar();
    }
  }

  function actualizar(dt, moverX = 0, moverY = 0) {
    if (estado !== "jugando") return estado;
    tiempo += dt;
    if (golpe > 0) golpe = Math.max(0, golpe - dt);
    if (acierto > 0) acierto = Math.max(0, acierto - dt);

    // A pull is a new gesture: going from still to a direction, or changing it.
    const largo = Math.hypot(moverX, moverY);
    if (largo >= 0.5) {
      const dirX = moverX / largo;
      const dirY = moverY / largo;
      const nuevo = !direccionPrevia || direccionPrevia.x * dirX + direccionPrevia.y * dirY < 0.5;
      direccionPrevia = { x: dirX, y: dirY };
      if (nuevo) tirar(dirX, dirY);
    } else if (largo < 0.3) {
      direccionPrevia = null;
    }

    if (!activa) siguiente();
    if (activa) {
      const c = activa;
      c.t += dt;
      if (c.estado === "tensando" && c.t >= c.espera) {
        c.estado = "tirando";
        c.t = 0;
      } else if (c.estado === "tirando" && c.t >= c.ventana) {
        fallar();
      }
    }

    // The heart cannot move: it only gives toward the rope pulling at it.
    const tiron = activa && activa.estado === "tirando" ? Math.min(1, activa.t / activa.ventana) : 0;
    const dx = activa ? activa.dx * 7 * tiron : 0;
    const dy = activa ? activa.dy * 7 * tiron : 0;
    const k = acierto > 0 ? acierto / 0.25 : 0;
    jugador.x = centro.x + dx + ultimoTiron.dx * 8 * k;
    jugador.y = centro.y + dy + ultimoTiron.dy * 8 * k;

    if (jugador.vida <= 0) estado = "perdido";
    else if (logrados >= necesarias) estado = "ganado";
    return estado;
  }

  return {
    tipo: "liberarse",
    ancho,
    alto,
    jugador,
    cuerdas,
    actualizar,
    get activa() { return activa; },
    get tiempo() { return tiempo; },
    get logrados() { return logrados; },
    get necesarias() { return necesarias; },
    get estado() { return estado; },
    get golpe() { return golpe; },
    get acierto() { return acierto; },
    get vida() { return jugador.vida; },
    get vidaMax() { return jugador.vidaMax; }
  };
}

// The great vision: the pillar of fire is in the center and from the edges
// come pushes that drive the heart against the walls. Each push is
// announced beforehand with a glow at the edge, so the blow can be let
// pass. Outside the pool of light the vision presses in: if the heart stays
// out too long, it strikes and sends it back to the pillar. Holding out to the
// end is victory.
function crearResistir(d, azar) {
  const ancho = d.ancho || 400;
  const alto = d.alto || 260;
  const duracion = d.duracion || 20;
  const vida = d.vida || 3;
  const ritmo = d.ritmo || 2.4;
  const ritmoMin = d.ritmoMin || 1.2;
  const empuje = d.empuje || 290;
  const empujeMax = d.empujeMax || 500;
  const velocidadJugador = d.velocidadJugador || 190;
  const aviso = d.aviso || 0.55;
  // The pool of light around the pillar: it closes in while the vision lasts.
  const foco = d.foco || 104;
  const focoMin = d.focoMin || 26;
  // How long one can stay outside the light before the vision strikes.
  const margen = d.margen || 1.2;
  const margenMin = d.margenMin || 0.35;
  const centro = { x: ancho / 2, y: alto / 2 };

  const jugador = { x: centro.x, y: centro.y, r: 9, vida, vidaMax: vida, vx: 0, vy: 0 };
  const ondas = [];
  let tiempo = 0;
  let siguiente = 1.3;
  let fuerzaX = 0;
  let fuerzaY = 0;
  let aguantadas = 0;
  let estado = "jugando";
  let golpe = 0;
  let invulnerable = 0;
  let fuera = 0;

  const avance = () => Math.min(1, tiempo / duracion);
  const radio = () => foco + (focoMin - foco) * avance();
  // The vision presses in more and more: the margin to stay outside gets shorter.
  const margenActual = () => margen + (margenMin - margen) * avance();

  // The warning: a glow at the edge where the push is going to come from.
  function anunciar() {
    ondas.push({ ang: azar() * Math.PI * 2, t: 0, dur: 1.5, aviso, empujada: false });
    siguiente = tiempo + (ritmo + (ritmoMin - ritmo) * avance()) * (0.85 + azar() * 0.3);
  }

  function aplicar(ang) {
    const fuerza = empuje + (empujeMax - empuje) * avance();
    fuerzaX += Math.cos(ang) * fuerza;
    fuerzaY += Math.sin(ang) * fuerza;
    aguantadas++;
  }

  function chocar() {
    jugador.vida--;
    golpe = 0.35;
    invulnerable = 1.2;
    jugador.x = centro.x;
    jugador.y = centro.y;
    jugador.vx = 0;
    jugador.vy = 0;
    fuerzaX = 0;
    fuerzaY = 0;
    fuera = 0;
  }

  function actualizar(dt, moverX = 0, moverY = 0) {
    if (estado !== "jugando") return estado;
    tiempo += dt;
    if (golpe > 0) golpe = Math.max(0, golpe - dt);
    if (invulnerable > 0) invulnerable = Math.max(0, invulnerable - dt);

    // The weight of the vision pushes, but it fades: there is time to return.
    const apagado = Math.exp(-2.2 * dt);
    fuerzaX *= apagado;
    fuerzaY *= apagado;

    const largo = Math.hypot(moverX, moverY);
    const k = largo > 1 ? 1 / largo : 1;
    jugador.vx = moverX * k * velocidadJugador + fuerzaX;
    jugador.vy = moverY * k * velocidadJugador + fuerzaY;
    jugador.x += jugador.vx * dt;
    jugador.y += jugador.vy * dt;

    if (tiempo >= siguiente) anunciar();
    for (let i = ondas.length - 1; i >= 0; i--) {
      const o = ondas[i];
      o.t += dt;
      if (!o.empujada && o.t >= o.aviso) {
        o.empujada = true;
        aplicar(o.ang);
      }
      if (o.t >= o.dur) ondas.splice(i, 1);
    }

    // Outside the light the vision presses in: if you do not return to the pillar, it strikes.
    const distancia = Math.hypot(jugador.x - centro.x, jugador.y - centro.y);
    if (invulnerable > 0) {
      fuera = 0;
    } else if (distancia > radio()) {
      fuera += dt;
      if (fuera >= margenActual()) chocar();
    } else {
      fuera = Math.max(0, fuera - dt * 0.6);
    }

    // The heart against the wall: it strikes and returns to the pillar.
    const borde = jugador.r;
    if (
      invulnerable <= 0 &&
      (jugador.x <= borde || jugador.x >= ancho - borde || jugador.y <= borde || jugador.y >= alto - borde)
    ) {
      chocar();
    }
    if (jugador.vida <= 0) estado = "perdido";
    else if (tiempo >= duracion) estado = "ganado";
    return estado;
  }

  return {
    tipo: "resistir",
    ancho,
    alto,
    duracion,
    jugador,
    ondas,
    centro,
    actualizar,
    get tiempo() { return tiempo; },
    get aguantadas() { return aguantadas; },
    get radio() { return radio(); },
    get estado() { return estado; },
    get golpe() { return golpe; },
    get vida() { return jugador.vida; },
    get vidaMax() { return jugador.vidaMax; }
  };
}

// ---------- The labours ----------

// Chopping: the trunk has a marked vein that moves up and down. You have to
// strike with the axe when the heart is over the vein: each hit chips
// the wood and the trunk runs out. A false strike and the axe slips.
function crearTalar(d, azar) {
  const ancho = d.ancho || 400;
  const alto = d.alto || 260;
  const golpes = d.golpes || 8;
  const fallosMax = d.fallos || 3;
  const duracion = d.duracion || 45;
  const altoVeta = d.altoVeta || 26;
  const velocidad = d.velocidad || 0.55;
  const velocidadMax = d.velocidadMax || 1.15;
  const margen = d.margen || 0.35;
  const velocidadJugador = d.velocidadJugador || 190;

  const jugador = { x: ancho / 2, y: alto / 2, r: 9, vida: fallosMax, vidaMax: fallosMax, vx: 0, vy: 0 };
  let tiempo = 0;
  let estado = "jugando";
  let golpe = 0;
  let acierto = 0;
  let fallos = 0;
  let astillas = 0;
  let vetaV = velocidad;

  const avance = () => Math.min(1, acierto / golpes);
  const velocidadActual = () => vetaV + (velocidadMax - vetaV) * avance();
  // The vein moves up and down like a trot: top to bottom and bottom to top.
  const vetaY = () => {
    const t = (tiempo * velocidadActual()) % 2;
    const f = t <= 1 ? t : 2 - t;
    return alto * 0.2 + f * (alto * 0.6);
  };

  function golpear() {
    if (estado !== "jugando") return;
    if (Math.abs(jugador.y - vetaY()) <= altoVeta / 2 + margen) {
      acierto++;
      astillas++;
      golpe = 0.2;
      vetaV = velocidad + (velocidadMax - velocidad) * avance();
      if (acierto >= golpes) estado = "ganado";
    } else {
      fallos++;
      golpe = 0.35;
      jugador.vida--;
      if (jugador.vida <= 0) estado = "perdido";
    }
  }

  function actualizar(dt, moverX = 0, moverY = 0, accion = false) {
    if (estado !== "jugando") return estado;
    tiempo += dt;
    if (golpe > 0) golpe = Math.max(0, golpe - dt);
    const largo = Math.hypot(moverX, moverY);
    const k = largo > 1 ? 1 / largo : 1;
    jugador.vx = moverX * k * velocidadJugador;
    jugador.vy = moverY * k * velocidadJugador;
    jugador.x = Math.min(ancho - jugador.r, Math.max(jugador.r, jugador.x + jugador.vx * dt));
    jugador.y = Math.min(alto - jugador.r, Math.max(jugador.r, jugador.y + jugador.vy * dt));
    if (accion) golpear();
    if (estado === "jugando" && tiempo >= duracion) estado = "perdido";
    return estado;
  }

  return {
    tipo: "talar",
    ancho,
    alto,
    duracion,
    jugador,
    actualizar,
    get tiempo() { return tiempo; },
    get vetaY() { return vetaY(); },
    get vetaAlto() { return altoVeta; },
    get acierto() { return acierto; },
    get golpes() { return golpes; },
    get astillas() { return astillas; },
    get fallos() { return fallos; },
    get estado() { return estado; },
    get golpe() { return golpe; },
    get vida() { return jugador.vida; },
    get vidaMax() { return jugador.vidaMax; }
  };
}

// Mining: you have to remember the path of the vein. The game shows it step
// by step and then you have to repeat it moving the pick from cell to cell. If
// you step into a cell that is not part of it, the pick hits the stone.
function crearMinar(d, azar) {
  const ancho = d.ancho || 400;
  const alto = d.alto || 260;
  const columnas = d.columnas || 4;
  const filas = d.filas || 3;
  const rondas = d.rondas || 3;
  const largoInicial = d.largo || 3;
  const muestra = d.muestra || 0.6;
  const pausa = d.pausa || 0.4;
  const vida = d.vida || 3;
  const velocidadJugador = d.velocidadJugador || 190;

  const cw = ancho / columnas;
  const ch = alto / filas;
  const centro = (c, f) => ({ x: cw * (c + 0.5), y: ch * (f + 0.5) });
  const enCasilla = (x, y) => ({
    c: Math.min(columnas - 1, Math.max(0, Math.floor(x / cw))),
    f: Math.min(filas - 1, Math.max(0, Math.floor(y / ch)))
  });
  const dentro = (p, c, f) => {
    const centroCelda = centro(c, f);
    return Math.hypot(p.x - centroCelda.x, p.y - centroCelda.y) < Math.min(cw, ch) * 0.34;
  };

  const jugador = { x: ancho / 2, y: alto / 2, r: 9, vida, vidaMax: vida, vx: 0, vy: 0 };
  const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  let secuencia = [];
  let indice = 0;
  let fase = "mostrando";
  let t = 0;
  let rondasHechas = 0;
  let tiempo = 0;
  let estado = "jugando";
  let golpe = 0;
  let acierto = 0;

  // The path starts in the cell where the pick is and goes from cell to
  // adjacent cell: the vein does not jump.
  function nuevaSecuencia(largo) {
    const actual = enCasilla(jugador.x, jugador.y);
    const seq = [actual];
    while (seq.length < largo) {
      const anterior = seq[seq.length - 1];
      const posibles = dirs.filter(([dx, dy]) => {
        const c = anterior.c + dx;
        const f = anterior.f + dy;
        return c >= 0 && c < columnas && f >= 0 && f < filas;
      });
      const elegida = posibles[Math.floor(azar() * posibles.length) % posibles.length];
      seq.push({ c: anterior.c + elegida[0], f: anterior.f + elegida[1] });
    }
    return seq;
  }

  function empezarRonda() {
    secuencia = nuevaSecuencia(largoInicial + rondasHechas);
    indice = 0;
    fase = "mostrando";
    t = 0;
  }

  function fallar() {
    jugador.vida--;
    golpe = 0.35;
    if (jugador.vida <= 0) {
      estado = "perdido";
      return;
    }
    // The path is shown again.
    fase = "mostrando";
    t = 0;
    indice = 0;
  }

  function actualizar(dt, moverX = 0, moverY = 0, accion = false) {
    if (estado !== "jugando") return estado;
    tiempo += dt;
    if (golpe > 0) golpe = Math.max(0, golpe - dt);
    const largo = Math.hypot(moverX, moverY);
    const k = largo > 1 ? 1 / largo : 1;
    jugador.vx = moverX * k * velocidadJugador;
    jugador.vy = moverY * k * velocidadJugador;
    jugador.x = Math.min(ancho - jugador.r, Math.max(jugador.r, jugador.x + jugador.vx * dt));
    jugador.y = Math.min(alto - jugador.r, Math.max(jugador.r, jugador.y + jugador.vy * dt));

    if (fase === "mostrando") {
      t += dt;
      const total = secuencia.length * muestra + pausa;
      if (t >= total) {
        fase = "repitiendo";
        t = 0;
      }
      return estado;
    }

    if (fase === "repitiendo") {
      const objetivo = secuencia[indice];
      if (objetivo && dentro(jugador, objetivo.c, objetivo.f)) {
        indice++;
        acierto++;
        if (indice >= secuencia.length) {
          rondasHechas++;
          if (rondasHechas >= rondas) {
            estado = "ganado";
          } else {
            empezarRonda();
          }
        }
      }
    }
    return estado;
  }

  empezarRonda();

  return {
    tipo: "minar",
    ancho,
    alto,
    duracion: 0,
    jugador,
    actualizar,
    get secuencia() { return secuencia; },
    get columnas() { return columnas; },
    get filas() { return filas; },
    get tiempo() { return tiempo; },
    get fase() { return fase; },
    get indice() { return indice; },
    get mostrando() { return fase === "mostrando" ? Math.floor(t / muestra) : -1; },
    get mostrados() { return secuencia.length; },
    get rondas() { return rondas; },
    get rondasHechas() { return rondasHechas; },
    get acierto() { return acierto; },
    get estado() { return estado; },
    get golpe() { return golpe; },
    get vida() { return jugador.vida; },
    get vidaMax() { return jugador.vidaMax; }
  };
}

// Sewing: the seam moves up and down, and in it there is a tear (the needle). The
// heart is the needle: it has to be inside the seam and outside the tear.
// Outside the seam the cloth opens; over the needle, the stitch breaks.
function crearCoser(d, azar) {
  const ancho = d.ancho || 400;
  const alto = d.alto || 260;
  const duracion = d.duracion || 22;
  const vida = d.vida || 3;
  const altoBanda = d.altoBanda || 56;
  const amplitud = d.amplitud || 58;
  const velocidad = d.velocidad || 0.5;
  const velocidadRoto = d.velocidadRoto || 0.16;
  const rotoAlto = d.rotoAlto || 22;
  const rotoAncho = d.rotoAncho || 46;
  const margen = d.margen || 0.7;
  const velocidadJugador = d.velocidadJugador || 175;

  const jugador = { x: ancho / 2, y: alto / 2, r: 9, vida, vidaMax: vida, vx: 0, vy: 0 };
  let tiempo = 0;
  let estado = "jugando";
  let golpe = 0;
  let fuera = 0;
  let puntadas = 0;

  const bandaY = () => alto / 2 + Math.sin(tiempo * velocidad * Math.PI * 2) * amplitud;
  // The tear goes from side to side, slowly. It starts at one side: if it started in
  // the center, the needle would fall into the tear at the start.
  const rotoX = () =>
    ancho / 2 + Math.sin(tiempo * velocidadRoto * Math.PI * 2 + 1.25) * (ancho / 2 - rotoAncho);

  const totalPuntadas = d.puntadas || 26;
  function coser() {
    puntadas++;
    golpe = 0.15;
    if (puntadas >= totalPuntadas) estado = "ganado";
  }

  function romper() {
    jugador.vida--;
    golpe = 0.35;
    if (jugador.vida <= 0) {
      estado = "perdido";
      return;
    }
    // The stitch comes undone: the heart returns to the seam, on the
    // opposite side from the tear, so it does not fall in right away.
    jugador.y = bandaY();
    const x1 = ancho * 0.2;
    const x2 = ancho * 0.8;
    jugador.x = Math.abs(rotoX() - x1) > Math.abs(rotoX() - x2) ? x1 : x2;
    fuera = 0;
  }

  function actualizar(dt, moverX = 0, moverY = 0, accion = false) {
    if (estado !== "jugando") return estado;
    tiempo += dt;
    if (golpe > 0) golpe = Math.max(0, golpe - dt);
    const largo = Math.hypot(moverX, moverY);
    const k = largo > 1 ? 1 / largo : 1;
    jugador.vx = moverX * k * velocidadJugador;
    jugador.vy = moverY * k * velocidadJugador;
    jugador.x = Math.min(ancho - jugador.r, Math.max(jugador.r, jugador.x + jugador.vx * dt));
    jugador.y = Math.min(alto - jugador.r, Math.max(jugador.r, jugador.y + jugador.vy * dt));

    const dentroBanda = Math.abs(jugador.y - bandaY()) < altoBanda / 2;
    const sobreRoto = Math.abs(jugador.x - rotoX()) < rotoAncho / 2;
    if (sobreRoto) {
      romper();
      return estado;
    }
    if (!dentroBanda) {
      fuera += dt;
      if (fuera >= margen) romper();
    } else {
      fuera = Math.max(0, fuera - dt * 0.7);
      // Sew: each stitch advances the seam.
      if (accion) coser();
    }
    if (estado === "jugando" && tiempo >= duracion) estado = "ganado";
    return estado;
  }

  return {
    tipo: "coser",
    ancho,
    alto,
    duracion,
    jugador,
    actualizar,
    get tiempo() { return tiempo; },
    get bandaY() { return bandaY(); },
    get bandaAlto() { return altoBanda; },
    get rotoX() { return rotoX(); },
    get rotoAlto() { return rotoAlto; },
    get rotoAncho() { return rotoAncho; },
    get puntadas() { return puntadas; },
    get estado() { return estado; },
    get golpe() { return golpe; },
    get vida() { return jugador.vida; },
    get vidaMax() { return jugador.vidaMax; }
  };
}

// Do not look: the mist of darkness rises from behind. Any movement of the
// heart is looking back, and the game ends. You only have to hold still.
function crearNoMirar(d, azar) {
  const ancho = d.ancho || 400;
  const alto = d.alto || 260;
  const duracion = d.duracion || 12;
  const vida = d.vida || 1;
  const umbral = d.umbral || 0.25;

  const jugador = { x: ancho / 2, y: alto / 2, r: 9, vida, vidaMax: vida };
  let tiempo = 0;
  let estado = "jugando";
  let golpe = 0;

  function actualizar(dt, moverX = 0, moverY = 0, accion = false) {
    if (estado !== "jugando") return estado;
    tiempo += dt;
    if (golpe > 0) golpe = Math.max(0, golpe - dt);
    // Moving is looking back.
    if (Math.abs(moverX) > umbral || Math.abs(moverY) > umbral) {
      golpe = 0.4;
      estado = "perdido";
      return estado;
    }
    if (tiempo >= duracion) estado = "ganado";
    return estado;
  }

  return {
    tipo: "no_mirar",
    ancho,
    alto,
    duracion,
    jugador,
    actualizar,
    get tiempo() { return tiempo; },
    get vapor() { return Math.min(1, tiempo / duracion); },
    get estado() { return estado; },
    get golpe() { return golpe; },
    get vida() { return jugador.vida; },
    get vidaMax() { return jugador.vidaMax; }
  };
}

// Hunting: the prey flees from the heart. You have to get close enough and shoot
// when it is in range; if it escapes past the edge, the hunt is lost.
//
// Three things used to make the hunt impossible:
//  - the prey fled in a straight line, so it cornered itself against the edge
//    and escaped before the heart could ever reach it;
//  - the flee radius was bigger than the range of the arrow, so approaching
//    the prey always startled it;
//  - a shot that missed cost a life with no cooldown, so holding the key
//    down killed the player in three frames.
// Now the prey flees but steers away from the walls, the arrow reaches
// further than the prey flees, and a missed shot only costs a little time.
function crearCazar(d, azar) {
  const ancho = d.ancho || 400;
  const alto = d.alto || 260;
  const presas = d.presas || 3;
  const duracion = d.duracion || 70;
  const radio = d.radio || 24;
  const huida = d.huida || 78;
  const velocidad = d.velocidad || 82;
  const velocidadMax = d.velocidadMax || 118;
  const vida = d.vida || 3;
  const velocidadJugador = d.velocidadJugador || 185;
  // The arrow cannot be shot again until this time: a miss must not be fatal.
  const enfriamiento = d.enfriamiento || 0.55;
  // The edge the prey is not allowed to cross, and how close to it it may get.
  const margen = d.margen || 12;
  // The prey starts farther away, so the hunt begins with a chase.
  const inicio = d.inicio || 150;
  // How often the prey changes the way it jumps aside.
  const cambio = d.cambio || 0.9;

  const jugador = { x: ancho / 2, y: alto / 2, r: 9, vida, vidaMax: vida, vx: 0, vy: 0 };
  const animal = { x: ancho - 50, y: alto / 2, vx: 0, vy: 0 };
  // The arrow in flight: it goes from the bow to the prey.
  const flecha = { x: 0, y: 0, vx: 0, vy: 0, t: 0, duracion: 0, viva: false };
  let tiempo = 0;
  let estado = "jugando";
  let golpe = 0;
  let cazas = 0;
  let fallos = 0;
  let errando = 0;
  let ultimoDisparo = -999;
  // Cuando la presa cambio por ultima vez de lado: sin este contador la
  // caceria se rompia con un ReferenceError en cuanto el corazon se acercaba
  // a la presa, y la flecha no salia nunca.
  let ultimoCambio = -999;
  const avance = () => Math.min(1, cazas / presas);

  function nuevaPresa() {
    // The prey does not appear right on top of the heart: the hunt starts
    // with a chase, and it lands where there is room to run.
    animal.x = 30 + azar() * (ancho - 60);
    animal.y = 30 + azar() * (alto - 60);
    animal.vx = 0;
    animal.vy = 0;
    animal.lado = azar() < 0.5 ? -1 : 1;
    errando = 0;
  }

  function disparar(distanciaPrevia) {
    if (estado !== "jugando") return;
    // The bow needs a moment to be drawn again.
    if (tiempo - ultimoDisparo < enfriamiento) return;
    ultimoDisparo = tiempo;
    const dx = animal.x - jugador.x;
    const dy = animal.y - jugador.y;
    // The shot is judged with the distance the prey had when the arrow was
    // loosed, not after it has moved: the arrow was aimed at that place.
    const d = distanciaPrevia !== undefined ? distanciaPrevia : Math.hypot(dx, dy);
    // The arrow flies from the bow, which is at the left of the heart.
    const bx = jugador.x - 16;
    const by = jugador.y;
    flecha.x = bx;
    flecha.y = by;
    flecha.duracion = 0.22;
    flecha.t = 0;
    flecha.viva = true;
    if (d > radio) {
      // The arrow went wide: it flies on and the prey gets away.
      const largo = Math.hypot(dx, dy) || 1;
      flecha.vx = (dx / largo) * 420;
      flecha.vy = (dy / largo) * 420;
      fallos++;
      golpe = 0.25;
      // A miss only scares the prey: it is not fatal.
      animal.vx += (dx / largo) * 40;
      animal.vy += (dy / largo) * 40;
      return;
    }
    // The arrow reaches the prey.
    flecha.vx = (dx / (Math.hypot(dx, dy) || 1)) * 420;
    flecha.vy = (dy / (Math.hypot(dx, dy) || 1)) * 420;
    cazas++;
    golpe = 0.2;
    if (cazas >= presas) {
      estado = "ganado";
      return;
    }
    nuevaPresa();
  }

  function actualizarFlecha(dt) {
    if (!flecha.viva) return;
    flecha.t += dt;
    flecha.x += flecha.vx * dt;
    flecha.y += flecha.vy * dt;
    if (flecha.t >= flecha.duracion) flecha.viva = false;
  }

  // The prey flees, but it does not run into a corner: when it would end up
  // against the edge, it turns away from it and runs along the wall.
  // A deer does not run in a straight line: it jumps aside, so the heart has
  // to keep up with it and not just walk behind it.
  function huir(dx, dy, distancia, v) {
    let fx = dx / distancia;
    let fy = dy / distancia;
    const cercaX = animal.x < margen + 40 ? 1 : animal.x > ancho - margen - 40 ? -1 : 0;
    const cercaY = animal.y < margen + 40 ? 1 : animal.y > alto - margen - 40 ? -1 : 0;
    if (cercaX !== 0) {
      // It turns away from the wall and along it, so it does not escape.
      fx = cercaX * 0.85;
      fy = (animal.y - jugador.y) / distancia * 0.5;
    } else if (cercaY !== 0) {
      fy = cercaY * 0.85;
      fx = (animal.x - jugador.x) / distancia * 0.5;
    } else {
      // It jumps aside: the flee is mostly sideways, with a little away from
      // the heart. That way the player has to aim, not just follow.
      const lado = animal.lado || (animal.lado = azar() < 0.5 ? -1 : 1);
      const perpendicularX = -dy / distancia;
      const perpendicularY = dx / distancia;
      fx = perpendicularX * lado * 0.8 + (dx / distancia) * 0.45;
      fy = perpendicularY * lado * 0.8 + (dy / distancia) * 0.45;
    }
    const largo = Math.hypot(fx, fy) || 1;
    animal.vx = (fx / largo) * v;
    animal.vy = (fy / largo) * v;
  }

  function actualizar(dt, moverX = 0, moverY = 0, accion = false) {
    if (estado !== "jugando") return estado;
    tiempo += dt;
    if (golpe > 0) golpe = Math.max(0, golpe - dt);
    const largo = Math.hypot(moverX, moverY);
    const k = largo > 1 ? 1 / largo : 1;
    jugador.vx = moverX * k * velocidadJugador;
    jugador.vy = moverY * k * velocidadJugador;
    jugador.x = Math.min(ancho - jugador.r, Math.max(jugador.r, jugador.x + jugador.vx * dt));
    jugador.y = Math.min(alto - jugador.r, Math.max(jugador.r, jugador.y + jugador.vy * dt));

    // The prey flees if the heart gets close.
    const dx = animal.x - jugador.x;
    const dy = animal.y - jugador.y;
    const distancia = Math.hypot(dx, dy) || 1;
    // The distance when the arrow is loosed: the shot is judged with it.
    const distanciaAlDisparar = Math.hypot(dx, dy);
    const v = velocidad + (velocidadMax - velocidad) * avance();
    if (distancia < huida) {
      // Every now and then it changes the way it jumps aside, so the heart
      // cannot just follow it.
      if (tiempo - ultimoCambio > cambio) {
        ultimoCambio = tiempo;
        animal.lado = -animal.lado;
      }
      huir(dx, dy, distancia, v);
    } else {
      // If there is no danger, it grazes: animals do not stay still.
      animal.vx += (azar() - 0.5) * v * 0.6;
      animal.vy += (azar() - 0.5) * v * 0.4;
      animal.vx = Math.max(-v * 0.5, Math.min(v * 0.5, animal.vx));
      animal.vy = Math.max(-v * 0.5, Math.min(v * 0.5, animal.vy));
    }
    animal.x += animal.vx * dt;
    animal.y += animal.vy * dt;
    animal.x = Math.min(ancho - margen, Math.max(margen, animal.x));
    animal.y = Math.min(alto - margen, Math.max(margen, animal.y));

    // If it slips past the edge, it escapes. The heart has to let it go: the
    // prey only runs off when the player corners it against the wall.
    if (animal.x <= margen + 0.5 || animal.x >= ancho - margen - 0.5 ||
        animal.y <= margen + 0.5 || animal.y >= alto - margen - 0.5) {
      errando += dt;
      if (errando >= 0.6) {
        errando = 0;
        jugador.vida--;
        golpe = 0.35;
        if (jugador.vida <= 0) {
          estado = "perdido";
          return estado;
        }
        nuevaPresa();
      }
    } else {
      errando = 0;
    }

    if (accion) disparar(distanciaAlDisparar);
    actualizarFlecha(dt);
    if (estado === "jugando" && tiempo >= duracion) estado = "perdido";
    return estado;
  }

  return {
    tipo: "cazar",
    ancho,
    alto,
    duracion,
    jugador,
    animal,
    flecha,
    actualizar,
    get tiempo() { return tiempo; },
    get cazas() { return cazas; },
    get presas() { return presas; },
    get radio() { return radio; },
    get fallos() { return fallos; },
    get estado() { return estado; },
    get golpe() { return golpe; },
    get vida() { return jugador.vida; },
    get vidaMax() { return jugador.vidaMax; }
  };
}

// Sowing: you have to put the seed in each little mound of the field. You step on
// the mound and sow; a sowing out of place loses the seed.
function crearSembrar(d, azar) {
  const ancho = d.ancho || 400;
  const alto = d.alto || 260;
  const columnas = d.columnas || 3;
  const filas = d.filas || 2;
  const radio = d.radio || 26;
  const duracion = d.duracion || 60;
  const vida = d.vida || 3;
  const velocidadJugador = d.velocidadJugador || 185;

  const cw = ancho / columnas;
  const ch = alto / filas;
  const montoncitos = [];
  for (let f = 0; f < filas; f++) {
    for (let c = 0; c < columnas; c++) {
      montoncitos.push({ c, f, x: cw * (c + 0.5), y: ch * (f + 0.5), sembrado: false });
    }
  }
  // The order in which you have to sow: row by row, from left to right.
  const orden = montoncitos.slice();

  const jugador = { x: ancho / 2, y: alto / 2, r: 9, vida, vidaMax: vida, vx: 0, vy: 0 };
  let tiempo = 0;
  let estado = "jugando";
  let golpe = 0;
  let sembradas = 0;
  let objetivo = 0;

  function actualizar(dt, moverX = 0, moverY = 0, accion = false) {
    if (estado !== "jugando") return estado;
    tiempo += dt;
    if (golpe > 0) golpe = Math.max(0, golpe - dt);
    const largo = Math.hypot(moverX, moverY);
    const k = largo > 1 ? 1 / largo : 1;
    jugador.vx = moverX * k * velocidadJugador;
    jugador.vy = moverY * k * velocidadJugador;
    jugador.x = Math.min(ancho - jugador.r, Math.max(jugador.r, jugador.x + jugador.vx * dt));
    jugador.y = Math.min(alto - jugador.r, Math.max(jugador.r, jugador.y + jugador.vy * dt));

    if (accion) {
      const siguiente = orden[objetivo];
      if (siguiente && Math.hypot(jugador.x - siguiente.x, jugador.y - siguiente.y) <= radio) {
        siguiente.sembrado = true;
        objetivo++;
        sembradas++;
        golpe = 0.18;
        if (objetivo >= orden.length) estado = "ganado";
      } else {
        // The seed falls outside the furrow.
        golpe = 0.35;
        jugador.vida--;
        if (jugador.vida <= 0) estado = "perdido";
      }
    }
    if (estado === "jugando" && tiempo >= duracion) estado = "perdido";
    return estado;
  }

  return {
    tipo: "sembrar",
    ancho,
    alto,
    duracion,
    jugador,
    montoncitos,
    actualizar,
    get tiempo() { return tiempo; },
    get sembradas() { return sembradas; },
    get objetivo() { return objetivo; },
    get radio() { return radio; },
    get estado() { return estado; },
    get golpe() { return golpe; },
    get vida() { return jugador.vida; },
    get vidaMax() { return jugador.vidaMax; }
  };
}

// Rowing: the waves push the ship. The heart is the tiller: you have to keep it
// on the course line so the ship does not drift off heading.
function crearRemar(d, azar) {
  const ancho = d.ancho || 400;
  const alto = d.alto || 260;
  const duracion = d.duracion || 24;
  const vida = d.vida || 3;
  const zona = d.zona || 44;
  const margen = d.margen || 1.0;
  const oleaje = d.oleaje || 110;
  const velocidadJugador = d.velocidadJugador || 180;

  const jugador = { x: ancho / 2, y: alto / 2, r: 9, vida, vidaMax: vida, vx: 0, vy: 0 };
  let tiempo = 0;
  let estado = "jugando";
  let golpe = 0;
  let fuera = 0;
  let olas = 0;
  let siguienteOla = 0;

  // The waves: each wave pushes to one side for a while.
  const empuje = () => {
    const t = (tiempo * 0.55) % 2;
    const f = t <= 1 ? t : 2 - t;
    return Math.sin(f * Math.PI) * (azar() < 0.5 ? -1 : 1);
  };

  function actualizar(dt, moverX = 0, moverY = 0, accion = false) {
    if (estado !== "jugando") return estado;
    tiempo += dt;
    if (golpe > 0) golpe = Math.max(0, golpe - dt);
    if (tiempo >= siguienteOla) {
      olas++;
      siguienteOla = tiempo + 1.6 + azar() * 1.4;
    }
    const largo = Math.hypot(moverX, moverY);
    const k = largo > 1 ? 1 / largo : 1;
    jugador.vx = moverX * k * velocidadJugador + empuje() * oleaje;
    jugador.vy = moverY * k * velocidadJugador;
    jugador.x += jugador.vx * dt;
    jugador.y += jugador.vy * dt;
    jugador.x = Math.min(ancho - jugador.r, Math.max(jugador.r, jugador.x));
    jugador.y = Math.min(alto - jugador.r, Math.max(jugador.r, jugador.y));

    const desvio = Math.abs(jugador.x - ancho / 2);
    if (desvio > zona) {
      fuera += dt;
      if (fuera >= margen) {
        // The ship lists: you have to straighten the bow.
        jugador.vida--;
        golpe = 0.35;
        fuera = 0;
        jugador.x = ancho / 2;
        if (jugador.vida <= 0) {
          estado = "perdido";
          return estado;
        }
      }
    } else {
      fuera = Math.max(0, fuera - dt * 0.8);
    }
    if (estado === "jugando" && tiempo >= duracion) estado = "ganado";
    return estado;
  }

  return {
    tipo: "remar",
    ancho,
    alto,
    duracion,
    jugador,
    actualizar,
    get tiempo() { return tiempo; },
    get zona() { return zona; },
    get olas() { return olas; },
    get fuera() { return fuera; },
    get estado() { return estado; },
    get golpe() { return golpe; },
    get vida() { return jugador.vida; },
    get vidaMax() { return jugador.vidaMax; }
  };
}
