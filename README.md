# Reflection TV: pairing prototype

Phone camera in, big-screen mirror out. The phone and the TV pair with a QR code. Video goes straight from the phone to the TV (WebRTC). The server only passes the pairing messages.

## Files

| File | What it is |
|---|---|
| `server.js` | Serves the pages and relays pairing messages. Node 18+, no packages to install. |
| `tv.html` | Open on the TV. Shows a 6-character code and QR, then the mirror. |
| `phone.html` | Open on the phone (the QR opens it). Chooses the camera and sends video. |
| `qr.js` | The QR code generator used by the TV page. |
| `mirror.html` | Single-device camera test from Prototype 001. No server needed. |
| `index.html` | Landing page with links to the three pages above. |

## Run it on your computer (to look at it)

```
node server.js
```
Open `http://localhost:8080/tv.html` in one browser tab and `http://localhost:8080/phone.html` in another. Your laptop camera works over localhost.

A phone cannot use its camera on a plain `http://192.168...` address, so for real phone tests you need the HTTPS deploy below.

## Deploy it (free, about 10 minutes)

The easy way (a blueprint is included, so there is nothing to type):
1. Make a free GitHub account and a new repository. Upload everything in this folder (the `data` and `android-tv` folders are ignored automatically).
2. Make a free Render account (render.com). Choose New > Blueprint, pick your repository, and apply. It reads `render.yaml`, creates the service and makes a random `ADMIN_KEY` for you.
3. When it says Live, you have an `https://...onrender.com` address. Open `/healthz`: it should show `{"ok":true}`.
4. On the TV browser open `https://YOUR-ADDRESS/tv.html`, then scan the QR with your phone camera.
5. Then follow `TESTING.md`.

By hand instead: New > Web Service, Runtime Node, build command empty, start command `node server.js`, and add an `ADMIN_KEY` environment variable of your own.

Two things about the free Render plan:
- It goes to sleep after about 15 minutes without visitors, so the first load can take up to a minute. To keep it awake during a pilot, make a free account on a monitoring service such as UptimeRobot and have it open `https://YOUR-ADDRESS/healthz` every 5 minutes. Always open the TV page once before a demo.
- Its disk is wiped when the service restarts, so saved feedback and pilot numbers can disappear. Open `/admin.html` after each test day and copy the numbers somewhere safe.

## Install it as an app (phone)

Reflection is installable (a PWA). On your Android phone, open your `https://...onrender.com` address in Chrome, wait a few seconds, then tap the three dots menu and choose **Install app** (or **Add to Home screen**). It gets its own icon, opens full screen with no browser bar, and the camera works the same. This needs the HTTPS address; it will not install from a plain `http://` address.

- After you install, the opening plays the first time only.
- The pages, styles and fonts are kept on the phone so it starts faster. Pairing, video and feedback always use the live server, so you still need internet.
- When you update the app and want phones to refresh their saved files, change `VERSION` in `sw.js`.
- TV browsers usually cannot install apps. Use the TV page in the browser, or cast from a laptop.

## Which TVs can open the TV page

- Any TV or box with a modern browser that supports WebRTC works. Many Android TV and Google TV devices can install a browser such as Puffin TV Browser or TV Bro from the Play Store. Samsung and LG built-in browsers vary by model and year.
- Chromecast with Google TV has no browser, so it needs the Android TV app (next step in the plan).
- Quick workaround for any TV: open `tv.html` on a laptop and cast or plug the laptop into the TV.

## If a phone and TV cannot connect

Some networks block direct connections between devices. Add a relay (TURN server) by setting these environment variables on the server:

```
TURN_URL=turn:your.turn.server:3478
TURN_USER=username
TURN_PASS=password
```
The TV page shows the connection type ("Local network", "Direct" or "Relay"), the round-trip time and the receive buffer, so you can see what is happening.

## Review tools (controlled from the phone)

| Control | What it does |
|---|---|
| Mirror on TV | Flips the picture like a mirror, or shows it as the camera sees it |
| Fill the TV | Crops to fill the screen instead of fitting |
| Guide lines | Centre line and thirds grid on the TV |
| Replay mode | Lets the TV keep the last few seconds in memory so it can replay them |
| Replay last ~10 s | Plays the last 8 to 15 seconds on the TV, then returns to live |
| Speed | 1×, ½× or ¼× for replay |
| Auto replay | After you move and then hold still for 2 seconds, the TV replays your last set by itself |
| Sensitivity | Low, Medium or High for Auto replay |

When Auto replay is on, the TV stats line shows a live `motion` number. Use it to tune sensitivity: it should read clearly above the "moving" level while you move and drop below the "still" level when you stand still. Levels (moving / still): Low 7 / 3.5, Medium 4 / 2, High 2.5 / 1.2. These are starting guesses and have not been checked on real footage.

## Privacy

- The camera starts only when the person taps a camera button.
- The microphone is never requested.
- Nothing is saved or uploaded, and the server never receives video.
- Replay mode is off by default. When on, the TV keeps about 15 seconds in its memory only. It is erased when replay mode is turned off or the phone disconnects.
- Auto replay compares tiny greyscale pictures to detect movement and throws them away.
- The phone shows a red "Live on TV" badge. Either side can disconnect, and the code changes after every session.
- Codes use 31 characters over 6 positions, expire when the TV page closes, and lookups are rate limited.

## What has been tested

About 80 automated checks with two browsers and fake cameras, all passing:
- Pairing: QR decodes to the right link, wrong code rejected, live video, camera switch, quality change, a second phone blocked, phone reload rejoin, disconnect from either side, camera released, new code after each session.
- Review tools: guide lines, replay too early, replay playing and returning to live, slow motion, mirror applied to replay, buffer wiped on turning off and on disconnect.
- Auto replay: the stillness rule on made-up motion data (triggers once after a set, ignores tiny or constant movement, does not re-fire while watching), and the full flow into a real replay.

Not tested yet: real phones, real TVs, real home networks, and real people. See `LOOP.md` for what is still unproven.

## Running the pilot

1. Deploy (see above). Set two environment variables on the host: `ADMIN_KEY` (any long random string) and optionally `DATA_DIR` (a folder that survives restarts; free hosts wipe it on redeploy, so copy the numbers out).
2. Give each household `https://YOUR-HOST/guide.html` (printable). Fill in the real address in the guide first.
3. After a week, send them `https://YOUR-HOST/feedback.html`.
4. Open `https://YOUR-HOST/admin.html`, enter the key, and read: very-disappointed share, weekly intent, setup time, session length, connection types, share of sessions using replay.

Collected: answers typed into the feedback form, plus counts per session. Never collected: video, audio, images, names.

Env vars: `PORT`, `ADMIN_KEY`, `DATA_DIR`, `MAX_ROOMS`, `ICE_SERVERS`.

## Design and fonts

The look is Steam: your mirror behaves like a bathroom mirror. A wet-slate ground, oyster fog and one warm apricot light (apricot = do this, sea glass = live, pewter = replay, pale gold = moving), an arched mirror frame, Bricolage Grotesque headlines (bundled, OFL). While you hold still in Auto replay the glass fogs over the picture (on the TV and the phone) and the replay wipes it clear; the landing page opens as fogged glass you wipe to enter (add ?skip to bypass). Drawn only, nothing is stored. See DESIGN.md.
