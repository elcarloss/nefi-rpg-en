// Sound environments by chapter: background music and scenery.
// Everything is synthesized with WebAudio, with no external audio files.
//
// Scale of the Jewish music: the Phrygian mode is used (semitones 1-2-3-5-6-7)
// over D minor, with cadence and ornamentation. It sounds ancient and oriental.
//
// Desert scale: minor pentatonic, more arid and mysterious.
//
// The music is scheduled ahead of time (about 0.4 s) with a short timer:
// so the intensity can change in the middle of a measure when they pursue
// Nephi, and all the notes of a phrase do not pile up at once.

const ESCALA_FRIGIA = [0, 1, 3, 5, 6, 7, 8, 10];
const ESCALA_PENTATONICA = [0, 3, 5, 7, 10];

// ---------- Utilities ----------
// Converts a scale degree to MIDI frequency.
// Accepts negative degrees: they are normalized to the range 0..n-1 with a negative octave.
function gradoAMidi(grado, escala) {
  const n = escala.length;
  const octava = Math.floor(grado / n);
  const resto = grado - octava * n;
  return 12 * (octava + 3) + escala[resto];
}

function midiAHz(midi) {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

// Reproducible white noise.
export function ruidoBlanco(ctx, segundos, semilla = 1) {
  const largo = Math.floor(ctx.sampleRate * segundos);
  const buffer = ctx.createBuffer(1, largo, ctx.sampleRate);
  const datos = buffer.getChannelData(0);
  let s = semilla % 2147483647;
  if (s <= 0) s = 12345;
  for (let i = 0; i < largo; i++) {
    s = (s * 16807) % 2147483647;
    datos[i] = (s / 2147483647) * 2 - 1;
  }
  return buffer;
}

// Repeats an element (a measure of notes or a percussion pattern) n times.
const repetir = (elemento, veces) => Array.from({ length: veces }, () => elemento);

// ---------- Melodies ----------
// Each theme is a list of notes: [degree, duration in beats, volume].
// One beat = an eighth note (quaver). A rest is [null, beats, 0].
//
// The old themes carry a single phrase in "notas". The new ones go by
// sections (A, B and back to A), each one with its melody, its bass, its arpeggio
// and its percussion, so that the track is not a short phrase on loop.
// The object is exported so that the tests can review each section.
export const TEMAS = {
  // Jerusalem: Phrygian mode, solemn and ancient.
  // Each value is the number of eighth notes the note lasts.
  jerusalen: {
    escala: "frigia",
    base: 3,
    tempo: 112,
    notas: [
      [0, 4, 0.16], [2, 2, 0.12], [3, 2, 0.14],
      [1, 2, 0.11], [0, 4, 0.13], [null, 2, 0],
      [4, 2, 0.14], [3, 2, 0.12], [1, 4, 0.11], [null, 2, 0],
      [7, 4, 0.15], [5, 2, 0.11], [4, 2, 0.13],
      [3, 4, 0.14], [2, 2, 0.11], [0, 4, 0.12], [null, 2, 0]
    ],
    percusion: { desde: 0, cada: 8, tipo: "grave" }
  },
  // Desert: minor pentatonic, open and solitary.
  desierto: {
    escala: "pentatonica",
    base: 2,
    tempo: 96,
    notas: [
      [0, 4, 0.13], [2, 2, 0.09], [4, 2, 0.12],
      [3, 4, 0.11], [2, 2, 0.09], [null, 2, 0],
      [7, 4, 0.13], [5, 2, 0.09], [4, 2, 0.11],
      [2, 4, 0.12], [0, 2, 0.13], [null, 2, 0],
      [5, 2, 0.1], [4, 2, 0.1], [3, 2, 0.11],
      [2, 2, 0.09], [0, 4, 0.12], [null, 2, 0]
    ],
    percusion: { desde: 0, cada: 16, tipo: "suave" }
  },
  // Night at Laban's house: tense, with a marked pulse.
  tension: {
    escala: "frigia",
    base: 1,
    tempo: 132,
    notas: [
      [0, 2, 0.1], [0, 2, 0.12], [1, 2, 0.11], [0, 2, 0.1],
      [3, 2, 0.12], [2, 1, 0.09], [1, 3, 0.11], [null, 2, 0],
      [0, 2, 0.1], [0, 2, 0.11], [3, 2, 0.12], [4, 2, 0.11],
      [3, 4, 0.13], [2, 2, 0.1], [1, 2, 0.1], [null, 2, 0]
    ],
    percusion: { desde: 0, cada: 4, tipo: "tenso" }
  },
  // The tree of life: bright and hopeful.
  arbol: {
    escala: "frigia",
    base: 5,
    tempo: 92,
    notas: [
      [0, 4, 0.12], [2, 2, 0.09], [4, 2, 0.11],
      [3, 2, 0.1], [1, 4, 0.12], [null, 2, 0],
      [5, 2, 0.11], [4, 2, 0.1], [3, 2, 0.11],
      [2, 4, 0.12], [0, 2, 0.12], [null, 2, 0],
      [5, 2, 0.1], [4, 2, 0.1], [3, 2, 0.11],
      [2, 2, 0.09], [0, 4, 0.12], [null, 2, 0]
    ],
    percusion: { desde: 0, cada: 12, tipo: "suave" }
  },
  // The valley: calm, contemplative.
  valle: {
    escala: "pentatonica",
    base: 4,
    tempo: 80,
    notas: [
      [0, 4, 0.11], [2, 2, 0.09], [4, 2, 0.1],
      [2, 4, 0.1], [0, 4, 0.11], [null, 2, 0],
      [5, 2, 0.1], [4, 2, 0.1], [2, 4, 0.11],
      [0, 4, 0.12], [null, 2, 0],
      [4, 2, 0.1], [3, 2, 0.1], [2, 2, 0.1],
      [0, 4, 0.11], [null, 2, 0]
    ],
    percusion: { desde: 0, cada: 16, tipo: "suave" }
  },

  // The camp in the valley: a theme of roots and of voice, with a bright opening.
  // It is used in chapter 5 (return to the valley) and in chapter 6 (the Annals).
  campamento: {
    escala: "frigia",
    base: 3,
    tempo: 84,
    notas: [
      [0, 4, 0.12], [2, 2, 0.09], [4, 2, 0.11],
      [3, 2, 0.1], [2, 2, 0.09], [0, 4, 0.12], [null, 2, 0],
      [5, 2, 0.11], [4, 2, 0.1], [3, 2, 0.11], [1, 4, 0.12], [null, 2, 0],
      [4, 2, 0.1], [5, 2, 0.11], [7, 4, 0.13], [5, 2, 0.1], [3, 2, 0.11], [2, 4, 0.12], [0, 4, 0.12], [null, 2, 0]
    ],
    percusion: { desde: 0, cada: 12, tipo: "suave" }
  },
  // Chapter 6: the Annals. A reading theme, paused and elevated.
  anales: {
    escala: "frigia",
    base: 5,
    tempo: 76,
    notas: [
      [0, 6, 0.1], [null, 2, 0], [2, 4, 0.09], [1, 4, 0.1],
      [3, 4, 0.11], [null, 2, 0], [2, 4, 0.09], [0, 6, 0.11], [null, 2, 0],
      [4, 4, 0.1], [3, 4, 0.1], [2, 6, 0.11], [null, 2, 0],
      [1, 4, 0.09], [3, 4, 0.1], [4, 4, 0.11], [5, 4, 0.12], [4, 4, 0.1], [0, 6, 0.11], [null, 2, 0]
    ],
    percusion: { desde: 4, cada: 16, tipo: "suave" }
  },
  // The southern desert (chapter 7): growing tension, with piercing notes.
  // The journey of the Liahona has no engine: the music drags along with accordions.
  liahona: {
    escala: "frigia",
    base: 1,
    tempo: 104,
    notas: [
      [0, 2, 0.11], [1, 2, 0.1], [0, 2, 0.11], [3, 2, 0.12],
      [2, 2, 0.1], [1, 4, 0.11], [null, 2, 0],
      [0, 2, 0.11], [2, 2, 0.11], [1, 2, 0.1], [0, 2, 0.11], [4, 4, 0.13],
      [3, 2, 0.11], [1, 2, 0.1], [0, 4, 0.12], [null, 2, 0],
      [5, 2, 0.12], [4, 2, 0.11], [3, 2, 0.11], [2, 2, 0.1], [1, 2, 0.1], [0, 4, 0.13], [null, 2, 0]
    ],
    percusion: { desde: 0, cada: 8, tipo: "grave" }
  },
  // Chapter 7: the vision of the tree and the fruit. Bright and hopeful.
  fruto: {
    escala: "frigia",
    base: 5,
    tempo: 84,
    notas: [
      [0, 4, 0.12], [2, 2, 0.09], [4, 2, 0.1], [5, 4, 0.12], [null, 2, 0],
      [4, 2, 0.1], [5, 2, 0.11], [7, 4, 0.13], [null, 2, 0],
      [5, 2, 0.11], [4, 2, 0.1], [3, 2, 0.1], [2, 4, 0.12], [0, 4, 0.12], [null, 2, 0],
      [7, 4, 0.13], [5, 2, 0.1], [4, 2, 0.1], [3, 2, 0.1], [2, 4, 0.12], [0, 4, 0.12], [null, 2, 0]
    ],
    percusion: { desde: 0, cada: 12, tipo: "suave" }
  },
  // The vision of chapter 8: the dark desert. Solemn and anonymous.
  tinieblas: {
    escala: "frigia",
    base: 0,
    tempo: 68,
    notas: [
      [0, 6, 0.11], [null, 2, 0], [0, 4, 0.09], [null, 2, 0],
      [1, 6, 0.1], [null, 2, 0], [0, 4, 0.09], [null, 4, 0],
      [3, 6, 0.11], [2, 4, 0.09], [null, 2, 0],
      [0, 6, 0.1], [null, 4, 0], [1, 4, 0.09], [0, 6, 0.11], [null, 2, 0]
    ],
    percusion: { desde: 0, cada: 24, tipo: "grave" }
  },
  // The revelation of Nephi (chapters 11 to 14): the same Phrygian mode, but
  // more open and luminous, with long notes.
  revelacion: {
    escala: "frigia",
    base: 3,
    tempo: 84,
    notas: [
      [0, 6, 0.11], [2, 6, 0.1], [4, 8, 0.12], [null, 4, 0],
      [3, 6, 0.1], [2, 6, 0.09], [0, 8, 0.11], [null, 4, 0],
      [4, 6, 0.11], [5, 6, 0.1], [7, 8, 0.12], [null, 4, 0],
      [5, 6, 0.1], [4, 6, 0.09], [2, 8, 0.1], [null, 4, 0]
    ],
    percusion: { desde: 0, cada: 24, tipo: "suave" }
  },
  // The shipyard (chapter 17): pentatonic, with a work pulse.
  astillero: {
    escala: "pentatonica",
    base: 0,
    tempo: 104,
    notas: [
      [0, 4, 0.11], [2, 4, 0.1], [4, 4, 0.11], [2, 4, 0.09],
      [3, 4, 0.1], [4, 4, 0.11], [2, 8, 0.1],
      [0, 4, 0.11], [2, 4, 0.1], [4, 4, 0.11], [5, 4, 0.1],
      [4, 4, 0.1], [2, 4, 0.09], [0, 8, 0.11]
    ],
    percusion: { desde: 0, cada: 8, tipo: "suave" }
  },
  // The crossing (chapter 18): the sea, wide and slow, with the swell.
  travesia: {
    escala: "frigia",
    base: 0,
    tempo: 76,
    notas: [
      [0, 8, 0.11], [2, 8, 0.1], [4, 8, 0.11], [null, 8, 0],
      [3, 8, 0.1], [2, 8, 0.09], [0, 8, 0.1], [null, 8, 0],
      [4, 8, 0.11], [5, 8, 0.1], [4, 8, 0.1], [2, 8, 0.09],
      [1, 8, 0.1], [0, 12, 0.11], [null, 4, 0]
    ],
    percusion: { desde: 0, cada: 16, tipo: "grave" }
  }
};

// ---------- New themes: chapters 1 to 3 and action music ----------
// Notes: [degree, beats] (each voice sets the volume) and rests [null, beats].
// Degrees of the Phrygian mode: 0 = F, 1 = G flat, 2 = G, 3 = A flat,
// 4 = B flat, 5 = C, 6 = D flat, 7 = E flat, 8 = F (one octave higher).
// With base 11 degree 0 is F3; in the bass, -8 is F2 and -3 is C3.
// Degrees of the pentatonic: 0 = F, 1 = G, 2 = B flat, 3 = C, 4 = E flat.
// Percussion per measure: D = dum (bass), T = tek, s = rattles, . = rest.

// Plaza (chapter 1): the daytime market. Maqsum rhythm (dum-tek) and a
// dotted arpeggio on the off beats. Melody in F minor with the Phrygian
// cadence (G flat -> F) at the end of each phrase.
const PLZ = {
  bajo: {
    fa: [[-8, 3], [-3, 1], [-8, 2], [-4, 1], [-2, 1]],
    sib: [[-4, 3], [-2, 1], [-4, 2], [-3, 1], [-2, 1]],
    sib2: [[-4, 3], [-2, 1], [-4, 2], [-3, 1], [-4, 1]],
    do: [[-3, 2], [-8, 2], [-3, 1], [-2, 1], [-8, 2]],
    re: [[-3, 2], [-8, 2], [-3, 2], [-8, 2]],
    lab: [[-5, 3], [-3, 1], [-5, 2], [-4, 1], [-3, 1]],
    fin: [[-2, 2], [-3, 2], [-4, 2], [-8, 2]],
    cad: [[-8, 2], [-3, 2], [-7, 1], [-8, 3]],
    cierre: [[-5, 1], [-6, 1], [-8, 2], [-7, 1], [-8, 3]]
  },
  arpegio: {
    fa: [[null, 1], [3, 1], [null, 1], [5, 1], [null, 2], [3, 1], [5, 1]],
    sib: [[null, 1], [4, 1], [null, 1], [6, 1], [null, 2], [4, 1], [6, 1]],
    lab: [[null, 1], [3, 1], [null, 1], [7, 1], [null, 2], [3, 1], [7, 1]],
    do: [[null, 1], [5, 1], [null, 1], [7, 1], [null, 2], [5, 1], [7, 1]]
  }
};

TEMAS.plaza = {
  escala: "frigia",
  base: 11,
  tempo: 120,
  compas: 8,
  secciones: [
    {
      notas: [
        [0, 2, 0.15], [2, 1], [3, 1], [4, 2], [3, 1], [2, 1],
        [0, 1, 0.14], [2, 1], [3, 1], [4, 1], [5, 2], [4, 1], [3, 1],
        [5, 2, 0.15], [6, 1], [5, 1], [4, 1], [3, 1], [4, 1], [3, 1],
        [2, 1, 0.14], [3, 1], [2, 1], [0, 1], [-1, 1], [0, 3],
        [0, 2, 0.15], [2, 1], [3, 1], [4, 2], [5, 1], [6, 1],
        [5, 1, 0.14], [4, 1], [3, 2], [4, 1], [5, 1], [7, 2],
        [6, 1, 0.15], [5, 1], [4, 1], [3, 1], [4, 1], [5, 1], [4, 1], [3, 1],
        [2, 1, 0.14], [3, 1], [2, 1], [0, 1], [1, 1], [0, 3]
      ],
      bajo: [PLZ.bajo.fa, PLZ.bajo.fa, PLZ.bajo.sib, PLZ.bajo.do, PLZ.bajo.fa, PLZ.bajo.fa, PLZ.bajo.sib, PLZ.bajo.cad].flat(),
      arpegio: [PLZ.arpegio.fa, PLZ.arpegio.fa, PLZ.arpegio.sib, PLZ.arpegio.fa, PLZ.arpegio.fa, PLZ.arpegio.fa, PLZ.arpegio.sib, PLZ.arpegio.fa].flat(),
      percusion: [...repetir("DsT.DsT.", 7), "D.TD.TTT"]
    },
    {
      notas: [
        [5, 3, 0.15], [6, 1], [7, 2], [8, 2],
        [7, 1, 0.14], [8, 1], [7, 2], [6, 2], [5, 2],
        [4, 2, 0.15], [5, 1], [6, 1], [5, 2], [4, 1], [3, 1],
        [2, 2, 0.14], [3, 2], [2, 1], [0, 3],
        [5, 3, 0.15], [6, 1], [7, 2], [8, 2],
        [9, 1, 0.14], [8, 1], [7, 1], [6, 1], [5, 2], [7, 2],
        [8, 1, 0.15], [7, 1], [6, 1], [5, 1], [4, 1], [3, 1], [4, 1], [5, 1],
        [6, 1, 0.14], [5, 1], [4, 1], [3, 1], [2, 1], [3, 1], [0, 2]
      ],
      bajo: [PLZ.bajo.fa, PLZ.bajo.sib, PLZ.bajo.sib2, PLZ.bajo.re, PLZ.bajo.fa, PLZ.bajo.lab, PLZ.bajo.sib2, PLZ.bajo.fin].flat(),
      arpegio: [PLZ.arpegio.fa, PLZ.arpegio.sib, PLZ.arpegio.sib, PLZ.arpegio.do, PLZ.arpegio.fa, PLZ.arpegio.lab, PLZ.arpegio.sib, PLZ.arpegio.sib].flat(),
      percusion: [...repetir("D.T.D.T.", 7), "D.TDT.DD"]
    },
    {
      notas: [
        [0, 2, 0.15], [2, 1], [3, 1], [4, 2], [3, 1], [2, 1],
        [0, 1, 0.14], [2, 1], [3, 1], [4, 1], [5, 2], [6, 1], [5, 1],
        [7, 1, 0.15], [8, 1], [7, 1], [6, 1], [5, 1], [4, 1], [3, 1], [2, 1],
        [3, 1, 0.14], [2, 1], [0, 2], [1, 1], [0, 3]
      ],
      bajo: [PLZ.bajo.fa, PLZ.bajo.fa, PLZ.bajo.sib, PLZ.bajo.cierre].flat(),
      arpegio: [PLZ.arpegio.fa, PLZ.arpegio.fa, PLZ.arpegio.sib, PLZ.arpegio.fa].flat(),
      percusion: [...repetir("DsT.DsT.", 3), "D.TDTDTT"]
    }
  ]
};

// Arena (chapter 2): the march through the desert. Open pentatonic, with a
// drone on F and C, a camel step (dum . . tek . tek .) and a higher,
// brighter middle section, like the arrival at the valley.
const ARE = {
  bajo: {
    fa: [[-5, 3], [-2, 1], [-5, 2], [-4, 1], [-3, 1]],
    sib: [[-3, 3], [-2, 1], [-3, 2], [-4, 1], [-3, 1]],
    sol: [[-4, 3], [-3, 1], [-2, 2], [-4, 1], [-2, 1]],
    cad: [[-5, 3], [-2, 1], [-3, 1], [-4, 1], [-5, 2]],
    sib2: [[-3, 3], [-5, 1], [-3, 2], [-2, 1], [-3, 1]],
    sol2: [[-4, 3], [-5, 1], [-4, 2], [-3, 1], [-2, 1]],
    b1: [[-5, 3], [-2, 1], [-3, 2], [-2, 1], [-3, 1]],
    b6: [[-3, 3], [-5, 1], [-3, 2], [-2, 2]],
    b7: [[-4, 2], [-3, 2], [-2, 2], [-3, 1], [-4, 1]],
    fin: [[-3, 2], [-2, 2], [-4, 1], [-3, 1], [-5, 2]],
    cierre: [[-5, 3], [-2, 1], [-4, 1], [-3, 1], [-5, 2]]
  },
  arpegio: {
    a: [[null, 2], [3, 2], [null, 2], [4, 2]],
    b: [[null, 2], [2, 2], [null, 2], [3, 2]]
  },
  // The drone: sustained F and C, four measures for each note.
  bordon: [[-5, 32]],
  quinta: [[-2, 32]]
};

TEMAS.arena = {
  escala: "pentatonica",
  base: 7,
  tempo: 104,
  compas: 8,
  secciones: [
    {
      notas: [
        [0, 2, 0.14], [1, 1], [2, 1], [3, 2], [2, 1], [1, 1],
        [2, 1, 0.13], [3, 1], [4, 2], [3, 2], [2, 2],
        [1, 2, 0.14], [2, 1], [3, 1], [4, 2], [5, 2],
        [4, 1, 0.13], [3, 1], [2, 2], [1, 1], [0, 3],
        [0, 2, 0.14], [1, 1], [2, 1], [3, 2], [4, 1], [5, 1],
        [5, 1, 0.13], [4, 1], [3, 2], [2, 1], [3, 1], [4, 2],
        [3, 1, 0.14], [2, 1], [1, 1], [2, 1], [3, 1], [2, 1], [1, 1], [0, 1],
        [1, 1, 0.13], [2, 1], [3, 1], [2, 1], [1, 1], [0, 3]
      ],
      bajo: [ARE.bajo.fa, ARE.bajo.sib, ARE.bajo.sol, ARE.bajo.cad, ARE.bajo.fa, ARE.bajo.fa, ARE.bajo.sol, ARE.bajo.fin].flat(),
      arpegio: repetir([ARE.arpegio.a, ARE.arpegio.b], 4).flat(2),
      bordon: [...ARE.bordon, ...ARE.bordon],
      quinta: [...ARE.quinta, ...ARE.quinta],
      percusion: [...repetir("D..T.T..", 7), "D..T.TT."]
    },
    {
      notas: [
        [5, 3, 0.15], [4, 1], [3, 2], [4, 2],
        [5, 2, 0.14], [6, 2], [7, 3], [6, 1],
        [7, 1, 0.15], [6, 1], [5, 2], [4, 2], [3, 2],
        [4, 2, 0.14], [3, 2], [2, 1], [1, 1], [0, 2],
        [5, 3, 0.15], [4, 1], [3, 2], [4, 2],
        [5, 1, 0.14], [6, 1], [7, 2], [8, 2], [7, 2],
        [8, 1, 0.15], [7, 1], [6, 1], [5, 1], [4, 1], [3, 1], [2, 1], [1, 1],
        [2, 1, 0.14], [3, 1], [2, 1], [1, 1], [0, 4]
      ],
      bajo: [ARE.bajo.b1, ARE.bajo.sib2, ARE.bajo.sol2, ARE.bajo.cad, ARE.bajo.b1, ARE.bajo.b6, ARE.bajo.b7, ARE.bajo.fin].flat(),
      arpegio: repetir([ARE.arpegio.a, ARE.arpegio.b], 4).flat(2),
      bordon: [...ARE.bordon, ...ARE.bordon],
      quinta: [...ARE.quinta, ...ARE.quinta],
      percusion: [...repetir("DsT.DsT.", 7), "D.TD.TTT"]
    },
    {
      notas: [
        [0, 2, 0.14], [1, 1], [2, 1], [3, 2], [2, 1], [1, 1],
        [2, 1, 0.13], [3, 1], [4, 2], [5, 2], [4, 2],
        [3, 1, 0.14], [2, 1], [1, 1], [2, 1], [3, 1], [4, 1], [3, 1], [2, 1],
        [1, 1, 0.13], [2, 1], [1, 1], [0, 1], [-1, 1], [0, 3]
      ],
      bajo: [ARE.bajo.fa, ARE.bajo.sib, ARE.bajo.sol, ARE.bajo.cierre].flat(),
      arpegio: [ARE.arpegio.a, ARE.arpegio.b, ARE.arpegio.a, ARE.arpegio.b].flat(),
      bordon: [...ARE.bordon],
      quinta: [...ARE.quinta],
      percusion: [...repetir("D..T.T..", 3), "D.TD.TT."]
    }
  ]
};

// Mission (chapter 3): the return to Jerusalem for the plates. Dark Phrygian
// mode (G flat), said rhythm, pulsed bass and a continuous arpeggio.
const MIS = {
  bajo: {
    fa: [[-8, 2], [-3, 1], [-8, 2], [-4, 1], [-3, 2]],
    fa2: [[-8, 2], [-3, 1], [-8, 2], [-7, 1], [-8, 2]],
    fa3: [[-8, 2], [-3, 1], [-8, 2], [-2, 1], [-4, 2]],
    sib: [[-4, 2], [-3, 1], [-4, 2], [-2, 1], [-3, 2]],
    sib2: [[-4, 2], [-3, 1], [-4, 2], [-7, 1], [-8, 2]],
    sib3: [[-4, 2], [-2, 1], [-4, 2], [-2, 1], [-3, 2]],
    cad: [[-7, 2], [-8, 2], [-3, 2], [-8, 2]],
    cad2: [[-4, 2], [-8, 2], [-3, 2], [-8, 2]],
    cad4: [[-7, 2], [-8, 2], [-7, 2], [-8, 2]],
    t: [[-8, 2], [-2, 1], [-8, 2], [-7, 1], [-8, 2]],
    t2: [[-3, 2], [-2, 1], [-8, 2], [-7, 1], [-8, 2]]
  },
  arpegio: {
    fa: [[0, 1], [3, 1], [5, 1], [3, 1], [0, 1], [3, 1], [5, 1], [3, 1]],
    sib: [[4, 1], [6, 1], [8, 1], [6, 1], [4, 1], [6, 1], [8, 1], [6, 1]],
    solb: [[1, 1], [4, 1], [6, 1], [4, 1], [0, 1], [3, 1], [5, 1], [3, 1]]
  }
};

TEMAS.mision = {
  escala: "frigia",
  base: 11,
  tempo: 126,
  compas: 8,
  secciones: [
    {
      notas: [
        [0, 1, 0.14], [0, 1], [1, 1], [3, 1], [4, 2], [3, 1], [1, 1],
        [0, 2, 0.13], [3, 1], [4, 1], [5, 2], [4, 1], [3, 1],
        [1, 1, 0.14], [3, 1], [4, 1], [5, 1], [6, 2], [5, 2],
        [4, 1, 0.13], [3, 1], [1, 1], [3, 1], [0, 4],
        [0, 1, 0.14], [0, 1], [1, 1], [3, 1], [4, 2], [5, 1], [6, 1],
        [5, 2, 0.13], [6, 1], [8, 1], [6, 2], [5, 1], [4, 1],
        [3, 1, 0.14], [4, 1], [5, 1], [4, 1], [3, 1], [1, 1], [3, 1], [4, 1],
        [1, 2, 0.13], [3, 1], [1, 1], [0, 4]
      ],
      bajo: [MIS.bajo.fa, MIS.bajo.fa2, MIS.bajo.sib, MIS.bajo.cad, MIS.bajo.fa, MIS.bajo.fa3, MIS.bajo.sib2, MIS.bajo.cad].flat(),
      arpegio: [MIS.arpegio.fa, MIS.arpegio.fa, MIS.arpegio.sib, MIS.arpegio.solb, MIS.arpegio.fa, MIS.arpegio.fa, MIS.arpegio.sib, MIS.arpegio.solb].flat(),
      percusion: [...repetir("D.TD.T..", 7), "D.TD.TT."]
    },
    {
      notas: [
        [8, 3, 0.15], [9, 1], [8, 2], [6, 2],
        [5, 1, 0.14], [6, 1], [8, 2], [9, 2], [8, 2],
        [10, 2, 0.15], [9, 1], [8, 1], [6, 2], [5, 2],
        [6, 1, 0.14], [5, 1], [4, 1], [3, 1], [1, 2], [0, 2],
        [8, 3, 0.15], [9, 1], [8, 2], [6, 2],
        [5, 1, 0.14], [6, 1], [8, 2], [10, 2], [9, 2],
        [8, 1, 0.15], [6, 1], [5, 1], [4, 1], [3, 1], [1, 1], [3, 1], [5, 1],
        [4, 1, 0.14], [3, 1], [1, 1], [3, 1], [0, 4]
      ],
      bajo: [MIS.bajo.t, MIS.bajo.t2, MIS.bajo.sib3, MIS.bajo.cad4, MIS.bajo.t, MIS.bajo.t2, MIS.bajo.sib2, MIS.bajo.cad2].flat(),
      arpegio: [MIS.arpegio.fa, MIS.arpegio.fa, MIS.arpegio.sib, MIS.arpegio.solb, MIS.arpegio.fa, MIS.arpegio.fa, MIS.arpegio.sib, MIS.arpegio.solb].flat(),
      percusion: [...repetir("DsT.DsT.", 7), "D.TDTDTT"]
    },
    {
      notas: [
        [0, 1, 0.14], [0, 1], [1, 1], [3, 1], [4, 2], [3, 1], [1, 1],
        [5, 2, 0.13], [6, 1], [8, 1], [6, 2], [5, 1], [4, 1],
        [6, 1, 0.14], [5, 1], [4, 1], [3, 1], [4, 1], [5, 1], [6, 1], [8, 1],
        [9, 1, 0.14], [8, 1], [6, 1], [5, 1], [4, 1], [3, 1], [1, 1], [0, 1]
      ],
      bajo: [MIS.bajo.fa, MIS.bajo.fa3, MIS.bajo.sib2, MIS.bajo.cad].flat(),
      arpegio: [MIS.arpegio.fa, MIS.arpegio.fa, MIS.arpegio.sib, MIS.arpegio.solb].flat(),
      percusion: [...repetir("D.TD.T..", 3), "D.TDTTDD"]
    }
  ]
};

// Action (the challenges): the same mode, much faster, with malfuf rhythm,
// quarter-note bass and a high melody running on top.
const ACC = {
  bajo: {
    fa: [[-8, 2], [-3, 2], [-8, 2], [-3, 2]],
    faSib: [[-8, 2], [-3, 2], [-8, 2], [-4, 2]],
    sib: [[-4, 2], [-3, 2], [-4, 2], [-3, 2]],
    sibSolb: [[-4, 2], [-3, 2], [-4, 2], [-7, 2]],
    reLab: [[-2, 2], [-3, 2], [-5, 2], [-8, 2]],
    faSib2: [[-8, 2], [-3, 2], [-4, 2], [-8, 2]],
    sibRe: [[-4, 2], [-2, 2], [-8, 2], [-4, 2]],
    sibFa: [[-4, 2], [-8, 2], [-3, 2], [-8, 2]],
    oct1: [[-8, 2], [-5, 2], [-3, 2], [-4, 2]],
    oct2: [[-4, 2], [-3, 2], [-2, 2], [-3, 2]],
    oct3: [[-5, 2], [-4, 2], [-3, 2], [-2, 2]],
    labFa: [[-5, 2], [-8, 2], [-3, 2], [-8, 2]],
    sibFa2: [[-4, 2], [-3, 2], [-4, 2], [-8, 2]],
    solbFa: [[-7, 2], [-8, 2], [-4, 2], [-5, 2]]
  },
  arpegio: {
    fa: [[0, 1], [3, 1], [5, 1], [8, 1], [5, 1], [3, 1], [5, 1], [8, 1]],
    sib: [[4, 1], [6, 1], [8, 1], [6, 1], [4, 1], [6, 1], [8, 1], [6, 1]],
    faAlto: [[8, 1], [10, 1], [12, 1], [15, 1], [12, 1], [10, 1], [12, 1], [15, 1]],
    sibAlto: [[11, 1], [13, 1], [15, 1], [13, 1], [11, 1], [13, 1], [15, 1], [13, 1]]
  }
};

TEMAS.accion = {
  escala: "frigia",
  base: 11,
  tempo: 156,
  compas: 8,
  secciones: [
    {
      notas: [
        [8, 1, 0.14], [8, 1], [9, 1], [10, 1], [11, 2], [10, 1], [9, 1],
        [8, 1, 0.13], [10, 1], [11, 1], [12, 1], [13, 2], [12, 1], [11, 1],
        [10, 1, 0.14], [11, 1], [12, 1], [11, 1], [10, 1], [9, 1], [10, 1], [11, 1],
        [12, 1, 0.13], [13, 1], [12, 1], [11, 1], [10, 2], [8, 2],
        [8, 1, 0.14], [8, 1], [9, 1], [10, 1], [11, 2], [10, 1], [9, 1],
        [8, 1, 0.13], [10, 1], [11, 1], [12, 1], [13, 2], [15, 2],
        [13, 1, 0.14], [12, 1], [11, 1], [10, 1], [11, 1], [12, 1], [13, 1], [12, 1],
        [11, 1, 0.13], [10, 1], [9, 1], [10, 1], [8, 4]
      ],
      bajo: [ACC.bajo.fa, ACC.bajo.faSib, ACC.bajo.sibSolb, ACC.bajo.reLab, ACC.bajo.fa, ACC.bajo.faSib2, ACC.bajo.sibRe, ACC.bajo.sibFa].flat(),
      arpegio: [ACC.arpegio.fa, ACC.arpegio.fa, ACC.arpegio.sib, ACC.arpegio.fa, ACC.arpegio.fa, ACC.arpegio.fa, ACC.arpegio.sib, ACC.arpegio.fa].flat(),
      percusion: [...repetir("D.sT.sT.", 7), "D.sTTT.T"]
    },
    {
      notas: [
        [0, 1, 0.14], [0, 1], [3, 1], [3, 1], [5, 1], [5, 1], [4, 2],
        [4, 1, 0.13], [4, 1], [5, 1], [5, 1], [6, 2], [5, 2],
        [3, 1, 0.14], [4, 1], [5, 1], [6, 1], [5, 1], [4, 1], [3, 1], [2, 1],
        [3, 1, 0.13], [2, 1], [0, 2], [5, 2], [8, 2],
        [0, 1, 0.14], [0, 1], [3, 1], [3, 1], [5, 1], [5, 1], [4, 2],
        [4, 1, 0.13], [4, 1], [5, 1], [5, 1], [6, 2], [8, 2],
        [9, 1, 0.14], [8, 1], [6, 1], [5, 1], [4, 1], [3, 1], [1, 1], [3, 1],
        [4, 1, 0.13], [3, 1], [1, 1], [3, 1], [0, 4]
      ],
      bajo: [ACC.bajo.oct1, ACC.bajo.oct2, ACC.bajo.oct3, ACC.bajo.labFa, ACC.bajo.oct1, ACC.bajo.sibFa2, ACC.bajo.solbFa, ACC.bajo.sibFa].flat(),
      arpegio: [ACC.arpegio.faAlto, ACC.arpegio.sibAlto, ACC.arpegio.faAlto, ACC.arpegio.faAlto, ACC.arpegio.faAlto, ACC.arpegio.sibAlto, ACC.arpegio.faAlto, ACC.arpegio.faAlto].flat(),
      percusion: [...repetir("DsTsDsTs", 7), "DTDTDTDD"]
    }
  ]
};

export const TEMAS_DISPONIBLES = Object.keys(TEMAS);

// ---------- Score ----------
// A theme is compiled only once into a list of events ordered by beat.
// Each event: { p: start beat, d: beats it lasts, voice, layer, ... }.
// The "tension" and "maximo" layers only sound when the intensity rises.
const VOLUMENES = { melodia: 0.13, bajo: 0.14, arpegio: 0.055, bordon: 0.028 };
const TIPOS_GOLPE = { D: "grave", T: "tek", s: "riq", d: "suave", t: "tenso" };

function compilar(conf) {
  const eventos = [];
  const escala = conf.escala === "pentatonica" ? ESCALA_PENTATONICA : ESCALA_FRIGIA;
  const midi = (grado) => gradoAMidi(conf.base + grado, escala);
  const compas = conf.compas || 8;

  // Adds a layer of notes from the given beat and returns where it ends.
  const agregar = (lista, inicio, voz, capa, ajuste = {}) => {
    let p = inicio;
    for (const [grado, pulsos, volumen] of lista || []) {
      const vol = (volumen === undefined ? VOLUMENES[voz] : volumen) * (ajuste.volumen || 1);
      if (grado !== null && grado !== undefined && vol > 0) {
        eventos.push({ p, d: pulsos, voz, capa, midi: midi(grado) + (ajuste.semitonos || 0), vol });
      }
      p += pulsos;
    }
    return p;
  };

  let total = 0;
  if (conf.secciones) {
    let p = 0;
    for (const sec of conf.secciones) {
      const fin = agregar(sec.notas, p, "melodia", "base");
      agregar(sec.bajo, p, "bajo", "base");
      agregar(sec.arpegio, p, "arpegio", "base");
      agregar(sec.bordon, p, "bordon", "base");
      agregar(sec.quinta, p, "bordon", "base");
      const patrones = Array.isArray(sec.percusion) ? sec.percusion : [sec.percusion];
      const compases = Math.round((fin - p) / compas);
      for (let c = 0; c < compases; c++) {
        const patron = patrones[c % patrones.length] || "";
        for (let i = 0; i < patron.length && i < compas; i++) {
          const tipo = TIPOS_GOLPE[patron[i]];
          if (tipo) eventos.push({ p: p + c * compas + i, d: 1, voz: "percusion", capa: "base", tipo });
        }
      }
      p = fin;
    }
    total = p;
  } else {
    total = agregar(conf.notas, 0, "melodia", "base");
    // Counterpoint: a third below, softer, on the even degrees.
    if (conf.contracanto !== false) {
      let p = 0;
      for (const [grado, pulsos, volumen] of conf.notas) {
        if (grado !== null && volumen > 0 && grado % 2 === 0) {
          eventos.push({ p, d: pulsos, voz: "contracanto", capa: "base", midi: midi(grado - 2), vol: volumen * 0.5 });
        }
        p += pulsos;
      }
    }
    if (conf.percusion && conf.percusion.cada) {
      for (let p = conf.percusion.desde || 0; p < total; p += conf.percusion.cada) {
        eventos.push({ p, d: 1, voz: "percusion", capa: "base", tipo: conf.percusion.tipo });
      }
    }
  }

  // Pursuit layers: the melody one octave higher, a fast
  // arpeggio of tonic and fifth, and more percussion the closer they are.
  const tonica = midi(0);
  for (const e of eventos.filter((ev) => ev.voz === "melodia")) {
    eventos.push({ p: e.p, d: e.d, voz: "octava", capa: "tension", midi: e.midi + 12, vol: e.vol * 0.6 });
  }
  for (let p = 0; p < total; p++) {
    const par = p % 2 === 0;
    eventos.push({ p, d: 0.5, voz: "arpegioRapido", capa: "maximo", midi: par ? tonica : tonica + 12, vol: 0.05 });
    eventos.push({ p: p + 0.5, d: 0.5, voz: "arpegioRapido", capa: "maximo", midi: tonica + 7, vol: 0.04 });
    const golpeT = "t.T.t.T."[p % 8];
    if (golpeT !== ".") eventos.push({ p, d: 1, voz: "percusion", capa: "tension", tipo: TIPOS_GOLPE[golpeT] });
    eventos.push({ p, d: 1, voz: "percusion", capa: "maximo", tipo: par ? "riq" : "tek" });
  }

  eventos.sort((a, b) => a.p - b.p);
  return { eventos, total, pulso: 60 / conf.tempo / 2 };
}

const PARTITURAS = new Map();
// The score of a theme (it is exported for the tests).
export function partituraDe(tema) {
  if (!PARTITURAS.has(tema)) {
    const conf = TEMAS[tema];
    PARTITURAS.set(tema, conf ? compilar(conf) : null);
  }
  return PARTITURAS.get(tema);
}

// ---------- Environment engine ----------
// An environment combines: a looping music track, a bed of wind/dust
// and, optionally, animals that come and go.

// Game scene -> type of sound bed.
const TIPOS_PAIS = {
  ciudad1: "ciudad",
  ciudad3: "ciudad",
  ciudad4: "ciudad",
  desierto: "desierto",
  liahona: "desierto",
  valle: "valle",
  arbol: "valle",
  campamento: "valle",
  desiertoSur: "desierto",
  casaIsmael: "ciudad",
  vision: "valle",
  visionNefi: "valle",
  desiertoLiahona: "desierto",
  costa: "mar",
  travesia: "mar",
  santuario: "valle",
  montes: "valle",
  vina: "valle",
  islas: "mar",
  juicio: "valle"
};

// Map of chapter -> environment. It is chosen by the scene of the chapter.
export function ambienteDeCapitulo(capitulo) {
  switch (capitulo) {
    case 1:
      return { tema: "plaza", paisaje: "ciudad", animales: "palomas", hora: "dia" };
    case 2:
      return { tema: "arena", paisaje: "desierto", animales: "vibora", hora: "amanecer" };
    case 3:
      return { tema: "mision", paisaje: "ciudad", animales: "palomas", hora: "tarde" };
    case 4:
      return { tema: "tension", paisaje: "ciudad", animales: "ninguno", hora: "noche" };
    case 5:
      // The return to the valley: the camp theme, with the crickets of dusk.
      return { tema: "campamento", paisaje: "valle", animales: "grillos", hora: "ocaso" };
    case 6:
      // The Annals: a paused reading theme, in the valley in full daylight.
      return { tema: "anales", paisaje: "valle", animales: "grillos", hora: "dia" };
    case 7:
      // The journey to Ishmael's house: the southern desert, tense and with vipers.
      return { tema: "liahona", paisaje: "desierto", animales: "vibora", hora: "amanecer" };
    case 8:
      // The tree of life: first the darkness of the vision, then the light of the fruit.
      return { tema: "tinieblas", paisaje: "valle", animales: "ninguno", hora: "dia" };
    case 9:
      // The two plates: the same reading theme as the Annals.
      return { tema: "anales", paisaje: "valle", animales: "grillos", hora: "dia" };
    case 10:
      // The Messiah who is to come: the bright theme of the camp.
      return { tema: "campamento", paisaje: "valle", animales: "grillos", hora: "tarde" };
    case 11:
    case 12:
    case 13:
    case 14:
      // The vision of Nephi: a single theme for the four chapters.
      return { tema: "revelacion", paisaje: "valle", animales: "ninguno", hora: "dia" };
    case 15:
      // The olive tree and the olive branch: back at the tent, at dusk.
      return { tema: "valle", paisaje: "valle", animales: "grillos", hora: "tarde" };
    case 16:
      // The Liahona and the bow: the southern desert, with its tension.
      return { tema: "liahona", paisaje: "desierto", animales: "vibora", hora: "amanecer" };
    case 17:
      // The boat: the work pulse of the shipyard, with the sea in the background.
      return { tema: "astillero", paisaje: "mar", animales: "ninguno", hora: "dia" };
    case 18:
      // The crossing: the open sea.
      return { tema: "travesia", paisaje: "mar", animales: "ninguno", hora: "dia" };
    case 19:
      // The plates of the ministry and the prophecy of the Messiah: revelation theme.
      return { tema: "revelacion", paisaje: "valle", animales: "grillos", hora: "dia" };
    case 20:
      // The vineyard of the Lord and the redemption of Jacob: the fruit theme, warmer.
      return { tema: "fruto", paisaje: "valle", animales: "grillos", hora: "tarde" };
    case 21:
      // The islands of the sea: the tree theme, with the sea bed underneath.
      return { tema: "arbol", paisaje: "mar", animales: "palomas", hora: "amanecer" };
    case 22:
      // The meaning of the prophecies: the solemn theme of Jerusalem.
      return { tema: "jerusalen", paisaje: "valle", animales: "ninguno", hora: "atardecer" };
    default:
      return { tema: "valle", paisaje: "valle", animales: "grillos", hora: "dia" };
  }
}

// Profile of each landscape: how the continuous background sounds.
const PAISAJES = {
  ciudad: { filtro: 620, ganancia: 0.035, lfo: 0.07 },
  // The desert dust was too loud and drowned the music: it is halved.
  desierto: { filtro: 380, ganancia: 0.035, lfo: 0.11 },
  valle: { filtro: 300, ganancia: 0.045, lfo: 0.06 },
  // The sea: lower noise and more swaying, like the swell.
  mar: { filtro: 220, ganancia: 0.085, lfo: 0.14 }
};

// Animals: each one has its way of sounding and how often it appears.
const ANIMALES = {
  palomas: {
    cada: 7000,
    primer: 2500,
    sonido(ctx, destino, t0) {
      // Fluttering wings and a short coo.
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(0.05, t0 + 0.03);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.26);
      g.connect(destino);
      for (let i = 0; i < 5; i++) {
        const osc = ctx.createOscillator();
        osc.type = "sine";
        osc.frequency.setValueAtTime(380 + i * 22, t0);
        osc.frequency.exponentialRampToValueAtTime(190, t0 + 0.24);
        const og = ctx.createGain();
        og.gain.value = 0.16;
        osc.connect(og);
        og.connect(g);
        osc.start(t0);
        osc.stop(t0 + 0.28);
      }
    }
  },
  vibora: {
    cada: 12000,
    primer: 6000,
    sonido(ctx, destino, t0) {
      // Hiss: filtered noise that rises and falls quickly.
      const fuente = ctx.createBufferSource();
      fuente.buffer = ruidoBlanco(ctx, 1.1, 991);
      const filtro = ctx.createBiquadFilter();
      filtro.type = "bandpass";
      filtro.frequency.setValueAtTime(2400, t0);
      filtro.frequency.exponentialRampToValueAtTime(5200, t0 + 0.5);
      filtro.frequency.exponentialRampToValueAtTime(2600, t0 + 1.0);
      filtro.Q.value = 5;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(0.045, t0 + 0.15);
      g.gain.setValueAtTime(0.045, t0 + 0.8);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + 1.05);
      fuente.connect(filtro);
      filtro.connect(g);
      g.connect(destino);
      fuente.start(t0);
      fuente.stop(t0 + 1.1);
    }
  },
  grillos: {
    cada: 4200,
    primer: 1500,
    sonido(ctx, destino, t0) {
      // Chirp: fast, high trills.
      for (let i = 0; i < 4; i++) {
        const osc = ctx.createOscillator();
        osc.type = "square";
        osc.frequency.value = 4300 + i * 180;
        const g = ctx.createGain();
        const ini = t0 + i * 0.055;
        g.gain.setValueAtTime(0.0001, ini);
        g.gain.exponentialRampToValueAtTime(0.012, ini + 0.01);
        g.gain.exponentialRampToValueAtTime(0.0001, ini + 0.045);
        const filtro = ctx.createBiquadFilter();
        filtro.type = "bandpass";
        filtro.frequency.value = 4300;
        filtro.Q.value = 8;
        osc.connect(g);
        g.connect(filtro);
        filtro.connect(destino);
        osc.start(ini);
        osc.stop(ini + 0.05);
      }
    }
  },
  ninguno: { cada: 0, primer: 1e9, sonido() {} }
};

// Percussion: bass drum, soft tambourine, "tek" and rattles.
const GOLPES = {
  grave: { f: 78, dur: 0.42, vol: 0.075 },
  suave: { f: 132, dur: 0.22, vol: 0.035 },
  tenso: { f: 62, dur: 0.34, vol: 0.085 },
  // The tambourine "tek": a short, sharp hit, with a bit of noise.
  tek: { f: 330, dur: 0.1, vol: 0.03, ruido: 0.05, filtro: 2600 },
  // The rattles: noise only, very brief.
  riq: { f: 0, dur: 0.06, vol: 0, ruido: 0.022, filtro: 6500 }
};

function golpe(ctx, destino, cuando, tipo, bufferRuido) {
  const config = GOLPES[tipo] || { f: 80, dur: 0.3, vol: 0.05 };
  if (config.vol > 0) {
    const osc = ctx.createOscillator();
    osc.type = "sine";
    const barrido = Math.min(0.12, config.dur * 0.5);
    osc.frequency.setValueAtTime(config.f * 1.7, cuando);
    osc.frequency.exponentialRampToValueAtTime(config.f, cuando + barrido);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, cuando);
    g.gain.exponentialRampToValueAtTime(config.vol, cuando + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, cuando + config.dur);
    osc.connect(g);
    g.connect(destino);
    osc.start(cuando);
    osc.stop(cuando + config.dur + 0.05);
  }
  if (config.ruido && bufferRuido) {
    const fuente = ctx.createBufferSource();
    fuente.buffer = bufferRuido;
    const filtro = ctx.createBiquadFilter();
    filtro.type = "bandpass";
    filtro.frequency.value = config.filtro;
    filtro.Q.value = 1.4;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, cuando);
    g.gain.exponentialRampToValueAtTime(config.ruido, cuando + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, cuando + config.dur);
    fuente.connect(filtro);
    filtro.connect(g);
    g.connect(destino);
    fuente.start(cuando, (cuando * 7.31) % 0.12);
    fuente.stop(cuando + config.dur + 0.02);
  }
}

export function crearAmbientes(ctx, maestro) {
  let actual = null;
  let ambienteBase = null;
  let temaEvento = null;
  let temaSonando = null;
  let ultimoError = null;
  let temporizadores = [];
  let temporizadorMusica = null;
  let ultimoAjuste = null;
  let MusicaGanancia = null;
  let PaisajeGanancia = null;
  let animalGanancia = null;
  let nivelObjetivo = 0;
  let nivelActual = 0;
  let ruidoPercusion = null;

  // --- Voices of the music ---
  // A sustained note: attack, plateau and fall.
  function notaSostenida(destino, t, dur, hz, vol, onda, ataque, meseta) {
    const osc = ctx.createOscillator();
    osc.type = onda;
    osc.frequency.value = hz;
    const g = ctx.createGain();
    const a = Math.min(ataque, dur * 0.3);
    const m = Math.max(a + 0.005, dur * meseta);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + a);
    g.gain.setValueAtTime(vol, t + m);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g);
    g.connect(destino);
    osc.start(t);
    osc.stop(t + dur + 0.05);
  }

  // A note that fades out little by little from the attack.
  function notaDecay(destino, t, dur, hz, vol, onda, ataque) {
    const osc = ctx.createOscillator();
    osc.type = onda;
    osc.frequency.value = hz;
    const g = ctx.createGain();
    const a = Math.min(ataque, dur * 0.5);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g);
    g.connect(destino);
    osc.start(t);
    osc.stop(t + dur + 0.05);
  }

  // A dotted note: very short attack and quick fall.
  function notaPunteada(destino, t, dur, hz, vol) {
    const osc = ctx.createOscillator();
    osc.type = "triangle";
    osc.frequency.value = hz;
    const g = ctx.createGain();
    const d = Math.max(0.04, Math.min(dur, 0.3));
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    osc.connect(g);
    g.connect(destino);
    osc.start(t);
    osc.stop(t + d + 0.03);
  }

  function tocar(ev, t, pulso) {
    const m = MusicaGanancia;
    const destino = ev.capa === "tension" ? m.tension : ev.capa === "maximo" ? m.maximo : m.bus;
    if (ev.voz === "percusion") {
      golpe(ctx, destino, t, ev.tipo, ruidoPercusion);
      return;
    }
    const dur = Math.max(0.08, ev.d * pulso);
    const hz = midiAHz(ev.midi);
    if (ev.voz === "melodia") {
      notaSostenida(destino, t, dur, hz, ev.vol * 0.85, "triangle", 0.05, 0.65);
    } else if (ev.voz === "octava") {
      notaSostenida(destino, t, dur, hz, ev.vol, "triangle", 0.04, 0.65);
      // A sawtooth, very low, so that the melody sounds more tense.
      const filtro = ctx.createBiquadFilter();
      filtro.type = "lowpass";
      filtro.frequency.value = 2200;
      filtro.connect(destino);
      notaSostenida(filtro, t, dur, hz, ev.vol * 0.25, "sawtooth", 0.04, 0.65);
    } else if (ev.voz === "contracanto") {
      notaDecay(destino, t, dur, hz, ev.vol, "sine", 0.06);
    } else if (ev.voz === "bajo") {
      notaDecay(destino, t, dur, hz, ev.vol, "triangle", 0.02);
    } else if (ev.voz === "bordon") {
      notaSostenida(destino, t, dur, hz, ev.vol, "triangle", 0.35, 0.75);
    } else if (ev.voz === "arpegio") {
      notaPunteada(destino, t, dur, hz, ev.vol);
      notaPunteada(destino, t, dur, hz * 1.004, ev.vol * 0.6);
    } else if (ev.voz === "arpegioRapido") {
      notaPunteada(destino, t, dur, hz, ev.vol);
    }
  }

  // --- Music ---
  function pararMusica(rapido = false) {
    if (temporizadorMusica !== null) {
      clearTimeout(temporizadorMusica);
      temporizadorMusica = null;
    }
    const viejo = MusicaGanancia;
    MusicaGanancia = null;
    temaSonando = null;
    if (!viejo) return;
    const tc = rapido ? 0.12 : 0.6;
    try {
      viejo.gain.setTargetAtTime(0, ctx.currentTime, tc);
    } catch (e) {
      /* nothing */
    }
    // What is already scheduled keeps playing while it fades: afterwards it is disconnected.
    setTimeout(() => {
      try {
        viejo.disconnect();
      } catch (e) {
        /* nothing */
      }
    }, tc * 7000);
  }

  function aplicarIntensidad() {
    const m = MusicaGanancia;
    if (!m) return;
    const ahora = ctx.currentTime;
    const n = nivelObjetivo;
    try {
      m.nivel.gain.setTargetAtTime(1 + 0.2 * n, ahora, 0.2);
      m.tension.gain.setTargetAtTime(n, ahora, 0.12);
      m.maximo.gain.setTargetAtTime(Math.max(0, (n - 0.6) / 0.4), ahora, 0.12);
    } catch (e) {
      /* nothing */
    }
  }

  function iniciarMusica(tema, rapido) {
    const partitura = partituraDe(tema);
    if (!partitura || !partitura.eventos.length) return;
    const ahora = ctx.currentTime;
    if (!ruidoPercusion) ruidoPercusion = ruidoBlanco(ctx, 0.2, 777);

    // One bus per layer: the melody and the accompaniment, the tension (melody
    // one octave up and percussion) and the maximo (fast arpeggio).
    const ganancia = ctx.createGain();
    ganancia.gain.value = 0;
    ganancia.connect(maestro);
    const nivel = ctx.createGain();
    nivel.connect(ganancia);
    const bus = ctx.createGain();
    bus.connect(nivel);
    const tension = ctx.createGain();
    tension.gain.value = 0;
    tension.connect(nivel);
    const maximo = ctx.createGain();
    maximo.gain.value = 0;
    maximo.connect(nivel);
    ganancia.nivel = nivel;
    ganancia.bus = bus;
    ganancia.tension = tension;
    ganancia.maximo = maximo;
    MusicaGanancia = ganancia;
    temaSonando = tema;

    // Soft entrance: quicker when it is action music.
    ganancia.gain.setTargetAtTime(rapido ? 0.55 : 0.5, ahora, rapido ? 0.08 : 0.7);

    let indice = 0;
    let pBase = 0;
    let tBase = ahora + 0.1;
    const ventana = 0.4;

    // Does this layer sound? The pursuit ones are only scheduled if there is danger.
    const suena = (ev) => {
      if (ev.capa === "tension") return nivelObjetivo > 0 || nivelActual > 0.02;
      if (ev.capa === "maximo") return nivelObjetivo > 0.6 || nivelActual > 0.62;
      return true;
    };

    // Schedules what falls in the next 0.4 s and looks again in 80 ms.
    function programar() {
      if (MusicaGanancia !== ganancia) return;
      try {
        const ahora = ctx.currentTime;
        // The intensity is smoothed out: the chase does not jump in tempo.
        nivelActual += (nivelObjetivo - nivelActual) * 0.3;
        const pulso = partitura.pulso / (1 + 0.12 * nivelActual);
        while (indice < partitura.eventos.length) {
          const ev = partitura.eventos[indice];
          const t = tBase + (ev.p - pBase) * pulso;
          if (t > ahora + ventana) break;
          // If the timer arrives late, what has already passed is not piled up.
          if (t >= ahora - 0.02 && suena(ev)) tocar(ev, Math.max(t, ahora + 0.005), pulso);
          tBase = t;
          pBase = ev.p;
          indice++;
        }
        if (indice >= partitura.eventos.length) {
          indice = 0;
          pBase -= partitura.total;
        }
      } catch (e) {
        // A failure while scheduling must not repeat every 80 ms: the music is stopped.
        ultimoError = "music: " + (e && e.message ? e.message : String(e));
        pararMusica();
        return;
      }
      temporizadorMusica = setTimeout(programar, 80);
    }

    aplicarIntensidad();
    programar();
  }

  // Sets the theme that is due: the one of the event (the challenges) or of the chapter.
  function ponerMusica() {
    const tema = temaEvento || (ambienteBase && ambienteBase.tema) || null;
    if (tema === temaSonando) return;
    pararMusica(!!temaEvento);
    if (tema) iniciarMusica(tema, !!temaEvento);
  }

  // --- Landscape and animals ---
  function pararPaisaje() {
    const viejo = PaisajeGanancia;
    PaisajeGanancia = null;
    for (const t of temporizadores) clearTimeout(t);
    temporizadores = [];
    if (!viejo) return;
    try {
      viejo.gain.setTargetAtTime(0, ctx.currentTime, 0.8);
    } catch (e) {
      /* nothing */
    }
    // The looping noise and its sway stop when they can no longer be heard.
    setTimeout(() => {
      try {
        viejo.fuente.stop();
        viejo.lfo.stop();
        viejo.disconnect();
      } catch (e) {
        /* nothing */
      }
    }, 4800);
  }

  function pararAnimales() {
    const viejo = animalGanancia;
    animalGanancia = null;
    if (!viejo) return;
    try {
      viejo.gain.setTargetAtTime(0, ctx.currentTime, 0.4);
    } catch (e) {
      /* nothing */
    }
    setTimeout(() => {
      try {
        viejo.disconnect();
      } catch (e) {
        /* nothing */
      }
    }, 2400);
  }

  function iniciarPaisaje(tipo) {
    const conf = PAISAJES[tipo] || PAISAJES.valle;
    const ganancia = ctx.createGain();
    ganancia.gain.value = 0;
    ganancia.connect(maestro);

    const fuente = ctx.createBufferSource();
    fuente.buffer = ruidoBlanco(ctx, 4, 4242);
    fuente.loop = true;
    const filtro = ctx.createBiquadFilter();
    filtro.type = "bandpass";
    filtro.frequency.value = conf.filtro;
    filtro.Q.value = 0.55;
    const volumen = ctx.createGain();
    volumen.gain.value = conf.ganancia;
    const lfo = ctx.createOscillator();
    lfo.frequency.value = conf.lfo;
    const lfoGanancia = ctx.createGain();
    lfoGanancia.gain.value = conf.ganancia * 0.55;
    lfo.connect(lfoGanancia);
    lfoGanancia.connect(volumen.gain);
    fuente.connect(filtro);
    filtro.connect(volumen);
    volumen.connect(ganancia);
    ganancia.gain.setTargetAtTime(1, ctx.currentTime, 0.8);
    fuente.start();
    lfo.start();
    ganancia.fuente = fuente;
    ganancia.lfo = lfo;
    ganancia.filtro = filtro;
    PaisajeGanancia = ganancia;
  }

  function iniciarAnimales(tipo) {
    const animal = ANIMALES[tipo];
    if (!animal || !animal.cada) return;
    const ganancia = ctx.createGain();
    ganancia.gain.value = 1;
    ganancia.connect(maestro);
    animalGanancia = ganancia;

    function programar() {
      const id = setTimeout(() => {
        if (animalGanancia !== ganancia) return;
        try {
          animal.sonido(ctx, ganancia, ctx.currentTime + 0.05);
        } catch (e) {
          /* no sound */
        }
        programar();
      }, animal.primer + Math.random() * animal.cada);
      temporizadores.push(id);
    }
    programar();
  }

  return {
    get actual() {
      return actual;
    },
    get error() {
      return ultimoError;
    },
    // Adjusts only the sound bed (wind/dust) according to the hour and the scene,
    // and reloads the animals if the place changes.
    ajustar(hora, escena) {
      if (!actual) return;
      const clave = (hora || "dia") + "|" + (escena || "");
      if (clave === ultimoAjuste) return;
      ultimoAjuste = clave;
      // The sound bed depends on the type of place, not on the name of the scene.
      const tipo = TIPOS_PAIS[escena] || "valle";
      pararPaisaje();
      try {
        iniciarPaisaje(tipo);
      } catch (e) {
        /* no landscape */
      }
    },
    cambiar(ambiente) {
      if (!ambiente) return;
      if (
        ambienteBase &&
        ambienteBase.tema === ambiente.tema &&
        ambienteBase.paisaje === ambiente.paisaje &&
        ambienteBase.animales === ambiente.animales
      ) {
        return;
      }
      ambienteBase = ambiente;
      actual = ambiente;
      pararPaisaje();
      pararAnimales();
      try {
        ponerMusica();
        iniciarPaisaje(ambiente.paisaje);
        iniciarAnimales(ambiente.animales);
      } catch (e) {
        actual = null;
        ambienteBase = null;
        ultimoError = (e && e.message ? e.message : String(e)) + " | " + (e && e.stack ? e.stack.split("\n").slice(0, 3).join(" ") : "");
      }
    },
    // Replaces the music of the chapter with that of an event (the challenges) and
    // returns it afterwards. With null the chapter music comes back.
    evento(tema) {
      const nuevo = tema || null;
      if (nuevo === temaEvento) return;
      temaEvento = nuevo;
      if (!ambienteBase) return;
      try {
        ponerMusica();
      } catch (e) {
        ultimoError = e && e.message ? e.message : String(e);
      }
    },
    // Intensity of the melody, from 0 (calm) to 1 (danger): more volume,
    // the melody one octave up, more percussion, fast arpeggio and a slightly
    // faster tempo the closer those pursuing Nephi are.
    intensidad(nivel) {
      const n = Math.max(0, Math.min(1, Number(nivel) || 0));
      if (Math.abs(n - nivelObjetivo) < 0.01) return;
      nivelObjetivo = n;
      aplicarIntensidad();
    },
    silenciar() {
      pararMusica();
      pararPaisaje();
      pararAnimales();
      actual = null;
      ambienteBase = null;
    },
    detener() {
      this.silenciar();
    }
  };
}
