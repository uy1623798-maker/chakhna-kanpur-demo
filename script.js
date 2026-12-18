const menuButton = document.querySelector('.menu-toggle');
const nav = document.querySelector('.nav-links');
menuButton.addEventListener('click', () => {
  const open = nav.classList.toggle('open');
  menuButton.setAttribute('aria-expanded', String(open));
  menuButton.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
  menuButton.textContent = open ? '✕' : '☰';
});
nav.querySelectorAll('a').forEach((link) => link.addEventListener('click', () => {
  nav.classList.remove('open');
  menuButton.setAttribute('aria-expanded', 'false');
  menuButton.setAttribute('aria-label', 'Open menu');
  menuButton.textContent = '☰';
}));

const walkthrough = document.querySelector('.walkthrough');
const status = document.getElementById('walk-status');
let ticking = false;
function renderWalkthrough() {
  const rect = walkthrough.getBoundingClientRect();
  const distance = Math.max(1, walkthrough.offsetHeight - window.innerHeight);
  const progress = Math.max(0, Math.min(1, -rect.top / distance));
  const approach = Math.min(1, progress / .66);
  const doors = Math.max(0, Math.min(1, (progress - .40) / .22));
  const inside = Math.max(0, Math.min(1, (progress - .62) / .22));
  walkthrough.style.setProperty('--approach', approach.toFixed(3));
  walkthrough.style.setProperty('--doors', doors.toFixed(3));
  walkthrough.style.setProperty('--inside', inside.toFixed(3));
  walkthrough.style.setProperty('--step-two', Math.max(0, 1 - Math.abs(progress - .52) * 6).toFixed(3));
  status.textContent = progress < .38 ? '01 — OUTSIDE' : progress < .66 ? '02 — OPEN THE DOOR' : '03 — INSIDE';
  ticking = false;
}
window.addEventListener('scroll', () => {
  if (!ticking) {
    requestAnimationFrame(renderWalkthrough);
    ticking = true;
  }
}, { passive: true });
window.addEventListener('resize', renderWalkthrough);
renderWalkthrough();
