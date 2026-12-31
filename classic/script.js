const get = (id) => document.getElementById(id);
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
document.documentElement.classList.add('js');

/* 3D scene: one set of points that rearranges to match the topic.
   Each shape returns [x, y, z, colour], where colour runs from 0 (blue) to 1 (coral). */
const COUNT = 2704;
const SIDE = 52;
const random = (() => { let s = 7; return () => (s = (s * 16807) % 2147483647) / 2147483647; })();
const spread = () => (random() + random() + random() - 1.5) / 1.5;

const hubs = Array.from({ length: 16 }, (_, i) => {
  const y = 1 - (2 * i + 1) / 16;
  const r = Math.sqrt(1 - y * y);
  return [r * Math.cos(i * 2.4), y, r * Math.sin(i * 2.4)];
});
const distance = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const edges = hubs.flatMap((hub, i) => hubs
  .map((other, j) => [distance(hub, other), i, j])
  .filter(([, , j]) => j !== i).sort((a, b) => a[0] - b[0]).slice(0, 3));

const shapes = {
  // Sales rising and levelling off as spend grows in two channels
  marketing: (i) => {
    const u = (i % SIDE) / (SIDE - 1);
    const v = Math.floor(i / SIDE) / (SIDE - 1);
    const sales = (1 - Math.exp(-u * 4)) * 0.55 + (1 - Math.exp(-v * 2.2)) * 0.5;
    return [(u - 0.5) * 2.1, sales * 1.7 - 0.85, (v - 0.5) * 2.1, sales];
  },
  // Three groups of leads: grades A, B and C
  leads: (i) => {
    const grade = i % 6 < 1.5 ? 0 : i % 6 < 3.5 ? 1 : 2;
    const [x, y, z, size, colour] = [[0.8, 0.72, 0.2, 0.3, 1], [0, 0.05, -0.35, 0.4, 0.55], [-0.8, -0.62, 0.2, 0.52, 0]][grade];
    return [x + spread() * size, y + spread() * size, z + spread() * size, colour];
  },
  // Agents and tools passing work to each other
  agents: (i) => {
    if (i % 3 === 0) {
      const hub = hubs[(i / 3) % hubs.length];
      return [...hub.map((n) => n * 1.02 + spread() * 0.09), 1];
    }
    const [, a, b] = edges[i % edges.length];
    const t = random();
    return [0, 1, 2].map((k) => (hubs[a][k] + (hubs[b][k] - hubs[a][k]) * t) * 1.02).concat(0.1);
  },
  // A rising path with a turn for each year
  experience: (i) => {
    const t = i / COUNT;
    const angle = t * Math.PI * 9;
    const r = 0.95 - t * 0.35;
    return [Math.cos(angle) * r + spread() * 0.06, t * 2 - 1 + spread() * 0.05, Math.sin(angle) * r + spread() * 0.06, t];
  },
};

const canvas = get('scene');
const pen = canvas.getContext('2d');
const palette = Array.from({ length: 24 }, (_, i) => {
  const t = i / 23;
  return `rgb(${[[120, 160, 255], [255, 157, 122]].reduce((a, b) => a.map((n, k) => Math.round(n + (b[k] - n) * t)))})`;
});
const build = (name) => Array.from({ length: COUNT }, (_, i) => shapes[name](i));
let target = build('marketing');
const points = target.map(([x, , z]) => [x * 1.6, -1, z * 1.6, 0]);
let width, height, last = 0, turn = 0.6, tiltX = 0, tiltY = 0, aimX = 0, aimY = 0;
let paused = reduced, visible = true, frame = 0;

function resize() {
  const ratio = Math.min(devicePixelRatio || 1, 2);
  width = canvas.clientWidth;
  height = canvas.clientHeight;
  canvas.width = width * ratio;
  canvas.height = height * ratio;
  pen.setTransform(ratio, 0, 0, ratio, 0, 0);
  if (paused) draw();
}

function draw() {
  const phone = width <= 820;
  const scale = phone ? Math.min(width * 0.25, 108) : Math.min(width * 0.195, height * 0.33);
  const centreX = phone ? width / 2 : width * 0.765;
  const centreY = phone ? 200 : height * 0.5;
  const yaw = turn + tiltX;
  const pitch = 0.42 + tiltY;
  const [cy, sy, cp, sp] = [Math.cos(yaw), Math.sin(yaw), Math.cos(pitch), Math.sin(pitch)];
  pen.clearRect(0, 0, width, height);
  for (const [x, y, z, colour] of points) {
    const x1 = x * cy - z * sy;
    const z1 = x * sy + z * cy;
    const y1 = y * cp + z1 * sp;
    const depth = 3.6 / (3.6 - y * sp + z1 * cp);
    const size = Math.max(0.7, (phone ? 1.5 : 2.3 * Math.max(1, width / 1280)) * depth * depth);
    pen.globalAlpha = Math.max(0.35, Math.min(1, (depth - 0.55) * 1.7));
    pen.fillStyle = palette[Math.max(0, Math.min(23, Math.round(colour * 23)))];
    pen.fillRect(centreX + x1 * scale * depth, centreY - y1 * scale * depth, size, size);
  }
}

function tick(now) {
  const dt = Math.min(now - last, 50) / 1000;
  last = now;
  const ease = 1 - Math.exp(-dt * 4);
  for (let i = 0; i < COUNT; i++) for (let k = 0; k < 4; k++) points[i][k] += (target[i][k] - points[i][k]) * ease;
  turn += dt * 0.16;
  tiltX += (aimX - tiltX) * ease;
  tiltY += (aimY - tiltY) * ease;
  draw();
  frame = !paused && visible ? requestAnimationFrame(tick) : 0;
}

function run() {
  if (paused || !visible || frame) return;
  last = performance.now();
  frame = requestAnimationFrame(tick);
}

function show(shape) {
  target = build(shape);
  if (paused) { target.forEach((p, i) => { points[i] = [...p]; }); draw(); }
}

const motion = get('motion');
const labelMotion = () => { motion.textContent = paused ? 'Play motion' : 'Pause motion'; };
motion.addEventListener('click', () => { paused = !paused; labelMotion(); run(); });
document.querySelector('.hero').addEventListener('pointermove', (e) => {
  aimX = (e.clientX / width - 0.5) * 0.7;
  aimY = (e.clientY / height - 0.5) * 0.35;
});
new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; run(); }).observe(canvas);
addEventListener('resize', resize);
labelMotion();
if (paused) show('marketing');
resize();

/* Ask bar: matches a question to one of the prepared answers below. */
const topics = {
  marketing: { shape: 'marketing', words: /market|spend|budget|mmm|media|attribution|roi|channel|result|forecast/, link: ['#mix', 'See the media mix model'],
    text: 'I built a media mix model that raised conversions by 15% and cut marketing spend by 20%. It finds the point where each channel stops paying off, which is the curve you see here. My attribution work improved campaign efficiency by another 10%.' },
  leads: { shape: 'leads', words: /lead|scor|sales|crm|hubspot|salesforce|predict|machine|\bml\b|model/, link: ['#leads', 'See lead scoring'],
    text: 'I built a platform that grades leads A, B or C by how likely they are to buy, so sales teams call the right people first. It raised sales conversions by 20%.' },
  agents: { shape: 'agents', words: /agent|\bai\b|genai|llm|\brag\b|chat|bot|gpt|langgraph|mcp|voice|quote|procure/, link: ['#procurement', 'See the AI agents'],
    text: 'I have built agents that turn customer requests into quotes, talk to website visitors and answer questions about live Google Ads data. Most of them run on LangGraph.' },
  ads: { shape: 'agents', words: /\bads?\b|google/, link: ['#google-ads', 'See the Google Ads server'],
    text: 'I have built a server that lets AI agents query live Google Ads data in plain language, so people can ask about their campaigns without writing queries.' },
  enrichment: { shape: 'leads', words: /enrich|company data|company profile|scrap|knowledge hub/, link: ['#enrichment', 'See the lead enrichment platform'],
    text: 'I built a platform that turns a company name or website into a full profile and finds verified work emails. It has its own knowledge hub, and rules that remove duplicates and leave uncertain values blank.' },
  markup: { shape: 'agents', words: /\bseo\b|json|schema|markup|structured data/, link: ['#json-ld', 'See the JSON-LD agent'],
    text: 'I built an agent that adds structured markup to websites for search engines. The AI writes one template per page type and fills similar pages without another AI call, which keeps the cost down.' },
  skills: { shape: 'agents', words: /skill|tool|stack|python|sql|tech|docker|aws|cloud|language|database/, link: ['#skills', 'See all my skills'],
    text: 'I work mainly in Python and SQL. I use XGBoost and LightGBM for prediction, LangGraph for agents, and FastAPI, Docker and AWS to put them into production.' },
  contact: { shape: 'experience', words: /contact|email|hire|reach|talk to you|linkedin|available/, link: ['#contact', 'Go to contact details'],
    text: 'Email is the best way to reach me. You can also find me on LinkedIn.' },
  experience: { shape: 'experience', words: /experience|year|work|job|company|career|educat|degree|stud|college|who|about|background|certif/, link: ['#background', 'See my background'],
    text: 'I have been a data scientist at Growth Natives since May 2022. I studied computer science at Lovely Professional University, then AI and data science at IIT Patna.' },
};
const order = ['contact', 'enrichment', 'markup', 'marketing', 'ads', 'agents', 'leads', 'skills', 'experience'];

function reply(text, link) {
  const box = get('answer');
  const line = document.createElement('p');
  text.split(' ').forEach((word, i) => {
    const span = document.createElement('span');
    span.className = 'word';
    span.style.setProperty('--i', i);
    span.textContent = word;
    line.append(span, ' ');
  });
  const more = document.createElement('p');
  const a = document.createElement('a');
  [a.href, a.textContent] = link;
  more.append(a);
  box.replaceChildren(line, more);
}

function answer(name) {
  document.querySelectorAll('#chips button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.topic === name));
  if (!name) return reply('I haven\'t written an answer to that one. Try one of the topics above, or email me your question.', ['#contact', 'Go to contact details']);
  show(topics[name].shape);
  reply(topics[name].text, topics[name].link);
}

get('chips').addEventListener('click', (e) => { if (e.target.dataset.topic) answer(e.target.dataset.topic); });
get('ask').addEventListener('submit', (e) => {
  e.preventDefault();
  const input = get('question');
  const question = (input.value.trim() || input.placeholder).toLowerCase();
  answer(order.find((name) => topics[name].words.test(question)));
});

/* Budget example: sample shares for each channel. */
const mixes = { now: [48, 22, 18, 12], best: [30, 34, 14, 22] };
const names = ['Search', 'Social', 'Display', 'Video'];
const colours = ['#8fb4ff', '#ff9d7a', '#c9b6ff', '#ffd98a'];
const rows = names.map((name, i) => {
  const row = document.createElement('p');
  row.style.setProperty('--c', colours[i]);
  row.append(Object.assign(document.createElement('span'), { textContent: name }), document.createElement('i'), document.createElement('b'));
  get('bars').append(row);
  return row;
});
function showMix(key) {
  rows.forEach((row, i) => { row.style.setProperty('--v', mixes[key][i]); row.lastChild.textContent = `${mixes[key][i]}%`; });
  document.querySelectorAll('[data-mix]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.mix === key));
}
document.querySelectorAll('[data-mix]').forEach((b) => b.addEventListener('click', () => showMix(b.dataset.mix)));
showMix('now');

/* Play each project example once, when it comes into view. */
const watcher = new IntersectionObserver((entries) => entries.forEach((entry) => {
  if (!entry.isIntersecting) return;
  entry.target.classList.add('seen');
  watcher.unobserve(entry.target);
}), { threshold: 0.35 });
document.querySelectorAll('.show').forEach((el) => watcher.observe(el));
