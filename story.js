/* Eight clips, one scroll. The page is complete without this file: each scene is then a still picture with its verses.
   With it, the scenes share one stage: scrolling picks the frame, the camera and the line of text. */
{
const $ = (s, el = document) => el.querySelector(s), $$ = (s, el = document) => [...el.querySelectorAll(s)];
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), mix = (a, b, t) => a + (b - a) * t;
const ease = (t) => { t = clamp(t); return t * t * (3 - 2 * t); };
/* value of a row of [position, ...numbers] at p: eased between rows for the camera, straight for frames */
const along = (rows, p, f = (t) => t) => {
  let i = rows.findIndex((r) => r[0] > p);
  if (i < 0) return rows.at(-1).slice(1);
  if (i === 0) return rows[0].slice(1);
  const a = rows[i - 1], b = rows[i], t = f((p - a[0]) / (b[0] - a[0]));
  return a.slice(1).map((v, k) => mix(v, b[k + 1], t));
};

const root = document.documentElement, story = $('#story'), stage = $('.stage'), canvas = $('.stage canvas'), still = matchMedia('(prefers-reduced-motion: reduce)');
const gl = still.matches ? null : canvas.getContext('webgl', { alpha: false, antialias: false, powerPreference: 'high-performance' });
if (gl) try { live(); } catch (e) { console.error(e); calm(); } else calm();

function calm() { root.className = ''; story.style.height = ''; $$('.beat, .beat span').forEach((e) => e.removeAttribute('style')); }

function live() {
  const FPS = window.CLIPS.fps, SHAPE = 16 / 9;
  /* in screens: what comes before the first line of a scene, what follows its last, and how much of that the finished clip rests. In seconds: one scene giving way to the next */
  const LEAD = 0.5, TAIL = 0.9, REST = 0.3, CHANGE = 1.15;
  /* ---------- the timeline, in screens, read from the page itself ---------- */
  let at = 0;
  const scenes = $$('.scene').map((el, i) => {
    const s = { el, i, name: el.dataset.clip, start: at, ...window.CLIPS.scenes[el.dataset.clip] };
    let p = i ? LEAD : 0;
    s.beats = $$('.beat', el).map((b, k) => {
      p += +(b.dataset.gap || 0);
      const from = p, to = p += +(b.dataset.hold || 1);
      return { el: b, from, to, steps: $$('span', b), first: !i && !k };
    });
    s.len = p + (el.dataset.end ? +el.dataset.end : i ? TAIL : 0.25);
    s.img = $('img', el);
    /* clips.js gives places as beats: 2.5 is halfway through the third line of text, -1 the start of the scene, 99 its end. A clip is over a little before that, so that it comes to rest in full view */
    const place = (k, rest) => (k < 0 ? 0 : k >= s.beats.length ? s.len - rest : mix(s.beats[k | 0].from, s.beats[k | 0].to, k % 1));
    for (const row of ['frames', 'wide', 'dim']) if (s[row]) s[row] = s[row].map(([k, ...v]) => [place(k, row === 'frames' ? REST : 0), ...v]);
    at += s.len;
    return s;
  });
  const total = at, links = $$('.route a');
  root.classList.add('live');
  story.style.height = `calc(${total + 1} * 100svh)`;
  scenes.at(-1).last = true;

  /* ---------- the picture ---------- */
  const sh = (type, src) => { const o = gl.createShader(type); gl.shaderSource(o, src); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); return o; };
  const prog = gl.createProgram();
  gl.attachShader(prog, sh(gl.VERTEX_SHADER, 'attribute vec2 p;varying vec2 u;void main(){u=vec2(p.x,-p.y)*.5+.5;gl_Position=vec4(p,0.,1.);}'));
  gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, `precision highp float;
varying vec2 u; uniform sampler2D A, B, N, A0, B0; uniform vec4 ra, rb; uniform float m, T, shape, dim, ka, kb;
float dust(vec2 p){ return texture2D(N,p).r*.55 + texture2D(N,p*2.3+.37).g*.3 + texture2D(N,p*5.1+.71).b*.15; }
/* r = centre and half-size of the part of the clip in view. Past its edge the picture is mirrored, and the text shade covers that. */
vec2 view(vec4 r, vec2 q){ vec2 p = abs(r.xy + (q-.5)*2.*r.zw); return 1.-abs(1.-p); }
/* the frame before melts into this one, so a clip that is scrolled slowly does not step */
vec3 one(vec2 p){ vec3 c = texture2D(A,p).rgb; return ka < 1. ? mix(texture2D(A0,p).rgb, c, ka) : c; }
vec3 two(vec2 p){ vec3 c = texture2D(B,p).rgb; return kb < 1. ? mix(texture2D(B0,p).rgb, c, kb) : c; }
float mote(vec2 p, float s){ vec2 g = floor(p), f = fract(p)-.5; vec4 h = texture2D(N,(g+.5)/64.);
  vec2 o = (h.rg-.5)*.7 + .12*vec2(sin(T*.5+h.b*40.),cos(T*.37+h.r*40.));
  return step(.62,h.a) * smoothstep(s,0.,length(f-o)) * (.5+.5*sin(T*(.4+h.g)+h.b*30.)); }
void main(){
  vec2 q = u, w = vec2(u.x*shape,u.y);
  float turn = sin(m*3.14159);
  vec2 drift = vec2(T*.004,-T*.003) + vec2(m*.05,0.);
  float d = dust(w*.045 + drift), fine = dust(w*.15 - drift);          /* broad banks, then the grain in them */
  vec2 push = (vec2(d,fine)-.5)*.05*turn;
  vec3 c = one(view(ra,q+push));
  if (m > 0.) {
    float n = (d-.5)*1.5+.5 + (.5-q.y)*.25, k = mix(-.45,1.45,m);
    float s = smoothstep(k-.42,k+.42,n);
    c = mix(two(view(rb,q-push)), c, s);
    /* the change of picture happens inside a cloud of the valley's own dust */
    float cloud = clamp(pow(turn,1.4)*(.62+.9*(d-.35)+.5*(fine-.5)),0.,.94);
    c = mix(c, mix(vec3(.30,.20,.12),vec3(.74,.58,.40),clamp(.15+1.1*(fine*.5+d*.5)-.35*q.y,0.,1.)), cloud);
  }
  vec2 a = w*vec2(9.,9.)+vec2(-T*.10,T*.05), b = w*17.+vec2(-T*.17,T*.03);
  c += vec3(1.,.82,.52)*(mote(a,.045)*.55 + mote(b,.05)*.3)*(.35+c.r);
  gl_FragColor = vec4(c*dim,1.);
}`));
  gl.linkProgram(prog); if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
  gl.useProgram(prog);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.bindAttribLocation(prog, 0, 'p'); gl.vertexAttribPointer(gl.getAttribLocation(prog, 'p'), 2, gl.FLOAT, false, 0, 0);
  const U = Object.fromEntries(['A', 'B', 'N', 'A0', 'B0', 'ra', 'rb', 'm', 'T', 'shape', 'dim', 'ka', 'kb'].map((n) => [n, gl.getUniformLocation(prog, n)]));
  const texture = (unit, wrap) => { const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t);
    for (const [k, v] of [[gl.TEXTURE_WRAP_S, wrap], [gl.TEXTURE_WRAP_T, wrap], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, k, v); return t; };
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  texture(2, gl.REPEAT); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 64, 64, 0, gl.RGBA, gl.UNSIGNED_BYTE, Uint8Array.from({ length: 16384 }, () => rnd() * 256));
  gl.uniform1i(U.A, 0); gl.uniform1i(U.B, 1); gl.uniform1i(U.N, 2); gl.uniform1i(U.A0, 3); gl.uniform1i(U.B0, 4);
  const blank = () => gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, 1, 1, 0, gl.RGB, gl.UNSIGNED_BYTE, new Uint8Array([23, 16, 11]));
  for (const s of scenes) for (const k of ['tex', 'was']) { s[k] = texture(0, gl.CLAMP_TO_EDGE); blank(); }
  /* the page's own dark brown: the opening picture rises out of it */
  const bare = { tex: texture(0, gl.CLAMP_TO_EDGE) }; bare.was = bare.tex; blank();
  const upload = (s, src, n) => {        /* n: which frame of the file this is */
    const step = Math.abs(n - s.n), now = performance.now();
    if (step !== 0) { [s.tex, s.was] = [s.was, s.tex]; s.span = step < 4 ? Math.min(140, now - s.since) : 0; s.since = now; s.n = n; }
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, s.tex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, src); s.shape = (src.videoWidth || src.naturalWidth) / (src.videoHeight || src.naturalHeight); dirty = true;
  };
  const melt = (s, now) => { const k = s.span ? clamp((now - s.since) / s.span) : 1; if (k < 1) dirty = true; return k; };
  /* the browser may take the drawing surface away: then the plain page takes over, at the same scene */
  canvas.addEventListener('webglcontextlost', () => { stopped = true; ride++; if (window.storySound?.on) window.storySound.turn(false); calm(); if (here) scenes[here].el.scrollIntoView(); });

  /* ---------- the clips: fetched whole, so a seek never waits for the network ---------- */
  let dirty = true, stopped = false, tall = false, here = 0;
  const load = $('.load');
  const fetchClip = async (s) => {
    const set = tall ? 'tall' : 'wide';
    if (s.blobs?.[set] || s.busy === set) return;
    s.busy = set;
    try {
      const r = await fetch(`clips/${s.name}-${set}.mp4`); if (!r.ok) throw new Error(r.status);
      const size = window.CLIPS.bytes[`${s.name}-${set}`], parts = []; let got = 0;
      for (const rd = r.body.getReader(); ;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); got += value.length; s.got = Math.min(0.99, got / size); told(); }
      (s.blobs ||= {})[set] = URL.createObjectURL(new Blob(parts, { type: 'video/mp4' }));
    } catch (e) { s.failed = (s.failed || 0) + 1; console.warn('clip', s.name, e.message); s.got = null; told(); await new Promise((r) => setTimeout(r, 2500 * s.failed)); }
    s.busy = null; s.got = null; told();
  };
  const told = () => { const s = scenes[here], on = s.got != null && !s.video?.ready; load.hidden = !on; if (on) load.textContent = `Loading the moving picture, ${Math.round(s.got * 100)}%`; };
  let pump = false;
  const fetchNext = async () => {      /* the scene in view first, then onward, then back */
    if (pump) return; pump = true;
    for (;;) {
      const set = tall ? 'tall' : 'wide', s = [...scenes.slice(here), ...scenes.slice(0, here).reverse()].find((x) => !x.still && !x.blobs?.[set] && (x.failed || 0) < 3);
      if (!s) break; await fetchClip(s); attach();
    }
    pump = false;
  };
  addEventListener('online', () => { scenes.forEach((s) => { s.failed = 0; }); fetchNext(); });
  const wake = (v) => v?.play?.().then(() => v.pause()).catch(() => {}).then(() => { v.asked = null; });      /* an iPhone shows no frame of a clip that was never played */
  function attach() {                  /* only the scene in view and its neighbours hold a decoder */
    for (const s of scenes) {
      const src = s.blobs?.[tall ? 'tall' : 'wide'], near = Math.abs(s.i - here) < 2;
      if (s.video && (!near || s.video.from !== src)) { s.video.removeAttribute('src'); s.video.load(); s.video = null; s.span = 0; s.n = NaN; gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, s.was); blank(); }
      if (near && src && !s.video) {
        const v = s.video = document.createElement('video');
        Object.assign(v, { muted: true, playsInline: true, preload: 'auto', from: src });
        const shown = (_, frame) => { if (s.video === v && v.readyState > 1 && (!v.seeking || (frame && v.ready))) { v.ready = true; upload(s, v, frame ? Math.round(frame.mediaTime * FPS) : Math.floor(v.currentTime * FPS)); told(); } };
        /* wait for a frame that is really there: asked for its first picture too early, Safari holds the whole page for a second */
        const next = () => (v.requestVideoFrameCallback ? (v.requestVideoFrameCallback(shown), setTimeout(shown, v.ready ? 40 : 1500)) : shown());
        v.addEventListener('seeked', next); v.addEventListener('loadeddata', next);
        v.addEventListener('loadedmetadata', () => ask(v, frameOf(s, s.spot ?? (s.i < here ? s.len : 0))));      /* open at the frame that is wanted, not at the first */
        v.src = src; wake(v);
      }
    }
  }
  /* the middle of a frame of the file, which holds one more between every two. Each is asked for once: at the end of a clip a browser may answer with another time than the one it was given */
  const ask = (v, frame) => { const t = (Math.min(Math.round(frame * FPS / 24), Math.round(v.duration * FPS) - 1) + 0.5) / FPS; if (t !== v.asked) v.currentTime = v.asked = t; };
  const seek = (s, frame) => {
    const v = s.video; if (v && v.readyState > 0 && !v.seeking && v.paused) ask(v, frame);
  };
  for (const s of scenes) { const put = () => { if (!s.video?.ready) upload(s, s.img); }; s.img.complete && s.img.naturalWidth ? put() : s.img.addEventListener('load', put, { once: true }); s.img.loading = 'eager'; }

  /* ---------- drawing one position ---------- */
  let unit = 1, box = 1, beside = false, cur = null, pull = 0, last = 0, tick = 0, left = false;
  function size() {
    if (stopped) return;
    const was = unit; unit = stage.clientHeight || 1; if (cur !== null && unit !== was) scrollTo(0, story.offsetTop + cur * unit);      /* turned or resized: stay at the same moment */
    const w = canvas.clientWidth, h = canvas.clientHeight, k = Math.min(devicePixelRatio || 1, 2, 1920 / (w || 1));
    canvas.width = Math.round(w * k); canvas.height = Math.round(h * k); gl.viewport(0, 0, canvas.width, canvas.height);
    box = w / h || 1; beside = getComputedStyle(stage).getPropertyValue('--beside').trim() === '1';
    const t = !beside && box < 1.25;      /* beside a column of text the wide picture is needed: it has the room */ if (t !== tall) { tall = t; scenes.forEach((s) => { s.failed = 0; }); }
    dirty = true; attach(); fetchNext();
  }
  const local = (s, p) => p - s.start;
  const frameOf = (s, l) => along(s.frames, l)[0];           /* a frame of the clip as it was delivered, 24 a second */
  function aim(s, l, extra) {
    const f = frameOf(s, l), sh = s.shape || SHAPE; let [z, cx, cy] = [1, 0.5, 0.5];
    if (beside) {                      /* the picture makes room while there is text, and slides back when there is none */
      const first = s.beats[0], end = s.beats.at(-1), room = Math.min(s.i ? ease((l - first.from + 0.3) / 0.5) : 1, s.last ? 1 : ease((end.to + 0.2 - l) / 0.45));
      [z, cx, cy] = along(s.wide, l, ease); cx = mix(0.5, cx, room);
    }
    else if (sh > 1.2) cx = along(s.track, f)[0];
    z *= extra;
    let hw = box > sh ? 0.5 : 0.5 * box / sh, hh = box > sh ? 0.5 * sh / box : 0.5; hw /= z; hh /= z;
    if (!beside) { cx = clamp(cx, hw, 1 - hw); if (sh < 1.2) cy = mix(hh, 1 - hh, s.low || 0); }      /* keep the heads: what a low screen cuts off is ground, except where the hands are low */
    return [cx, clamp(cy, hh, 1 - hh), hw, hh];
  }
  /* One scene gives way to the next in its own time. The reader sets it off by passing the end of a scene, and turns it round by going back,
     but the wheel does not push it along: so it is as smooth as the screen, at any speed of scrolling, and never stops halfway in the dust. */
  let shown = null, pair = null, m = 0, way = 1, due = false;
  function change(i, dt) {
    if (!pair) { if (i === shown) return; pair = i > shown ? [shown, i] : [i, shown]; way = i > shown ? 1 : -1; m = i > shown ? 0 : 1; }
    const known = pair.indexOf(i); way = known === 1 || i > pair[1] ? 1 : known === 0 || i < pair[0] ? -1 : way;
    m = clamp(m + way * dt / CHANGE * (known < 0 ? 3 : 1));      /* the reader is already further on: be quick */
    if (m === (way > 0 ? 1 : 0)) { shown = pair[m]; pair = null; }
  }
  function draw(p, now, dt) {
    const q = clamp(p, 0, total); let i = scenes.findIndex((s) => q < s.start + s.len); if (i < 0) i = scenes.length - 1;
    if (shown === null || (i && !shown && !pair && now < rise)) shown = i;      /* nothing was on the screen yet */
    const up = shown || pair ? 1 : clamp((now - rise) / 2600); if (up === 1) change(i, dt); else if (i) rise -= dt * 5000;
    /* a and b are the two pictures in play, and t runs from 0 to 1 while b takes over from a */
    let a = scenes[pair ? pair[0] : shown], b = pair ? scenes[pair[1]] : null, t = pair ? ease(m) : 0;
    if (up < 1) { b = a; a = bare; t = up; } if (b) dirty = true;
    if (i !== here) { here = i; due = true; told(); }
    if (due && (!b || !(scenes[i].video || scenes[i].still))) { due = false; attach(); fetchNext(); }      /* a new decoder can wait until the change is over */
    const spot = (s) => (s.i === i ? (s.spot = local(s, q)) : s.spot ?? clamp(local(s, q), 0, s.len));      /* a scene that is left stays as it was left */
    for (const s of [a, b]) if (s && s.frames && !s.still) seek(s, frameOf(s, spot(s)));
    gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, (b || a).was); gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, a.was); gl.uniform1f(U.ka, melt(a, now)); gl.uniform1f(U.kb, melt(b || a, now));
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, (b || a).tex); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, a.tex);
    const whole = [0.5, 0.5, 0.5, 0.5], breath = (s) => (s.still ? 1.025 - 0.025 * Math.cos(now / 7000) : 1);      /* the cover is a still: it moves in and out very slowly */
    gl.uniform4fv(U.ra, a === bare ? whole : aim(a, spot(a), (1 + 0.14 * t * t) * breath(a))); gl.uniform4fv(U.rb, b ? aim(b, spot(b), (1 + 0.06 * (1 - t)) * breath(b)) : whole);
    gl.uniform1f(U.m, t); gl.uniform1f(U.T, (now / 1000) % 3600); gl.uniform1f(U.shape, box);
    /* light and lettering follow the scroll, but never faster than an eye can go with */
    const soft = (was, to, rate) => { if (was === undefined || was === to) return to; const v = was + clamp(to - was, -dt * rate, dt * rate); if (v !== to) dirty = true; return v; };
    const z = scenes.at(-1); gl.uniform1f(U.dim, dimmed = soft(dimmed, z.dim ? along(z.dim, local(z, q))[0] : 1, 0.6));
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    scenes.forEach((s) => {
      const l = local(s, q), seen = ease(((pair ? (s === a ? 1 - t : s === b ? t : 0) : +(s.i === shown)) - 0.3) / 0.5);      /* no words before their picture */
      for (const b of s.beats) {
        const o = soft(b.o, seen * Math.min(b.first ? 1 : ease((l - b.from) / 0.16), b === s.beats.at(-1) && s.last ? 1 : ease((b.to - l) / 0.16)), 5);
        if (!(b.o > 0 && b.o < 1)) b.side = l < (b.from + b.to) / 2 ? 14 : -14;      /* comes from below and leaves upwards, and is settled before it starts to fade */
        if (o !== b.o) { b.o = o; b.el.style.opacity = o; b.el.style.transform = `translateY(${(1 - o) * b.side}px)`; }
        b.steps.forEach((e, k) => { const v = k ? ease((l - b.from - (b.to - b.from) * 0.62 * k / b.steps.length) / 0.12) : 1; if (v !== e.v) { e.v = v; e.style.opacity = 0.28 + 0.72 * v; } });
      }
      const h = soft(s.h, s.beats.length ? seen * Math.min(s.i ? ease((l - s.beats[0].from) / 0.16) : 1, s.last ? 1 : ease((s.beats.at(-1).to - l) / 0.16)) : 0, 5);
      if (h !== s.h) s.el.style.setProperty('--shade', s.h = h);
    });
    if (draw.at !== i) { draw.at = i; links.forEach((a, k) => (k + 1 === i ? a.setAttribute('aria-current', 'step') : a.removeAttribute('aria-current'))); }
    links.forEach((a, k) => a.style.setProperty('--done', clamp(local(scenes[k + 1], q) / scenes[k + 1].len).toFixed(4)));
    root.classList.toggle('begun', q > 0.5); root.classList.toggle('hinting', hint > 0 && q > hint - 0.25); if (q > hint + 0.12) hint = 0;
    window.storySound?.at(scenes, i, frameOf(scenes[i], local(scenes[i], q)), a === bare ? null : a, a === bare ? null : b, t, clamp((p - total) / 0.8)); left = false;
  }

  /* ---------- scrolling stays the browser's, and the picture glides after it ---------- */
  const goal = () => clamp((scrollY - story.offsetTop) / unit, 0, total + 1);
  function loop(now) {
    if (stopped) return; requestAnimationFrame(loop);
    if (root.classList.contains('opening')) splash(now);
    const dt = Math.min(0.05, (now - last) / 1000 || 0), g = goal(); last = now;
    if (g > total + 0.98) { if (!left) { left = true; cur = shown = pair = null; window.storySound?.at(scenes, here, 0, null, null, 0, 1); } return; }                                           /* the stage has scrolled away */
    /* eased twice: once would still set off with a jerk at every notch of a wheel. And a hard flick is not followed at full speed, so the clip in between is seen */
    const far = Math.abs(g - cur), k = 1 - Math.exp(-dt * 14), most = dt * Math.max(2.8, 3 * far);
    if (cur === null || !(far <= 5)) cur = pull = g; else { pull += (g - pull) * k; cur += clamp((pull - cur) * k, -most, most); }
    if (Math.abs(g - cur) < 0.0004 && Math.abs(g - pull) < 0.0004) { cur = g; if (!dirty && tick++ % 2) return; } /* at rest only the dust moves */
    dirty = false; draw(cur, now, dt);
  }
  /* ---------- the opening: a sling whirls while the first pictures arrive, lets its stone go, then the title waits for a click ---------- */
  let rise = Infinity, dimmed, hint = 0, ride = 0, fonts = 0, since = 0, loosed = 0;
  const wait = (on) => root.classList.toggle('waiting', on), held = () => root.classList.contains('waiting') && !root.classList.contains('opening');
  const meter = $('#splash p'), first = scenes[1].start + scenes[1].beats[0].from + 0.3;
  (window.lettering || Promise.resolve()).then(() => { fonts = 1; });
  function splash(now) {
    since ||= now; const s = scenes[here || 1], age = now - since;
    const part = s.failed || s.video?.readyState > 1 ? 1 : s.blobs ? 0.95 : s.got || 0, done = Math.min(0.15 * fonts + 0.15 * !!s.img.naturalWidth + 0.7 * part, age / 3000);
    meter.setAttribute('aria-valuenow', Math.round(done * 100));
    if (!loosed && (done > 0.999 || age > 9000)) { loosed = now + 180; root.classList.add('loosed'); }
    const gone = loosed ? clamp((now - loosed) / 820) : 0;
    window.sling?.draw(now, loosed ? 1 : done, gone);
    if (gone === 1) { root.classList.remove('opening', 'loosed'); window.sling?.end(); rise = here ? -Infinity : now; }
  }
  function glide(to, ms) {             /* the reader's own wheel or finger always wins */
    const from = goal(), t0 = performance.now(), me = ++ride;
    requestAnimationFrame(function step(now) {
      if (me !== ride) return; const k = clamp((now - t0) / ms);
      scrollTo(0, story.offsetTop + mix(from, to, ease(k)) * unit); if (k < 1) requestAnimationFrame(step);
    });
  }
  function begin(sound) {
    wait(false); if (sound || window.storySound?.on) window.storySound?.turn(sound);
    scenes.forEach((s) => wake(s.video)); hint = first; glide(first, 3400); story.focus({ preventScroll: true });
  }
  const nudge = () => held() && $$('#cover .begin').forEach((a) => a.getAnimations().length || a.animate([{ transform: 'none' }, { transform: 'translateY(-7px)' }, { transform: 'none' }], { duration: 420, easing: 'ease-out' }));
  for (const e of ['wheel', 'touchmove']) addEventListener(e, () => { ride++; nudge(); }, { passive: true });
  addEventListener('keydown', (e) => {
    if (stopped) return; if (!held()) { ride++; return; }
    if (e.target.closest('a, button') || e.metaKey || e.ctrlKey || e.altKey) return;
    if (['Enter', ' ', 'ArrowDown', 'PageDown'].includes(e.key)) { e.preventDefault(); begin(false); }
  });
  const go = (id) => { const s = scenes.find((x) => x.el.id === id); if (!s) return false; wait(false); ride++; const b = s.beats[0]; scrollTo(0, story.offsetTop + (s.i ? s.start + b.from + 0.3 : 0) * unit); if (s.i !== here) cur = null; s.el.tabIndex = -1; s.el.focus({ preventScroll: true }); return true; };
  addEventListener('click', (e) => {
    const a = e.target.closest('a[href^="#"]'); if (!a || stopped) return;
    if (a.matches('#cover .begin')) { e.preventDefault(); return begin('sound' in a.dataset); }
    wait(false); ride++; if (go(a.hash.slice(1))) { e.preventDefault(); history.replaceState(null, '', a.hash); }
  });
  addEventListener('hashchange', () => { const id = location.hash.slice(1); if (!stopped) go(id) || document.getElementById(id)?.scrollIntoView(); });
  new ResizeObserver(size).observe(canvas);
  history.scrollRestoration = 'manual'; story.tabIndex = -1;
  if (location.hash.length < 2 || location.hash === '#cover') wait(true);
  size(); if (location.hash.length > 1 && location.hash !== '#cover') go(location.hash.slice(1));
  still.addEventListener('change', () => location.reload());
  requestAnimationFrame(loop);
  window.telling = { scenes, total, go, begin, get at() { return cur; }, get change() { return pair && { from: pair[0], to: pair[1], done: m }; }, get shown() { return shown; }, set: (p) => scrollTo(0, story.offsetTop + p * unit) };
}
}
