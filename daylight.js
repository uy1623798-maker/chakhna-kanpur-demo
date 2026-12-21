(() => {
  // Approximate solar elevation in Kanpur from UTC, independent of visitor time zone.
  const radians = Math.PI / 180;
  const latitude = 26.45 * radians;
  const picker = document.querySelector('#lighting-mode');
  const icons = {day:'☀', twilight:'🌇', night:'☾'};
  function lighting(){
    const now = new Date();
    const day = (now - Date.UTC(now.getUTCFullYear(), 0, 0)) / 86400000;
    const declination = 23.44 * radians * Math.sin((day - 81) * 2 * Math.PI / 365.25);
    const b = (day - 81) * 2 * Math.PI / 364;
    const minutes = 9.87*Math.sin(2*b) - 7.53*Math.cos(b) - 1.5*Math.sin(b);
    const hour = (now.getUTCHours()*15 + (now.getUTCMinutes()+minutes)/4 + 80.33 - 180)*radians;
    const altitude = Math.asin(Math.sin(latitude)*Math.sin(declination) +
      Math.cos(latitude)*Math.cos(declination)*Math.cos(hour))/radians;
    const phase = altitude > 10 ? 'day' : altitude > -6 ? 'twilight' : 'night';
    const mode = picker.value === 'auto' ? phase : picker.value;
    document.documentElement.dataset.light = mode;
    picker.previousElementSibling.textContent = icons[mode];
  }
  picker.addEventListener('change',lighting);
  lighting();
  setInterval(lighting,60000);
  document.addEventListener('visibilitychange',lighting);
})();
