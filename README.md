# David and Goliath in eight scenes

[![The title page: Goliath with spear and bronze armor faces David, who swings his sling](docs/cover.jpg)](https://aikusan.github.io/david-and-goliath/)

**[Watch it at aikusan.github.io/david-and-goliath](https://aikusan.github.io/david-and-goliath/)**

This page tells the story of David and Goliath in eight painted film clips that you control by scrolling, with verses from 1 Samuel 17 and 18 beside them. Scroll forward or back to move through a clip. Each scene has its own music, and each clip's sound stays in step with its picture. The full passage, 1 Samuel 17:1 to 18:9, follows the scenes.

Choose **Begin with sound** for the full experience. The clips are about 40 MB on a computer and 18 MB on a phone, and load while you watch.

Created by Lorenz Tazan. © 2026, all rights reserved.

![Four of the scenes with their verses: the champion, the fall, the sword, and the robe](docs/scenes.jpg)

## The eight scenes

Each scene pairs one clip with verses quoted word for word from the World English Bible:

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

## How it works

The page uses plain HTML, CSS, and JavaScript, with WebGL for the picture and no framework or libraries.

- **Within a scene,** scrolling selects the clip's frame, the camera position, and the line of text. After the last line, more scrolling takes the clip to its end in full view, where it rests for a moment.
- **Between scenes,** passing the end of a scene starts the change to the next one. The change runs on its own for a little over a second, so a mouse wheel can't make it stutter or leave it halfway. Scrolling back reverses it.
- **The music** is nine pieces, one for the title page and one for each scene. Six of them play the same tune in different settings. They run on one clock, so one can fade into the next at any point.
- **The clip sounds,** such as the stone striking, are tied to frames. Each one plays when you scroll forward past its frame. A long jump skips it.
- **Without motion:** if you've asked your device for reduced motion, or the browser has no WebGL or JavaScript, the page shows still pictures with all the verses instead.

The timing is set by four numbers at the top of `live()` in `story.js`: `LEAD`, `TAIL`, `REST`, and `CHANGE`.

The page has been tested in Chrome and WebKit, the engine that Safari uses. It hasn't been tested in Firefox or on a real iPhone.

## Notes for the author

These notes are for working on the project. The [license](#license) doesn't allow others to copy or change it.

### Run it locally

You need Python 3. There is nothing else to install, and watching requires no build step.

1. In the project folder, start a small web server. The page must be served rather than opened as a file, because the browser fetches the clips:

   ```bash
   python3 -m http.server 8745
   ```

2. Open <http://localhost:8745>. A sling whirls while the first pictures load, then the title page appears.

### Change it

To change the words or the page layout, edit `page.html`, `scenes.json`, `passage.txt`, or the texts in `build.py`, not `index.html`. Then regenerate `index.html`:

```bash
python3 build.py
```

The script stops if any verse shown in a scene doesn't match `passage.txt` word for word. Run it after replacing a clip too, because it also records the clip sizes that the loading display uses.

These are the files and folders:

| File | What it does |
|---|---|
| `index.html` | The page, written by `build.py` |
| `page.html` | The frame of the page: splash, credits, footer |
| `scenes.json` | The scenes and the verses each one shows |
| `passage.txt` | The full Bible text, one verse to a line |
| `style.css` | The look of the page |
| `build.py` | Writes `index.html` and checks the verses. Also holds the title page and the headings and picture descriptions of the full passage |
| `clips.js` | For each scene: which frame shows at which point, the camera, and every sound cue |
| `story.js` | Scrolling, clip loading, and drawing |
| `sound.js` | Music and sound, off until the reader asks for it |
| `splash.js` | The whirling sling while the page loads |
| `clips/` | Each clip twice: `wide` for computers, `tall` (square) for phones |
| `stills/`, `plates/` | Pictures shown before a clip arrives, and the paintings beside the passage |
| `sound/` | `music-*` is the score, `own-*` is cut from the clips' own sound |
| `making/` | The scripts that made the music and cut the sound |
| `LICENSE`, `THIRD-PARTY.txt` | The copyright notice, and the license of the borrowed code |
| `docs/` | The pictures in this README. `cover.jpg` is also the link preview |

### Make the music and sound again

You only need this to change them, because the finished files are in `sound/`. The scripts need Python with `numpy`, `scipy`, and `soundfile`, plus `ffmpeg` and [earshot](https://github.com/Leonxlnx/earshot). Install earshot from GitHub, because the package with that name on PyPI is a different project:

```bash
pip install "earshot @ git+https://github.com/Leonxlnx/earshot"
```

Then make the music or the clip sound:

- **Music:** in `making/`, create a folder `n` and run `python3 notes.py 0/1` for the single notes. Then run `python3 score.py song`, or another scene in place of `song`: `cover`, `brook`, `champion`, `stone`, `fall`, `sword`, `tent`, or `robe`. The script writes `m-song.mp3`, which goes to `sound/music-song.mp3`.
- **Clip sound:** `own.py` reads the sound of the original clips from the same folder, as `brook.wav`, `valley.wav`, `throw.wav`, `collapse.wav`, `sword.wav`, `tent.wav`, `colonnade.wav`, and `path.wav` (48 kHz, stereo). Then run `python3 own.py ../sound`. The clips in `clips/` have no sound, and the originals aren't in this repository.

## Where the pictures differ from the text

The words are exact, but the pictures take some liberties:

- The stone hits the side of the helmet, not the forehead.
- Goliath's shield bearer stands behind him; in the text he goes in front.
- David's staff lies on the ground at the brook, and he faces Goliath without it.
- David lifts the sword to the sky, which the text doesn't mention.
- Jonathan still wears his armor in the robe scene.
- Saul isn't in the song scene.

Five parts of the story have no clip: the lion, the two armies, Eliab, Saul's armor, and "Whose son are you?". Prompts for them are in [missing-scenes-prompts.md](missing-scenes-prompts.md).

## Sources

- **Words:** World English Bible, in the public domain.
- **Pictures and their sound:** made with an AI video tool.
- **Music:** written and played by computer for this page.
- **Noise in the splash:** two functions in `splash.js` are adapted from "Noise - value - 3D" by Inigo Quilez, under [its own license](THIRD-PARTY.txt).
- **Lettering:** the IM Fell and Alegreya families, loaded from Google Fonts under their own open licenses.

## License

© 2026 Lorenz Tazan. All rights reserved. You may watch the website and share its link. You may not copy, change, publish, or sell the code, the design, the music, or the arrangement of the piece without written permission. See [LICENSE](LICENSE).

The notice doesn't cover the AI-made film clips on their own, the Bible text, or the borrowed code listed in [THIRD-PARTY.txt](THIRD-PARTY.txt).
