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

const video = document.querySelector('.hero-video');
const videoToggle = document.getElementById('video-toggle');
videoToggle.addEventListener('click', () => {
  if (video.paused) video.play();
  else video.pause();
});
video.addEventListener('play', () => {
  videoToggle.textContent = 'Ⅱ';
  videoToggle.setAttribute('aria-label', 'Pause video');
});
video.addEventListener('pause', () => {
  videoToggle.textContent = '▶';
  videoToggle.setAttribute('aria-label', 'Play video');
});
