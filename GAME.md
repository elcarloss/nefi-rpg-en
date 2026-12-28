# Game design — Nephi RPG (1 Nephi)

This document is the plan for the game to stop being a story that is told and become
something people want to play. It describes the problem, the central idea, the systems, the map of the
22 mechanics per chapter and the roadmap with costs.

It is not a document of "nice ideas": each section says **what changes, where and how much it
costs**. At the end there is a list of phases that can be done one by one, with the game
always in a playable state.

---

## 0. Summary on one page

**The problem.** The current loop is *walk to a point → Enter → read → repeat*. The
player does nothing that the story does not tell them to do, cannot really fail, and the three
metrics (`fe`, `obediencia`, `amor`) change nothing. The ending is also already known: the game
is called "1 Nephi".

**The idea.** You win **by knowing the book**. The text of 1 Nephi stops being the explanation of
what happens and becomes the player's **ammunition**: in moments of fear, temptation or
decision, you pray by choosing a verse from the ones you have already read. If you get it right, faith rises and
the crisis calms down. After a while playing, the child who plays it recites 1 Nephi without
meaning to and wants to keep reading not because of the task, but because of the power.

**The game loop** (30 seconds):

```
explore ──► find something (a secret, a clue, an NPC)
   │
   ├─► act  (pray a verse / work / talk / act)
   └─► see   (the world changes: a door, a new dialogue, a family closer)
```

**The session loop** (5–10 minutes): one episode = one clear goal + one complication
+ one reward + one hook for the next.

**What changes compared to today:**

| Today | Afterwards |
| --- | --- |
| The texts tell | The text **asks**: you choose and you get it right |
| `fe`/`obediencia`/`amor` add up and nothing else | They order the family: they Help you, Ignore you or Betray you |
| The challenges show up in 3 chapters | There is **one chore or challenge per chapter** |
| The marker takes you there | The clues describe the place and you find it |
| You can fail and retry | You can fail and **lose something** (faith, provisions, trust) |
| 22 chapters of corridor | 22 episodes + a camp (hub) + open world between them |

---

## 1. The problem, in detail

1. **Zero agency.** Everything the player does is written in advance. The decisions
   (`eleccion` in `src/data/script.js`) give `fe`/`obediencia`/`amor` and nothing reads those numbers:
   they are decorative.
2. **Zero risk.** The four challenges (`proteger`, `esquivar`, `liberarse`, `resistir`) can
   be retried with no cost. There is nothing to lose.
3. **Zero curiosity.** The step has `guia: { zona: ... }` and a marker on screen. The
   game does not expect the player to look at anything on their own.
4. **Zero building.** `fe`, `obediencia` and `amor` do not open doors, do not unlock anything, do not
   change a scene. They are three numbers nobody looks at.
5. **All the text goes on screen.** For a young player, reading long paragraphs is the fast
   way to press Enter without reading. And if they press Enter without reading, **nothing happens**: the game
   advances anyway. That is exactly what a young player notices ("whatever I do here does not matter").

The fix is not adding more text nor more chapters: it is **changing what the player does**.

---

## 2. The central idea: you win by knowing the book

### 2.1 The verse is ammunition

New `rezar` system (new module `src/engine/rezar.js`):

- The game keeps track of which verses the player has unlocked (`1 Nephi 1:1`, `1 Nephi 2:5`…),
  taken from the `journal` that is already filled with `ef.diario`.
- In critical moments (the desert at night, the temptation of the bow, the storm, the
  judgment) a **verse choice** screen opens: 3 options, one of them is the one that
  fits the situation, the other two are from other chapters.
- The player can **check** the journal during the choice (with a penalty: a little
  faith is consumed), so the game does not punish the one who does not know the text by heart: it punishes the
  one who does not want to look.
- If you get it right: `fe` rises, the crisis calms down, and an **echo** is unlocked (a short phrase
  that the game repeats at a key moment later).
- If you get it wrong: the crisis hits you (you lose life, or you lose `fe`, or a brother gets ahead).

This gives reading the text a purpose *inside* the game, and makes the experience
stick to 1 Nephi in a way no other Bible game can.

### 2.2 The journal is the collection

The current `journal` (`src/engine/ui.js`) is a list of entries. It becomes:

- **Learned verses** (with the text and the reference).
- **Secrets found** (with a picture of the object).
- **People met** (with their current mood).
- **The family** (a card per member, with their `fe` towards you).

It is at the same time a diary of the game and a collection guide. And it is what the player opens
when they have some free time: pure information telling them what is missing.

### 2.3 The pointer becomes a compass

The `guia: { zona: ... }` and the on-screen marker are replaced by **clues**:

- Instead of "Go to the shipyard", the game says: *"The ship is on the sand, with its bow
  pointing at the sea. It is north of where you camp, and from there you can hear the hammer."*
- The Liahona (`aplicarLiahona` in `src/main.js`) can give the literal route once the player
  has unlocked that ability.

The young player has no GPS: you have to give them **clues about the world**, not coordinates.

---

## 3. Game structure

### 3.1 Episodes

Each chapter of 1 Nephi is rewritten as a 5–10 minute episode with this shape:

| Part | What it is | Duration |
| --- | --- | --- |
| **Goal** | A sentence in the HUD ("Chop the logs for the ship") | 5 s of reading |
| **Complication** | An event that changes the plan (Laman asks about the fruit, the storm arrives) | 1–3 min |
| **Decision** | A choice that **costs something** | 30 s |
| **Reward** | An object, a secret, a new verse, an improvement in the family | 30 s |
| **Hook** | The next scene posed as a question, not as a summary | 10 s |

Change of labelling: the header stops saying "1 Nephi 18 — The crossing" and starts saying
"The crossing" with the verse citation *inside* the journal. Labelling each scene as
"biblical chapter" turns any scene into "reading".

### 3.2 The camp: hub

The camp (or the tent) is the place you come back to:

- **Talking to each one**: Laman, Lemuel, Sam, Zoram, the women, the children. Each one has
  a state (content, uneasy, resentful) derived from your metrics and from what you did.
- **Chores**: short tasks that give resources (chopping, carrying water, mending, sewing, hunting).
  Each chore is a different minigame and a reason to come back.
- **The mast**: save point and progress screen (chapter, resources, verse of the day).
- **The watch**: every night you decide who does what the next day. If you send Laman to
  chop and he does not like it, `obediencia` drops.

### 3.3 Open world between episodes

The desert, the coast and the city have to be visitable **outside** the script:

- Resources (firewood, water, ore, seeds) spread across the map.
- Points of interest that give clues about what is coming (a ghost that goes somewhere, a
  cut rope, footprints).
- The NPCs with their own routes: Laman goes to the mine when he is uneasy. If you get there before
  him, something happens.

---

## 4. The systems

### 4.1 The three virtues become states of the family

`fe`, `obediencia` and `amor` go from being counters to being **three states with observable
effects**:

| Virtue | What it represents | If it is high | If it is low |
| --- | --- | --- | --- |
| `fe` | Trust in the Lord | You can pray in any crisis; the `Liahona` guides you | The `Liahona` goes out; the crises hit you harder |
| `obediencia` | The unity of the family | They wait for you, follow you, warn you | **They get ahead of you**: Laman and Lemuel do what they want (and the world changes without you) |
| `amor` | The bond with the family | They tell you secrets, they share objects with you | Nobody helps you; the women's labs close |

**The first real branching**: chapter 7 (the bonds) has two versions of the same
step depending on `obediencia`. In the high one, Laman listens to you and there is a dialogue. In the low one, he
shoots at you while you walk and the episode changes structure. With that, the same chapter is
played differently in each game, and the player notices it in the first minutes.

### 4.2 The prayer (core)

```
rezar(versiculos, situacion) → { acierto, fe, eco }
```

- The player chooses among 3–4 verses they have unlocked.
- The right answer is decided by **tags** (the verse declares `temas: ["miedo", "desierto"]`),
  not by free text: that way it works with any amount of new content.
- Praying **costs time** in the world (2–4 s of animation with the hands together) → it is a
  timing decision, not a menu.
- Every right prayer leaves an **echo**: a phrase that is repeated at a key moment (the ship
  grounded, the delivery of the plates, the judgment). That turns the verse into a personal
  memory of the player.

### 4.3 Resources and chores

Four resources, no complication:

| Resource | What it is for | Where it comes from |
| --- | --- | --- |
| `leña` | Fire, lime, cooking | Chore in the forest |
| `agua` | Thirst (the desert mechanic) | River, well, rain |
| `semillas` | Garden (ch. 5), ship's provisions | Garden, seeds from the market |
| `mineral` | Tools, forge (ch. 17) | Mine |

The desert has **thirst**: a meter that rises if you do not drink. Drinking costs time. Drinking with the
family gathered raises `amor`. Drinking alone, at night, lowers `fe`. Every small decision matters
a little: it is the texture of the game.

### 4.4 Danger and failure

Today almost nothing can go wrong. Three ways of losing are introduced:

1. **Physical danger** (the desert, the arrows of ch. 7, the storm of ch. 18): if
   you fail, you lose life; if you die, the episode takes you back to the last campfire **with a
   concrete loss** (a day of food, half of the `fe`, or a brother who leaves).
2. **Moral loss**: lying, stealing, taking the bow (ch. 8) → `obediencia` drops and the family
   finds out. It can be recovered, but it costs.
3. **Loss of resources**: without firewood there is no fire and you cannot pray at night.

### 4.5 Secrets

Every scene with 3–5 hidden objects, detectable by proximity (the same system as the
zones) or by looking (`camera` + focus). They are recorded in the journal with their text. There is **one
collection** (50–80 pieces) and each chapter has 1 secret that **changes something** (a shortcut, an
object, a dialogue, an alternative ending for the episode).

The secrets are the main reason to explore, and exploring is what turns a
scene into a place.

### 4.6 Progression

A **virtue tree** (nodes with a cost of `fe`/`obediencia`/`amor`):

- 3 faith doors: *Prayer in the desert* (pray without a crisis), *Eye of the Liahona* (the active
  compass), *Word of correction* (dialogue with an extra option).
- 3 of obedience: *Command* (redistribute the chores), *Vanguard* (go ahead of the brothers),
  *Covenant* (the brothers cover you in the crises).
- 3 of love: *Confession* (hidden clues), *Shared campfire* (raise `amor` as a group),
  *Hands that hold* (save a member in a crisis).

The pay-to-unlock items: **clothes** (Laban's already exist: `repintar`), **extra
scenes** on the map, **companions** (a dog, the raven), **modes** (see §7).

---

## 5. Catalogue of minigames

The existing challenges (`src/engine/reto.js`) are reused; new types are added with the same
skeleton (`crearBatalla` → `TIPOS_RETO`):

| Type | Mechanic | Where | What it gives |
| --- | --- | --- | --- |
| `talar` | Rhythmic blows, the wood splinters with every hit | Ch. 16 (done) | `leña` |
| `minar` | Memorize the path of the vein underground | Ch. 17 (done) | `mineral` |
| `coser` | Sewing a sail: rhythm and precision | Ch. 17 (done) | `leña` |
| `remar` | Keeping the bow against the swell | Ch. 18 (done) | `obediencia` |
| `cazar` | Aiming with the bow (and the temptation to use it) | Ch. 8 | `amor`/`obediencia` |
| `esquivar` | Laman's arrows (already exists) | Ch. 7 | life |
| `resistir` | The great vision (already exists) | Ch. 1 | `fe` |
| `no_mirar` | The tree: do nothing for X seconds | Ch. 12 (done) | `fe` |
| `sembrar` | Sowing the garden, little mound by little mound | Ch. 5 (done) | seeds |
| `seguir_rastro` | Following tracks without stepping on them | Ch. 4–6 | clues |
| — | The hidden object of the chapter: one per chapter, with a clue | Ch. 1–22 (done) | collection |
| `rezar` | Choosing a verse under pressure | crisis | `fe`, echo |

Design rule: **one minigame per episode**, at the moment of highest tension, and one that can never
be solved with Enter.

---

## 6. Presentation: what makes it feel "playable"

Cheap and huge impact. It is Phase 0 of the roadmap.

1. **Cut the text on screen.** The narration goes to 2 lines at most; what it explains is
   said with voice, camera and animation. The long text lives in the journal.
2. **Camera with intent.** Today the camera is three pixels behind. Let it come closer in a
   vision, pull back when the family walks, look at whoever is speaking.
3. **The NPCs talk with their body.** The animations already exist (`idle`, `caminar`, `correr`,
   `saltar`, `saludar`) and `posturas.js` has `orar`, `arrodillado`, `sentado`. Let the NPC turn
   to you when they talk, come closer, look at what you are looking at.
4. **Sound per action**, not only per text: footsteps, wood, water, wind, the voice of the Lord.
   There is already `audio.ambiente` and sounds per line (`sonido: "voz"`); the work is putting them in the
   places where they are missing.
5. **HUD with movement**: the `fe`/`obediencia`/`amor` bars move when they change, with
   sound and a flash; the goal is written letter by letter; the big numbers are for
   when they matter, not always.
6. **Living transitions**: the fade to black is right for the scene change of the ship,
   but inside a scene the step from one step to the next should be a *camera* that takes you.
7. **Shakes and feedback** in the challenges: today a loss of life shows in a bar.
   Let the screen shake, let the sound hit.

---

## 7. Hard mode: the rules of the book

An optional mode (a switch in the menu, or the second playthrough) where the game applies
the rules of the text:

- **Lying** costs `fe` (and there are dialogues where the lie is the only way out).
- **There are no free retries** in the challenges: if you fail, you die and you go back to the campfire.
- **The `Liahona` only works if you have behaved well**: praying is free once a day.
- The brothers keep watch: if you break a commandment, they find out.

This mode is what turns the text into rules and makes knowing the book really matter.

---

## 8. Social (late phase, only if there is a community)

The infrastructure is already there (`cloud/src/index.js`, the Worker with KV, the visits panel with
map). With the base of players there is today, social is not a priority; but if it is:

- **The common temple**: all the players leave an offering in a temple that is built
  by everyone together (the KV already knows how to count and to group).
- **Quotes of the day**: every day the game suggests a verse; the players can leave their
  version and they see the ones of others.
- **Reading table**: who has read the most chapters, with nothing else.

None of this touches the core of the game: it is a layer on top.

---

## 9. Technical design

### 9.1 New data

In `src/data/script.js`:

```js
// An episode earns a "chore" challenge and a clear goal:
{
  id: 17,
  titulo: "The forge",
  labor: { tipo: "talar", zona: "astillero", dialogo: "c17_talar" },
  objetivo: "Chop the logs that are still missing for the ship",
  ...
}

// A dialogue can require a verse (crisis):
c17_peligro: {
  crisis: { rezar: true, situacion: "miedo" },
  lineas: [ ... ]
}

// The choices can cost something for real:
{ t: "Take the bow", ef: { obediencia: -2, objeto: "arco" }, sigue: [ ... ] }
```

In `src/data/map.js`:

```js
costa: {
  ...
  secretos: [ { id: "concha", x: -6, z: 22, texto: "..." } ],
  recursos: [ { tipo: "leña", x: 8, z: -18, cantidad: 2 } ],
  rutinas: { laman: [ { x: 20, z: 14 } ] },
}
```

### 9.2 New modules

| Module | Responsibility |
| --- | --- |
| `src/engine/rezar.js` | Verse choice, hit by tags, echo, cost |
| `src/engine/versiculos.js` | Index of verses with tags, and which verse serves each crisis |
| `src/engine/labores.js` | Chores and new minigames (`talar`, `minar`, `coser`, `remar`, `no_mirar`) |
| `src/engine/secretos.js` | Detection, recording and catalogue |
| `src/engine/recursos.js` | Resources, thirst/hunger, extended inventory |
| `src/engine/familia.js` | State of each member, routines, reactions to your decisions |
| `src/engine/arbol.js` | Virtue tree and unlockables |

The challenges of `src/engine/reto.js` remain the natural place for the new mechanics:
`crearBatalla` already has the structure (data, randomness, `actualizar`), and `retoUI.js` already knows how to
draw four types. Adding `talar` is adding a `case` and its drawing.

### 9.3 The state of the game

`src/game.js` (`estadoInicialDe`) already stores: chapter, step, progress, inventory, and the
three metrics. It is extended with:

```js
versiculos: [],      // unlocked refs
secretos: [],        // ids found
recursos: { leña: 0, agua: 0, semillas: 0, mineral: 0 },
ecos: [],            // phrases the player has earned
arbol: [],           // ids of unlocked virtues
familia: {},         // state per member
```

All of that is stored in the cloud on its own (the `guardado.js` already serializes the whole state) and is
backwards compatible: the old states do not have those keys and the game uses default values.

### 9.4 What is NOT touched

- The **skeleton and the animations** of the 32 models (they are generated by `tools/generate_models.py`).
- The **cloud** (Worker + KV) and the **visits panel**: things can be added to them, they do not have to be
  redone.
- The **loading of texts** (`DIALOGOS`, `CAPITULOS`): the current format already admits almost everything
  that is needed (`ef`, `ef.diario`, `ef.objeto`, `reto`, `liahona`, `mostrar`, `ocultar`).

---

## 10. Roadmap

Each phase leaves the game better and playable; none depends on the previous ones being finished.

| Phase | What it is | Cost | Deliverable | Status |
| --- | --- | --- | --- | --- |
| **0. Feel** | Cut the text, camera with intent, gestures when talking, sound, HUD with movement | 2–3 days | The game feels playable even if the content stays the same | Done |
| **1. The verse** | `rezar.js` + `versiculos.js`: choose a verse in 4–6 crises of ch. 1–8 | 5 days | The single hook: you win by knowing the book | Done: six crises |
| **2. The metrics matter** | States of the family + one real branch (ch. 7) | 7 days | Two different games in the same chapter | Started: the family obeys and ch. 7 has two versions |
| **3. Chores** | `labores.js`: 4 new minigames + 1 chore per chapter | 7 days | One challenge per episode, without Enter | Started: 7 chores (ch. 5, 12, 16, 17 and 18) |
| **4. Secrets** | `secretos.js` + 3–5 per scene + collection journal | 5 days | A reason to explore | Started: one object per chapter and the collection journal |
| **5. The camp** | Hub: family with state, chores, mast | 7 days | A place to come back to |
| **6. Danger** | Thirst, arrows, bow with temptation, hard mode | 7 days | You can fail and lose something | Started: failing costs food, faith or a brother |
| **7. Social** | Common temple, quotes of the day | 5 days | Only if there is a community |

**Recommended order:** 0 → 1 → 3 → 2 → 4 → 5 → 6. Phase 0 is the cheapest and the one that changes
the perception the most; Phase 1 is the one that gives the game its identity.

---

## 11. How we know if it works

Without metrics this is opinion. With these, a decision can be made:

| Metric | Goal |
| --- | --- |
| Minutes per session | > 12 (today, per chapter; it is probably at 3–4) |
| % of chapters with a failure | > 40 % (the player fails at least once) |
| % of sessions that use `rezar` | > 50 % once unlocked |
| Secrets found per game | 6–10 (out of ~60) |
| Replayability: games that reach ch. 12 | > 25 % |
| Exit question in 10 years: "do you want to keep playing?" | "yes" |

The metric that matters most is the last one: a child who is told "you can read more of 1 Nephi"
in the game and reads it on their own. That is the final goal of the project.
