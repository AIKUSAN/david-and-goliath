/* What the page needs to know about each clip. Positions are parts of the picture's width and height (0 to 1).
   Places in a scene are counted in lines of text: 2.5 is halfway through the third line, -1 the scene's start, 99 its end.
   frames: [place, frame of the clip]  the clip can run fast where nobody stops to read. After the last line it plays to its end in full view and rests. Only then does the next scene come
   wide:   [place, zoom, centre x, centre y]  the camera beside a column of text
   track:  [frame, centre x]  where to look when the screen shows only part of the width */
window.CLIPS = {
  fps: 48,
  scenes: {
    cover: { still: true, frames: [[0, 0]], wide: [[-1, 1.05, .4, .5], [99, 1.12, .4, .47]], track: [[0, .52]] },
    brook: {
      low: .85,
      frames: [[-1, 12], [1, 15], [1.9, 20], [2.1, 34], [3, 38], [4, 46], [4.9, 74], [99, 95]],   /* 22 to 32 is a blur: pass it quickly */
      wide: [[-1, 1, .41, .5], [.8, 1, .41, .5], [2, 1.12, .40, .5], [4.6, 1.2, .42, .52], [99, 1.1, .42, .5]],
      track: [[0, .52], [95, .55]],
    },
    valley: {                                          /* the sling is broken in frames 0 to 7 and falls apart at 74 */
      frames: [[-1, 8], [0, 14], [1.99, 44], [2.5, 52], [99, 73]],
      wide: [[-1, 1, .46, .5], [.05, 1.08, .40, .46], [.55, 1.62, .27, .31], [1.8, 1.56, .275, .32], [2.35, 1, .41, .5], [99, 1.02, .43, .5]],
      track: [[0, .51], [95, .51]],
    },
    throw: {
      frames: [[-1, 0], [0, 2], [.99, 9], [1.9, 22], [1.999, 26], [2, 57], [2.3, 66], [99, 94]],
      wide: [[-1, 1, .55, .5], [1.5, 1, .57, .5], [2, 1, .63, .5], [2.6, 1, .6, .5], [99, 1.05, .56, .5]],
      track: [[0, .5], [12, .51], [24, .56], [36, .66], [48, .65], [60, .58], [72, .52], [95, .49]],
    },
    collapse: {                                        /* frames 10 to 55 are the crash: quick, and no words to stop at */
      frames: [[-1, 0], [.99, 9], [1.06, 57], [1.95, 84], [99, 95]],
      wide: [[-1, 1, .42, .5], [.9, 1, .40, .5], [99, 1.03, .42, .5]],
      track: [[0, .5], [48, .51], [95, .52]],
    },
    sword: { frames: [[-1, 0], [99, 95]], wide: [[-1, 1, .6, .5], [99, 1, .62, .5]], track: [[0, .5], [95, .52]] },
    tent: { frames: [[-1, 0], [99, 95]], wide: [[-1, 1, .61, .5], [99, 1.04, .61, .5]], track: [[0, .47], [95, .47]] },
    colonnade: { frames: [[-1, 0], [99, 95]], wide: [[-1, 1, .59, .5], [99, 1.04, .58, .48]], track: [[0, .5], [95, .47]] },
    path: { frames: [[-1, 0], [99, 91]], wide: [[-1, 1, .5, .5], [2, 1, .5, .5], [99, 1.12, .48, .44]], track: [[0, .47], [95, .47]], dim: [[2, 1], [2.9, .62]] },
  },
  bytes: { 'brook-tall': 2624610, 'brook-wide': 6098691, 'collapse-tall': 2260594, 'collapse-wide': 5433389, 'colonnade-tall': 2422263, 'colonnade-wide': 4900846, 'path-tall': 3113668, 'path-wide': 5531059, 'sword-tall': 1736508, 'sword-wide': 4061314, 'tent-tall': 2014006, 'tent-wide': 4523896, 'throw-tall': 1446928, 'throw-wide': 3369634, 'valley-tall': 2743889, 'valley-wide': 5578805 },
  sound: {
    /* scene: [file, level] */
    music: { cover: ['music-cover', .9], brook: ['music-brook', .95], champion: ['music-champion', .8], stone: ['music-stone', .85], fall: ['music-fall', .9],
      sword: ['music-sword', .75], tent: ['music-tent', .95], robe: ['music-robe', .95], song: ['music-song', .75] },
    /* the sound of the clips themselves: the place goes on for as long as you stay, single moments belong to a frame */
    beds: { cover: ['own-valley', .8], brook: ['own-brook', 1.1], champion: ['own-valley', 1.3], stone: ['own-valley', 1.2], fall: ['own-valley', 1.1], sword: ['own-sword', 1.2], tent: ['own-tent', 1.3], robe: ['own-robe', 1.8], song: ['own-song', 1] },
    /* [frame, level]: the place swells where it does in the clip */
    swell: { brook: [[12, .6], [64, 1], [95, .7]], champion: [[8, .7], [24, .9], [48, 1], [73, .8]], stone: [[0, .6], [26, .5], [57, 1], [94, .8]], sword: [[0, .3], [16, .45], [28, .8], [36, 1], [56, .75], [72, .7], [90, 1]],
      robe: [[0, .6], [24, .7], [40, 1], [56, .85], [95, .8]], song: [[0, .5], [16, .85], [40, 1], [91, 1]] },
    /* [frame, file, level, how far the music steps back for it] */
    hits: { brook: [[63, 'own-drop1', .5], [85, 'own-drop2', .55]], stone: [[15, 'own-swing', .9, .6], [27, 'own-whistle', .9], [56, 'own-strike', 1, .2]],
      sword: [[41, 'own-ring', .35]],
      fall: [[10, 'own-crash', .95, .35], [58.5, 'own-rubble1', .6], [70.5, 'own-rubble2', .6], [79, 'own-rubble3', .6], [88.5, 'own-rubble4', .6]] },
    /* the music holds its breath while the stone is in the air: [frame, level] */
    hush: { stone: [[0, 1], [10, 1], [24, .2], [57, 0], [66, 0], [94, .5]] },
    /* seconds. The music is 8 bars of 4 at 72 beats a minute. The song is slower, so that the crowd in the clip claps on its beat: 64 claps to the tune, 24 to the crowd */
    loop: { 'own-valley': 16, 'own-brook': 16, 'own-sword': 16, 'own-tent': 16, 'own-robe': 16, 'own-song': 24 * 8 / 15, 'music-song': 64 * 8 / 15 }, bars: 80 / 3,
  },
};
