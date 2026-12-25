# David and Goliath in eight scenes

A page you scroll through. Scrolling moves eight painted film clips forwards and backwards, with verses from 1 Samuel 17 and 18 beside them, music for every scene, and the sound of the clips tied to the picture. The whole passage, 17:1 to 18:9, follows at the end.

Created by Lorenz Tazan.

## Watch it on your computer

The page has to be served, not opened as a file, because the browser fetches the clips. In this folder:

```bash
python3 -m http.server 8745
```

Then open <http://localhost:8745>. There is nothing to install and no build step for watching. The lettering comes from Google Fonts; without a connection the page falls back to other fonts.

## The eight scenes

| Scene | Clip | 1 Samuel |
|---|---|---|
| The brook | `brook` | 17:4, 10, 16, 32, 40 |
| The champion | `valley` | 17:42, 43, 45, 47 |
| The stone | `throw` | 17:48, 49 |
| The fall | `collapse` | 17:49, 50 |
| The sword | `sword` | 17:51–52 |
| The tent | `tent` | 17:54, 58 |
| The robe | `colonnade` | 18:1, 4 |
| The song | `path` | 18:6, 7, 9 |

Five parts of the story have no clip yet. Prompts for them are in [missing-scenes-prompts.md](missing-scenes-prompts.md).

## How the scrolling works

Within a scene, scrolling picks the frame of the clip, the camera and the line of text. After the last line the clip plays to its end in full view and rests for a moment.

Passing the end of a scene sets off the change to the next one. The change plays by itself in a little over a second, so a mouse wheel cannot make it stutter or leave it halfway; going back turns it round. The lengths are the four numbers at the top of `live()` in `story.js`: `LEAD`, `TAIL`, `REST` and `CHANGE`.

## Files

| File | What it does |
|---|---|
| `index.html` | The page. Written by `build.py`: change the files below, not this one. |
| `page.html` | The frame of the page: opening, credits, footer. |
| `scenes.json` | The scenes and the verses each one shows. |
| `passage.txt` | The full Bible text, one verse to a line. |
| `style.css` | The look of the page. |
| `build.py` | Writes `index.html` and the clip sizes in `clips.js`, and stops if any verse shown in a scene is not word for word. |
| `clips.js` | For each scene: which frame shows at which point, the camera, and every sound cue. |
| `story.js` | Scrolling, clip loading and drawing (WebGL). |
| `sound.js` | Music and sound, off until the reader asks for it. |
| `splash.js` | The whirling sling while the page loads. |
| `clips/` | Each clip twice: `wide` for computers, `tall` (square) for phones. |
| `stills/`, `plates/` | Pictures shown before a clip arrives, and the paintings beside the passage. |
| `sound/` | `music-*` is the score, `own-*` is cut from the clips' own sound. |
| `making/` | The scripts that made the music and cut the sound. |

After changing `page.html`, `scenes.json`, `passage.txt` or a clip:

```bash
python3 build.py
```

## Making the music and sound again

Only needed to change them; the finished files are in `sound/`. The scripts need Python with `numpy`, `scipy` and `soundfile`, plus `ffmpeg` and [earshot](https://github.com/Leonxlnx/earshot).

- **Music:** in `making/`, create a folder `n`, run `python3 notes.py 0/1` for the single notes, then `python3 score.py song` (or `cover`, `brook`, `champion`, `stone`, `fall`, `sword`, `tent`, `robe`). It writes `m-song.mp3`, which goes to `sound/music-song.mp3`.
- **Clip sound:** `own.py` reads the sound of the original clips as `brook.wav`, `valley.wav`, `throw.wav`, `collapse.wav`, `sword.wav`, `tent.wav`, `colonnade.wav` and `path.wav` (48 kHz, stereo) beside it. Then run `python3 own.py ../sound`. The clips in `clips/` have no sound; the originals are not in this repository.

## Where the pictures differ from the text

- The stone hits the side of the helmet, not the forehead.
- Goliath's shield bearer stands behind him; in the text he goes in front.
- David's staff lies on the ground at the brook, and he faces Goliath without it.
- David lifts the sword to the sky, which the text does not mention.
- Jonathan still wears his armour in the robe scene.
- Saul is not in the song scene.

## Sources

- **Words:** World English Bible, public domain.
- **Pictures and their sound:** made with an AI video tool.
- **Music:** written and played by computer for this page.
