# Reflection: the questioning loop

Each cycle: **Question** the idea, **find mistakes** in my own work, **refine**, **build**, **test**, **decide**.
Rule: no cycle ends with "looks good". It ends with a list of what is still unproven.

---

## Cycle 1: Why would anyone use this?

**Honest answer to "why":** a plain digital mirror is a weak reason. A wall mirror is free, and Apple, Samsung and 1001 TVs already show a phone camera on a TV. A mirror only wins when it does something a mirror cannot:

| Mirror cannot | Reflection can |
|---|---|
| Show your back or side | Rear camera placed across the room |
| Show what you just did | Replay the last seconds |
| Slow it down | ½× and ¼× replay |
| Draw guides | Centre line and thirds grid |
| Work without your hands | Auto replay when you stop moving |

**The real problem worth solving:** people practise a physical skill (dance, gym, yoga, martial arts, acting, speaking) without a coach, so nobody tells them what their body is actually doing. Coaches cost money and are scarce outside big cities. People own a phone and a TV already.

**Evidence found (and what it does not prove):**
- One study of 60 children learning trampoline skills found that those who chose when to watch video of their own attempts progressed further than a matched group (Ste-Marie et al., 2013, d = 0.75). One task, one age group, so it is a hint, not proof. [Source](https://pmc.ncbi.nlm.nih.gov/articles/PMC3554505)
- A claimed "48% rise in at-home exercise injuries" appears in a news article with no primary source. **Not used.**

**Competitor that changes the picture:** DelayCam already shows a phone camera with a delay on a TV browser, paired by a 6-character code, free. [Source](https://www.delaycam.com/coach-screen-streaming-tool). Video Delay Instant Replay CAM has 100K+ installs but 2.5 stars, with complaints about ads, a subscription of about $8.99/month, a delay cap and bugs. [Source](https://play.google.com/store/apps/details?id=borama.co.mirrorcoach&hl=en_US&gl=US)
So **delay is not a moat.** It is the minimum.

### Mistakes I found in my own earlier work

1. I treated "a digital mirror" as a product. It is a feature.
2. The pilot plan targeted generic households. The need is concentrated in people practising a physical skill.
3. "Repeat use" was a vague success measure. Better: sessions per week, and the share of users who would be "very disappointed" if it disappeared (a common startup heuristic: 40% or more).
4. The concept doc's later modes (Connect, AI, Dashboard) spread effort before one use case is proven. Cut them until one use case works.
5. I said Android TV has no first-party equivalent. That came from limited reading and needs checking.
6. I had no real user evidence at all. Everything so far is reasoning and fake-camera tests.

### Built in cycle 1
Replay of the last 8 to 15 seconds, slow motion, guide lines, all controlled from the phone. **Replay is off by default**, held in memory only, never saved or uploaded, and erased when turned off or when the phone disconnects.

---

## Cycle 2: What is wrong with cycle 1?

1. **You cannot tap a phone in the middle of a set.** The replay button is useless for the exact person it is for.
2. The button said "last 10 s" but plays 8 to 15 seconds. Inaccurate.
3. Playback may flash between pieces on real TVs. I cannot see that without a real TV.
4. Still no real user.

### Built in cycle 2
**Auto replay.** The TV compares tiny greyscale copies of the picture ten times a second. After you have been moving for a moment and then hold still for 2 seconds, it replays your last set. It will not re-fire while you watch. Sensitivity: Low, Medium, High. The label now says "~10 s".

### Found while testing cycle 2
The motion thresholds are **guesses**. On the fake camera, constant motion scored only 1.8, below the Medium "still" threshold of 2. Real footage will differ. The TV stats now show a live **motion** number whenever Auto replay is on, so you can tune the thresholds on a real TV.

---

## Still unproven (riskiest first)

1. Will people who practise a physical skill use this more than once? **No user has tried it.**
2. Does Auto replay fire at the right moments on real footage?
3. Does recording for replay work in real TV browsers? (MediaRecorder support varies.)
4. Why Reflection and not DelayCam? Candidate answers, each to be tested:
   - Nothing to install on the phone (scan and go).
   - Hands-free auto replay (built).
   - A real Android TV and Google TV app.
   - Hindi and Gujarati.
   - Side by side with a reference video, so you copy a coach or tutorial while seeing yourself. **Not built.**

## Next cycle: recommendation

Do **not** build more yet. Talk to five people first. It is the cheapest and most informative step.

**Who:** five people in Surat who practise a physical skill weekly (dance, gym, yoga, martial arts, acting).

**Ask, in this order:**
1. The last time you practised, how did you check your form?
2. When you wanted to see yourself, what did you do?
3. Have you tried a video-delay or replay app? What annoyed you?
4. (Show the prototype for 5 minutes.) What would make you use this every week?
5. If it disappeared tomorrow, how would you feel: very disappointed, somewhat, or not?

**Then decide:** if three or more would be very disappointed, tune Auto replay on real footage and build the side-by-side reference video. If fewer than two, change the target user before writing more code.

## About the mission

"Improve the world" is earned by evidence, not claimed up front. The honest near-term mission is: give anyone with a phone and a TV a coach's eye. The pilot numbers decide whether that can grow into something bigger.
