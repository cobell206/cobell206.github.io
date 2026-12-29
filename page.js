import { startTunnel } from './skier.js';

const $ = (id) => document.getElementById(id);
const still = matchMedia('(prefers-reduced-motion: reduce)');

// ---- depth: layers shift a little with the pointer, and the car crosses the jump as its section scrolls by
const root = document.documentElement, name = document.querySelector('h1'), jump = document.querySelector('.jump');
let to = [0, 0], at = [0, 0], queued = false;
function settle() {
  queued = false;
  if (still.matches) { root.style.cssText = name.style.cssText = jump.style.cssText = ''; return; }
  at = at.map((v, i) => v + (to[i] - v) * 0.12);
  root.style.setProperty('--mx', at[0].toFixed(3)); root.style.setProperty('--my', at[1].toFixed(3));
  if (scrollY < innerHeight * 1.5) name.style.setProperty('--s', (scrollY * 0.16).toFixed(1));
  const r = jump.getBoundingClientRect();
  if (r.bottom > -200 && r.top < innerHeight + 200) {
    const p = (innerHeight / 2 - (r.top + r.height / 2)) / ((innerHeight + r.height) / 2);
    jump.style.setProperty('--p', Math.max(-1, Math.min(1, p)).toFixed(3));
  }
  if (Math.abs(to[0] - at[0]) + Math.abs(to[1] - at[1]) > 0.004) queue();
}
const queue = () => { if (!queued) { queued = true; requestAnimationFrame(settle); } };
if (matchMedia('(hover: hover) and (pointer: fine)').matches) {
  addEventListener('pointermove', (e) => { to = [e.clientX / innerWidth * 2 - 1, e.clientY / innerHeight * 2 - 1]; queue(); }, { passive: true });
}
addEventListener('scroll', queue, { passive: true }); addEventListener('resize', queue); still.addEventListener('change', queue); queue();

// ---- the wind tunnel: built when it comes near, and only running while the picture itself is on screen
const section = document.querySelector('.tunnel'), run = $('run'), poseButton = $('pose'), controls = document.querySelector('.controls');
const text = $('tunnel-text'), stillText = 'A real flow simulation. This browser can’t run it live, so here is a picture from one.';
let tunnel, failed = false, wanted = !still.matches, near = false, standing = false;
function sync() {
  if (!tunnel) return;
  if (wanted && near && !document.hidden) tunnel.play(); else tunnel.pause();
  run.textContent = wanted ? 'Pause' : 'Play';
}
function fallBack() {                                         // no GPU support, or the context was lost: the picture stays
  failed = true; section.classList.remove('live'); text.textContent = stillText; controls.hidden = true; tunnel?.pause();
}
const latest = (entries) => entries[entries.length - 1];
new IntersectionObserver((entries) => {
  if (!latest(entries).isIntersecting || tunnel !== undefined) return;
  tunnel = startTunnel($('air'), $('skier'));
  if (!tunnel) { fallBack(); return; }
  $('air').addEventListener('tunnellost', fallBack);
  text.textContent = 'This is a real flow simulation, running on your device right now. Stand the skier up and watch the wake grow.';
  controls.hidden = false;
  tunnel.run(still.matches ? 420 : 1).then(() => { if (!failed) section.classList.add('live'); });
  sync();
}, { rootMargin: '120px' }).observe(section);
new IntersectionObserver((entries) => { near = latest(entries).isIntersecting; sync(); }).observe(document.querySelector('.window'));
still.addEventListener('change', () => { if (still.matches) { wanted = false; sync(); } });
document.addEventListener('visibilitychange', sync);
run.addEventListener('click', () => { wanted = !wanted; sync(); });
poseButton.addEventListener('click', () => {
  standing = !standing; tunnel?.stand(standing); poseButton.textContent = standing ? 'Tuck' : 'Stand up';
  wanted = true; sync();
});

// ---- write-ups open in a reader over the page; with a modifier key, or without this script, they open in Drive
const reader = $('reader'), frame = reader.querySelector('iframe');
document.querySelectorAll('[data-pdf]').forEach((a) => a.addEventListener('click', (e) => {
  if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || !reader.showModal) return;
  e.preventDefault();
  $('reader-title').textContent = frame.title = a.querySelector('span').textContent;
  $('reader-link').href = a.href; frame.src = a.href.replace(/\/view$/, '/preview');
  reader.showModal(); document.body.style.overflow = 'hidden';
}));
$('reader-close').addEventListener('click', () => reader.close());
reader.addEventListener('click', (e) => { if (e.target === reader) reader.close(); });
reader.addEventListener('close', () => { frame.removeAttribute('src'); document.body.style.overflow = ''; });
