function esc(x){return String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}

function val(k){return S.v[k]??''}

function put(k,v,rerender=false){
  if(storageBlocked || Object.is(S.v[k],v)) return;
  invalidateRelated(k);
  const reportTextChanged=(k==='reportDraft'||k==='next')&&S.v[k]!==v;
  S.v[k]=v;
  if(reportTextChanged) {
    S.fk006.profileTextRevision=profileTextRevision(S)+1;
  }
  if(k==='reportDraft') {
    if(!Number.isSafeInteger(S.fk006.inputRevision)) S.fk006.inputRevision=0;
    S.fk006.draftBasisRevision=S.fk006.inputRevision;
  }
  save();
  refreshEntryControls(rerender);
}

function set(k,v){put(k,v,true);render()}

function toggle(k){set(k,!val(k))}

function btn(k,t){const active=val(k)===true;return `<button type="button" class="${active?'active':''}" aria-pressed="${active}" onclick="toggle('${k}')">${esc(t)}</button>`}

function field(k,t,area=false){return `<label>${esc(t)}${area?`<textarea oninput="put('${k}',this.value)">${esc(val(k))}</textarea>`:`<input value="${esc(val(k))}" oninput="put('${k}',this.value)">`}</label>`}

const INTEGER_INPUT_LIMITS = {
  age:null, keysCorrect:12, keysWrong:45, codeLast:40, codeFalse:20,
  sort0err:18, sort1err:18, sort2err:18, sort3err:18,
  sort1e:18, sort2e:18, sort3e:18,
  stroop0Total:40, stroop0Corrected:40, stroop1Total:40, stroop1Corrected:40,
  stroop2Total:40, stroop2Corrected:40
};
const numberInputEdits = new WeakMap();

function integerInputValue(value) {
  if (typeof value === 'string' && (!value || /[^0-9]/.test(value))) return null;
  if (typeof value !== 'number' && typeof value !== 'string') return null;
  const number = Number(value);
  return Number.isSafeInteger(number) && number >= 0 ? number : null;
}

function numberInputError(value, max) {
  if (value === '') return '';
  if (/[^0-9]/.test(value)) return 'Используйте только цифры от 0 до 9.';
  const number = integerInputValue(value);
  if (number === null || (max !== null && number > max)) {
    return max === null ? 'Введите целое неотрицательное число допустимой длины.' : `Введите целое число от 0 до ${max}.`;
  }
  return '';
}

function num(k, title) {
  const value = val(k);
  const max = INTEGER_INPUT_LIMITS[k];
  const error = numberInputError(String(value), max);
  return `<label>${esc(title)} <input class="numeric-input" type="text" inputmode="numeric"
    data-number-key="${k}"${max === null ? '' : ` data-max="${max}"`} aria-invalid="${Boolean(error)}" aria-describedby="numeric-issue-${k}" value="${esc(value)}"
    onbeforeinput="rememberNumberInput(this,event)" oncompositionstart="rememberNumberInput(this,event)"
    oninput="saveNumberInput(this,event)" oncompositionend="saveNumberInput(this,event)"
    onchange="saveNumberInput(this,event)"><small class="numeric-issue" id="numeric-issue-${k}" role="status">${esc(error)}</small></label>`;
}

function numberInputSelection(input) {
  return {start:input.selectionStart, end:input.selectionEnd, direction:input.selectionDirection};
}

function rememberNumberInput(input, event) {
  if (event.type !== 'compositionstart' && numberInputEdits.get(input)?.composing) return;
  numberInputEdits.set(input, {
    value:input.value, selection:numberInputSelection(input), composing:event.type === 'compositionstart'
  });
}

function replaceNumberInput(input, value, selection) {
  input.value = value;
  if (selection.start !== null && selection.end !== null) {
    input.setSelectionRange(selection.start, selection.end, selection.direction || 'none');
  }
}

function saveNumberInput(input, event) {
  const edit = numberInputEdits.get(input);
  if (event.type === 'input' && (event.isComposing || edit?.composing)) return;
  numberInputEdits.delete(input);
  const key = input.dataset.numberKey;
  const previous = String(val(key));
  if (event.type === 'change' && input.value === previous) return;
  const selection = numberInputSelection(input);
  const value = input.value.replace(/[ОоOo]/g, '0');
  const rejected = /[^0-9]/.test(value);
  const error = numberInputError(rejected ? previous : value, INTEGER_INPUT_LIMITS[key]);
  if (rejected) {
    replaceNumberInput(input, previous, edit?.value === previous ? edit.selection : selection);
  } else {
    if (value !== input.value) replaceNumberInput(input, value, selection);
    if (value !== previous) {
      put(key, value);
      updateScores();
    }
  }
  input.setAttribute('aria-invalid', String(Boolean(error)));
  input.setCustomValidity(error);
  const issue = document.getElementById('numeric-issue-' + key);
  if (issue) issue.textContent = rejected ? ['Изменение отклонено. Используйте только цифры от 0 до 9.',error].filter(Boolean).join(' ') : error;
}

function n(k) {
  return entryScoringNumber(val(k));
}
