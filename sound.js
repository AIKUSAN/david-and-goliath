/* Sound is off until the reader asks for it. Each scene has its music and the sound of its own clip: the place, which goes on
   while you read, and single moments tied to their frame. The music is one theme told nine ways: every piece follows the same clock and all but the
   last share one tempo, so one can melt into the next at any speed of scrolling. The song is slower, to go with the clapping in its clip. What each scene plays is written in clips.js. */
{
const button = document.querySelector('#sound-switch'), { beds, swell, hits, music, hush, loop, bars } = window.CLIPS.sound, ringing = new Set();
let ctx, out, tune, on = false, begun = 0, playing = {}, past = null, store = {};
const load = (f) => (store[f] ||= fetch(`sound/${f}.mp3`).then((r) => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); }).then((b) => ctx.decodeAudioData(b)).catch((e) => { setTimeout(() => { delete store[f]; }, 15000); throw e; }));      /* a file that failed is asked for again, but not at once */
const line = (rows, p) => { let i = rows.findIndex((r) => r[0] > p); if (i < 0) return rows.at(-1)[1]; if (!i) return rows[0][1]; const [a, b] = [rows[i - 1], rows[i]]; return a[1] + (b[1] - a[1]) * (p - a[0]) / (b[0] - a[0]); };

async function turn(to) {
  if (!ctx) {
    ctx = new (window.AudioContext || window.webkitAudioContext)(); out = ctx.createGain(); out.gain.value = 0;
    const lid = ctx.createDynamicsCompressor(); lid.threshold.value = -8; lid.ratio.value = 6; lid.attack.value = 0.004; lid.release.value = 0.25; out.connect(lid).connect(ctx.destination);
    tune = ctx.createGain(); tune.connect(out);
  }
  on = to; button.setAttribute('aria-pressed', on); await ctx.resume().catch(() => {}); begun ||= ctx.currentTime;
  out.gain.setTargetAtTime(on ? 1 : 0, ctx.currentTime, on ? 0.5 : 0.12);
  if (on) for (const f of new Set(Object.values(hits).flat().map((h) => h[1]))) load(f).catch(() => {});
}
button.addEventListener('click', () => turn(!on));
document.addEventListener('visibilitychange', () => { if (ctx) (document.hidden || !on ? ctx.suspend() : ctx.resume()).catch(() => {}); });

async function start(file) {
  if (playing[file]) return; const g = playing[file] = { level: 0, idle: 0 }, long = loop[file] || bars;
  try {
    const buf = await load(file), src = g.src = ctx.createBufferSource(); if (playing[file] !== g) return;
    g.node = ctx.createGain(); g.node.gain.value = 0;
    /* an mp3 has a little silence at both ends, so the files run half a second over at each end: loop inside that */
    src.buffer = buf; src.loop = true; src.loopStart = 0.1; src.loopEnd = 0.1 + long; src.connect(g.node).connect(file.startsWith('music') ? tune : out);
    src.start(0, 0.1 + (ctx.currentTime - begun) % long);
  } catch { delete playing[file]; }
}
async function hit(file, level, back) {
  try {
    const asked = performance.now(), buf = await load(file), t = ctx.currentTime; if (performance.now() - asked > 150) return;      /* too late for its frame: better none */
    const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = buf; g.gain.value = level; s.connect(g).connect(out);
    if (back !== undefined) {      /* a great moment: what rings stops, the music steps back and returns */
      for (const r of ringing) r.gain.setTargetAtTime(0, t, 0.03);
      tune.gain.cancelScheduledValues(t); tune.gain.setTargetAtTime(back, t, 0.05); tune.gain.setTargetAtTime(1, t + buf.duration * 0.7, 0.6);
    }
    ringing.add(g); s.onended = () => ringing.delete(g); s.start();
  } catch { /* a missing sound is only silence */ }
}

window.storySound = {
  turn,
  /* the scene in view, the frame of its clip; while two scenes change over, the second one (b) and how far it has come (t); away: 1 when the story has left the screen */
  at(scenes, i, frame, b, t, away = 0) {
    if (!on) { past = { i, frame }; return; }
    const want = {}, now = performance.now();
    const add = (s, k) => {
      const id = s?.el.id, near = Math.sqrt(k) * (1 - away); if (!id) return;
      const f0 = s === scenes[i] ? frame : scenes.indexOf(s) < i ? s.frames.at(-1)[1] : s.frames[0][1], by = (rows) => (rows[id] ? line(rows[id], f0) : 1);
      const [f, v] = beds[id] || []; if (f) want[f] = (want[f] || 0) + v * near * by(swell);
      const [n, u] = music[id] || []; if (n) want[n] = (want[n] || 0) + u * near * by(hush);
    };
    if (b) { const j = scenes.indexOf(b); add(scenes[j - 1], 1 - t); add(b, t); } else add(scenes[i], 1);
    for (const f in want) if (want[f] > 0.002) start(f);
    for (const f in playing) {
      const g = playing[f], v = want[f] || 0; if (!g.node) continue;
      if (Math.abs(v - g.level) > 0.004 || (!v && g.level)) { g.node.gain.setTargetAtTime(v, ctx.currentTime, v < g.level ? 0.18 : 0.35); g.level = v; }
      if (v > 0.002) g.idle = now; else if (now - g.idle > 12000) { g.src.stop(); delete playing[f]; delete store[f]; }      /* decoded sound is large: keep only what is near */
    }
    if (past?.i !== i && music[scenes[i + 1]?.el.id]) load(music[scenes[i + 1].el.id][0]).catch(() => {});
    if (past && past.i === i && frame > past.frame && frame - past.frame < 40) for (const [f, ...h] of hits[scenes[i].el.id] || []) if (past.frame < f && frame >= f) hit(...h);
    past = { i, frame };
  },
  get on() { return on; }, get playing() { return Object.fromEntries(Object.entries(playing).map(([k, g]) => [k, +g.level.toFixed(3)])); }, get graph() { return { ctx, out }; },
};
}
