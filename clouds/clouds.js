/* Drone clouds: each drone voice is a cloud.
   Loudness swells it, its harmonics shape the billows, beating makes it churn,
   its interval above the key tints it, and the key sets the hour of the light.
   Needs engine.js (window.Drone). WebGL2, no libraries. */
(function () {
  'use strict';
  const D = window.Drone;
  const MAX = 8;

  /* ---------- the hour of light for each key, round the circle of fifths ---------- */
  // order: C G D A E B F# C# G# D# A# F
  const HOURS = [
    { el: 58, az: 30, sun: [1.6, 1.55, 1.45], top: [0.16, 0.34, 0.70], hor: [0.62, 0.74, 0.88], amb: [0.46, 0.56, 0.72], night: 0 },
    { el: 40, az: 35, sun: [1.6, 1.5, 1.3], top: [0.18, 0.36, 0.68], hor: [0.70, 0.76, 0.84], amb: [0.45, 0.52, 0.66], night: 0 },
    { el: 20, az: 40, sun: [1.7, 1.32, 0.92], top: [0.20, 0.33, 0.60], hor: [0.86, 0.73, 0.58], amb: [0.42, 0.44, 0.55], night: 0 },
    { el: 8, az: 34, sun: [1.8, 0.98, 0.52], top: [0.18, 0.24, 0.50], hor: [0.98, 0.60, 0.38], amb: [0.36, 0.33, 0.44], night: 0 },
    { el: 2, az: 26, sun: [1.5, 0.60, 0.44], top: [0.12, 0.14, 0.36], hor: [0.88, 0.47, 0.45], amb: [0.28, 0.25, 0.40], night: 0.05 },
    { el: -4, az: 20, sun: [0.7, 0.38, 0.48], top: [0.04, 0.07, 0.20], hor: [0.34, 0.28, 0.46], amb: [0.15, 0.17, 0.31], night: 0.4 },
    { el: 34, az: -28, sun: [0.32, 0.36, 0.46], top: [0.008, 0.012, 0.04], hor: [0.05, 0.07, 0.13], amb: [0.05, 0.06, 0.10], night: 1, moon: 1 },
    { el: -5, az: -24, sun: [0.5, 0.36, 0.58], top: [0.02, 0.035, 0.13], hor: [0.28, 0.21, 0.37], amb: [0.12, 0.12, 0.24], night: 0.6 },
    { el: 1, az: -30, sun: [1.4, 0.70, 0.62], top: [0.11, 0.14, 0.35], hor: [0.92, 0.57, 0.55], amb: [0.30, 0.28, 0.42], night: 0.08 },
    { el: 7, az: -35, sun: [1.8, 1.12, 0.58], top: [0.17, 0.27, 0.54], hor: [0.98, 0.73, 0.50], amb: [0.38, 0.36, 0.48], night: 0 },
    { el: 20, az: -40, sun: [1.7, 1.5, 1.2], top: [0.17, 0.35, 0.66], hor: [0.78, 0.80, 0.84], amb: [0.42, 0.50, 0.64], night: 0 },
    { el: 40, az: -30, sun: [1.65, 1.58, 1.45], top: [0.15, 0.35, 0.70], hor: [0.66, 0.76, 0.88], amb: [0.44, 0.54, 0.70], night: 0 }
  ];
  const HOUR_NAMES = ['noon', 'early afternoon', 'golden afternoon', 'evening', 'dusk', 'blue hour', 'moonlight', 'before dawn', 'dawn', 'sunrise', 'morning', 'late morning'];
  // a cloud's tint from its interval above the key
  const TINTS = [
    [1.0, 0.97, 0.92], [0.80, 0.78, 0.93], [0.92, 0.91, 1.0], [0.86, 0.80, 1.0],
    [1.0, 0.83, 0.86], [0.88, 0.95, 1.0], [0.78, 0.74, 0.90], [1.0, 0.92, 0.76],
    [0.96, 0.81, 0.93], [1.0, 0.87, 0.77], [0.84, 0.86, 0.97], [0.91, 0.86, 1.0]
  ];
  const fifthsPos = k => (D.pc(k) * 7) % 12;

  /* ---------- tileable 3D noise texture (Perlin + Worley), made once ---------- */
  function makeNoise(N) {
    const hash = (x, y, z, s) => {
      let h = (x * 374761393 + y * 668265263 + z * 2147483647 + s * 1274126177) | 0;
      h = Math.imul(h ^ (h >>> 13), 1274126177);
      return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
    };
    const wrap = (a, p) => ((a % p) + p) % p;
    function worley(x, y, z, P, s) {
      const X = x * P, Y = y * P, Z = z * P, xi = Math.floor(X), yi = Math.floor(Y), zi = Math.floor(Z);
      let best = 9;
      for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (let c = -1; c <= 1; c++) {
        const cx = xi + a, cy = yi + b, cz = zi + c, wx = wrap(cx, P), wy = wrap(cy, P), wz = wrap(cz, P);
        const dx = cx + hash(wx, wy, wz, s) - X, dy = cy + hash(wx, wy, wz, s + 1) - Y, dz = cz + hash(wx, wy, wz, s + 2) - Z;
        const d = dx * dx + dy * dy + dz * dz;
        if (d < best) best = d;
      }
      return 1 - Math.min(1, Math.sqrt(best));
    }
    const fade = t => t * t * t * (t * (t * 6 - 15) + 10);
    function grad(ix, iy, iz, P, s, fx, fy, fz) {
      const h = hash(wrap(ix, P), wrap(iy, P), wrap(iz, P), s), th = h * 6.2831853, ph = Math.acos(2 * hash(wrap(ix, P), wrap(iy, P), wrap(iz, P), s + 7) - 1);
      return Math.sin(ph) * Math.cos(th) * fx + Math.sin(ph) * Math.sin(th) * fy + Math.cos(ph) * fz;
    }
    function perlin(x, y, z, P, s) {
      const X = x * P, Y = y * P, Z = z * P, xi = Math.floor(X), yi = Math.floor(Y), zi = Math.floor(Z);
      const fx = X - xi, fy = Y - yi, fz = Z - zi, u = fade(fx), v = fade(fy), w = fade(fz);
      const L = (a, b, t) => a + (b - a) * t;
      const g = (a, b, c) => grad(xi + a, yi + b, zi + c, P, s, fx - a, fy - b, fz - c);
      return L(L(L(g(0, 0, 0), g(1, 0, 0), u), L(g(0, 1, 0), g(1, 1, 0), u), v),
        L(L(g(0, 0, 1), g(1, 0, 1), u), L(g(0, 1, 1), g(1, 1, 1), u), v), w);
    }
    const out = new Uint8Array(N * N * N * 2);
    let i = 0;
    for (let z = 0; z < N; z++) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const u = x / N, v = y / N, w = z / N;
      const p = 0.5 + 0.7 * (perlin(u, v, w, 4, 1) * 0.65 + perlin(u, v, w, 8, 2) * 0.35);
      const wf = worley(u, v, w, 4, 3) * 0.62 + worley(u, v, w, 8, 4) * 0.38;
      // Perlin-Worley: rounded billows with cauliflower edges
      let r = Math.max(0, Math.min(1, (p - (1 - wf)) / wf));
      r = 0.35 * r + 0.65 * wf * Math.max(0, Math.min(1, p + 0.2));
      const g = worley(u, v, w, 8, 5) * 0.6 + worley(u, v, w, 16, 6) * 0.4;
      out[i++] = Math.round(Math.max(0, Math.min(1, r)) * 255);
      out[i++] = Math.round(g * 255);
    }
    // stretch each channel to the full range, so coverage means the same on every device
    for (let ch = 0; ch < 2; ch++) {
      const hist = new Uint32Array(256);
      for (let j = ch; j < out.length; j += 2) hist[out[j]]++;
      const total = out.length / 2, pick = q => { let a = 0; for (let k = 0; k < 256; k++) { a += hist[k]; if (a >= total * q) return k; } return 255; };
      const lo = pick(0.02), hi = Math.max(lo + 1, pick(0.995));
      for (let j = ch; j < out.length; j += 2) out[j] = Math.max(0, Math.min(255, Math.round((out[j] - lo) / (hi - lo) * 255)));
    }
    return out;
  }

  /* ---------- shaders ---------- */
  const VS = `#version 300 es
in vec2 a; out vec2 uv; void main(){ uv = a*0.5+0.5; gl_Position = vec4(a,0.,1.); }`;

  const FS = `#version 300 es
precision highp float; precision highp sampler3D;
in vec2 uv; out vec4 o;
uniform sampler3D uNoise; uniform sampler2D uPrev;
uniform vec2 uRes; uniform float uTime, uBlend, uFrame, uSteps;
uniform vec3 uCam, uFwd, uRight, uUp; uniform float uFocal;
uniform vec3 uSun, uSunCol, uTop, uHor, uAmb; uniform float uNight, uMoon, uHaze;
uniform int uN; uniform vec4 uC[${MAX}]; uniform vec4 uP[${MAX}]; uniform vec3 uT[${MAX}];

float remap(float v, float a, float b, float c, float d){ return c + (clamp(v,a,b)-a)/(b-a)*(d-c); }

float den(vec3 p, bool fine, out vec3 tint, out float qy){
  float tot = 0.; tint = vec3(0.); qy = 0.;
  for (int i=0;i<${MAX};i++){
    if (i>=uN) break;
    vec4 C = uC[i]; if (C.w < 0.02) continue;
    vec3 q = (p - C.xyz)/C.w;
    q.y *= 1.45;
    float r = length(q*vec3(0.84,1.0,0.9));
    if (r > 1.0) continue;
    vec4 P = uP[i];
    float shape = smoothstep(1.0, 0.2, r) * smoothstep(-0.62, -0.28, q.y);
    vec3 seed = vec3(float(i)*0.371, float(i)*0.137, float(i)*0.613);
    vec3 w = p*0.145 + seed + vec3(uTime*0.006, 0., P.z*0.05);
    float n = texture(uNoise, w).r;
    float d = remap(n, 1.0 - shape*P.x, 1.0, 0., 1.);
    if (d <= 0.) continue;
    if (fine) {
      float g = texture(uNoise, w*3.4 + vec3(0., P.z*0.09, uTime*0.01)).g;
      d = remap(d, (1.-g)*(0.12+0.5*P.y), 1., 0., 1.);
    }
    d *= (0.9 + P.w) * (0.5 + 0.5*smoothstep(-0.6, 0.2, q.y));
    if (d > 0.) { tot += d; tint += uT[i]*d; qy += q.y*d; }
  }
  if (tot > 0.) { tint /= tot; qy /= tot; }
  return tot;
}

float hg(float c, float g){ float g2=g*g; return (1.-g2)/(4.*3.14159*pow(1.+g2-2.*g*c,1.5)); }
float hash12(vec2 p){ vec3 p3 = fract(vec3(p.xyx)*.1031); p3 += dot(p3,p3.yzx+33.33); return fract((p3.x+p3.y)*p3.z); }

vec3 sky(vec3 rd){
  float h = rd.y;
  vec3 c = mix(uHor, uTop, pow(clamp(h,0.,1.), 0.55));
  float sd = max(dot(rd, uSun), 0.);
  c += uSunCol * (0.05*pow(sd, 5.) + 0.22*pow(sd, 90.) + 0.6*pow(sd, 1600.)) * (1.-uMoon*0.7);
  c += uSunCol * smoothstep(0.99986, 0.99993, sd) * mix(5., 2.2, uMoon);
  if (uNight > 0.01 && h > 0.) {
    vec2 g = vec2(atan(rd.x, rd.z), asin(rd.y))*260.;
    vec2 id = floor(g); float s = hash12(id);
    vec2 f = fract(g) - 0.5 - (vec2(hash12(id+7.), hash12(id+3.))-0.5)*0.6;
    c += uNight * step(0.985, s) * smoothstep(0.12, 0.0, length(f)) * (0.6+0.6*sin(uTime*1.3+s*40.)) * smoothstep(0., 0.15, h);
  }
  // two ridges of low hills, the far one lost in haze
  float az = atan(rd.x, rd.z);
  float far = 0.042 + 0.016*sin(az*2.3+1.3) + 0.009*sin(az*5.7+0.4) + 0.004*sin(az*13.1+2.2) + 0.0015*sin(az*41.);
  float near = 0.018 + 0.013*sin(az*3.1+4.0) + 0.006*sin(az*8.3+2.) + 0.0025*sin(az*23.+1.) + 0.001*sin(az*67.);
  vec3 farC = mix(uHor*0.82, uAmb*0.55 + uHor*0.25, 0.45);
  vec3 nearC = uHor*0.12 + uAmb*0.16;
  c = mix(c, farC, smoothstep(far+0.0015, far-0.0015, h));
  c = mix(c, mix(nearC, nearC*0.6, smoothstep(0., -0.2, h)), smoothstep(near+0.0015, near-0.0015, h));
  return c;
}

vec2 hitSphere(vec3 ro, vec3 rd, vec3 c, float r){
  vec3 oc = ro - c; float b = dot(oc, rd); float k = dot(oc,oc) - r*r; float h = b*b - k;
  if (h < 0.) return vec2(1e9, -1e9); h = sqrt(h); return vec2(-b-h, -b+h);
}

void main(){
  vec2 px = uv*uRes;
  vec2 j = vec2(hash12(px + uFrame*1.618), hash12(px.yx + uFrame*2.414)) - 0.5;
  vec2 ndc = ((px + j) / uRes)*2. - 1.;
  ndc.x *= uRes.x/uRes.y;
  vec3 rd = normalize(uFwd*uFocal + uRight*ndc.x + uUp*ndc.y);
  vec3 bg = sky(rd);

  float t0 = 1e9, t1 = -1e9;
  for (int i=0;i<${MAX};i++){ if (i>=uN) break; if (uC[i].w < 0.02) continue;
    vec2 h = hitSphere(uCam, rd, uC[i].xyz, uC[i].w*1.05); t0 = min(t0, h.x); t1 = max(t1, h.y); }
  t0 = max(t0, 0.);
  vec3 col = vec3(0.); float T = 1.;
  if (t1 > t0) {
    float n = uSteps, dt = (t1 - t0)/n;
    float t = t0 + dt*hash12(px + fract(uFrame*0.618)*91.);
    float cs = dot(rd, uSun);
    float phase = mix(hg(cs, 0.65), hg(cs, -0.25), 0.35);
    float sunUp = smoothstep(-0.12, 0.04, uSun.y);
    vec3 sunL = uSunCol * mix(1., 0.55, uMoon);
    for (int s=0; s<64; s++){
      if (float(s) >= n || T < 0.02) break;
      vec3 p = uCam + rd*t;
      vec3 tint; float qy; float d = den(p, true, tint, qy);
      if (d > 0.003) {
        float ld = 0., lp = 0.; vec3 lt;
        for (int k=0;k<4;k++){ float sl = 0.22*pow(1.9, float(k)); lp += sl; float lq; ld += den(p + uSun*(lp - sl*0.5), false, lt, lq)*sl; }
        float beer = exp(-ld*3.2) + 0.22*exp(-ld*0.7), powder = 1. - exp(-d*5.);
        float ext = d*3.2;
        vec3 amb = mix(uAmb*0.45, uAmb*1.2 + uTop*0.25, smoothstep(-0.55, 0.6, qy));
        vec3 L = sunL*(beer*phase*14.*mix(1., powder*1.6, 0.6))*sunUp + amb;
        L *= mix(vec3(1.), tint, 0.85);
        float a = 1. - exp(-ext*dt);
        // aerial perspective
        float fog = 1. - exp(-t*uHaze);
        L = mix(L, uHor*1.05, fog);
        col += T * a * L;
        T *= 1. - a;
      }
      t += dt;
    }
  }
  vec3 c = (bg*T + col)*0.92;
  c = c*(2.51*c+0.03)/(c*(2.43*c+0.59)+0.14);
  c = pow(clamp(c,0.,1.), vec3(1./2.2));
  float lum = dot(c, vec3(0.2126,0.7152,0.0722));
  c = clamp(mix(vec3(lum), c, 1.18), 0., 1.);
  vec3 prev = texture(uPrev, uv).rgb;
  o = vec4(mix(prev, c, uBlend) + (hash12(px + fract(uFrame*0.37)*57.) - 0.5)/255., 1.);
}`;

  const BLIT = `#version 300 es
precision mediump float; in vec2 uv; out vec4 o; uniform sampler2D uTex;
void main(){ o = texture(uTex, uv); }`;

  /* ---------- engine with a listening ear on every voice ---------- */
  class SkyEngine extends D.DroneEngine {
    _bus() { super._bus(); this.sink = this.ctx.createGain(); this.sink.gain.value = 0; this.sink.connect(this.ctx.destination); }
    _spawn(v) {
      super._spawn(v);
      const L = this.live.get(v.id);
      L.an = this.ctx.createAnalyser(); L.an.fftSize = 2048; L.an.smoothingTimeConstant = 0.4;
      L.gain.connect(L.an); L.an.connect(this.sink);
    }
    _kill(id, fade) {
      const L = this.live.get(id);
      super._kill(id, fade);
      if (L && L.an) setTimeout(() => { try { L.an.disconnect(); L.gain.disconnect(); } catch (e) { /* gone */ } }, (fade + 0.3) * 1000);
    }
  }

  /* ---------- page ---------- */
  const store = { get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } } };
  const builtins = D.builtinPresets();
  const fromDrone = store.get('dronegen.state.v1');
  const mine = store.get('dronegen.presets.v1') || {};
  const sounds = [];
  if (fromDrone) sounds.push({ name: 'Your sound from the drone page', state: fromDrone });
  builtins.forEach(p => sounds.push(p));
  Object.keys(mine).forEach(n => sounds.push({ name: n, state: mine[n] }));
  const start = sounds.findIndex(s => /Old-time A/.test(s.name));
  let state = D.normalizeState(JSON.parse(JSON.stringify(sounds[fromDrone ? 0 : Math.max(0, start)].state)));

  const targets = {}; // voice id -> latest wander target from the engine
  const engine = new SkyEngine(() => state, (id, t) => { if (t) targets[id] = t; else delete targets[id]; });
  const $ = id => document.getElementById(id);

  // controls
  const soundSel = $('sound'), tuneSel = $('tuning');
  sounds.forEach((s, i) => soundSel.add(new Option(s.name, i)));
  soundSel.value = fromDrone ? 0 : Math.max(0, start);
  D.TUNINGS.forEach(t => tuneSel.add(new Option(t.name, t.id)));
  tuneSel.value = state.globals.tuning;
  function refreshControls() {
    tuneSel.value = state.globals.tuning;
    document.querySelectorAll('[data-int]').forEach(b => b.setAttribute('aria-pressed', b.dataset.int === state.globals.intonation));
    $('vol').value = state.globals.volume;
    $('hour').textContent = state.globals.key + ' \u00b7 ' + HOUR_NAMES[fifthsPos(state.globals.key)];
  }
  soundSel.onchange = () => {
    state = D.normalizeState(JSON.parse(JSON.stringify(sounds[+soundSel.value].state)));
    engine.sync(); engine.applyGlobals(0.3); refreshControls();
  };
  tuneSel.onchange = () => {
    const t = D.TUNINGS.find(x => x.id === tuneSel.value);
    state.globals.tuning = t.id; state.globals.key = t.key;
    const nv = D.voicesFromTuning(t);
    // keep the clouds' sounds: each string takes over the voice in its slot
    nv.forEach((v, i) => { if (state.voices[i]) v.sound = state.voices[i].sound; });
    state.voices = nv;
    engine.sync(); refreshControls();
  };
  document.querySelectorAll('[data-int]').forEach(b => b.onclick = () => { state.globals.intonation = b.dataset.int; engine.sync(); refreshControls(); });
  $('vol').oninput = e => { state.globals.volume = +e.target.value; engine.applyGlobals(0.1); };
  let names = true;
  $('names').onclick = () => { names = !names; $('names').setAttribute('aria-pressed', names); };
  let wake = null;
  $('play').onclick = async () => {
    if (engine.running) {
      engine.stop(1.2); $('play').setAttribute('aria-pressed', 'false'); $('play').textContent = 'Play';
      if (wake) { wake.release().catch(() => {}); wake = null; }
    } else {
      try { await engine.start(); } catch (e) { $('msg').textContent = e.message; return; }
      $('play').setAttribute('aria-pressed', 'true'); $('play').textContent = 'Stop';
      try { if (navigator.wakeLock) wake = await navigator.wakeLock.request('screen'); } catch (e) { /* not allowed */ }
    }
  };
  // controls fade out while you watch; any touch brings them back
  let idle;
  function poke() { document.body.classList.remove('quiet'); clearTimeout(idle); idle = setTimeout(() => { if (engine.running && !document.querySelector('.bar:focus-within')) document.body.classList.add('quiet'); }, 5000); }
  ['pointerdown', 'pointermove', 'keydown'].forEach(e => addEventListener(e, poke, { passive: true }));
  refreshControls(); poke();

  /* ---------- GL ---------- */
  const canvas = $('sky');
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' });
  if (!gl) { $('msg').textContent = 'This browser can\u2019t draw the clouds (no WebGL2). The drone still plays.'; return; }
  function prog(fs) {
    const p = gl.createProgram();
    [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, fs]].forEach(([t, src]) => {
      const s = gl.createShader(t); gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
      gl.attachShader(p, s);
    });
    gl.bindAttribLocation(p, 0, 'a'); gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    const u = {}; const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < n; i++) { const info = gl.getActiveUniform(p, i); u[info.name.replace('[0]', '')] = gl.getUniformLocation(p, info.name); }
    return { p, u };
  }
  const P = prog(FS), B = prog(BLIT);
  const vb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vb);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

  const NN = 48;
  const noiseTex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_3D, noiseTex);
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  gl.texImage3D(gl.TEXTURE_3D, 0, gl.RG8, NN, NN, NN, 0, gl.RG, gl.UNSIGNED_BYTE, makeNoise(NN));
  [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T, gl.TEXTURE_WRAP_R].forEach(w => gl.texParameteri(gl.TEXTURE_3D, w, gl.REPEAT));
  gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);

  // two frames, blended over time so the low sample count settles into smooth cloud
  let fb = [], W = 0, H = 0, scale = 0.5, cur = 0, fresh = true;
  // half-float frames where the device can draw into them, so the blended sky has no bands
  let half = !!(gl.getExtension('EXT_color_buffer_half_float') || gl.getExtension('EXT_color_buffer_float'));
  function target(w, h) {
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
    if (half) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null);
    else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
    if (half && gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) {
      half = false; gl.deleteTexture(t); gl.deleteFramebuffer(f); return target(w, h);
    }
    return { t, f };
  }
  function resize() {
    const cw = canvas.clientWidth, ch = canvas.clientHeight, dpr = Math.min(2, devicePixelRatio || 1);
    canvas.width = Math.round(cw * dpr); canvas.height = Math.round(ch * dpr);
    const budget = 300000; // pixels marched per frame, adjusted by how fast frames come
    const s = Math.min(1, Math.sqrt(budget / (cw * ch)) * scale * 2);
    const w = Math.max(160, Math.round(cw * s)), h = Math.max(120, Math.round(ch * s));
    if (w === W && h === H) return;
    fb.forEach(x => { gl.deleteTexture(x.t); gl.deleteFramebuffer(x.f); });
    W = w; H = h; fb = [target(W, H), target(W, H)]; fresh = true;
  }
  addEventListener('resize', resize);
  resize();

  /* ---------- listening and the clouds' state ---------- */
  const slots = Array.from({ length: MAX }, () => ({ x: 0, y: 1, z: 8, r: 0, loud: 0, fast: 0, slow: 0, bright: 0.3, churn: 0, cov: 0, tint: [1, 1, 1], midi: 50, label: '' }));
  const tbuf = new Float32Array(2048), fbuf = new Float32Array(1024);
  // a resting guess at brightness from the sound's recipe and tone, for when nothing plays
  function guessBright(v) {
    const f = D.RECIPES[v.sound] || D.RECIPES.bowed, tone = (v.tone[0] + v.tone[1]) / 2;
    let e = 0, c = 0;
    for (let h = 1; h <= 12; h++) { const a = f(h) / (1 + Math.pow(h / tone, 4)); e += a * a; c += h * a * a; }
    return e ? Math.min(1, Math.max(0, (c / e - 1) / 3)) : 0;
  }
  function listen(L, f0, sr) {
    L.an.getFloatTimeDomainData(tbuf);
    let s = 0; for (let i = 0; i < tbuf.length; i++) s += tbuf[i] * tbuf[i];
    const rms = Math.sqrt(s / tbuf.length);
    L.an.getFloatFrequencyData(fbuf);
    const bin = sr / L.an.fftSize; let e = 0, c = 0;
    for (let h = 1; h <= 12; h++) {
      const b = Math.round(h * f0 / bin); if (b + 1 >= fbuf.length) break;
      const a = Math.pow(10, Math.max(fbuf[b - 1] || -200, fbuf[b], fbuf[b + 1]) / 20);
      e += a * a; c += h * a * a;
    }
    return { db: 20 * Math.log10(rms + 1e-9), bright: e > 1e-12 ? Math.min(1, Math.max(0, (c / e - 1) / 3)) : null };
  }
  const ease = (cur, to, dt, tc) => cur + (to - cur) * (1 - Math.exp(-dt / Math.max(0.01, tc)));
  const lerp3 = (a, b, k) => a.map((x, i) => x + (b[i] - x) * k);

  // the light, eased toward the key's hour
  let light = JSON.parse(JSON.stringify(HOURS[fifthsPos(state.globals.key)]));
  light.moon = light.moon || 0;
  let haze = 0.02;

  let last = performance.now(), frame = 0, avg = 16, cam = { t: 0 };
  const labelEls = Array.from({ length: MAX }, () => { const d = document.createElement('div'); d.className = 'nm'; $('labels').appendChild(d); return d; });

  function step(now) {
    const dt = Math.min(0.1, (now - last) / 1000); last = now; frame++;
    avg = avg * 0.95 + dt * 1000 * 0.05;
    if (frame % 90 === 0) { // keep frames smooth: march fewer or more pixels
      const was = scale;
      if (avg > 30 && scale > 0.3) scale *= 0.85; else if (avg < 17 && scale < 1) scale = Math.min(1, scale * 1.1);
      if (was !== scale) resize();
    }
    const g = state.globals, aspect = canvas.clientWidth / canvas.clientHeight;
    const spread = 6 * Math.min(1, Math.max(0.78, aspect * 0.8));
    const kPos = fifthsPos(g.key), H0 = HOURS[kPos];
    const k = 1 - Math.exp(-dt / 3.5);
    ['sun', 'top', 'hor', 'amb'].forEach(n => light[n] = lerp3(light[n], H0[n], k));
    ['el', 'az', 'night'].forEach(n => light[n] += (H0[n] - light[n]) * k);
    light.moon += ((H0.moon || 0) - light.moon) * k;
    const sr = engine.ctx ? engine.ctx.sampleRate : 48000;
    const playing = engine.running;
    const n = Math.min(MAX, state.voices.length);
    for (let i = 0; i < MAX; i++) {
      const S = slots[i], v = state.voices[i];
      if (!v || i >= n) { S.r = ease(S.r, 0, dt, 2); S.cov = ease(S.cov, 0, dt, 2); continue; }
      const L = engine.live.get(v.id), tg = targets[v.id];
      const midi = (L && L.midi) || v.midi;
      let loud, bright, pan, beat;
      if (playing && L && L.an) {
        const f0 = D.hz(midi, g) * Math.pow(2, ((tg && tg.pitch) || 0) / 1200);
        const m = listen(L, f0, sr);
        loud = Math.min(1, Math.max(0, (m.db + 54) / 40));
        bright = m.bright == null ? S.bright : m.bright;
        pan = tg ? tg.pan : (v.pan[0] + v.pan[1]) / 2;
        beat = tg ? tg.beat : 0;
      } else {
        const lv = (v.level[0] + v.level[1]) / 2;
        loud = v.on ? 0.22 + 0.25 * lv : 0; bright = guessBright(v);
        pan = (v.pan[0] + v.pan[1]) / 2; beat = (v.beat[0] + v.beat[1]) / 2 * 0.3;
      }
      if (!v.on) loud = 0;
      const tc = tg ? Math.max(0.6, tg.dur / 3) : 3;
      // fast follower hears the beating; slow follower is the cloud's size
      S.fast = ease(S.fast, loud, dt, 0.12);
      S.slow = ease(S.slow, loud, dt, 1.6);
      S.bright = ease(S.bright, bright, dt, 1.2);
      const pulse = S.slow > 0.02 ? Math.max(-0.25, Math.min(0.35, (S.fast - S.slow) / (S.slow + 0.1))) : 0;
      // where it sits: left/right as you hear it, low notes low and broad, high notes high and small
      const hgt = Math.min(1, Math.max(0, (midi - 40) / 40));
      const depth = 8 + ((i * 5) % 4) * 0.55;
      S.x = ease(S.x, pan * spread + (i % 2 ? 0.5 : -0.5) * Math.min(1, aspect), dt, tc);
      S.y = ease(S.y, 0.9 + hgt * 4.4 * (aspect < 1 ? 1 + 0.9 * (1 - Math.max(0.45, aspect)) / 0.55 : 1), dt, tg && tg.midi !== v.midi ? 1.2 : 2);
      S.z = ease(S.z, depth, dt, 3);
      S.r = ease(S.r, (aspect < 1 ? 0.8 : 1) * (1.5 + 1.4 * (1 - hgt)) * (0.5 + 0.8 * S.slow) * (1 + 0.12 * pulse), dt, 0.5);
      S.cov = ease(S.cov, 0.62 + 0.5 * S.slow + 0.15 * pulse, dt, 0.4);
      // tint from its interval above the key; in equal temperament the out-of-tune intervals churn and pale
      const rel = (((midi - D.pc(g.key)) % 12) + 12) % 12;
      const dev = g.intonation === 'equal' ? Math.abs(1200 * Math.log2(D.JI[rel]) - 100 * rel) : 0;
      const tint = lerp3(TINTS[rel], [0.9, 0.9, 0.92], Math.min(0.6, dev / 30));
      S.tint = lerp3(S.tint, tint, 1 - Math.exp(-dt / 2.5));
      S.churn += dt * (0.25 + beat * 0.12 + dev * 0.05) * (0.4 + S.slow);
      S.pulse = pulse; S.midi = midi; S.on = v.on;
    }

    // camera: a slow breath of sway
    cam.t += dt;
    const camPos = [Math.sin(cam.t * 0.05) * 0.25, 0.15 + Math.sin(cam.t * 0.037) * 0.05, 0];
    const look = [0, 3.0, 9];
    let fwd = look.map((x, i) => x - camPos[i]); const fl = Math.hypot(...fwd); fwd = fwd.map(x => x / fl);
    let right = [fwd[2], 0, -fwd[0]]; const rl = Math.hypot(...right); right = right.map(x => x / rl);
    const up = [fwd[1] * right[2] - fwd[2] * right[1], fwd[2] * right[0] - fwd[0] * right[2], fwd[0] * right[1] - fwd[1] * right[0]];
    const focal = aspect < 1 ? 1.25 * aspect + 0.45 : 1.7;
    const el = light.el * Math.PI / 180, az = light.az * Math.PI / 180;
    const sun = [Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)];

    gl.useProgram(P.p);
    const u = P.u;
    gl.uniform2f(u.uRes, W, H); gl.uniform1f(u.uTime, now / 1000); gl.uniform1f(u.uFrame, frame % 1000);
    gl.uniform1f(u.uBlend, fresh ? 1 : 0.22); gl.uniform1f(u.uSteps, scale < 0.45 ? 28 : 40);
    gl.uniform3fv(u.uCam, camPos); gl.uniform3fv(u.uFwd, fwd); gl.uniform3fv(u.uRight, right); gl.uniform3fv(u.uUp, up); gl.uniform1f(u.uFocal, focal);
    gl.uniform3fv(u.uSun, sun); gl.uniform3fv(u.uSunCol, light.sun); const lin = a => a.map(x => Math.pow(x, 2.2));
    gl.uniform3fv(u.uTop, lin(light.top)); gl.uniform3fv(u.uHor, lin(light.hor)); gl.uniform3fv(u.uAmb, lin(light.amb));
    gl.uniform1f(u.uNight, light.night); gl.uniform1f(u.uMoon, light.moon); gl.uniform1f(u.uHaze, haze);
    gl.uniform1i(u.uN, MAX);
    const C = new Float32Array(MAX * 4), PP = new Float32Array(MAX * 4), TT = new Float32Array(MAX * 3);
    slots.forEach((S, i) => {
      C.set([S.x, S.y, S.z, S.r], i * 4);
      PP.set([S.cov, S.bright, S.churn, S.pulse || 0], i * 4);
      TT.set(S.tint, i * 3);
    });
    gl.uniform4fv(u.uC, C); gl.uniform4fv(u.uP, PP); gl.uniform3fv(u.uT, TT);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_3D, noiseTex); gl.uniform1i(u.uNoise, 0);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, fb[cur].t); gl.uniform1i(u.uPrev, 1);
    const nx = 1 - cur;
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb[nx].f); gl.viewport(0, 0, W, H);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.useProgram(B.p);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, canvas.width, canvas.height);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, fb[nx].t); gl.uniform1i(B.u.uTex, 0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    cur = nx; fresh = false;

    // note names under each cloud
    const cw = canvas.clientWidth, ch = canvas.clientHeight;
    slots.forEach((S, i) => {
      const el = labelEls[i];
      const p = [S.x - camPos[0], S.y - S.r * 0.4 - camPos[1], S.z - camPos[2]];
      const z = p[0] * fwd[0] + p[1] * fwd[1] + p[2] * fwd[2];
      const visible = names && S.r > 0.35 && S.on && z > 0.5 && i < n;
      el.style.opacity = visible ? Math.min(0.75, (S.r - 0.35) * 1.5) : 0;
      if (!visible) return;
      const sx = (p[0] * right[0] + p[1] * right[1] + p[2] * right[2]) / z * focal;
      const sy = (p[0] * up[0] + p[1] * up[1] + p[2] * up[2]) / z * focal;
      el.style.transform = `translate(${(sx / aspect * 0.5 + 0.5) * cw}px, ${(0.5 - sy * 0.5) * ch}px)`;
      const name = D.noteName(S.midi).replace('#', '\u266f');
      if (el.textContent !== name) el.textContent = name;
    });
    requestAnimationFrame(step);
  }
  requestAnimationFrame(step);
  document.addEventListener('visibilitychange', () => { last = performance.now(); fresh = true; });
  window.__clouds = { fps: () => [Math.round(1000 / avg), scale, W, H], state: () => state, slots, engine, setKey(k) { state.globals.key = k; refreshControls(); } };
})();
