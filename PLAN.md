# Reflection: 2-week plan (revised after the questioning loop)

Read `LOOP.md` first. It explains why the plan changed.

**Target user:** people who practise a physical skill without a coach (dance, gym, yoga, martial arts, acting, speaking).
**Product in one line:** a coach's eye from the phone and TV you already own.
**Success by day 14:** at least 3 of 5 to 10 practitioners say they would be "very disappointed" if it disappeared, and most use it again after day 3.

## Status (day 3)

Built and tested with fake cameras (140 automated checks pass in 6 suites):
- Pairing: QR and code, phone to TV video, controls, reconnect, disconnect.
- Review tools: guide lines, replay (memory only, off by default), slow motion, **auto replay** when you stop moving.
- **Design system (day 5):** the Steam look: a bathroom-mirror idea (the glass fogs when you hold still and wipes clear on replay), wet slate and apricot, an arched frame, bundled Bricolage Grotesque. See DESIGN.md.
- **Feel layer:** springy button presses with ripples, staged reveals, a ring when the phone joins, a soft glow on the TV during replay, haptic taps on Android phones, and a live coach on the phone ("Ready", "Moving", "Hold still" with a 2-second bar) so the person can see the room reacting to them. A "sets reviewed" counter rewards each replay. Everything switches off under reduced-motion settings.
- **Calibrate** button: the person stands still, then moves like their exercise, and auto replay thresholds are set from their own room. If movement is not clearly bigger than stillness it says so and changes nothing.
- **Pilot kit:** `guide.html` (printable household guide), `feedback.html` (the "how disappointed" question), `admin.html` (private numbers, needs `ADMIN_KEY`).
- **Pilot numbers:** the TV sends counts only (setup time, session length, connection type, replays used) when a session ends. No video, no names.
- Server hardening: security headers and CSP, room cap, rate limits, constant-time secret checks.

Not built yet: compare mode (reference video), Android TV app (an early untested draft exists only on the build machine and is not in the zip).
Not tested: any real phone, real TV or real person. This is the main risk.

**Weekly promise for the pilot:** "Practise a skill without a coach, and see what you did, once a week." Measure: sessions per household per week, and the "very disappointed" share (target 40% or more).

## Schedule

| Days | Work | Done when |
|---|---|---|
| 3 to 4 | Deploy (README). Test on your own phone and TV while doing your own training. Use the TV motion number to tune Auto replay. Note every problem. | You have a list of what broke and a good Medium sensitivity |
| 3 to 5 | Talk to 5 practitioners (script in LOOP.md). Show them the prototype for 5 minutes. | 5 answers to the "very disappointed" question |
| 5 to 7 | Fix what real use shows. Then decide the next build from the interviews: side-by-side reference video, or Android TV app, or change of target user. | One clear next build |
| 7 to 13 | Pilot with 5 to 10 practitioners. Log sessions per week, setup time, problems, and whether they come back after day 3 and day 6. | Numbers in a table |
| 14 | Decide: continue, change or stop. Write the a16z summary with real numbers. | One-page result |

## Decisions

| Question | Decision | Why |
|---|---|---|
| Pairing | TV shows code and QR; phone scans | No typing with a TV remote |
| Video | WebRTC phone to TV, local network first | Low delay; server never sees video |
| Replay | Off by default, memory only, wiped on off or disconnect | Privacy before convenience |
| Hands-free | Auto replay after 2 s of stillness | You cannot tap a phone mid-set |
| Later modes (calls, AI, dashboard) | On hold | Prove one use case first |

## Risks

1. **DelayCam already does delayed replay on a TV browser for free.** The wedge must be proven with users (see LOOP.md).
2. Auto replay thresholds are guesses until tested on real footage.
3. Older TV browsers may not support WebRTC or recording for replay.
4. Phone browsers pause the camera when the phone locks.
5. Free hosting sleeps when idle; fine for tests, not for the pilot.
6. The name "Reflection" overlaps with a large AI company. Check before branding.
