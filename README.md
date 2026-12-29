# Nephi's Journey

> English version of the game. The Spanish original, which is the base for this version,
> lives in [`elcarloss/nefi-rpg`](https://github.com/elcarloss/nefi-rpg).

A 3D role-playing game in the browser based on **1 Nephi, chapters 1 to 22** of the Book of Mormon.

You explore a three-dimensional world as you go through Nephi's story: Lehi's visions,
the departure into the wilderness, the brass plates, Laban's house, the pursuit, the return to
the valley with the plates, the records, the journey to Ishmael's house, the tree of life,
Nephi's vision, the Liahona and the wooden bow, the ship and the crossing to the promised land.
The decisions you make do not change the scriptures, but they do change what you learn along the way.

The full game covers the twenty-two chapters of 1 Nephi. Each one has its own world,
its own background music and its own sound effects.

All quoted text comes from 1 Nephi.

The plan for the game to stop being a story that is told and become something people want
to play —the central hook, the systems, the map of mechanics by chapter and the
roadmap— is in [`GAME.md`](GAME.md).

## How to play

There is no build step and no dependencies to install: it is HTML + CSS + JavaScript with native
ES modules. You only need to serve the folder over HTTP (ES modules do not work over `file://`).

```bash
npm start          # python3 tools/servidor.py 8766
```

Then open <http://127.0.0.1:8766/>.

### Controls

| Action | Key |
| --- | --- |
| Move | `WASD` or arrow keys |
| Run | `Shift` |
| Talk / interact | `E` |
| Move the camera | drag with the mouse |
| Journal | `J` |
| Menu / pause | `Esc` |

On mobile, a virtual joystick and touch buttons appear.

## Android

The game can also be installed as an Android app: an APK that carries all the
files inside and works without a server and without internet. The project is in `android/`: a single
screen (`MainActivity`) with a WebView that serves the APK files from its own `https`
origin, so that ES modules and `.glb` models load just like on a web server.

- It asks only for internet permission, and only for account synchronization; the game works the same without it.
- It runs fullscreen and in landscape, and keeps the controls clear of the notch.
- The back button opens the menu, closes it, closes the journal, or exits from the title screen.
- Sound stops when the app goes to the background.
- Saves are stored on the phone itself.
- Requires Android 8.0 or later.

To build it you need JDK 17 or later (with `javac`) and the Android SDK:

```bash
android/compilar.sh debug     # generates android/app/build/outputs/apk/debug/app-debug.apk
android/compilar.sh release   # generates android/app/build/outputs/apk/release/app-release.apk
```

The game files are copied into the APK on every build (the
`sincronizarJuego` task), so the APK always carries the latest version of `index.html`,
`styles.css`, `favicon.svg`, `favicon.ico`, `src/`, `vendor/` and `models/`: there is no copy of them in the repository.

To install it on a phone, enable "Install unknown apps" and open the APK, or with the
phone connected over USB:

```bash
adb install -r android/app/build/outputs/apk/debug/app-debug.apk
```

The debug APK is signed with the Android test key: it is good for installing
directly, not for Google Play.

### The release signature

The release APK is signed with your own key, which is the one used for publishing. The
credentials live in `android/keystore.properties`, which is **not versioned** (it is in the
`.gitignore`, along with `*.jks` and `*.keystore`). If that file is missing, the APK comes
out unsigned: fine for testing, but it will not install.

The file has four lines:

```properties
storeFile=/path/to/your/key.jks
storePassword=...
keyAlias=nefi
keyPassword=...
```

To generate the key from scratch:

```bash
keytool -genkeypair -v -keystore ~/.android/keystores/nefi-release.jks -alias nefi \
        -keyalg RSA -keysize 2048 -validity 10000
```

For Google Play you also need an `.aab` (`./gradlew bundleRelease`) and to upload it to the
Play Console.

### The two apps coexist

The Spanish version (`nefi-rpg`) uses a different `applicationId`
(`com.comoasiapps.viajedenefi` vs `com.comoasiapps.nephisjourney` here), so both apps can
be installed side by side on the same phone.

## Accounts and cloud saves

The game has two ways to play:

- **With an account**: you create an account with a username and a password, and the game is
  saved **on this device and in the cloud**, encrypted. You can continue on another
  device: sign in with the same username and the same password.
- **As a guest**: you play without an account and **the game is not saved anywhere**:
  it is lost when you close the tab. The title screen warns you before you start.

Each account has its own slot, so several people can play on the
same device without stepping on each other's toes.

### The password never leaves the browser

Two keys are derived from the user's password with PBKDF2-HMAC-SHA256 (600,000
rounds):

- One **encrypts** the game with AES-GCM. It stays on the player's device.
- The other is a **fingerprint** that proves the person signing in is the account
  owner. That is the only one that goes to the server.

The server stores the salt, the iterations, the fingerprint and the encrypted text: it can
verify a password but **cannot open the game**. The game is compressed
before it is encrypted, so a full game goes from 16 KB down to about 6 KB.

### Where the cloud lives

The API is a **Cloudflare Worker** with a KV namespace, which also serves the
game: the game and the API are on the same origin, so there is nothing to
configure. The deployment guide is in [`cloud/README.md`](cloud/README.md).

It is deployed at **<https://nefi-rpg-en.davburgos7.workers.dev>**: that is where you play
and where the accounts API lives. The KV namespace is called `NEFI_EN`.

For publishing a new version (pull the commit, redeploy the Worker and
restart the tunnel server), the step-by-step guide is in
[`DEPLOYMENT.md`](DEPLOYMENT.md).

Meanwhile, the local server (`tools/servidor.py`) provides the same API
stored in `nube_local.json`, so you can test everything on this device without
deploying anything.

### Game statistics

The statistics section is visible only to the user **calarcon**: the button appears
on the title screen and in the pause menu when the session is theirs, and the server
gives the data only to that session (`GET /api/estadisticas`).

It shows:

- **Visits** and **visitors** (distinct IP addresses).
- **Registered users**, with their sign-up date, their visits and their time.
- **Time connected** for each session: counted only while the tab is
  visible.
- **Where they connect from**: the IP of each visit, the country given by Cloudflare and
  the browser. A visit that changes networks mid-game counts under its last IP.

Each visit notification carries the session being played with: the server checks
whose it is and does not trust a name sent by the browser. Visits live for
30 days. IP addresses are personal data: they are stored so they can be
geolocated in the future and only calarcon can see them.

### The geolocator

The game knows where in the world each player is. There are two paths, and both
end on the same map:

- **By IP**: each new visit is sent to the geolocator, which looks up which
  country and city that address comes from. It is an estimate: it gives the city, not the street.
- **By GPS**: the player chooses "Share location" in the menu (or on the title screen).
  That is their consent: until they choose it, the game asks for nothing. The
  coordinates and the accuracy are stored, and nothing else.

The button is called "Share location" because that is what it does: the player decides.
The game never asks for the position when it opens.

The person who looks at the result is the administrator: the statistics panel has a
world map with one dot per visitor. The light blue ones are those known by
IP; the orange ones are those who shared their position. Each browser's dot is stored
with a cookie, so the same player does not show up as
a new one every time they open the game.

The geolocator is a separate service (`../geolocalizador`), with its own database
and its own panel. This local server talks to it through two routes:

| Route | What it does |
| --- | --- |
| `POST /api/ubicacion` | Stores the position the player shared. Requires `consent: true` and valid coordinates |
| `GET /api/ubicaciones` | The map dots. From this device they are visible without a token; from elsewhere, or through the tunnel, calarcon's session is required |

The visitor identifier is a random code (the `nefi_visitante` cookie),
not a name or an account: it tells that it is the same person without
telling who they are. Visits by IP are sent in the background, without slowing down the
game, and local or private IPs are not sent: they cannot be geolocated.

In the cloud the geolocator is not present: the Worker responds `503` and the panel warns
that the dots are only visible on the device running the service.

Requests that arrive through the Cloudflare tunnel count as if they came from
another machine (they come in from `127.0.0.1`, but with Cloudflare headers): through
the tunnel, the map dots also require calarcon's session.

The address and the key of the service come from the environment:

```bash
GEO_URL=http://127.0.0.1:8098   # where the geolocator lives
GEO_KEY=gpk_...                 # the project key (if not, it is read from the file)
```

### In the Android app

The app asks for internet permission only for account synchronization; the
game works the same without it. For the app to talk to the Worker, its address must be set
in the `nube` meta tag of `index.html` and the APK rebuilt.

## Tests

The tests cover data, game logic and geometry. They do not need a browser: the 3D world is
built with a simulated canvas.

```bash
npm test
```

Current status: **8580 checks, 0 failures**.

The suite has thirty-three sections:

| Section | What it checks |
| --- | --- |
| 1. Script validation | That every chapter, step and dialogue is well formed and that the references are from 1 Nephi |
| 2. Simulated playthrough | That the twenty-two chapters can be played from start to finish |
| 3. Geometry | That characters, zones and exits are reachable on foot |
| 4. The Liahona and the tree of life | That the Liahona does not appear before chapter 16, the tree, the rod and the river |
| 5. The new worlds of chapters 5 to 8 | The camp, the southern desert and the valley of the vision, with their ambience and effects |
| 6. The characters' 3D models | That every character with a model declares it and that the `.glb` files carry their animations |
| 7. The angel, the animals and the temptation | The models of the angel, Laban and Zoram, the angels' hair in both representations, the skeleton types, the 17 distributed animals and the merchant's passage with its three options |
| 8. Scenario decoration | That every scene has its props, that the city at night has no market and that no character ends up inside an obstacle |
| 9. Dialogue choices | That the Spirit's dialogue offers its two options and that no fade leaves the screen dark forever |
| 10. The characters' detail textures | That each piece carries its role's texture, that UVs do not cross the seam, that shiny materials do not receive a normal map and that a clothes change shows on the model |
| 11. Chapters 9 to 22 | That each new chapter has its scene and its complete verses, that no chapter starts inside the zone of its first dialogue and that Zoram does not appear before chapter 4 |
| 12. Ishmael | That Ishmael is an older man and that his house is on the outskirts of Jerusalem |
| 13. Nephi's bonds | That he is bound, that he cries out and that he is set loose |
| 14. Challenges | That you cannot advance a level without beating them |
| 15. Music | The new tracks for chapters 1 to 3, the action music, the pursuit intensity and the dust volume |
| 16. Clothing, hitboxes and the chapter 1 mission | Laban's clothes, benches and stalls with hitboxes, and that each character counts only once |
| 17. Kneeling prayer, Lehi's tent and the rod of iron | Kneeling and sitting postures, hand grip, the tent with its exits, and the rod with those who walk holding it |
| 18. Accounts, the cloud and guest mode | That the password derives two different keys, that the game is encrypted and opens only with its password, that nothing is saved without an account, that each account has its own slot and that the Worker does not return the user's fingerprint |
| 19. The cloud Worker | That the Worker creates accounts, opens sessions and stores games against a fake KV, that a repeated name does not spend the quota, that the body limit cannot be bypassed by removing the length header, that visits and failed attempts are capped, and that the local server has the same caps |
| 20. Chapters 19 to 22 | That the four chapters closing 1 Nephi have their world, their steps and their references; that chapter 19 jumps from the sanctuary to the mountains; that the new worlds bring their tree, their rod and their voice; that the apostles have a 3D model; and that no terrain spikes enough to break the mesh |
| 21. Game statistics | That only calarcon's session sees the statistics, that each visit stores user, IP and country, that connected time and registered users are counted properly, that a visit that changes networks counts under its last IP and that the local server has the same endpoint |
| 22. Choosing a Level by books | That chapters are grouped by the book they come from (1 Nephi, with its 22 chapters), that a reference spanning two chapters still belongs to the same book and that "Choose Level" shows the books first and then that book's levels |
| 23. The visits panel | That the "Country" column replaces "Device", that only public IPs are queried on ipwho.is, that queried results are stored in the browser and that a 429 stops querying until the Retry-After time has passed |
| 24. The location the player shares | That the location module sends consent and coordinates, that it rejects an impossible position, that it warns instead of breaking the game, that it does not request two positions at once, that the server requires consent and caps locations, and that the panel includes the map |
| 25. Scenario textures | That every texture comes out light, that it only tints the material color and that those carrying relief have it |
| 26. Hitboxes of household items | That the basket, the jar, the bundle, the tree and the tent block passage, and that the tent leaves the door free |
| 28. The feel of the game | That the camera frames the speaker, that characters turn and greet, that text types out with a cursor, that the objective types itself, that the bars move with sound and that all narration lines in the script fit on one line |
| 33. Family and the cost of failure | That obedience, love and faith decide whether your family follows you, warns you and whether you pray without a crisis, that chapter 7 has two versions, and that failing costs food, faith or a brother (only once) |

| 32. Hidden objects | That every chapter has its object, that the step asks for it as an event (without it, the chapter does not end), that the dialogue exists, that the object can be reached from where the step marks and that it is not inside any obstacle |

| 31. Chores | That the job catalogue has text and a reward, that each chore can be done right or wrong (chop, mine, sew, not look, hunt, sow and row), that the seven steps with a chore have their three dialogues, and that the chore is recorded in the save and gives its material |

| 30. The river of the valley of Lemuel | That the riverbed is wide and deep, that the river zone stays on the bank and not under water, that no family character stays in the water or inside a tent, that animals do not carry a name above them and that Zoram does not appear in Laban's house until Nephi goes for the treasure |

| 29. The verse as ammunition | That journal references read properly (ranges, lists and inherited chapters), that every crisis has its verse, that the options are always the same, that praying raises or lowers faith, and that the verse answering each crisis is already read when it arrives |

| 27. Fine clothing details | That the skirt has pleats and a hem, the tunic a seam and double collar, the cloak a hem and clasp, and the sleeve a cuff |

Section 7 also reads the contents of the `.glb` files to check that the animations
the engine requests —`dormido`, `flotar`, `aparecer`, `ladrar`, `pastar`, `volar` and `picotear`—
really exist in the file.

## Structure

```
index.html            Document structure and the whole interface (HUD, dialogues, menu)
styles.css           Interface and canvas styles
favicon.svg           The Liahona: the browser tab icon
favicon.ico           The same icon, for browsers that do not support SVG
src/
  main.js             Main engine: loop, camera, player, events, steps and saving
  game.js            Pure game logic (without three.js): steps, events, attributes
  scenes.js          Building and freeing the 3D scenes
  engine/              Input, audio, saving, world, characters, UI, noise, collisions, ambience
                      cuenta.js: user accounts, browser encryption and cloud API
                      visitas.js: start, heartbeat and end notifications for each visit, with its session
                      ubicacion.js: the position the player shares, only when they ask for it
                      estadisticas.js: the statistics section (calarcon only) and its formatting
                      models3d.js: loading and animating the characters' .glb models
                      texturas.js: procedural textures for cloth, skin, hair, fur, leather and wood
                      texturasEscenario.js: procedural scenario textures (ground, stone, canvas, wicker, mud, wood and leaf)
                      versiculos.js: which verse answers each crisis and how references are read
                      rezar.js: the prayer rule (right, wrong, give up and check the journal)
                      labores.js: the job catalogue: its text, its parameters and its reward
                      objetos.js: the catalogue of hidden objects and their piece in the world
                      familia.js: the state of the household according to the three virtues
                      costes.js: what is lost when you fail (food, faith or a brother)
                      atado.js: Nephi's bonds (only the ropes)
                      posturas.js: kneeling, sitting and gripping of the 3D models (praying, the rod)
  data/              Script and dialogues, scene map, character cards, verses
                      world.geojson: the world map for the statistics panel
  admin/              Logic for the panel pages: account, tables, countries and map
tools/
  servidor.py         Local development server, without caching, with the accounts API
  geolocator.py       Client for the geolocation service (IP and GPS visits)
  tests.mjs           Test suite without a browser
  tests_server.py     Tests for the local server with a fake geolocator
cloud/                 The Cloudflare Worker: the accounts API and deployment
                      src/index.js: the Worker; wrangler.toml: the configuration
android/              Android project: the APK with the game inside (see "Android")
models/              The 32 .glb models: the family, the city people, the animals,
                      Zoram, Laban, the angel, Lehi's wives and children
tools/generate_models.py  The script that draws the characters' geometry
tools/viewer.html      A viewer to look at a single model without opening the game
vendor/
  leaflet.js          Leaflet (BSD-2-Clause), for the panel map
  leaflet.css
  three.module.js     three.js r187 (MIT), served locally to avoid a CDN
  three.core.js
  addons/             GLTFLoader and its utilities, also local
```

### The characters' 3D models

Every character the family interacts with has its own 3D model in
`models/`. They are `.glb` files with a joint hierarchy, and the engine picks the
animation according to what the character is doing. **None is left as a figure of primitives**:
all 37 cards in `src/data/cards.js` declare their model.

| Model | Who | Animations |
| --- | --- | --- |
| `nefi`, `lehi`, `sariah`, `laman`, `lemuel`, `sam` | The family (and Mary, the virgin of Nazareth) | idle, walk, run, jump, greet |
| `zoram` | Zoram, the one who frees Nephi | idle, walk, run, jump, greet |
| `laban` | Laban, and Laban asleep | the above, plus `dormido` |
| `angel` | The angel (with brown hair), and John, the apostle of the Lamb | the above, plus `flotar` and `aparecer` |
| `ismael` | Ishmael, the father of the family Nephi goes to look for in Jerusalem: an older man, with white hair and beard | idle, walk, run, jump, greet |
| `nino` | The children: those of the city, Ishmael's son, Jacob, Joseph and the Lamb of God | idle, walk, run, jump, greet |
| `maria` | Mary, the virgin of Nazareth: young, dark-haired | idle, walk, run, jump, greet |
| `escritor` | The city scribe: a man with a short beard | idle, walk, run, jump, greet |
| `esposaNefi`, `esposaLaman`, `esposaLemuel`, `esposaSam`, `esposaZoram` | The brothers' wives: each with her own face, hair and veil | idle, walk, run, jump, greet |
| `hijaLehi1`, `hijaLehi2` | Lehi's daughters in the wilderness: with a headband over loose hair | idle, walk, run, jump, greet |
| `jacob`, `jose` | Lehi's sons in the wilderness | idle, walk, run, jump, greet |
| `guia` | The man in the white robe from Lehi's vision (1 Nephi 8) | idle, walk, run, jump, greet |
| `panadera`, `aguadora`, `pastor`, `mercader`, `sacerdote` | The city people, Ishmael's family, the scribe and Laban's servants | idle, walk, run, jump, greet |
| `pastor`, `sacerdote`, `mercader`, `ismael` | The four apostles of the vineyard, the isles and the judgment, who reuse models from the city and the wilderness | idle, walk, run, jump, greet |
| `perro` | The dog | idle, walk, run, `ladrar` |
| `vaca` | The cow | idle, walk, run, `pastar` |
| `cuervo`, `paloma` | The birds | idle, walk, `volar`, `picotear` |

The engine recognizes three skeleton types —humanoid, quadruped and bird— and plays the animation
that belongs to each. Animals have their own gestures (`picotear`, `pastar`,
`ladrar`), and the angel floats above the ground while on stage.

The vision cards carry `repintar`: the same model changes tunic and cloak, and so
Mary wears white and blue, the Lamb white, and John white.

The angel cards (`angel` and `angelArbol`) carry `cabello`: the figure of primitives
builds the hair with that color and the 3D model repaints its own, so it stands out clearly from
the skin and the white tunic. John, who uses the same model, keeps his original golden hair.

Laban Asleep is not a separate model: it is the same `laban.glb` played with the animation
`dormido`, which is activated by the `acostado` gesture in chapter 4.

```
models/
  nefi.glb     lehi.glb      sariah.glb   laman.glb
  lemuel.glb   sam.glb       zoram.glb     laban.glb
  angel.glb    nino.glb      ismael.glb    panadera.glb
  aguadora.glb  pastor.glb   mercader.glb  sacerdote.glb
  maria.glb    escritor.glb  guia.glb      perro.glb
  vaca.glb     cuervo.glb    paloma.glb
  esposaNefi.glb  esposaLaman.glb  esposaLemuel.glb
  esposaSam.glb   esposaZoram.glb
  hijaLehi1.glb   hijaLehi2.glb
  jacob.glb       jose.glb
```

So that the game works offline, the `GLTFLoader` loader is included in `vendor/addons/`, along
with the modules it depends on.

#### How the models are remade

The geometry of the characters is not hand-made: it is built by `tools/generate_models.py`, which
draws the pieces with simple shapes and saves them to a `.glb` (skeleton, materials and
animations). Thus heads have a skull, jaw, chin, eyes, nose, mouth, ears and hair
instead of being balls; torsos have shoulders, neck and waist; and hands have a palm,
fingers and thumb.

The woman's arm carries the cloak's color, like the man's, and the shoulder sinks into
the body: if the sleeve comes out from under the cloak in its own color, the shoulder looks like a box.

The clothing is also woven with detail: the skirt has pleats that open toward the hem and a
trim that finishes it; the tunic has pleats across the chest, two turns of trim at the neck
and a center seam; the cloak falls with a trim on both edges of the opening and closes
with a clasp on the chest; the belt has a knot, two ends and a second thinner strap;
and the sleeves finish with a cuff.

```bash
python3 tools/generate_models.py                    # remakes the 22 human models
python3 tools/generate_models.py --solo nefi,angel  # only some of them
python3 tools/generate_models.py --salida /tmp      # to another folder (for comparison)
```

The script **does not touch the skeleton or the animations**: it copies the joints, their
poses and the clips of the original `.glb` as they are, and only remakes the meshes. That is why the five animations
still fit and why the palette stays: the engine keeps repainting the tunic and the cloak
by color. Accessories (Nephi's arrows, the baker's basket, the angel's wings, Laban's
crown) are copied from the previous model.

Models older than this version are in the git history (`git show HEAD~1:models/nefi.glb`),
and the script can also write to another folder to compare without touching the game's:

```bash
python3 tools/generate_models.py --salida /tmp/modelos-nuevos
```

To look at a model without opening the game, `tools/viewer.html` loads and shows them; with any
server at the project root:

```bash
python3 -m http.server 8799
# http://127.0.0.1:8799/tools/viewer.html?m=nefi.glb&z=2.4
```

When a model arrives, it replaces the figure of primitives without anyone noticing. If the file cannot
be loaded, the game continues with the figure of primitives: a character is never left
undrawn.

The 20 animals spread across the scenarios are instances of these same models, so they
reuse the same loading and animation path as the characters:

| Scenario | NPCs | Animals |
| --- | --- | --- |
| `ciudad1` — Jerusalem | 17 | dove, dove, crow, dog |
| `ciudad3` — Jerusalem | 9 | dog, crow |
| `ciudad4` — Jerusalem at night | 7 | dove |
| `desierto` | 5 | — |
| `valle` | 9 | dove, crow |
| `liahona` | 8 | — |
| `arbol` | 6 | — |
| `campamento` | 11 | — |
| `casaIsmael` | 8 | dog, dove |
| `desiertoSur` | 14 | cow, dog, dove |
| `vision` | 12 | cow, dove, crow |
| `visionNefi` | 3 | — |
| `desiertoLiahona` | 10 | — |
| `costa` | 10 | — |
| `travesia` | 12 | — |
| `santuario` | 8 | — |
| `montes` | 5 | crow |
| `vina` | 12 | dove |
| `islas` | 7 | dove |
| `juicio` | 7 | — |

### The characters' detail textures

The `.glb` files are puppets of rigid pieces without UVs or textures. `src/engine/texturas.js`
dresses them in code: it generates 256×256 tiling textures on a canvas, with their normal map,
and assigns them according to the role of each piece.

| Role | What it carries | Where |
| --- | --- | --- |
| `tela` | Weave of threads and soft folds | Tunics, cloaks and sashes |
| `piel` | Very fine pores | Faces, hands and feet |
| `pelo` | Directional strands | Hair, beard and feathers |
| `pelaje` | Isotropic speckles, without direction | Dog, cow and camels |
| `cuero` | Irregular grain | Sandals, straps and bundles |
| `madera` | Elongated grain | Staffs and oars |
| `neutro` | No pattern | Eyes, teeth and loose pieces |

UVs are projected cylindrically, duplicating the seam vertices so that no
triangle crosses from one end of the texture to the other. Materials are cloned once per source
material, so Nephi's clothes change (`aspecto`) also repaints the 3D model.

### The game's worlds

Each chapter takes place in a different place, built from the data in `src/data/map.js`:

| Chapter | World | What happens there |
| --- | --- | --- |
| 1 | `ciudad1` — Jerusalem | Lehi's visions by the rock, the preaching in the square and the great vision that closes the chapter |
| 2 | `desierto` — by the Red Sea | The departure into the wilderness and the valley of Lemuel |
| 3 | `ciudad3` — Jerusalem | The casting of lots, Laban's threat and the flight |
| 4 | `ciudad4` — Jerusalem at night | Laban's treasure and the freeing of Zoram |
| 5 | `campamento` — the valley of Lemuel | The return, the reading of the plates and the sown garden |
| 6 | `campamento` — the valley of Lemuel | The purpose of the records and the genealogy of the ancestors |
| 7 | `campamento`, `casaIsmael` and `desiertoSur` | Lehi's command, Ishmael's house on the outskirts of Jerusalem, the return with his family and the rebellion |
| 8 | `vision` — the valley of the vision | The tree of life, the fruit, the river and the mist of darkness |
| 9 | `campamento` — the valley of Lemuel | The two sets of plates Nephi must engrave |
| 10 | `campamento` — the valley of Lemuel | The Messiah who is to come, baptism and the olive tree |
| 11 | `visionNefi` — Nephi's vision | The mountain, the tree, the virgin and the Lamb, the rod and the cross |
| 12 | `visionNefi` — Nephi's vision | The land of promise, the mist of darkness and the wars |
| 13 | `visionNefi` — Nephi's vision | The great church, the many waters and the book of the Gentiles |
| 14 | `visionNefi` — Nephi's vision | The two churches, the wrath of God and the apostle John |
| 15 | `campamento` — the valley of Lemuel | The olive tree, the rod of iron and the gulf |
| 16 | `campamento` and `desiertoLiahona` | The weddings, the brass ball, the wooden bow and Nahom |
| 17 | `costa` — the land of Bountiful | The mine, the forge, the ship under construction and the outstretched hand |
| 18 | `costa` and `travesia` — the ship on the shore and then at sea | The finished ship, boarding, setting sail, the rebellion, the storm and the arrival |
| 19 | `santuario` and `montes` — the tabernacle and the peaks | The plates of the ministry, the tree of life, the reading of Isaiah and the mountains that shall rise |
| 20 | `vina` — the vineyard of the Lord | The fountain of the waters of life, the tower, the winepress and the twelve apostles on the hillside |
| 21 | `islas` — the island of the sea | The command to the isles, the sea, the clearing of the twelve stones and the land of promise |
| 22 | `juicio` — the judgment square | The meaning of the prophecies, the great and abominable church, the rod of iron and the Holy One of Israel |

The worlds of the second half belong to this part of the story: the **camp** includes
the altar of the plates, a lectern and a garden of fruit trees; the **southern desert** has
Ishmael's camp and the marked path among the dunes; **Ishmael's house** is on the
outskirts of Jerusalem, with the wall and its gate in the background, the walled courtyard, the well and the
camels loaded for the journey; the **valley of the vision** gathers the tree
of life, the rod of iron and the mass of darkness in the west; **Nephi's vision** adds the
mountain where he is caught up, the heavens that open, the cross, the floating building and the southern sea
with the land of promise in the background; the **desert of the Liahona** has the mountain of the hunt and the
tomb of Nahom; the **coast** brings the beach, the mine, the forge and the half-built ship; and the
**crossing** is the finished ship, with the deck the player walks on and the storm
hidden until the script unleashes it.

The **valley of Lemuel** has its river: the riverbed is wide and deep, with the banks marked
by reeds, and the water is visible from the camp. When Lehi names it (1 Nephi 2:8-10, the river
and the valley that give their names to Laman and Lemuel), the player is on the bank, with their father
pointing at it; the water carrier is there with water in hand, a little farther on. The same river appears in
the **camp** of chapters 5 and 6: it is the same valley.

Chapter 18 **does not start at sea**: it starts on the coast, with the finished ship beached on
the sand and the whole family on land. The chapter has its own entry point in the scene
(`inicioEscena`): Nephi appears on the shore, with the ship in front and the sea behind, exactly as
the introduction tells it. There are three steps before setting sail:

| Step | Scene | What happens |
| --- | --- | --- |
| `construccion` | `costa` | The ship is finished on the shore. No one has gone aboard: the Lord has not yet commanded them to board |
| `embarque` | `costa` | The Lord's voice commands them to enter the ship (1 Nephi 18:5). The family boards: the list is in `ABARCAN` (`src/data/script.js`) |
| `zarpa` | `travesia` | The cut to the sea: the ship is already in the water, with the nineteen aboard, and the wind carries them (1 Nephi 18:6-8) |

The scene change is done by the engine with a fade (`completarPaso`), so from the shore to the
ship you pass through darkness and return to the light at sea. Every later step shows the
family again, so that a game resumed mid-crossing does not leave them on land.

The five worlds that close 1 Nephi belong to this last stretch: the **sanctuary** has the
tabernacle on the hill, the bronze altar with the plates, the tree of life and the snowy peaks in the background; the **mountains** are the valley between two ranges where the Lord's voice
resounds; the **vineyard** has the rows of vines, the tower, the winepress, the fountain of the waters of
life and the twelve apostles seated on the hillside; the **isles** are the island of the sea with the
land of promise across the channel and the clearing of the twelve stones; and the **judgment** is the
square in front of the temple, with the rod of iron, the great vine and the field of the dead.

The script lives in `src/data/script.js`: **22 chapters, 139 steps and 157 dialogues**. Each chapter
has its scene, its musical ambience and its entry text; each step states an objective and the
event that completes it.

| Chapter | Steps |
| --- | --- |
| 1. Lehi's visions | 6 (`vision`, `predica`, `mercader`, `sueno`, `familia`, `salida`) |
| 2. The wilderness and the valley of Lemuel | 9 |
| 3. The brass plates | 8 |
| 4. Laban's house | 5 |
| 5. The return to the valley | 6 |
| 6. The records and the promise | 5 |
| 7. The journey to Ishmael's house | 8 (`mision`, `casa`, `patio`, `partida`, `rebelion`, `atado`, `perdono`, `vuelta`) |
| 8. The tree of life | 8 |
| 9. The two sets of plates | 5 |
| 10. The Messiah who is to come | 5 |
| 11. Nephi's vision | 6 |
| 12. The land of promise | 6 |
| 13. The great church and the book | 6 |
| 14. The two churches | 6 |
| 15. The olive tree and the rod | 5 |
| 16. The Liahona and the bow | 7 |
| 17. The ship | 6 |
| 18. The crossing | 8 (construccion, embarque, zarpa, rebelion, tempestad, oracion, liberacion, llegada) |
| 19. The plates of the ministry | 7 (planchas, altar, arbol, lectura, lehi, montanas, cumbres) |
| 20. The vineyard of the Lord | 6 |
| 21. The isles of the sea | 6 |
| 22. The meaning of the prophecies | 6 |

### The great vision: the close of chapter 1 (1 Nephi 1:6-14)

Chapter 1 closes with its own vision. When you cross the south gate, Lehi's vision
—the pillar of fire, the throne, the one descending from heaven and the "wo, wo unto Jerusalem!"— comes
over Nephi: the `salida` step lights the pillar of fire on the screen and tells what he sees,
just as chapter 1 tells what Lehi saw by the rock.

Here **there is no mini-game**: the vision is told and endured, as in the text. The challenge of type
`resistir` that was there before (the light closing in and the pushes) was removed for being too
difficult; the engine keeps it (`src/engine/reto.js`), in case it is ever wanted for something
else.

What the player sees when crossing the gate:

- The **pillar of fire** lights up in front (the scene's `pilar` special) with the sound
  of the bell, and the camera focuses on it.
- The references to 1 Nephi 1:8 and 1 Nephi 1:13 appear with the vision.
- The pillar goes out at the end, and the chapter ends with Lehi nodding: now there are five
  of them following him.

### Nephi's bonds (1 Nephi 7:16-18)

In chapter 7, when Laman and Lemuel rebel, **they really bind Nephi**, with his animation.
The scene lives in `src/engine/atado.js` (the ropes) and in `src/engine/posturas.js` (the postures), and it is directed by `src/main.js`:

- His brothers **run** to Nephi's sides, hold his wrists and the chains clink.
- Nephi takes the **bound posture** (hands behind his back, feet together, head down) and
  **ropes** appear on his wrists and ankles.
- While he is bound **he cannot walk**: the `atado` step replaces the guide with a `clamar`
  event, so the only possible action is "Cry unto the Lord".
- When he cries out, the bonds **fall to the ground** and Nephi is free; then his brothers lunge
  at him again and Ishmael's family steps in between.

The script directs it with three line directives: `atado: true` (they bind him; `por` says who),
`atado: false` (the bonds fall) and `acercar` (the characters who lunge at him or step
in between). If you resume a save in the middle of the episode, Nephi is still bound.

### Kneeling prayer, Lehi's tent and the rod of iron

**Praying on your knees.** The 3D model postures live in `src/engine/posturas.js`: a
full posture (the bonds, praying on your knees), a base posture applied on top of the
animation (sitting on the ground) and a grip that brings the hand to a point in the world (the rod
of iron). When Nephi prays in the valleys of the tree of life (`arbol` and `vision`), the
`oracion_3` dialogue is used, which requests the `arrodillado` gesture: knees and shins on the ground,
body bowed, hands clasped in front of the chest and slow breathing. Elsewhere
prayer is still standing (`oracion_1` and `oracion_2`). The figure of primitives, which is
drawn while the model arrives, resolves the posture with its own gesture.

**Lehi's tent.** Lehi's talks with the family no longer happen in the open: they take place
in the `tienda` scene, the interior of Lehi's tent, built in `src/scenes.js` from
the data in `src/data/map.js`. The canvas is woven in stripes and is drawn only from the inside,
so the camera, which stays outside, sees the interior as if the tent were opened like a book. The
family sits in a semicircle on the rugs; Lehi speaks from the back, next to the lectern of the brass plates
when Nephi has already brought them. There is an oil lamp with animated light, jars,
baskets and bundles, and all of it has its hitbox. The steps that take place in the tent are `poder`
in chapter 2; `proposito`, `mandato`, `genealogia` and `silencio` in chapter 6; `escucha` in 9;
`profeta` in 10; `vuelta` and `disputa` in 15; and `bodas` in 16. Zoram and Ishmael's family
start hidden and the script reveals them when they are with them.

When you leave the tent you appear next to its door in the valley or in the camp
(`salidas.tienda`), facing it and with the camera outside: the tent stays behind Nephi,
never between him and the camera. While someone is speaking, the camera centers on the speaker and, if
Nephi, who is standing, ends up between the camera and them, it shifts to one side so as not to block them.

**The rod of iron.** `crearBarraHierro` (in `src/engine/mundo.js`) raises a round tube of
light-colored iron on finialed posts, following the terrain from the mist of darkness in the west
to the tree of life, along the side closest to the tree. It does not obstruct passage: you walk beside
it, holding it with your hand. In the chapter 8 vision, three characters in the scene —the child,
the baker and the shepherd— walk holding on to the rod with their right hand (`caminantes` in the scene
data), let go when they reach the tree, take the fruit hanging nearest to hand, eat it and
return along the other side of the rod to start again.

### Scenario decoration

Each world is populated, not empty. `src/scenes.js` places the props of each place and
`src/engine/mundo.js` builds them from geometry:

| Prop | What it is |
| --- | --- |
| `crearPuesto` | A market stall with an awning, four posts and clay pots on the table |
| `crearCesto` | A wicker basket with fruit peeking out |
| `crearJarra` | A large clay jar with a handle |
| `crearBanco` | A wooden bench with a backrest |
| `crearAlfombra` | A rug spread on the ground |
| `crearFardo` | A tied bundle of grain, of the kind kept in the records |
| `crearLetrero` | A wooden sign with the name of the trade |
| `crearEscalera` | A stone staircase in front of the door |
| `crearFarol` | An oil lantern for the streets at night |
| `crearCamello` | A camel with its humps and its loads |
| `crearHierba` / `crearArbusto` | Patches of grass and bushes that break up the flat ground |
| `crearBarco` | The hull with its deck, the mast and, if finished, the sail; in the shipyard it is seen with its ribs |
| `crearEdificio` | The large and spacious building, which floats in the air |
| `crearCielos` | The heavens that open above the virgin |
| `crearTormenta` | Rain, a dark veil over the sea and lightning |

The distribution:

| Scenario | What it has besides the terrain |
| --- | --- |
| `ciudad1` | Market with eight stalls, baskets, jars, benches, rugs, stairs, signs, camels and vegetation |
| `ciudad4` | The same, but **without a market**: at night Nephi sneaks into Laban's house and an open market would give away the movement. Only the lanterns remain |
| `desierto` | Travel tents, camels, bundles and baskets |
| `valle` | Lehi's camp: tents, camels, household items and meadow |
| `liahona` | Ishmael's camp with its baskets, jars and camels |
| `arbol` | The garden of seeds' household items and the family's camels |
| `campamento` | Bundles of grain, baskets, jars, a guard post, benches, rugs and the camp sign |
| `casaIsmael` | The wall of Jerusalem with its gate, Ishmael's house and his neighbors', the courtyard with its low walls, the well, jars, baskets, benches, rugs, the house sign, camels and bundles |
| `desiertoSur` | Ishmael's camp with its household items, camels, a guard post and the sparse vegetation of the sand |
| `vision` | The garden of seeds with its bundles and baskets, a stall next to the tent and the luminous vegetation of the valley |
| `visionNefi` | The tree of life, the rod of iron, the mist of darkness, the cross, the book lectern, the hidden building and, to the south, the sea with the land of promise |
| `desiertoLiahona` | The caravan camp, the Liahona, the mountain with its rocks and the tomb of Nahom |
| `costa` | The tents of the two families, the mine, the forge with its bellows, the ship under construction, palm trees, camels, bundles and baskets |
| `travesia` | The finished ship with its sail, the cargo on the deck and the promised land in the background |

The props have hitboxes, because they are things with weight: the tents are canvas and cannot
be walked through (the door is left free to enter), and the baskets, jars, bundles,
lanterns, signs and fruit trees block passage. When an item was left just under someone,
it has been moved aside a little, and the characters have been moved just enough
so that none ends up inside a hitbox.

Light matters as much as the objects: the `ocaso` and `atardecer` ambiences have a low sun,
and with three.js's film filter the ground read almost black. The sun is higher and less
saturated, the exposure goes up to 1.35 and the torches and the pillar of fire have a short
range, so that night is a succession of pools of light rather than a wash of color.

### The scenario's detail textures

The characters already had their texture (cloth, skin, hair...). The scenery did not: the ground was a
plain of flat color and the tents, houses and jars, single-toned patches.
`src/engine/texturasEscenario.js` draws nine textures in code —terrain, stone,
brick, canvas, wicker, mud, wood, leaf and water— and multiplies them onto the material's
color: each zone keeps its palette and only gains pattern, grain and relief. Normal maps give relief to the ashlars,
the mud joints and the wicker; the ground and the water carry it very softly, so that the joint
between tile and tile does not show.

Like the characters', these textures are not downloaded: they are drawn once on a
canvas. Copies with a different repetition (a tighter tile for a long wall)
share the image, so repeating the pattern costs no memory.

### Music and effects

All sound is synthesized with WebAudio, with no external audio files. `src/engine/ambientes.js`
defines seventeen musical themes and the engine picks them by chapter:

| Theme | Chapter | Character |
| --- | --- | --- |
| `plaza` | 1 | Phrygian mode in F, maqsum rhythm and plucked arpeggio: the daytime market |
| `arena` | 2 | Pentatonic with an F and C drone and a camel's gait: the march through the wilderness |
| `mision` | 3 | Dark Phrygian, said rhythm and continuous arpeggio: the return for the plates |
| `accion` | Challenges | Malfuf at 156 beats per minute, bass in quarter notes and high melody |
| `tension` | 4 | Accelerated Phrygian, with a marked pulse |
| `campamento` | 5 and 10 | Luminous opening on returning to the valley |
| `anales` | 6 and 9 | Slow reading theme |
| `liahona` | 7 and 16 | Tense arpeggio, with a low accent |
| `tinieblas` | 8 | Low and anonymous, for the darkness of the vision |
| `revelacion` | 11 to 14 | Broad and luminous, for Nephi's vision |
| `valle` | 15 | Serene, for the conversation in the tent |
| `astillero` | 17 | Work rhythm, with wooden knocks |
| `travesia` | 18 | Swell of the open sea |

The tracks for chapters 1 to 3 run in sections (A, B and back to A), each with its melody,
its bass, its arpeggio and its percussion, and last between 38 and 46 s before repeating. Music is
scheduled ahead (about 0.4 s), so it can change mid-measure.

When a challenge starts, the chapter music is replaced by `accion` and returns at the end.
When Laban's servants chase Nephi, the intensity rises with proximity: the melody plays
an octave higher and tense percussion comes in; with the servants close, a fast arpeggio
of tonic and fifth is added and the tempo rises by 12 %.

The `jerusalen` and `desierto` themes (those that used to play in chapters 1 to 3) and `arbol` and
`fruto` are in the engine but no chapter uses them: they are kept for when the script wants
to change music mid-chapter.

Over the music is layered the continuous soundscape (wind, dust and animals depending on the time and
place) and specific effects: `campana`, `tension`, `liahona`, `agua`, `fruto`, `escribir`,
`amanecer`, `cadenas`, `desatado`, `tinieblas`, `sembrar`, `voz`, `madera`, `olas` and
`tormenta`. The desert dust bed plays at half what it used to (gain 0.035).

### The feel: camera, gestures, text and HUD

The game is played in third person, so the camera is part of the storytelling:

- **Two-shot framing**: when someone speaks, the camera places itself behind Nephi and shifts
  a little to one side, so the speaker's face is visible and not just the back of Nephi's head. After that
  the player is in charge: you can turn the camera whenever you want.
- **Bodies accompany the voice**: the speaker turns toward Nephi, and Nephi turns toward them.
  The first time someone speaks in a dialogue, they greet (the `alabar` gesture, which in the 3D models
  is the `saludar` animation).
- **Text types out**: lines come out letter by letter with a cursor, and the *Continue* prompt
  appears only when the line is complete (before, pressing the action key finished the line
  all at once).
- **Narration is short throughout the game**: all 428 narration lines fit on a single line of
  the dialogue box (the longest, 100 characters) and what does not fit is not lost: it goes to the
  journal, which is where the player can read the detail. A test watches over this so that
  narrations do not grow again.
- **The objective types itself** when it changes, and the `fe`, `obediencia` and `amor` bars
  move up or down, with a brief sound.
- **The camera shakes** when you are seized (by Laban's servants) or when you are bound, and **walking makes sound**:
  a short step every so often. On the crossing, the ship's wood creaks with the swell.
- **The name drops to your feet** when the camera gets close: above the head it covered the face in
  close-ups. At a distance, the name stays where it was, above the head.

### Your family listens to you: the three virtues rule

`fe`, `obediencia` and `amor` are no longer numbers that add up without mattering. They are now the state of the household:

| Virtue | High | Low |
| --- | --- | --- |
| `obediencia` | Your family follows you, waits for you and the chapter moves at your pace | **Laman and Lemuel get ahead of you**: they do not follow you and you arrive alone |
| `amor` | They warn you: hints for objects and notices appear | **Nobody tells you anything**: objects are found by looking |
| `fe` | In crises they point you to the right verse, and with very high faith you know the verse by heart and the crisis calms itself | You have to choose among the verses |

The first real branch is in **chapter 7**, the one with the bonds: with high obedience, Laman
listens to you and there is dialogue; with low obedience, **they ignore you and shoot at you** (another dialogue and
another challenge). The same chapter is played in two ways.

### Failing costs: there are no free retries

If you lose a challenge or a chore, you do not just try again as if nothing happened. A cost is paid, **once
per chapter**, in this order:

1. **Food**: one less day of food (the Families have to eat).
2. **Faith**: it drops to half.
3. **A brother leaves**: obedience drops and you are left without him (only once in the whole game).

### Hidden objects: one per chapter

In every chapter there is **a hidden thing** that must be found to continue. It is not an
ornament: the step **does not end** until you have found it, so you have to look at the world for
real instead of going from marker to marker.

Each object is something of the family's, and what the chapter text says:

| Chapter | Object | Chapter | Object |
| --- | --- | --- | --- |
| 1 | the little bag of coins | 12 | the stone with the name |
| 2 | the skin of seeds | 13 | the book of the Gentiles |
| 3 | the key to Laban's house | 14 | the banner of the great church |
| 4 | Laban's sword | 15 | the rod of iron |
| 5 | seeds of every kind | 16 | the new arrow |
| 6 | the engraving tool | 17 | the ingot of ore |
| 7 | the cut cord | 18 | the wooden rudder |
| 8 | the fruit of the tree of life | 19 | the stone of the tabernacle |
| 9 | the scroll of lineage | 20 | the cup of the waters of life |
| 10 | the olive | 21 | the cornerstone |
| 11 | the iron rod | 22 | the book of life |

**How it is found**: the object glows softly in the world, near where the step takes you. If
you take more than forty seconds, your family tells you where to look and the marker appears above it.
No one ever gets stuck.

**The journal** now has two new blocks: *What you have found* (the collection from the journey) and
*What you are missing* (with the hint from your family).

### Chores: one job per chapter

In seven steps spread across five chapters there is a real job, and it cannot be solved with
Enter: you have to play.

| Chapter | Step | Chore | How it is played | What it gives |
| --- | --- | --- | --- | --- |
| 12 | The mist of darkness | **Not looking back** | The mist rises from behind and any movement of the heart is looking back: you have to hold still | `fe` +2 |
| 16 | The wooden bow | **Chopping** | The trunk has a grain that rises and falls: you have to strike with the axe when the heart is on the grain | `fe` +1, `obediencia` +1, 2 firewood |
| 17 | The mine | **Mining** | The vein lights up square by square and then you have to repeat the path with the pickaxe, without stepping on the wrong square | `fe` +1, `obediencia` +1, 2 ore |
| 17 | The shipyard | **Sewing the sails** | The seam rises and falls and there is a tear in it: the needle has to be inside the seam and outside the tear | `fe` +1, `obediencia` +1, 1 firewood |
| 5 | The garden | **Sowing** | The seeds go one by one: you have to step on each little mound in the field and sow it | `fe` +1, `obediencia` +1, 3 seeds |
| 16 | The hunt | **Hunting** | The prey flees from the heart: you have to approach without startling it and shoot when it is in range | `fe` +1, `amor` +1, 2 food |
| 18 | Setting sail | **Rowing** | The swell pushes the ship: the heart is the rudder and you have to keep it on the course line | `fe` +1, `obediencia` +1, 1 food |

Chores are played in the same box as challenges, with the same heart, and give their reward when
finished: attributes go up and the material is recorded in the save. If you fail them, you can
try again (the cost of failing will be step 9 of the plan).

The catalogue is in `src/engine/labores.js`: each chore has its text, its parameters and its
reward; the script only says where the job is done and with which dialogues.

### The temptation: the merchant in the square

In chapter 1, between Lehi's preaching and the conversation with his father, a merchant
cuts Nephi off in the square. He offers **three pieces of silver** and a share of the sales for
taking a load of silks to him along the sea: a deal that would tie him to the city and
turn him away from his father's command. The temptation does not interrupt the story —the step is normal and
the game continues— but it does change what Nephi learns.

The `c1_mercader` dialogue offers three answers, and all three leave an entry in the journal
citing 1 Nephi 1:15-16:

| Answer | Attributes | What happens |
| --- | --- | --- |
| Accept | `amor` +1 | He takes the silver and, seeing his father in the south, gives it back: "I am not one of those who stay" |
| Refuse | `fe` +1, `obediencia` +1 | "Silver runs out. Faith does not." The merchant returns to his cart without saying a word |
| Ask about the visions | `fe` +1 | The merchant talks about a book and a voice in Lehi's head; Nephi answers that he will not be one of those who want |

At the end of the dialogue, Nephi looks south, toward the city gate and the wilderness road, and
chooses the south. It is the first decision in the game where the outside world —commerce, silver,
what the city offers— competes with Nephi's purpose.

### The verse as ammunition

In hard moments the game stops telling the story and asks you about it. Six times, in
chapters 1 to 8, a **crisis** opens: from the verses you have already read you choose the one that
holds you up, and the game decides whether you got it right.

- **Right**: faith rises (+2), the crisis calms and you are left with an **echo**: a phrase the
  game repeats to you later (it appears in the journal and on the final screen).
- **Wrong**: the crisis hits you and faith drops (−2). Faith can fall below zero: doubting
  is also part of the path.
- **Check the journal**: it shows you the verses you have, but it costs faith (−1) and you can
  only do it once per crisis.
- **Give up**: you do not pray, and the crisis hits you the same (−1).

Verses unlock as you read them: those the game cites on screen and those it notes in the
journal. The journal now has a new block, *The verses you carry*, which is your ammunition.

| Crisis | Situation | Verse that answers it |
| --- | --- | --- |
| Lehi's preaching in the square | Fear | 1 Nephi 1:6 |
| Laban threatens to kill you | Dread | 1 Nephi 3:7 |
| The Spirit presses on your chest | Doubt | 1 Nephi 4:3 |
| Zoram does not believe you | Trust | 1 Nephi 4:6 |
| Bound in the wilderness | Danger | 1 Nephi 7:17 |
| Your father weeps over his sons | Sorrow | 1 Nephi 8:8 |

The three options offered are always the same for the same verses: the game does not
roll dice. The two distractors are verses you have already read, and the right answer never comes
out in the same place every time.

### Design decisions

- **No npm dependencies.** `package.json` only groups the scripts; three.js is in `vendor/`
  so that the game works offline and with no installation step.
- **Logic separated from rendering.** `src/game.js` and `src/data/` do not import three.js, so they
  can be tested in Node without a browser.
- **Persistent progress.** The game is saved in `localStorage`; the journal records what you have
  done and the attributes (faith, obedience, love) accumulate according to your decisions.
- **Models do not block the game.** The `.glb` files load in the background and replace the
  figure of primitives when they arrive. If a load fails, the game continues with the figure of
  primitives: a character is never left undrawn.
- **One model, many characters.** The family, the city people and the animals share
  the 20 `.glb` files; whoever shares a model also shares scale. The scale of each
  model was measured in the browser so that the six family characters measured the
  same (1.75) and the others kept the proportions of their own bodies.
- **Textures in code, not files.** The detail textures are generated on a canvas at
  startup: there are no images to download and no third-party licenses to respect, and the game
  keeps working offline.
- **Zoram appears when his turn comes.** He is in Laban's house (chapter 4), but he does not show himself until
  Nephi goes for the treasure and asks his servant for the plates: until then, in Laban's house,
  you were alone. From then on he accompanies the family; he does not appear in earlier chapters.

## License

The game code is under the MIT license (see `LICENSE`). Two notes inside that file:

- **three.js r187** (`vendor/`) is under the MIT license of three.js Authors.
- The text of 1 Nephi quoted in `src/data/verses.js` is the property of Intellectual Reserve, Inc.
  and is quoted for non-commercial use with attribution.
