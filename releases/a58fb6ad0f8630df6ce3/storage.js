const SESSION_KEY = 'brainStudioV2';
const MIGRATION_BACKUP = 'brainStudioV2.beforeFK006.1';
const RESTORE_BACKUP = 'brainStudioV2.beforeRestore';
const SCHEMA_VERSION = 1;
let S;
let storedSessionRaw = null;
let storageOK = true;
let storageBlocked = false;
let storageMessage = '';
let recoveryMessage = '';

function entrySchema() {
  return {
    schemaVersion: SCHEMA_VERSION,
    stimulusVersion: 'FK-003',
    targetMethodologyVersion: SCORING_CONFIG.scoringVersion,
    appliedScoringVersion: SCORING_CONFIG.scoringVersion,
    sessionId: globalThis.crypto?.randomUUID?.() ?? Date.now().toString(36) + '-' + Math.random().toString(36).slice(2),
    confirmations: {},
    stale: {},
    sequenceEnd: {}
  };
}

function emptySession() {
  return {step:0,v:{},status:{},timers:{},meeting:0,fk006:entrySchema()};
}

function isRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function parseSession(raw) {
  let state;
  try {
    state = JSON.parse(raw);
  } catch {
    throw Error('Не удалось прочитать JSON. Проверьте файл резервной копии.');
  }
  const mapFields = ['v', 'status', 'timers'];
  if (!isRecord(state) || !mapFields.every(key => isRecord(state[key])) ||
      !Number.isInteger(state.step) || !Number.isFinite(state.meeting) || state.meeting < 0 ||
      (state.meetStart !== undefined && (!Number.isFinite(state.meetStart) || state.meetStart < 0))) {
    throw Error('Файл не содержит корректную сессию Brain Check-up Studio.');
  }
  const invalidTimers = Object.entries(state.timers).some(([id,timer]) => clockIds.has(id) && (!isRecord(timer) ||
    ['left','end','elapsed','start'].some(key => timer[key] !== undefined &&
      (!Number.isFinite(timer[key]) || timer[key] < 0))));
  const invalidTimes = state.watchResults !== undefined &&
    (!isRecord(state.watchResults) || Object.entries(state.watchResults).some(([id,result]) => stopwatchIds.has(id) &&
      (!isRecord(result) || !Number.isFinite(result.ms) || result.ms < 0)));
  if (invalidTimers || invalidTimes) throw Error('Файл содержит некорректные данные времени.');
  if (state.fk006 !== undefined &&
      (!isRecord(state.fk006) || state.fk006.schemaVersion !== SCHEMA_VERSION ||
       typeof state.fk006.sessionId !== 'string' || !state.fk006.sessionId.trim() ||
       !['confirmations','stale','sequenceEnd'].every(key => isRecord(state.fk006[key])))) {
    throw Error('Версия схемы сессии не поддерживается.');
  }
  return state;
}

function copySessionRaw(key, raw) {
  localStorage.setItem(key, raw);
  if (localStorage.getItem(key) !== raw) throw Error('Не удалось проверить резервную копию.');
}

function commitSession(state, expectedRaw) {
  if (localStorage.getItem(SESSION_KEY) !== expectedRaw) {
    throw Error('Сохранённая сессия изменилась. Скачайте текущую копию и откройте страницу заново.');
  }
  const raw = JSON.stringify(state);
  if (raw !== expectedRaw) localStorage.setItem(SESSION_KEY, raw);
  storedSessionRaw = raw;
}

function initializeSession() {
  try {
    storedSessionRaw = localStorage.getItem(SESSION_KEY);
    if (storedSessionRaw === null) {
      S = emptySession();
      lastDraftEvidence = draftEvidence(S);
      return;
    }
    S = parseSession(storedSessionRaw);
    const legacy = S.fk006 === undefined;
    if (legacy) {
      const previous = localStorage.getItem(MIGRATION_BACKUP);
      const backupKey = previous === null || previous === storedSessionRaw ? MIGRATION_BACKUP : RESTORE_BACKUP;
      copySessionRaw(backupKey, storedSessionRaw);
      S.fk006 = entrySchema();
    }
    const clocksMigrated = restoreClocks();
    const stepRestored = restoreStep();
    const scoringVersionChanged = setAppliedScoringVersion(S);
    if (legacy || clocksMigrated || stepRestored || scoringVersionChanged) commitSession(S, storedSessionRaw);
    lastDraftEvidence = draftEvidence(S);
  } catch (error) {
    S = emptySession();
    storageOK = false;
    storageBlocked = true;
    storageMessage = error.message;
  }
}

function save() {
  if (storageBlocked) return;
  try {
    advanceDraftRevision(S);
    commitSession(S, storedSessionRaw);
    storageOK = true;
    storageMessage = '';
  } catch (error) {
    storageOK = false;
    storageMessage = error.message;
  }
  refreshProfileStatus();
}

function recoveryTools() {
  let backups = '';
  try {
    if (localStorage.getItem(MIGRATION_BACKUP) !== null) {
      backups += '<button type="button" onclick="downloadRecovery(\'migration\')">Копия до миграции</button> ';
    }
    if (localStorage.getItem(RESTORE_BACKUP) !== null) {
      backups += '<button type="button" onclick="downloadRecovery(\'restore\')">Копия до восстановления</button> ';
    }
  } catch (error) {}
  return `<details class="session-recovery"><summary>Резервная копия сессии</summary>
    <p class="muted">JSON содержит данные встречи. Храните его локально.</p>
    <button type="button" onclick="downloadRecovery('current')">Скачать текущую копию</button> ${backups}
    <label>Восстановить из JSON <input type="file" accept=".json,application/json" onchange="restoreSessionFile(this)"></label>
    <p class="muted" id="recovery-result" role="status">${esc(recoveryMessage)}</p></details>`;
}

function showRecoveryMessage(message) {
  recoveryMessage = message;
  const output = document.getElementById('recovery-result');
  if (output) output.textContent = message;
}

function downloadRecovery(kind) {
  try {
    const key = {migration:MIGRATION_BACKUP,restore:RESTORE_BACKUP}[kind];
    const raw = key ? localStorage.getItem(key) : storageBlocked ? storedSessionRaw : JSON.stringify(S,null,2);
    if (raw === null) return showRecoveryMessage('Исходная копия недоступна.');
    const link = document.createElement('a');
    const url = URL.createObjectURL(new Blob([raw],{type:'application/json'}));
    link.href = url;
    link.download = 'brain-session-' + kind + '.json';
    link.click();
    showRecoveryMessage('Резервная JSON-копия передана браузеру для скачивания.');
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  } catch (error) {
    showRecoveryMessage('Не удалось скачать копию. ' + error.message);
  }
}

function restoreSessionRaw(raw, expectedRaw = storedSessionRaw) {
  const next = parseSession(raw);
  if (localStorage.getItem(SESSION_KEY) !== expectedRaw || expectedRaw !== storedSessionRaw) {
    throw Error('Сессия изменилась. Выберите файл заново.');
  }
  if (expectedRaw !== null) copySessionRaw(RESTORE_BACKUP, expectedRaw);
  if (next.fk006 === undefined) {
    if (localStorage.getItem(MIGRATION_BACKUP) === null) copySessionRaw(MIGRATION_BACKUP, raw);
    next.fk006 = entrySchema();
  }
  const previous = S;
  S = next;
  try {
    clockAnchors.clear();
    restoreClocks();
    restoreStep();
    setAppliedScoringVersion(S);
    commitSession(S, expectedRaw);
    lastDraftEvidence = draftEvidence(S);
  } catch (error) {
    S = previous;
    throw error;
  }
  storageOK = true;
  storageBlocked = false;
  storageMessage = '';
  recoveryMessage = 'Сессия восстановлена.';
  completionAttempt = null;
  closeBrainReport('',false);
}

async function restoreSessionFile(input) {
  const file = input.files[0];
  if (!file) return;
  try {
    const expectedRaw = storedSessionRaw;
    const before = JSON.stringify(S);
    const raw = await file.text();
    parseSession(raw);
    if (JSON.stringify(S) !== before) throw Error('Сессия изменилась. Выберите файл заново.');
    if (!confirm('Восстановить выбранную сессию? Текущая сохранённая сессия останется в резервной копии.')) return;
    restoreSessionRaw(raw, expectedRaw);
    render();
  } catch (error) {
    showRecoveryMessage('Не удалось восстановить сессию. ' + error.message);
  } finally {
    input.value = '';
  }
}

let lastDraftEvidence = null;

function draftEvidence(state) {
  const answers=Object.fromEntries(Object.entries(state.v).filter(([key])=>key!=='reportDraft'&&key!=='next').sort(([a],[b])=>a.localeCompare(b)));
  const {confirmations,stale,sequenceEnd}=state.fk006;
  return JSON.stringify([answers,state.status,state.watchResults??null,confirmations,stale,sequenceEnd]);
}

function setAppliedScoringVersion(state) {
  const version=SCORING_CONFIG.scoringVersion;
  const metadata=state.fk006;
  const changed=metadata.appliedScoringVersion!==version||metadata.targetMethodologyVersion!==version;
  metadata.appliedScoringVersion=version;
  metadata.targetMethodologyVersion=version;
  return changed;
}

function advanceDraftRevision(state) {
  const evidence=draftEvidence(state);
  if (lastDraftEvidence!==null && evidence!==lastDraftEvidence) {
    state.fk006.inputRevision=(Number.isSafeInteger(state.fk006.inputRevision)?state.fk006.inputRevision:0)+1;
  }
  lastDraftEvidence=evidence;
}

function draftNeedsReview(state) {
  return !!state.v.reportDraft && (!Number.isSafeInteger(state.fk006.inputRevision) ||
    state.fk006.draftBasisRevision!==state.fk006.inputRevision);
}
