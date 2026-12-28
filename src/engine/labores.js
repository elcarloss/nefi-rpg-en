// The labours: one job per chapter. Each labour is a minigame of the same
// challenges engine (talar, minar, coser, no mirar atras), with its text, its
// reward and what it leaves in the pack.
//
// The script says WHERE the job is done (the step and its dialogues); here is
// HOW it is done and what it gives.
export const LABORES = {
  talar: {
    tipo: "talar",
    titulo: "Chop wood",
    texto:
      "The trunk has a vein marked on it that moves up and down. Strike with the axe when the heart is over the vein.",
    textoExito: "The wood is ready: the bow can be shaped and the arrow straightened.",
    textoFallo: "The axe slipped and the wood split. Try again.",
    etiquetaVida: "Chances",
    etiquetaTiempo: "Trunk",
    parametros: { golpes: 8, fallos: 3, duracion: 50, velocidad: 0.42, velocidadMax: 0.85, altoVeta: 32 },
    recompensa: { fe: 1, obediencia: 1 },
    recursos: { lena: 2 }
  },
  minar: {
    tipo: "minar",
    titulo: "Mine ore",
    texto:
      "The vein runs under the rock. Memorize the path that lights up and repeat it with the pick, cell by cell.",
    textoExito: "You have mined the ore needed for the tools.",
    textoFallo: "The pick struck the stone. Try again.",
    etiquetaVida: "Chances",
    etiquetaTiempo: "Vein",
    parametros: { rondas: 3, largo: 3, vida: 3, muestra: 0.6 },
    recompensa: { fe: 1, obediencia: 1 },
    recursos: { mineral: 2 }
  },
  coser: {
    tipo: "coser",
    titulo: "Sew the sails",
    texto:
      "The seam rises and falls, and there is a tear in it. Keep the needle inside the seam and out of the tear, and hold out to the end.",
    textoExito: "The sails are sewn and firm: the ship can set sail.",
    textoFallo: "The seam came open. Try again.",
    etiquetaVida: "Chances",
    etiquetaTiempo: "Seam",
    parametros: { duracion: 22, vida: 3, puntadas: 20, altoBanda: 54, amplitud: 48, velocidad: 0.32, velocidadRoto: 0.16 },
    recompensa: { fe: 1, obediencia: 1 },
    recursos: { lena: 1 }
  },
  cazar: {
    tipo: "cazar",
    titulo: "Hunt",
    texto:
      "The prey flees from the heart. Come just close enough, without startling it, and shoot when it is within range.",
    textoExito: "The hunt was good: the family will have food.",
    textoFallo: "The prey escaped and the arrow went wide. Try again.",
    etiquetaVida: "Chances",
    etiquetaTiempo: "Hunt",
    parametros: { presas: 3, duracion: 70, radio: 24, huida: 78, vida: 3 },
    recompensa: { fe: 1, amor: 1 },
    recursos: { comida: 2 }
  },
  sembrar: {
    tipo: "sembrar",
    titulo: "Sow the garden",
    texto:
      "Your father has prepared a garden with seeds of every kind. Step on each little mound and sow the seed.",
    textoExito: "The garden is sown. In time it will be a real garden.",
    textoFallo: "The seed fell outside the furrow. Try again.",
    etiquetaVida: "Seeds",
    etiquetaTiempo: "Garden",
    parametros: { columnas: 3, filas: 2, radio: 26, duracion: 60, vida: 3 },
    recompensa: { fe: 1, obediencia: 1 },
    recursos: { semillas: 3 }
  },
  remar: {
    tipo: "remar",
    titulo: "Row the crossing",
    texto:
      "The waves push the ship. The heart is the tiller: keep it on the course line so the ship does not go off course.",
    textoExito: "The ship held its course and no one got seasick.",
    textoFallo: "The ship went off course and heeled over. Try again.",
    etiquetaVida: "Chances",
    etiquetaTiempo: "Course",
    parametros: { duracion: 24, vida: 3, zona: 44, margen: 1.0, oleaje: 110 },
    recompensa: { fe: 1, obediencia: 1 },
    recursos: { comida: 1 }
  },
  no_mirar: {
    tipo: "no_mirar",
    titulo: "Do not look back",
    texto:
      "The mist of darkness rises from behind. Do not move: any movement is looking back, and the mist reaches you.",
    textoExito: "The Lord held you where you stood. The mist passes by and you did not look.",
    textoFallo: "You looked back. The mist reaches you and everything goes black.",
    etiquetaVida: "Mist",
    etiquetaTiempo: "Hold out",
    parametros: { duracion: 12, vida: 1 },
    recompensa: { fe: 2 },
    recursos: {}
  }
};

export const TIPOS_LABOR = Object.keys(LABORES);

// The labour of a type, or null if it does not exist.
export function laborDe(tipo) {
  return LABORES[tipo] || null;
}

// The data passed to the challenges engine to play the labour.
export function datosDeLabor(tipo) {
  const labor = LABORES[tipo];
  if (!labor) return null;
  const datos = Object.assign({ tipo: labor.tipo }, labor.parametros);
  datos.texto = labor.texto;
  datos.textoExito = labor.textoExito;
  datos.textoFallo = labor.textoFallo;
  datos.etiquetaVida = labor.etiquetaVida;
  datos.etiquetaTiempo = labor.etiquetaTiempo;
  return datos;
}

// What the job gives: the attributes that rise and what the player carries.
export function recompensaDe(tipo) {
  const labor = LABORES[tipo];
  if (!labor) return { atributos: {}, recursos: {} };
  return {
    atributos: Object.assign({}, labor.recompensa),
    recursos: Object.assign({}, labor.recursos)
  };
}

// Checks that a labour is well written: the type exists, it has text and it gives something.
export function validarLabor(labor, donde, aviso) {
  if (!labor || typeof labor !== "object") {
    aviso(`${donde}: "labor" must be an object`);
    return;
  }
  if (!TIPOS_LABOR.includes(labor.tipo)) aviso(`${donde}: unknown labour type ${labor.tipo}`);
  if (!labor.intro || !labor.exito || !labor.fallo) aviso(`${donde}: the labour needs the intro, exito and fallo dialogues`);
}
