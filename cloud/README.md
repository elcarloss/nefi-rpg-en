# The cloud of the accounts

Here lives the part of the game that needs internet: the accounts and the saved
games. Everything else (the game, the models, the music) stays local.

## What is here

| File | What it is |
| --- | --- |
| `src/index.js` | The Worker: the accounts API and the game served as static files |
| `wrangler.toml` | The deployment configuration |
| `../.assetsignore` | What is not published (the Android app, the tools, the data of this computer) |

## How it is stored

The Worker does not know how to read the game. In the browser, two keys are
derived from the user's password with PBKDF2-HMAC-SHA256 (600,000 rounds):

- **The encryption key** (AES-GCM) encrypts the game. It stays on the player's
  computer.
- **The fingerprint** proves that whoever logs in is the owner of the account.
  It travels to the server, which stores it.

The server stores the salt, the iterations, the fingerprint and the encrypted
text. With that it can check a password, but it **cannot open the game** without
the user's password. The game is compressed before being encrypted: a complete
game goes from 16 KB to about 6 KB.

## The KV spaces

| Key | What it stores | Expires |
| --- | --- | --- |
| `u:<user>` | The record: salt, iterations and fingerprint | No |
| `s:<token>` | The open session | 30 days |
| `p:<user>` | The encrypted game | No |
| `n:<day>` | How many accounts have been created that day, all over the world | 2 days |
| `rl:<ip>:<day>` | How many accounts have been created from that computer | 2 days |
| `fi:<ip>:<day>` | How many attempts have failed from that computer | 2 days |
| `vi:<ip>:<day>` | How many visit notices have arrived from that computer | 2 days |
| `v:<session>` | The visits to the game: user, IP, country, browser and time | 30 days |

The `u:` and `v:` keys carry in their metadata a summary of what they store (the registration date; the user, the IP, the country and the time of the visit). That way the statistics come from a list of keys, without reading each record.

## The API

| Route | What it does |
| --- | --- |
| `GET /api/salud` | Says that the Worker is up (no session needed) |
| `POST /api/registro` | Creates the account and opens the session. It receives user, salt, iterations and fingerprint |
| `GET /api/usuario/<name>` | Returns the salt and the iterations (public) |
| `POST /api/sesion` | Logs in: it receives the user and the fingerprint, and returns a token |
| `GET /api/progreso` | Returns the encrypted game (with the token) |
| `POST /api/progreso` | Saves the encrypted game (with the token) |
| `DELETE /api/progreso` | Deletes the game of the user (with the token) |
| `POST /api/visita` | Registers the start, the heartbeats and the end of a visit. It carries the session token: the server takes from there whose the visit is |
| `GET /api/estadisticas` | Returns the game statistics: only with the calarcon session (401 without session, 403 with another one) |

The token goes in the `Authorization: Bearer <token>` header.

## Deploying it

```bash
# 1. Install wrangler (once). Without installing it also works with npx wrangler
npm install -g wrangler

# 2. Log into Cloudflare: it opens the browser and gives permission
wrangler login

# If the machine has no browser (container, remote desktop), the code flow is
# used: wrangler prints an address and a code, and after approving them in the
# panel it is possible to go on:
wrangler login --device

# 3. Create the KV space (from the cloud/ folder)
cd cloud
wrangler kv namespace create NEFI_EN --update-config --binding NEFI
```

The command prints the `id` of the space and, with `--update-config`, it leaves it
written in `wrangler.toml` only, where it used to say
`REPLACE_WITH_THE_NAMESPACE_ID`:

```toml
[[kv_namespaces]]
binding = "NEFI"
id = "0000000000000000000000000000000f"
```

If `--update-config` is not used, that id is copied by hand.

```bash
# 4. Deploy
wrangler deploy
```

The first time it uploads the whole game (about 10 MB with the models). When it
finishes it prints the address:

```
Deployed nefi-rpg-en to https://nefi-rpg-en.<your-subdomain>.workers.dev
```

That address is the one of the game **and** the one of the API: there is nothing
else to configure, because the `nube` meta tag of the `index.html` is empty and
the game talks with its own origin.

### Where it is deployed

Right now the Worker lives in the `Davburgos7@gmail.com's Account` account, at
**<https://nefi-rpg-en.davburgos7.workers.dev>**, with the `NEFI_EN` KV space
(`1449a92c7356480498b0e3e56697c6dc`). To upload it again:

```bash
cd cloud
wrangler deploy
```

And to check that the Worker is up, without session:

```bash
curl https://nefi-rpg-en.davburgos7.workers.dev/api/salud
# {"ok":true,"servicio":"nefi-rpg-en"}
```

### An own domain

In the Cloudflare panel (Workers & Pages → your Worker → Settings → Domains &
Routes) the domain is added. The game will keep being served from there and the
API will answer at the same address.

### The Android app

The app loads the game from its own origin (`https://appassets...`), so to sync
with the Worker the address of the Worker has to be put in the meta tag of the
`index.html` that is copied inside the APK:

```html
<meta name="nube" content="https://nefi-rpg-en.<your-subdomain>.workers.dev">
```

And rebuild the APK (`android/compilar.sh debug`). Without that line, the app
keeps working: it is played in guest mode, without saving.

## Trying it locally

Without deploying anything, the game server (`tools/servidor.py`) brings the same
API stored in `nube_local.json`, in the root of the project:

```bash
npm start
```

The accounts that are created there do not leave this computer: that file is
neither versioned nor served over HTTP.

To try the real Worker, with its own local KV:

```bash
cd cloud
wrangler dev
```

## Limits

- The free Workers plan gives 100,000 requests per day, and the KV one 100,000
  reads per day but only 1,000 writes per day. Every visit notice uses up two
  writes (the limit per computer and the visit), so about four hours of play
  per day among all the players drain the quota: from that point on, the visits
  of that day are not stored.
- The statistics do not use up writes: they come from one or two lists of keys.
  The visits before the summaries are read one by one, with a limit of 500.
- 200 accounts can be created per day all over the world and 5 per computer and
  day.
- **Only the accounts that are really created use up quota.** A repeated name
  or a wrong password count as a failed attempt, with their own limit (30 per
  computer and day), and they do not end up with the computer's slots. That way
  a typing mistake does not leave the player unable to create their account.
- The body of a request is read with a limit of 300 KB (the game, 250 KB), and
  it is counted in chunks: removing the `content-length` header does not open
  the door.
- The visit notices are capped per computer (2,000 per day): without a limit,
  anyone could fill the KV with new keys by sending notices.
- The KV is read eventually: an account just created may take a few seconds to
  be seen from another computer. When registering, the session is opened in the
  same request, so that case does not notice the wait.
- Whoever has the KV space can see the fingerprints and the encrypted games,
  but cannot open them without the user's password.
