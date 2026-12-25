/* The splash: a stone whirled in a sling. The brushed ring of light closes as the page loads. Then the stone is let go. */
{
const canvas = document.querySelector('#splash canvas'), gl = document.documentElement.classList.contains('opening') && canvas.getContext('webgl', { alpha: false, antialias: false });
if (gl) {
  const shader = (type, src) => { const o = gl.createShader(type); gl.shaderSource(o, src); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) console.warn(gl.getShaderInfoLog(o)); return o; };
  const p = gl.createProgram();
  gl.attachShader(p, shader(gl.VERTEX_SHADER, 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}'));
  gl.attachShader(p, shader(gl.FRAGMENT_SHADER, `precision highp float;
uniform vec2 R; uniform float H, P, L, T;            /* size, angle of the stone, loaded 0 to 1, let go 0 to 1, seconds */
const float RING = .30, TILT = .36;
/* hash and noise adapted from Noise - value - 3D, Copyright (c) 2013 Inigo Quilez, MIT License (full text in THIRD-PARTY.txt), https://www.shadertoy.com/view/4sfGzS */
float hash(vec3 p){ p = fract(p*.3183099+vec3(.1,.17,.13)); p *= 17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
float noise(vec3 x){ vec3 i = floor(x), f = fract(x); f = f*f*(3.-2.*f);
  return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),f.z); }
float fbm(vec3 p){ return noise(p)*.5+noise(p*2.1+7.)*.27+noise(p*4.3+3.)*.15+noise(p*9.1)*.08; }
mat2 turn(float a){ float c = cos(a), s = sin(a); return mat2(c,s,-s,c); }
void main(){
  float unit = min(R.x*1.18,R.y*1.12);
  vec2 s = (gl_FragCoord.xy-.5*R)/unit - vec2(0.,.07);
  vec3 c = vec3(.0902,.0627,.0431);
  c += vec3(.105,.050,.020)*exp(-dot(s*vec2(1.,1.5),s*vec2(1.,1.5))*13.)*(.3+.7*P)*(1.-L);

  /* the plane the sling turns in */
  vec2 q = turn(.2)*s, g = vec2(q.x,q.y/TILT);
  float r = length(g)/RING, a = atan(g.y,g.x), age = mod(H-a,6.28318), near = .5-.5*sin(a);
  vec3 way = vec3(cos(a),sin(a),0.);

  /* bristles: noise that runs along the ring, fine across it */
  float spread = 1.+.5*L, across = (r-spread)/mix(.10,.21,near), len = mix(1.5,6.2,P);
  float tail = pow(clamp(1.-age/len,0.,1.),1.35-.45*P);
  float hair = noise(vec3(way.xy*1.6,r*95.)), lock = noise(vec3(way.xy*2.6+9.,r*30.)), wash = fbm(vec3(way.xy*2.,r*9.));
  float edge = exp(-pow(abs(across+(wash-.5)*1.1),2.4)*1.9);
  float stroke = edge*smoothstep(.30-.25*tail,.95,hair*.55+lock*.6)*tail;
  float thin = edge*tail*.16;
  vec3 warm = mix(vec3(.36,.085,.035),vec3(.93,.53,.17),smoothstep(0.,.62,tail*(.45+lock*.75)));
  warm = mix(warm,vec3(1.,.90,.66),smoothstep(.55,1.,tail*(.35+hair*.85)));
  c += (warm*stroke*(1.35+.75*P)+vec3(.50,.19,.06)*thin)*mix(.62,1.15,near)*(1.-smoothstep(.0,.55,L));
  /* chips of light thrown off the outside */
  float cell = noise(vec3(way.xy*34.,r*26.-T*2.2)); c += vec3(1.,.74,.38)*pow(cell,26.)*9.*smoothstep(.98,1.12,r)*smoothstep(1.75,1.05,r)*tail*near*(1.-L);

  /* the stone's place on the ring, and its flight at the reader */
  float hn = .5-.5*sin(H); vec2 hp = vec2(cos(H),sin(H)*TILT)*RING; hp = hp*turn(.2);
  float fly = L*L*L, size = mix(.026,.047,hn)*(1.+44.*fly);
  hp = mix(hp,vec2(.02,-.06),smoothstep(0.,.8,L));

  /* two leather cords, bent back by the speed */
  float f = clamp(r,0.,1.), lag = mod(a-H+.42*(1.-f)+3.14159,6.28318)-3.14159, w = 1.5/unit;
  for (int k = 0; k < 2; k++) { float o = (float(k)-.5)*2.35*mix(.026,.047,hn)/RING*smoothstep(.05,1.,f), d = abs(lag-o)*f*RING*mix(1.,TILT+.2,abs(cos(a)));
    c = mix(c,mix(vec3(.30,.15,.07),vec3(.86,.60,.33),.25+.6*hn),smoothstep(w+.0012,w*.3,d)*smoothstep(.03,.4,f)*step(r,1.)*(1.-smoothstep(0.,.12,L))*.95); }
  c += vec3(.34,.17,.07)*exp(-max(-lag,0.)*5.)*step(lag,0.)*smoothstep(.15,.9,f)*step(r,1.)*.30*(1.-smoothstep(0.,.2,L));

  /* the stone */
  vec2 d = turn(-.35)*(s-hp)/size; d.y *= 1.24; d *= 1.+.05*sin(d.x*2.3+1.)+.035*sin(d.y*3.1);
  float rr = dot(d,d), aa = 2.6/(size*unit);
  if (rr < 1.+aa) {
    vec3 n = vec3(d,sqrt(max(0.,1.-rr))), m = n; m.xz = turn(H*.18+L*1.2)*m.xz; m = m*1.7+4.;
    float e = .06, b = fbm(m*1.9); vec3 bump = vec3(fbm((m+vec3(e,0,0))*1.9),fbm((m+vec3(0,e,0))*1.9),fbm((m+vec3(0,0,e))*1.9))-b;
    n = normalize(n-bump*.62);
    float vein = smoothstep(.035,.0,abs(fbm(m*.9+2.)-.5)), speck = smoothstep(.62,.9,noise(m*21.));
    vec3 body = mix(vec3(.30,.27,.25),vec3(.47,.42,.36),smoothstep(.25,.75,b)); body = mix(body,vec3(.68,.63,.55),vein*.45); body *= 1.-.16*speck;
    vec3 sun = normalize(vec3(-.42,.78,.42));
    float key = max(0.,dot(n,sun)), sky = .5+.5*n.y;
    vec3 light = vec3(1.55,1.18,.78)*key+vec3(.20,.13,.085)*sky+vec3(.62,.27,.09)*pow(1.-max(n.z,0.),2.5)*(.35+.65*max(0.,-n.y));
    vec3 h = normalize(sun+vec3(0,0,1)); vec3 st = body*light+vec3(1.,.90,.72)*(pow(max(0.,dot(n,h)),30.)*.30+pow(max(0.,dot(n,h)),180.)*.35);
    c = mix(st,c,smoothstep(1.-aa,1.+aa,rr));
  }
  /* the leather pouch: a strap round the outside of the stone, drawn up to the two cords */
  vec2 out2 = normalize(hp+1e-5), e = (s-hp)/size; float along = dot(e,out2), side = dot(e,vec2(-out2.y,out2.x));
  float cup = along-(.86-.62*side*side), half2 = .235*(1.-.62*smoothstep(.35,1.25,abs(side))), strap = smoothstep(half2,half2-.05,abs(cup))*smoothstep(1.30,1.2,abs(side))*(1.-smoothstep(0.,.10,L));
  float grain = fbm(vec3(e*7.,3.)), lit = .5+.5*e.y*.8;
  vec3 hide = mix(vec3(.13,.055,.025),vec3(.55,.29,.13),clamp(lit*.7+grain*.5-.1,0.,1.)); hide += vec3(.75,.48,.24)*smoothstep(.05,.0,abs(cup-half2+.05))*.55*lit; hide *= .72+.28*smoothstep(.0,.05,abs(cup+half2-.07));
  c = mix(c,hide,strap);
  c *= 1.-.93*smoothstep(.62,1.,L);                 /* it reaches the reader: dark */
  c = mix(c,vec3(.0902,.0627,.0431),smoothstep(.72,1.,L));
  c += (hash(vec3(gl_FragCoord.xy*.7,T))-.5)/110.;
  gl_FragColor = vec4(c,1.);
}`));
  gl.linkProgram(p); gl.useProgram(p);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.bindAttribLocation(p, 0, 'a'); gl.vertexAttribPointer(gl.getAttribLocation(p, 'a'), 2, gl.FLOAT, false, 0, 0);
  const at = (n) => gl.getUniformLocation(p, n), U = { R: at('R'), H: at('H'), P: at('P'), L: at('L'), T: at('T') };
  let angle = 2.4, shown = 0, last = 0;
  window.sling = {
    draw(now, loaded, gone = 0) {
      const dt = Math.min(0.05, (now - last) / 1000 || 0), k = Math.min(devicePixelRatio || 1, 1.75), w = Math.round(canvas.clientWidth * k), h = Math.round(canvas.clientHeight * k); last = now;
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; gl.viewport(0, 0, w, h); }
      shown += (loaded - shown) * (1 - Math.exp(-dt * 5)); angle += dt * (3.4 + 4.2 * shown) * (1 - gone);
      gl.uniform2f(U.R, w, h); gl.uniform1f(U.H, angle % 6.28318); gl.uniform1f(U.P, shown); gl.uniform1f(U.L, gone); gl.uniform1f(U.T, (now / 1000) % 600);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
    end() { gl.getExtension('WEBGL_lose_context')?.loseContext(); canvas.remove(); window.sling = null; },
  };
}
}
