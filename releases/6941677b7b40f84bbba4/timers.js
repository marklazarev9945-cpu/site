const taskStopwatches = {
  6: ['sortW0', 'sortW1', 'sortW2', 'sortW3'],
  7: ['stroopW0', 'stroopW1', 'stroopW2'],
  8: ['space', 'route'], 9: ['alibiW']
};
const taskClocks = {
  1: ['recall1'], 2: ['photo', 'recall2'], 3: ['keys'], 4: ['codes'],
  ...taskStopwatches, 10: ['delay', 'delayPhoto']
};
const clockIds = new Set(Object.values(taskClocks).flat());
const stopwatchIds = new Set(Object.values(taskStopwatches).flat());
const clockStates = {
  ready: ['Запустить', ''],
  running: ['Пауза', 'Идёт отсчёт'],
  paused: ['Продолжить', 'На паузе'],
  expired: ['Запустить', 'Время вышло']
};
const clockAnchors = new Map();
let visibleClocks = [];
let clockFrame = null;
let audio;

function timeSample() {
  return { wall: Date.now(), mono: performance.now() };
}

function clockNow(k, sample) {
  if (document.hidden) return sample.wall;
  if (!clockAnchors.has(k)) clockAnchors.set(k, sample);
  const anchor = clockAnchors.get(k);
  return anchor.wall + (sample.mono - anchor.mono);
}

function clockFormat(ms, roundUp = false, showMilliseconds = true) {
  const total = Math.max(0, roundUp ? Math.ceil(ms) : Math.floor(ms));
  const hours = Math.floor(total / 3600000);
  const minutes = Math.floor(total / 60000) % 60;
  const seconds = Math.floor(total / 1000) % 60;
  const pad = n => String(n).padStart(2, '0');
  const display = (hours ? pad(hours) + ':' : '') + pad(minutes) + ':' + pad(seconds);
  return showMilliseconds ? display + '.' + String(total % 1000).padStart(3, '0') : display;
}

// Reports and stimulus intervals retain their original minutes/seconds format.
function fmt(ms) {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0');
}

function clockReading(k, seconds, sample) {
  if (k === 'meeting') {
    const elapsed = (S.meeting || 0) +
      (S.meetStart ? Math.max(0, clockNow(k, sample) - S.meetStart) : 0);
    const state = S.meetStart ? 'running' : S.meeting || S.meetingPaused ? 'paused' : 'ready';
    return { ms: elapsed, state };
  }

  const t = S.timers[k];
  if (seconds) {
    if (!t) return { ms: seconds * 1000, state: 'ready' };
    if (t.end) return { ms: Math.max(0, t.end - clockNow(k, sample)), state: 'running' };
    if (t.done || t.left === 0) return { ms: 0, state: 'expired' };
    return { ms: t.left, state: 'paused' };
  }

  const elapsed = (t?.elapsed || 0) + (t?.start ? Math.max(0, clockNow(k, sample) - t.start) : 0);
  return { ms: elapsed, state: t?.start ? 'running' : t ? 'paused' : 'ready' };
}

function clockControl(k, seconds = 0) {
  const meeting = k === 'meeting';
  const style = meeting ? 'meeting-clock' : seconds ? 'panel' : 'watch';
  const title = meeting ? '' : seconds ? `<small>ТАЙМЕР · ${seconds} с</small>` : '<small>СЕКУНДОМЕР</small>';
  const reading = clockReading(k, seconds, timeSample());
  const [button, status] = clockStates[reading.state];
  const stopwatch = !meeting && !seconds;
  return `<div class="clock ${style}" data-clock="${k}" data-seconds="${seconds}" data-state="${reading.state}">
    ${title}<div class="clock-readout"><span class="timer" data-clock-value>${clockFormat(reading.ms, !!seconds, !meeting)}</span>${meeting ? '<span class="clock-limit"> / 60:00</span>' : ''}</div>
    <div class="row clock-actions"><button type="button" class="${meeting ? 'small' : 'primary'}" data-clock-toggle onclick="toggleClock('${k}',${seconds})"${meeting ? ' aria-label="Таймер встречи — ' + button + '"' : ''}>${button}</button>
    <button type="button" onclick="resetClock('${k}')"${meeting ? ' aria-label="Сбросить таймер встречи"' : ''}>${stopwatch ? 'Сбросить' : 'Сброс'}</button>
    ${stopwatch ? `<button type="button" data-clock-fix onclick="fixWatchTime('${k}')"${reading.state === 'ready' ? ' disabled' : ''}>Зафиксировать время</button>` : ''}
    <small class="clock-state" data-clock-status role="status">${status}</small></div>
    ${stopwatch ? `<div class="watch-confirmation">Зафиксированное время: <output data-clock-result>${watchResultText(k)}</output></div>` : ''}
  </div>`;
}

function timer(k, seconds) {
  return clockControl(k, seconds);
}

function watch(k) {
  return clockControl(k);
}

function watchResultText(k) {
  const result = S.watchResults?.[k];
  return result ? clockFormat(result.ms) : '—';
}

function storeWatchResult(k, source) {
  const watch = S.timers[k];
  if (!Number.isFinite(watch?.elapsed) || watch.elapsed < 0) return;
  (S.watchResults ??= {})[k] = { ms: Math.floor(watch.elapsed), source };
}

function fixWatchTime(k) {
  if (!taskStopwatches[S.step - 2]?.includes(k) || !S.timers[k]) return;
  const sample = timeSample();
  if (S.watchResults?.[k] &&
      !confirm(`Заменить ранее зафиксированное время (${watchResultText(k)}) новым результатом?`)) return;

  pauseClock(k, sample);
  storeWatchResult(k, 'manual');
  save();
  const display = visibleClocks.find(clock => clock.key === k)?.result;
  if (display) display.textContent = watchResultText(k);
  refreshMiniDebrief();
  tick();
}

function spaceTimeSummary() {
  return `<dl class="space-times"><dt>Время выполнения части 1</dt><dd>${watchResultText('space')}</dd>
    <dt>Время выполнения части 2</dt><dd>${watchResultText('route')}</dd></dl>`;
}

function wt(k) {
  return S.timers[k] ? fmt(clockReading(k, 0, timeSample()).ms) : '—';
}

function enableTimerSound() {
  try {
    if (!audio) {
      const Audio = window.AudioContext || window.webkitAudioContext;
      if (Audio) audio = new Audio();
    }
    audio?.resume()?.catch(() => {});
  } catch (e) {}
}

function beep() {
  try {
    const oscillator = audio.createOscillator();
    const gain = audio.createGain();
    oscillator.connect(gain);
    gain.connect(audio.destination);
    gain.gain.value = .15;
    oscillator.start();
    oscillator.stop(audio.currentTime + .5);
  } catch (e) {}
}

function pauseClock(k, sample) {
  if (k === 'meeting') {
    if (!S.meetStart) return false;
    S.meeting = clockReading(k, 0, sample).ms;
    S.meetingPaused = true;
    delete S.meetStart;
    clockAnchors.delete(k);
    return false;
  }

  const t = S.timers[k];
  if (t?.end) {
    t.left = Math.max(0, t.end - clockNow(k, sample));
    t.done = t.left === 0;
    delete t.end;
    clockAnchors.delete(k);
    return t.done;
  }
  if (t?.start) {
    t.elapsed = clockReading(k, 0, sample).ms;
    delete t.start;
    clockAnchors.delete(k);
  }
  return false;
}

function toggleClock(k, seconds) {
  if (storageBlocked) return;
  const sample = timeSample();
  const t = S.timers[k];
  const running = k === 'meeting' ? S.meetStart : t?.end || t?.start;
  let expired = false;
  if (running) {
    expired = pauseClock(k, sample);
  } else {
    clockAnchors.set(k, sample);
    if (k === 'meeting') {
      S.meetStart = sample.wall;
      delete S.meetingPaused;
    } else if (seconds) {
      const left = t?.left > 0 ? t.left : seconds * 1000;
      S.timers[k] = { left, end: sample.wall + left, done: false };
      enableTimerSound();
    } else {
      S.timers[k] = { elapsed: t?.elapsed || 0, start: sample.wall };
    }
  }
  save();
  if (expired) beep();
  tick();
}

function resetClock(k) {
  if (storageBlocked) return;
  clockAnchors.delete(k);
  if (k === 'meeting') {
    S.meeting = 0;
    delete S.meetStart;
    delete S.meetingPaused;
  } else {
    delete S.timers[k];
  }
  save();
  tick();
}

function bindClocks() {
  visibleClocks = Array.from(document.querySelectorAll('[data-clock]'), root => ({
    root,
    key: root.dataset.clock,
    seconds: Number(root.dataset.seconds),
    value: root.querySelector('[data-clock-value]'),
    button: root.querySelector('[data-clock-toggle]'),
    status: root.querySelector('[data-clock-status]'),
    fix: root.querySelector('[data-clock-fix]'),
    result: root.querySelector('[data-clock-result]')
  }));
}

function tick() {
  const sample = timeSample();
  let expired = false;
  let countdownRunning = false;
  for (const [k, t] of Object.entries(S.timers)) {
    if (!clockIds.has(k) || stopwatchIds.has(k) || !t?.end) continue;
    if (t.end <= clockNow(k, sample)) {
      expired = pauseClock(k, sample) || expired;
    } else {
      countdownRunning = true;
    }
  }
  if (expired) {
    save();
    beep();
  }

  let visibleRunning = false;
  for (const { root, key, seconds, value, button, status, fix } of visibleClocks) {
    const reading = clockReading(key, seconds, sample);
    const display = clockFormat(reading.ms, !!seconds, key !== 'meeting');
    if (value.textContent !== display) value.textContent = display;
    if (root.dataset.state !== reading.state) {
      root.dataset.state = reading.state;
      const [label, description] = clockStates[reading.state];
      button.textContent = label;
      if (key === 'meeting') button.setAttribute('aria-label', 'Таймер встречи — ' + label);
      status.textContent = description;
      if (fix) fix.disabled = reading.state === 'ready';
    }
    visibleRunning ||= reading.state === 'running';
  }

  const elapsed = clockReading('meeting', 0, sample).ms;
  refreshProfileDuration(elapsed);
  const warning = document.getElementById('warning');
  const message = (!storageOK ? (storageMessage || 'Изменения могут не сохраниться.') + ' ' : '') +
    (elapsed >= 48 * 60000 ? 'Оставьте время на обратную связь.' : 'Данные хранятся в этом браузере · пилотная версия');
  if (warning.textContent !== message) warning.textContent = message;

  if (clockFrame === null && !document.hidden && (countdownRunning || visibleRunning)) {
    clockFrame = requestAnimationFrame(() => {
      clockFrame = null;
      tick();
    });
  }
}

function resyncClocks() {
  clockAnchors.clear();
  if (document.hidden && clockFrame !== null) {
    cancelAnimationFrame(clockFrame);
    clockFrame = null;
  }
  tick();
}

function restoreClocks() {
  let migrated = false;
  const now = Date.now();
  for (const k of taskClocks[8]) {
    const t = S.timers[k];
    if (!t || !('left' in t || 'end' in t || 'done' in t)) continue;
    const remaining = t.end ? t.end - now : t.done ? 0 : t.left ?? 180000;
    const elapsed = 180000 - Math.max(0, Math.min(180000, remaining));
    S.timers[k] = t.end && remaining > 0 ? { elapsed, start: now } : { elapsed };
    migrated = true;
  }
  return migrated;
}

document.addEventListener('visibilitychange', resyncClocks);
window.addEventListener('pageshow', resyncClocks);
