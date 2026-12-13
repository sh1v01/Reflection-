# Reflection: design brief (v4, Steam)

Assumptions where the brief was blank: app = Reflection (phone camera + TV as a live mirror); user = someone who trains a physical skill alone (dance, lifting, yoga, acting); feeling = quiet confidence, "someone is watching and I'm getting better"; taste = Apple-level restraint, ice and glass; must include = pairing, mirror, hands-free replay, privacy.

## 1. Positioning
For people who train alone, Reflection replaces the propped-up phone and the endless scrubbing of recordings with a mirror that replays your set the moment you stop, and leaves you feeling coached.

## 2. Core loop and the aha
Trigger: "I'm about to train" (open the app, TV already paired). Action: do a set. Reward: it replays itself, half speed, without you touching anything. Return: the streak ("5 days in a row. One set keeps it.") and the day tape that grows.
Aha, inside 60 seconds: you finish a movement, freeze, four corners of the frame lock in one by one, and your own set plays back. Pair (about 20 s) + start (3 s) + one set (6 s) + stillness (2 s) = replay at about 35 s.

## 3. Design system: Steam
The idea: the mirror behaves like a bathroom mirror. Hold still and the glass fogs. The replay wipes it clear. Everything else follows from that picture.
| Role | Hex | Meaning |
|---|---|---|
| Wet slate | #0E1A19 | The ground. A green-black, quieter and warmer than blue-black. |
| Oyster | #E4EBE2 | Text, and the colour of the fog. |
| Mute | #93A6A1 | Secondary text. |
| Apricot steam | #FFB48A | The one "do this" colour, and your mark on the floor. |
| Sea glass | #8FE3C4 | Live, connected, on. |
| Pewter blue | #8FB4D0 | Only ever means "the past" (replay). |
| Pale gold | #FFD9A0 | You are moving. |
Why these: fitness and camera apps are black with neon or blue. Slate, oyster and apricot read as a room, not a gadget, and apricot is warm on a dark ground without shouting.
Daylight (prototype): ground #E8EEE5, text #0E1A19; text-sized accents darken to #A8461B (apricot), #35607F (pewter), #1D6B53 (sea glass). The mirror itself stays dark.
Type: Bricolage Grotesque (OFL, bundled in /fonts, 800 and 600) for headlines, the wordmark and buttons; the device's own sans for reading text. Headlines tight (-0.04em, line-height ~1).
Shape: the mirror is an arch (arched top, soft bottom), like an arched mirror. Controls are pills. The logo is a small arch.
Depth: matte tinted panels with one fine edge line. No neon glow; state is shown by the fog and one warm light.
Motion: press 120 ms; standard 320 ms cubic-bezier(.22,1,.36,1); arrival 600 ms spring. Reduced motion turns it all off.
Fallback: panels without backdrop-filter become solid dark.

## 4. Signature: the fog
Three moments, one idea.
1. Opening (landing page): the whole screen is fogged glass with "Reflection" written in the condensation and drops running down it. You wipe it with a finger to enter; the page underneath fades in as the glass clears. Skip, Enter and Escape also work. Shown once per tab; not on the TV or in the pairing flow, where speed matters.
2. Stillness: while you hold still the glass fogs over your picture, from the edges inward, over the same 2 seconds the TV waits. It is drawn on the TV picture and on the phone preview.
3. Replay: the fog wipes clear outward as your set plays back.
Friend-test sentence: "It fogs up like a bathroom mirror when you stop, then wipes itself clean and plays your set back."
In the demo page the code on the pairing screen is also hidden under fog until you wipe it.

## 5. Screens (one job each)
| Screen | Hero | Primary action | Microcopy |
|---|---|---|---|
| Pair (1 of 3) | The code, written on fogged glass | Pair with TV | "Find your TV." "Open Reflection on your TV. Type the code it shows." "Camera only. Nothing is saved." |
| Camera (2 of 3) | Front / Rear choice | Continue | "Pick your camera." "Front: you see yourself as you set up." "Rear: sharper and wider. Best on a stand." |
| Place (3 of 3) | The frame with a figure and your mark | I'm ready | "Stand it up." "Lean the phone on something steady. Step back until you fit the frame." |
| Home (Train) | The live frame | Start training | "Ready when you are." "5 days in a row. One set keeps it." |
| Session | The mirror, full height | (your body) | "Ready. Start your set." / "Moving." / "Hold still…" / "Replay, half speed" / "Set 4 done." |
| Progress | Today's set count, huge | Train now | "1 set. You showed up." "Sample week. Counts only. No video is kept." |
| You | Auto replay wait (3 choices) | Teach it your room | "Camera only. Nothing is saved. A replay lives in the TV's memory for a few seconds and is erased when you stop." |

## 6. Micro-interactions
1. Fog creeping in plus haptic tick each, when you hold still (trigger: stillness).
2. Ring burst and a three-pulse haptic when the phone joins the TV (trigger: pairing).
3. Replay arrival: frame and corners turn rose, a scrub line runs along the bottom (trigger: replay starts).
4. Set counter rolls up and the corners flash green (trigger: replay ends).
5. The day's bar grows on the Progress screen, yellow for today (trigger: opening Progress after a set).
Also: glass key tiles of the code drop in one by one; buttons spring on press.

## 8. Critique of this design, and fixes
1. The Home screen still asks for a tap before anything happens. Fix: when a TV is paired and the phone is already on a stand, offer "Starts when you move" so the first motion begins the session; one fewer step in the loop.
2. Progress is only counts, so the reward is thin. Fix: show the single best moment, "Your steadiest hold today: 3.4 s", which a person can act on. Needs real data, not built.
3. The prototype's hold-to-move button is a stand-in and teaches the wrong habit. Fix: in the real app the button is gone; the camera does this. Until then, label it clearly (done) and test with real movement.

## 9. The one change that would raise the product most
Compare mode: pin your best set as a ghost and replay the new one over it. Then the reward is not "I watched myself", it is "I can see I'm closer than last week." That turns a mirror into a coach and gives people a reason to come back tomorrow.

## What is not proven
No real person has used this on a real phone and TV. The progress screen and streaks are a proposal (local counts only) and are not built into the working app yet. Whether the corner ritual feels good or slow is only learned with real hands.
