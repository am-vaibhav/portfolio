import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const root = document.documentElement, get = (id) => document.getElementById(id);
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const { sin, cos, PI, min, max, abs, floor } = Math;
const clamp = (n) => max(0, min(1, n));
const ease = (n) => { n = clamp(n); return n * n * (3 - 2 * n); };
const pop = (n) => { n = clamp(n); return n === 0 ? 0 : 1 + 2.2 * (n - 1) ** 3 + 1.2 * (n - 1) ** 2; };
const random = (() => { let s = 11; return () => (s = (s * 16807) % 2147483647) / 2147483647; })();

/* What the robot says at each stop */
const stops = [
  { id: 'top', name: 'Start', title: 'Vaibhav Kumar', sub: 'Data and AI scientist', say: "Hi, I'm Dot. Vaibhav builds machine learning and AI agents. Come on, I'll show you around." },
  { id: 'procurement', name: 'AI procurement', title: 'From messy request to finished quote.', sub: 'LangGraph, FAISS, Dynamics 365', say: 'This assistant reads a messy order, searches 49,000 products and writes the quote. It only learns a new rule after a person approves it.' },
  { id: 'mix', name: 'Media mix', title: 'Move the budget to where it still grows.', sub: 'Python, Optuna. Sample data.', say: 'Each tower is a marketing channel. The model finds the best split. The result: 15% more conversions and 20% less spend.' },
  { id: 'chatbot', name: 'Chatbot', title: 'A website you can talk to.', sub: 'LangGraph, pgvector, OpenAI Realtime API', say: 'Meet my big cousin. Type or speak, and the website answers. Safety checks and lead capture are built in.' },
  { id: 'leads', name: 'Lead scoring', title: 'Know who is ready to buy.', sub: 'XGBoost, LightGBM, PyCaret', say: 'This platform ranks every lead, so sales teams call the right people first. Sales conversions went up 20%.' },
  { id: 'google-ads', name: 'Google Ads', title: 'Ask your ad account anything.', sub: 'MCP, FAISS, Google Ads API. Sample data.', say: 'Which campaign costs the most per lead? Ask in plain words, and AI agents answer with live Google Ads data.' },
  { id: 'enrichment', name: 'Lead enrichment', title: 'From a company name to a full profile.', sub: 'Python, LLMs, web scraping, MongoDB', say: "Give it a company name and it builds the profile, floor by floor. If it isn't certain, it leaves that floor empty." },
  { id: 'json-ld', name: 'JSON-LD', title: 'One template marks up every similar page.', sub: 'LLMs, embeddings, Playwright, schema.org', say: 'AI writes one template, and it fills every similar page without another AI call. The AI only runs again for a new layout.' },
  { id: 'skills', name: 'Skills', title: 'The toolbox.', sub: 'Python, SQL, PyTorch, LangChain, RAG, MCP, FastAPI, Kubernetes, MLflow', say: 'Python and SQL every day. XGBoost for predictions, LangGraph for agents, Docker and AWS to run them.' },
  { id: 'background', name: 'Background', title: 'Work and study.', sub: 'Growth Natives, IIT Patna, Lovely Professional University', say: 'Data scientist at Growth Natives since May 2022. M.Tech in AI and data science at IIT Patna, 2026, and a B.Tech in computer science.' },
  { id: 'contact', name: 'Contact', title: "Let's talk about your data.", sub: '', say: "That's the city, and the sun is up. Send Vaibhav an email. I'll wave." },
];
const COUNT = stops.length;

/* Scene */
const canvas = get('city');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.NeutralToneMapping;
renderer.toneMappingExposure = 1.05;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(40, 1, .5, 700);
const C = { night: 0x141048, coral: 0xff7f5c, sky: 0x6fa0ff, gold: 0xffc74d, lilac: 0xb79bff, white: 0xf4f3ff, ink: 0x1b1850, mint: 0x5fe0b0, ground: 0x5b4a92, road: 0x2c2458 };
scene.fog = new THREE.Fog(0x2a1f78, 45, 210);
const hemi = new THREE.HemisphereLight(0xd5ccff, 0x8a5a8e, 1.5);
const key = new THREE.DirectionalLight(0xffe0c8, 2);
key.castShadow = true;
key.shadow.mapSize.set(1536, 1536);
Object.assign(key.shadow.camera, { left: -26, right: 26, top: 26, bottom: -26, near: 1, far: 110 });
key.shadow.bias = -.0006; key.shadow.normalBias = .05;
scene.add(hemi, key, key.target);

const mats = new Map();
const mat = (c, glow = 0) => {
  const k = `${c}-${glow}`;
  if (!mats.has(k)) mats.set(k, new THREE.MeshStandardMaterial({ color: c, roughness: .62, emissive: c, emissiveIntensity: glow }));
  return mats.get(k);
};
function add(parent, geo, m, x = 0, y = 0, z = 0) {
  const mesh = new THREE.Mesh(geo, typeof m === 'number' ? mat(m) : m);
  mesh.position.set(x, y, z);
  mesh.castShadow = mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}
const block = (p, w, h, d, m, x, y, z, r = .18) => add(p, new RoundedBoxGeometry(w, h, d, 3, min(r, w / 2.1, h / 2.1, d / 2.1)), m, x, y, z);
const ball = (p, r, m, x, y, z) => add(p, new THREE.SphereGeometry(r, 24, 18), m, x, y, z);
const tube = (p, a, b, h, m, x, y, z) => add(p, new THREE.CylinderGeometry(a, b, h, 24), m, x, y, z);
const group = (p, x = 0, y = 0, z = 0) => { const g = new THREE.Group(); g.position.set(x, y, z); p.add(g); return g; };

/* Signs: text drawn on a small canvas. set() redraws only when the words change */
function sign(parent, text, w, h, { bg = null, fg = '#ffffff', size = .5, glow = true } = {}, x = 0, y = 0, z = 0) {
  const cv = document.createElement('canvas'), px = 512;
  cv.width = px; cv.height = Math.round(px * h / w);
  const g = cv.getContext('2d'), tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE[glow ? 'MeshBasicMaterial' : 'MeshLambertMaterial']({ map: tex, transparent: true, toneMapped: false }));
  let shown;
  m.set = (words) => {
    if (words === shown) return;
    shown = words;
    g.clearRect(0, 0, cv.width, cv.height);
    if (bg) { g.fillStyle = bg; g.beginPath(); g.roundRect(0, 0, cv.width, cv.height, cv.height * .12); g.fill(); }
    const lines = String(words).split('\n');
    let f = cv.height * size / lines.length;
    g.font = `700 ${f}px Onest, sans-serif`;
    const wide = max(...lines.map((l) => g.measureText(l).width));
    if (wide > cv.width * .9) { f *= cv.width * .9 / wide; g.font = `700 ${f}px Onest, sans-serif`; }
    g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
    lines.forEach((l, i) => g.fillText(l, cv.width / 2, cv.height / 2 + (i - (lines.length - 1) / 2) * f * 1.15));
    tex.needsUpdate = true;
  };
  m.redraw = () => { const s = shown; shown = null; m.set(s); };
  signs.push(m);
  m.position.set(x, y, z);
  parent.add(m);
  m.set(text);
  return m;
}
const signs = [];

/* The road: a loop with one stop every few steps */
const angle = (u) => u * PI * 2;
const radius = (a) => 50 + 3.5 * sin(a * 3 + .6);
const onRoad = (u, out = 0, y = 0) => { const a = angle(u), r = radius(a) + out; return new THREE.Vector3(cos(a) * r, y, sin(a) * r); };
const outward = (u) => new THREE.Vector3(cos(angle(u)), 0, sin(angle(u)));
const along = (u) => new THREE.Vector3(-sin(angle(u)), 0, cos(angle(u)));

function ribbon(from, to, y, m, parts = 260, u0 = 0, u1 = 1) {
  const p = [], ix = [];
  for (let i = 0; i <= parts; i++) {
    const u = u0 + (u1 - u0) * i / parts;
    for (const o of [from, to]) p.push(...onRoad(u, o, y).toArray());
    if (i < parts) { const k = i * 2; ix.push(k, k + 2, k + 1, k + 1, k + 2, k + 3); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setIndex(ix); g.computeVertexNormals();
  const mesh = new THREE.Mesh(g, m); m.side = THREE.DoubleSide; mesh.receiveShadow = true; scene.add(mesh);
}
const floorMesh = new THREE.Mesh(new THREE.CircleGeometry(330, 72), new THREE.MeshStandardMaterial({ color: C.ground, roughness: .95 }));
floorMesh.rotation.x = -PI / 2; floorMesh.receiveShadow = true; scene.add(floorMesh);
ribbon(-3.6, 3.6, .05, new THREE.MeshStandardMaterial({ color: 0x9a86c8, roughness: .9 }));
ribbon(-2.7, 2.7, .08, new THREE.MeshStandardMaterial({ color: C.road, roughness: .85 }));
for (let i = 0; i < 90; i++) ribbon(-.09, .09, .1, mat(C.gold, .5), 2, i / 90, (i + .45) / 90);
ribbon(27, 32, .06, new THREE.MeshStandardMaterial({ color: C.road, roughness: .85 }));
const lake = new THREE.Mesh(new THREE.CircleGeometry(19, 60), new THREE.MeshStandardMaterial({ color: 0x3f6fe0, roughness: .18, metalness: .35, emissive: 0x2747b8, emissiveIntensity: .5 }));
lake.rotation.x = -PI / 2; lake.position.y = .07; scene.add(lake);

/* Everything else in the city: many boxes in one draw, windows made in the shader */
const dawn = { value: 0 };
const cityMat = new THREE.MeshStandardMaterial({ roughness: .8 });
cityMat.onBeforeCompile = (s) => {
  s.uniforms.dawn = dawn;
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vAt; varying vec3 vN2; varying float vSeed;')
    .replace('#include <begin_vertex>', '#include <begin_vertex>\nvAt = position * vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz)); vN2 = normal; vSeed = instanceMatrix[3].x * 1.7 + instanceMatrix[3].z;');
  s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float dawn; varying vec3 vAt; varying vec3 vN2; varying float vSeed; float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }')
    .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      if (abs(vN2.y) < .5) {
        vec2 w = vec2(abs(vN2.x) > .5 ? vAt.z : vAt.x, vAt.y) / vec2(1.25, 1.55);
        vec2 cell = floor(w), f = fract(w);
        float pane = step(.24, f.x) * step(f.x, .76) * step(.25, f.y) * step(f.y, .78);
        float h = hash(cell + floor(vSeed));
        vec3 warm = mix(vec3(1., .62, .26), vec3(.42, .68, 1.), step(.8, fract(h * 7.)));
        totalEmissiveRadiance += pane * step(.52, h) * warm * mix(.72, .2, dawn);
        diffuseColor.rgb *= 1. - pane * .3;
      }`);
};
{
  const list = [];
  const open = (u) => abs(((u - 10 / COUNT + 1.5) % 1) - .5) < .042;   // nothing blocks the sunrise
  const put = (u, out, w, h, d) => (out > 18 && open(u)) || list.push([onRoad(u, out), w, h, d, angle(u)]);
  for (let i = 0; i < COUNT; i++) for (const [k, h] of [[.5, 5], [.38, 3.4], [.62, 4.2]]) put((i + k) / COUNT, 11 + random() * 3, 3 + random(), h + random() * 5, 4);
  for (let i = 0; i < 74; i++) put(i / 74 + random() * .004, 21 + random() * 2, 3.4 + random() * 1.6, 7 + random() * 12, 4);
  for (let i = 0; i < 250; i++) { const far = random(); put(random(), 37 + far * 90, 5 + random() * 6, 9 + random() ** 2 * 38, 5 + random() * 6); }
  const boxes = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), cityMat, list.length);
  const o = new THREE.Object3D(), tints = [0x6157b0, 0x8a55a4, 0x3f6fa8, 0xb8648c, 0x4f4a9c, 0x35889a].map((c) => new THREE.Color(c));
  list.forEach(([p, w, h, d, a], i) => {
    o.position.set(p.x, h / 2, p.z); o.rotation.y = -a; o.scale.set(d, h, w); o.updateMatrix();
    boxes.setMatrixAt(i, o.matrix); boxes.setColorAt(i, tints[floor(random() * 6)]);
  });
  boxes.frustumCulled = false; scene.add(boxes);
  // Park trees and street lamps
  const trees = 120, tops = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshStandardMaterial({ roughness: .9, flatShading: true }), trees), trunks = new THREE.InstancedMesh(new THREE.CylinderGeometry(.14, .2, 1.6, 7), mat(0x6b3f78), trees);
  const greens = [0x3fc49a, 0x2fa58f, 0x66d6a0, 0xff9f8a].map((c) => new THREE.Color(c));
  for (let i = 0; i < trees; i++) {
    const near = i % 3 === 0, p = near ? onRoad((floor(random() * COUNT) + .4 + random() * .2) / COUNT, -(6 + random() * 9)) : onRoad(random(), -(20.5 + random() * 8)), s = .9 + random() * 1.1;
    o.rotation.set(0, random() * 6, 0); o.position.set(p.x, .8, p.z); o.scale.setScalar(1); o.updateMatrix(); trunks.setMatrixAt(i, o.matrix);
    o.position.y = 1.5 + s * .7; o.scale.set(s, s * 1.2, s); o.updateMatrix(); tops.setMatrixAt(i, o.matrix); tops.setColorAt(i, greens[floor(random() * 3.3)]);
  }
  scene.add(tops, trunks);
  const spots = Array.from({ length: 66 }, (_, i) => (i + .5) / 66).filter((v) => { const f = (v * COUNT + .5) % 1 - .5; return f < -.3 || f > .3; }), n = spots.length, poles = new THREE.InstancedMesh(new THREE.CylinderGeometry(.07, .1, 4, 8), mat(C.ink), n), bulbs = new THREE.InstancedMesh(new THREE.SphereGeometry(.3, 14, 10), mat(0xffc877, 1), n), pools = new THREE.InstancedMesh(new THREE.CircleGeometry(2.6, 24), new THREE.MeshBasicMaterial({ color: 0xffb070, transparent: true, opacity: .13, depthWrite: false }), n);
  for (let i = 0; i < n; i++) {
    const p = onRoad(spots[i], 3.3); o.scale.setScalar(1);
    o.rotation.set(0, 0, 0); o.position.set(p.x, 2, p.z); o.updateMatrix(); poles.setMatrixAt(i, o.matrix);
    o.position.y = 4.1; o.updateMatrix(); bulbs.setMatrixAt(i, o.matrix);
    o.position.y = .13; o.rotation.x = -PI / 2; o.updateMatrix(); pools.setMatrixAt(i, o.matrix);
  }
  scene.add(poles, bulbs, pools);
}
// Cars on the far road
const cars = Array.from({ length: 14 }, (_, i) => {
  const g = group(scene), c = [C.coral, C.gold, C.sky, C.lilac][i % 4];
  block(g, 2.6, .8, 1.3, c, 0, .65, 0, .3); block(g, 1.4, .65, 1.1, C.white, -.1, 1.25, 0, .25);
  ball(g, .16, mat(0xffe9a8, 1), 1.3, .7, .4); ball(g, .16, mat(0xffe9a8, 1), 1.3, .7, -.4);
  g.traverse((m) => { m.castShadow = false; });
  return { g, u: i / 14 + random() * .03, way: i % 2 ? 1 : -1 };
});
/* Sky: night at the start, sunrise at the last stop */
const sunWay = outward(10 / COUNT).setY(.1).normalize();
const sky = new THREE.Mesh(new THREE.SphereGeometry(420, 32, 20), new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { dawn, sun: { value: sunWay } },
  vertexShader: 'varying vec3 d; void main() { d = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
  fragmentShader: `varying vec3 d; uniform float dawn; uniform vec3 sun;
    float hash(vec3 p) { return fract(sin(dot(p, vec3(12.98, 78.23, 37.7))) * 43758.5); }
    void main() {
      vec3 v = normalize(d); float h = max(v.y, 0.);
      vec3 night = mix(vec3(.30, .16, .62), vec3(.045, .035, .2), smoothstep(0., .55, h));
      vec3 day = mix(vec3(1., .55, .38), mix(vec3(.72, .4, .75), vec3(.22, .26, .72), smoothstep(.15, .7, h)), smoothstep(0., .3, h));
      vec3 c = mix(night, day, dawn);
      float s = max(dot(v, sun), 0.);
      c += vec3(1., .5, .25) * pow(s, 6.) * (.12 + .45 * dawn);
      c = mix(c, vec3(1., .93, .75), smoothstep(.9900, .9925, s) * smoothstep(.45, .9, dawn));
      vec3 g = floor(v * 130.); float st = step(.9975, hash(g)) * smoothstep(.5, .1, length(fract(v * 130.) - .5));
      c += st * (1. - dawn) * smoothstep(.05, .3, h);
      gl_FragColor = vec4(c, 1.); #include <colorspace_fragment>
    }`.replace('gl_FragColor = vec4(c, 1.); #include', 'gl_FragColor = vec4(c, 1.);\n#include').replace('<colorspace_fragment>', '<colorspace_fragment>\n'),
}));
scene.add(sky);

/* The robot */
const robot = group(scene);
robot.scale.setScalar(1.35);
const body = group(robot);
const bot = {};
block(body, 1.5, 1.35, 1.05, C.coral, 0, 1.6, 0, .4);
const chest = add(body, new THREE.CircleGeometry(.24, 24), mat(C.gold, 1.6), 0, 1.7, .535);
bot.head = group(body, 0, 2.4, 0);
block(bot.head, 2, 1.45, 1.3, C.white, 0, .72, 0, .45);
block(bot.head, 1.62, 1.02, .2, C.ink, 0, .72, .62, .3);
bot.eyes = [-.38, .38].map((x) => { const e = add(bot.head, new THREE.CapsuleGeometry(.13, .16, 6, 14), mat(0x7fe0ff, 1), x, .82, .72); e.castShadow = false; return e; });
bot.mouth = block(bot.head, .46, .16, .05, mat(0x7fe0ff, 1), 0, .42, .73, .07);
bot.smile = add(bot.head, new THREE.TorusGeometry(.24, .065, 10, 24, PI), mat(0x7fe0ff, 1), 0, .5, .73); bot.smile.rotation.z = PI; bot.smile.castShadow = false;
[-1, 1].forEach((s) => tube(bot.head, .22, .22, .22, C.coral, s * 1.08, .72, 0).rotateZ(PI / 2));
bot.wire = group(bot.head, 0, 1.4, 0);
tube(bot.wire, .05, .05, .6, C.ink, 0, .3, 0); bot.tip = ball(bot.wire, .2, mat(C.coral, 1.3), 0, .72, 0);
bot.arms = [-1, 1].map((s) => { const a = group(body, s * .86, 2.05, 0); add(a, new THREE.CapsuleGeometry(.17, .62, 6, 12), C.white, 0, -.42, 0); ball(a, .26, C.coral, 0, -.95, 0); return a; });
bot.legs = [-1, 1].map((s) => { const l = group(robot, s * .38, 1.05, 0); add(l, new THREE.CapsuleGeometry(.17, .4, 6, 12), C.white, 0, -.35, 0); block(l, .5, .32, .8, C.ink, 0, -.88, .12, .14); return l; });
bot.box = block(body, .95, .75, .8, C.gold, 0, 1.75, 1.05, .1);
bot.box.visible = false;

/* The buildings. Each one gets run(s): s = seconds since the robot arrived, or a big number while idle */
const sites = stops.map((_, i) => {
  const u = i / COUNT, g = group(scene);
  g.position.copy(onRoad(u, 11.5)).addScaledVector(along(u), i === 1 ? 1 : 2.4);
  g.rotation.y = Math.atan2(-cos(angle(u)), -sin(angle(u)));
  return { g, u, run() {} };
});
const base = (g, w, d, c = 0x6c64d0) => block(g, w, .4, d, c, 0, .2, 0, .15);

{ // Start: the name in lights
  const { g } = sites[0];
  base(g, 15, 8);
  [[-5, 7, 0x6a5ccc], [0, 9.5, 0xa75fc0], [5, 6, 0x3f8fc0]].forEach(([x, h, c]) => { block(g, 4.4, h, 4.4, c, x, h / 2 + .4, -1, .3); for (let r = 0; r < h - 2; r += 1.5) for (const k of [-1.2, 0, 1.2]) block(g, .75, .8, .1, mat((r * 2 + k * 5 + x) % 3 > 1 ? 0xffc27a : 0x8fb0ff, .9), x + k, 1.8 + r, 1.22, .05); });
  const arch = add(g, new THREE.TorusGeometry(3.2, .28, 14, 40, PI), mat(C.coral, .8), 0, .3, 3.4);
  const names = ['HELLO', 'WELCOME'].map((t, i) => sign(g, t, 5.4, 1.4, { fg: i ? '#ffc74d' : '#ffffff', size: .8 }, 0, 4.4, 3.5));
  const balloons = [[-6, C.coral], [6.4, C.gold], [3.2, C.lilac]].map(([x, c]) => { const b = group(g, x, 9, 2); ball(b, 1, c, 0, 0, 0).scale.y = 1.18; block(b, .5, .4, .5, C.white, 0, -1.9, 0, .1); return b; });
  sites[0].run = (s, t) => { names[0].visible = floor(t) % 2 === 0; names[1].visible = !names[0].visible; balloons.forEach((b, i) => { b.position.y = 9.5 + sin(t * .7 + i * 2) * .8; }); arch.scale.setScalar(1 + sin(t * 3) * .012); };
}
{ // Procurement: matching boxes leave the shelves and ride into the truck
  const { g } = sites[1];
  base(g, 15, 9);
  block(g, 10, 8.4, .5, 0x6a5ccc, -2, 4.6, -3.4); block(g, 11, .6, 6.4, C.coral, -2, 9, -.6);
  [-7, 3].forEach((x) => block(g, .5, 8.4, 5.4, 0x7a6fe6, x, 4.6, -.9));
  const hues = [0x8f88e8, 0xa59ef2, 0x7f9cf0, 0xc3bdf8];
  for (let r = 0; r < 3; r++) { block(g, 9.4, .18, 1.9, C.ink, -2, 2.9 + r * 2, -2.2, .05); for (let c = 0; c < 7; c++) block(g, .95, .9 + ((r + c * 3) % 3) * .2, 1.1, hues[(r * 2 + c) % 4], -6 + c * 1.33, 3.5 + r * 2, -2.2, .08); }
  block(g, 13, .5, 1.6, C.ink, .5, 1.2, 1.6, .2);
  for (let k = -5; k < 7; k += 2) block(g, .3, 1, 1, 0x8f88e8, k, .7, 1.6, .05);
  const truck = group(g, 8.4, 0, 1.6);
  block(truck, 3, 2.8, 2.8, C.white, 0, 2, 0, .2); block(truck, 1.5, 2, 2.6, C.gold, 2.2, 1.6, 0, .3); [-.8, 2].forEach((x) => [1.2, -1.2].forEach((z) => tube(truck, .5, .5, .3, C.ink, x, .5, z).rotateX(PI / 2)));
  const count = sign(g, '49,000 products', 8, 1.3, { bg: '#1b1850', size: .62 }, -2, 9, 2.7);
  const goods = [[C.sky, -4.67, 7.5], [C.coral, -.7, 5.5], [C.gold, -2, 3.5]].map(([c, x, y], i) => ({ m: block(g, 1.15, 1.1, 1.2, mat(c, .35), x, y, -1.6, .1), x, y, i }));
  const quote = sign(g, 'Quote ready', 5, 1.4, { bg: '#ff9d7a', fg: '#14183f', size: .55 }, 8, 5, 2.4);
  sites[1].run = (s, t) => {
    const k = s > 90 ? 0 : s;
    goods.forEach(({ m, x, y, i }) => {
      const a = ease((k - 1 - i * 1.1) / .8), b = ease((k - 1.8 - i * 1.1) / .7), c = clamp((k - 2.5 - i * 1.1) / 2.4);
      m.position.set(x + (7.6 - x) * c, y + (2.05 - y) * b + sin(a * PI) * .3, -1.6 + a * 3.2);
      m.visible = c < 1; m.rotation.y = a * PI / 2;
    });
    const q = pop((k - 6.8) / .6); quote.scale.setScalar(q || .001); truck.position.y = abs(sin(t * 9)) * .05 * q;
    count.set(k > .6 && k < 3 ? `Searching ${floor(clamp((k - .6) / 1.8) * 49)},000` : '49,000 products');
  };
}
{ // Media mix: four towers trade height
  const { g } = sites[2], now = [48, 22, 18, 12], best = [30, 34, 14, 22];
  base(g, 16, 6);
  const rows = ['Search', 'Social', 'Display', 'Video'].map((n, i) => {
    const x = -5.7 + i * 3.8, c = [C.sky, C.coral, C.lilac, C.gold][i], t = group(g, x, .4, 0);
    const m = block(t, 2.8, 1, 2.8, mat(c, .22), 0, .5, 0, .02); const cap = block(t, 3.1, .35, 3.1, C.white, 0, 1, 0, .12);
    const lines = [0, 1, 2, 3, 4, 5, 6, 7].map((k) => block(t, 2, .28, .08, mat(0xfff2d0, 1), 0, 1 + k * 1.15, 1.42, .03));
    sign(g, n, 3, .9, { bg: '#1b1850', size: .62 }, x, .9, 3.2);
    return { m, cap, lines, pc: sign(t, '', 2.8, 1.3, { size: .85 }, 0, 0, .6) };
  });
  const flag = sign(g, 'Budget now', 6.4, 1.3, { bg: '#ff9d7a', fg: '#14183f', size: .6 }, 1.5, 13.4, 1);
  sites[2].run = (s) => {
    const k = s > 90 ? 0 : ease((s - 3.2) / 2.2);
    rows.forEach((r, i) => {
      const v = now[i] + (best[i] - now[i]) * k, h = v * .215;
      r.m.scale.y = h; r.m.position.y = h / 2; r.cap.position.y = h + .1; r.pc.position.y = h + 1.1; r.pc.set(`${Math.round(v)}%`);
      r.lines.forEach((l) => { l.visible = l.position.y < h - .4; });
    });
    flag.set(k > .5 ? 'Best split' : 'Budget now');
  };
}
{ // Chatbot: a web page the size of a house, with a face
  const { g } = sites[3];
  base(g, 14, 6);
  const f = group(g, 0, 6.4, 0);
  block(f, 13, 9.4, 1.8, C.sky, 0, 0, 0, .8); block(f, 12.2, 1.3, .3, 0x3f62d6, 0, 3.8, .9, .4);
  [0, 1, 2].forEach((i) => ball(f, .24, C.white, -5.3 + i * .75, 3.8, 1.1));
  const eyes = [-2.7, 2.7].map((x) => { const e = group(f, x, 1, .95); const w = ball(e, 1.35, C.white, 0, 0, 0); w.scale.z = .35; const p = ball(e, .62, C.ink, 0, 0, .42); p.scale.z = .4; return { e, p }; });
  const bars = Array.from({ length: 13 }, (_, i) => block(f, .34, 1, .3, C.ink, (i - 6) * .58, -2.4, 1, .16));
  [-4, 4].forEach((x) => block(g, 1, 2, 1, 0x3f62d6, x, 1.2, 0));
  const ask = sign(g, 'Do you ship to Canada?', 6.6, 1.5, { bg: '#1b1850', size: .5 }, 3.4, 13, 1.4), tell = sign(g, 'Yes, in 5 to 7 days.', 6.6, 1.5, { bg: '#ffffff', fg: '#14183f', size: .5 }, 1, 13, 1.4);
  sites[3].run = (s, t) => {
    const live = s < 90, talk = live && s > 3.6 && s < 9;
    ask.scale.setScalar(live && s < 3.6 ? pop((s - 1) / .5) || .001 : .001); tell.scale.setScalar(live ? pop((s - 3.8) / .5) || .001 : .001);
    bars.forEach((b, i) => { b.scale.y = talk ? .35 + abs(sin(t * 9 + i * 1.3) * cos(t * 5.3 + i * .7)) * 2.3 : .25 + .35 * (1 - abs(i - 6) / 6); });
    const blink = t % 3.7 < .13 ? .08 : 1;
    eyes.forEach(({ e, p }) => { e.scale.y = blink; p.position.x = -.45 + sin(t * .6) * .1; p.position.y = -.4; });
    f.position.y = 6.4 + sin(t * 1.4) * .12; f.rotation.z = talk ? sin(t * 4) * .012 : 0;
  };
}
{ // Leads: people jump onto the step that fits them
  const { g } = sites[4];
  base(g, 15, 8);
  const steps = [['A', 0, 6, C.sky], ['B', -4.7, 4, C.lilac], ['C', 4.7, 2.2, C.gold]].map(([n, x, h, c]) => { block(g, 4.4, h, 4.4, c, x, h / 2 + .4, -.4, .25); sign(g, n, 2, 2, { fg: '#14183f', size: .95 }, x, min(h - .6, 4) , 1.85); return { x, h }; });
  const crowd = [[0, 0, C.coral], [1, -1, C.white], [1, 1, C.mint], [2, -1.3, C.lilac], [2, 0, C.white], [2, 1.3, C.sky]].map(([st, dx, c], i) => { const p = group(g); tube(p, .22, .62, 1.5, c, 0, .75, 0); ball(p, .46, 0xffd9bf, 0, 1.75, 0); return { p, st: steps[st], dx, from: -5.6 + i * 2.2, i, x: 0 }; });
  const beam = add(g, new THREE.ConeGeometry(2.4, 9, 32, 1, true), new THREE.MeshBasicMaterial({ color: 0xffe9a8, transparent: true, opacity: .25, side: THREE.DoubleSide, depthWrite: false }), 0, 10.6, -.4);
  beam.castShadow = false;
  const badge = sign(g, 'Call first', 4.6, 1.3, { bg: '#ff9d7a', fg: '#14183f', size: .6 }, 0, 10.6, 1.4);
  sites[4].run = (s, t) => {
    const k = s > 90 ? 0 : s;
    crowd.forEach(({ p, st, dx, from, i }) => {
      const a = ease((k - 1 - i * .55) / .9), top = st.h + .4;
      p.position.set(from + (st.x + dx - from) * a, .4 + (top - .4) * a + sin(a * PI) * 3.2 + (a === 0 ? abs(sin(t * 4 + i)) * .25 : 0), 3 - 3.4 * a);
      if (i === 0 && a === 1) p.position.y += abs(sin(t * 5)) * .6;
    });
    const w = pop((k - 5.2) / .6); beam.visible = w > .1; badge.scale.setScalar(w || .001);
  };
}
{ // Google Ads: a billboard that answers
  const { g } = sites[5];
  base(g, 14, 5);
  [-5, 5].forEach((x) => tube(g, .3, .4, 5, C.ink, x, 2.5, -.4));
  block(g, 14.4, 8.6, 1, C.ink, 0, 7.6, -.4, .4); block(g, 13.4, 7.6, .2, 0x2b2690, 0, 7.6, .15, .2);
  const q = sign(g, '', 12.6, 1.5, { size: .55 }, 0, 10.2, .4);
  const rows = [['Generic, US', '$97', 1, C.coral], ['Webinar, UK', '$64', .66, C.sky], ['Brand, US', '$18', .19, C.gold]].map(([n, v, w, c], i) => ({ n: sign(g, n, 4.6, 1.15, { size: .62 }, -4.2, 8.3 - i * 1.7, .4), b: block(g, 5.4, 1, .3, mat(c, .6), 0, 8.3 - i * 1.7, .45, .12), v: sign(g, v, 2.2, 1.2, { size: .8 }, 5.4, 8.3 - i * 1.7, .5), w }));
  const lamps = Array.from({ length: 13 }, (_, i) => { const l = ball(g, .2, mat(i % 2 ? C.gold : C.coral, .9), -6.6 + i * 1.1, 12.1, 0); l.castShadow = false; return l; });
  const words = 'Which campaigns cost the most per lead?';
  sites[5].run = (s, t) => {
    const k = s > 90 ? 9 : s;
    q.set(words.slice(0, floor(clamp((k - .5) / 2.2) * words.length)) || ' ');
    rows.forEach((r, i) => { const a = ease((k - 3 - i * .4) / .8); r.b.scale.x = max(.01, r.w * a); r.b.position.x = -1.7 + 5.4 * r.w * a / 2; r.n.visible = a > 0; r.v.scale.setScalar(pop((k - 3.6 - i * .4) / .4) || .001); });
    lamps.forEach((l, i) => l.scale.setScalar(floor(t * 4) % 2 === i % 2 ? 1.25 : .7));
  };
}
{ // Enrichment: a building made of facts, with one floor left empty
  const { g } = sites[6];
  base(g, 12, 8);
  const lot = sign(g, 'Northwind Tools', 7.4, 1.4, { bg: '#ffffff', fg: '#14183f', size: .6 }, -1, 1.05, 4.1);
  const floors = [['Industry: industrial', C.sky], ['Employees: 250', C.lilac], ['Revenue: not certain', 0], ['Email: verified', C.gold]].map(([n, c], i) => {
    const f = group(g, -1, 0, 0);
    if (c) block(f, 7.6, 2.3, 5, c, 0, 0, 0, .25);
    else f.add(new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(7.6, 2.2, 5)), new THREE.LineBasicMaterial({ color: 0xffffff })));
    sign(f, n, 6.8, 1.1, { fg: c ? '#14183f' : '#ffffff', size: .72, glow: true }, 0, 0, 2.62);
    return { f, i };
  });
  const roof = group(g, -1, 0, 0); block(roof, 8.2, .5, 5.6, C.coral, 0, 0, 0, .15); tube(roof, .08, .08, 2, C.white, 2.6, 1.2, 0); const flag = block(roof, 1.5, .9, .08, mat(C.mint, .5), 3.4, 1.8, 0, .04);
  const crane = group(g, 5.2, 0, -1); block(crane, .7, 15, .7, C.gold, 0, 7.5, 0, .1); const arm = group(crane, 0, 14.6, 0); block(arm, 10, .6, .6, C.gold, -3.4, 0, 0, .1); const rope = tube(arm, .05, .05, 1, C.white, -6.2, 0, 1);
  sites[6].run = (s, t) => {
    const k = s > 90 ? 9 : s; let low = 15;
    floors.forEach(({ f, i }) => { const a = ease((k - .8 - i * 1.25) / 1.15), rest = 3 + i * 2.45; f.position.y = rest + (14 - rest) * (1 - a); f.visible = a > 0; if (a > 0 && a < 1) low = f.position.y + 1.2; });
    const a = ease((k - 5.8) / .8); roof.position.y = 11.8 + (1 - a) * 4; roof.visible = a > 0; flag.rotation.y = sin(t * 4) * .3;
    const len = max(.6, 14.6 - low); rope.scale.y = len; rope.position.y = -len / 2; lot.position.z = 4.1;
  };
}
{ // JSON-LD: one stamp, many pages
  const { g } = sites[7];
  base(g, 16, 7);
  const press = group(g, -5, 9, 0);
  block(press, 4, 1.2, 4, C.ink, 0, 0, 0, .25); block(press, 3.4, .3, 3.4, mat(C.coral, .5), 0, -.7, 0, .1); tube(press, .5, .5, 4, C.lilac, 0, 2.4, 0); ball(press, 1.15, C.sky, 0, 4.8, 0);
  const lab = sign(press, 'Template', 3.6, .9, { size: .75 }, 0, 0, 2.03);
  const pages = [['/drill', 0], ['/saw', 0], ['/sander', 1]].map(([n, odd], i) => {
    const x = -5 + i * 5, p = group(g, x, .4, 0); block(p, 4, .5, 4.6, C.white, 0, .9, 0, .12);
    const ink = group(p, 0, 1.2, 0);
    (odd ? [[-.9, -.9, 1.5, 2.2], [1, -.9, 1.3, 2.2], [0, 1.2, 3.2, .9]] : [[0, -1.1, 3.2, 1.7], [0, .4, 3.2, .5], [-.6, 1.4, 2, .5]]).forEach(([a, b, w, d]) => block(ink, w, .5, d, mat(odd ? C.gold : C.coral, .3), a, .1, b, .1));
    sign(g, n, 3.8, .95, { bg: '#1b1850', size: .62 }, x, .95, 3.62);
    return { ink, n: sign(g, odd ? 'New layout: AI runs' : 'No AI call', 4.4, 1.05, { bg: odd ? '#ffc74d' : '#ffffff', fg: '#14183f', size: .5 }, x, 4.2, 1) };
  });
  sites[7].run = (s, t) => {
    const k = s > 90 ? 9 : s, i = min(1, floor(max(0, k - 1) / 1.8)), f = clamp((k - 1 - i * 1.8) / 1.8), done = k > 4.7;
    press.position.x = done ? -5 + 5 * (1 - ease((k - 4.7) / 1)) : -5 + 5 * (i ? ease(f / .35) : 0);
    press.position.y = 9 - (done ? 0 : sin(ease((f - .35) / .55) * PI) * 6.4);
    [1.9 + .1, 3.7 + .1].forEach((at, n) => { const on = k > at; pages[n].ink.scale.y = on ? 1 : .001; pages[n].ink.visible = on; pages[n].n.scale.setScalar(pop((k - at - .3) / .4) || .001); });
    const a = pop((k - 5.6) / .7); pages[2].ink.visible = a > .01; pages[2].ink.scale.setScalar(a || .001); pages[2].n.scale.setScalar(a || .001);
  };
}
{ // Skills: a giant toolbox
  const { g } = sites[8];
  base(g, 14, 8);
  block(g, 11.5, 4.4, 5.6, C.coral, 0, 2.6, 0, .5); block(g, 12, .6, 6, 0xd95f45, 0, 4.7, 0, .2); block(g, 2, 1.1, .4, C.gold, 0, 4, 3, .15);
  const lid = group(g, 0, 4.9, -2.9); block(lid, 11.5, .8, 5.6, C.coral, 0, .3, 2.8, .35); add(lid, new THREE.TorusGeometry(1.5, .25, 12, 24, PI), C.ink, 0, .7, 2.8);
  const names = ['Python', 'SQL', 'XGBoost', 'LangGraph', 'RAG', 'Docker', 'AWS', 'FastAPI'];
  const cubes = names.map((n, i) => { const c = group(g); block(c, 2.9, 1.7, 1.7, [C.sky, C.gold, C.lilac, C.mint][i % 4], 0, 0, 0, .3); sign(c, n, 2.7, 1.1, { fg: '#14183f', size: .62 }, 0, 0, .87); return c; });
  sites[8].run = (s, t) => {
    const k = s > 90 ? 9 : s; lid.rotation.x = -ease((k - .6) / .8) * 1.9;
    cubes.forEach((c, i) => { const a = pop((k - 1.2 - i * .3) / .9), col = i % 4, row = floor(i / 4); c.position.set((-4.8 + col * 3.2) * a, 3 + a * (4.4 + row * 2.5) + sin(t * 1.3 + i) * .14 * a, 1.8 * a); c.scale.setScalar(max(.001, a)); });
  };
}
{ // Background: the campus and the office
  const { g } = sites[9];
  base(g, 16, 8);
  block(g, 8, 4.6, 5, C.white, -3.6, 2.7, -.6, .2); const roof = tube(g, .01, 6.2, 2.6, C.coral, -3.6, 6.3, -.6); roof.geometry = new THREE.CylinderGeometry(.01, 5.8, 2.6, 4); roof.rotation.y = PI / 4; roof.scale.z = .75;
  for (let i = 0; i < 5; i++) tube(g, .32, .36, 4, 0xd9d4ff, -6.6 + i * 1.5, 2.6, 2.4);
  sign(g, 'IIT Patna\nM.Tech, AI', 5, 1.9, { bg: '#1b1850', size: .75 }, -3.6, 3.6, 2.95);
  block(g, 5.4, 10.4, 5, 0x5a6cf0, 4.4, 5.6, -.6, .3); for (let r = 0; r < 4; r++) for (const c of [-1.5, 0, 1.5]) block(g, 1, 1, .1, mat(0xffd08a, 1), 4.4 + c, 2.2 + r * 1.7, 1.92, .05);
  sign(g, 'Growth Natives\nsince May 2022', 5, 1.7, { bg: '#ff9d7a', fg: '#14183f', size: .72 }, 4.4, 9.4, 2.1);
  const cap = group(g, -3.6, 9.6, 1); block(cap, 3, .22, 3, C.ink, 0, .5, 0, .08); tube(cap, .9, .8, .8, C.ink, 0, 0, 0); const tassel = tube(cap, .06, .06, 1.2, C.gold, 1.2, 0, 1.2); ball(cap, .16, C.gold, 1.2, -.6, 1.2);
  sites[9].run = (s, t) => { cap.position.y = 9.4 + sin(t * 1.6) * .35; cap.rotation.y = t * .7; };
}
{ // Contact: an open view of the sunrise, with an envelope
  const { g } = sites[10];
  base(g, 14, 7);
  const e = group(g, 1, 5, 0); block(e, 7, 4.6, .8, C.white, 0, 0, 0, .3);
  const tri = new THREE.Shape([[-3.2, 2], [3.2, 2], [0, -.5]].map(([x, y]) => new THREE.Vector2(x, y))); add(e, new THREE.ExtrudeGeometry(tri, { depth: .15, bevelEnabled: true, bevelSize: .1, bevelThickness: .05 }), 0xd9d4ff, 0, 0, .42);
  const seal = ball(e, .65, mat(C.coral, .4), 0, -.4, .7); seal.scale.z = .4;
  const wings = [-1, 1].map((s) => { const w = group(e, s * 3.5, .6, 0); block(w, 2.6, 1.3, .2, C.sky, s * 1.3, 0, 0, .09); block(w, 1.8, .9, .2, C.lilac, s * 1, -.9, 0, .09); return w; });
  sites[10].run = (s, t) => { e.position.y = 5.4 + sin(t * 2) * .5; e.rotation.z = sin(t) * .04; wings.forEach((w, i) => { w.rotation.y = (i ? -1 : 1) * sin(t * 7) * .6; w.rotation.z = (i ? 1 : -1) * sin(t * 7) * .3; }); };
}

/* The tour */
let at = 0, u = -.028, from = 0, to = 0, phase = 'stop', began = 0, playing = !still, walk = 0, facing = 0, yaw = 0, pitch = 0, dragging = null, touched = -99, clock = 0, last = 0, typed = -1;
const portrait = () => camera.aspect < .95;
const lag = () => (portrait() ? .011 : min(.022, .0125 * camera.aspect));       // the robot stands a little left of the building
const restAt = (i) => i / COUNT - lag();
u = restAt(0);
const eye = new THREE.Vector3(), aim = new THREE.Vector3(), wantEye = new THREE.Vector3(), wantAim = new THREE.Vector3();
const stay = (i) => max(9, 3.5 + stops[i].say.split(' ').length * .32);

function show(i) {
  const s = stops[i];
  get('title').textContent = s.title;
  get('sub').textContent = s.sub;
  get('links').hidden = i !== COUNT - 1;
  get('count').textContent = `${s.name}, stop ${i + 1} of ${COUNT}`;
  typed = -1;
  root.classList.remove('moving');
  root.classList.toggle('sunrise', i === COUNT - 1);
  document.querySelectorAll('#map button').forEach((b, n) => b.setAttribute('aria-current', n === i ? 'step' : 'false'));
  history.replaceState(null, '', i ? `#${s.id}` : location.pathname + location.search);
}
function arrive() { phase = 'stop'; began = clock; cue = 0; beeped = 0; show(at); talk(); }
function travel(i) {
  i = (i + COUNT) % COUNT;
  if (i === at && phase === 'stop') return;
  hush();
  at = i; from = u;
  let d = restAt(i) - (u % 1);
  d -= Math.round(d);
  if (d < -.5 + 1e-6) d += 1;
  to = u + d; began = clock; phase = 'walk';
  root.classList.add('moving');
  document.querySelectorAll('#map button').forEach((b, n) => b.setAttribute('aria-current', n === i ? 'step' : 'false'));
  if (still) { u = to; arrive(); snap = true; }
}
let snap = true;

function views(seconds) {
  if (phase === 'walk') {
    const way = Math.sign(to - from) || 1;
    wantEye.copy(onRoad(u - way * .045, -4.5, 5.4)); wantAim.copy(onRoad(u + way * .045, 2.5, 2.8));
    return;
  }
  const c = at / COUNT, far = portrait() ? 31 : 17.5, r = along(c), last = at === COUNT - 1;
  const swing = sin(seconds * .16) * 1.6;
  wantEye.copy(onRoad(c, -far, portrait() ? 8 : 6)).addScaledVector(r, swing - (portrait() ? 0 : 1));
  wantAim.copy(onRoad(c, 9, portrait() ? 3 : (last ? 5.7 : 5.4))).addScaledVector(r, portrait() ? (at === 1 ? 2.8 : 1.5) : -.6);
}

function pose(t, dt) {
  const walking = phase === 'walk', way = Math.sign(to - from) || 1, s = clock - began;
  robot.position.copy(onRoad(u, walking ? 0 : 1.2, .08));
  const goal = walking ? Math.atan2(along(u).x * way, along(u).z * way) : Math.atan2(camera.position.x - robot.position.x, camera.position.z - robot.position.z) + (portrait() ? 0 : .25);
  let turn = goal - facing; turn = Math.atan2(sin(turn), cos(turn));
  facing += turn * (1 - Math.exp(-dt * 7)); robot.rotation.y = facing;
  if (walking) walk += dt * 11;
  const amp = walking ? 1 : 0, chat = !walking && (voiced ? speaking && clock - spokeAt > .1 : typed >= 0 && typed < stops[at].say.length);
  bot.legs.forEach((l, i) => { l.rotation.x += (sin(walk + i * PI) * .8 * amp - l.rotation.x) * .35; });
  body.position.y = walking ? abs(sin(walk)) * .16 : sin(t * 2.2) * .05;
  body.rotation.z = walking ? sin(walk) * .05 : 0; body.rotation.x = walking ? .1 : 0;
  // Arms: swing while walking, wave hello and goodbye, carry a box, or point at the building
  let L = sin(walk) * .8 * amp, R = -sin(walk) * .8 * amp, Lz = -.18, Rz = .18;
  if (!walking) {
    if (at === 0 || at === COUNT - 1) { Rz = 2.6 + sin(t * 7) * .35; }
    else if (at === 1) { L = R = -1.35; Lz = .1; Rz = -.1; }
    else if (at === 4 && s > 5) { Lz = -2.6 + sin(t * 9) * .2; Rz = 2.6 - sin(t * 9) * .2; body.position.y = abs(sin(t * 6)) * .5; }
    else if (at === 3) { Lz = -.5 + sin(t * 3) * .2; Rz = .5 - sin(t * 3) * .2; }
    else { Lz = -.18; Rz = s < 5 ? 2 + sin(t * 2.4) * .12 : .4 + sin(t * 3) * .2; }
  }
  const k = 1 - Math.exp(-dt * 9);
  [[bot.arms[0], L, Lz], [bot.arms[1], R, Rz]].forEach(([a, x, z]) => { a.rotation.x += (x - a.rotation.x) * k; a.rotation.z += (z - a.rotation.z) * k; });
  bot.box.visible = !walking && at === 1;
  const blink = t % 3.1 < .12 ? .1 : 1; bot.eyes.forEach((e) => { e.scale.y = blink; });
  bot.mouth.scale.set(chat ? .7 + abs(sin(t * 7)) * .4 : 1, chat ? .6 + abs(sin(t * 13)) * 2 : 1, 1);
  bot.mouth.visible = chat; bot.smile.visible = !chat;
  bot.head.rotation.z = chat ? sin(t * 2.6) * .06 : 0; bot.head.rotation.y = walking ? sin(t * 1.4) * .25 : 0;
  bot.wire.rotation.z = sin(t * (walking ? 11 : 3)) * (walking ? .25 : .08);
  chest.scale.setScalar(1 + sin(t * 4) * .1);
}

const point = new THREE.Vector3();
function bubble() {
  if (phase !== 'stop') return;
  const say = stops[at].say, n = still ? say.length : min(say.length, floor(max(0, clock - began - .5) * (voiced ? 17 : 34)));
  if (n !== typed) { typed = n; get('said').textContent = say.slice(0, n); get('rest').textContent = say.slice(n); }
  if (portrait()) { get('bubble').style.transform = ''; return; }
  point.copy(robot.position).setY(6.7).project(camera);
  const el = get('bubble'), title = document.querySelector('.head').getBoundingClientRect();
  let x = (point.x + 1) / 2 * innerWidth - 70, y = (1 - point.y) / 2 * innerHeight - el.offsetHeight - 14;
  const tight = y < title.bottom + 10 && x < title.right + 10;
  el.classList.toggle('side', tight);
  if (tight) {   // no room above the robot: speak from beside its head
    point.set(1.75, 0, 0).applyQuaternion(camera.quaternion).add(robot.position).setY(4.3).project(camera);
    x = (point.x + 1) / 2 * innerWidth + 18; y = max(title.bottom + 10, (1 - point.y) / 2 * innerHeight - 40);
  }
  el.style.transform = `translate(${max(24, min(innerWidth - el.offsetWidth - 24, x))}px, ${max(20, min(innerHeight - el.offsetHeight - 76, y))}px)`;
}

const lightWay = new THREE.Vector3(), c1 = new THREE.Color(), nightFog = new THREE.Color(0x34228a), dayFog = new THREE.Color(0xe08a86), nightSun = new THREE.Color(0xbcc4ff), daySun = new THREE.Color(0xffc79a);
function step(dt) {
  clock += dt;
  const s = clock - began;
  if (phase === 'walk') {
    const time = min(6.5, max(2.6, abs(to - from) * COUNT * 3.6)), k = clamp(s / time);
    u = from + (to - from) * (k < .5 ? 2 * k * k : 1 - (2 - 2 * k) ** 2 / 2);
    if (k === 1) { u = ((to % 1) + 1) % 1; if (u > .98) u -= 1; arrive(); }
  } else {
    get('wait').style.transform = `scaleX(${playing ? clamp(s / stay(at)) : 0})`;
    if (playing && s > stay(at) && !(speaking && s < 28) && clock - quietAt > 1.2 && !dragging && clock - touched > 4) travel(at + 1);
  }
  const wantDawn = at === COUNT - 1 ? 1 : (at / COUNT) ** 1.6 * .72;
  dawn.value += (wantDawn - dawn.value) * (snap ? 1 : 1 - Math.exp(-dt * .9));
  const d = dawn.value;
  scene.fog.color.lerpColors(nightFog, dayFog, d);
  hemi.intensity = 1.9 + d * .5; key.intensity = 2.9 + d * .8; key.color.lerpColors(nightSun, daySun, d);
  views(clock);
  const k = snap ? 1 : 1 - Math.exp(-dt * (phase === 'walk' ? 2.1 : 1.9));
  eye.lerp(wantEye, k); aim.lerp(wantAim, k);
  if (!dragging && clock - touched > 4) { yaw *= Math.exp(-dt * 1.6); pitch *= Math.exp(-dt * 1.6); }
  const off = eye.clone().sub(aim).applyAxisAngle(THREE.Object3D.DEFAULT_UP, yaw);
  off.y = max(-aim.y + 1.2, off.y + pitch * off.length());
  camera.position.copy(aim).add(off); camera.lookAt(aim); snap = false;
  lightWay.copy(robot.position).normalize();
  key.target.position.copy(robot.position).addScaledVector(lightWay, 5);
  key.position.copy(key.target.position).addScaledVector(lightWay, -30).addScaledVector(along(u), -18).setY(36);
  pose(clock, dt);
  listen(s);
  // Only the buildings near the robot are drawn and animated
  sites.forEach((site, i) => { const near = abs(((site.u - u + 1.5) % 1) - .5) < .27; site.g.visible = near || i === at; });
  sites.forEach((site, i) => { if (i === at || abs(((site.u - u + 1.5) % 1) - .5) < .16) site.run(i === at && phase === 'stop' ? s : 99, clock); });
  cars.forEach((c) => { c.u += dt * .006 * c.way; c.g.position.copy(onRoad(c.u, c.way > 0 ? 28.4 : 30.6)); c.g.rotation.y = -angle(c.u) - PI / 2 * c.way; });
  sky.position.copy(camera.position);
}
function draw() { renderer.render(scene, camera); bubble(); }

function size() {
  renderer.setPixelRatio(min(devicePixelRatio || 1, innerWidth < 800 ? 1.5 : 1.75));
  renderer.setSize(innerWidth, innerHeight, false);
  camera.aspect = innerWidth / innerHeight; camera.fov = portrait() ? 50 : 40; camera.updateProjectionMatrix();
  if (phase === 'stop') u = restAt(at);
  snap = true;
}
let slow = 0;
function frame(now) {
  requestAnimationFrame(frame);
  if (!root.classList.contains('tour') || document.hidden) { last = now; return; }
  const real = (now - last) / 1000; last = now;
  step(min(real, .08)); draw();
  // Slower computers: drop the resolution, then the shadows
  slow = real > .034 ? slow + 1 : max(0, slow - 1);
  if (slow > 50) { slow = 0; if (renderer.getPixelRatio() > 1) renderer.setPixelRatio(1); else if (key.castShadow) key.castShadow = false; }
}

/* Sound: off until the visitor turns it on, because browsers block sound before a click.
   Dot speaks with the browser's own voice. Without one, it chatters in beeps. */
let audio = null, out = null, loud = false, speaking = false, voiced = false, spokeAt = 0, lastStep = 0, cue = 0, beeped = 0;
const synth = window.speechSynthesis;
function tone(from, to, long, { type = 'sine', vol = .12, wait = 0 } = {}) {
  if (!loud || !audio) return;
  const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime + wait;
  o.type = type;
  o.frequency.setValueAtTime(from, t); o.frequency.exponentialRampToValueAtTime(to, t + long);
  g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + .012); g.gain.exponentialRampToValueAtTime(.0001, t + long);
  o.connect(g).connect(out); o.start(t); o.stop(t + long + .03);
}
const sounds = {
  step: () => tone(150, 62, .09, { type: 'triangle', vol: .16 }),
  hello: () => { tone(520, 780, .11, { type: 'triangle' }); tone(780, 1180, .15, { type: 'triangle', wait: .12 }); },
  pop: () => tone(330, 900, .1, { vol: .1 }),
  hop: () => tone(260, 620, .16, { type: 'triangle', vol: .08 }),
  stamp: () => { tone(120, 38, .28, { vol: .4 }); tone(900, 200, .05, { type: 'square', vol: .03 }); },
  rise: () => tone(170, 520, 1.6, { type: 'triangle', vol: .06 }),
  done: () => [523, 659, 784].forEach((f, i) => tone(f, f, .22, { type: 'triangle', vol: .09, wait: i * .1 })),
};
// What to play at each stop: seconds after arriving, then the sound
const cues = {
  procurement: [[1.2, 'pop'], [2.3, 'pop'], [3.4, 'pop'], [6.9, 'done']], mix: [[3.2, 'rise'], [5.4, 'done']], chatbot: [[1, 'pop'], [3.8, 'pop']],
  leads: [[1.2, 'hop'], [1.8, 'hop'], [2.3, 'hop'], [2.9, 'hop'], [3.4, 'hop'], [4, 'hop'], [5.3, 'done']], 'google-ads': [[3.2, 'pop'], [3.6, 'pop'], [4, 'pop']],
  enrichment: [[1.8, 'pop'], [3.1, 'pop'], [5.6, 'pop'], [6.6, 'done']], 'json-ld': [[2, 'stamp'], [3.8, 'stamp'], [5.7, 'done']],
  skills: [[1.2, 'rise'], [3.6, 'done']], contact: [[.6, 'done']],
};
function pickVoice() {
  const all = synth ? synth.getVoices().filter((v) => /^en/i.test(v.lang)) : [];
  return ['Google US English', 'Samantha', 'Aria', 'Jenny', 'Zira', 'Google UK English Female'].map((n) => all.find((v) => v.name.includes(n))).find(Boolean) || all.find((v) => /US/.test(v.lang)) || all[0];
}
synth?.getVoices();   // some browsers load their voices only after the first request
function hush() { speaking = false; voiced = false; synth?.cancel(); }
function talk() {
  hush();
  if (!loud || phase !== 'stop') return;
  sounds.hello();
  const voice = pickVoice();
  if (!voice) return;
  const words = stops[at].say.replace(/XGBoost/g, 'X G Boost').replace(/LangGraph/g, 'Lang Graph').replace(/([MB])\.Tech/g, '$1 Tech').replace(/IIT/g, 'I I T');
  const line = new SpeechSynthesisUtterance(words);
  Object.assign(line, { voice, lang: voice.lang, pitch: 1.5, rate: 1.05, volume: 1 });
  const mine = current = line;
  line.onstart = () => { if (mine === current) spokeAt = clock; };
  line.onend = () => { if (mine === current) { speaking = false; quietAt = clock; } };
  line.onerror = (e) => { if (mine === current) { speaking = false; if (!/interrupted|canceled/.test(e.error)) voiced = false; } };
  speaking = voiced = true; spokeAt = clock;
  setTimeout(() => { if (mine === current && loud) synth.speak(line); }, 330);
}
let current = null, quietAt = -9;
function listen(s) {
  if (!loud) return;
  if (phase === 'walk') { const n = floor(walk / PI); if (n !== lastStep) { lastStep = n; sounds.step(); } return; }
  const list = cues[stops[at].id] || [];
  while (cue < list.length && s >= list[cue][0]) { if (s - list[cue][0] < .5) sounds[list[cue][1]](); cue++; }
  if (!voiced && typed > beeped + 2 && typed < stops[at].say.length) { beeped = typed; const c = stops[at].say.charCodeAt(typed); if (c > 64) { const f = 380 + (c * 37) % 420; tone(f, f * 1.15, .06, { type: 'square', vol: .035 }); } }
}
function setLoud(on) {
  loud = on;
  if (on) {
    if (!audio) { audio = new (window.AudioContext || window.webkitAudioContext)(); out = audio.createGain(); out.gain.value = .8; out.connect(audio.destination); }
    audio.resume();
    if (phase === 'stop') arrive();   // start this stop again, so nothing is missed
  } else hush();
  get('sound').textContent = on ? 'Turn sound off' : 'Turn sound on';
  get('sound').setAttribute('aria-pressed', on);
}
get('sound').addEventListener('click', () => setLoud(!loud));
addEventListener('pagehide', hush);
document.addEventListener('visibilitychange', () => { if (document.hidden) hush(); else if (loud) talk(); });

/* Controls */
stops.forEach((s, i) => {
  const b = Object.assign(document.createElement('button'), { type: 'button', title: s.name });
  b.append(Object.assign(document.createElement('span'), { textContent: s.name }));
  b.addEventListener('click', () => travel(i));
  get('map').append(b);
});
function setPlaying(on) { playing = on; if (on) { began = min(began, clock); touched = -99; } get('play').textContent = on ? 'Pause' : 'Play'; }
get('play').addEventListener('click', () => setPlaying(!playing));
get('read').addEventListener('click', () => { get('read').href = `classic/${at ? `#${stops[at].id}` : ''}`; });
addEventListener('keydown', (e) => {
  if (!root.classList.contains('tour') || e.altKey || e.ctrlKey || e.metaKey) return;
  if (e.key === 'ArrowRight') travel(at + 1);
  if (e.key === 'ArrowLeft') travel(at - 1);
  if (e.key === ' ' && !e.target.closest('button, a')) { e.preventDefault(); setPlaying(!playing); }
});
canvas.addEventListener('pointerdown', (e) => { dragging = { x: e.clientX, y: e.clientY, yaw, pitch, far: 0 }; canvas.setPointerCapture(e.pointerId); });
canvas.addEventListener('pointermove', (e) => {
  if (!dragging) return;
  const dx = e.clientX - dragging.x, dy = e.clientY - dragging.y;
  dragging.far = max(dragging.far, abs(dx) + abs(dy));
  yaw = max(-1.1, min(1.1, dragging.yaw - dx * .004)); pitch = max(-.25, min(.6, dragging.pitch + dy * .003));
});
const ray = new THREE.Raycaster();
canvas.addEventListener('pointerup', (e) => {
  if (dragging && dragging.far < 6) {   // a click on a building walks there
    ray.setFromCamera(new THREE.Vector2(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2), camera);
    const hit = sites.findIndex(({ g }) => ray.intersectObject(g, true).length);
    if (hit >= 0 && hit !== at) travel(hit);
  } else touched = clock;
  dragging = null;
});
canvas.addEventListener('pointercancel', () => { dragging = null; });
addEventListener('hashchange', () => { const i = stops.findIndex((s) => s.id === location.hash.slice(1)); if (i >= 0 && i !== at) travel(i); });
addEventListener('resize', size);
canvas.addEventListener('webglcontextlost', () => { root.classList.remove('tour'); classic(); });

const asked = stops.findIndex((s) => s.id === location.hash.slice(1));
root.classList.add('tour');
get('read').hidden = false;   // without 3D the page stays as plain text
if (asked > 0) { at = asked; u = restAt(asked); }
size(); arrive(); setPlaying(playing);
sites.forEach((s) => s.run(99, 0));
facing = Math.atan2(-robot.position.x, -robot.position.z);
document.fonts?.load('700 40px Onest').then(() => signs.forEach((s) => s.redraw()));
requestAnimationFrame((now) => { last = now; frame(now); });
