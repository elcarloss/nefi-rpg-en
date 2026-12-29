// Game script: chapters, steps and dialogues. Lines with "v" cite the text
// exact wording of 1 Nephi (resolved from data/verses.js).
// Those who board the boat when the voice of the Lord comes (1 Nephi 18:5-6):
// the whole family, Ishmael's sons with their mother, Zoram and the little ones.
// Until that moment no one is on board.
export const ABARCAN = [
  "lehi", "saria", "laman", "lemuel", "sam", "zoram",
  "jacob", "jose", "hijaLehi1", "hijaLehi2",
  "esposaNefi", "esposaLaman", "esposaLemuel", "esposaSam", "esposaZoram",
  "ismaelHijo", "ismaelEsposa", "ismaelHija1", "ismaelHija2"
];

export const OBJETOS = {
  bienes: "Gold, silver and precious objects",
  espada: "Laban's sword",
  ropas: "Laban's clothing",
  planchas: "Brass plates",
  liahona: "Liahona",
  arco: "Wooden bow",
  barco: "Boat"
};

export const CAPITULOS = [
  {
    id: 1,
    titulo: "Jerusalem",
    cita: "1 Nephi 1",
    escena: "ciudad1",
    ambiente: "dia",
    inicio: { x: -4, z: -22, yaw: 0 },
    intro:
      "Nephi, the youngest of four brothers, looks for his father, who has gone out to pray. In Jerusalem many prophets announce that the city will be destroyed if the people do not repent.",
    pasos: [
      {
        id: "vision",
        objetivo: "Find your father: he went out to pray outside the city, toward the south of the gate.",
        guia: { zona: "roca" },
        eventos: [{ tipo: "zona", id: "roca", dialogo: "c1_vision" }]
      },
      {
        id: "predica",
        objetivo: "Accompany your father to the square, north of the gate.",
        guia: { zona: "plaza" },
        mover: { lehi: { x: 0, z: -33, via: [[3, -8], [0, -26]] } },
        eventos: [{ tipo: "zona", id: "plaza", dialogo: "c1_predica", esperar: "lehi" }],
        // The step does not end until you overcome the challenge: the crowd wants
        // to stone Lehi and Nephi has to step in front of him.
        reto: {
          id: "apedrear",
          tipo: "proteger",
          intro: "c1_apedrear",
          exito: "c1_apedrear_exito",
          fallo: "c1_apedrear_fallo",
          texto: "* The crowd throws stones at your father.\n* Step between the stones and Lehi.",
          textoExito: "* The stones stop falling. Lehi is safe!",
          textoFallo: "* The stones reach Lehi.",
          duracion: 24,
          vida: 6,
          ritmo: 1.2,
          ritmoMin: 0.7,
          velocidad: 62,
          velocidadMax: 92
        }
      },
      {
        id: "mercader",
        objetivo: "A merchant offers you money to stay in the city. Listen to him.",
        guia: { npc: "mercader" },
        mover: { mercader: { x: 3, z: -34, yaw: 2.6 } },
        eventos: [{ tipo: "hablar", id: "mercader", dialogo: "c1_mercader" }]
      },
      {
        id: "sueno",
        objetivo: "Speak with your father in the square.",
        guia: { npc: "lehi" },
        eventos: [{ tipo: "hablar", id: "lehi", dialogo: "c1_sueno" }]
      },
      {
        id: "familia",
        objetivo: "Gather your family: speak with your mother and your three brothers.",
        guia: { zona: "casaLehi" },
        requeridos: 4,
        eventos: [
          { tipo: "hablar", id: "saria", dialogo: "c1_saria" },
          { tipo: "hablar", id: "laman", dialogo: "c1_laman" },
          { tipo: "hablar", id: "lemuel", dialogo: "c1_lemuel" },
          { tipo: "hablar", id: "sam", dialogo: "c1_sam" }
        ]
      },
      {
        id: "salida",
        objetivo: "Leave the city with your family through the south gate.",
        guia: { zona: "puerta" },
        eventos: [{ tipo: "zona", id: "puerta", dialogo: "c1_salida" }, { tipo: "objeto", id: "monedas", dialogo: "c1_objeto" }],
        // The hidden object: you must find it to be able to continue.
        objeto: { id: "monedas", x: -7.5, z: 0.9, dialogo: "c1_objeto" }
        // The final vision is no longer a minigame: when you cross the south
        // gate, Lehi's vision returns and the chapter closes with it, which
        // is what the text says.
      }
    ]
  },
  {
    id: 2,
    titulo: "The wilderness and the valley of Lemuel",
    cita: "1 Nephi 2 and 3:1-8",
    escena: "desierto",
    ambiente: "amanecer",
    inicio: { x: 0, z: -88, yaw: 0 },
    intro:
      "The Lord has commanded Lehi to go out into the wilderness with his family. They have left behind the house, the land of their inheritance, the gold and the silver. Nephi walks beside his parents and his brothers, near the shores of the Red Sea.",
    pasos: [
      {
        id: "dia2",
        objetivo: "Walk with your family southward, beside the Red Sea.",
        guia: { zona: "dia2" },
        seguir: ["lehi", "saria", "sam", "lemuel", "laman"],
        dia: "First day",
        eventos: [{ tipo: "zona", id: "dia2", dialogo: "c2_dia2" }]
      },
      {
        id: "dia3",
        objetivo: "Keep going south: the third day of travel is near.",
        guia: { zona: "dia3" },
        seguir: ["lehi", "saria", "sam", "lemuel", "laman"],
        ambiente: "dia",
        dia: "Second day",
        eventos: [{ tipo: "zona", id: "dia3", dialogo: "c2_dia3" }]
      },
      {
        id: "llegada",
        objetivo: "Arrive at the valley where you will camp.",
        guia: { zona: "llegada" },
        seguir: ["lehi", "saria", "sam", "lemuel", "laman"],
        ambiente: "atardecer",
        dia: "Third day",
        eventos: [{ tipo: "zona", id: "llegada", dialogo: "c2_llegada" }]
      },
      {
        id: "altar",
        escena: "valle",
        ambiente: "atardecer",
        objetivo: "Your father has raised an altar of stones. Go to it.",
        guia: { zona: "altar" },
        eventos: [{ tipo: "zona", id: "altar", dialogo: "c2_altar" }]
      },
      {
        id: "rio",
        objetivo: "Your father is by the river. Listen to him.",
        guia: { zona: "rio" },
        mover: { lehi: { x: -6.5, z: -8.4, yaw: 0.2 } },
        eventos: [{ tipo: "zona", id: "rio", dialogo: "c2_rio", esperar: "lehi" }]
      },
      {
        id: "poder",
        escena: "tienda",
        objetivo: "Your father wants to speak to all his sons. Meet with him in the tent.",
        guia: { npc: "lehi" },
        eventos: [{ tipo: "hablar", id: "lehi", dialogo: "c2_poder" }]
      },
      {
        id: "sam",
        escena: "valle",
        objetivo: "Speak with Sam, your brother.",
        guia: { npc: "sam" },
        eventos: [{ tipo: "hablar", id: "sam", dialogo: "c2_sam" }]
      },
      {
        id: "orar",
        objetivo: "Cry unto the Lord beside the altar.",
        guia: { zona: "altar" },
        eventos: [{ tipo: "zona", id: "altar", dialogo: "c2_senor" }, { tipo: "objeto", id: "semillas", dialogo: "c2_objeto" }],
        // The hidden object: you must find it to be able to continue.
        objeto: { id: "semillas", x: 7.5, z: -11.5, dialogo: "c2_objeto" }
      },
      {
        id: "sueno",
        objetivo: "Return to your father's tent: he has something to tell you.",
        guia: { npc: "lehi" },
        eventos: [{ tipo: "hablar", id: "lehi", dialogo: "c2_sueno" }]
      }
    ]
  },
  {
    id: 3,
    titulo: "The brass plates",
    cita: "1 Nephi 3",
    escena: "ciudad3",
    ambiente: "tarde",
    inicio: { x: 15, z: -2, yaw: -2.14 },
    intro:
      "The Lord has commanded the sons of Lehi to return to Jerusalem and bring the records that Laban keeps: the records of the Jews and the genealogy of their ancestors, engraved upon brass plates.",
    pasos: [
      {
        id: "deliberar",
        objetivo: "Meet with your brothers, outside the south gate.",
        guia: { zona: "reunion" },
        eventos: [{ tipo: "zona", id: "reunion", dialogo: "c3_deliberar" }]
      },
      {
        id: "suertes",
        objetivo: "Cast lots with your brothers to see who will go to Laban's house.",
        guia: { npc: "laman" },
        eventos: [{ tipo: "hablar", id: "laman", dialogo: "c3_suertes" }]
      },
      {
        id: "amenaza",
        objetivo: "Wait for Laman in front of Laban's house.",
        guia: { zona: "frenteLaban" },
        mover: { laman: { x: 30, z: -41, via: [[3, -9], [0, -30], [29, -34]] } },
        eventos: [{ tipo: "zona", id: "frenteLaban", dialogo: "c3_amenaza", esperar: "laman" }]
      },
      {
        id: "persuadir",
        objetivo: "Your brothers want to return to the wilderness. Speak with Laman.",
        guia: { npc: "laman" },
        mover: { laman: { x: 8, z: -6.5, via: [[29, -34], [0, -30], [3, -9]] } },
        eventos: [{ tipo: "hablar", id: "laman", dialogo: "c3_persuadir" }]
      },
      {
        id: "ofrecer",
        objetivo: "Return to Laban's house with the gold, the silver and the precious objects.",
        guia: { zona: "puertaLaban" },
        eventos: [{ tipo: "zona", id: "puertaLaban", dialogo: "c3_codicia" }]
      },
      {
        id: "huir",
        objetivo: "Flee from Laban's servants and hide in the cleft of the rock!",
        guia: { zona: "oquedad" },
        persecucion: {
          siervos: ["siervo1", "siervo2"],
          ruta: [[30, -36], [30, -30], [4, -30], [0, -14], [0, -6], [-10, 12], [-24, 32]],
          velocidad: 5.0,
          espera: 2.5
        },
        eventos: [{ tipo: "zona", id: "oquedad", dialogo: "c3_oquedad" }, { tipo: "objeto", id: "llave", dialogo: "c3_objeto" }],
        // The hidden object: you must find it to be able to continue.
        objeto: { id: "llave", x: -21.1, z: 50.0, dialogo: "c3_objeto" },
        // The challenge begins when the step starts: the servants come out after you
        // and you must dodge what they throw before running toward the rock.
        reto: {
          id: "huir",
          tipo: "esquivar",
          variante: "persecucion",
          alInicio: true,
          intro: "c3_huir",
          exito: "c3_huir_exito",
          fallo: "c3_huir_fallo",
          texto: "* Laban's servants are chasing you.\n* Dodge the stones and do not stop.",
          textoExito: "* The servants fall behind for a moment!",
          textoFallo: "* Laban's servants have caught up with you.",
          etiquetaVida: "Breath",
          etiquetaTiempo: "Path",
          // Measured with simulated players: the one who does not move always loses,
          // the one who presses the keys at random loses most of the time, and the one
          // who moves aside the stone that reaches them first wins.
          duracion: 20,
          vida: 3,
          ritmo: 1.0,
          ritmoMin: 0.6,
          velocidad: 80,
          velocidadMax: 115
        }
      },
      {
        id: "angel",
        objetivo: "Your brothers are angry with you. Listen to them.",
        guia: { npc: "laman" },
        mover: {
          laman: { x: -27.8, z: 44.6, yaw: -1.6 },
          lemuel: { x: -32.2, z: 44.6, yaw: 1.6 },
          sam: { x: -30, z: 45.4, yaw: 3.14 }
        },
        eventos: [{ tipo: "hablar", id: "laman", dialogo: "c3_angel" }]
      },
      {
        id: "subamos",
        objetivo: "Speak with Sam before returning to the city.",
        guia: { npc: "sam" },
        eventos: [{ tipo: "hablar", id: "sam", dialogo: "c3_subamos" }]
      }
    ]
  },
  {
    id: 4,
    titulo: "Laban's house",
    cita: "1 Nephi 4",
    escena: "ciudad4",
    ambiente: "noche",
    inicio: { x: 6, z: -3, yaw: 3.14 },
    intro:
      "Nephi's brothers have hidden outside the wall. Nephi enters the city at night, guided by the Spirit, not knowing beforehand what he will have to do.",
    pasos: [
      {
        id: "espiritu",
        objetivo: "Follow the light of the Spirit to Laban's house.",
        guia: { zona: "casaLaban" },
        orbe: [[4, -6], [0, -15], [0, -28], [14, -33], [25, -38]],
        eventos: [{ tipo: "zona", id: "casaLaban", dialogo: "c4_laban" }]
      },
      {
        id: "decision",
        objetivo: "The Spirit speaks to you. Go near Laban and listen.",
        guia: { npc: "laban" },
        eventos: [{ tipo: "hablar", id: "laban", dialogo: "c4_espiritu" }]
      },
      {
        id: "tesoro",
        objetivo: "Go to Laban's treasury and ask his servant for the records.",
        guia: { npc: "zoram" },
        // Zoram comes out to meet you when you arrive for the plates: until then,
        // in Laban's house, you were alone.
        mostrar: ["zoram"],
        eventos: [{ tipo: "hablar", id: "zoram", dialogo: "c4_zoram1" }]
      },
      {
        id: "salir",
        objetivo: "Leave the city and go where your brothers are.",
        guia: { zona: "hermanos" },
        seguir: ["zoram"],
        eventos: [{ tipo: "zona", id: "hermanos", dialogo: "c4_hermanos" }, { tipo: "objeto", id: "espada", dialogo: "c4_objeto" }],
        // The hidden object: you must find it to be able to continue.
        objeto: { id: "espada", x: 4.1, z: -5.4, dialogo: "c4_objeto" }
      },
      {
        id: "zoram",
        objetivo: "Speak with Zoram, Laban's servant.",
        guia: { npc: "zoram" },
        eventos: [{ tipo: "hablar", id: "zoram", dialogo: "c4_zoram2" }]
      }
    ]
  },
  {
    id: 5,
    titulo: "The return to the valley",
    cita: "1 Nephi 5",
    escena: "campamento",
    ambiente: "ocaso",
    inicio: { x: 0, z: -44, yaw: 0 },
    intro:
      "Nephi and his brothers return to the wilderness with the brass plates and with Zoram, Laban's servant. His father and his mother await them in the valley.",
    pasos: [
      {
        id: "llegada",
        objetivo: "Return to your father's tent with your brothers and with Zoram.",
        guia: { zona: "tienda" },
        mover: {
          sam: { x: -1.5, z: -44, yaw: 0 },
          zoram: { x: 1.5, z: -45, yaw: 0 },
          lemuel: { x: -2.5, z: -46, yaw: 0 },
          laman: { x: 2.5, z: -47, yaw: 0 }
        },
        seguir: ["sam", "zoram", "lemuel", "laman"],
        eventos: [{ tipo: "zona", id: "tienda", dialogo: "c5_llegada" }]
      },
      {
        id: "saria",
        objetivo: "Speak with your mother: she has given you the freedom to return from the sea.",
        guia: { npc: "saria" },
        eventos: [{ tipo: "hablar", id: "saria", dialogo: "c5_saria" }]
      },
      {
        id: "consuelo",
        objetivo: "Speak with your father.",
        guia: { npc: "lehi" },
        eventos: [{ tipo: "hablar", id: "lehi", dialogo: "c5_consuelo" }]
      },
      {
        ambiente: "tarde",
        id: "planchas",
        objetivo: "Gather at the altar: your father will read the brass plates.",
        guia: { zona: "altar" },
        eventos: [{ tipo: "zona", id: "altar", dialogo: "c5_planchas" }]
      },
      {
        ambiente: "ocaso",
        id: "huerto",
        objetivo: "Your father has prepared a garden with seeds of every kind. Go and see it.",
        guia: { zona: "arboles" },
        eventos: [{ tipo: "zona", id: "arboles", dialogo: "c5_huerto" }, { tipo: "objeto", id: "semillas_todas", dialogo: "c5_objeto" }],
        // The hidden object: you must find it to be able to continue.
        objeto: { id: "semillas_todas", x: 22, z: -12, dialogo: "c5_objeto" },
        // The seeds go one by one in each little pile.
        labor: { tipo: "sembrar", intro: "c5_sembrar", exito: "c5_sembrar_exito", fallo: "c5_sembrar_fallo" }
      },
      {
        id: "cierre",
        objetivo: "Speak with your father before it grows dark.",
        guia: { npc: "lehi" },
        eventos: [{ tipo: "hablar", id: "lehi", dialogo: "c5_cierre" }]
      }
    ]
  },
  {
    id: 6,
    titulo: "The records and the promise",
    cita: "1 Nephi 6",
    escena: "campamento",
    ambiente: "dia",
    inicio: { x: 0, z: -44, yaw: 0 },
    intro:
      "Lehi has finished writing his history on the brass plates. Before closing the records, he explains why he wrote them: not to recount his own glory, but to bring people to the God of Abraham, of Isaac, and of Jacob.",
    pasos: [
      {
        id: "proposito",
        escena: "tienda",
        objetivo: "Listen to your father while he explains the purpose of his records.",
        guia: { npc: "lehi" },
        // Zoram has been with the family since chapter 5.
        mostrar: ["zoram"],
        eventos: [{ tipo: "hablar", id: "lehi", dialogo: "c6_proposito" }]
      },
      {
        ambiente: "amanecer",
        id: "mandato",
        objetivo: "Your father asks you to sit down and listen to his words.",
        guia: { npc: "lehi" },
        mostrar: ["zoram"],
        eventos: [{ tipo: "hablar", id: "lehi", dialogo: "c6_mandato" }]
      },
      {
        id: "genealogia",
        objetivo: "Your father has spoken of his ancestors: the plans of the Lord do not fail. Ask him about the promise.",
        guia: { npc: "lehi" },
        mostrar: ["zoram"],
        eventos: [{ tipo: "hablar", id: "lehi", dialogo: "c6_genealogia" }]
      },
      {
        ambiente: "dia",
        id: "escritura",
        escena: "campamento",
        objetivo: "Your father asks you to write and to read aloud what you have written.",
        guia: { zona: "altar" },
        eventos: [{ tipo: "zona", id: "altar", dialogo: "c6_escritura" }, { tipo: "objeto", id: "punzon", dialogo: "c6_objeto" }],
        // The hidden object: you must find it to be able to continue.
        objeto: { id: "punzon", x: -0.2, z: 2.0, dialogo: "c6_objeto" }
      },
      {
        id: "silencio",
        escena: "tienda",
        objetivo: "The records are complete. Speak with your father one last time.",
        guia: { npc: "lehi" },
        mostrar: ["zoram"],
        eventos: [{ tipo: "hablar", id: "lehi", dialogo: "c6_silencio" }]
      }
    ]
  },
  {
    id: 7,
    titulo: "The journey to Ishmael's house",
    cita: "1 Nephi 7",
    escena: "campamento",
    ambiente: "amanecer",
    inicio: { x: 0, z: -44, yaw: 0 },
    intro:
      "The Lord has spoken to your father: it is not wise to take the family alone into the wilderness; his sons must take wives to raise up a posterity. And to you, Nephi, He commands you to return to Jerusalem and bring Ishmael and his family there.",
    pasos: [
      {
        id: "mision",
        objetivo: "Your father has given you a mission: go to Ishmael's house, on the outskirts of Jerusalem.",
        guia: { npc: "lehi" },
        eventos: [{ tipo: "hablar", id: "lehi", dialogo: "c7_mision" }]
      },
      {
        id: "casa",
        escena: "casaIsmael",
        ambiente: "dia",
        objetivo: "You have come up to the land of Jerusalem. Speak with Ishmael at the door of his house.",
        guia: { npc: "ismael" },
        eventos: [{ tipo: "hablar", id: "ismael", dialogo: "c7_ismael" }]
      },
      {
        id: "patio",
        objetivo: "The Lord has softened the heart of Ishmael and of his household. Gather with the family in the courtyard.",
        guia: { zona: "patio" },
        eventos: [{ tipo: "zona", id: "patio", dialogo: "c7_familia" }]
      },
      {
        id: "partida",
        escena: "desiertoSur",
        ambiente: "tarde",
        objetivo: "Ishmael's family travels with you. Arrive at the tents in the wilderness.",
        guia: { zona: "tiendaIsmael" },
        mover: {
          ismael: { x: 5, z: -70, yaw: -1.2 },
          ismaelEsposa: { x: 6.5, z: -73, yaw: -1.2 },
          ismaelHijo: { x: 7.5, z: -68.5, yaw: -1.2 },
          ismaelHija1: { x: 8.5, z: -71.5, yaw: -1.2 },
          ismaelHija2: { x: 9.5, z: -75.5, yaw: -1.2 }
        },
        eventos: [{ tipo: "zona", id: "tiendaIsmael", dialogo: "c7_partida" }]
      },
      {
        ambiente: "dia",
        id: "rebelion",
        objetivo: "The group has stopped in the wilderness. Go closer and hear Laman.",
        guia: { zona: "rebelion" },
        mover: { laman: { x: -5, z: -62, yaw: 1.2 }, lemuel: { x: -7, z: -63, yaw: 1.4 } },
        eventos: [{ tipo: "zona", id: "rebelion", dialogo: "c7_rebelion" }]
      },
      {
        ambiente: "tarde",
        id: "atado",
        // Nephi is already bound: he cannot walk, only cry unto the Lord.
        atado: true,
        objetivo: "They have bound you with cords and abandoned you in the wilderness. Cry unto the Lord.",
        mover: { laman: { x: -4, z: -46, yaw: 1.2 }, lemuel: { x: -6, z: -47, yaw: 1.4 } },
        eventos: [{ tipo: "clamar", id: "atado", dialogo: "c7_atado", dialogoBaja: "c7_atado_flechas" }],
        // After crying unto the Lord, the challenge: the cords tighten and you must
        // pull against each one until the bands fall.
        reto: {
          id: "liberarse",
          tipo: "liberarse",
          intro: "c7_atado_reto",
          exito: "c7_atado_exito",
          fallo: "c7_atado_fallo",
          // With the low obedience they do not answer you: they shoot at you. The challenge is another.
          tipoBaja: "esquivar",
          varianteBaja: "persecucion",
          introBaja: "c7_flechas_reto",
          exitoBaja: "c7_flechas_exito",
          falloBaja: "c7_flechas_fallo",
          texto: "* The cords tighten one by one.\n* When one turns red, pull in the opposite direction.",
          textoExito: "* The bands fall to the ground!",
          textoFallo: "* The cords tighten harder.",
          etiquetaVida: "Pulls",
          etiquetaTiempo: "Bands",
          tirones: 2,
          vida: 3,
          esperaMin: 0.7,
          esperaMax: 1.5,
          ventana: 0.9,
          ventanaMin: 0.55
        }
      },
      {
        id: "perdono",
        objetivo: "Ishmael and his family have asked your forgiveness. Go near them.",
        guia: { npc: "ismael" },
        mover: { ismael: { x: 2, z: -58, yaw: 2.6 } },
        eventos: [{ tipo: "hablar", id: "ismael", dialogo: "c7_perdono" }]
      },
      {
        id: "vuelta",
        escena: "campamento",
        ambiente: "ocaso",
        objetivo: "You have come down to your father's tent. Go to it.",
        guia: { zona: "tienda" },
        // All of Ishmael's household arrives with Nephi: from here on they are seen in the valley.
        mostrar: ["ismael", "ismaelEsposa", "ismaelHijo", "ismaelHija1", "ismaelHija2"],
        eventos: [{ tipo: "zona", id: "tienda", dialogo: "c7_vuelta" }, { tipo: "objeto", id: "ligaduras", dialogo: "c7_objeto" }],
        // The hidden object: you must find it to be able to continue.
        objeto: { id: "ligaduras", x: 5.3, z: -31.0, dialogo: "c7_objeto" }
      }
    ]
  },
  {
    id: 8,
    titulo: "The tree of life",
    cita: "1 Nephi 8",
    escena: "vision",
    ambiente: "dia",
    inicio: { x: 0, z: -40, yaw: 0 },
    intro:
      "One year later, your father has gathered seeds of every kind and told you a dream. In the vision there was a tree whose fruit was desirable to make one happy, and a river, and a narrow path, and a mist of darkness.",
    pasos: [
      {
        id: "semillas",
        objetivo: "Your father has gathered seeds of every kind. Listen to him.",
        guia: { npc: "lehi" },
        eventos: [{ tipo: "hablar", id: "lehi", dialogo: "c8_semillas" }]
      },
      {
        id: "vision",
        objetivo: "Your father tells you his vision: the dark wilderness and the man in the white robe.",
        guia: { npc: "lehi" },
        eventos: [{ tipo: "hablar", id: "lehi", dialogo: "c8_vision" }]
      },
      {
        ambiente: "noche",
        id: "desierto",
        objetivo: "In the vision you walk through a dark wilderness. The man in the white robe waits for you in the mist.",
        guia: { npc: "hombreBlanco" },
        mostrar: ["hombreBlanco"],
        aparecer: ["hombreBlanco"],
        mover: { lehi: { x: 5, z: -22, yaw: 0.4 } },
        // Two things: enter the mist and come out of it with the man in front.
        requeridos: 2,
        eventos: [
          { tipo: "zona", id: "vapor", dialogo: "c8_desierto" },
          { tipo: "zona", id: "claro", dialogo: "c8_claro" }
        ]
      },
      {
        ambiente: "dia",
        id: "arbol",
        objetivo: "In the vision there is a great tree. Go near its fountain.",
        guia: { zona: "arbol" },
        // Your mother and your brother go to the fountain, where they are expected.
        mover: {
          saria: { x: 7.4, z: -4.6, yaw: 2.4 },
          sam: { x: 10.6, z: -9.2, yaw: 2.1 }
        },
        eventos: [{ tipo: "zona", id: "arbol", dialogo: "c8_arbol" }]
      },
      {
        id: "fruto",
        objetivo: "Eat of the fruit of the tree. Look for your mother, Sam and Nephi at the fountain.",
        guia: { zona: "fuente" },
        eventos: [{ tipo: "zona", id: "fuente", dialogo: "c8_fruto" }]
      },
      {
        id: "laman",
        objetivo: "Laman and Lemuel do not want to come near the fruit. Look for them on the bank.",
        guia: { zona: "ribera" },
        eventos: [{ tipo: "zona", id: "ribera", dialogo: "c8_laman" }]
      },
      {
        id: "barrafierro",
        objetivo: "An iron bar leads to the tree, on the other side of the river.",
        guia: { zona: "ribera" },
        eventos: [{ tipo: "zona", id: "ribera", dialogo: "c8_vapor" }, { tipo: "objeto", id: "fruto", dialogo: "c8_objeto" }],
        // The hidden object: you must find it to be able to continue.
        objeto: { id: "fruto", x: -3.5, z: -12.0, dialogo: "c8_objeto" }
      },
      {
        id: "preocupacion",
        objetivo: "Your father fears for Laman and Lemuel. Go with him.",
        guia: { npc: "lehi" },
        mover: { lehi: { x: 4, z: -20, yaw: 3.0 } },
        eventos: [{ tipo: "hablar", id: "lehi", dialogo: "c8_preocupacion" }]
      }
    ]
  },
  {
    id: 9,
    titulo: "The two sets of plates",
    cita: "1 Nephi 9",
    escena: "campamento",
    ambiente: "dia",
    inicio: { x: 0, z: -44, yaw: 0 },
    intro:
      "Your father has finished telling his dream and exhorting the family. Nephi, the youngest, has listened more than anyone. Now it is his turn to write: the Lord commands him to make two sets of plates, and he does not yet know why.",
    pasos: [
      {
        id: "escucha",
        escena: "tienda",
        objetivo: "Your father keeps speaking in the tent. Listen to him.",
        guia: { npc: "lehi" },
        // Ishmael's family is already in the valley: they are shown at the start.
        mostrar: ["zoram", "ismael", "ismaelEsposa", "ismaelHijo", "ismaelHija1", "ismaelHija2"],
        eventos: [{ tipo: "hablar", id: "lehi", dialogo: "c9_escucha" }]
      },
      {
        id: "mandato",
        escena: "campamento",
        objetivo: "The Lord has commanded you to make your own plates. Go to the altar, where the records are.",
        guia: { zona: "altar" },
        // Ishmael's family is seen again at the camp.
        mostrar: ["ismael", "ismaelEsposa", "ismaelHijo", "ismaelHija1", "ismaelHija2"],
        eventos: [{ tipo: "zona", id: "altar", dialogo: "c9_mandato" }]
      },
      {
        id: "proposito",
        objetivo: "Write on the smaller plates: the ministry of your people.",
        guia: { zona: "altar" },
        eventos: [{ tipo: "zona", id: "altar", dialogo: "c9_proposito" }, { tipo: "objeto", id: "ascendencia", dialogo: "c9_objeto" }],
        // The hidden object: you must find it to be able to continue.
        objeto: { id: "ascendencia", x: -6.4, z: -6.1, dialogo: "c9_objeto" }
      },
      {
        id: "sabio",
        objetivo: "The Lord has a wise purpose that you do not know. Speak with your mother.",
        guia: { npc: "saria" },
        eventos: [{ tipo: "hablar", id: "saria", dialogo: "c9_sabio" }]
      },
      {
        id: "cierre",
        objetivo: "Put away the plates and return to your father.",
        guia: { npc: "lehi" },
        eventos: [{ tipo: "hablar", id: "lehi", dialogo: "c9_cierre" }]
      }
    ]
  },
  {
    id: 10,
    titulo: "The Messiah who is to come",
    cita: "1 Nephi 10",
    escena: "campamento",
    ambiente: "tarde",
    inicio: { x: 0, z: -44, yaw: 0 },
    intro:
      "Lehi speaks to his sons of what is to come: the destruction of Jerusalem, the captivity in Babylon and, six hundred years later, a Prophet who will be the Savior of the world.",
    pasos: [
      {
        id: "profeta",
        escena: "tienda",
        objetivo: "Your father is going to speak to all of you. Listen to him.",
        guia: { npc: "lehi" },
        // Ishmael's family is already in the valley: they are shown at the start.
        mostrar: ["zoram", "ismael", "ismaelEsposa", "ismaelHijo", "ismaelHija1", "ismaelHija2"],
        eventos: [{ tipo: "hablar", id: "lehi", dialogo: "c10_profeta" }]
      },
      {
        id: "bautismo",
        escena: "campamento",
        objetivo: "Your father speaks of a prophet who will prepare the way of the Lord. Go to the altar.",
        guia: { zona: "altar" },
        // Ishmael's family is seen again at the camp.
        mostrar: ["ismael", "ismaelEsposa", "ismaelHijo", "ismaelHija1", "ismaelHija2"],
        eventos: [{ tipo: "zona", id: "altar", dialogo: "c10_bautismo" }]
      },
      {
        id: "olivo",
        objetivo: "Your father compares the house of Israel with an olive tree. Go near the river.",
        guia: { zona: "rio" },
        eventos: [{ tipo: "zona", id: "rio", dialogo: "c10_olivo" }]
      },
      {
        id: "deseo",
        objetivo: "You desire to see what your father saw. Cry unto the Lord beside the fountain.",
        guia: { zona: "manantial" },
        eventos: [{ tipo: "zona", id: "manantial", dialogo: "c10_deseo" }]
      },
      {
        id: "cierre",
        objetivo: "Your father has finished speaking. Return to the tent.",
        guia: { zona: "tienda" },
        eventos: [{ tipo: "zona", id: "tienda", dialogo: "c10_cierre" }, { tipo: "objeto", id: "aceituna", dialogo: "c10_objeto" }],
        // The hidden object: you must find it to be able to continue.
        objeto: { id: "aceituna", x: 17.2, z: -29.2, dialogo: "c10_objeto" }
      }
    ]
  },
  {
    id: 11,
    titulo: "The vision of Nephi",
    cita: "1 Nephi 11",
    escena: "visionNefi",
    ambiente: "dia",
    inicio: { x: 0, z: -46, yaw: 0 },
    intro:
      "Desiring to know the things his father had seen, and believing that the Lord could make them known to him, Nephi was caught up in the Spirit until a very high mountain.",
    pasos: [
      {
        id: "montana",
        objetivo: "The Spirit has brought you to a very high mountain. Look around you.",
        guia: { zona: "montana" },
        eventos: [{ tipo: "zona", id: "montana", dialogo: "c11_montana" }]
      },
      {
        id: "arbol",
        objetivo: "The Spirit shows you a tree. Go near it.",
        guia: { zona: "arbol" },
        mostrar: ["angel"],
        eventos: [{ tipo: "zona", id: "arbol", dialogo: "c11_arbol" }]
      },
      {
        id: "virgen",
        objetivo: "The heavens open. Look toward where the virgin of Nazareth is.",
        guia: { zona: "virgen" },
        eventos: [{ tipo: "zona", id: "virgen", dialogo: "c11_virgen" }]
      },
      {
        id: "barra",
        objetivo: "An iron bar leads to the tree. Look at it.",
        guia: { zona: "barra" },
        eventos: [{ tipo: "zona", id: "barra", dialogo: "c11_barra" }]
      },
      {
        id: "ministerio",
        objetivo: "The Redeemer goes among the children of men. Look toward the east.",
        guia: { zona: "ministerio" },
        eventos: [{ tipo: "zona", id: "ministerio", dialogo: "c11_ministerio" }]
      },
      {
        id: "cruz",
        objetivo: "The Lamb is lifted up upon the cross. Look toward the west.",
        guia: { zona: "cruz" },
        eventos: [{ tipo: "zona", id: "cruz", dialogo: "c11_cruz" }, { tipo: "objeto", id: "vara", dialogo: "c11_objeto" }],
        // The hidden object: you must find it to be able to continue.
        objeto: { id: "vara", x: -11.6, z: -1.1, dialogo: "c11_objeto" }
      }
    ]
  },
  {
    id: 12,
    titulo: "The land of promise",
    cita: "1 Nephi 12",
    escena: "visionNefi",
    ambiente: "dia",
    inicio: { x: 0, z: -30, yaw: 0 },
    intro:
      "The angel shows you the land of promise and what will happen in it: the wars, the mist of darkness, the coming of the Lamb, the division of the posterity and, at the end, unbelief.",
    pasos: [
      {
        id: "posteridad",
        objetivo: "The angel shows you the land of promise. Look toward the southern sea.",
        guia: { zona: "tierra" },
        mostrar: ["angel"],
        eventos: [{ tipo: "zona", id: "tierra", dialogo: "c12_posteridad" }]
      },
      {
        id: "tinieblas",
        ambiente: "noche",
        objetivo: "A mist of darkness covers the land. Go near the darkness.",
        guia: { zona: "vapor" },
        eventos: [{ tipo: "zona", id: "vapor", dialogo: "c12_tinieblas" }],
        // The mist rises from behind: you must not look.
        labor: { tipo: "no_mirar", intro: "c12_no_mirar", exito: "c12_no_mirar_exito", fallo: "c12_no_mirar_fallo" }
      },
      {
        id: "cordero",
        ambiente: "dia",
        objetivo: "The Lamb descends from heaven. Look toward the virgin.",
        guia: { zona: "virgen" },
        eventos: [{ tipo: "zona", id: "virgen", dialogo: "c12_cordero" }]
      },
      {
        id: "guerras",
        objetivo: "The generations pass in wars. Look again toward the land of promise.",
        guia: { zona: "tierra" },
        eventos: [{ tipo: "zona", id: "tierra", dialogo: "c12_guerras" }]
      },
      {
        id: "edificio",
        objetivo: "The angel explains the river and the building to you. Look across the river.",
        guia: { zona: "edificio" },
        eventos: [{ tipo: "zona", id: "edificio", dialogo: "c12_edificio" }]
      },
      {
        id: "degeneracion",
        objetivo: "The posterity of your brothers prevails over yours. Look toward the sea.",
        guia: { zona: "tierra" },
        eventos: [{ tipo: "zona", id: "tierra", dialogo: "c12_degeneracion" }, { tipo: "objeto", id: "piedra_nombre", dialogo: "c12_objeto" }],
        // The hidden object: you must find it to be able to continue.
        objeto: { id: "piedra_nombre", x: -6.9, z: 22.0, dialogo: "c12_objeto" }
      }
    ]
  },
  {
    id: 13,
    titulo: "The great church and the book",
    cita: "1 Nephi 13",
    escena: "visionNefi",
    ambiente: "dia",
    inicio: { x: 0, z: -30, yaw: 0 },
    intro:
      "The angel shows you the nations of the Gentiles, the formation of a great and abominable church, the many waters that separate the peoples, and a book that comes out of the mouth of a Jew.",
    pasos: [
      {
        id: "naciones",
        objetivo: "The angel shows you the nations and kingdoms of the Gentiles.",
        guia: { zona: "tierra" },
        mostrar: ["angel"],
        eventos: [{ tipo: "zona", id: "tierra", dialogo: "c13_naciones" }]
      },
      {
        id: "iglesia",
        objetivo: "Among the Gentiles a great church is formed. Look across the river.",
        guia: { zona: "edificio" },
        eventos: [{ tipo: "zona", id: "edificio", dialogo: "c13_iglesia" }]
      },
      {
        id: "aguas",
        objetivo: "Some waters separate the Gentiles from the posterity of your brothers.",
        guia: { zona: "vapor" },
        eventos: [{ tipo: "zona", id: "vapor", dialogo: "c13_aguas" }]
      },
      {
        id: "libro",
        objetivo: "Among the Gentiles they carry a book. Go near it.",
        guia: { zona: "libro" },
        eventos: [{ tipo: "zona", id: "libro", dialogo: "c13_libro" }]
      },
      {
        id: "plenitud",
        objetivo: "Plain and precious things have been taken from the book. Look at it again.",
        guia: { zona: "libro" },
        eventos: [{ tipo: "zona", id: "libro", dialogo: "c13_plenitud" }]
      },
      {
        id: "restauracion",
        objetivo: "The Lamb will be merciful to the Gentiles. Return to the book.",
        guia: { zona: "libro" },
        eventos: [{ tipo: "zona", id: "libro", dialogo: "c13_restauracion" }, { tipo: "objeto", id: "libro", dialogo: "c13_objeto" }],
        // The hidden object: you must find it to be able to continue.
        objeto: { id: "libro", x: 26.0, z: 11.8, dialogo: "c13_objeto" }
      }
    ]
  },
  {
    id: 14,
    titulo: "The two churches",
    cita: "1 Nephi 14",
    escena: "visionNefi",
    ambiente: "dia",
    inicio: { x: 0, z: -30, yaw: 0 },
    intro:
      "The angel shows you that there are only two churches: that of the Lamb of God and that of the devil. And that the Lord will do a great and marvelous work among the children of men.",
    pasos: [
      {
        id: "gentiles",
        objetivo: "The angel speaks to you of the Gentiles and of the Lamb. Look toward the land of promise.",
        guia: { zona: "tierra" },
        mostrar: ["angel"],
        eventos: [{ tipo: "zona", id: "tierra", dialogo: "c14_gentiles" }]
      },
      {
        id: "obra",
        objetivo: "A great and marvelous work is coming. Go near the book.",
        guia: { zona: "libro" },
        eventos: [{ tipo: "zona", id: "libro", dialogo: "c14_obra" }]
      },
      {
        id: "dosiglesias",
        objetivo: "There are only two churches. Look across the river.",
        guia: { zona: "edificio" },
        eventos: [{ tipo: "zona", id: "edificio", dialogo: "c14_dosiglesias" }]
      },
      {
        id: "ira",
        objetivo: "The wrath of God is poured out upon the great church. Look at the building.",
        guia: { zona: "edificio" },
        eventos: [{ tipo: "zona", id: "edificio", dialogo: "c14_ira" }]
      },
      {
        id: "juan",
        objetivo: "A man dressed in a white robe comes to you. Look at him.",
        guia: { zona: "virgen" },
        eventos: [{ tipo: "zona", id: "virgen", dialogo: "c14_juan" }]
      },
      {
        id: "testimonio",
        objetivo: "You are forbidden to write the rest of what you have seen. Return to the mountain.",
        guia: { zona: "montana" },
        eventos: [{ tipo: "zona", id: "montana", dialogo: "c14_testimonio" }, { tipo: "objeto", id: "estandarte", dialogo: "c14_objeto" }],
        // The hidden object: you must find it to be able to continue.
        objeto: { id: "estandarte", x: -7.1, z: -30.8, dialogo: "c14_objeto" }
      }
    ]
  },
  {
    id: 15,
    titulo: "The olive tree and the iron bar",
    cita: "1 Nephi 15",
    escena: "campamento",
    ambiente: "tarde",
    inicio: { x: 0, z: -44, yaw: 0 },
    intro:
      "You return to your father's tent after the vision. Your brothers dispute among themselves about the things Lehi has spoken to them, and it is your turn to explain them.",
    pasos: [
      {
        id: "vuelta",
        escena: "tienda",
        objetivo: "You return to your father's tent.",
        guia: { zona: "tienda" },
        // Ishmael's family is already in the valley: they are shown at the start.
        mostrar: ["zoram", "ismael", "ismaelEsposa", "ismaelHijo", "ismaelHija1", "ismaelHija2"],
        eventos: [{ tipo: "zona", id: "tienda", dialogo: "c15_vuelta" }]
      },
      {
        id: "disputa",
        objetivo: "Your brothers are disputing. Ask them why.",
        guia: { npc: "laman" },
        mostrar: ["zoram"],
        eventos: [{ tipo: "hablar", id: "laman", dialogo: "c15_disputa" }]
      },
      {
        id: "olivo",
        escena: "campamento",
        objetivo: "Explain the olive tree to them: the natural branches and the graft. Go to the altar.",
        guia: { zona: "altar" },
        // Ishmael's family is seen again at the camp.
        mostrar: ["ismael", "ismaelEsposa", "ismaelHijo", "ismaelHija1", "ismaelHija2"],
        eventos: [{ tipo: "zona", id: "altar", dialogo: "c15_olivo" }]
      },
      {
        id: "barra",
        objetivo: "Your brothers ask about the iron bar and about the river. Go near the river.",
        guia: { zona: "rio" },
        eventos: [{ tipo: "zona", id: "rio", dialogo: "c15_barra" }]
      },
      {
        id: "abismo",
        objetivo: "The abyss divides the wicked from the tree of life. Go to the fountain.",
        guia: { zona: "manantial" },
        eventos: [{ tipo: "zona", id: "manantial", dialogo: "c15_abismo" }, { tipo: "objeto", id: "barra", dialogo: "c15_objeto" }],
        // The hidden object: you must find it to be able to continue.
        objeto: { id: "barra", x: -20, z: -22, dialogo: "c15_objeto" }
      }
    ]
  },
  {
    id: 16,
    titulo: "The Liahona and the bow",
    cita: "1 Nephi 16",
    escena: "campamento",
    ambiente: "amanecer",
    inicio: { x: 0, z: -44, yaw: 0 },
    intro:
      "Your brothers humble themselves and marry the daughters of Ishmael. The Lord speaks to your father at night, and the next morning a sphere of brass appears at the entrance of the tent.",
    pasos: [
      {
        id: "bodas",
        escena: "tienda",
        objetivo: "Your brothers have humbled themselves. Go to your father's tent.",
        guia: { zona: "tienda" },
        // Ishmael's family is already in the valley: they are shown at the start.
        mostrar: ["zoram", "ismael", "ismaelEsposa", "ismaelHijo", "ismaelHija1", "ismaelHija2"],
        eventos: [{ tipo: "zona", id: "tienda", dialogo: "c16_bodas" }]
      },
      {
        id: "esfera",
        escena: "campamento",
        objetivo: "Your father has found a sphere at the entrance of the tent. Look at it beside the altar.",
        guia: { zona: "altar" },
        liahona: [[3, -10], [8, -16]],
        // Ishmael's family is seen again at the camp.
        mostrar: ["ismael", "ismaelEsposa", "ismaelHijo", "ismaelHija1", "ismaelHija2"],
        eventos: [{ tipo: "zona", id: "altar", dialogo: "c16_esfera" }]
      },
      {
        id: "partida",
        escena: "desiertoLiahona",
        ambiente: "dia",
        dia: "Beyond the river Laman",
        objetivo: "The sphere points out the way. Follow the Liahona.",
        guia: { zona: "liahona" },
        liahona: [[1.5, -60], [2, -48], [3, -34], [4, -22]],
        eventos: [{ tipo: "zona", id: "liahona", dialogo: "c16_partida" }]
      },
      {
        id: "arco",
        objetivo: "Go out hunting to feed the families.",
        guia: { zona: "caza" },
        eventos: [{ tipo: "zona", id: "caza", dialogo: "c16_arco" }],
        // The hunt: the prey must not see you coming.
        labor: { tipo: "cazar", intro: "c16_cazar", exito: "c16_cazar_exito", fallo: "c16_cazar_fallo" }
      },
      {
        id: "arconuevo",
        objetivo: "Your steel bow has broken. Make one of wood and an arrow from a straight shaft.",
        guia: { zona: "camino" },
        eventos: [{ tipo: "zona", id: "camino", dialogo: "c16_arconuevo" }],
        // The wood for the bow and the arrow: it has to be felled.
        labor: { tipo: "talar", intro: "c16_talar", exito: "c16_talar_exito", fallo: "c16_talar_fallo" }
      },
      {
        id: "cima",
        objetivo: "The sphere tells you to climb to the top of the mountain.",
        guia: { zona: "cima" },
        eventos: [{ tipo: "zona", id: "cima", dialogo: "c16_cima" }]
      },
      {
        id: "nahom",
        objetivo: "The journey continues. Go to the place where the caravan stops.",
        guia: { zona: "nahom" },
        eventos: [{ tipo: "zona", id: "nahom", dialogo: "c16_nahom" }, { tipo: "objeto", id: "flecha", dialogo: "c16_objeto" }],
        // The hidden object: you must find it to be able to continue.
        objeto: { id: "flecha", x: 0.1, z: 45.1, dialogo: "c16_objeto" }
      }
    ]
  },
  {
    id: 17,
    titulo: "The boat",
    cita: "1 Nephi 17",
    escena: "costa",
    ambiente: "dia",
    inicio: { x: 22, z: 2, yaw: -1.57 },
    intro:
      "After eight years in the wilderness, you arrive at the land of Abundance, on the shores of the sea. And the Lord tells you, Nephi, to build a boat.",
    pasos: [
      {
        id: "abundancia",
        objetivo: "You have arrived at the land of Abundance. Go to the tents.",
        guia: { zona: "tienda" },
        eventos: [{ tipo: "zona", id: "tienda", dialogo: "c17_abundancia" }]
      },
      {
        id: "mandato",
        objetivo: "The voice of the Lord speaks to you. Go near the beach.",
        guia: { zona: "playa" },
        eventos: [{ tipo: "zona", id: "playa", dialogo: "c17_mandato" }]
      },
      {
        id: "fuelle",
        objetivo: "You need ore to make tools. Go to the mine.",
        guia: { zona: "mina" },
        mostrar: ["barco"],
        eventos: [{ tipo: "zona", id: "mina", dialogo: "c17_fuelle" }],
        // The ore has to be brought down from the vein.
        labor: { tipo: "minar", intro: "c17_minar", exito: "c17_minar_exito", fallo: "c17_minar_fallo" }
      },
      {
        id: "murmuracion",
        objetivo: "Your brothers murmur against you. Speak with Laman.",
        guia: { npc: "laman" },
        mostrar: ["barco"],
        eventos: [{ tipo: "hablar", id: "laman", dialogo: "c17_murmuracion" }]
      },
      {
        id: "moises",
        objetivo: "Speak to your brothers of the power of God. Go to the shipyard.",
        guia: { zona: "astillero" },
        mostrar: ["barco"],
        eventos: [{ tipo: "zona", id: "astillero", dialogo: "c17_moises" }],
        // The sails of the boat must be sewn.
        labor: { tipo: "coser", intro: "c17_coser", exito: "c17_coser_exito", fallo: "c17_coser_fallo" }
      },
      {
        id: "mano",
        objetivo: "Your brothers want to cast you into the sea. Stretch out your hand toward them.",
        guia: { zona: "astillero" },
        mostrar: ["barco"],
        eventos: [{ tipo: "zona", id: "astillero", dialogo: "c17_mano" }, { tipo: "objeto", id: "mineral", dialogo: "c17_objeto" }],
        // The hidden object: you must find it to be able to continue.
        objeto: { id: "mineral", x: 6.0, z: 12.4, dialogo: "c17_objeto" }
      }
    ]
  },
  {
    id: 18,
    titulo: "The crossing",
    cita: "1 Nephi 18",
    // The chapter begins on the coast, with the finished boat on the shore.
    // The departure step switches to the crossing: already out at sea.
    escena: "costa",
    ambiente: "dia",
    // Own entry point in the scene: the finished boat is seen from the very
    // first moment, beached on the sand, which is what the introduction
    // speaks of (everyone is going to board).
    inicioEscena: { x: 12, z: 20, yaw: -1.81 },
    intro:
      "The boat is finished, beached on the shore. The Lord commands you to rise up and enter it, and the wind carries you out to sea. But on the way your brothers rebel.",
    pasos: [
      {
        id: "construccion",
        objetivo: "The boat is finished, in the sand on the shore. No one has gone aboard: the Lord has not yet commanded you to embark.",
        guia: { zona: "astillero" },
        mostrar: ["barcoTerminado"],
        ocultar: ["barco"],
        eventos: [{ tipo: "zona", id: "astillero", dialogo: "c18_construccion" }]
      },
      {
        id: "embarque",
        objetivo: "The voice of the Lord commands you to enter the boat. Go to the bow of the boat, in the sand.",
        guia: { zona: "proaBarco" },
        eventos: [{ tipo: "zona", id: "proaBarco", dialogo: "c18_embarque" }]
      },
      {
        id: "zarpa",
        // Here you set out to sea: the scene changes from the coast to the boat at sea.
        escena: "travesia",
        objetivo: "You are now on board. The wind carries you out to sea. Go toward the bow.",
        guia: { zona: "proa" },
        // When you set sail everyone is already inside: the family appears on the deck.
        mostrar: ABARCAN,
        eventos: [{ tipo: "zona", id: "proa", dialogo: "c18_zarpa" }],
        // The waves push the boat: you must hold your course.
        labor: { tipo: "remar", intro: "c18_remar", exito: "c18_remar_exito", fallo: "c18_remar_fallo" }
      },
      {
        id: "rebelion",
        objetivo: "Your brothers and the sons of Ishmael have rebelled. Speak with Laman.",
        guia: { npc: "laman" },
        mostrar: ABARCAN,
        eventos: [{ tipo: "hablar", id: "laman", dialogo: "c18_rebelion" }]
      },
      {
        id: "tempestad",
        ambiente: "tormenta",
        mostrar: ["tormenta", ...ABARCAN],
        objetivo: "The compass has stopped working and a storm breaks out. Go to the stern.",
        guia: { zona: "tempestad" },
        eventos: [{ tipo: "zona", id: "tempestad", dialogo: "c18_tempestad" }],
        // The challenge comes at the end of the dialogue: the storm breaks against
        // the boat and you must withstand the onslaught until dawn.
        reto: {
          id: "tempestad",
          tipo: "esquivar",
          variante: "tempestad",
          intro: "c18_tempestad_reto",
          exito: "c18_tempestad_exito",
          fallo: "c18_tempestad_fallo",
          texto: "* The storm breaks against the boat.\n* Move between the waves and stay clear of the lightning.",
          textoExito: "* The boat withstands the onslaught.",
          textoFallo: "* The sea closes over the boat.",
          etiquetaVida: "Boat",
          etiquetaTiempo: "Dawn",
          duracion: 26,
          vida: 4,
          ritmo: 2.2,
          ritmoMin: 1.4,
          ritmoRayos: 2.6,
          ritmoRayosMin: 1.6,
          velocidad: 70,
          velocidadMax: 100
        }
      },
      {
        id: "oracion",
        objetivo: "Bound, call upon your God and praise him all the day. Go beside the mast.",
        guia: { zona: "palo" },
        mostrar: ABARCAN,
        eventos: [{ tipo: "zona", id: "palo", dialogo: "c18_oracion" }]
      },
      {
        id: "liberacion",
        ambiente: "dia",
        mostrar: ABARCAN,
        ocultar: ["tormenta"],
        objetivo: "They have loosed you. Take the compass and steer the boat.",
        guia: { zona: "cubierta" },
        eventos: [{ tipo: "zona", id: "cubierta", dialogo: "c18_liberacion" }]
      },
      {
        id: "llegada",
        objetivo: "After many days of sailing, the promised land is seen. Go to the bow.",
        guia: { zona: "tierra" },
        mostrar: ABARCAN,
        eventos: [{ tipo: "zona", id: "tierra", dialogo: "c18_llegada" }, { tipo: "objeto", id: "timon", dialogo: "c18_objeto" }],
        // The hidden object: you must find it to be able to continue.
        objeto: { id: "timon", x: 0.0, z: 3.5, dialogo: "c18_objeto" }
      }
    ]
  },
  {
    id: 19,
    titulo: "The plates of the ministry",
    cita: "1 Nephi 19",
    escena: "santuario",
    ambiente: "dia",
    inicio: { x: 0, z: 32, yaw: 3.14 },
    intro:
      "Many years have passed since you arrived at the promised land. The Lord commands you to make plates of metal and engrave on them the history of your people, the ministry and the prophecies. Among what you write is the coming of the Messiah: he who suffered, was crucified, and rose again the third day.",
    pasos: [
      {
        id: "planchas",
        objetivo: "The Lord has commanded you to make plates of metal. Go to the court of the tabernacle.",
        guia: { zona: "explanada" },
        eventos: [{ tipo: "zona", id: "explanada", dialogo: "c19_planchas" }]
      },
      {
        id: "altar",
        objetivo: "On the altar of brass the plates rest. Go near and look at what you must engrave.",
        guia: { zona: "altar" },
        eventos: [{ tipo: "zona", id: "altar", dialogo: "c19_altar" }]
      },
      {
        id: "arbol",
        objetivo: "The tree of life reminds you of the sign of his death. Go up to it.",
        guia: { zona: "arbol" },
        eventos: [{ tipo: "zona", id: "arbol", dialogo: "c19_arbol" }]
      },
      {
        id: "lectura",
        objetivo: "Your brothers are seated, waiting for you. Read to them all what Isaiah wrote.",
        guia: { zona: "lectura" },
        eventos: [{ tipo: "zona", id: "lectura", dialogo: "c19_lectura" }]
      },
      {
        id: "lehi",
        objetivo: "Speak with your father about the prophets and about the covenants.",
        guia: { npc: "lehi" },
        eventos: [{ tipo: "hablar", id: "lehi", dialogo: "c19_lehi" }]
      },
      {
        id: "montanas",
        objetivo: "To the north the land breaks into ridges. Go toward the mountains.",
        guia: { zona: "montanas" },
        eventos: [{ tipo: "zona", id: "montanas", dialogo: "c19_montanas" }]
      },
      {
        id: "cumbres",
        escena: "montes",
        objetivo: "Climb to the highest peaks: there is the sign you must write.",
        guia: { zona: "cumbres" },
        eventos: [{ tipo: "zona", id: "cumbres", dialogo: "c19_cumbres" }, { tipo: "objeto", id: "tabernaculo", dialogo: "c19_objeto" }],
        // The hidden object: you must find it to be able to continue.
        objeto: { id: "tabernaculo", x: -0.6, z: -15.4, dialogo: "c19_objeto" }
      }
    ]
  },
  {
    id: 20,
    titulo: "The vineyard of the Lord",
    cita: "1 Nephi 20",
    escena: "vina",
    ambiente: "tarde",
    inicio: { x: 0, z: 32, yaw: 3.14 },
    intro:
      "On the slope of the promised land there is a vineyard with its tower and its winepress, and a fountain of living waters. There they teach you the words of Isaiah that the Lord has commanded you to write: those of the suffering Servant, those of redeemed Jacob, those of the peace which is like a river.",
    pasos: [
      {
        id: "fuente",
        objetivo: "The fountain of living waters is at the foot of the slope. Go and drink of it.",
        guia: { zona: "fuente" },
        eventos: [{ tipo: "zona", id: "fuente", dialogo: "c20_fuente" }]
      },
      {
        id: "torre",
        objetivo: "The tower of the vineyard watches over the whole planting. Climb it.",
        guia: { zona: "torre" },
        eventos: [{ tipo: "zona", id: "torre", dialogo: "c20_torre" }]
      },
      {
        id: "lagar",
        objetivo: "The winepress waits for the grapes of the harvest. Go near the press.",
        guia: { zona: "lagar" },
        eventos: [{ tipo: "zona", id: "lagar", dialogo: "c20_lagar" }]
      },
      {
        id: "sentencia",
        objetivo: "At the foot of the tower there is a stone court. Go toward it.",
        guia: { zona: "sentencia" },
        eventos: [{ tipo: "zona", id: "sentencia", dialogo: "c20_sentencia" }]
      },
      {
        id: "apostoles",
        objetivo: "The twelve are seated on the slope. Listen to what they have to say.",
        guia: { zona: "apostoles" },
        eventos: [{ tipo: "zona", id: "apostoles", dialogo: "c20_apostoles" }]
      },
      {
        id: "vina",
        objetivo: "Work the rows of the vineyard for a while, in the afternoon sun.",
        guia: { zona: "vina" },
        eventos: [{ tipo: "zona", id: "vina", dialogo: "c20_vina" }, { tipo: "objeto", id: "copa", dialogo: "c20_objeto" }],
        // The hidden object: you must find it to be able to continue.
        objeto: { id: "copa", x: -14.1, z: -0.1, dialogo: "c20_objeto" }
      }
    ]
  },
  {
    id: 21,
    titulo: "The islands of the sea",
    cita: "1 Nephi 21",
    escena: "islas",
    ambiente: "amanecer",
    inicio: { x: 0, z: 14, yaw: 3.14 },
    intro:
      "From the island you can see the land of promise, and beyond it the sea that washes the islands of which Isaiah speaks. The Lord calls his servant and promises to bring the prisoners out of darkness, and to be a light to the distant nations.",
    pasos: [
      {
        id: "isla",
        objetivo: "The Lord calls to the islands of the sea. Go to the center of the island.",
        guia: { zona: "isla" },
        eventos: [{ tipo: "zona", id: "isla", dialogo: "c21_isla" }]
      },
      {
        id: "mar",
        objetivo: "The waves break on the western shore. Go down to the sea.",
        guia: { zona: "mar" },
        eventos: [{ tipo: "zona", id: "mar", dialogo: "c21_mar" }]
      },
      {
        id: "iglesia",
        objetivo: "On the high place of the island there is a clearing with twelve stones. Go up to it.",
        guia: { zona: "iglesia" },
        eventos: [{ tipo: "zona", id: "iglesia", dialogo: "c21_iglesia" }]
      },
      {
        id: "promision",
        objetivo: "To the south, beyond the water, lies the land of promise. Look toward it.",
        guia: { zona: "promision" },
        eventos: [{ tipo: "zona", id: "promision", dialogo: "c21_promision" }, { tipo: "objeto", id: "angular", dialogo: "c21_objeto" }],
        // The hidden object: you must find it in order to continue.
        objeto: { id: "angular", x: 10.1, z: 35.3, dialogo: "c21_objeto" }
      },
      {
        id: "juan",
        objetivo: "John comes down from the stones and waits for you by the water. Speak with him.",
        guia: { npc: "juan" },
        eventos: [{ tipo: "hablar", id: "juan", dialogo: "c21_juan" }]
      },
      {
        id: "apostol",
        objetivo: "The youngest apostle keeps looking at the sea. Hear what he says to you.",
        guia: { npc: "apostol1" },
        eventos: [{ tipo: "hablar", id: "apostol1", dialogo: "c21_apostol" }]
      }
    ]
  },
  {
    id: 22,
    titulo: "The Meaning of the Prophecies",
    cita: "1 Nephi 22",
    escena: "juicio",
    ambiente: "atardecer",
    inicio: { x: 0, z: 18, yaw: 3.14 },
    intro:
      "Your brothers approach to ask you what the words you have read mean. You answer that the Scriptures speak of temporal and spiritual things alike: of the scattering of Israel, of the great and abominable church, and of the day when the Holy One of Israel shall reign.",
    pasos: [
      {
        id: "explanada",
        objetivo: "Your brothers wait for you in the courtyard. Go toward them.",
        guia: { zona: "explanada" },
        eventos: [{ tipo: "zona", id: "explanada", dialogo: "c22_explanada" }]
      },
      {
        id: "vid",
        objetivo: "An old vineyard covers the northern slope. Go to see it.",
        guia: { zona: "vid" },
        eventos: [{ tipo: "zona", id: "vid", dialogo: "c22_vid" }]
      },
      {
        id: "vara",
        objetivo: "An iron rod stands beside the courtyard. Draw near to it.",
        guia: { zona: "vara" },
        eventos: [{ tipo: "zona", id: "vara", dialogo: "c22_vara" }]
      },
      {
        id: "resucitados",
        objetivo: "In the western field the ground has been broken up. Go toward it.",
        guia: { zona: "resucitados" },
        eventos: [{ tipo: "zona", id: "resucitados", dialogo: "c22_resucitados" }]
      },
      {
        id: "templo",
        objetivo: "The temple rises at the far end of the plain. Go to its steps.",
        guia: { zona: "templo" },
        eventos: [{ tipo: "zona", id: "templo", dialogo: "c22_templo" }, { tipo: "objeto", id: "vida", dialogo: "c22_objeto" }],
        // The hidden object: you must find it in order to continue.
        objeto: { id: "vida", x: -10.2, z: -20.9, dialogo: "c22_objeto" }
      },
      {
        id: "juan",
        objetivo: "John waits for you at the foot of the stairway. Hear his last words.",
        guia: { npc: "juan" },
        eventos: [{ tipo: "hablar", id: "juan", dialogo: "c22_juan" }]
      }
    ]
  }
];

export const DIALOGOS = {
  // The seed garden: the family prepares the future in the valley.
  c5_huerto: {
    lineas: [
      { narracion: true, t: "Behind the tents there is a newly planted garden. Your father has sown seeds of every kind." },
      { narracion: true, v: [5, 1], cita: true },
      { narracion: true, t: "Your father comes near with a weary face and looks at the broken ground.", ref: "1 Nephi 5:1", gesto: { lehi: "arrodillado" } },
      { q: "lehi", t: "We have gathered all kinds of seeds of every sort. If the Lord preserves our lives in the wilderness, these seeds will give us food, and in time a garden like the one at Jerusalem." },
      {
        eleccion: [
          {
            t: "Help your father sow.",
            ef: { obediencia: 1 },
            sigue: [
              { narracion: true, t: "You kneel beside him and dig. Before you go on, he places his hand on your shoulder." },
              { q: "lehi", t: "Thank you, my son. He who sows with others shall reap the same promise." }
            ]
          },
          {
            t: "Ask him why they sow in the wilderness.",
            ef: { fe: 1 },
            sigue: [
              { q: "nefi", t: "Father, why do we sow here? We are in the midst of the wilderness." },
              { q: "lehi", t: "Because the Lord gave us a land of promise, and I rejoice in these things. I know that the Lord delivers those who are faithful to him, and their children, and the children of their children." }
            ]
          },
          {
            t: "Go find your mother and Sam so they can help you.",
            ef: { amor: 1 },
            sigue: [
              { narracion: true, t: "You go back for your mother and for Sam. They begin to work without being asked." }
            ]
          }
        ]
      },
      { narracion: true, t: "At dusk the garden is sown. It is the first of your lands in the wilderness.", ef: { diario: { ref: "1 Nephi 5:1", texto: "The family sows a garden with seeds of every kind in the valley of Lemuel." , sonido: "sembrar" } } }
    ]
  },
  // The ancestors and the promise: Lehi prophesies about his descendants.
  c6_genealogia: {
    lineas: [
      { narracion: true, t: "Your father approaches the lectern and looks at the brass plates." },
      { narracion: true, v: [5, 14], cita: true, enfocar: "lehi" },
      { narracion: true, t: "As he reads the genealogy, his face fills with a light you had not seen before." },
      { q: "lehi", t: "I have found the genealogy of my fathers. Laban was also a descendant of Joseph." },
      { narracion: true, v: [5, 17], cita: true, sonido: "campana" },
      { q: "lehi", t: "The Spirit fills me. These plates shall go to all the nations, kindreds, tongues, and peoples that are of my seed." },
      {
        eleccion: [
          {
            t: "Ask him why the Lord has shown him this.",
            ef: { fe: 1 },
            sigue: [
              { q: "nefi", t: "Father, why has the Lord shown you the genealogy?" },
              { q: "lehi", t: "So that you may know the promise is not of a single man. It comes from very far, and it reaches very far." }
            ]
          },
          {
            t: "Remind him of the Lord's promise to this people.",
            ef: { obediencia: 1 },
            sigue: [
              { q: "nefi", t: "Father, the Lord has promised us a land, and he has given it to those who were faithful to him." },
              { q: "lehi", t: "And so it shall be with your children, and with the children of your children, if they keep the commandments." }
            ]
          },
          {
            t: "Stay silent and listen to the end.",
            ef: { fe: 1, obediencia: 1 },
            sigue: [
              { narracion: true, t: "You keep silent. Your father keeps reading, and the wind moves the tents around you." }
            ]
          }
        ]
      },
      { narracion: true, t: "You keep in your heart that the promise of your family does not end in the wilderness.", ef: { diario: { ref: "1 Nephi 5:14-19", texto: "Lehi reads the genealogy of his ancestors on the plates and prophesies that they shall go to all the nations." } } }
    ]
  },
  // Nephi writes on the plates at his father's request.
  c6_escritura: {
    lineas: [
      { narracion: true, t: "Your father lays the brass plates on the lectern and makes room for you before them." },
      { q: "lehi", t: "Sit down, my son, and write. And I will read aloud what you put down, so that you may know you have written it well." },
      { narracion: true, t: "You moisten the tip of the stylus and wait. Your father nods, watching you." },
      {
        eleccion: [
          {
            t: "Write the story just as you lived it.",
            ef: { fe: 1 },
            sigue: [
              { narracion: true, t: "You write from the beginning: the pillar, the rock, the book, the flight." , sonido: "escribir" }
            ]
          },
          {
            t: "Write about God's love for your family.",
            ef: { amor: 1 },
            sigue: [
              { narracion: true, t: "You write what the Lord has done. Your father looks at you and nods." }
            ]
          },
          {
            t: "Write what he has asked you: to bring the people to the God of Abraham.",
            ef: { obediencia: 1 },
            sigue: [
              { narracion: true, t: "You write your father's purpose: to bring men to the God of Abraham." }
            ]
          }
        ]
      },
      { narracion: true, v: [6, 4], cita: true },
      { q: "lehi", t: "That is it. I do not write what pleases the world, but what pleases God and those who are not of the world." },
      { narracion: true, t: "You finish the page. Your father reads it aloud, slowly, and does not change a single word.", ef: { diario: { ref: "1 Nephi 1:1-8", texto: "Nephi writes on the brass plates what his father has asked him: the pillar of fire, the rock, the book, the flight, the tender mercies of the Lord, and the purpose of bringing the people to the God of Abraham, Isaac, and Jacob." } } }
    ]
  },
  // The turn back through the wilderness: Ishmael's family travels with Nephi and his brothers.
  c7_partida: {
    lineas: [
      { narracion: true, t: "The tents are raised as the evening falls. Ishmael's family travels with you." },
      { q: "ismael", t: "The Lord has softened my heart and my household's. We will go with you as far as your father's tent." },
      { q: "sam", t: "Nephi, look: Laman and Lemuel will not stop murmuring. And Ishmael's sons as well." },
      {
        eleccion: [
          {
            t: "Draw near to Ishmael's daughters and his son.",
            ef: { amor: 1 },
            sigue: [
              { narracion: true, t: "You greet them one by one. Ishmael's daughters laugh at their brother." }
            ]
          },
          {
            t: "Check that the beasts of burden are well fed.",
            ef: { obediencia: 1 },
            sigue: [
              { narracion: true, t: "You distribute the water and the fodder. A shepherd of the caravan thanks you." }
            ]
          },
          {
            t: "Pray for the departure before setting out.",
            ef: { fe: 1 },
            sigue: [
              { narracion: true, t: "You ask the Lord to bless the journey and protect the families." }
            ]
          }
        ]
      },
      { narracion: true, v: [7, 6], cita: true },
      { narracion: true, t: "And behold, as you journey in the wilderness, some of your own rebelled.", ef: { diario: { ref: "1 Nephi 7:5-6", texto: "Ishmael and his family travel with Nephi toward Lehi's tent. On the way, some rebel and want to return to Jerusalem." } } }
    ]
  },
  // The dark wilderness of the vision and the man in the white robe.
  c8_desierto: {
    lineas: [
      { narracion: true, t: "The air changes: dry, without moon and without road. Before you, a white robe in the mist." },
      { narracion: true, v: [8, 7], cita: true, fundido: true },
      { q: "hombreBlanco", t: "Follow me. Where I go there is no darkness.", gesto: { hombreBlanco: "senalar" }, enfocar: "hombreBlanco" },
      { narracion: true, v: [8, 5, 6], cita: true },
      {
        narracion: true,
        t: "The man steps in front of you and motions you to follow him. And he sets out toward the field.",
        sonido: "voz",
        mover: { hombreBlanco: { x: -5.2, z: -9, yaw: 2.3 } }
      },
      { narracion: true, v: [8, 8], cita: true },
      {
        eleccion: [
          {
            t: "Cry to the Lord in the darkness.",
            ef: { fe: 1 },
            sigue: [
              { narracion: true, t: "You plead to the Lord. And behold, after you have prayed, you see a large and spacious field." },
              { narracion: true, v: [8, 9], cita: true }
            ]
          },
          {
            t: "Keep watching the darkness in silence.",
            ef: { obediencia: 1 },
            sigue: [
              { narracion: true, t: "You walk a little further beside him. The ground opens out: a large and spacious field.", ref: "1 Nephi 8:9" }
            ]
          },
          {
            t: "Look back, to see if anyone is following you.",
            ef: { amor: 1 },
            sigue: [
              { narracion: true, t: "There is no one behind you. Alone in the darkness, you follow the man in the white robe.", ref: "1 Nephi 8:8-9" }
            ]
          }
        ]
      },
      { narracion: true, t: "In the distance, something shines. It is not a city light: it is a tree.", ef: { diario: { ref: "1 Nephi 8:5-9", texto: "In the darkness of the wilderness, Nephi followed the man in the white robe without looking back, cried to the Lord, and saw a large and spacious field." } } }
    ]
  },
  // The edge of the vapor of darkness: the large and spacious field of the vision.
  c8_claro: {
    lineas: [
      { narracion: true, t: "You come out of the vapor of darkness. The air clears, and before you is a large and spacious field." },
      { narracion: true, v: [8, 9], cita: true },
      {
        narracion: true,
        t: "The man in the white robe is no longer there. You did not see him leave: simply, he is no longer there.",
        fundido: true,
        desvanecer: ["hombreBlanco"]
      },
      { narracion: true, t: "In the distance, a point of light: it is a tree.", ref: "1 Nephi 8:9-10" }
    ]
  },

  // ---------- Chapter 1 ----------
  c1_vision: {
    lineas: [
      { narracion: true, t: "You leave the city. Your father is kneeling beside a rock, praying.", ref: "1 Nephi 1:5", gesto: { lehi: "arrodillado" } },
      { narracion: true, v: [1, 6], cita: true, mostrar: ["pilar"], sonido: "campana" },
      { narracion: true, v: [1, 8], cita: true, enfocar: "pilar" },
      { narracion: true, v: [1, 9], cita: true },
      { narracion: true, v: [1, 10], cita: true, mostrar: ["angel"], enfocar: "angel" },
      { narracion: true, v: [1, 11], cita: true },
      { narracion: true, v: [1, 13], cita: true, ocultar: ["angel", "pilar"], enfocar: "lehi" },
      { narracion: true, v: [1, 14], cita: true, ef: { fe: 1 } },
      { narracion: true, t: "Your father returns home, overcome by the Spirit, and casts himself upon the bed.", ref: "1 Nephi 1:7", gesto: { lehi: "quieto" }, ef: { diario: { ref: "1 Nephi 1:5-14", texto: "Lehi prays beside a rock, sees a pillar of fire, and is caught away in a vision. A messenger gives him a book and commands him to read it. When he returns home, overcome by the Spirit, he casts himself upon the bed, and Nephi keeps in his heart what he has seen." } } }
    ]
  },
  c1_predica: {
    lineas: [
      { narracion: true, v: [1, 18], cita: true, enfocar: "lehi", gesto: { lehi: "alabar" } },
      { q: "lehi", t: "Repent, people of Jerusalem! The Lord has shown me that this great city shall be destroyed if you do not repent.", ref: "1 Nephi 1:13" },
      { q: "vecino", t: "Who is this to speak to us in this manner? He says he has seen visions and that he has read a book." },
      { q: "escriba", t: "The prophets of old were stoned for less. Let him be silent." },
      { narracion: true, v: [1, 19], cita: true },
      { narracion: true, v: [1, 20], cita: true, sonido: "tension", crisis: { situacion: "temor", texto: "The square fills with people who shout. Lehi stands alone before the people, and his voice trembles. You tremble too." } },
      {
        eleccion: [
          {
            t: "Stay silent and listen, with a heavy heart.",
            ef: { fe: 1 },
            sigue: [{ narracion: true, t: "You keep silent, but you do not deny what your father has seen. The neighbors draw away, murmuring." }]
          },
          {
            t: "Defend your father: «He tells the truth».",
            ef: { amor: 1 },
            sigue: [
              { q: "nefi", t: "My father does not lie. He has seen what the Lord has shown him." },
              { q: "sacerdote", t: "A boy lectures us! Get away from here." }
            ]
          },
          {
            t: "Ask your father what all that means.",
            ef: { obediencia: 1 },
            sigue: [
              { q: "nefi", t: "Father, what is it that the Lord has shown you?" },
              { q: "lehi", t: "You shall know in due time, my son. For now, listen and keep his commandments." }
            ]
          }
        ]
      },
      { narracion: true, t: "The people do not disperse. Someone picks up a stone from the ground, and then another." }
    ]
  },
  // The challenge of chapter 1: the crowd wants to stone Lehi, and Nephi protects him.
  c1_apedrear: {
    lineas: [
      { narracion: true, t: "The crowd closes in around your father. The stones begin to fly." },
      { q: "lehi", t: "Do not fear! The Lord has commanded me to tell you these things.", gesto: { lehi: "alabar" } },
      { narracion: true, t: "Your father does not move from the square. If they leave him alone, they will reach him." }
    ]
  },
  c1_apedrear_exito: {
    lineas: [
      { narracion: true, t: "You step in front of him again and again. The stones do not reach your father." },
      { narracion: true, t: "The crowd stops and disperses, murmuring. Your father looks toward the temple.", ef: { amor: 1, diario: { ref: "1 Nephi 1:18-20", texto: "Lehi prophesies in the square. The Jews mock him and seek to take his life, but Nephi steps between the stones and his father until the crowd disperses." } } },
      { narracion: true, t: "The tender mercies of the Lord have been extended over your father, and also over you.", ref: "1 Nephi 1:20" }
    ]
  },
  c1_apedrear_fallo: {
    lineas: [
      { narracion: true, t: "A stone reaches your father, and then another. The crowd shouts louder." },
      { narracion: true, t: "You cannot let them stone him. Try again." }
    ]
  },
  // The closing of chapter 1: as you cross the south gate, Lehi's vision returns to
  // Lehi, and Nephi must bear its weight.
  // A merchant tries to draw Nephi aside in Jerusalem: the temptation to stay.
  // The choice decides whether Nephi turns aside from his purpose or affirms it.
  c1_mercader: {
    lineas: [
      { narracion: true, t: "A merchant cuts across your path. Behind him, a cart of silks and clay jars." },
      { q: "mercader", t: "You are the son of Lehi, the visionary. The whole city talks of it: they have seen his eyes burn and him speak to himself." },
      { q: "nefi", t: "It is so. My father has received a vision." },
      { q: "mercader", t: "Listen, boy. If your father has visions, I have trade. I have a cargo of silks from abroad that I cannot sell alone, and I need someone trustworthy to carry it for me." },
      { narracion: true, t: "He counts the pieces of silver on his fingers. The number is high." },
      { q: "mercader", t: "Three pieces of silver for you now, and a share for every journey. You will not have to depend on what your father sees in his dreams. Your father preaches and you supply: I know what sells well." },
      {
        eleccion: [
          {
            t: "Accept: the silver would settle your life.",
            ef: { amor: 1 },
            sigue: [
              { narracion: true, t: "You extend your hand. He places three pieces of silver in your palm, hot from the fire." },
              { q: "mercader", t: "Well done. Tomorrow at dawn, here. And do not speak of this to anyone." },
              { narracion: true, t: "You keep the silver. But as you look south, something inside you resists." },
              { q: "nefi", t: "I am not one of those who stay, sir. My father has a commandment, and I go with him." },
              { q: "mercader", t: "Thus a good opportunity is lost, boy. But the doors of my house remain open to you." },
              { narracion: true, t: "You give him back the pieces. He shrugs his shoulders and returns to his cart.", ef: { diario: { ref: "1 Nephi 1:15-16", texto: "A merchant of Jerusalem offered Nephi three pieces of silver to carry a cargo of silks for him. Nephi refused: his father was about to leave the city, and something in his voice was not of this world." } } }
            ]
          },
          {
            t: "Refuse: your father has called you to something greater.",
            ef: { fe: 1, obediencia: 1 },
            sigue: [
              { q: "nefi", t: "My father has not called me to carry silks. The Lord has shown him something, and I go where he goes, though he has not yet told me what it is." },
              { q: "mercader", t: "A boy with faith. With faith one goes hungry. Here there is real silver, not promises." },
              { q: "nefi", t: "Silver runs out. Faith does not." },
              { narracion: true, t: "The merchant looks at you for a long moment, nods, and returns to his cart without a word.", ef: { diario: { ref: "1 Nephi 1:15-16", texto: "A merchant of Jerusalem offered Nephi three pieces of silver and a share of the sales for carrying a cargo of silks. Nephi refused: silver runs out, faith does not." } } }
            ]
          },
          {
            t: "Ask what he knows of your father's visions.",
            ef: { fe: 1 },
            sigue: [
              { q: "nefi", t: "What have you heard about my father's visions?" },
              { q: "mercader", t: "That he has seen a book, and that inside his head there is a voice that commands him. I know nothing of visions, but I know this: in this city everyone wants something. Your father wants to warn the people; I want to sell; and you are young." },
              { q: "nefi", t: "Then you will know what I think: I am not going to be one of those who want things." },
              { narracion: true, t: "The merchant shrugs his shoulders. The city wants you, but you have already chosen.", ef: { diario: { ref: "1 Nephi 1:15-16", texto: "A merchant of Jerusalem tried to draw Nephi away from his father by offering him silver. Nephi told him that the Lord had called him for something greater." } } }
            ]
          }
        ]
      },
      { narracion: true, t: "To the south, the gate and the wilderness. To the north, the silks. You choose the south." }
    ]
  },
  c1_sueno: {
    lineas: [
      { narracion: true, v: [2, 1], cita: true, enfocar: "lehi" },
      { q: "lehi", t: "Nephi, the Lord has spoken to me in a dream. He commands me to depart into the wilderness with my family." },
      { narracion: true, v: [2, 4], cita: true },
      { q: "nefi", t: "And my mother, and my brothers?" },
      { q: "lehi", t: "They shall all come. Go and tell them what the Lord has commanded." },
      {
        eleccion: [
          {
            t: "«Yes, father. I will speak with them.»",
            ef: { obediencia: 1 },
            sigue: [{ narracion: true, t: "Your father nods and places his hand on your shoulder." }]
          },
          {
            t: "«What will become of us in the wilderness?»",
            ef: { fe: 1 },
            sigue: [
              { q: "lehi", t: "The Lord will lead us. He never commands anything without preparing a way for it to be fulfilled." },
              { narracion: true, t: "Your father nods and places his hand on your shoulder." }
            ]
          }
        ]
      },
      { narracion: true, t: "The sun begins to set. It is time to go home.", ef: { diario: { ref: "1 Nephi 2:1-4", texto: "The Lord speaks to Lehi in a dream and commands him to go out into the wilderness with his family." } } }
    ]
  },
  c1_saria: {
    lineas: [
      { narracion: true, t: "Your mother, Sariah, listens in silence by the door of the house.", enfocar: "saria" },
      { q: "saria", t: "To the wilderness? Nephi, this is the land of our inheritance. Here we have a house, relatives, and sustenance." },
      { q: "nefi", t: "Mother, the Lord has commanded my father. If we stay, the city will be destroyed." },
      {
        eleccion: [
          {
            t: "«The Lord will care for us.»",
            ef: { fe: 1, amor: 1 },
            sigue: [{ q: "saria", t: "Your father says the same. Very well, son. I will prepare the provisions." }]
          },
          {
            t: "«Trust my father, mother.»",
            ef: { amor: 1 },
            sigue: [{ q: "saria", t: "Your father is a good man. I will prepare the provisions." }]
          },
          {
            t: "Stay silent and embrace her.",
            ef: { amor: 2 },
            sigue: [{ narracion: true, t: "Your mother sighs and embraces you. Then she begins to gather what is needed for the journey." }]
          }
        ]
      },
      { narracion: true, t: "Sariah goes into the house and returns with the tents and the provisions.", ef: { diario: { ref: "1 Nephi 2:5", texto: "Lehi's family: Sariah, Laman, Lemuel, Sam, and Nephi." } } }
    ]
  },
  c1_laman: {
    lineas: [
      { q: "laman", t: "I am the eldest, and I will not leave my house for a dream. Let our father go alone." },
      { q: "nefi", t: "Brother, if we stay, the city will be destroyed. The Lord has spoken to our father." },
      {
        eleccion: [
          {
            t: "«Come with us. We are a family.»",
            ef: { amor: 1 },
            sigue: [{ q: "laman", t: "You speak like a child. But if my mother goes, I will go too." }]
          },
          {
            t: "«The Lord has commanded it. There is no other way out.»",
            ef: { obediencia: 1 },
            sigue: [{ q: "laman", t: "Always with your words of faith. I will go, but do not expect me to be silent." }]
          }
        ]
      },
      { narracion: true, t: "Laman crosses his arms and looks away." }
    ]
  },
  c1_lemuel: {
    lineas: [
      { q: "lemuel", t: "I do not believe Jerusalem can be destroyed, as the prophets say. We have always lived here." },
      { q: "nefi", t: "Lemuel, the prophets have spoken. And our father has seen with his own eyes what is to come." },
      {
        eleccion: [
          {
            t: "«Ask our father and listen.»",
            ef: { obediencia: 1 },
            sigue: [{ q: "lemuel", t: "Very well. I will go, but do not ask me to understand." }]
          },
          {
            t: "«Stay if you wish. I will go with my father.»",
            ef: { fe: 1 },
            sigue: [{ q: "lemuel", t: "You will not leave me here. I will go with you." }]
          }
        ]
      },
      { narracion: true, t: "Lemuel shrugs his shoulders and goes to fetch his cloak." }
    ]
  },
  c1_sam: {
    lineas: [
      { q: "sam", t: "Nephi, I will go with you. Tell me what the Lord has shown you." },
      { q: "nefi", t: "Sam, the Lord has softened my heart, and I believe all the words my father has spoken." },
      {
        eleccion: [
          {
            t: "Tell him what you saw beside the rock.",
            ef: { fe: 1, amor: 1 },
            sigue: [{ q: "sam", t: "Then I also believe. I will not leave you alone, brother." }]
          },
          {
            t: "Ask him to help prepare the departure.",
            ef: { amor: 1 },
            sigue: [{ q: "sam", t: "Count me in. I will carry the tents." }]
          }
        ]
      },
      { narracion: true, t: "Sam smiles and goes to load the tents.", ef: { diario: { ref: "1 Nephi 2:5", texto: "Sam believes Nephi's words and decides to go with the family." } } }
    ]
  },
  c1_salida: {
    lineas: [
      { narracion: true, v: [2, 4], cita: true },
      { narracion: true, v: [2, 5], cita: true },
      { narracion: true, t: "You cross the south gate. Before you, the wilderness and the Red Sea." },
      { narracion: true, t: "And as soon as you cross, the world doubles over: the vision returns." },
      { narracion: true, v: [1, 8], cita: true, mostrar: ["pilar"], sonido: "campana", enfocar: "pilar" },
      { narracion: true, t: "The pillar, the throne, the one descending from heaven. You see it now: it weighs like a mountain." },
      { narracion: true, v: [1, 13], cita: true },
      { narracion: true, t: "Wo unto you, Jerusalem! Now you hear it within. Your father walks without looking back." },
      { narracion: true, t: "Endure. The vision passes; the city does not." },
      { narracion: true, v: [1, 14], cita: true, ocultar: ["pilar"], enfocar: "lehi" },
      { narracion: true, t: "Your father nods, as one who already knew. Now there are five of you who follow him.", ef: { diario: { ref: "1 Nephi 2:4-5", texto: "Lehi and his family leave Jerusalem toward the wilderness, beside the Red Sea. As they cross the south gate, Lehi's vision returned to Nephi: the pillar of fire, the throne, and «wo unto you, Jerusalem!». Nephi bore it and followed his father." } } }
    ]
  },

  // ---------- Chapter 2 ----------
  c2_dia2: {
    lineas: [
      { narracion: true, t: "You walk southward, along the shores of the Red Sea. The sun rises over the waters." },
      { narracion: true, v: [2, 5], cita: true },
      { q: "laman", t: "How long shall we wander in this wilderness? Our father has brought us out of the land of our inheritance for the mad imaginations of his heart.", ref: "1 Nephi 2:11" },
      { q: "lemuel", t: "I do not believe that great city of Jerusalem can be destroyed, as the prophets say.", ref: "1 Nephi 2:13" },
      {
        eleccion: [
          {
            t: "«The Lord has commanded my father. Let us follow.»",
            ef: { obediencia: 1 },
            sigue: [{ q: "laman", t: "You always talk as if you knew more than we do, who are your older brothers." }]
          },
          {
            t: "Stay silent and pray for them.",
            ef: { fe: 1, amor: 1 },
            sigue: [{ narracion: true, t: "You cry to the Lord in your heart for your brothers, as you will do many times in the wilderness.", ref: "1 Nephi 2:18" }]
          },
          {
            t: "Answer them harshly.",
            ef: { amor: -1 },
            sigue: [{ q: "sam", t: "Brother, do not mind them. I am going with you." }]
          }
        ]
      },
      { narracion: true, t: "The family keeps walking. The sea remains on the right.", ef: { diario: { ref: "1 Nephi 2:5, 11-13", texto: "The family travels beside the Red Sea. Laman and Lemuel murmur against their father." } } }
    ]
  },
  c2_dia3: {
    lineas: [
      { narracion: true, t: "Second day of travel. The wilderness stretches as far as the eye can see." },
      { q: "saria", t: "Children, eat something. The road is long." },
      { q: "sam", t: "Nephi, look at the sea. I had never seen such great waters." },
      { narracion: true, t: "As the evening falls, your father stops and raises his hand. A valley with a river is in sight." },
      { narracion: true, t: "You walk until it grows dark.", ef: { diario: { ref: "1 Nephi 2:6", texto: "Three days of travel through the wilderness." } } }
    ]
  },
  c2_llegada: {
    lineas: [
      { narracion: true, v: [2, 6], cita: true },
      { q: "lehi", t: "We will camp here. This valley is by the bank of a river of water." },
      { narracion: true, t: "You raise the tents. The Lord has guided you to this place.", ef: { diario: { ref: "1 Nephi 2:6", texto: "Lehi pitches his tent in a valley by a river, after three days of travel." } } }
    ]
  },
  c2_altar: {
    lineas: [
      { narracion: true, v: [2, 7], cita: true, enfocar: "lehi", gesto: { lehi: "alabar" } },
      { q: "lehi", t: "Give thanks to the Lord our God. He has brought us here." },
      { narracion: true, t: "The whole family gathers by the altar.", ef: { fe: 1, diario: { ref: "1 Nephi 2:7", texto: "Lehi builds an altar of stones and offers an offering to the Lord." } } }
    ]
  },
  c2_rio: {
    lineas: [
      { narracion: true, v: [2, 8], cita: true, enfocar: "lehi" },
      { narracion: true, v: [2, 9], cita: true, gesto: { lehi: "senalar" } },
      { q: "laman", t: "Why do you say that to me?" },
      { narracion: true, v: [2, 10], cita: true },
      { narracion: true, t: "Laman and Lemuel fall silent, with hard faces. They murmur against their father.", ref: "1 Nephi 2:11-12", ef: { diario: { ref: "1 Nephi 2:8-12", texto: "Lehi names the river Laman and urges Laman and Lemuel to become like the river and the valley." } } }
    ]
  },
  c2_poder: {
    lineas: [
      { narracion: true, v: [2, 14], cita: true, enfocar: "lehi", gesto: { lehi: "alabar", laman: "temblar", lemuel: "temblar", sam: "temblar" }, sonido: "campana" },
      { narracion: true, t: "No one dares speak against him. Then each returns to his own work.", gesto: { lehi: "quieto", laman: "quieto", lemuel: "quieto", sam: "quieto" }, ef: { fe: 1, diario: { ref: "1 Nephi 2:14", texto: "Lehi speaks with power in the valley of Lemuel; his sons tremble before him and dare not speak against him." } } }
    ]
  },
  c2_sam: {
    lineas: [
      { narracion: true, v: [2, 15], cita: true },
      { narracion: true, v: [2, 16], cita: true },
      { q: "nefi", t: "Sam, the Lord has visited me and softened my heart. I believe all the words my father has spoken." },
      {
        eleccion: [
          {
            t: "Declare to him the things the Lord has made manifest to you.",
            ef: { fe: 1, amor: 1 },
            sigue: [{ narracion: true, v: [2, 17], cita: true }]
          },
          {
            t: "Ask him if he believes your father's words.",
            ef: { amor: 1 },
            sigue: [
              { q: "sam", t: "Yes, Nephi. I believe you. I also want to follow the Lord." },
              { narracion: true, v: [2, 17], cita: true }
            ]
          }
        ]
      },
      { narracion: true, v: [2, 18], cita: true },
      { narracion: true, t: "Sam stays thoughtful, gazing at the river.", ef: { diario: { ref: "1 Nephi 2:16-18", texto: "Nephi cries to the Lord and believes the words of his father. He speaks to Sam, who believes. Laman and Lemuel will not listen." } } }
    ]
  },
  c2_senor: {
    lineas: [
      { narracion: true, t: "You kneel beside the altar and cry to the Lord with humility of heart.", gesto: { nefi: "arrodillado" } },
      { narracion: true, v: [2, 19], cita: true, sonido: "campana" },
      { narracion: true, v: [2, 20], cita: true },
      { narracion: true, v: [2, 22], cita: true },
      { narracion: true, t: "You rise with your heart full. The Lord has spoken to you.", gesto: { nefi: "quieto" }, ef: { fe: 2, diario: { ref: "1 Nephi 2:19-22", texto: "The Lord speaks to Nephi: blessed is he because of his faith; he shall be set as a ruler and teacher over his brothers." } } }
    ]
  },
  c2_sueno: {
    lineas: [
      { narracion: true, v: [3, 1], cita: true, enfocar: "lehi" },
      { narracion: true, v: [3, 2], cita: true },
      { q: "lehi", t: "Laban has the records of the Jews, as well as a genealogy of my ancestors, and they are engraven on plates of brass.", ref: "1 Nephi 3:3" },
      { narracion: true, v: [3, 4], cita: true },
      { narracion: true, v: [3, 5], cita: true },
      {
        eleccion: [
          {
            t: "«I will go and do what the Lord has commanded.»",
            ef: { obediencia: 2, fe: 1 },
            sigue: [
              { narracion: true, v: [3, 7], cita: true },
              { narracion: true, v: [3, 8], cita: true }
            ]
          },
          {
            t: "Ask why the Lord commands it.",
            ef: { obediencia: 1 },
            sigue: [
              { q: "lehi", t: "That we may preserve for our children the language of our fathers and the words of all the holy prophets.", ref: "1 Nephi 3:19-20" },
              { narracion: true, v: [3, 7], cita: true },
              { narracion: true, v: [3, 8], cita: true }
            ]
          }
        ]
      },
      { narracion: true, t: "On the next day, you and your brothers set out for Jerusalem.", ef: { diario: { ref: "1 Nephi 3:1-8", texto: "The Lord commands him to go to Laban's house for the records. Nephi answers: I will go and do what the Lord has commanded." } } }
    ]
  },

  // ---------- Chapter 3 ----------
  c3_deliberar: {
    lineas: [
      { narracion: true, v: [3, 9], cita: true },
      { narracion: true, v: [3, 10], cita: true },
      { q: "laman", t: "What our father asks of us is a hard thing. Laban is a powerful man." },
      { q: "nefi", t: "It is not my father who requires it, but the Lord. And he never gives commandments without preparing a way for them to be kept.", ref: "1 Nephi 3:5, 7" },
      { narracion: true, t: "Your brothers fall silent. You must decide who will go to Laban's house.", ef: { diario: { ref: "1 Nephi 3:9-10", texto: "Nephi and his brothers go up to Jerusalem and deliberate among themselves." } } }
    ]
  },
  c3_suertes: {
    lineas: [
      { narracion: true, v: [3, 11], cita: true },
      { q: "laman", t: "I will go. But if Laban does not give me the records, do not ask me to enter there again." },
      { narracion: true, t: "Laman heads for Laban's house. Follow him, but keep your distance." },
      { narracion: true, t: "Laban's house is to the northeast of the square.", ef: { diario: { ref: "1 Nephi 3:11", texto: "They cast lots, and the lot falls upon Laman, who goes to Laban's house." } } }
    ]
  },
  c3_amenaza: {
    lineas: [
      { narracion: true, t: "Laman enters Laban's house for the records from the brass plates.", ref: "1 Nephi 3:12", enfocar: "laban" },
      { narracion: true, v: [3, 13], cita: true, gesto: { laban: "reprender" }, sonido: "tension", crisis: { situacion: "miedo", texto: "Laban threatens to kill you. You are inside his house, with no way out, and beside you Laman trembles." } },
      { q: "laban", t: "Out of my presence! You shall not have the records. You are a thief, and I will kill you." },
      { narracion: true, v: [3, 14], cita: true, gesto: { laban: "quieto" } },
      { q: "laman", t: "He wants to kill me! I will not enter there again. Let us return with our father to the wilderness." },
      { narracion: true, t: "Laman comes back to you, trembling.", ef: { diario: { ref: "1 Nephi 3:11-14", texto: "Laban is filled with anger, casts Laman out of his presence, and threatens him with death." } } }
    ]
  },
  c3_persuadir: {
    lineas: [
      { q: "laman", t: "Let us return to the wilderness. Laban will not give us the records, and he wants to kill us." },
      { narracion: true, v: [3, 15], cita: true },
      {
        eleccion: [
          {
            t: "«Let us be faithful in keeping the commandments of the Lord.»",
            ef: { obediencia: 1 },
            sigue: [{ narracion: true, v: [3, 16], cita: true }]
          },
          {
            t: "Remind them that Jerusalem will be destroyed.",
            ef: { fe: 1 },
            sigue: [
              { narracion: true, v: [3, 17], cita: true },
              { narracion: true, v: [3, 18], cita: true }
            ]
          },
          {
            t: "Speak to them of the language of the fathers and of the prophets.",
            ef: { amor: 1, obediencia: 1 },
            sigue: [
              { narracion: true, v: [3, 19], cita: true },
              { narracion: true, v: [3, 20], cita: true }
            ]
          }
        ]
      },
      { narracion: true, v: [3, 21], cita: true },
      { narracion: true, v: [3, 22], cita: true, ef: { objeto: "bienes" } },
      { narracion: true, t: "You return to Laban's house with the gold, the silver, and the precious things.", ef: { diario: { ref: "1 Nephi 3:15-22", texto: "Nephi persuades his brothers. They gather their gold, silver, and precious things to offer them for the records." } } }
    ]
  },
  c3_codicia: {
    lineas: [
      { narracion: true, v: [3, 23], cita: true, enfocar: "laban" },
      { narracion: true, v: [3, 24], cita: true },
      { q: "laban", t: "Gold and silver for a few records? Bring them here.", gesto: { laban: "senalar" } },
      { narracion: true, v: [3, 25], cita: true, sonido: "tension", gesto: { laban: "reprender" } },
      { narracion: true, v: [3, 26], cita: true, ef: { quitarObjeto: "bienes" } },
      { narracion: true, t: "Laban's servants are coming for you. Run!", ef: { diario: { ref: "1 Nephi 3:23-26", texto: "Laban covets their goods, casts them out, and orders his servants to kill them. They flee and abandon their goods." } } }
    ]
  },
  // The challenge of the flight: Laban's servants pursue the family.
  c3_huir: {
    lineas: [
      { narracion: true, t: "Stones and clubs fly around you. Do not stop." }
    ]
  },
  c3_huir_exito: {
    lineas: [
      { narracion: true, t: "The servants fall back for a moment. Run to the cleft of the rock!" }
    ]
  },
  c3_huir_fallo: {
    lineas: [
      { narracion: true, t: "Laban's servants have caught you. Try again." }
    ]
  },
  c3_oquedad: {
    lineas: [
      { narracion: true, v: [3, 27], cita: true },
      { q: "laman", t: "It is all your fault, Nephi, and our father's. Because of you we have lost our goods, and now they pursue us.", gesto: { laman: "golpear" } },
      { narracion: true, v: [3, 28], cita: true },
      { narracion: true, t: "Your older brothers beat you and Sam with a club.", ef: { diario: { ref: "1 Nephi 3:27-28", texto: "They hide in the cleft of a rock. Laman and Lemuel, irritated, beat their younger brothers with a club." } } }
    ]
  },
  c3_angel: {
    lineas: [
      { narracion: true, t: "As they beat you with the club, a light fills the cleft.", mostrar: ["angel"], sonido: "campana" },
      { narracion: true, v: [3, 29], cita: true, enfocar: "angel", gesto: { laman: "temblar", lemuel: "temblar" } },
      { narracion: true, v: [3, 30], cita: true, ocultar: ["angel"] },
      {
        eleccion: [
          {
            t: "«The Lord has commanded us. Let us go up again to Jerusalem.»",
            ef: { fe: 1, obediencia: 1 },
            sigue: [{ q: "nefi", t: "The Lord is more powerful than all the earth. Let us go up, and he will deliver us." }]
          },
          {
            t: "Stay silent and give thanks to the Lord.",
            ef: { fe: 2 },
            sigue: [{ narracion: true, t: "You are grateful in your heart. The peace of the Lord stays with you." }]
          }
        ]
      },
      { narracion: true, v: [3, 31], cita: true, gesto: { laman: "quieto", lemuel: "quieto" }, ef: { diario: { ref: "1 Nephi 3:29-31", texto: "An angel of the Lord appears and rebukes Laman and Lemuel: the Lord will deliver Laban into their hands." } } }
    ]
  },
  c3_subamos: {
    lineas: [
      { narracion: true, v: [4, 1], cita: true, enfocar: "sam" },
      { narracion: true, v: [4, 2], cita: true },
      { narracion: true, v: [4, 3], cita: true },
      { narracion: true, v: [4, 4], cita: true },
      { narracion: true, t: "Your brothers still murmur, but they follow you.", ef: { diario: { ref: "1 Nephi 4:1-4", texto: "Nephi urges his brothers to go up again to Jerusalem. They murmur, but they follow him." } } }
    ]
  },

  // ---------- Chapter 4 ----------
  c4_laban: {
    lineas: [
      { narracion: true, v: [4, 5], cita: true },
      { narracion: true, v: [4, 6], cita: true },
      { narracion: true, v: [4, 7], cita: true },
      { narracion: true, v: [4, 8], cita: true, enfocar: "laban" },
      { narracion: true, v: [4, 9], cita: true },
      { narracion: true, t: "Your heart beats hard. The Spirit is with you.", ef: { diario: { ref: "1 Nephi 4:5-9", texto: "At night, Nephi enters the city guided by the Spirit and finds Laban drunk, fallen upon the ground." } } }
    ]
  },
  c4_espiritu: {
    lineas: [
      { narracion: true, v: [4, 10], cita: true, sonido: "tension", crisis: { situacion: "duda", texto: "The voice of the Spirit tightens your chest: «kill him». But your own voice says you have never shed blood." } },
      {
        eleccion: [
          {
            t: "«I have never shed human blood.»",
            ef: { fe: 1 },
            sigue: [
              { narracion: true, v: [4, 11], cita: true },
              { narracion: true, v: [4, 12], cita: true }
            ]
          },
          {
            t: "«The Lord has placed him in my hands.»",
            ef: { obediencia: 1 },
            sigue: [{ narracion: true, v: [4, 12], cita: true }]
          }
        ]
      },
      { narracion: true, v: [4, 13], cita: true },
      { narracion: true, v: [4, 14], cita: true },
      { narracion: true, v: [4, 15], cita: true },
      { narracion: true, v: [4, 16], cita: true },
      { narracion: true, v: [4, 17], cita: true },
      { narracion: true, t: "You obey the voice of the Spirit.", fundido: true },
      { narracion: true, v: [4, 18], cita: true, ocultar: ["laban"] },
      { narracion: true, v: [4, 19], cita: true, ef: { objeto: "espada", aspecto: { tunica: 0x4a2a5a, manto: 0x8a2f3a } } },
      { narracion: true, t: "You gird on Laban's sword and clothe yourself in his clothing.", ef: { objeto: "ropas" } },
      { narracion: true, t: "You walk toward Laban's treasure.", ef: { diario: { ref: "1 Nephi 4:10-19", texto: "The Spirit constrains Nephi to kill Laban. Nephi obeys and takes his clothing and his sword." } } }
    ]
  },
  c4_zoram1: {
    lineas: [
      { narracion: true, v: [4, 20], cita: true, enfocar: "zoram" },
      { narracion: true, v: [4, 21], cita: true },
      { q: "nefi", v: [4, 24], cita: true },
      { narracion: true, v: [4, 25], cita: true },
      { narracion: true, v: [4, 26], cita: true },
      { narracion: true, t: "Zoram believes you are Laban. He takes the brass plates and follows you.", ef: { objeto: "planchas", diario: { ref: "1 Nephi 4:20-27", texto: "Nephi, clothed in Laban's clothing, commands Zoram to carry the brass plates out of the walls." } } }
    ]
  },
  c4_hermanos: {
    lineas: [
      { narracion: true, v: [4, 28], cita: true },
      { narracion: true, v: [4, 29], cita: true },
      { q: "nefi", t: "It is I, Nephi! Do not fear." },
      { narracion: true, t: "Your brothers draw near, still cautiously.", ef: { diario: { ref: "1 Nephi 4:28-29", texto: "Nephi's brothers flee when they see him in Laban's clothing. He calls them, and they cease to flee." } } }
    ]
  },
  c4_zoram2: {
    lineas: [
      { narracion: true, v: [4, 30], cita: true, enfocar: "zoram" },
      { narracion: true, v: [4, 31], cita: true },
      { narracion: true, v: [4, 32], cita: true, crisis: { situacion: "confianza", texto: "Zoram does not believe you. He thinks you are Laban, and if you convince him he will kill you. You must say it with a trembling voice." } },
      {
        eleccion: [
          {
            t: "«The Lord has commanded us to do this.»",
            ef: { obediencia: 1, fe: 1 },
            sigue: [{ narracion: true, v: [4, 34], cita: true }]
          },
          {
            t: "«If you come down into the wilderness, there will be a place for you among us.»",
            ef: { amor: 2 },
            sigue: [
              { narracion: true, v: [4, 33], cita: true },
              { narracion: true, v: [4, 34], cita: true }
            ]
          }
        ]
      },
      { narracion: true, v: [4, 35], cita: true },
      { narracion: true, v: [4, 36], cita: true },
      { narracion: true, v: [4, 37], cita: true },
      { narracion: true, v: [4, 38], cita: true },
      { narracion: true, t: "You set out for the wilderness with the brass plates and with Zoram.", ef: { diario: { ref: "1 Nephi 4:30-38", texto: "Zoram takes courage from Nephi's words and swears to go with them into the wilderness. They set out with the brass plates." } } }
    ]
  },

  // ---------- Chapter 5 ----------
  c5_llegada: {
    lineas: [
      { narracion: true, v: [5, 1], cita: true, enfocar: "lehi", gesto: { lehi: "alabar" } },
      { q: "lehi", t: "My children! You have returned with the records!" },
      { narracion: true, t: "Your mother steps forward and embraces you one by one.", ef: { diario: { ref: "1 Nephi 5:1", texto: "Nephi and his brothers return to their father. Lehi is filled with joy, and Sariah rejoices exceedingly." } } }
    ]
  },
  c5_saria: {
    lineas: [
      { narracion: true, v: [5, 2], cita: true, enfocar: "saria" },
      { narracion: true, v: [5, 3], cita: true },
      {
        eleccion: [
          {
            t: "«The Lord has protected your children, mother.»",
            ef: { fe: 1 },
            sigue: [{ narracion: true, v: [5, 8], cita: true }]
          },
          {
            t: "Embrace her and ask her not to be afraid.",
            ef: { amor: 2 },
            sigue: [
              { narracion: true, t: "Your mother weeps and embraces you. Then she speaks, in a firm voice." },
              { narracion: true, v: [5, 8], cita: true }
            ]
          },
          {
            t: "Tell her how the Lord delivered you from Laban.",
            ef: { fe: 1, obediencia: 1 },
            sigue: [{ narracion: true, v: [5, 8], cita: true }]
          }
        ]
      },
      { narracion: true, t: "Sariah smiles through her tears.", ef: { amor: 1, diario: { ref: "1 Nephi 5:2-8", texto: "Sariah, who had complained against Lehi, now knows for certain that the Lord has protected her children." } } }
    ]
  },
  c5_consuelo: {
    lineas: [
      { narracion: true, v: [5, 4], cita: true, enfocar: "lehi" },
      { narracion: true, v: [5, 5], cita: true },
      { narracion: true, v: [5, 6], cita: true },
      { narracion: true, v: [5, 7], cita: true },
      { narracion: true, v: [5, 9], cita: true, gesto: { lehi: "alabar" } },
      { narracion: true, t: "The whole family rejoices and offers sacrifices to the Lord.", gesto: { lehi: "quieto" }, ef: { fe: 1, diario: { ref: "1 Nephi 5:4-9", texto: "Lehi comforts Sariah. The family rejoices and offers sacrifices and burnt offerings to the Lord." } } }
    ]
  },
  c5_planchas: {
    lineas: [
      { narracion: true, v: [5, 10], cita: true, enfocar: "lehi" },
      { narracion: true, v: [5, 11], cita: true },
      { narracion: true, v: [5, 12], cita: true },
      { narracion: true, v: [5, 13], cita: true },
      { narracion: true, v: [5, 14], cita: true },
      { narracion: true, v: [5, 16], cita: true },
      { narracion: true, v: [5, 17], cita: true, gesto: { lehi: "alabar" } },
      { narracion: true, v: [5, 18], cita: true },
      { narracion: true, v: [5, 19], cita: true },
      { narracion: true, t: "The Lord has given you the records. They are of great worth to you.", gesto: { lehi: "quieto" }, ef: { fe: 2, diario: { ref: "1 Nephi 5:10-19", texto: "Lehi examines the brass plates: they contain the five books of Moses, the prophecies of the prophets, and the genealogy of his parents, which descends from Joseph." } } }
    ]
  },
  c5_cierre: {
    lineas: [
      { narracion: true, v: [5, 20], cita: true, enfocar: "lehi" },
      { narracion: true, v: [5, 21], cita: true },
      { narracion: true, v: [5, 22], cita: true },
      { narracion: true, t: "You keep the plates with the tents. The journey continues toward the land of promise.", ef: { diario: { ref: "1 Nephi 5:20-22", texto: "Nephi and Lehi have kept the commandments of the Lord and obtained the records, which are of great worth to their children." } } }
    ]
  },

  // The labor of chapter 5: sowing the garden of the valley.
  c5_sembrar: {
    lineas: [
      { narracion: true, t: "Your father has divided the seeds among the little piles. You must sow them one by one.", ref: "1 Nephi 5:11" }
    ]
  },
  c5_sembrar_exito: {
    lineas: [
      { narracion: true, t: "The garden is sown. In its time it will be a true garden.", ef: { fe: 1 } }
    ]
  },
  c5_sembrar_fallo: {
    lineas: [
      { narracion: true, t: "The seed has fallen outside the furrow. Pick it up and sow it again." }
    ]
  },

  // ---------- Chapter 6 ----------
  c6_proposito: {
    lineas: [
      { narracion: true, t: "Your father sits beside the brass plates, with the day of his writing nearly finished.", ref: "1 Nephi 6:1" },
      { q: "lehi", t: "Nephi, my son, there are things which I have not written on these plates. And I want you to know why.", ref: "1 Nephi 6:3-4" },
      { narracion: true, v: [6, 4], cita: true },
      { narracion: true, v: [6, 5], cita: true },
      { narracion: true, v: [6, 6], cita: true },
      {
        eleccion: [
          {
            t: "«I will write for the Lord, not for myself.»",
            ef: { fe: 1, obediencia: 1 },
            sigue: [
              { q: "lehi", t: "That is so, son. The glory belongs to the Lord, not to the one who writes." },
              { narracion: true, t: "Your father returns to his plates with a new peace in his face." }
            ]
          },
          {
            t: "«And the genealogy? Will you not write it?»",
            ef: { fe: 1 },
            sigue: [
              { q: "lehi", t: "It is in the records which I carry with me. It is enough for me to say that we are descendants of Joseph." },
              { narracion: true, v: [6, 2], cita: true }
            ]
          }
        ]
      },
      { narracion: true, t: "The records are sealed. Your father looks at them as one looks at a sacred charge.", ef: { diario: { ref: "1 Nephi 6:1-6", texto: "Lehi explains that he writes the records to bring men to the God of Abraham, Isaac, and Jacob, not for his own glory." } } }
    ]
  },
  c6_mandato: {
    lineas: [
      { q: "lehi", t: "Sit down, Nephi. I want to speak to you of what the Lord has told me concerning our family.", ref: "1 Nephi 7:1" },
      { narracion: true, v: [7, 1], cita: true },
      { narracion: true, t: "Your father looks toward the camp where your brothers sleep.", ref: "1 Nephi 7:1" },
      {
        eleccion: [
          {
            t: "«I am listening, father.»",
            ef: { obediencia: 2 },
            sigue: [
              { narracion: true, v: [7, 2], cita: true },
              { q: "lehi", t: "The Lord commands that you and your brothers return to Jerusalem, and that you bring Ishmael and his family there, to come down into the wilderness with us." }
            ]
          },
          {
            t: "«And the wives? My father has just said it.»",
            ef: { fe: 1 },
            sigue: [
              { q: "lehi", t: "Yes. The Lord wants his sons to take women as wives, to raise up a posterity for Him in the land of promise." },
              { narracion: true, v: [7, 1], cita: true }
            ]
          }
        ]
      },
      { narracion: true, t: "The journey is long. Your father hands you the commandment with the weight of iron and of light.", ef: { diario: { ref: "1 Nephi 7:1-2", texto: "The Lord commands Nephi and his brothers to return to Jerusalem and to bring Ishmael and his family into the wilderness." } } }
    ]
  },
  c6_silencio: {
    lineas: [
      { q: "lehi", t: "Nephi, my son, do you understand what I have written on the plates?" },
      { q: "nefi", t: "Yes, father. That the Lord has opened a way, and that we must preserve it for our children." },
      {
        eleccion: [
          {
            t: "«I will keep the commandments.»",
            ef: { obediencia: 2, fe: 1 },
            sigue: [{ q: "lehi", t: "Good. Then the commandments which the Lord has given are kept for our children, and also for our children's children." }]
          },
          {
            t: "«I will keep it in my heart, as I did with your vision.»",
            ef: { fe: 2, amor: 1 },
            sigue: [{ q: "lehi", t: "That is what I ask. The heart that remembers is the heart that inherits the faith." }]
          }
        ]
      },
      { narracion: true, t: "Your father embraces you and then returns to his plates. Outside, the wind moves the tents.", ef: { amor: 1, diario: { ref: "1 Nephi 6:6", texto: "Nephi commits to keep the commandments and to carry the brass plates to his descendants." } } }
    ]
  },

  // ---------- Chapter 7 ----------
  c7_mision: {
    lineas: [
      { narracion: true, t: "Dawn barely lights the camp. Your father calls you aside, away from the tents." },
      { q: "lehi", t: "Nephi, depart now. Go to the house of Ishmael and tell him that the Lord has given him a commandment for himself and for his house.", ref: "1 Nephi 7:2-4" },
      { narracion: true, v: [7, 2], cita: true },
      { narracion: true, v: [7, 3], cita: true },
      {
        eleccion: [
          {
            t: "«I will go, and I will bring his family with us.»",
            ef: { obediencia: 2, amor: 1 },
            sigue: [{ q: "lehi", t: "The Lord has softened the heart of Ishmael, and of those of his house. Do not fear." }]
          },
          {
            t: "«And if he refuses?»",
            ef: { fe: 1 },
            sigue: [
              { q: "lehi", t: "Then I will speak with him again. The Lord commands nothing without preparing the way." }
            ]
          }
        ]
      },
      { narracion: true, t: "You look to the north, toward the land of Judah, where Ishmael's house is.", ef: { diario: { ref: "1 Nephi 7:2-3", texto: "Nephi and his brothers travel once more through the wilderness to go up to Jerusalem, to the house of Ishmael." } } }
    ]
  },
  c7_ismael: {
    lineas: [
      { narracion: true, t: "Ishmael's house is at the foot of the wall. A white-bearded man waits for you at the door." },
      { narracion: true, v: [7, 4], cita: true },
      { q: "ismael", t: "You are the one who has come in the name of the Lord, the one who lives in the wilderness. Speak, and I will listen." },
      { q: "nefi", t: "The Lord has commanded my father that we return to Jerusalem and bring you and your family into the wilderness, to the tent of our father." },
      {
        eleccion: [
          {
            t: "«The Lord has chosen you.»",
            ef: { fe: 1, obediencia: 1 },
            sigue: [
              { q: "ismael", t: "He has not chosen us. He has asked us to give him ear. And we will give him ear." }
            ]
          },
          {
            t: "«Come with us into the wilderness.»",
            ef: { amor: 2 },
            sigue: [{ q: "ismael", t: "We will go. My whole house will go with you." }]
          }
        ]
      },
      { narracion: true, t: "Ishmael calls his wife and his children. The whole house gathers in the courtyard.", ef: { diario: { ref: "1 Nephi 7:4", texto: "Nephi and his brothers arrive at the house of Ishmael, find favor in his eyes, and declare to him the words of the Lord." } } }
    ]
  },
  c7_familia: {
    lineas: [
      { narracion: true, t: "In the courtyard, Ishmael's family sets down their goods and listens. The Lord softens their hearts." },
      { narracion: true, v: [7, 5], cita: true },
      { q: "ismaelEsposa", t: "If the Lord commands it, there is no house that can hold us back. We will prepare our bundles." },
      { q: "ismaelHijo", t: "I will go too. And my sisters." },
      {
        eleccion: [
          {
            t: "«The Lord will prepare the way.»",
            ef: { fe: 1 },
            sigue: [{ narracion: true, t: "Ishmael's family sets out: they load the camels and close the door of the house." }]
          },
          {
            t: "Help them load their bundles.",
            ef: { amor: 2, obediencia: 1 },
            sigue: [{ narracion: true, t: "You load the bundles alongside them. Ishmael's family sets out." }]
          }
        ]
      },
      { narracion: true, t: "You set out back for the wilderness with Ishmael's family.", ef: { diario: { ref: "1 Nephi 7:5", texto: "The Lord softens the heart of Ishmael and of his house, and they travel with Nephi into the wilderness, to the tent of his father." } } }
    ]
  },
  c7_rebelion: {
    lineas: [
      { narracion: true, t: "In the midst of the wilderness the group stops. Laman and Lemuel look toward the walls." },
      { q: "laman", t: "I have seen my two nephews. I have seen Ishmael's wife and his daughters. Why should they not have what we have?", ref: "1 Nephi 7:6" },
      { narracion: true, v: [7, 7], cita: true },
      {
        eleccion: [
          {
            t: "«If you return to Jerusalem, you shall also perish.»",
            ef: { fe: 1 },
            sigue: [
              { narracion: true, v: [7, 15], cita: true },
              { q: "laman", t: "You are not my father! I did not ask your advice." }
            ]
          },
          {
            t: "«Follow me; I know the Lord will forgive us.»",
            ef: { amor: 1, obediencia: 1 },
            sigue: [{ q: "laman", t: "Do not trust your own tongue, Nephi. Tell us the same thing again and change the subject." }]
          }
        ]
      },
      { narracion: true, t: "Suddenly, Laman and Lemuel spring upon you.", atado: true, enfocar: "nefi" },
      { narracion: true, v: [7, 16], cita: true },
      { narracion: true, t: "They have abandoned you in the wilderness, bound, for the wild beasts to devour you.", ef: { diario: { ref: "1 Nephi 7:6-7, 15-16", texto: "Laman, Lemuel, and the sons of Ishmael rebel against Nephi and against Sam, and bind him with cords to abandon him in the wilderness." } } }
    ]
  },
  c7_atado: {
    lineas: [
      { narracion: true, t: "The cords tighten your wrists and ankles. The rebels move away without looking back.", ef: { diario: { ref: "1 Nephi 7:16-18", texto: "Nephi's brothers bound him and abandoned him in the wilderness. Nephi cried to the Lord asking that he be delivered from the hands of his brothers." } } },
      { narracion: true, v: [7, 17], cita: true, crisis: { situacion: "peligro", texto: "Alone, bound, in the wilderness. The wild beasts smell the blood. You must cry to the Lord." } },
      {
        eleccion: [
          {
            t: "«O Lord, deliver me from the hands of my brothers!»",
            ef: { fe: 2 },
            sigue: [{ narracion: true, v: [7, 18], cita: true }]
          },
          {
            t: "«O Lord, give me strength to break these bands!»",
            ef: { fe: 1, obediencia: 2 }
          }
        ]
      }
    ]
  },
  // The challenge of the bands: the Lord hears the cry, and Nephi struggles until he breaks free.
  c7_atado_reto: {
    lineas: [
      { narracion: true, t: "The Lord has heard your cry. Struggle against the cords until they fall." }
    ]
  },
  c7_atado_exito: {
    lineas: [
      { narracion: true, t: "The bands of your hands and your feet fall to the ground. You rise, alone.", atado: false, sonido: "desatado" },
      { narracion: true, t: "Your brothers are filled with anger again and spring upon you.", acercar: ["laman", "lemuel"], ef: { diario: { ref: "1 Nephi 7:17-18", texto: "Nephi prays to the Lord, and the bands of his hands and feet are loosed; the anger of his brothers cannot prevail against the Lord." } } }
    ]
  },
  c7_atado_fallo: {
    lineas: [
      { narracion: true, t: "The cords tighten more and do not give. Cry to the Lord again." }
    ]
  },
  c7_perdono: {
    lineas: [
      { narracion: true, t: "A daughter of Ishmael, with her mother and a son, steps between you and your brothers.", acercar: ["ismaelHija1", "ismaelEsposa", "ismaelHijo"] },
      { narracion: true, v: [7, 19], cita: true },
      { narracion: true, v: [7, 20], cita: true },
      {
        eleccion: [
          {
            t: "«I forgive you, truly.»",
            ef: { amor: 2, fe: 1 },
            sigue: [
              { q: "nefi", t: "I sincerely forgive you all that you have done to me. Ask the Lord to forgive you also." },
              { narracion: true, v: [7, 21], cita: true }
            ]
          },
          {
            t: "Stay silent and let them speak.",
            ef: { amor: 1 },
            sigue: [
              { narracion: true, v: [7, 20], cita: true },
              { narracion: true, t: "Your silence takes the weight of the guilt from them." }
            ]
          }
        ]
      },
      { narracion: true, t: "Ishmael's family prays to the Lord. The journey resumes.", ef: { diario: { ref: "1 Nephi 7:19-21", texto: "Ishmael's daughter and her mother soften the hearts of the brothers; Nephi forgives and urges them to seek forgiveness from the Lord." } } }
    ]
  },
  c7_vuelta: {
    lineas: [
      { narracion: true, t: "The sun falls on the tents. Ishmael's family joins yours, and the camp grows." },
      { narracion: true, v: [7, 22], cita: true },
      { q: "ismael", t: "We have received the commandment of the Lord, and we have received it with joy." },
      { narracion: true, t: "For the first time, two families in a single camp: Lehi and Ishmael.", ef: { diario: { ref: "1 Nephi 7:22", texto: "All the house of Ishmael comes to the tent of Lehi and offers sacrifices and burnt offerings to the Lord." } } }
    ]
  },

  // The branch of chapter 7 when obedience is low: they do not listen to you and
  // they shoot at you. The same chapter, played in another way.
  c7_atado_flechas: {
    lineas: [
      { narracion: true, t: "The cords tighten your wrists and ankles. The rebels move away without looking back." },
      { narracion: true, t: "You paid no attention to them, and they paid none to you. Both come back with the bow." },
      { narracion: true, v: [7, 17], cita: true, crisis: { situacion: "peligro", texto: "Alone, bound, in the wilderness. And now the arrows. You must cry to the Lord." } }
    ]
  },
  c7_flechas_reto: {
    lineas: [
      { narracion: true, t: "Your brothers' arrows whistle past your head. Duck down and endure until dawn." }
    ]
  },
  c7_flechas_exito: {
    lineas: [
      { narracion: true, t: "The arrows run out before your patience does. The cords are still on, but the Lord has heard you." }
    ]
  },
  c7_flechas_fallo: {
    lineas: [
      { narracion: true, t: "An arrow has struck you full. The cords tighten further." }
    ]
  },

  // ---------- Chapter 8 ----------
  c8_semillas: {
    lineas: [
      { narracion: true, t: "One year later, the camp gathers the two families together. There are seeds among the tents." },
      { narracion: true, v: [8, 1], cita: true },
      { q: "lehi", t: "I have gathered seeds of every kind, of all grains, and of every kind of fruit. And I have had a dream.", ref: "1 Nephi 8:2" },
      { narracion: true, v: [8, 2], cita: true },
      {
        eleccion: [
          {
            t: "«I will listen to your vision, father.»",
            ef: { obediencia: 2, fe: 1 },
            sigue: [{ q: "lehi", t: "Then you will know why I rejoice for you and for Sam, and why I fear for the other two." }]
          },
          {
            t: "«And the seeds? What do you keep them for?»",
            ef: { fe: 1 },
            sigue: [{ q: "lehi", t: "To sow when we find the land the Lord has prepared for us. The wilderness is not the destination; it is the way." }]
          }
        ]
      },
      { narracion: true, t: "Your father sits in the shade of the tent, with his eyes closed.", ef: { diario: { ref: "1 Nephi 8:1-2", texto: "Lehi has gathered seeds of every kind and begins to relate his dream or vision." } } }
    ]
  },
  c8_vision: {
    lineas: [
      { q: "lehi", t: "I beheld a man clothed in a white robe. He stood before me and commanded me to follow him.", ref: "1 Nephi 8:5-6" , sonido: "amanecer" },
      { narracion: true, v: [8, 7], cita: true },
      { narracion: true, v: [8, 8], cita: true },
      { narracion: true, v: [8, 9], cita: true },
      {
        eleccion: [
          {
            t: "«What did you see afterwards, father?»",
            ef: { fe: 1 },
            sigue: [
              { narracion: true, v: [8, 10], cita: true },
              { narracion: true, v: [8, 11], cita: true }
            ]
          },
          {
            t: "«Prove his words: is it the Lord who sends you?»",
            ef: { obediencia: 1, fe: 1 },
            sigue: [
              { q: "lehi", t: "I followed him. And there I cried to the Lord for mercy, and then I saw a large and spacious field." },
              { narracion: true, v: [8, 9], cita: true }
            ]
          }
        ]
      },
      { narracion: true, t: "In the field of the vision there is a tree. Its fruit is desirable to make one happy.", ef: { diario: { ref: "1 Nephi 8:5-11", texto: "In his vision, Lehi follows a man in a white robe, passes through a dark wilderness, and sees a tree whose fruit is desirable and sweet." } } }
    ]
  },
  c8_arbol: {
    lineas: [
      { narracion: true, t: "Your father opens his eyes. There are tears in them, and he smiles." },
      { q: "lehi", t: "I saw the tree, and its fruit was of the most sweet, surpassing everything I had tasted before. And my soul was filled with immense joy." },
      { narracion: true, v: [8, 11], cita: true },
      { narracion: true, v: [8, 12], cita: true },
      { narracion: true, t: "Beside the tree runs a river of water, with its source not far away.", ref: "1 Nephi 8:13-14" },
      {
        eleccion: [
          {
            t: "«Who were at the spring?»",
            ef: { fe: 1 },
            sigue: [{ narracion: true, v: [8, 14], cita: true }]
          },
          {
            t: "«You wanted our family to share in that fruit.»",
            ef: { amor: 2 },
            sigue: [
              { narracion: true, v: [8, 12], cita: true },
              { q: "lehi", t: "I desired that my family might also partake of it, for I knew that its fruit was preferable to all others." }
            ]
          }
        ]
      },
      { narracion: true, t: "Your father asks you to see the spring with your own eyes.", ef: { diario: { ref: "1 Nephi 8:10-14", texto: "Lehi eats of the fruit of the tree in the vision and desires that his family partake of it; beside the tree there is a river with its source." } } }
    ]
  },
  c8_fruto: {
    lineas: [
      { narracion: true, t: "The spring is clear and fresh. On the bank, your mother and Sam wait for you, as in the vision.", sonido: "agua" },
      { narracion: true, v: [8, 14], cita: true },
      { narracion: true, v: [8, 16], cita: true },
      {
        eleccion: [
          {
            t: "Eat of the fruit.",
            ef: { fe: 2, amor: 1 },
            sigue: [
              { narracion: true, t: "The fruit is the sweetest you have ever tasted. My soul fills with joy." },
              { narracion: true, v: [8, 11], cita: true }
            ]
          },
          {
            t: "Wave to your mother and Sam to come closer.",
            ef: { amor: 2, fe: 1 },
            sigue: [
              { narracion: true, t: "Your mother and Sam come closer and stay at your side.", acercar: ["saria", "sam"] },
              { narracion: true, v: [8, 15], cita: true },
              { narracion: true, v: [8, 16], cita: true }
            ]
          }
        ]
      },
      { narracion: true, t: "Your mother and Sam eat of the fruit. Your father, in the tent, smiles without knowing it.", ef: { diario: { ref: "1 Nephi 8:14-16", texto: "At the spring in the vision, Sariah, Sam, and Nephi eat of the fruit of the tree." , sonido: "fruto" } } }
    ]
  },
  c8_laman: {
    lineas: [
      { narracion: true, t: "Across the river, Laman and Lemuel sit with their hands between their knees. They do not move." },
      { narracion: true, v: [8, 17], cita: true },
      { narracion: true, v: [8, 18], cita: true },
      {
        eleccion: [
          {
            t: "Go to them and ask them to eat of the fruit.",
            ef: { amor: 2, obediencia: 1 },
            sigue: [
              { q: "laman", t: "No. Leave it, Nephi. Each has his own ideas.", enfocar: "laman" },
              { narracion: true, t: "They do not move from the spot." }
            ]
          },
          {
            t: "Respect their decision and let them be.",
            ef: { fe: 1 },
            sigue: [{ narracion: true, v: [8, 18], cita: true }]
          }
        ]
      },
      { narracion: true, t: "Along the bank of the river shines a bar of iron, leading to the tree.", ref: "1 Nephi 8:19", ef: { diario: { ref: "1 Nephi 8:17-19", texto: "Laman and Lemuel would not draw near to the tree; along the river there stretches a bar of iron leading to the tree." } } }
    ]
  },
  c8_vapor: {
    lineas: [
      { narracion: true, v: [8, 19], cita: true },
      { narracion: true, v: [8, 20], cita: true },
      { narracion: true, v: [8, 23], cita: true },
      { narracion: true, v: [8, 24], cita: true },
      {
        eleccion: [
          {
            t: "Grasp the iron bar.",
            ef: { fe: 1, obediencia: 1 },
            sigue: [
              { narracion: true, t: "The metal is warm under your hand. The bar does not move, but it holds." },
              { narracion: true, v: [8, 24], cita: true }
            ]
          },
          {
            t: "Watch those who grasp it.",
            ef: { fe: 2 },
            sigue: [
              { narracion: true, v: [8, 24], cita: true },
              { narracion: true, v: [8, 25], cita: true }
            ]
          }
        ]
      },
      { narracion: true, t: "On the other side of the river, a large and spacious building, filled with people who point.", ref: "1 Nephi 8:26-28", ef: { diario: { ref: "1 Nephi 8:20-28", texto: "A cloud of darkness covers the path; those who grasp the iron bar pass through the darkness and eat of the fruit, while others are lost." } } }
    ]
  },
  c8_preocupacion: {
    lineas: [
      { narracion: true, t: "Back at the camp, your father awaits you with a serious expression." },
      { narracion: true, v: [8, 36], cita: true, crisis: { situacion: "afliccion", texto: "Your father weeps over his sons. He fears that the anger of the Lord will destroy them, and you do not know what to say." } },
      {
        eleccion: [
          {
            t: "«I shall exhort them with all the feeling of a tender father.»",
            ef: { amor: 2, obediencia: 1 },
            sigue: [
              { narracion: true, v: [8, 37], cita: true },
              { q: "lehi", t: "Write it down, and tell them that I will preach to them. Perhaps the Lord will have mercy on them and not cast them away." }
            ]
          },
          {
            t: "«I shall keep the fruit in my heart and be silent.»",
            ef: { fe: 2 },
            sigue: [{ narracion: true, v: [8, 36], cita: true }]
          }
        ]
      },
      { narracion: true, v: [8, 38], cita: true },
      { narracion: true, t: "Your father commands them to keep the commandments of the Lord, and ceases speaking to them.", ef: { diario: { ref: "1 Nephi 8:36-38", texto: "Lehi fears that Laman and Lemuel will be cast out; he exhorts them with tender fatherliness and commands them to keep the commandments of the Lord." } } }
    ]
  },

  // ---------- Chapter 9: the two sets of plates ----------
  c9_escucha: {
    lineas: [
      { narracion: true, t: "Your father speaks in the tent and the family listens in silence. You, the youngest, miss no word." },
      { narracion: true, v: [9, 1], cita: true, enfocar: "lehi" },
      { q: "lehi", t: "My son, the Lord has shown me things that cannot be written on these plates. Someday you will have to write them yourself." },
      { narracion: true, t: "Your father looks at you in a way you have not seen before: as if he were handing you something." }
    ]
  },
  c9_mandato: {
    lineas: [
      { narracion: true, t: "On the stand lie the brass plates of Jerusalem. Beside them, two new sets, unengraved." },
      { narracion: true, v: [9, 2], cita: true, sonido: "escribir" },
      { narracion: true, v: [9, 3], cita: true },
      { q: "nefi", t: "A commandment from the Lord: to make these plates, that the ministry of my people may be written upon them." },
      { narracion: true, t: "You run your hand over the smooth metal. You do not know why, but you know who has commanded it.", ef: { diario: { ref: "1 Nephi 9:2-4", texto: "The Lord commanded Nephi to make two sets of brass plates: one for the ministry and the prophecies of his people, and another for the history of the kings and the wars." } } }
    ]
  },
  c9_proposito: {
    lineas: [
      { narracion: true, t: "You wet the stylus and engrave. One set is for the ministry; the other, for the kings and the wars." },
      { narracion: true, v: [9, 4], cita: true, sonido: "escribir" },
      {
        eleccion: [
          {
            t: "Write first what the Lord has done for your family.",
            ef: { fe: 1 },
            sigue: [{ narracion: true, t: "You begin with the mercies: the book, the flight, the plates, the hand that loosed you." }]
          },
          {
            t: "Write what your father has taught you.",
            ef: { obediencia: 1 },
            sigue: [{ narracion: true, t: "You write your father's words just as you heard them, adding nothing and taking nothing away." }]
          },
          {
            t: "Write so that your brothers may read it someday.",
            ef: { amor: 1 },
            sigue: [{ narracion: true, t: "You think of Laman and Lemuel as you engrave. You write so that they too may understand." }]
          }
        ]
      },
      {
        narracion: true,
        t: "You finish the first page of the smaller plates.",
        ef: { diario: { ref: "1 Nephi 9:2-4", texto: "Nephi receives the commandment to make two sets of plates: one for the ministry of his people and another for the history of the kings and the wars." } }
      }
    ]
  },
  c9_sabio: {
    lineas: [
      { narracion: true, v: [9, 5], cita: true },
      { narracion: true, t: "Your mother sees you with the plates in your hands and comes near." },
      { q: "saria", t: "What are you writing, my son? Your father says the Lord has not told you why." },
      {
        eleccion: [
          {
            t: "«I do not know the purpose, but I know who commands it.»",
            ef: { fe: 1 },
            sigue: [
              { q: "nefi", t: "I do not know what they are for, mother. But I know who has commanded me to make them." },
              { q: "saria", t: "Then write with confidence. The Lord will not ask of you anything you cannot do." }
            ]
          },
          {
            t: "Ask her if she also keeps the record.",
            ef: { amor: 1 },
            sigue: [{ q: "saria", t: "I keep it in my heart, where it is not lost. But you have hands to engrave it." }]
          },
          {
            t: "Stay silent and keep writing.",
            ef: { obediencia: 1 },
            sigue: [{ narracion: true, t: "You lower your head and go on engraving. Your mother stays at your side a moment, in silence." }]
          }
        ]
      },
      {
        narracion: true,
        v: [9, 6],
        cita: true,
        ef: { diario: { ref: "1 Nephi 9:5-6", texto: "The Lord commands Nephi to make the plates for a wise purpose of which he is ignorant; the Lord knows all things from the beginning." } }
      }
    ]
  },
  c9_cierre: {
    lineas: [
      { narracion: true, t: "You set the plates beside the brass ones and return to your father's tent." },
      { q: "lehi", t: "You have written well, my son. Now listen: the Lord has spoken to me of what is to come, and I want you all to hear it." },
      { narracion: true, t: "Your father rises to his feet. The tent falls silent." },
      {
        narracion: true,
        t: "You know that what is coming is greater than the wilderness.",
        ef: { diario: { ref: "1 Nephi 9:1-6", texto: "Nephi makes two sets of plates by commandment of the Lord, without knowing their purpose." } }
      }
    ]
  },

  // ---------- Chapter 10: the Messiah who is to come ----------
  c10_profeta: {
    lineas: [
      { narracion: true, t: "Your father sits down on the ground of the tent and speaks with the calm voice of one who has seen." },
      { narracion: true, v: [10, 2, 3], cita: true, enfocar: "lehi" },
      { narracion: true, v: [10, 4], cita: true, sonido: "campana" },
      { q: "lehi", t: "Six hundred years after our departure from Jerusalem, the Lord will raise up a Prophet among the Jews: a Messiah, a Savior of the world." },
      { narracion: true, t: "No one speaks. The promise is greater than the wilderness." }
    ]
  },
  c10_bautismo: {
    lineas: [
      { narracion: true, v: [10, 5, 6], cita: true },
      { narracion: true, v: [10, 7, 8], cita: true },
      { narracion: true, v: [10, 9, 10], cita: true, sonido: "agua" },
      { q: "nefi", t: "A Prophet who will baptize in Bethabara, beyond the Jordan... and will baptize the Messiah with water." },
      {
        eleccion: [
          {
            t: "Ask who the Lamb of God is.",
            ef: { fe: 1 },
            sigue: [{ q: "lehi", t: "He who takes away the sins of the world, my son. All mankind is lost and fallen, and only he can redeem it." }]
          },
          {
            t: "Keep the words in your heart.",
            ef: { obediencia: 1 },
            sigue: [{ narracion: true, t: "You are silent and keep every word. Your father nods, as if he knew what you were thinking." }]
          },
          {
            t: "Think of your brothers, who have not believed.",
            ef: { amor: 1 },
            sigue: [{ narracion: true, t: "You look at Laman and Lemuel, who look away. You wish they could hear it too." }]
          }
        ]
      },
      {
        narracion: true,
        t: "Your father continues speaking of the gospel that will be preached among the Jews.",
        ef: { diario: { ref: "1 Nephi 10:7-10", texto: "Lehi prophesies of a Prophet who will prepare the way of the Lord and baptize the Messiah in Bethabara." } }
      }
    ]
  },
  c10_olivo: {
    lineas: [
      { narracion: true, v: [10, 11, 12], cita: true },
      { narracion: true, v: [10, 13], cita: true },
      { narracion: true, v: [10, 14, 15], cita: true, sonido: "campana" },
      { q: "lehi", t: "The house of Israel is like an olive tree: its branches will be broken off and scattered, and afterward they will be grafted in again. Therefore the Lord leads us to a land of promise." },
      {
        eleccion: [
          {
            t: "Ask what the fullness of the gospel is.",
            ef: { fe: 1 },
            sigue: [{ q: "lehi", t: "What the prophets have spoken from the beginning, my son. The Gentiles will receive it, and then Israel will be gathered." }]
          },
          {
            t: "Ask why the Lord leads them all together.",
            ef: { obediencia: 1 },
            sigue: [{ q: "lehi", t: "That his word might be fulfilled: that we would be led unanimously to the land of promise." }]
          },
          {
            t: "Look at your family and think of the journey.",
            ef: { amor: 1 },
            sigue: [{ narracion: true, t: "You look at your mother, your brothers, Ishmael and his people. All fit within the same promise." }]
          }
        ]
      },
      {
        narracion: true,
        t: "The olive tree still stands by the river, like a reminder.",
        ef: { diario: { ref: "1 Nephi 10:11-15", texto: "Lehi compares the house of Israel to an olive tree and prophesies that it will be scattered and gathered again, and that the family will be led to the land of promise." } }
      }
    ]
  },
  c10_deseo: {
    lineas: [
      { narracion: true, t: "When he finishes, your father looks at you. And in your heart arises a desire you cannot explain." },
      { narracion: true, v: [10, 17], cita: true, enfocar: "lehi" },
      { narracion: true, v: [10, 18], cita: true },
      { narracion: true, v: [10, 19], cita: true, sonido: "voz" },
      {
        eleccion: [
          {
            t: "Ask the Lord to show you what your father saw.",
            ef: { fe: 1 },
            sigue: [{ narracion: true, t: "Close your eyes and ask with all your soul. You know that he who seeks with diligence shall find." }]
          },
          {
            t: "Write down everything you have heard before you forget it.",
            ef: { obediencia: 1 },
            sigue: [{ narracion: true, t: "You return to the plates and write in one burst, so that not a single word is lost." }]
          },
          {
            t: "Ask that your brothers may understand someday.",
            ef: { amor: 1 },
            sigue: [{ narracion: true, t: "You pray for Laman and Lemuel, who heard the same things and did not believe." }]
          }
        ]
      },
      {
        narracion: true,
        v: [10, 20, 22],
        cita: true,
        ef: { diario: { ref: "1 Nephi 10:17-22", texto: "Nephi desires to know the things his father saw; he who seeks with diligence shall find, and the mysteries of God shall be revealed to him by the power of the Holy Spirit." } }
      }
    ]
  },
  c10_cierre: {
    lineas: [
      { narracion: true, v: [10, 16], cita: true },
      { narracion: true, t: "All of this took place while your father dwelt in a tent in the valley of Lemuel." },
      { narracion: true, t: "You withdraw to one side, your heart full, and long to know the things your father saw." },
      {
        narracion: true,
        t: "The Lord is the same yesterday, today, and forever.",
        ef: { diario: { ref: "1 Nephi 10:16-19", texto: "Lehi finishes prophesying in the valley of Lemuel, and Nephi desires to see the things his father has seen." } }
      }
    ]
  },

  // ---------- Chapter 11: Nephi's vision ----------
  c11_montana: {
    lineas: [
      { narracion: true, t: "The Spirit of the Lord takes you up. You are on a mountain that no one has ever trodden.", fundido: true },
      { narracion: true, v: [11, 1], cita: true, sonido: "voz" },
      { narracion: true, v: [11, 2, 3], cita: true },
      { narracion: true, v: [11, 4, 5], cita: true },
      { narracion: true, v: [11, 6], cita: true, sonido: "campana" },
      {
        narracion: true,
        t: "A voice cries out from on high: «Hosanna to the Lord, the Most High God!» And you know that you are going to see what you have desired.",
        ef: { diario: { ref: "1 Nephi 11:1-6", texto: "Nephi is caught up in the Spirit to a very high mountain, where the Spirit asks him what he desires, and he asks to see what his father saw." } }
      }
    ]
  },
  c11_arbol: {
    lineas: [
      { narracion: true, v: [11, 7], cita: true, enfocar: "angel" },
      { narracion: true, t: "You look, and you see a tree. It is like the one your father saw, but its beauty is far superior." },
      { narracion: true, v: [11, 8], cita: true, sonido: "fruto" },
      { narracion: true, v: [11, 9, 11], cita: true },
      { narracion: true, v: [11, 12], cita: true, ocultar: ["angel"] },
      {
        eleccion: [
          {
            t: "Keep asking about the meaning of the tree.",
            ef: { fe: 1 },
            sigue: [{ narracion: true, t: "The Spirit is gone, but the question remains in your heart. And you know the answer will come." }]
          },
          {
            t: "Keep silent and look at the tree.",
            ef: { obediencia: 1 },
            sigue: [{ narracion: true, t: "You look at the tree. Its fruit is desirable, and its beauty is unlike anything else." }]
          },
          {
            t: "Think of your father, who saw it before you.",
            ef: { amor: 1 },
            sigue: [{ narracion: true, t: "You think of your father, who saw this tree and could not explain it. Now you know his silence." }]
          }
        ]
      },
      {
        narracion: true,
        t: "The Spirit has withdrawn from your presence.",
        ef: { diario: { ref: "1 Nephi 11:7-12", texto: "Nephi sees the tree his father saw, more beautiful than all others, and the Spirit withdraws from his presence." } }
      }
    ]
  },
  c11_virgen: {
    lineas: [
      { narracion: true, t: "You look again: Jerusalem and other cities. You see Nazareth, and in it a virgin.", mostrar: ["maria"], enfocar: "maria" },
      { narracion: true, v: [11, 13], cita: true },
      { narracion: true, v: [11, 14], cita: true, mostrar: ["cielos", "angel"], sonido: "campana" },
      { narracion: true, v: [11, 15, 18], cita: true },
      { narracion: true, v: [11, 19, 20], cita: true, mostrar: ["cordero"], enfocar: "cordero" },
      { narracion: true, v: [11, 21], cita: true },
      { narracion: true, v: [11, 22, 23], cita: true, sonido: "fruto" },
      {
        eleccion: [
          {
            t: "«It is the love of God that is shed abroad in the hearts of men.»",
            ef: { fe: 2 },
            sigue: [{ narracion: true, t: "You say it aloud, and you understand: the tree is the love of God, and that love is the Lamb." }]
          },
          {
            t: "Cling to the iron bar and keep looking.",
            ef: { obediencia: 1 },
            sigue: [{ narracion: true, t: "You cling to the bar and look. The vision does not turn away from you." }]
          },
          {
            t: "Keep the fruit in your heart for your family.",
            ef: { amor: 1 },
            sigue: [{ narracion: true, t: "You think of your mother, of Sam, of your father. You wish them all to eat of this fruit." }]
          }
        ]
      },
      {
        narracion: true,
        t: "The tree your father saw was the love of God, which is shed abroad in the hearts of the sons of men.",
        ocultar: ["cielos"],
        ef: { diario: { ref: "1 Nephi 11:13-23", texto: "Nephi sees the virgin of Nazareth and the Lamb of God, and learns that the tree of life represents the love of God." } }
      }
    ]
  },
  c11_barra: {
    lineas: [
      { narracion: true, v: [11, 24], cita: true },
      { narracion: true, v: [11, 25], cita: true, enfocar: "angel" },
      {
        eleccion: [
          {
            t: "Grasp the bar with both hands.",
            ef: { obediencia: 2 },
            sigue: [{ narracion: true, t: "The bar is cold and firm. He who hearkens to it and clings to it shall not perish." }]
          },
          {
            t: "Ask how one clings to the word of God.",
            ef: { fe: 1 },
            sigue: [{ narracion: true, t: "You know the answer: by reading it, by hearkening to it, and by living it. There is no other way." }]
          },
          {
            t: "Think of your brothers, who do not cling.",
            ef: { amor: 1 },
            sigue: [{ narracion: true, t: "You think of Laman and Lemuel, who are on the other side of the river and will not cross." }]
          }
        ]
      },
      {
        narracion: true,
        t: "The iron bar is the word of God, which leads to the fountain of living waters.",
        ef: { diario: { ref: "1 Nephi 11:24-25", texto: "Nephi sees the Son of God among men and learns that the iron bar represents the word of God." } }
      }
    ]
  },
  c11_ministerio: {
    lineas: [
      { narracion: true, v: [11, 26, 27], cita: true, mostrar: ["angel"], enfocar: "angel" },
      { narracion: true, v: [11, 28, 29], cita: true },
      { narracion: true, v: [11, 30, 31], cita: true, sonido: "campana" },
      {
        eleccion: [
          {
            t: "Listen to the Lamb with all your heart.",
            ef: { fe: 1 },
            sigue: [{ narracion: true, t: "The multitudes gather to hear him. You too stop and listen." }]
          },
          {
            t: "Remember that you are also a witness.",
            ef: { obediencia: 1 },
            sigue: [{ narracion: true, t: "You know that what you see you will have to write, so that others may believe it." }]
          },
          {
            t: "Wish that your family could see it with you.",
            ef: { amor: 1 },
            sigue: [{ narracion: true, t: "You wish your father, your mother, and your brothers were here, at your side." }]
          }
        ]
      },
      {
        narracion: true,
        t: "The Lamb of God goes among the sons of men, and the multitudes draw near to him.",
        ef: { diario: { ref: "1 Nephi 11:26-31", texto: "Nephi sees the Redeemer ministering among the people with power and great glory, and twelve who follow him." } }
      }
    ]
  },
  c11_cruz: {
    lineas: [
      { narracion: true, v: [11, 32], cita: true, mostrar: ["cruz"], enfocar: "cruz" },
      { narracion: true, v: [11, 33], cita: true, sonido: "tension" },
      { narracion: true, v: [11, 34, 35], cita: true, mostrar: ["edificio"] },
      { narracion: true, v: [11, 36], cita: true, ocultar: ["cruz", "edificio", "maria", "cordero", "cielos"] },
      {
        narracion: true,
        t: "The great and spacious building was the pride of the world. And it fell, and its fall was exceedingly great.",
        ef: { diario: { ref: "1 Nephi 11:32-36", texto: "Nephi sees the Lamb raised upon the cross and the multitudes gathered in the great and spacious building, which represents the pride of the world and falls." } }
      }
    ]
  },

  // ---------- Chapter 12: the land of promise ----------
  c12_posteridad: {
    lineas: [
      { narracion: true, v: [12, 1], cita: true, enfocar: "angel" },
      { narracion: true, t: "On the other side of the sea, the land of promise: a country the Lord has prepared for your family." },
      { narracion: true, v: [12, 2, 3], cita: true, sonido: "tension" },
      {
        eleccion: [
          {
            t: "Cling to the promise of the Lord.",
            ef: { fe: 1 },
            sigue: [{ narracion: true, t: "You know the Lord keeps his promises, though the way be long." }]
          },
          {
            t: "Ask how long the journey will take.",
            ef: { obediencia: 1 },
            sigue: [{ narracion: true, t: "The answer does not come in words: it comes in the certainty that the Lord goes before." }]
          },
          {
            t: "Think of the children not yet born.",
            ef: { amor: 1 },
            sigue: [{ narracion: true, t: "You think of your children, and your children's children, who will live in that land." }]
          }
        ]
      },
      {
        narracion: true,
        t: "The land of promise is on the other side of the sea.",
        ef: { diario: { ref: "1 Nephi 12:1-3", texto: "Nephi sees the land of promise and the wars and contentions that will be in it." } }
      }
    ]
  },
  c12_tinieblas: {
    lineas: [
      { narracion: true, t: "A cloud of darkness covers the land. Lightning, thunder and earthquakes: everything shakes.", sonido: "tinieblas" },
      { narracion: true, v: [12, 4], cita: true },
      { narracion: true, v: [12, 5], cita: true, sonido: "campana" },
      {
        eleccion: [
          {
            t: "Endure in the darkness until it passes.",
            ef: { obediencia: 1 },
            sigue: [{ narracion: true, t: "You endure. And the cloud of darkness passes away from the face of the earth." }]
          },
          {
            t: "Cry out to the Lord in the midst of the storm.",
            ef: { fe: 1 },
            sigue: [{ narracion: true, t: "You cry out, and the darkness opens like a curtain." }]
          },
          {
            t: "Search for your own in the darkness.",
            ef: { amor: 1 },
            sigue: [{ narracion: true, t: "You search for your family among the shadows, and the darkness does not overcome you." }]
          }
        ]
      },
      {
        narracion: true,
        t: "The cloud of darkness disappeared from the face of the earth.",
        ef: { diario: { ref: "1 Nephi 12:4-5", texto: "Nephi sees a cloud of darkness over the land of promise, with lightning, thunder and earthquakes, and sees that afterward it disappears." } }
      }
    ]
  },
  c12_cordero: {
    lineas: [
      { narracion: true, v: [12, 6], cita: true, mostrar: ["cielos"], sonido: "campana" },
      { narracion: true, v: [12, 7, 8], cita: true },
      { narracion: true, v: [12, 9, 10], cita: true, enfocar: "angel" },
      {
        narracion: true,
        t: "The twelve disciples of the Lamb will judge your posterity, and they are just forever because of their faith.",
        ocultar: ["cielos"],
        ef: { diario: { ref: "1 Nephi 12:6-10", texto: "Nephi sees the Lamb of God descend from heaven and twelve chosen disciples to minister to those of his descendants." } }
      }
    ]
  },
  c12_guerras: {
    lineas: [
      { narracion: true, v: [12, 11, 12], cita: true },
      { narracion: true, v: [12, 13, 15], cita: true, sonido: "tension" },
      {
        eleccion: [
          {
            t: "Ask why the Lord permits there to be war.",
            ef: { fe: 1 },
            sigue: [{ narracion: true, t: "You know the Lord does not take away freedom: he lets men choose, and they choose war." }]
          },
          {
            t: "Accept what the angel shows you.",
            ef: { obediencia: 1 },
            sigue: [{ narracion: true, t: "You nod in silence. What you see is what will be." }]
          },
          {
            t: "Weep for those who suffer.",
            ef: { amor: 1 },
            sigue: [{ narracion: true, t: "You weep for those who fall, and your weeping is a prayer." }]
          }
        ]
      },
      {
        narracion: true,
        t: "Generations pass in wars and contentions in the land of promise.",
        ef: { diario: { ref: "1 Nephi 12:11-15", texto: "Nephi sees three generations perish in righteousness and the posterity of his brothers contend against his own." } }
      }
    ]
  },
  c12_edificio: {
    lineas: [
      { narracion: true, v: [12, 16], cita: true },
      { narracion: true, v: [12, 17], cita: true, sonido: "tinieblas" },
      { narracion: true, v: [12, 18], cita: true, mostrar: ["edificio"], enfocar: "edificio" },
      {
        eleccion: [
          {
            t: "Turn your eyes away from the building and look at the tree.",
            ef: { obediencia: 2 },
            sigue: [{ narracion: true, t: "You turn away. The building is left behind, with its noise." }]
          },
          {
            t: "Ask how pride is overcome.",
            ef: { fe: 1 },
            sigue: [{ narracion: true, t: "The answer is the iron bar: the word of God, grasped firmly." }]
          },
          {
            t: "Remember your brothers, who look at the building.",
            ef: { amor: 1 },
            sigue: [{ narracion: true, t: "You think of Laman and Lemuel, who always look where they should not." }]
          }
        ]
      },
      {
        narracion: true,
        t: "The river of filthy waters, the clouds of darkness and the building: you have understood it all.",
        ocultar: ["edificio"],
        ef: { diario: { ref: "1 Nephi 12:16-18", texto: "The angel explains to Nephi that the fountain of filthy waters is the filth, the vapors are the temptations of the devil, and the building is the vain illusions and the pride of men." } }
      }
    ]
  },
  c12_degeneracion: {
    lineas: [
      { narracion: true, v: [12, 19, 21], cita: true },
      { narracion: true, v: [12, 22, 23], cita: true, sonido: "tension" },
      {
        narracion: true,
        t: "The posterity of your brothers overcomes your own, and degenerates into unbelief.",
        ef: { diario: { ref: "1 Nephi 12:19-23", texto: "Nephi sees that the posterity of his brothers overcomes his own and that afterward they degenerate into unbelief." } }
      }
    ]
  },

  // The task of chapter 12: the cloud of darkness. You must not look back.
  c12_no_mirar: {
    lineas: [
      { narracion: true, t: "The cloud closes over you. Behind you something stirs, and a voice whispers your name.", ref: "1 Nephi 12:4-5" }
    ]
  },
  c12_no_mirar_exito: {
    lineas: [
      { narracion: true, t: "The Lord has upheld you where you stood. The cloud passes by and you have not looked back.", ef: { fe: 1 } }
    ]
  },
  c12_no_mirar_fallo: {
    lineas: [
      { narracion: true, t: "You looked back. The cloud reaches you and everything turns black." }
    ]
  },

  // ---------- Chapter 13: the great church and the book ----------
  c13_naciones: {
    lineas: [
      { narracion: true, v: [13, 1, 3], cita: true, enfocar: "angel" },
      { narracion: true, v: [13, 4], cita: true },
      { narracion: true, t: "Among the nations of the Gentiles you see forming a church that is not the Lamb's." },
      {
        eleccion: [
          {
            t: "Ask how that church is recognized.",
            ef: { fe: 1 },
            sigue: [{ narracion: true, t: "The angel will tell you: by its works." }]
          },
          {
            t: "Listen without interrupting.",
            ef: { obediencia: 1 },
            sigue: [{ narracion: true, t: "You are silent and you watch. The angel continues speaking." }]
          },
          {
            t: "Think of those who will be deceived.",
            ef: { amor: 1 },
            sigue: [{ narracion: true, t: "You think of those who will believe in it, and of how you might warn them." }]
          }
        ]
      },
      {
        narracion: true,
        t: "The nations and kingdoms of the Gentiles rise up upon the land.",
        ef: { diario: { ref: "1 Nephi 13:1-4", texto: "Nephi sees many nations and kingdoms of the Gentiles, and among them the formation of a great church." } }
      }
    ]
  },
  c13_iglesia: {
    lineas: [
      { narracion: true, v: [13, 5, 6], cita: true, mostrar: ["edificio"], enfocar: "edificio" },
      { narracion: true, v: [13, 7, 9], cita: true, sonido: "tension" },
      {
        eleccion: [
          {
            t: "Recognize gold and silver as its strength.",
            ef: { fe: 1 },
            sigue: [{ narracion: true, t: "You understand: it is not faith that sustains it, but the praises of the world." }]
          },
          {
            t: "Draw away from its doors.",
            ef: { obediencia: 1 },
            sigue: [{ narracion: true, t: "You draw away from the building and its music." }]
          },
          {
            t: "Remember the saints it kills.",
            ef: { amor: 1 },
            sigue: [{ narracion: true, t: "You think of those who die for their faith, and your heart is saddened." }]
          }
        ]
      },
      {
        narracion: true,
        t: "The devil is the founder of that church.",
        ocultar: ["edificio"],
        ef: { diario: { ref: "1 Nephi 13:5-9", texto: "Nephi sees the great and abominable church, founded by the devil, which kills the saints of God and boasts of the gold, the silver, and the silks of the world." } }
      }
    ]
  },
  c13_aguas: {
    lineas: [
      { narracion: true, v: [13, 10, 12], cita: true, sonido: "agua" },
      { narracion: true, v: [13, 13, 15], cita: true },
      { narracion: true, v: [13, 16, 19], cita: true, sonido: "campana" },
      {
        narracion: true,
        t: "A man crosses the many waters, and the Spirit of God works upon the Gentiles.",
        ef: { diario: { ref: "1 Nephi 13:10-19", texto: "Nephi sees the many waters that separate the Gentiles from the posterity of his brothers, and a man who crosses those waters with the Spirit of God." } }
      }
    ]
  },
  c13_libro: {
    lineas: [
      { narracion: true, v: [13, 20, 22], cita: true, enfocar: "libro" },
      { narracion: true, v: [13, 23, 25], cita: true, sonido: "escribir" },
      {
        eleccion: [
          {
            t: "Ask where the book comes from.",
            ef: { fe: 1 },
            sigue: [{ narracion: true, t: "The angel tells you: it comes from the mouth of a Jew, and it contains the gospel." }]
          },
          {
            t: "Read the book attentively.",
            ef: { obediencia: 1 },
            sigue: [{ narracion: true, t: "You lean over the book and read. It is the history of a people, written by the hand of God." }]
          },
          {
            t: "Wish your family could read it.",
            ef: { amor: 1 },
            sigue: [{ narracion: true, t: "You think of your father, who would give his life for these words." }]
          }
        ]
      },
      {
        narracion: true,
        t: "The book you see among the Gentiles came from the mouth of a Jew.",
        ef: { diario: { ref: "1 Nephi 13:20-25", texto: "Nephi sees a book among the Gentiles, which comes from the mouth of a Jew and contains the history of the creation and of the prophets." } }
      }
    ]
  },
  c13_plenitud: {
    lineas: [
      { narracion: true, v: [13, 26, 28], cita: true },
      { narracion: true, v: [13, 29, 32], cita: true, sonido: "tension" },
      {
        eleccion: [
          {
            t: "Ask whether the book has been lost forever.",
            ef: { fe: 1 },
            sigue: [{ narracion: true, t: "The angel tells you no: the Gentiles will not remain in that blindness forever." }]
          },
          {
            t: "Keep the promise of the Lord.",
            ef: { obediencia: 1 },
            sigue: [{ narracion: true, t: "You keep the promise: the Lamb will be merciful to the Gentiles." }]
          },
          {
            t: "Feel the pain of those who do not know the gospel.",
            ef: { amor: 1 },
            sigue: [{ narracion: true, t: "You feel the pain of those who walk in blindness, and you wish that they might see." }]
          }
        ]
      },
      {
        narracion: true,
        t: "Plain and precious things have been taken from the book, but the Lord will not abandon the Gentiles.",
        ef: { diario: { ref: "1 Nephi 13:26-32", texto: "Nephi sees that the great and abominable church takes from the book plain and precious things of great value, and that the Lord will not permit the Gentiles to remain always in that blindness." } }
      }
    ]
  },
  c13_restauracion: {
    lineas: [
      { narracion: true, v: [13, 33, 36], cita: true, sonido: "campana" },
      { narracion: true, v: [13, 37, 39], cita: true },
      { narracion: true, v: [13, 40, 42], cita: true, sonido: "voz" },
      {
        narracion: true,
        t: "The Lamb will manifest himself to all nations, and the last will establish the truth of the first.",
        ef: { diario: { ref: "1 Nephi 13:33-42", texto: "Nephi sees that the Lamb will manifest himself to the posterity of his brothers, that his gospel will be written, and that the last will establish the truth of the first." } }
      }
    ]
  },

  // ---------- Chapter 14: the two churches ----------
  c14_gentiles: {
    lineas: [
      { narracion: true, v: [14, 1, 2], cita: true, enfocar: "angel" },
      { narracion: true, v: [14, 3, 4], cita: true },
      { narracion: true, v: [14, 5, 6], cita: true, sonido: "tension" },
      {
        eleccion: [
          {
            t: "Ask that the Gentiles repent.",
            ef: { amor: 1 },
            sigue: [{ narracion: true, t: "You ask it in your heart: that they soften their hearts and do not reject the Lamb." }]
          },
          {
            t: "Cling to the promise of the Lord.",
            ef: { fe: 1 },
            sigue: [{ narracion: true, t: "If they hearken to the Lamb, they will be counted among the posterity of your father." }]
          },
          {
            t: "Write the warning for your own people.",
            ef: { obediencia: 1 },
            sigue: [{ narracion: true, t: "You know you will have to write it: «Woe to the Gentiles, if they harden their hearts!»" }]
          }
        ]
      },
      {
        narracion: true,
        t: "If the Gentiles hearken to the Lamb, they will be counted among the posterity of your father.",
        ef: { diario: { ref: "1 Nephi 14:1-6", texto: "Nephi sees that if the Gentiles hearken to the Lamb they will be counted among the posterity of his father, and that if they harden their hearts evil will come upon them." } }
      }
    ]
  },
  c14_obra: {
    lineas: [
      { narracion: true, v: [14, 7], cita: true, sonido: "campana" },
      { narracion: true, v: [14, 8], cita: true },
      {
        eleccion: [
          {
            t: "Ask what that work will be like.",
            ef: { fe: 1 },
            sigue: [{ narracion: true, t: "The angel tells you it will be a great and marvelous work, and no one will be able to destroy it." }]
          },
          {
            t: "Write down what you have seen.",
            ef: { obediencia: 1 },
            sigue: [{ narracion: true, t: "You write: the Lord will do a great and marvelous work among the children of men." }]
          },
          {
            t: "Wish your children could see it.",
            ef: { amor: 1 },
            sigue: [{ narracion: true, t: "You think of the children you will have, who will live when that work is fulfilled." }]
          }
        ]
      },
      {
        narracion: true,
        t: "The Lord will do a great and marvelous work among the children of men.",
        ef: { diario: { ref: "1 Nephi 14:7-8", texto: "Nephi sees that the Lord will do a great and marvelous work among the children of men, and that the Father will remember the covenants with the house of Israel." } }
      }
    ]
  },
  c14_dosiglesias: {
    lineas: [
      { narracion: true, v: [14, 9], cita: true },
      { narracion: true, v: [14, 10], cita: true, mostrar: ["edificio"], enfocar: "edificio" },
      { narracion: true, v: [14, 11, 13], cita: true, sonido: "tension" },
      {
        eleccion: [
          {
            t: "Ask which is the church of the Lamb.",
            ef: { fe: 1 },
            sigue: [{ narracion: true, t: "It is the one that keeps the commandments and does not rely on numbers but on faith." }]
          },
          {
            t: "Draw away from the whore of all the earth.",
            ef: { obediencia: 1 },
            sigue: [{ narracion: true, t: "You draw away from her and from her many waters." }]
          },
          {
            t: "Have compassion for those who follow the deception.",
            ef: { amor: 1 },
            sigue: [{ narracion: true, t: "You feel compassion for those who follow the deceit, and you wish that they would repent." }]
          }
        ]
      },
      {
        narracion: true,
        t: "There are only two churches: the one of the Lamb of God and the one of the devil.",
        ocultar: ["edificio"],
        ef: { diario: { ref: "1 Nephi 14:9-13", texto: "Nephi sees that there are only two churches, the one of the Lamb of God and the one of the devil, and that the whore of all the earth sits upon many waters." } }
      }
    ]
  },
  c14_ira: {
    lineas: [
      { narracion: true, v: [14, 14, 15], cita: true },
      { narracion: true, v: [14, 16, 17], cita: true, sonido: "tension" },
      {
        narracion: true,
        t: "The wrath of God is poured out upon the great and abominable church.",
        ef: { diario: { ref: "1 Nephi 14:14-17", texto: "Nephi sees that the power of the Lamb descends upon the saints and that the wrath of God is poured out upon the great and abominable church, with wars and rumors of wars." } }
      }
    ]
  },
  c14_juan: {
    lineas: [
      { narracion: true, v: [14, 18, 20], cita: true, mostrar: ["juan"], enfocar: "juan" },
      { narracion: true, v: [14, 21, 23], cita: true },
      { narracion: true, v: [14, 24, 27], cita: true, sonido: "escribir" },
      {
        narracion: true,
        t: "The name of the apostle of the Lamb was John.",
        ocultar: ["juan"],
        ef: { diario: { ref: "1 Nephi 14:18-27", texto: "Nephi sees a man clothed in a white robe, one of the twelve apostles of the Lamb, whose name was John, who will write the remainder of these things." } }
      }
    ]
  },
  c14_testimonio: {
    lineas: [
      { narracion: true, v: [14, 28], cita: true },
      { narracion: true, v: [14, 29], cita: true, sonido: "campana" },
      { narracion: true, v: [14, 30], cita: true },
      {
        eleccion: [
          {
            t: "Give testimony of what you have seen.",
            ef: { fe: 2 },
            sigue: [{ narracion: true, t: "You say it aloud: you saw what your father saw, and the angel of the Lord made it known to you." }]
          },
          {
            t: "Write only what you are permitted to write.",
            ef: { obediencia: 2 },
            sigue: [{ narracion: true, t: "You write what you have been commanded, and you are silent about what you have been forbidden." }]
          },
          {
            t: "Be grateful that your father saw it before you.",
            ef: { amor: 1 },
            sigue: [{ narracion: true, t: "You are grateful that your father saw the same things, and that you are not alone in this." }]
          }
        ]
      },
      {
        narracion: true,
        t: "You cease speaking of the things you saw when you were carried in the Spirit.",
        ef: { diario: { ref: "1 Nephi 14:28-30", texto: "Nephi bears testimony that he saw the things his father saw, and that he is forbidden to write the rest." } }
      }
    ]
  },

  // ---------- Chapter 15: the olive tree and the bar ----------
  c15_vuelta: {
    lineas: [
      { narracion: true, t: "You return to your father's tent. Everything is the same, but you are no longer the same.", fundido: true },
      { narracion: true, v: [15, 1], cita: true },
      { narracion: true, v: [15, 2, 3], cita: true },
      { narracion: true, v: [15, 4, 5], cita: true, sonido: "tension" },
      {
        narracion: true,
        t: "Your brothers dispute among themselves. It falls to you to listen to them.",
        ef: { diario: { ref: "1 Nephi 15:1-5", texto: "Nephi returns to his father's tent, weighed down by the hardness of his brothers, who dispute about the things Lehi has spoken to them." } }
      }
    ]
  },
  c15_disputa: {
    lineas: [
      { narracion: true, v: [15, 6, 7], cita: true, enfocar: "laman" },
      { q: "laman", t: "We cannot comprehend the words of our father about the natural branches of the olive tree." },
      { narracion: true, v: [15, 8, 9], cita: true },
      { narracion: true, v: [15, 10, 11], cita: true, sonido: "tension" },
      {
        eleccion: [
          {
            t: "«Have you asked the Lord?»",
            ef: { fe: 1 },
            sigue: [{ narracion: true, t: "You ask him, and they are silent. They have not prayed, for they do not believe the Lord will speak." }]
          },
          {
            t: "Explain to them patiently.",
            ef: { amor: 1 },
            sigue: [{ narracion: true, t: "You speak to them slowly, as to a child who does not understand. Some listen." }]
          },
          {
            t: "Warn them of the danger of hardening their hearts.",
            ef: { obediencia: 1 },
            sigue: [{ narracion: true, t: "You warn them: if they harden their hearts, the Lord will not make known to them his mysteries." }]
          }
        ]
      },
      {
        narracion: true,
        t: "Your brothers have not asked the Lord, and therefore they do not understand.",
        ef: { diario: { ref: "1 Nephi 15:6-11", texto: "Nephi asks his brothers whether they have consulted the Lord, and reminds them that if they do not harden their hearts and ask with faith, the Holy Spirit will manifest the truth to them." } }
      }
    ]
  },
  c15_olivo: {
    lineas: [
      { narracion: true, v: [15, 12, 13], cita: true },
      { narracion: true, v: [15, 14, 16], cita: true, sonido: "campana" },
      { narracion: true, v: [15, 17, 20], cita: true },
      {
        eleccion: [
          {
            t: "Explain the graft with an olive branch.",
            ef: { fe: 1 },
            sigue: [{ narracion: true, t: "You explain with your hands: the branch, the graft, the fruit. It is the work of God." }]
          },
          {
            t: "Repeat to them the words of Isaiah.",
            ef: { obediencia: 1 },
            sigue: [{ narracion: true, t: "You repeat the words of Isaiah to them, and they listen in silence." }]
          },
          {
            t: "Tell them the promise is also for them.",
            ef: { amor: 1 },
            sigue: [{ narracion: true, t: "You tell them the promise is not only for you: it is for all the house of Israel, and also for them." }]
          }
        ]
      },
      {
        narracion: true,
        t: "The house of Israel was compared to an olive tree, and its branches will be grafted in again.",
        ef: { diario: { ref: "1 Nephi 15:12-20", texto: "Nephi explains the olive tree to his brothers: the natural branches will be grafted in through the fullness of the gospel, and the rest of the posterity will know that it is of the house of Israel." } }
      }
    ]
  },
  c15_barra: {
    lineas: [
      { narracion: true, v: [15, 21, 22], cita: true },
      { narracion: true, v: [15, 23, 25], cita: true, sonido: "campana" },
      { narracion: true, v: [15, 26, 30], cita: true, sonido: "agua" },
      {
        eleccion: [
          {
            t: "«The iron bar is the word of God.»",
            ef: { obediencia: 2 },
            sigue: [{ narracion: true, t: "You say it with all your soul: he who hears the word of God and clings to it shall not perish." }]
          },
          {
            t: "Explain to them what the river is.",
            ef: { fe: 1 },
            sigue: [{ narracion: true, t: "The water your father saw is the filth, the gulf that separates from the tree of life." }]
          },
          {
            t: "Ask them to cling to the bar.",
            ef: { amor: 1 },
            sigue: [{ narracion: true, t: "You ask them, with a divided heart, to cling to the bar and not let go." }]
          }
        ]
      },
      {
        narracion: true,
        t: "The iron bar is the word of God, and the river is the filth that separates the wicked from the tree.",
        ef: { diario: { ref: "1 Nephi 15:21-30", texto: "Nephi explains to his brothers that the iron bar is the word of God, and that the river of water represents the filth and the gulf that separates the wicked from the tree of life." } }
      }
    ]
  },
  c15_abismo: {
    lineas: [
      { narracion: true, v: [15, 31, 33], cita: true },
      { narracion: true, v: [15, 34, 36], cita: true, sonido: "tinieblas" },
      {
        eleccion: [
          {
            t: "Warn them of hell.",
            ef: { obediencia: 1 },
            sigue: [{ narracion: true, t: "You warn them: the kingdom of God is not unclean, and no unclean thing can enter into it." }]
          },
          {
            t: "Ask the Lord to soften their hearts.",
            ef: { fe: 1 },
            sigue: [{ narracion: true, t: "You pray for them in silence, as you have done since you were a child." }]
          },
          {
            t: "Embrace your brothers.",
            ef: { amor: 2 },
            sigue: [{ narracion: true, t: "You embrace them. They do not fully reject you." }]
          }
        ]
      },
      {
        narracion: true,
        t: "The wicked are cast out from among the just, and also from that tree of life.",
        ef: { diario: { ref: "1 Nephi 15:31-36", texto: "Nephi explains that the gulf represents hell prepared for the wicked, and that no unclean thing can enter into the kingdom of God." } }
      }
    ]
  },

  // ---------- Chapter 16: the Liahona and the bow ----------
  c16_bodas: {
    lineas: [
      { narracion: true, v: [16, 1, 2], cita: true },
      { narracion: true, v: [16, 3, 5], cita: true },
      { narracion: true, v: [16, 6, 8], cita: true },
      { narracion: true, t: "Your brothers have humbled themselves. You take as wife a daughter of Ishmael, and they the others." },
      {
        narracion: true,
        t: "The family grows before departing.",
        ef: { diario: { ref: "1 Nephi 16:1-8", texto: "Nephi's brothers humble themselves before the Lord, and Nephi and his brothers marry the daughters of Ishmael." } }
      }
    ]
  },
  c16_esfera: {
    lineas: [
      { narracion: true, v: [16, 9], cita: true, sonido: "voz" },
      { narracion: true, v: [16, 10], cita: true, sonido: "liahona", ef: { objeto: "liahona" } },
      { narracion: true, v: [16, 11, 12], cita: true },
      {
        eleccion: [
          {
            t: "Look at the sphere attentively.",
            ef: { fe: 1 },
            sigue: [{ narracion: true, t: "The sphere is of brass, and in it there are two needles. It points the way the Lord has prepared." }]
          },
          {
            t: "Gather everything that must be taken.",
            ef: { obediencia: 1 },
            sigue: [{ narracion: true, t: "You gather the provisions the Lord has not forbidden, and you leave everything in order." }]
          },
          {
            t: "Say farewell to the valley where you have lived.",
            ef: { amor: 1 },
            sigue: [{ narracion: true, t: "You look at the river, the altar and the garden. It has been your home for a long time." }]
          }
        ]
      },
      {
        narracion: true,
        t: "The Liahona points the way.",
        ef: { diario: { ref: "1 Nephi 16:9-12", texto: "The Lord speaks to Lehi at night and, on the morning following, a sphere of brass appears at the entrance of the tent: the Liahona, which will guide them through the wilderness." } }
      }
    ]
  },
  c16_partida: {
    lineas: [
      { narracion: true, v: [16, 13], cita: true, sonido: "amanecer" },
      { narracion: true, v: [16, 14, 15], cita: true },
      { narracion: true, v: [16, 16, 17], cita: true, sonido: "liahona" },
      {
        eleccion: [
          {
            t: "Follow the directions of the sphere.",
            ef: { obediencia: 2 },
            sigue: [{ narracion: true, t: "The sphere guides you through the most fertile parts of the wilderness. You follow it without doubt." }]
          },
          {
            t: "Give thanks for the way.",
            ef: { fe: 1 },
            sigue: [{ narracion: true, t: "You give thanks: the Lord has not left you alone in the sand." }]
          },
          {
            t: "Help the youngest and the oldest.",
            ef: { amor: 1 },
            sigue: [{ narracion: true, t: "You carry the loads of the children and the grandparents. No one is left behind." }]
          }
        ]
      },
      {
        narracion: true,
        t: "You follow the directions of the sphere through the most fertile parts of the wilderness.",
        ef: { diario: { ref: "1 Nephi 16:13-17", texto: "The family departs beyond the river Laman and follows the directions of the sphere, which leads them through the most fertile parts of the wilderness." } }
      }
    ]
  },
  c16_arco: {
    lineas: [
      { narracion: true, v: [16, 18], cita: true, sonido: "tension" },
      { narracion: true, v: [16, 19, 20], cita: true },
      { narracion: true, v: [16, 21, 22], cita: true },
      {
        eleccion: [
          {
            t: "Be afflicted with your brothers.",
            ef: { amor: 1 },
            sigue: [{ narracion: true, t: "You are afflicted with them, for you know what hunger is." }]
          },
          {
            t: "Do not murmur against the Lord.",
            ef: { fe: 1 },
            sigue: [{ narracion: true, t: "You are silent. You know the Lord has not abandoned them." }]
          },
          {
            t: "Seek wood to make a new bow.",
            ef: { obediencia: 1 },
            sigue: [{ narracion: true, t: "You set out: a wooden bow and an arrow made of a straight shaft." }]
          }
        ]
      },
      {
        narracion: true,
        t: "Your bow of fine steel has broken, and the families return without food.",
        ef: { diario: { ref: "1 Nephi 16:18-22", texto: "Nephi breaks his bow of fine steel and the families suffer hunger; Laman, Lemuel, and the sons of Ishmael murmur." } }
      }
    ]
  },
  c16_arconuevo: {
    lineas: [
      { narracion: true, v: [16, 23], cita: true, sonido: "madera" },
      { narracion: true, v: [16, 24, 25], cita: true, sonido: "voz" },
      {
        eleccion: [
          {
            t: "Arm yourself with the bow and the arrow.",
            ef: { obediencia: 1 },
            sigue: [{ narracion: true, t: "You arm yourself with the wooden bow and an arrow of wood. It is little, but it is what you have." }]
          },
          {
            t: "Ask the Lord to bless your work.",
            ef: { fe: 1 },
            sigue: [{ narracion: true, t: "You ask the Lord to bless your hands, and the Lord answers your father." }]
          },
          {
            t: "Share out the little food that remains.",
            ef: { amor: 1 },
            sigue: [{ narracion: true, t: "You share out the little that remains among the children and the sick." }]
          }
        ]
      },
      {
        narracion: true,
        t: "You make a wooden bow and an arrow from a straight shaft.",
        ef: { objeto: "arco", diario: { ref: "1 Nephi 16:23-25", texto: "Nephi makes a wooden bow and an arrow from a straight shaft, and the Lord rebukes Lehi for having murmured." } }
      }
    ]
  },
  c16_cima: {
    lineas: [
      { narracion: true, v: [16, 26, 27], cita: true, sonido: "liahona" },
      { narracion: true, v: [16, 28, 29], cita: true },
      { narracion: true, v: [16, 30, 31], cita: true, sonido: "tension" },
      { narracion: true, v: [16, 32], cita: true },
      {
        eleccion: [
          {
            t: "Bring down the game and divide it.",
            ef: { amor: 1 },
            sigue: [{ narracion: true, t: "You come down with the animals you have hunted and divide them among the families. Everyone eats." }]
          },
          {
            t: "Give thanks to the Lord for the food.",
            ef: { fe: 1 },
            sigue: [{ narracion: true, t: "You give thanks. The Lord has provided again." }]
          },
          {
            t: "Return to the sphere and read what it says.",
            ef: { obediencia: 1 },
            sigue: [{ narracion: true, t: "You return to the sphere. The new writing is easy to read, and it gives you understanding." }]
          }
        ]
      },
      {
        narracion: true,
        t: "You climb to the top of the mountain, as the sphere indicates, and hunt for the families.",
        ef: { diario: { ref: "1 Nephi 16:26-32", texto: "Nephi sees that the needles of the sphere work according to faith and diligence, climbs to the top of the mountain, and hunts for his family." } }
      }
    ]
  },
  c16_nahom: {
    lineas: [
      { narracion: true, v: [16, 33, 34], cita: true },
      { narracion: true, v: [16, 35, 36], cita: true, sonido: "tension" },
      { narracion: true, v: [16, 37, 38], cita: true },
      { narracion: true, v: [16, 39], cita: true, sonido: "voz" },
      {
        eleccion: [
          {
            t: "Comfort Ishmael's daughters.",
            ef: { amor: 2 },
            sigue: [{ narracion: true, t: "You weep with them. There are no words, but you are there." }]
          },
          {
            t: "Do not answer the threat.",
            ef: { obediencia: 1 },
            sigue: [{ narracion: true, t: "You are silent. The Lord is with you, and the voice of the Lord rebukes them." }]
          },
          {
            t: "Trust that the Lord will protect them.",
            ef: { fe: 1 },
            sigue: [{ narracion: true, t: "You know the Lord will not abandon them, even though they want to return to Jerusalem." }]
          }
        ]
      },
      {
        narracion: true,
        t: "Ishmael dies at Nahom, and his daughters lament. The Lord is with you.",
        ef: { diario: { ref: "1 Nephi 16:33-39", texto: "Ishmael dies at Nahom, his daughters lament, and Laman and the sons of Ishmael want to return to Jerusalem; the voice of the Lord rebukes them." } }
      }
    ]
  },

  // The task of chapter 16: the wooden bow and the arrow.
  c16_talar: {
    lineas: [
      { narracion: true, t: "The steel bow has broken. You must make another of wood, and an arrow from a straight shaft.", ref: "1 Nephi 16:15" }
    ]
  },
  c16_talar_exito: {
    lineas: [
      { narracion: true, t: "The new bow stands taut and the arrow is straight. Now you can hunt.", ef: { fe: 1 } }
    ]
  },
  c16_talar_fallo: {
    lineas: [
      { narracion: true, t: "The axe has slipped and the wood has split. Again." }
    ]
  },

  // The task of chapter 16: the hunt to feed the families.
  c16_cazar: {
    lineas: [
      { narracion: true, t: "The families are hungry. Go out and hunt, and do not startle the game.", ref: "1 Nephi 16:1" }
    ]
  },
  c16_cazar_exito: {
    lineas: [
      { narracion: true, t: "The hunt was good: the family will have something to eat.", ef: { fe: 1 } }
    ]
  },
  c16_cazar_fallo: {
    lineas: [
      { narracion: true, t: "The prey has escaped and the arrow has gone into the air. Try again." }
    ]
  },

  // ---------- Chapter 17: the boat ----------
  c17_abundancia: {
    lineas: [
      { narracion: true, v: [17, 1, 2], cita: true, sonido: "olas" },
      { narracion: true, v: [17, 3, 4], cita: true },
      { narracion: true, v: [17, 5, 6], cita: true },
      {
        eleccion: [
          {
            t: "Give thanks for reaching the sea.",
            ef: { fe: 1 },
            sigue: [{ narracion: true, t: "You give thanks. Eight years in the wilderness, and the Lord has brought them here." }]
          },
          {
            t: "Pitch the tents beside the sea.",
            ef: { obediencia: 1 },
            sigue: [{ narracion: true, t: "You pitch your tents on the shore of the sea, as the Lord has commanded." }]
          },
          {
            t: "Share out the fruit and the wild honey.",
            ef: { amor: 1 },
            sigue: [{ narracion: true, t: "You share the fruit and honey among the children. For the first time they eat until satisfied." }]
          }
        ]
      },
      {
        narracion: true,
        t: "After eight years in the wilderness, you arrive in the land of abundance.",
        ef: { diario: { ref: "1 Nephi 17:1-6", texto: "The family travels eight years through the wilderness and reaches the land of abundance, on the shore of the sea, where they pitch their tents." } }
      }
    ]
  },
  c17_mandato: {
    lineas: [
      { narracion: true, v: [17, 7], cita: true, sonido: "voz" },
      { narracion: true, v: [17, 8], cita: true, sonido: "campana" },
      { narracion: true, v: [17, 9, 10], cita: true },
      {
        eleccion: [
          {
            t: "«Lord, where should I go to find the ore?»",
            ef: { obediencia: 1 },
            sigue: [{ narracion: true, t: "You ask, and the Lord tells you where to go. He never leaves you without an answer." }]
          },
          {
            t: "Accept the command without doubting.",
            ef: { fe: 2 },
            sigue: [{ narracion: true, t: "You accept. You do not know how a boat is built, but you know who will show you." }]
          },
          {
            t: "Think of your family, who will cross the sea.",
            ef: { amor: 1 },
            sigue: [{ narracion: true, t: "You think of your family, and of the land waiting for them on the other side." }]
          }
        ]
      },
      {
        narracion: true,
        t: "The Lord commands you to build a boat after the manner he will show you.",
        mostrar: ["barco"],
        ef: { diario: { ref: "1 Nephi 17:7-10", texto: "The Lord commands Nephi to build a boat after the manner he will show him, and tells him where to find the ore for making tools." } }
      }
    ]
  },
  c17_fuelle: {
    lineas: [
      { narracion: true, v: [17, 11], cita: true, sonido: "tension" },
      { narracion: true, v: [17, 12, 13], cita: true },
      { narracion: true, v: [17, 14, 16], cita: true, sonido: "madera" },
      {
        eleccion: [
          {
            t: "Work without rest on the tools.",
            ef: { obediencia: 2 },
            sigue: [{ narracion: true, t: "You work day and night. The metal melted out of the rock becomes tools." }]
          },
          {
            t: "Give thanks that the Lord is your light.",
            ef: { fe: 1 },
            sigue: [{ narracion: true, t: "You give thanks: the Lord has been your light in the wilderness, and he will be in the sea." }]
          },
          {
            t: "Teach the young the trade.",
            ef: { amor: 1 },
            sigue: [{ narracion: true, t: "You teach the young to smelt and to forge. Knowledge is not lost when it is shared." }]
          }
        ]
      },
      {
        narracion: true,
        t: "You make a bellows of animal hides and tools of the metal you smelt from the rock.",
        ef: { diario: { ref: "1 Nephi 17:11-16", texto: "Nephi makes a bellows of animal hides to stoke the fire and forges tools with the metal he smelts from the rock." } }
      },
      {
        narracion: true,
        t: "With the tools in your hands, the Lord shows you how to build the boat and asks you to begin working on it.",
        mostrar: ["barco"],
        sonido: "madera"
      }
    ]
  },
  c17_murmuracion: {
    lineas: [
      { narracion: true, v: [17, 17, 18], cita: true, enfocar: "laman" },
      { narracion: true, v: [17, 19, 21], cita: true, sonido: "tension" },
      { narracion: true, v: [17, 22], cita: true },
      {
        eleccion: [
          {
            t: "Be grieved by the hardness of their hearts.",
            ef: { amor: 1 },
            sigue: [{ narracion: true, t: "You are grieved. It is not the labor that hurts you, but their unbelief." }]
          },
          {
            t: "Keep building.",
            ef: { obediencia: 1 },
            sigue: [{ narracion: true, t: "You return to the boat. The Lord has commanded you, and that is enough." }]
          },
          {
            t: "Answer with the word of God.",
            ef: { fe: 1 },
            sigue: [{ narracion: true, t: "You answer them with the Scriptures: the Lord has the same regard for all flesh." }]
          }
        ]
      },
      {
        narracion: true,
        t: "Your brothers murmur against you and refuse to work.",
        ef: { diario: { ref: "1 Nephi 17:17-22", texto: "Nephi's brothers murmur against him, refuse to work, and do not believe that he is able to build a boat." } }
      }
    ]
  },
  c17_moises: {
    lineas: [
      { narracion: true, v: [17, 23, 25], cita: true },
      { narracion: true, v: [17, 26, 29], cita: true, sonido: "campana" },
      { narracion: true, v: [17, 30, 35], cita: true },
      { narracion: true, v: [17, 36, 41], cita: true },
      { narracion: true, v: [17, 42, 47], cita: true, sonido: "tension" },
      {
        eleccion: [
          {
            t: "«The Lord has the same regard for all flesh.»",
            ef: { fe: 1 },
            sigue: [{ narracion: true, t: "You say it firmly: the righteous are favored of God, whatever nation they may be of." }]
          },
          {
            t: "Remind them of the Red Sea and the manna.",
            ef: { obediencia: 1 },
            sigue: [{ narracion: true, t: "You remind them of the Red Sea, the manna and the rock that gave water. The Lord always opens a way." }]
          },
          {
            t: "Tell them that your soul is torn for them.",
            ef: { amor: 2 },
            sigue: [{ narracion: true, t: "You tell them with a broken heart: you fear that they will be cast away." }]
          }
        ]
      },
      {
        narracion: true,
        t: "You speak to them of Moses and of the power of God, and your brothers become angry with you.",
        ef: { diario: { ref: "1 Nephi 17:23-47", texto: "Nephi reminds his brothers of the departure from Egypt, the manna, and the rock that gave water, and tells them that the Lord has the same regard for all flesh; they become angry and want to cast him into the sea." } }
      }
    ]
  },
  c17_mano: {
    lineas: [
      { narracion: true, v: [17, 48], cita: true, sonido: "tension" },
      { narracion: true, v: [17, 49, 51], cita: true },
      { narracion: true, v: [17, 52], cita: true },
      { narracion: true, v: [17, 53, 54], cita: true, sonido: "campana" },
      { narracion: true, v: [17, 55], cita: true, sonido: "madera" },
      {
        eleccion: [
          {
            t: "Extend your hand with faith.",
            ef: { fe: 2 },
            sigue: [{ narracion: true, t: "You extend your hand. The Lord shakes them, and they do not consume before you." }]
          },
          {
            t: "Bear no grudge against them.",
            ef: { amor: 2 },
            sigue: [{ narracion: true, t: "You bear them no grudge. They are your brothers." }]
          },
          {
            t: "Return to the work on the boat.",
            ef: { obediencia: 1 },
            sigue: [{ narracion: true, t: "You return to the shipyard. Now your brothers work with you." }]
          }
        ]
      },
      {
        narracion: true,
        t: "Your brothers say: «We know for certain that the Lord is with you».",
        mostrar: ["barcoTerminado"],
        ocultar: ["barco"],
        ef: { objeto: "barco", diario: { ref: "1 Nephi 17:48-55", texto: "Nephi extends his hand toward his brothers and the Lord shakes them; they acknowledge that the Lord is with him and worship the Lord." } }
      }
    ]
  },

  // The labors of chapter 17: the ore from the mine and the sails of the boat.
  c17_minar: {
    lineas: [
      { narracion: true, t: "The vein runs beneath the rock. You must know the way before you lower the pick.", ref: "1 Nephi 17:17" }
    ]
  },
  c17_minar_exito: {
    lineas: [
      { narracion: true, t: "You have mined the ore needed for the tools: iron, copper, and steel.", ef: { fe: 1 } }
    ]
  },
  c17_minar_fallo: {
    lineas: [
      { narracion: true, t: "The pick struck the stone. The vein is lost." }
    ]
  },
  c17_coser: {
    lineas: [
      { narracion: true, t: "The boat's sails must be sewn. One bad stitch and the canvas splits open in the swell.", ref: "1 Nephi 17:8" }
    ]
  },
  c17_coser_exito: {
    lineas: [
      { narracion: true, t: "The sails are sewn and firm. The boat will be able to set sail when the Lord commands it.", ef: { fe: 1 } }
    ]
  },
  c17_coser_fallo: {
    lineas: [
      { narracion: true, t: "The seam has split open. The sail is torn." }
    ]
  },

  // ---------- Chapter 18: the voyage ----------
  c18_construccion: {
    lineas: [
      { narracion: true, t: "The boat is on the sand, its bow toward the sea. It is bigger than it seemed." },
      { narracion: true, v: [18, 1], cita: true, sonido: "madera" },
      { narracion: true, v: [18, 2], cita: true },
      { narracion: true, v: [18, 3], cita: true, sonido: "voz" },
      { narracion: true, v: [18, 4], cita: true },
      {
        eleccion: [
          {
            t: "Look at the finished boat.",
            ef: { fe: 1 },
            sigue: [{ narracion: true, t: "You look at it. It resembles no boat you have ever seen, but it is good, and your brothers know it." }]
          },
          {
            t: "Go up the mountain to pray.",
            ef: { obediencia: 1 },
            sigue: [{ narracion: true, t: "You climb the mountain, as you have done so many times, and the Lord reveals great things to you." }]
          },
          {
            t: "Call your family so that they can prepare.",
            ef: { amor: 1 },
            sigue: [
              {
                narracion: true,
                t: "You call them all. They gather on the shore, with their bundles and their children, and they stand looking at the boat. But no one boards: the Lord's command has not yet come."
              }
            ]
          }
        ]
      },
      {
        narracion: true,
        t: "The boat is finished, according to the word of the Lord.",
        ef: { diario: { ref: "1 Nephi 18:1-4", texto: "Nephi and his brothers hew the timbers, and the Lord shows him how to build the boat; when it is finished, his brothers see that it is good." } }
      }
    ]
  },
  c18_embarque: {
    lineas: [
      { narracion: true, v: [18, 5], cita: true, sonido: "voz" },
      {
        narracion: true,
        t: "And they all go up. Lehi with Sariah; the brothers with their wives; the sons of Ishmael with their mother; Zoram; and Jacob and Joseph, the little ones, in arms. The bundles, the honey, and the seeds are loaded onto the deck.",
        ref: "1 Nephi 18:6",
        // They leave the shore for the boat: they will appear on the deck when it sets sail.
        ocultar: ABARCAN
      },
      {
        narracion: true,
        t: "The bow of the boat rests on the sand, with the sail furled. It has not moved yet: no one casts off the mooring lines until the Lord commands it.",
        ref: "1 Nephi 18:6"
      },
      {
        narracion: true,
        t: "The whole family is on the boat, with the provisions and the seeds.",
        ef: { diario: { ref: "1 Nephi 18:5-6", texto: "The voice of the Lord commands the family to arise and go into the boat, with all their baggage, and Jacob and Joseph, Lehi's sons." } }
      }
    ]
  },
  // The departure: the boat is already on the sea, with the whole family aboard.
  c18_zarpa: {
    lineas: [
      { narracion: true, v: [18, 7], cita: true },
      { narracion: true, v: [18, 8], cita: true, sonido: "olas" },
      {
        eleccion: [
          {
            t: "Care for Jacob and Joseph, who are small.",
            ef: { amor: 2 },
            sigue: [{ narracion: true, t: "You settle them beside your mother. They are too small for this voyage, and they need every care." }]
          },
          {
            t: "Check the provisions.",
            ef: { obediencia: 1 },
            sigue: [{ narracion: true, t: "You check the fruit, the meat, and the honey. Everything is in order." }]
          },
          {
            t: "Look at the open sea.",
            ef: { fe: 1 },
            sigue: [{ narracion: true, t: "You look at the sea. The other shore cannot be seen, but the Lord sees it." }]
          }
        ]
      },
      {
        narracion: true,
        t: "The wind pushes you forward. The promised land lies beyond the sea, and the boat heads toward it.",
        ef: { diario: { ref: "1 Nephi 18:6-8", texto: "The whole family embarks with their provisions and with Jacob and Joseph, Lehi's sons; and the wind carries them toward the promised land." } }
      }
    ]
  },
  c18_rebelion: {
    lineas: [
      { narracion: true, v: [18, 9], cita: true, sonido: "tension" },
      { narracion: true, v: [18, 10], cita: true },
      { narracion: true, v: [18, 11], cita: true, sonido: "cadenas" },
      { narracion: true, v: [18, 12], cita: true },
      {
        eleccion: [
          {
            t: "Do not murmur against the Lord.",
            ef: { obediencia: 2 },
            sigue: [{ narracion: true, t: "You do not murmur. You know that the Lord permits it, and that he knows why." }]
          },
          {
            t: "Pray in silence, bound as you are.",
            ef: { fe: 2 },
            sigue: [{ narracion: true, t: "You pray in silence. No one sees you, but the Lord hears you." }]
          },
          {
            t: "Think of your family, who needs you.",
            ef: { amor: 1 },
            sigue: [{ narracion: true, t: "You think of Jacob and Joseph, who weep, and of your mother, who does not know what to do." }]
          }
        ]
      },
      {
        narracion: true,
        t: "Laman and Lemuel bind you with cords, and the compass stops working.",
        ef: { diario: { ref: "1 Nephi 18:9-12", texto: "Laman and Lemuel bind Nephi with cords and abuse him; the compass that the Lord had prepared stops working." } }
      }
    ]
  },
  c18_tempestad: {
    lineas: [
      { narracion: true, v: [18, 13], cita: true, sonido: "tormenta" },
      { narracion: true, v: [18, 14, 15], cita: true, sonido: "tormenta" },
      {
        eleccion: [
          {
            t: "Endure the onslaught without losing your faith.",
            ef: { fe: 1 },
            sigue: [{ narracion: true, t: "The boat shakes like a husk. You endure." }]
          },
          {
            t: "Do not blame your brothers.",
            ef: { amor: 1 },
            sigue: [{ narracion: true, t: "You do not blame them. You know that the Lord will forgive them if they repent." }]
          },
          {
            t: "Keep praying.",
            ef: { obediencia: 1 },
            sigue: [{ narracion: true, t: "You keep praying. It is the only thing you can do." }]
          }
        ]
      },
      {
        narracion: true,
        t: "A fierce storm breaks out, and you are about to be swallowed by the sea.",
        ef: { diario: { ref: "1 Nephi 18:13-15", texto: "Because the compass does not work, a fierce storm breaks out and the family is about to be swallowed by the sea." } }
      }
    ]
  },
  // The storm challenge: waves and lightning against the boat.
  c18_tempestad_reto: {
    lineas: [
      { narracion: true, t: "Waves rise over the boat and lightning strikes. Hold on until dawn.", ef: { diario: { ref: "1 Nephi 18:12-16", texto: "During the voyage, a storm with lightning and enormous waves shook the boat, and the family had to hold onto the iron bar until dawn." } } }
    ]
  },
  c18_tempestad_exito: {
    lineas: [
      { narracion: true, t: "The boat withstands the onslaught. The sea drags you, but it does not sink you." }
    ]
  },
  c18_tempestad_fallo: {
    lineas: [
      { narracion: true, t: "The sea closes over the boat. Try again." }
    ]
  },
  c18_oracion: {
    lineas: [
      { narracion: true, v: [18, 16], cita: true, sonido: "campana" },
      { narracion: true, v: [18, 17, 18], cita: true, sonido: "tension" },
      { narracion: true, v: [18, 19, 20], cita: true },
      {
        eleccion: [
          {
            t: "Praise the Lord all day.",
            ef: { fe: 2 },
            sigue: [{ narracion: true, t: "You praise him. Bound, unable to move, your voice is all you have, and you use it to praise him." }]
          },
          {
            t: "Do not murmur against your afflictions.",
            ef: { obediencia: 2 },
            sigue: [{ narracion: true, t: "You do not murmur. The Lord sees it, and sustains you." }]
          },
          {
            t: "Pray for Jacob and for Joseph.",
            ef: { amor: 1 },
            sigue: [{ narracion: true, t: "You pray for the little ones, who are distressed without understanding anything." }]
          }
        ]
      },
      {
        narracion: true,
        t: "You turn to your God and praise him all day, and you do not murmur against the Lord.",
        ef: { diario: { ref: "1 Nephi 18:16-20", texto: "Bound, Nephi turns to his God and praises him all day; Jacob and Joseph are distressed, and the power of God threatens to destroy them." } }
      }
    ]
  },
  c18_liberacion: {
    lineas: [
      { narracion: true, v: [18, 21], cita: true, sonido: "desatado" },
      { narracion: true, v: [18, 22], cita: true, sonido: "liahona" },
      {
        eleccion: [
          {
            t: "Take the compass and steer the boat.",
            ef: { obediencia: 2 },
            sigue: [{ narracion: true, t: "You take the compass. It works by your will, and you steer the boat toward the promised land." }]
          },
          {
            t: "Forgive your brothers.",
            ef: { amor: 2 },
            sigue: [{ narracion: true, t: "You forgive them. There is no other way forward." }]
          },
          {
            t: "Give thanks for the deliverance.",
            ef: { fe: 1 },
            sigue: [{ narracion: true, t: "You give thanks: the Lord has delivered them from the depths of the sea." }]
          }
        ]
      },
      {
        narracion: true,
        t: "They loose you, you take the compass, and you steer the boat toward the promised land.",
        ef: { diario: { ref: "1 Nephi 18:20-22", texto: "Seeing that they would perish, the brothers loose Nephi; he takes the compass, which works according to his will, and steers the boat toward the promised land." } }
      }
    ]
  },
  c18_llegada: {
    lineas: [
      { narracion: true, v: [18, 23], cita: true, sonido: "olas" },
      { narracion: true, v: [18, 24], cita: true },
      { narracion: true, v: [18, 25], cita: true, sonido: "amanecer" },
      {
        eleccion: [
          {
            t: "Go ashore and kiss the ground.",
            ef: { amor: 1 },
            sigue: [{ narracion: true, t: "You go ashore and place your hand on the ground. It is the land the Lord has given them." }]
          },
          {
            t: "Sow the seeds you brought.",
            ef: { obediencia: 1 },
            sigue: [{ narracion: true, t: "You sow all the seeds you brought. The land is good, and the Lord has prepared it." }]
          },
          {
            t: "Give thanks for having arrived.",
            ef: { fe: 2 },
            sigue: [{ narracion: true, t: "You give thanks. The Lord has kept his promise: he has brought them to the promised land." }]
          }
        ]
      },
      {
        narracion: true,
        t: "You have arrived in the promised land.",
        ef: { diario: { ref: "1 Nephi 18:23-25", texto: "After sailing many days, the family reaches the promised land, where they work the land, plant their seeds, and find animals of every kind and ores." } }
      }
    ]
  },

  // ---------- Chapters 19 and 20: the plates and the vineyard of the Lord ----------

  // The command to write: the brass plates of the ministry.
  c19_planchas: {
    lineas: [
      { narracion: true, t: "On the tabernacle plateau there is a smell of brass. On the altar lie plates and the engraving tool." },
      { narracion: true, v: [19, 1], cita: true },
      { narracion: true, t: "The Lord does not ask you for a record of wars, but for the ministry and the prophecies.", ref: "1 Nephi 19:3-5" },
      { narracion: true, t: "And there is a part that weighs on you: that of Jerusalem, which you have seen with your own eyes.", ref: "1 Nephi 19:20" },
      {
        eleccion: [
          {
            t: "Begin with the history of your father.",
            ef: { fe: 1 },
            sigue: [
              { narracion: true, t: "You begin at the beginning: Lehi's vision, the book, and the promise to depart." },
              { narracion: true, t: "You write it slowly, with the steady hand of one who knows that what he writes others will read.", ref: "1 Nephi 19:2" }
            ]
          },
          {
            t: "Engrave the ministry and the prophecies first, as you are commanded.",
            ef: { obediencia: 1 },
            sigue: [
              { narracion: true, t: "You touch the metal with the engraving tool and carve the first things, adding nothing." },
              { narracion: true, t: "The letters sink into the brass. What is written first cannot be lost." }
            ]
          },
          {
            t: "Ask your father how these things are borne.",
            ef: { amor: 1 },
            sigue: [
              { q: "lehi", t: "Son, we do not bear them: we write them. The Lord has not given you an easy task, but one that is upheld by obedience." },
              { narracion: true, t: "You thank him. From today on you understand why his voice grew hard." }
            ]
          }
        ]
      },
      { narracion: true, t: "As evening falls, the plates are covered with brass dust.", ef: { diario: { ref: "1 Nephi 19:1-5", texto: "Nephi makes plates of metal on which to record the history of his people, the ministry, and the prophecies.", sonido: "escribir" } } }
    ]
  },
  // The altar: two sets of plates, the history and the ministry.
  c19_altar: {
    lineas: [
      { narracion: true, t: "The altar is cold. On the stone lie the newly made plates and the burin." },
      { narracion: true, v: [19, 3], cita: true },
      { narracion: true, t: "Two sets are needed: the history and the wars, and the ministry and the prophecies.", ref: "1 Nephi 19:4" },
      { q: "lehi", t: "Write the sacred things, son, and leave the rest. If you err, the ancients also erred, but do not write out of vanity: write what the Lord has entrusted to you." },
      { narracion: true, t: "You put the burin away carefully. What you engrave today will be what your children read.", ref: "1 Nephi 19:5-6" },
      { narracion: true, t: "The two sets are ready, and the brass begins to carry the memory of the people.", ef: { diario: { ref: "1 Nephi 19:3-4", texto: "Nephi prepares two sets of plates: one for the history of the people and another for the ministry and the prophecies.", sonido: "escribir" } } }
    ]
  },
  // The tree of life: the sign of his death.
  c19_arbol: {
    lineas: [
      { narracion: true, t: "The tree of life rises on the hillside. Its trunk is strong, its leaves shine like polished metal." },
      { narracion: true, v: [19, 10], cita: true },
      { narracion: true, t: "The sign is this: the Lord will visit his people with his voice, and others with thunder and fire.", ref: "1 Nephi 19:11-12" },
      { q: "juan", t: "Nephi, what I saw in the book was greater than a life. It was a death and a resurrection, and a sign for the islands of the sea." },
      {
        eleccion: [
          {
            t: "Ask John to tell you what he saw.",
            ef: { fe: 1 },
            sigue: [
              { narracion: true, t: "John tells you slowly: a gentle Lamb, a cross, the dead standing." },
              { narracion: true, t: "And then he adds something you did not expect: that the Lamb walked ahead, alone." }
            ]
          },
          {
            t: "Stay silent and look at the tree.",
            ef: { obediencia: 1 },
            sigue: [
              { narracion: true, t: "You stand still beside the trunk. The wind moves the leaves: it is a forest full of people." },
              { narracion: true, t: "The vision stays engraved. You do not understand it yet, and for that reason it does not leave you." }
            ]
          },
          {
            t: "Write the sign exactly as you saw it.",
            ef: { amor: 1 },
            sigue: [
              { narracion: true, t: "You write it without adornment, for those who are in captivity.", ref: "1 Nephi 19:18-19" }
            ]
          }
        ]
      },
      { narracion: true, t: "Under the tree, the brass keeps the first tidings of his death.", ef: { diario: { ref: "1 Nephi 19:10-12", texto: "Nephi writes the sign of the Messiah's death: three days of darkness, thunder, and mountains rising up.", sonido: "escribir" } } }
    ]
  },
  // The reading to the brothers: Isaiah compared with them.
  c19_lectura: {
    lineas: [
      { narracion: true, t: "Your brothers have sat down in a circle on the ground. In the center, the plates lie open." },
      { narracion: true, v: [19, 22], cita: true },
      { narracion: true, t: "You read them what is said of Moses and of Isaiah, and you compare the Scriptures among yourselves.", ref: "1 Nephi 19:23" },
      { narracion: true, v: [19, 24], cita: true },
      { q: "sam", t: "Brother, what does it mean that we are a branch that has been broken off?" },
      { q: "nefi", t: "That you are a remnant who keeps the promise, though the world has cast you out of its house. Compare the Scriptures with yourselves and you will have hope, like your brothers whom you have been separated from." },
      { narracion: true, t: "And Sam nods slowly. That afternoon no one leaves until the reading is finished.", ef: { diario: { ref: "1 Nephi 19:22-24", texto: "Nephi reads to his brothers what is engraved on the brass plates and asks them to compare the Scriptures with themselves.", sonido: "escribir" } } }
    ]
  },
  // The conversation with Lehi: the covenants the Lord does not forget.
  c19_lehi: {
    lineas: [
      { narracion: true, t: "Your father draws near slowly. Whiter hair, trembling hands, a steady voice." },
      { q: "lehi", t: "You have taken up the plates of the ministry. That is what the Lord told me you would do, and what the ancient prophets did before you." },
      { narracion: true, v: [19, 15], cita: true },
      { q: "lehi", t: "The Lord does not forget his covenants. Someday those of Jerusalem will stop turning away their hearts, and then he will remember his people." },
      { q: "nefi", t: "And what of us, father?" },
      { q: "lehi", t: "That they will speak of you. Write it, son, and keep writing it until it is fulfilled: from one generation to another, from one prophet to another, until you receive new commandments from the Lord." },
      { narracion: true, t: "He places his hand on your shoulder. His hand trembles, but the gesture is the same as always.", ref: "1 Nephi 19:4", ef: { fe: 1, diario: { ref: "1 Nephi 19:15-16", texto: "Lehi reminds Nephi that the Lord will remember the covenants with the house of Israel, and that the plates will pass from generation to generation." } } }
    ]
  },
  // The mountains that will rise up.
  c19_montanas: {
    lineas: [
      { narracion: true, t: "To the north, beyond the ridge, the land breaks into cliffs and quarries." },
      { narracion: true, v: [19, 12], cita: true },
      { narracion: true, t: "The kings of the islands of the sea, peoples you cannot yet name. They shall cry out for the Spirit." },
      {
        eleccion: [
          {
            t: "Write the prophecy exactly as you saw it.",
            ef: { obediencia: 1 },
            sigue: [
              { narracion: true, t: "You write the cleft and the groaning of the kings, arranging nothing." }
            ]
          },
          {
            t: "Climb to the highest cliff and look toward the islands.",
            ef: { fe: 1 },
            sigue: [
              { narracion: true, t: "From the cliff you see the sea, and beyond it a strip of land: the islands of Isaiah.", ref: "1 Nephi 19:16" }
            ]
          },
          {
            t: "Return with your father and tell him.",
            ef: { amor: 1 },
            sigue: [
              { narracion: true, t: "You run down to tell him. Your father nods: the ancient prophets saw the same thing." }
            ]
          }
        ]
      },
      { narracion: true, t: "The ground trembles beneath your feet. It is not a tremor: it is a promise, and you have written it.", ef: { diario: { ref: "1 Nephi 19:11-12", texto: "Nephi writes the prophecy of the mountains that shall rise up and of the rocks of the earth that shall cleave asunder." } } }
    ]
  },
  // The summits: the gathering of the four parts of the earth.
  c19_cumbres: {
    lineas: [
      { narracion: true, t: "From the summit you see the promised land, the sea to the south, and the islands on the other side." },
      { narracion: true, v: [19, 16], cita: true },
      { narracion: true, v: [19, 17], cita: true },
      { q: "juan", t: "Four parts of the earth, says the prophet. And none of them is far, if the Lord is to gather his people." },
      { narracion: true, t: "You write until the light is gone. The mountain keeps the wet ink.", ref: "1 Nephi 19:21", ef: { fe: 1, diario: { ref: "1 Nephi 19:16-17", texto: "Nephi writes that the Lord will gather the house of Israel from the four parts of the earth, and that all the earth shall see his salvation." } } }
    ]
  },

  // ---------- Chapter 20: the vineyard of the Lord ----------
  c20_fuente: {
    lineas: [
      { narracion: true, t: "The fountain springs out among the rocks, the water so clear that the bottom can be seen." },
      { narracion: true, v: [20, 21], cita: true },
      { narracion: true, t: "That is the voice of the Lord to those he brings out of captivity: water where there was none.", ref: "1 Nephi 20:17-18" },
      {
        eleccion: [
          {
            t: "Drink from the fountain.",
            ef: { fe: 1 },
            sigue: [
              { narracion: true, t: "The water is cold and tastes of stone. You drink slowly, and something within you loosens." }
            ]
          },
          {
            t: "Fill the vessel for the family.",
            ef: { amor: 1 },
            sigue: [
              { narracion: true, t: "You fill the vessel and cover it with a wet cloth. Bread, water, and a promise." }
            ]
          },
          {
            t: "Look for the crevice where the water comes out.",
            ef: { obediencia: 1 },
            sigue: [
              { narracion: true, t: "You lift the stones. The water does not push: it flows. Like the word of the Lord." }
            ]
          }
        ]
      },
      { narracion: true, t: "You leave the fountain full and the waterskin beside it, for whoever is thirsty.", ef: { diario: { ref: "1 Nephi 20:21", texto: "In the vineyard of the Lord there is a fountain that springs from the rock, like the waters the Lord gave his people in the wilderness." } } }
    ]
  },
  // The tower: the Lord who is the first and the last.
  c20_torre: {
    lineas: [
      { narracion: true, t: "The tower of the vineyard rises above the hillside. From up there you see the planting, row by row." },
      { narracion: true, v: [20, 12], cita: true },
      { narracion: true, t: "And beforehand he told you why: for stubbornness, with a neck of iron and a brow of brass.", ref: "1 Nephi 20:4-5, 10" },
      { q: "apostol1", t: "The Lord does not leave his people as they are. He cleanses them in the furnace of affliction so that his name, and not the world's, is the one that is glorified." },
      { narracion: true, t: "In the tower there is an extinguished hearth and a clay bowl. Here the vineyard was watched over." },
      { narracion: true, t: "From the tower the sea is seen in the distance, and the land the Lord gave to your father.", ef: { diario: { ref: "1 Nephi 20:4-10", texto: "Nephi writes that the Lord purifies his people in the furnace of affliction, though their neck is of iron.", sonido: "escribir" } } }
    ]
  },
  // The winepress: the name that must not be blotted out.
  c20_lagar: {
    lineas: [
      { narracion: true, t: "The winepress is beside the press. The juice will run over the stone like blood." },
      { narracion: true, v: [20, 19], cita: true },
      { narracion: true, t: "The vineyard does not save itself: it is pruned, watered, and tended. The people, likewise." },
      { narracion: true, v: [20, 20], cita: true },
      { q: "nefi", t: "Is the song to be ours, or that of those who do not yet hear us?" },
      { q: "lehi", t: "The song is yours, son. For those who do not hear us, the day will come when it is too late, and their song will serve them no longer.", ref: "1 Nephi 20:20" },
      { narracion: true, t: "You wash the winepress stone and linger, looking at the press, thinking of the missing grape.", ef: { diario: { ref: "1 Nephi 20:19-20", texto: "Nephi writes that the Lord redeemed Jacob and that his name must not be cut off nor blotted out from his presence." } } }
    ]
  },
  // The judgment: there is no peace for the wicked.
  c20_sentencia: {
    lineas: [
      { narracion: true, t: "At the foot of the tower is a stone plateau. It is where judgment upon the vineyard is pronounced." },
      { narracion: true, v: [20, 22], cita: true },
      { narracion: true, t: "There is no peace for the wicked. Not in the vineyard, not on the earth, not in the house." },
      {
        eleccion: [
          {
            t: "Ask why the Lord withholds his anger.",
            ef: { fe: 1 },
            sigue: [
              { narracion: true, t: "The answer is written: for the sake of his name, so that his honor may not be given to another.", ref: "1 Nephi 20:9-11" }
            ]
          },
          {
            t: "Return to the rows and pull out the weeds.",
            ef: { obediencia: 1 },
            sigue: [
              { narracion: true, t: "You pull out the weeds. It is endless work, and that is why the Lord speaks of it." }
            ]
          },
          {
            t: "Look for your mother and Sam to help you.",
            ef: { amor: 1 },
            sigue: [
              { narracion: true, t: "Your mother and Sam are breathless, and the rows are finished sooner." }
            ]
          }
        ]
      },
      { narracion: true, t: "The judgment is written. And in the judgment there is, for those who hear it, a hidden promise.", ef: { diario: { ref: "1 Nephi 20:22", texto: "Nephi writes that, even after all the Lord has done, there is no peace for the wicked." } } }
    ]
  },
  // The twelve apostles on the hillside.
  c20_apostoles: {
    lineas: [
      { narracion: true, t: "On the hillside, the twelve sit in a row, as in the vision. They do not speak: they wait." },
      { narracion: true, v: [20, 6], cita: true },
      { narracion: true, t: "They do not write: they listen and keep it. The word for the Gentiles also reaches them.", ref: "1 Nephi 20:6-8" },
      { q: "apostol2", t: "Nephi, we already have our way. Ours is to bear testimony." },
      { q: "nefi", t: "What the Lord has given you: to be his witnesses in the islands of the sea, where our voice has not yet arrived." },
      { narracion: true, t: "The apostle nods. He rises, shakes the dust from his robe, and sits down again to wait.", ef: { diario: { ref: "1 Nephi 20:6-8", texto: "The Lord promises to set up his servant as a light to the Gentiles, and the twelve apostles wait for the testimony that is their portion." } } }
    ]
  },
  // The vineyard itself: the furnace of affliction.
  c20_vina: {
    lineas: [
      { narracion: true, t: "The rows rise and fall with the hillside. The fruit is still green, and the juice does not yet run." },
      { narracion: true, v: [20, 10], cita: true },
      { narracion: true, v: [20, 9], cita: true },
      { narracion: true, t: "The Lord did not choose you for being better: he chose you after the affliction.", ref: "1 Nephi 20:9-11" },
      {
        eleccion: [
          {
            t: "Work the vineyard a whole day.",
            ef: { obediencia: 1 },
            sigue: [
              { narracion: true, t: "You prune, tie, and water. At sunset your shoulders ache, and the vineyard is better than before." }
            ]
          },
          {
            t: "Ask your father why the Lord withholds his anger.",
            ef: { fe: 1 },
            sigue: [
              { q: "lehi", t: "Because his name is worth more than our impatience, son. And because a people who have not learned to wait have not learned to be his." }
            ]
          },
          {
            t: "Bring your mother to see the vineyard.",
            ef: { amor: 1 },
            sigue: [
              { narracion: true, t: "Your mother climbs up looking at the rows. Of this land no promise is made; rather, it is given." }
            ]
          }
        ]
      },
      { narracion: true, t: "You write the rest with the sun high: I have purified you, I have chosen you.", ef: { diario: { ref: "1 Nephi 20:9-10", texto: "The Lord says that he has purified his servant and chosen him in the furnace of affliction." } } }
    ]
  },

  // ---------- Chapters 21 and 22: the islands of the sea and the meaning ----------

  // The island: the Lord calls to the islands.
  c21_isla: {
    lineas: [
      { narracion: true, t: "The island is small: sand, brush, and a rock in the mist. On the other side, the promised land." },
      { narracion: true, v: [21, 1], cita: true },
      { narracion: true, v: [21, 3], cita: true },
      { narracion: true, t: "It is not a letter for one people: it is a charge to the islands of the sea and distant peoples.", ref: "1 Nephi 21:1, 21:6-8" },
      {
        eleccion: [
          {
            t: "Look for signs of other peoples among the stones of the clearing.",
            ef: { fe: 1 },
            sigue: [
              { narracion: true, t: "Polished shells, a net dried in the sun, a stone with a drawing. Someone else trod this island." },
              { narracion: true, t: "You keep the drawing. If the Lord gathers his people, someone will have to arrive here.", ref: "1 Nephi 21:16" }
            ]
          },
          {
            t: "Write the command on the stone by the shore.",
            ef: { obediencia: 1 },
            sigue: [
              { narracion: true, t: "You carve with a stone tool, so that whoever comes after you may read it." }
            ]
          },
          {
            t: "Return home with the family and tell them.",
            ef: { amor: 1 },
            sigue: [
              { narracion: true, t: "Sam asks whether the islands have a name. They do: the islands of the sea." }
            ]
          }
        ]
      },
      { narracion: true, t: "The wind brings the smell of salt and of another land. Here begins what you must write.", ef: { diario: { ref: "1 Nephi 21:1-3", texto: "The Lord calls to the islands of the sea and to the house of Israel, and to his servant he says: in thee will I be glorified." } } }
    ]
  },
  // The sea: he who has mercy on them shall guide them.
  c21_mar: {
    lineas: [
      { narracion: true, t: "The sea rises and calms. The waves leave foam on the sand and then carry it away." },
      { narracion: true, v: [21, 10], cita: true },
      { narracion: true, t: "The Lord not only brings them out of captivity: he gives them food and drink, turns the sun aside.", ref: "1 Nephi 21:9-11" },
      { narracion: true, v: [21, 11], cita: true },
      { narracion: true, t: "And even the mountain moves, if necessary, so that the way of his people may be plain." },
      {
        eleccion: [
          {
            t: "Take water from the sea and taste it.",
            ef: { fe: 1 },
            sigue: [
              { narracion: true, t: "It is salt. But in the crevice of the rock there is a sweet vein: the fountain runs alongside." }
            ]
          },
          {
            t: "Gather dry firewood for the night.",
            ef: { obediencia: 1 },
            sigue: [
              { narracion: true, t: "The wood along the shore is dry. With a tender branch you can make fire." }
            ]
          },
          {
            t: "Find a high place to sleep and watch the others.",
            ef: { amor: 1 },
            sigue: [
              { narracion: true, t: "You choose a spot where the wind does not reach and leave it ready before it grows dark." }
            ]
          }
        ]
      },
      { narracion: true, t: "Night falls over the water. Here hunger, thirst, and the sun have nothing more to do.", ef: { diario: { ref: "1 Nephi 21:9-11", texto: "The Lord promises to the prisoners of darkness that they shall come forth, that they shall not hunger nor thirst, and that he will guide them to springs of water." } } }
    ]
  },
  // The clearing of the twelve stones: the covenant with the people.
  c21_iglesia: {
    lineas: [
      { narracion: true, t: "Up high there is a clearing with twelve standing stones, and between them an open passage." },
      { narracion: true, v: [21, 8], cita: true },
      { narracion: true, t: "You are become a covenant: the islands shall hear the word; the desolate land shall have an owner.", ref: "1 Nephi 21:8-9" },
      { q: "apostol2", t: "Here is where we will gather. Twelve stones, twelve witnesses, and an open passage for whoever comes from outside." },
      { q: "nefi", t: "And whoever comes will not have to bring anything, only to listen." },
      { narracion: true, t: "You sit between two stones. The sun shines full and there is no need for shade yet.", ef: { diario: { ref: "1 Nephi 21:8-9", texto: "The Lord preserves his servant and gives him as a covenant of the people, to establish the land and make the desolate inheritances to be inherited." } } }
    ]
  },

  // The land of promise: he has it written on the palms of his hands.
  c21_promision: {
    lineas: [
      { narracion: true, t: "To the south, across the water, the land of promise. The hills slope down to the shore." },
      { narracion: true, v: [21, 16], cita: true },
      { narracion: true, v: [21, 18], cita: true },
      { narracion: true, t: "You are not alone: people are coming, those the Lord brought from captivity and those with no place.", ref: "1 Nephi 21:17-20" },
      { narracion: true, v: [21, 23], cita: true },
      {
        eleccion: [
          {
            t: "Look at the far side of the water until the light closes in.",
            ef: { fe: 1 },
            sigue: [
              { narracion: true, t: "The land turns gray, then blue, and finally a line of gold." }
            ]
          },
          {
            t: "Count the boats that are on the shore.",
            ef: { obediencia: 1 },
            sigue: [
              { narracion: true, t: "There are six wooden boats, two of them mended with planks. The nets dry in the sun." },
              { narracion: true, t: "You note the numbers on the edge of a board. A port's figures are kept in memory." }
            ]
          },
          {
            t: "Go and bring your mother to see the land with her own eyes.",
            ef: { amor: 1 },
            sigue: [
              { narracion: true, t: "Your mother gazes for a long while. She says the land is good if one can give for it." }
            ]
          }
        ]
      },
      { narracion: true, t: "Far off, a boat pulls from the shore. It does not yet carry anyone, but it already carries someone.", ef: { diario: { ref: "1 Nephi 21:16-18", texto: "The Lord has his people written on the palms of his hands, and those who were cast far away will draw near again." } } }
    ]
  },
  // John by the water.
  c21_juan: {
    lineas: [
      { narracion: true, t: "John comes down from the stones and stays with you, looking at the sea." },
      { q: "juan", t: "I saw the Lamb and those who follow him. And I saw that his path was the same as ours, only that he went ahead." },
      { narracion: true, v: [21, 15], cita: true },
      { q: "nefi", t: "Then how do we fulfill what has been entrusted to us?" },
      { q: "juan", t: "By writing. What the Lord has written on the palms of his hands is not lost by being written: it is made sure. Tomorrow there will be more hands to read it." },
      { narracion: true, t: "The water rises and falls on the rock. In the clearing, the twelve still wait to be called.", ef: { diario: { ref: "1 Nephi 21:15-16", texto: "The Lord says he will never forget the house of Israel, whom he has written on the palms of his hands." } } }
    ]
  },
  // The young apostle: the kings will rise up.
  c21_apostol: {
    lineas: [
      { narracion: true, t: "The youngest apostle keeps looking at the sea. He is the only one who has not sat down." },
      { q: "apostol1", t: "Write, Nephi. We already have the testimony; what is our portion is the way, and the way passes through the sea." },
      { narracion: true, v: [21, 7], cita: true },
      { narracion: true, t: "One day the kings of the earth will rise before this Servant. That is why it must be written well." },
      { q: "nefi", t: "And if they do not read it?" },
      { q: "apostol1", t: "Then another will read it for us, as you read Isaiah today. The word does not stay with the one who heard it: it seeks the one who needs it." },
      { narracion: true, t: "The apostle points at the sea. One sails with its sails spread: a whole people could fit in its bow.", ef: { diario: { ref: "1 Nephi 21:6-7", texto: "The Lord will set up his servant as a light to the nations, and the kings will rise up and the princes will worship because of the Lord who is faithful." } } }
    ]
  },

  // ---------- Chapter 22: the meaning of the prophecies ----------

  // The plateau: the brothers ask what these things mean.
  c22_explanada: {
    lineas: [
      { narracion: true, t: "On the plateau your brothers are waiting for you: Sam, Lemuel, and Laman, all three together." },
      { narracion: true, v: [22, 1], cita: true },
      { narracion: true, v: [22, 2], cita: true },
      { q: "lemuel", t: "And of whom are those things spoken, Nephi? Of us?" },
      { q: "nefi", t: "Of us and of all who will come after. What is written is true, and it has to do with the flesh and with the spirit at once." },
      { narracion: true, t: "And then Lemuel sits down on the ground, because that answer has taken his breath away.", ref: "1 Nephi 22:2-3" },
      {
        eleccion: [
          {
            t: "Explain to them about the house of Israel, scattered among all the nations.",
            ef: { fe: 1 },
            sigue: [
              { narracion: true, t: "You tell them that Jerusalem will be taken into captivity and that the tribes are already scattered.", ref: "1 Nephi 22:4-5" },
              { narracion: true, t: "Sam asks why the Lord tells them in advance. So that they may prepare." }
            ]
          },
          {
            t: "Speak of the book of the Lamb and of the one who opens it.",
            ef: { obediencia: 1 },
            sigue: [
              { narracion: true, t: "You speak to them of the final book and of the iron rod, to which the just cling.", ref: "1 Nephi 22:29" },
              { narracion: true, t: "Laman asks who upholds the rod: the Holy One of Israel, who judges justly.", ref: "1 Nephi 22:21" }
            ]
          },
          {
            t: "Tell them what you have learned from your father and your brothers.",
            ef: { amor: 1 },
            sigue: [
              { narracion: true, t: "You tell them of the flight, the boat, the storm, and the miracle of the bands." }
            ]
          }
        ]
      },
      { narracion: true, t: "When it grows dark, the three go home. They have understood what they can, which is not little.", ef: { diario: { ref: "1 Nephi 22:1-3", texto: "Nephi's brothers ask him what the things he has read mean, and he answers them that the voice of the Spirit made them known to the prophet." } } }
    ]
  },
  // The old vineyard: the great and abominable church.
  c22_vid: {
    lineas: [
      { narracion: true, t: "An old vineyard covers the north slope. It is the great vine of prophecy, its grapes almost black." },
      { narracion: true, v: [22, 13], cita: true },
      { narracion: true, t: "The great and abominable church, harlot of all the earth. Its history is written in what you read.", ref: "1 Nephi 22:13-14" },
      { q: "juan", t: "The one who rises against the Lamb ends up falling, and great will be her fall." },
      { narracion: true, t: "As he speaks, a dark bird carries off a grape from the highest vine and flies away toward the south." }
    ]
  },
  // The iron rod: the prophet like unto Moses.
  c22_vara: {
    lineas: [
      { narracion: true, t: "An iron rod rises beside the plateau, with the cold shine of newly forged metal." },
      { narracion: true, v: [22, 20], cita: true },
      { narracion: true, v: [22, 21], cita: true },
      { narracion: true, t: "The rod is not let go. That is why the just cling to it when the fog blinds them: so as not to fall.", ref: "1 Nephi 22:20-21" },
      {
        eleccion: [
          {
            t: "Grip the rod with both hands.",
            ef: { fe: 1 },
            sigue: [
              { narracion: true, t: "The metal is cold and vibrates a little, as if something passed through it. You do not let go." }
            ]
          },
          {
            t: "Rehearse aloud the message for the people.",
            ef: { obediencia: 1 },
            sigue: [
              { narracion: true, t: "You repeat it three times. On the third it comes out clean: you no longer repeat it out of habit." }
            ]
          },
          {
            t: "Return to the plateau and look for your brothers.",
            ef: { amor: 1 },
            sigue: [
              { narracion: true, t: "You read them what is said of the rod. Lemuel looks at it for a long while and nods without a word." }
            ]
          }
        ]
      },
      { narracion: true, t: "The iron rod remains there, planted in the earth, waiting for those who need it.", ef: { diario: { ref: "1 Nephi 22:20-21", texto: "The Lord will prepare a way for his people and raise up a prophet like unto Moses, who is the Holy One of Israel and shall judge justly." } } }
    ]
  },

  // The field of the dead: he that shall not perish.
  c22_resucitados: {
    lineas: [
      { narracion: true, t: "In the western field the ground is disturbed. Many have been buried here." },
      { narracion: true, v: [22, 18], cita: true },
      { narracion: true, v: [22, 19], cita: true },
      { narracion: true, t: "A time of blood, of fire, and of smoke will come upon this land." },
      {
        eleccion: [
          {
            t: "Put yourself in the place of those who are under the earth.",
            ef: { fe: 1 },
            sigue: [
              { narracion: true, t: "You think of those here: those who believed and those who did not. Earth makes no distinction." }
            ]
          },
          {
            t: "Mark the headstones to know how many remain.",
            ef: { obediencia: 1 },
            sigue: [
              { narracion: true, t: "You count the standing stones and those already fallen. It is a long task." }
            ]
          },
          {
            t: "Carry water to those who are working in the field.",
            ef: { amor: 1 },
            sigue: [
              { narracion: true, t: "You leave the pitcher at the edge and they drink. One nods to you." }
            ]
          }
        ]
      },
      { narracion: true, t: "The wind blows among the headstones. The earth keeps everyone alike; the Lord does not.", ef: { diario: { ref: "1 Nephi 22:18-19", texto: "Nephi writes that the time of blood, fire, and smoke will come upon the surface of the earth, and that the just shall not perish." } } }
    ]
  },
  // The temple: the fold, the shepherd, and the Holy One of Israel.
  c22_templo: {
    lineas: [
      { narracion: true, t: "The temple rises at the back of the plain. It is the only tall building, and it has no doors." },
      { narracion: true, v: [22, 24], cita: true },
      { narracion: true, v: [22, 25], cita: true },
      { narracion: true, t: "A fold and a shepherd. And sheep that know him, that are led instead of pulling at the halter.", ref: "1 Nephi 22:25-26" },
      { q: "apostol3", t: "I was in the vision, Nephi. And I saw those who walked toward the fold. They were not dragged: they walked alone, and they knew where they were going." },
      {
        eleccion: [
          {
            t: "Climb the steps and enter the temple.",
            ef: { fe: 1 },
            sigue: [
              { narracion: true, t: "Inside it is empty and light comes in through the cracks. One day a sermon will be preached here." }
            ]
          },
          {
            t: "Measure the facade in paces, as if you already had to build it.",
            ef: { obediencia: 1 },
            sigue: [
              { narracion: true, t: "Eighteen paces wide, twenty-two deep. The numbers do not matter." }
            ]
          },
          {
            t: "Wait for your brothers in the shadow of the temple.",
            ef: { amor: 1 },
            sigue: [
              { narracion: true, t: "The three arrive together, as always. And this time they stay with you until the sun sets." }
            ]
          }
        ]
      },
      { narracion: true, t: "From the steps the whole plain is visible, with the iron rod shining in the distance.", ef: { diario: { ref: "1 Nephi 22:24-25", texto: "The Holy One of Israel shall reign with dominion and power, and shall gather his children from the four parts of the earth and count his sheep." } } }
    ]
  },
  // John at the foot of the stairs: the last words of this chapter.
  c22_juan: {
    lineas: [
      { narracion: true, t: "John waits for you at the foot of the stairs, with the sea behind him and the sun already low." },
      { narracion: true, v: [22, 30], cita: true },
      { narracion: true, v: [22, 31], cita: true },
      { q: "juan", t: "Then the plates are not for us alone. Each generation will receive them and carry them forward, and none will go unread." },
      { q: "nefi", t: "And if one leaves them unread?" },
      { q: "juan", t: "There will be another who reads them. That is what the four parts of the earth mean: that the word knows no borders." },
      { narracion: true, t: "The light fades from the sky little by little. And so Nephi's story ends: with a task." },
      { narracion: true, t: "And so it is. Amen.", ef: { fe: 1, obediencia: 1, diario: { ref: "1 Nephi 22:30-31", texto: "Nephi writes that the things of the brass plates are true, and that those who are obedient and endure to the end shall be saved in the last day." } } }
    ]
  },

  // ---------- Optional prayers ----------
  oracion_1: {
    lineas: [
      { narracion: true, t: "You kneel and cry out to the Lord in silence.", gesto: { nefi: "arrodillado" } },
      { narracion: true, t: "A quiet peace fills your heart. You know that the Lord hears you.", sonido: "campana", ef: { fe: 1 } },
      { narracion: true, t: "You rise with greater faith.", gesto: { nefi: "quieto" } }
    ]
  },
  oracion_2: {
    lineas: [
      { narracion: true, t: "You stop and lift your heart to the Lord.", gesto: { nefi: "orar" } },
      { narracion: true, t: "You remember your father's words: the Lord does not suffer those who come to him to perish.", ref: "1 Nephi 1:14", sonido: "campana", ef: { fe: 1 } },
      { narracion: true, t: "You continue on your way with a firmer heart.", gesto: { nefi: "quieto" } }
    ]
  },
  // The same prayer, but on your knees: in the valleys, Nephi kneels down to pray.
  oracion_3: {
    lineas: [
      { narracion: true, t: "You kneel and lift your heart to the Lord.", gesto: { nefi: "arrodillado" } },
      { narracion: true, t: "You remember your father's words: the Lord does not suffer those who come to him to perish.", ref: "1 Nephi 1:14", sonido: "campana", ef: { fe: 1 } },
      { narracion: true, t: "You rise with a firmer heart.", gesto: { nefi: "quieto" } }
    ]
  },
  // The labor of chapter 18: keeping your course during the voyage.
  c18_remar: {
    lineas: [
      { narracion: true, t: "The wind carries you out to sea, but the swell pushes you. Take the helm and hold your course.", ref: "1 Nephi 18:6-8" }
    ]
  },
  c18_remar_exito: {
    lineas: [
      { narracion: true, t: "The boat has held its course and no one has become seasick.", ef: { fe: 1 } }
    ]
  },
  c18_remar_fallo: {
    lineas: [
      { narracion: true, t: "The boat has gone off course and is listing. Straighten the bow." }
    ]
  },

  // The object of chapter 1: coins.
  c1_objeto: {
    lineas: [
      { narracion: true, t: "The pouch of coins is still where they left it, by the door of the house." },
      { narracion: true, t: "Your father looks at it and leaves it: nothing has been given us, but nothing taken from us.", ef: { fe: 1 } }
    ]
  },

  // The object of chapter 2: seeds.
  c2_objeto: {
    lineas: [
      { narracion: true, t: "The waterskin of seeds is by the water's edge, where they raised the altar." },
      { narracion: true, t: "Inside there are seeds of every kind. With them, a garden is possible.", ef: { fe: 1 } }
    ]
  },

  // The object of chapter 3: key.
  c3_objeto: {
    lineas: [
      { narracion: true, t: "The key to Laban's house is in the hollow, among the stones." },
      { narracion: true, t: "It serves a house that is no longer yours. Even so, you keep it.", ef: { fe: 1 } }
    ]
  },

  // The object of chapter 4: sword.
  c4_objeto: {
    lineas: [
      { narracion: true, t: "Laban's sword is where the treasure was, beside the rock." },
      { narracion: true, t: "Nephi girdes it on. The weight of the steel goes with the weight of death.", ef: { fe: 1 } }
    ]
  },

  // The object of chapter 5: seeds of every kind.
  c5_objeto: {
    lineas: [
      { narracion: true, t: "The seeds of every kind are in the little heaps in the garden." },
      { narracion: true, t: "Your father counts them one by one, as one counts what is to be sown.", ef: { fe: 1 } }
    ]
  },

  // The object of chapter 6: engraving tool.
  c6_objeto: {
    lineas: [
      { narracion: true, t: "The engraving tool is beside the lectern, where the plates were engraved." },
      { narracion: true, t: "With it, the plates cease to be only metal and begin to be history.", ef: { fe: 1 } }
    ]
  },

  // The object of chapter 7: bands.
  c7_objeto: {
    lineas: [
      { narracion: true, t: "The cut cord is where you were bound, in the wilderness." },
      { narracion: true, t: "The cords loosened by themselves. No one cut them.", ef: { fe: 1 } }
    ]
  },

  // The object of chapter 8: fruit.
  c8_objeto: {
    lineas: [
      { narracion: true, t: "The fruit of the tree of life hangs from the branch that overhangs the spring." },
      { narracion: true, t: "It is still warm, like the water that wells up at the foot of the tree.", ef: { fe: 1 } }
    ]
  },

  // The object of chapter 9: descent.
  c9_objeto: {
    lineas: [
      { narracion: true, t: "The scroll of descent is beside the lectern, where the lineage is copied." },
      { narracion: true, t: "In it are the ancestors: Abraham, Isaac, Jacob, and their posterity.", ef: { fe: 1 } }
    ]
  },

  // The object of chapter 10: olive.
  c10_objeto: {
    lineas: [
      { narracion: true, t: "The olive is on the olive tree, beside the altar." },
      { narracion: true, t: "Your father says that a house is like an olive tree, and that the olive tree can heal.", ef: { fe: 1 } }
    ]
  },

  // The object of chapter 11: rod.
  c11_objeto: {
    lineas: [
      { narracion: true, t: "The iron rod is on the bank of the river of the vision." },
      { narracion: true, t: "The angel gives it to you: the rod that supports those who remain steadfast.", ef: { fe: 1 } }
    ]
  },

  // The object of chapter 12: name stone.
  c12_objeto: {
    lineas: [
      { narracion: true, t: "The stone with the name is at the edge of the path." },
      { narracion: true, t: "The name is Nephihah: those who sing the name are the ones who call her.", ef: { fe: 1 } }
    ]
  },

  // The object of chapter 13: book.
  c13_objeto: {
    lineas: [
      { narracion: true, t: "The book of the Gentiles is where the Jew took it from his breast." },
      { narracion: true, t: "What is kept in that book is for the Gentiles.", ef: { fe: 1 } }
    ]
  },

  // The object of chapter 14: banner.
  c14_objeto: {
    lineas: [
      { narracion: true, t: "The banner of the great church is on the shore of the many waters." },
      { narracion: true, t: "Beneath it are those who do not know the Lamb.", ef: { fe: 1 } }
    ]
  },

  // The object of chapter 15: iron bar.
  c15_objeto: {
    lineas: [
      { narracion: true, t: "The iron bar is where the olive tree gives shade." },
      { narracion: true, t: "The one that does not perish: he who hears the word of God and holds fast to it.", ef: { fe: 1 } }
    ]
  },

  // The object of chapter 16: arrow.
  c16_objeto: {
    lineas: [
      { narracion: true, t: "The new arrow is on the ground, where you left it when you carved the bow." },
      { narracion: true, t: "Straight and single, as an arrow should be.", ef: { fe: 1 } }
    ]
  },

  // The object of chapter 17: ore.
  c17_objeto: {
    lineas: [
      { narracion: true, t: "The ore ingot is at the mouth of the mine, beside the forge." },
      { narracion: true, t: "Iron, copper, and steel: with these the tools of the boat are made.", ef: { fe: 1 } }
    ]
  },

  // The object of chapter 18: helm.
  c18_objeto: {
    lineas: [
      { narracion: true, t: "The wooden helm is in the bow, where you carved it." },
      { narracion: true, t: "With four oars and a rudder, the boat obeys the helmsman.", ef: { fe: 1 } }
    ]
  },

  // The object of chapter 19: tabernacle.
  c19_objeto: {
    lineas: [
      { narracion: true, t: "The stone of the tabernacle is on the hillside, where the mountains rise up." },
      { narracion: true, t: "Upon it is raised the tabernacle of the Lord.", ef: { fe: 1 } }
    ]
  },

  // The object of chapter 20: cup.
  c20_objeto: {
    lineas: [
      { narracion: true, t: "The cup of the waters of life is beside the fountain of the vineyard." },
      { narracion: true, t: "The water gushes from the rock and gives drink to him who is thirsty.", ef: { fe: 1 } }
    ]
  },

  // The object of chapter 21: cornerstone.
  c21_objeto: {
    lineas: [
      { narracion: true, t: "The cornerstone is at the foundation of the city." },
      { narracion: true, t: "Where the temple will be gathered: the house of all those who are one.", ef: { fe: 1 } }
    ]
  },

  // The object of chapter 22: life.
  c22_objeto: {
    lineas: [
      { narracion: true, t: "The book of life is near the plateau of the judgment." },
      { narracion: true, t: "In it are written the names of those who accept the Lamb.", ef: { fe: 1 } }
    ]
  },
};

export const TEXTO_FINAL = [
  "You have reached the end of chapters 1 to 22 of 1 Nephi. Lehi's family has crossed the sea and is in the promised land, after eight years in the wilderness, of the brass sphere that guided you, of the wooden bow, and of the boat you built with your own hands.",
  "The last thing you have done is write: on some brass plates you have engraved the history of your people, the ministry, and the prophecies, and you have read your brothers the words of Isaiah. They are words for those who are in captivity, and also for those who will come after.",
  "What follows in the Scriptures: Jacob, who receives the smaller plates and preaches in the land of Zion; Enos, Jarom, and Omni, who set down the record; and Mosiah, who gathers his people and teaches them to keep the commandments. And in the end of your days you shall anoint another to be king over the people of God.",
  "You can go back through any chapter from the menu."
];
