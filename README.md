# Drone

A shruti-box style drone. Pick a key, mix in whichever voices you want, and play along.

**Use it:** https://mgilvryallen.github.io/drone/

- **Just intonation:** every voice is a whole-number ratio of the root (fifth 3:2, fourth 4:3, octaves 2:1 and so on), so it rings clean instead of equal-tempered.
- **Presets** to start from: Front Porch, Cross A (for AEAE), Sawmill (modal G), Pipe Drones, Modal E, Om (136.1 Hz), Singing Bowl and Deep Rest. It opens on Front Porch the first time.
- **Save your own presets:** tap **save as preset** and give it a name. Tap one of yours to **rename** or **delete** it.
- **Ten voices**, each with its own level slider: low root, low 4th, root, 4th, 5th, 6th, ♭7th, octave, 9th and 10th. **reset** puts the voices and Mingle back the way the last preset you picked has them (and **reset** under Sound does the same for tone and breath).
- **Mingle:** now and then, a voice strays, and finds its way back, or glides from one voice that's on to another and settles there. Turn it up and the strays come more often and stand out more; down low they're rare and faint.
- **Fine tune** up or down by single cents (±50). The slider catches on A = 432, 435, 440, 442, 443 and 444.
- **The low voices** (low root and low 4th) have their own rounder sound: a run of soft overtones on top, no rasp, mostly kept clear of the reeds' buzz, and a slow drift in tuning so they breathe.
- **Tone** runs from dark to bright (and airier). **Breath** runs from still to shimmering: the reeds beat against each other more.
- **Drone clouds** (`/drone/clouds/`): a drone built from fiddle tunings (cross A, calico, dead man's and more), where each voice is a cloud. Louder voices swell, brighter tones get crisper edges, beating makes a cloud churn, each note's interval above the key tints it, and the key sets the hour of light, round the circle of fifths from noon (C) through evening (A) and moonlight (F#) to dawn.
- The space bar plays and pauses on a keyboard. Open it with a key already set: `mgilvryallen.github.io/drone/#key=A` (Tunes uses this).

## Put it on your phone

- **iPhone:** open the link in Safari, tap Share, then **Add to Home Screen**.
- **Android:** open it in Chrome, tap the menu, then **Install app**.

The screen stays on while it plays. Switch apps or lock your phone and the drone stops, on purpose: put the phone down and listen.

## Sync your presets (optional)

Turn on **Sync** to have your saved presets on your phone and computer. It works the same way as Gas, and the same GitHub token works for both: in Gas, tap **copy token for another device** and paste it into Drone. Your presets go in a private gist on your own GitHub account. In a browser where Gas sync is already on, Drone offers a one-tap **Use Gas's Sync**.

## Make your own copy

Click **Use this template** on GitHub, then **Settings → Pages**, source `main`. Everything is in `index.html`, and the sound recipe is in `buildEngine()`.

Made by [M'Gilvry Allen](https://mgilvryallen.com).
