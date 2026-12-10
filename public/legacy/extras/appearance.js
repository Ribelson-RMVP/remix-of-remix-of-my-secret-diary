/* Local reading preference only; never changes entry contents or account data. */
(() => {
  const fonts = {
    classic: { label: 'Clássica — IM Fell English', family: '"IM Fell English", Georgia, serif', style: 'normal' },
    lucida: { label: 'Lucida — Caligrafia', family: '"Lucida Calligraphy", "Lucida Handwriting", "IM Fell English", cursive', style: 'italic' },
    georgia: { label: 'Georgia — Livro', family: 'Georgia, "IM Fell English", serif', style: 'normal' },
    palatino: { label: 'Palatino — Memórias', family: 'Palatino, "Palatino Linotype", "Book Antiqua", "IM Fell English", serif', style: 'normal' },
  };
  const key = 'msd-reading-font';
  let selected = 'classic';
  try {
    const saved = localStorage.getItem(key);
    if (saved && Object.hasOwn(fonts, saved)) selected = saved;
  } catch { /* Reading remains available when storage is blocked. */ }
  const app = document.getElementById('diaryApp');
  if (!app) return;
  function applyFont(value) {
    if (!Object.hasOwn(fonts, value)) return;
    selected = value;
    app.style.setProperty('--diary-font', fonts[value].family);
    app.style.setProperty('--diary-font-style', fonts[value].style);
    app.dataset.readingFont = value;
    try { localStorage.setItem(key, value); } catch { /* Session-only preference. */ }
  }
  applyFont(selected);
  const originalSettings = openSettings;
  openSettings = function () {
    originalSettings();
    const list = document.querySelector('#mc .settings-list');
    if (!list) return;
    const section = document.createElement('div');
    section.className = 'font-settings';
    const label = document.createElement('label');
    label.htmlFor = 'diaryFont';
    label.textContent = 'Letra do diário';
    const select = document.createElement('select');
    select.id = 'diaryFont';
    for (const [value, font] of Object.entries(fonts)) {
      const option = document.createElement('option');
      option.value = value;
      option.textContent = font.label;
      select.append(option);
    }
    select.value = selected;
    const preview = document.createElement('p');
    preview.className = 'font-preview';
    preview.textContent = 'Querido diário, hoje guardo uma memória só minha…';
    const availability = document.createElement('p');
    availability.className = 'font-availability';
    availability.textContent = 'Lucida, Georgia e Palatino usam as letras disponíveis no dispositivo; na ausência delas, é usada a letra clássica.';
    select.addEventListener('change', () => applyFont(select.value));
    section.append(label, select, preview, availability);
    list.before(section);
  };
  // The original direct handler predates this wrapper.
  const settingsButton = document.getElementById('settingsBtn');
  if (settingsButton) settingsButton.onclick = openSettings;
})();