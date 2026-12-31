// Settings dialog (overlay on any scene): sound and its volumes, vibration, stats,
// version and Update app (shared/app-update.js), reset.

import { setSoundEnabled } from '../engine/audio.js';
import { el } from './ui.js';
import { openAchievements } from './achievements.js';
import { updateApp } from '../../../shared/app-update.js';

// The player's own volumes (sound.js remembers them on the device). Effects is
// everything that isn't music: sounds, interface and ambience.
const EFFECT_BUSES = ['sfx', 'ui', 'amb'];
const volume = (which) => { try { return window.Sound ? Sound.volume(which === 'music' ? 'music' : 'sfx') : 1; } catch { return 1; } };

export function openSettings(app) {
  const s = app.save.data;
  const panel = el(`
    <div class="scrim"><div class="panel" role="dialog" aria-modal="true" aria-label="Settings">
      <h2>Settings</h2>
      <label class="toggle">Sound <input type="checkbox" data-k="sound" ${s.settings.sound ? 'checked' : ''}></label>
      <label class="slider">Music <input type="range" min="0" max="1" step="0.05" value="${volume('music')}" style="--v:${volume('music')}" data-vol="music"></label>
      <label class="slider">Effects <input type="range" min="0" max="1" step="0.05" value="${volume('effects')}" style="--v:${volume('effects')}" data-vol="effects"></label>
      <label class="toggle">Vibration <input type="checkbox" data-k="haptics" ${s.settings.haptics ? 'checked' : ''}></label>
      <label class="toggle">Colour-friendly tells <input type="checkbox" data-k="colorSafe" ${s.settings.colorSafe ? 'checked' : ''}></label>
      <div class="stats">
        <div class="stat"><b>${s.wolvesCaught}</b><span>Wolves caught</span></div>
        <div class="stat"><b>${s.bestStreak}</b><span>Best streak</span></div>
        <div class="stat"><b>${s.farm.length}</b><span>Farm sheep</span></div>
        <div class="stat"><b>${s.mistakes}</b><span>Sheep mistaken</span></div>
      </div>
      <button class="btn gold small" data-achv style="margin:-4px auto 12px">🏆 Achievements</button>
      <p class="version" data-version role="status" aria-live="polite">Version ${app.version}</p>
      <div class="row">
        <button class="btn small" data-update>Update app</button>
        <button class="btn small" data-reset>Reset progress</button>
      </div>
      <div class="row"><button class="btn green" data-close>Done</button></div>
    </div></div>`);
  app.ui.append(panel);
  panel.addEventListener('change', (e) => {
    if (e.target.dataset.vol === 'effects') { app.sfx.tap(); return; } // let go of the slider: hear how loud it is now
    const k = e.target.dataset.k;
    if (!k) return;
    s.settings[k] = e.target.checked;
    if (k === 'sound') setSoundEnabled(e.target.checked);
    app.save.write();
    app.sfx.toggle();
  });
  panel.addEventListener('input', (e) => {
    const which = e.target.dataset.vol;
    if (!which || !window.Sound) return;
    const v = Number(e.target.value);
    e.target.style.setProperty('--v', v);
    for (const bus of which === 'music' ? ['music'] : EFFECT_BUSES) Sound.setVolume(bus, v);
  });
  panel.querySelector('[data-close]').onclick = () => { app.sfx.tap(); panel.remove(); };
  panel.querySelector('[data-achv]').onclick = () => { app.sfx.tap(); panel.remove(); openAchievements(app); };
  panel.onclick = (e) => { if (e.target === panel) panel.remove(); };
  // Update app: fetch the newest files from the server and restart.
  const update = panel.querySelector('[data-update]'), version = panel.querySelector('[data-version]');
  update.onclick = async () => {
    app.sfx.tap();
    update.disabled = true;
    const r = await updateApp({ version: app.version, source: 'js/main.js', onStatus: (t) => { version.textContent = t; } });
    if (r.state === 'offline') {
      update.disabled = false;
      setTimeout(() => { version.textContent = `Version ${app.version}`; }, 3500);
    }
  };
  const reset = panel.querySelector('[data-reset]');
  reset.onclick = () => {
    if (!reset.dataset.armed) {
      reset.dataset.armed = '1';
      reset.textContent = 'Tap again to erase';
      reset.classList.add('red');
      return;
    }
    app.save.reset();
    panel.remove();
    app.go('title');
  };
}
