# Publish a new version of the game

These are the steps to follow **on the server that has the Cloudflare
tunnel**, once the change is already uploaded to GitHub. The idea is that the
code is deployed from the same place where the game lives, so that the
tunnel and the Worker always serve the same version.

Before anything: this repository is at <https://github.com/elcarloss/nefi-rpg>.

## 1. Bring the new commit

```bash
cd /path/to/nefi-rpg
git pull origin main
git log --oneline -1
```

The last line has to be the commit of the change you want to publish. For
chapters 19 to 22:

```
3779bb1 Chapters 19 to 22 of 1 Nephi: the plates, the vineyard, the islands and the judgment
```

## 2. Check that the code is healthy

```bash
npm test
```

It must end with `comprobaciones, 0 fallos` (checks, 0 failures). If there are failures, do not continue: the
game would be published broken. (It is a test without a browser: it does not need anything
open nor any key.)

## 3. Deploy the Worker again

The Worker serves **two things**: the accounts API and the game itself as
static files. It is what lives at
<https://nefi-rpg-en.davburgos7.workers.dev>, so it also needs the
new commit:

```bash
cd cloud
wrangler deploy
```

The first time it uploads the whole game (about 10 MB with the models); the
following ones only what changed.

To check that the Worker is up:

```bash
curl https://nefi-rpg-en.davburgos7.workers.dev/api/salud
# {"ok":true,"servicio":"nefi-rpg-en"}
```

And to see that it is already serving the new version:

```bash
curl -s https://nefi-rpg-en.davburgos7.workers.dev/ | grep -o "chapters 1 to 22"
```

If it still says `chapters 1 to 18`, the deployment was not done or an
old version was uploaded: repeat step 3.

## 4. Restart the game server

The local server (**`tools/servidor.py`**) serves the game files by
reading them from disk on every request, so the `git pull` is enough for the
game. But **the accounts API lives in Python** and its code changes with
commits like the one that tightens the registration limits: that is why the process has to be
restarted.

If it runs as a systemd service, reloading is enough:

```bash
sudo systemctl restart nefi-rpg
sudo systemctl status nefi-rpg
```

If it runs by hand (with a Cloudflare tunnel in front), it has to be stopped and
started again:

```bash
# the one that serves the game and the local API
npm start          # python3 tools/servidor.py 8766

# and, in another terminal, the tunnel towards that port
cloudflared tunnel run <tunnel-name>
```

The tunnel has to point at the server's port. If the tunnel uses another
port, start the server with that port:

```bash
python3 tools/servidor.py <port>
```

## 5. Check that everything is in place

Through the tunnel, in a browser:

- The front page says **«1 Nephi, chapters 1 to 22»**.
- «1 Nephi» opens the list of the 22 chapters, with «19. The plates of the
  ministry», «20. The vineyard of the Lord», «21. The islands of the sea» and «22. The
  meaning of the prophecies».
- You can sign in to an account and the game is saved (test it in a
  private window so as not to touch the real game).

From the command line:

```bash
curl -s https://<your-tunnel-domain>/ | grep -o "chapters 1 to 22"
```

## If something goes wrong

| Symptom | Probable cause |
| --- | --- |
| The Worker still says «chapters 1 to 18» | It was not redeployed, or it was deployed from an old copy of the repo |
| The API answers `{"ok":true}` but the game does not change | The tunnel is pointing at another port or another service |
| `wrangler deploy` asks to sign in | `wrangler login` (or `wrangler login --device` if the machine has no browser) |
| The game is not saved | The browser cannot call the API: check the `nube` meta tag of `index.html` |

## The Android app

The app carries the game inside the APK, so it does not update by itself. To
publish a new version in the app it has to be compiled again:

```bash
cd android
./compilar.sh debug
```

And so that the app talks to the Worker's API, the `nube` meta tag of the
`index.html` that is copied inside the APK has to point at the Worker:

```html
<meta name="nube" content="https://nefi-rpg-en.davburgos7.workers.dev">
```

Without that line the app keeps working, but it is played in guest mode: without
saving.
