const root = document.documentElement;
const get = (id) => document.getElementById(id);
const book = get('book'), desk = get('desk');
const pages = [...book.querySelectorAll('.page')];
const boards = book.querySelectorAll('.board');
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
root.classList.add('js');
pages.forEach((page, i) => {
  if (page.classList.contains('cover')) return;
  page.append(Object.assign(document.createElement('span'), { className: 'folio', textContent: i }));
});

let single = false, at = 0, W = 0, H = 0;
let leaf = null;                 // the leaf being turned: { from, to, forward, t, strips }
let queue = null, frame = 0;     // where to go next, and the running animation
const last = () => (single ? pages.length - 1 : pages.length / 2);
const right = (s) => (single ? pages[s] : pages[2 * s]);
const left = (s) => (single ? undefined : pages[2 * s - 1]);
const spreadOf = (i) => (single ? i : Math.ceil(i / 2));
const firstOf = (s) => (single ? s : Math.max(0, 2 * s - 1));
const clamp = (n) => Math.max(0, Math.min(1, n));
const smooth = (n) => n * n * (3 - 2 * n);

/* Size: fill the window, then set one font size that scales everything */
function size() {
  if (!root.classList.contains('book')) return;
  finish();
  const page = firstOf(at), was = single;
  single = innerWidth < 900 || innerWidth < innerHeight;
  root.classList.toggle('single', single);
  if (single !== was) at = spreadOf(page);
  const barH = get('bar').offsetHeight;
  H = Math.max(single ? 540 : 480, innerHeight - barH - (single ? 34 : 64));
  W = single ? Math.min(innerWidth - 34, H * .8) : Math.min((innerWidth - 90) / 2, H * 1.02);
  book.style.setProperty('--w', `${W}px`);
  book.style.setProperty('--h', `${H}px`);
  book.style.fontSize = `${single ? Math.min(W / 21.5, H / 38) : Math.min(W / 34, H / 39)}px`;
  desk.style.minHeight = `${H + 30}px`;
  settle();
}

const shiftOf = (s) => (single ? 0 : s === 0 ? -W / 2 : s === last() ? W / 2 : 0);
let tiltX = 0, tiltY = 0;
function place(shift) { book.style.transform = `translateX(${shift}px) rotateX(${tiltX}deg) rotateY(${tiltY}deg)`; book.dataset.x = shift; }

function slots(l, r) {
  pages.forEach((p) => {
    p.classList.toggle('left', p === l);
    p.classList.toggle('right', p === r);
    if (p !== l && p !== r) p.classList.remove('up');
  });
}
function edges(l, r) {
  const read = at / last();
  boards[0].classList.toggle('on', !single && l);
  boards[1].classList.toggle('on', r);
  boards[0].style.setProperty('--k', read);
  boards[1].style.setProperty('--k', 1 - read);
}

/* The book at rest */
function settle() {
  slots(left(at), right(at));
  edges(at > 0, at < last() || single);
  place(shiftOf(at));
  [left(at), right(at)].forEach((p) => p && p.classList.add('up'));
  const shown = [left(at), right(at)].filter(Boolean);
  get('where').textContent = at === 0 ? 'Cover' : at === last() ? 'The end' : `${shown[0].dataset.title}, page ${firstOf(at)} of ${pages.length - 2}`;
  get('prev').disabled = at === 0;
  get('next').disabled = at === last();
  get('next').textContent = at === 0 ? 'Open the book' : 'Next page';
  const id = shown.map((p) => p.id).find(Boolean);
  if (id && id !== 'top') history.replaceState(null, '', `#${id}`);
  else if (at === 0 && location.hash) history.replaceState(null, '', location.pathname + location.search);
}

function copy(page, back) {
  const c = page ? page.cloneNode(true) : Object.assign(document.createElement('div'), { className: 'page' });
  c.classList.remove('left', 'right');
  if (back) c.classList.add('rev');
  c.removeAttribute('id');
  c.querySelectorAll('[id]').forEach((el) => el.removeAttribute('id'));
  return c;
}

/* Lift the leaf between two spreads. t = 0 is flat on the right, t = 1 flat on the left. */
function lift(to) {
  const low = Math.min(at, to), forward = to > at;
  const front = right(low), back = left(low + 1);
  const stiff = front.classList.contains('hard');
  const n = stiff ? 1 : 12, w = W / n;
  const el = Object.assign(document.createElement('div'), { id: 'leaf', className: stiff ? 'stiff' : '' });
  el.inert = true;
  el.setAttribute('aria-hidden', 'true');
  let parent = el;
  const strips = Array.from({ length: n }, (_, i) => {
    const strip = document.createElement('div');
    strip.className = 'strip';
    strip.style.cssText = `left:${i ? w : 0}px;width:${w}px`;
    [['f', front, -i * w], ['b', back, -(W - (i + 1) * w)]].forEach(([side, page, x]) => {
      const face = document.createElement('div');
      face.className = `face ${side}`;
      const c = copy(page, side === 'b');
      c.style.left = `${x}px`;
      face.append(c, document.createElement('u'));
      strip.append(face);
    });
    parent.append(strip);
    return (parent = strip);
  });
  book.append(el);
  root.classList.add('turning');
  slots(left(low), right(low + 1));
  pages.forEach((p) => p.classList.remove('up'));
  edges(low > 0, low + 1 < last() || (single && low + 1 <= last()));
  leaf = { el, strips, low, to, forward, stiff, t: forward ? 0 : 1 };
  bend(leaf.t);
}

function bend(t) {
  const { strips, stiff, forward, low, el } = leaf, n = strips.length;
  leaf.t = t;
  let before = 0;
  const shades = [];
  strips.forEach((strip, i) => {
    // The free edge leads and the spine follows, which curls the paper
    const lag = stiff ? 0 : .42 * (1 - i / (n - 1));
    const p = forward ? t : 1 - t;
    const own = smooth(clamp(p * 1.42 - lag));
    const turned = stiff ? smooth(p) : own;
    const angle = -180 * (forward ? turned : 1 - turned);
    strip.style.transform = `rotateY(${angle - before}deg)`;
    before = angle;
    shades.push(Math.sin(-angle * Math.PI / 180) * .18);
  });
  // Blend each strip's shade into its neighbours, so the curl looks smooth
  const mid = (i, j) => (((shades[i] ?? shades[j]) + shades[j]) / 2).toFixed(3);
  strips.forEach((strip, i) => {
    strip.style.setProperty('--s', mid(i - 1, i));
    strip.style.setProperty('--e', mid(i + 1, i));
  });
  el.style.transform = `translateZ(${2 + Math.sin(t * Math.PI) * 6}px)`;
  const a = shiftOf(low), b = shiftOf(low + 1);
  place(a + (b - a) * smooth(t));
  // The page being uncovered starts to stand up before the leaf lands
  const next = forward ? right(low + 1) : left(low);
  if (next && (forward ? t > .72 : t < .28)) next.classList.add('up');
}

function finish() {
  if (!leaf) return;
  cancelAnimationFrame(frame);
  if (!leaf.back) at = leaf.to;
  leaf.el.remove();
  leaf = null;
  root.classList.remove('turning');
  settle();
}

/* Animate the lifted leaf to its end, or back where it came from */
function run(ms, back = false) {
  leaf.back = back;
  const start = leaf.t, end = leaf.forward !== back ? 1 : 0;
  const time = Math.max(120, ms * Math.abs(end - start));
  let began = 0;
  const step = (now) => {
    began ||= now;
    const k = clamp((now - began) / time);
    bend(start + (end - start) * (start === 0 || start === 1 ? k : 1 - (1 - k) ** 2));
    if (k < 1) { frame = requestAnimationFrame(step); return; }
    finish();
    follow();
  };
  frame = requestAnimationFrame(step);
}

function follow() {
  if (queue === null || queue === at) { queue = null; return; }
  const far = Math.abs(queue - at), way = Math.sign(queue - at);
  if (far > 4) { at = queue - way * 4; settle(); }   // riffle through at most four leaves
  lift(at + way);
  run(far > 1 ? 330 : leaf.stiff ? 1300 : 1050);
}
function go(s) {
  stopOpening();
  s = Math.max(0, Math.min(last(), s));
  if (still) { at = s; settle(); return; }
  queue = s;
  if (!leaf) follow();
}
const step = (way) => go((queue ?? at) + way);
get('next').addEventListener('click', () => step(1));
get('prev').addEventListener('click', () => step(-1));

function visit(id) {
  const i = pages.findIndex((p) => p.id === id);
  if (i >= 0) go(spreadOf(i));
}
const isBook = () => root.classList.contains('book');
document.addEventListener('click', (e) => {
  const link = e.target.closest('a[href^="#"]');
  if (link && isBook()) { e.preventDefault(); visit(link.hash.slice(1)); }
});
addEventListener('hashchange', () => isBook() && visit(location.hash.slice(1)));
addEventListener('keydown', (e) => {
  if (!isBook() || e.target.matches('input') || e.altKey || e.ctrlKey || e.metaKey) return;
  const way = { ArrowRight: 1, PageDown: 1, ArrowLeft: -1, PageUp: -1 }[e.key];
  if (way) { e.preventDefault(); step(way); }
  if (e.key === 'Home') go(0);
  if (e.key === 'End') go(last());
});

/* Scrolling turns pages too, unless the window is too short and really scrolls */
let rolled = 0, rest = 0;
addEventListener('wheel', (e) => {
  if (!isBook() || e.ctrlKey || root.scrollHeight > innerHeight + 4) return;
  const now = performance.now();
  if (leaf || now - rest < 350) { if (leaf) rest = now; rolled = 0; return; }
  rolled += Math.abs(e.deltaY) > Math.abs(e.deltaX) ? e.deltaY : e.deltaX;
  if (Math.abs(rolled) > 70) { step(Math.sign(rolled)); rolled = 0; }
}, { passive: true });

/* Drag a page by its outer half, or swipe on a phone */
let drag = null;
desk.addEventListener('pointerdown', (e) => {
  if (!isBook() || leaf || still || e.button || e.target.closest('a, button, input')) return;
  const box = desk.getBoundingClientRect();
  const x = (e.clientX - box.left) / box.width;
  if (e.pointerType === 'mouse' && x > .3 && x < .7) return;
  drag = { x: e.clientX, y: e.clientY, id: e.pointerId, side: x > .5 ? 1 : -1, touch: e.pointerType !== 'mouse', when: e.timeStamp };
  if (!drag.touch) e.preventDefault();
});
addEventListener('pointermove', (e) => {
  if (!drag || e.pointerId !== drag.id) return tilt(e);
  const dx = e.clientX - drag.x;
  if (!leaf) {
    if (Math.abs(dx) < 8) return;
    const way = dx < 0 ? 1 : -1;
    if ((!drag.touch && way !== drag.side) || at + way < 0 || at + way > last()) { drag = null; return; }
    stopOpening();
    lift(at + way);
    drag.way = way;
  }
  const far = clamp(-dx * drag.way / (W * (single ? 1 : 1.7)));
  bend(leaf.forward ? far : 1 - far);
});
function drop(e) {
  if (!drag || e.pointerId !== drag.id) return;
  const d = drag;
  drag = null;
  if (leaf) {
    const done = leaf.forward ? leaf.t : 1 - leaf.t;
    const quick = Math.abs(e.clientX - d.x) / (e.timeStamp - d.when) > .45;
    run(900, e.type === 'pointercancel' || !(done > .33 || quick));
  } else if (!d.touch && Math.abs(e.clientX - d.x) < 8 && e.type === 'pointerup') step(d.side);
}
addEventListener('pointerup', drop);
addEventListener('pointercancel', drop);

/* The book leans a little towards the pointer, so the pop-ups show their depth */
function tilt(e) {
  if (still || leaf || e.pointerType !== 'mouse' || !isBook()) return;
  tiltY = (e.clientX / innerWidth - .5) * 5;
  tiltX = (.5 - e.clientY / innerHeight) * 4;
  place(+book.dataset.x);
}

/* Find a page */
const finds = [['contact', /contact|email|hire|reach|linkedin|available/], ['enrichment', /enrich|company data|company profile|scrap|knowledge hub/], ['json-ld', /\bseo\b|json|schema|markup|structured data/], ['mix', /market|spend|budget|mmm|media|attribution|roi|channel|forecast/], ['google-ads', /\bads?\b|google|mcp/], ['chatbot', /chat|bot|voice|speak|website/], ['procurement', /agent|\bai\b|genai|llm|\brag\b|gpt|langgraph|quote|procure/], ['leads', /lead|scor|sales|crm|hubspot|salesforce|predict|machine|\bml\b|model/], ['skills', /skill|tool|stack|python|sql|tech|docker|aws|cloud|language|database/], ['background', /experience|year|work|job|company|career|educat|degree|stud|college|background|certif|paper|research/], ['about', /who|about|result/]];
document.querySelector('.find').addEventListener('submit', (e) => {
  e.preventDefault();
  const said = e.target.querySelector('[role=status]');
  const words = get('question').value.trim().toLowerCase();
  const hit = words && finds.find(([, match]) => match.test(words));
  said.textContent = hit ? '' : 'No page on that. Try “lead scoring” or “Python”.';
  if (!hit) return;
  if (isBook()) visit(hit[0]); else get(hit[0]).scrollIntoView();
});

/* Budget example */
document.querySelectorAll('[data-mix]').forEach((button) => button.addEventListener('click', () => {
  document.querySelectorAll('.towers p').forEach((p) => {
    p.style.setProperty('--v', p.dataset[button.dataset.mix]);
    p.firstChild.textContent = `${p.dataset[button.dataset.mix]}%`;
  });
  document.querySelectorAll('[data-mix]').forEach((b) => b.setAttribute('aria-pressed', b === button));
}));

get('mode').addEventListener('click', () => {
  stopOpening();
  finish();
  queue = null;
  const on = root.classList.toggle('book');
  get('mode').textContent = on ? 'Read as one page' : 'Read as a book';
  if (on) { scrollTo(0, 0); size(); }
  else { root.classList.remove('single'); book.removeAttribute('style'); desk.removeAttribute('style'); pages[firstOf(at)].scrollIntoView(); }
});

/* Start: go straight to a linked page, or let the cover open by itself once */
let opening = 0;
function stopOpening() { clearTimeout(opening); opening = 0; }
root.classList.add('book');
const asked = pages.findIndex((p) => p.id && p.id === location.hash.slice(1));
size();
if (asked > 0) { at = spreadOf(asked); settle(); }
else if (still) { at = 1; settle(); }
else opening = setTimeout(() => { if (!leaf && at === 0) go(1); }, 1500);
addEventListener('resize', size);
