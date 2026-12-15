function count(prefix){return Object.keys(S.v).filter(k=>k.startsWith(prefix)&&S.v[k]===true).length}

function panel(t,body){return `<section class="panel"><h2>${t}</h2>${body}</section>`}

function chips(prefix,arr){return `<div class="chips">${arr.map((x,i)=>btn(prefix+i,x)).join('')}</div>`}

function score(){return ''}

function questions(prefix,qs){return score(prefix,qs.reduce((a,x)=>a+x.length-1,0))+qs.map((x,i)=>`<div class="q"><b>${i+1}. ${esc(x[0])}</b>${chips(prefix+i+'_',x.slice(1))}</div>`).join('')}

const taskStatuses = ['done', 'partial', 'skip'];

const taskStatusLabels = ['Выполнено', 'Частично', 'Не исследовано'];

function status(k) {
  return panel('Статус задания', `<div class="row">${taskStatuses.map((x, i) => {
    const selected = S.status[k] === x;
    return `<button type="button" class="${selected ? 'active' : ''}" aria-pressed="${selected}" onclick="finish(${k},'${x}')">${taskStatusLabels[i]}</button>`;
  }).join('')}</div><p id="completion-error" role="status" tabindex="-1">${esc(completionMessage(k))}</p>`);
}

function updateScores() {
  const misses=document.getElementById('keyMisses');
  if(misses) misses.textContent=keyMisses();
}

function calcbox(k){return `<p class="score" data-calc="${k}">${calc(k)}</p>`}

function code(i){let k='code'+i;return `<button class="${val(k)?'active':''}" onclick="set('${k}',val('${k}')===''?'Д':val('${k}')==='Д'?'Н':'')">${i}: ${val(k)||'—'} <small style="color:inherit">(${same.includes(i)?'Д':'Н'})</small></button>`}

function trial(k,stim,answer){return `<div class="q"><b>${esc(stim)}</b> → ${esc(answer)} <div class="row">${['+','−',''].map(x=>`<button class="${val(k)===x&&x?'active':''}" onclick="set('${k}','${x}')">${x||'Сброс'}</button>`).join('')}</div></div>`}

function tableHTML(t){return '<table>'+t.map((r,i)=>'<tr>'+r.map(c=>`<${i?'td':'th'}>${esc(c)}</${i?'td':'th'}>`).join('')+'</tr>').join('')+'</table>'}

const alibiChoices = {
  eleonora:'Элеонора', martin:'Мартин', sofia:'София', viktor:'Виктор',
  kramer:'Александр Крамер', undetermined:'Не смог определить'
};
const sequenceEndChoices = {
  complete:'Все предусмотренные попытки проведены',
  protocol:'Серия завершена по правилу остановки',
  interrupted:'Серия прервана'
};
const confirmationLabels = {
  recall1:'Свободный пересказ проведён, ответы зафиксированы',
  questions1:'Все вопросы заданы, ответы зафиксированы',
  recall2:'Свободное воспроизведение проведено, ответы зафиксированы',
  questions2:'Все вопросы заданы, ответы зафиксированы',
  codes:'Задание выполнено последовательно, без пропуска строк. Результаты зафиксированы',
  sort0:'Все 18 карточек распределены, результаты зафиксированы',
  sort1:'Все 18 карточек распределены, результаты зафиксированы',
  sort2:'Все 18 карточек распределены, результаты зафиксированы',
  sort3:'Все 18 карточек распределены, результаты зафиксированы',
  stroop0:'Все 40 элементов предъявлены, результаты зафиксированы',
  stroop1:'Все 40 элементов предъявлены, результаты зафиксированы',
  stroop2:'Все 40 элементов предъявлены, результаты зафиксированы',
  space:'Часть 1 проведена, ответы зафиксированы',
  route:'Часть 2 проведена, результаты зафиксированы',
  routeAlternative:'Альтернативный маршрут соответствует всем условиям',
  alibi:'Задание проведено, результаты зафиксированы',
  delayedStory:'Свободный пересказ рассказа проведён, ответы зафиксированы',
  delayedStoryQuestions:'Все вопросы о рассказе заданы, ответы зафиксированы',
  delayedPhoto:'Свободное описание фотографии проведено, ответы зафиксированы',
  delayedPhotoQuestions:'Все вопросы о фотографии заданы, ответы зафиксированы'
};
const taskConfirmations = {
  1:['recall1','questions1'], 2:['recall2','questions2'], 4:['codes'],
  6:['sort0','sort1','sort2','sort3'], 7:['stroop0','stroop1','stroop2'],
  8:['space','route'], 9:['alibi'], 10:['delayedStory','delayedStoryQuestions','delayedPhoto','delayedPhotoQuestions']
};
const confirmedAnswers = [
  [/^f1_/, 'recall1'], [/^q1_/, 'questions1'], [/^f2_/, 'recall2'], [/^q2_/, 'questions2'],
  [/^(codeLast$|codeFalse$|diff_)/, 'codes'], [/^space(?:Half)?_/, 'space'],
  [/^route(?:_|Help$|Alt$)/, 'route'], [/^alibiV11_/, 'alibi'],
  [/^df_/, 'delayedStory'], [/^dq_/, 'delayedStoryQuestions'],
  [/^dvf_/, 'delayedPhoto'], [/^dv_/, 'delayedPhotoQuestions']
];
let completionAttempt = null;

function confirmed(id) {
  return scoringConfirmed(S,id);
}

function invalidateConfirmation(id) {
  if (S.fk006.confirmations[id] === true) {
    S.fk006.confirmations[id] = false;
    S.fk006.stale[id] = true;
    if (/^stroop[0-2]$/.test(id)) S.v[id + 'full'] = false;
  }
}

function invalidateRelated(key) {
  const group = confirmedAnswers.find(([pattern]) => pattern.test(key));
  if (group) invalidateConfirmation(group[1]);
  const numberGroup = /^(sort[0-3])err$|^(stroop[0-2])(?:Total|Corrected)$/.exec(key);
  if (numberGroup) invalidateConfirmation(numberGroup[1] || numberGroup[2]);
  if (key === 'routeAlt') invalidateConfirmation('routeAlternative');
  if (key === 'alibiV11_suspect' && val('alibiV11_argument') === true) S.v.alibiV11_argument = false;
  const answer = /^seq([ABC])/.exec(key);
  const feature = /^(?:intr|order|omit)(seq([ABC])\d+(?:_\d+)?)$/.exec(key);
  if (answer && S.fk006.sequenceEnd[answer[1]]) S.fk006.stale['series' + answer[1]] = true;
  if (feature && S.fk006.sequenceEnd[feature[2]] === 'protocol') {
    const {keys, stop} = seriesProgress(feature[2]);
    if (stop >= 0 && keys.indexOf(feature[1]) > stop) S.fk006.stale['series' + feature[2]] = true;
  }
}

function setConfirmation(id) {
  const task = S.step - 2;
  if (!taskConfirmations[task]?.includes(id) && !(task === 8 && id === 'routeAlternative')) return;
  if (id === 'routeAlternative' && !alternativeDescription()) return;
  const select = !confirmed(id);
  S.fk006.confirmations[id] = select;
  delete S.fk006.stale[id];
  if (/^stroop[0-2]$/.test(id)) S.v[id + 'full'] = select;
  if (id === 'routeAlternative') invalidateConfirmation('route');
  save();
  refreshEntryControls();
}

function rejectAlternative() {
  if (S.step !== 10 || !S.fk006.stale.routeAlternative) return;
  S.fk006.confirmations.routeAlternative = false;
  delete S.fk006.stale.routeAlternative;
  invalidateConfirmation('route');
  save();
  refreshEntryControls();
}
function alternativeRejectControl() {
  return `<button id="reject-alternative" type="button" onclick="rejectAlternative()"${S.fk006.stale.routeAlternative?'':' hidden'}>Не засчитывать альтернативу</button>`;
}

function confirmationControl(id) {
  const selected = confirmed(id);
  const disabled = id === 'routeAlternative' && !alternativeDescription();
  return `<div class="entry-confirm"><button type="button" class="${selected?'active':''}" data-confirm="${id}"
    aria-pressed="${selected}" onclick="setConfirmation('${id}')"${disabled?' disabled':''}>${confirmationLabels[id]}</button>
    <small data-confirm-hint="${id}" role="status">${confirmationHint(id)}</small></div>`;
}

function confirmationHint(id) {
  return S.fk006.stale[id] ? 'Данные изменились. Подтвердите ещё раз.' : '';
}

function alternativeDescription() {
  const value = val('routeAlt');
  return typeof value === 'string' && value.trim().length > 0;
}

function setSeriesEnd(series, value) {
  if (S.step !== 7 || !['A','B','C'].includes(series) || !Object.hasOwn(sequenceEndChoices,value)) return;
  const selected = S.fk006.sequenceEnd[series] === value && !S.fk006.stale['series'+series];
  if (selected) delete S.fk006.sequenceEnd[series];
  else S.fk006.sequenceEnd[series] = value;
  delete S.fk006.stale['series'+series];
  save();
  refreshEntryControls();
}

function seriesEndControls(series) {
  const mode = S.fk006.sequenceEnd[series];
  return `<div class="entry-confirm"><h3>Завершение серии ${series}</h3><div class="row">${Object.entries(sequenceEndChoices).map(([key,label])=>{
    const active = mode === key && !S.fk006.stale['series'+series];
    return `<button type="button" data-series="${series}" data-mode="${key}" class="${active?'active':''}"
      aria-pressed="${active}" onclick="setSeriesEnd('${series}','${key}')">${label}</button>`;
  }).join('')}</div><small data-series-hint="${series}" role="status">${esc(seriesHint(series))}</small></div>`;
}

function seriesProgress(series) {
  const keys = sequenceRows(series).map(row => row.key);
  const outcomes = keys.map(key => val(key));
  const stop = scoringGroupStop(outcomes,series==='C'?1:2);
  return {keys,outcomes,stop};
}

function seriesProblem(series) {
  const mode=S.fk006.sequenceEnd[series];
  const {outcomes,keys,stop}=seriesProgress(series);
  const extra=keys.map(key=>['intr','order','omit'].some(prefix=>val(prefix+key)===true));
  const issue=scoringSequenceRule(mode,outcomes,stop,extra);
  return ({
    invalid_attempt:'Проверьте значения ответов.',
    missing_attempts:'Отметьте результат каждой попытки.',
    missing_before_stop:'Заполните все попытки до точки остановки.',
    stop_not_reached:'Условие протокольной остановки пока не выполнено.',
    answers_after_stop:'После точки остановки есть отметки или остались попытки. Проверьте выбранный способ завершения.'
  })[issue] || '';
}

function seriesHint(series) {
  return [seriesProblem(series),confirmationHint('series'+series)].filter(Boolean).join(' ');
}

function codeEntryProblem(includeMissing = true) {
  const last = bounded('codeLast',40);
  const falseCount = bounded('codeFalse',20);
  const issues = [];
  if (includeMissing && last === null) issues.push('Укажите последнюю обработанную строку от 0 до 40.');
  if (includeMissing && falseCount === null) issues.push('Укажите ложные отметки от 0 до 20.');
  if (last !== null) {
    const facts = scoringCodeCounts(last,falseCount,S.v,different);
    if (facts.aboveRange) {
      issues.push('Есть отметки различий за последней обработанной строкой. Исправьте строку или отметки.');
    }
    if (facts.excessFalse) {
      issues.push('Ложных отметок больше, чем одинаковых пар в обработанных строках.');
    }
  }
  return issues;
}

function stroopProblem(i) {
  const total = bounded('stroop'+i+'Total',40);
  const corrected = bounded('stroop'+i+'Corrected',40);
  if (total === null || corrected === null) return 'укажите оба числа от 0 до 40';
  return corrected > total ? 'самоисправлений больше, чем элементов с ошибкой' : '';
}

function completionIssues(k) {
  const issues = [];
  for (const id of taskConfirmations[k] || []) {
    if (!confirmed(id)) {
      const sort = /^sort([0-3])$/.exec(id);
      const stroop = /^stroop([0-2])$/.exec(id);
      const part = sort ? 'Этап '+(Number(sort[1])+1)+'. ' : stroop ? 'Серия '+(Number(stroop[1])+1)+'. ' : '';
      issues.push(part+'Подтвердите: «'+confirmationLabels[id]+'».');
    }
  }
  if (k === 3) {
    if (bounded('keysCorrect',12) === null) issues.push('Укажите число верных целей от 0 до 12.');
    if (bounded('keysWrong',45) === null) issues.push('Укажите число неверных целей от 0 до 45.');
  }
  if (k === 4) issues.push(...codeEntryProblem());
  if (k === 5) {
    for (const series of ['A','B','C']) {
      const mode = S.fk006.sequenceEnd[series];
      const error = !Object.hasOwn(sequenceEndChoices,mode) ? 'выберите способ завершения.' :
        mode === 'interrupted' ? 'серия прервана; выберите «Частично» или «Не исследовано».' :
        seriesProblem(series) || confirmationHint('series'+series);
      if (error) issues.push('Серия '+series+': '+error);
    }
  }
  if (k === 6) {
    for (let i=0;i<4;i++) {
      if (bounded('sort'+i+'err',18) === null) issues.push('Этап '+(i+1)+': укажите итоговые ошибки от 0 до 18.');
      if (i>0 && val('sort'+i+'e') !== '' && bounded('sort'+i+'e',18) === null) {
        issues.push('Этап '+(i+1)+': исправьте ошибки старого правила или оставьте поле пустым.');
      }
    }
  }
  if (k === 7) {
    for (let i=0;i<3;i++) {
      const error = stroopProblem(i);
      if (error) issues.push('Серия '+(i+1)+': '+error+'.');
    }
  }
  if (k === 8 && (S.fk006.stale.routeAlternative ||
      (S.fk006.confirmations.routeAlternative && !alternativeDescription()))) {
    issues.push('Проверьте описание альтернативного маршрута и подтвердите его заново, если он допустим.');
  }
  if (k === 9) {
    const suspect = val('alibiV11_suspect');
    if (!Object.hasOwn(alibiChoices,suspect)) issues.push('Укажите, кого назвал клиент, или выберите «Не смог определить».');
    if (suspect !== 'kramer' && val('alibiV11_argument') === true) {
      issues.push('Проверьте итоговое обоснование: его можно подтвердить только для Александра Крамера.');
    }
  }
  return issues;
}

function completionMessage(k) {
  const issues = completionIssues(k);
  if (completionAttempt === k && issues.length) return issues.join(' ');
  if (S.status[k] === 'done' && issues.length) return 'Для будущего расчёта подтвердите актуальные данные. Статус навигации сохранён.';
  return '';
}

function inlineEntryIssue(id) {
  if (id === 'codes') {
    return codeEntryProblem(false).join(' ');
  }
  if (id.startsWith('stroop')) {
    const i = Number(id.slice(6));
    const message = stroopProblem(i);
    return message.startsWith('самоисправлений') ? 'Самоисправлений больше, чем элементов с ошибкой.' : '';
  }
  return '';
}

function entryIssueControl(id) {
  return `<small class="entry-issue" data-entry-issue="${id}" role="status">${esc(inlineEntryIssue(id))}</small>`;
}

function alibiControls() {
  const criteria = {
    interval:'Установил интервал преступления 20:08–20:16',
    meeting:'Исключил Элеонору и Мартина по совещанию, используя доказательства 3 и 4',
    camera:'Исключил Софию по камере, доказательство 2',
    video:'Исключил Виктора по кассе и видеозаписи, доказательства 5 и 6'
  };
  return `<div class="chips">${Object.entries(criteria).map(([key,label])=>btn('alibiV11_'+key,label)).join('')}</div>
    <fieldset class="suspects"><legend>Кого назвал клиент?</legend>
    ${Object.entries(alibiChoices).map(([key,label])=>`<label><input type="radio" name="alibi-suspect" value="${key}"
      onchange="set('alibiV11_suspect',this.value)"${val('alibiV11_suspect')===key?' checked':''}> ${label}</label>`).join('')}
    </fieldset>
    <p class="muted">Если клиент использовал маршрут, учтите его в обосновании.</p>
    <button type="button" class="${val('alibiV11_suspect')==='kramer' && val('alibiV11_argument')===true?'active':''}"
      aria-pressed="${val('alibiV11_suspect')==='kramer' && val('alibiV11_argument')===true}"
      onclick="toggleAlibiArgument()"${val('alibiV11_suspect')==='kramer'?'':' disabled'}>
      Связно обосновал правильный итог совокупностью объективных доказательств</button>${confirmationControl('alibi')}`;
}

function toggleAlibiArgument() {
  if (S.step === 11 && val('alibiV11_suspect') === 'kramer') toggle('alibiV11_argument');
}

function refreshEntryControls(rerender=false) {
  for (const button of document.querySelectorAll('[data-confirm]')) {
    const id = button.dataset.confirm;
    const selected = confirmed(id);
    button.classList.toggle('active', selected);
    button.setAttribute('aria-pressed', String(selected));
    if (id === 'routeAlternative') button.disabled = !alternativeDescription();
  }
  for (const node of document.querySelectorAll('[data-confirm-hint]')) node.textContent = confirmationHint(node.dataset.confirmHint);
  for (const button of document.querySelectorAll('[data-series]')) {
    const series = button.dataset.series;
    const selected = S.fk006.sequenceEnd[series] === button.dataset.mode && !S.fk006.stale['series'+series];
    button.classList.toggle('active', selected);
    button.setAttribute('aria-pressed', String(selected));
  }
  for (const node of document.querySelectorAll('[data-series-hint]')) node.textContent = seriesHint(node.dataset.seriesHint);
  for (const node of document.querySelectorAll('[data-entry-issue]')) node.textContent = inlineEntryIssue(node.dataset.entryIssue);
  const alternativeReject = document.getElementById('reject-alternative');
  if (alternativeReject) alternativeReject.hidden = !S.fk006.stale.routeAlternative;
  const message = document.getElementById('completion-error');
  if (message) message.textContent = completionMessage(S.step-2);
  if (!rerender) refreshMiniDebrief();
}

function transitionFeedback(k) {
  return renderMiniDebrief(k);
}

function task(k){let t=D.tasks[k],left=panel('Инструкция',`<p>${esc(t.instruction)}</p><details><summary>Важные пометки</summary>${esc(t.notes)}</details>`+(k===6?'<p>Возвращайте карточки в исходное положение. Озвучивайте только текущее правило. Запускайте секундомер после инструкции.</p>':'')),right='';if(k===1){left+=panel('Текст для озвучивания',`<div class="story">${esc(t.story)}</div>`);right=panel('Свободный пересказ','<p>Попросите рассказать всё, что запомнилось. Запустите таймер сразу после инструкции.</p>'+timer('recall1',90)+score('f1_',20)+chips('f1_',free1)+confirmationControl('recall1'))+panel('Вопросы',questions('q1_',q1)+confirmationControl('questions1'))}
if(k===2){left+=timer('photo',45)+panel('Фотография · только специалист',`<img class="task-photo" src="${new URL('images/cabinet.jpeg', studioAssets)}" alt="Кабинет">`)+timer('recall2',60);right=panel('Свободное воспроизведение',score('f2_',20)+chips('f2_',free2)+confirmationControl('recall2'))+panel('Вопросы',questions('q2_',q2)+confirmationControl('questions2'))}
if(k===3){left+=timer('keys',120)+panel('Ключ',`<img src="${keyImg}"><p>Ряд 1: 2, 7, 12<br>Ряд 2: 1, 4, 5, 11, 15<br>Ряд 3: 4, 7, 10, 15</p><small>Сверить с актуальной доской: 57 ключей.</small>`);right=panel('Результаты',num('keysCorrect','Верных целей')+`<p>Пропущено целей: <output id="keyMisses">${keyMisses()}</output></p>`+num('keysWrong','Неверных целей'))}
if(k===4){left+=timer('codes',60);right=panel('Ответы клиента',num('codeLast','Последняя обработанная строка')+num('codeFalse','Ошибочно назвал одинаковые пары разными')+'<p>Отметьте замеченные различия (только обработанные строки).</p>'+chips('diff_',different.map(String))+entryIssueControl('codes')+confirmationControl('codes'))}
if(k===5){left+=panel('Порядок предъявления','Один элемент в секунду. A — прямой порядок; B — обратный; C — цифры по возрастанию, затем буквы по алфавиту. A/B: остановка после двух ошибок на длине; C: после первой ошибки.');right=['A','B','C'].map((x,i)=>panel('Серия '+x,seqTable(x)+seriesEndControls(x))).join('')}
if(k===6){right=sortRules.map((x,i)=>panel('Этап '+(i+1),'<p>'+x+'</p>'+watch('sortW'+i)+num('sort'+i+'err','Итоговые ошибки — после самоисправлений')+(i?num('sort'+i+'e','Ошибки старого правила (наблюдение)'):'')+confirmationControl('sort'+i))).join('')}
if(k===7){right=['Чтение слов','Цвет символов','Цвет текста'].map((x,i)=>panel(x,watch('stroopW'+i)+num('stroop'+i+'Total','Количество ошибок')+num('stroop'+i+'Corrected','Самоисправления')+'<p class="muted">Считайте элементы: ошибка в одном элементе учитывается один раз. Самоисправление — элемент, исправленный клиентом к концу серии.</p>'+entryIssueControl('stroop'+i)+confirmationControl('stroop'+i))).join('')}
if(k===8){right=watch('space')+panel('Часть 1',score('space_',7)+chips('space_',D.tables[13].slice(1,8).map(r=>r[0]+'. '+r[1]))+chips('spaceHalf_',['8а. Юг (кафе)','8б. Восток (туалет)'])+confirmationControl('space'))+panel('Маршрут · новая версия','Ресепшен → '+route.join(' → ')+' → ресепшен.<p>Подсказка после 90 секунд: зал II — четвёртое помещение после ресепшена. Отметить помощь отдельно.</p>')+watch('route')+panel('Часть 2','<p>Отмечайте помещение только в том случае, если оно названо на правильной позиции маршрута.</p>'+
        chips('route_',route.map((x,i)=>(i+1)+'. '+x))+btn('routeHelp','Использована подсказка при построении маршрута')+
        field('routeAlt','Альтернативный маршрут / нарушения',true)+confirmationControl('routeAlternative')+alternativeRejectControl()+confirmationControl('route'))}
if(k===9){left+=watch('alibiW')+panel('Ключ',tableHTML(D.tables[14].map(row=>row.slice(0,2)))+'<p>Александр Крамер — единственный оставшийся кандидат в рамках условий задачи.</p>');right=panel('Обоснование',alibiControls())}
if(k===10){left+=panel('Порядок','Сначала свободный пересказ рассказа, затем вопросы к нему. Далее свободное описание фотографии (60 секунд), затем вопросы. Не показывать стимулы.<p>Не раскрывать ключи до окончания. Повторные вопросы могли облегчить запоминание.</p>');right=panel('Свободный пересказ',timer('delay',60)+score('df_',20)+chips('df_',free1)+confirmationControl('delayedStory'))+panel('Рассказ',questions('dq_',q10)+confirmationControl('delayedStoryQuestions'))+panel('Свободный рассказ о фотографии',timer('delayPhoto',60)+score('dvf_',20)+chips('dvf_',free2)+confirmationControl('delayedPhoto'))+panel('Фотография',questions('dv_',v10)+confirmationControl('delayedPhotoQuestions'))}const blocks=[1,2,6,7,8,9,10].includes(k)
  ? `<div class="task-stack">${left}${right}</div>`
  : `<div class="cols${k===5?' sequence-cols':''}"><div>${left}</div><div>${right}</div></div>`;
return blocks+panel('Наблюдения','<div class="chips">'+obs[k-1].map((label,i)=>k===2&&i===1?'':btn('obs'+k+'_'+i,label)).join('')+'</div>'+field('note'+k,'Свободные заметки',true)+`${qualityGuide(k)}<label>Ваша качественная оценка<select onchange="set('quality${k}',this.value)">${['','Уверенное выполнение','Потребовало усилий','Смешанный результат','Недостаточно информации'].map(x=>`<option ${val('quality'+k)===x?'selected':''}>${x||'Не оценено'}</option>`).join('')}</select></label>`)+status(k)+transitionFeedback(k)}

const sequenceResults = [
  ['+', 'Правильно назвал'],
  ['−', 'Назвал неправильно'],
  ['noRecall', 'Не смог назвать']
];

function setSequenceResult(key, value) {
  set(key, val(key) === value ? '' : value);
}

function seqTable(series) {
  return '<table class="seq"><tr><th>Стимул → ответ</th><th>Результат</th><th>Особенности</th></tr>' +
    sequenceRows(series).map(({key,stimulus,answer}) => {
      const results = sequenceResults.map(([value, label]) => {
        const selected = val(key) === value;
        return `<button type="button" class="${selected ? 'active' : ''}" aria-pressed="${selected}" onclick="setSequenceResult('${key}','${value}')">${label}</button>`;
      }).join('');
      return `<tr><td><b>${stimulus}</b><small>→ ${answer}</small></td>
        <td><div class="seq-options">${results}</div></td>
        <td><div class="seq-options">${btn('intr' + key, 'Привнесение')}${btn('order' + key, 'Перепутан порядок')}${btn('omit' + key, 'Пропускает элементы')}</div></td></tr>`;
    }).join('') + '</table>';
}

function keyMisses() {
  return scoreKeySearch(taskScoringContext(S,SCORING_CONFIG,3)).metrics.misses ?? '—';
}

function bounded(k,max) {
  const value=integerInputValue(val(k));
  return value!==null&&value<=max?value:null;
}
function codeStats(){let last=bounded('codeLast',40),falseN=bounded('codeFalse',20);if(last===null||falseN===null)return null;let targets=different.filter(i=>i<=last),hit=different.filter((i,j)=>i<=last&&val('diff_'+j)).length;if(falseN>last-targets.length)return null;return {last,hit,targets:targets.length,correct:last-targets.length+hit-falseN,falseN}}
function calc(k){if(k==='keys'){let a=bounded('keysCorrect',12),b=bounded('keysWrong',45);return a===null||b===null?'Введите оба числа':`Найдено ${a}/12; пропуски ${12-a}; ложные отметки ${b}`}if(k==='codes'){let a=codeStats();return a?`Верно ${a.correct}/${a.last}; замечено различий ${a.hit}/${a.targets}; не обработано ${40-a.last}; ложные отметки ${a.falseN}`:'Укажите обработанные строки и ложные отметки (0, если нет)'}if(k.startsWith('sort')){let a=bounded(k+'err',18);return a===null?'Введите ошибки':`Верно ${18-a}/18`}if(k.startsWith('stroop')){let a=bounded(k+'err',40);return a===null||!val(k+'full')?'Подтвердите предъявление всех 40 и введите ошибки':`Верно ${40-a}/40; ошибок ${a}; самоисправлений ${bounded(k+'s',40)??'—'}`}return ''}
function metrics(k){let c=count;switch(k){case 1:return [['Свободный пересказ',c('f1_'),20],['Ответы на вопросы',c('q1_'),19]];case 2:return [['Свободное описание',c('f2_'),20],['Ответы на вопросы',c('q2_'),12]];case 3:return [['Найденные цели',bounded('keysCorrect',12),12]];case 4:{let a=codeStats();return [['Точность обработанных',a?.correct??null,a?.last||0],['Обработано строк',a?.last??null,40]]}case 5:return ['A','B','C'].map(x=>{let ks=Object.keys(S.v).filter(k=>k.startsWith('seq'+x)&&['+','−'].includes(val(k)));return ['Серия '+x,ks.length?ks.filter(k=>val(k)==='+').length:null,ks.length]});case 6:return sortRules.map((_,i)=>['Этап '+(i+1),bounded('sort'+i+'err',18)===null?null:18-bounded('sort'+i+'err',18),18]);case 7:return [0,1,2].map(i=>['Серия '+(i+1),val('stroop'+i+'full')&&bounded('stroop'+i+'err',40)!==null?40-bounded('stroop'+i+'err',40):null,40]);case 8:return [['Ориентация',c('space_')+c('spaceHalf_')*.5,8],['Маршрут',c('route_'),7]];case 9:return [['Обоснование и выбор',c('alibi_'),6]];case 10:return [['Рассказ свободно',c('df_'),20],['Рассказ по вопросам',c('dq_'),9],['Фото свободно',c('dvf_'),20],['Фото по вопросам',c('dv_'),8]]}}
const benefits=['Устная память: после созвона вспомнить, кто что обещал и к какому сроку; удержать устные инструкции врача; запомнить имя нового коллеги.','Зрительная память: вспомнить, где оставили паспорт, какой значок видели в интерфейсе, как выглядело место парковки.','Избирательное внимание: найти нужную строку в большой таблице, заметить нужный товар среди похожих упаковок, проверить список документов.','Темп и точность: сверить банковские реквизиты, номера билетов, суммы в счетах; заметить перестановку цифр перед отправкой.','Рабочая память: удерживать промежуточный результат при устном счёте, выполнять многошаговую инструкцию, сравнивать варианты в разговоре.','Гибкость: перестроиться при изменении требований к рабочей задаче, переключиться между разными правилами заполнения документов, изменить план поездки.','Контроль реакции: не нажать привычную кнопку при изменении интерфейса, остановиться перед автоматическим открытием соцсетей, проверить импульсивный ответ.','Пространственное мышление и планирование: ориентироваться в незнакомом здании, читать схему пересадок, выбирать последовательность остановок с учётом ограничений.','Логика: сопоставить противоречивые сообщения, проверить условия договора, отличить предположение от подтверждённого факта.','Отсроченное воспроизведение: вспомнить вечером содержание утренней встречи, детали прочитанного или увиденного без повторного просмотра.'];
const lifeExamples=[["Вспомнить после созвона, кто и к какому сроку обещал выполнить задачу.", "Запомнить устные рекомендации врача до того, как появится возможность записать их.", "Пересказать близкому содержание подкаста или разговора.", "Удержать имена, даты и детали рассказа собеседника.", "Вспомнить объяснение преподавателя без повторного прослушивания."], ["Вспомнить, куда положили паспорт или ключи.", "Узнать нужный поворот по знакомому фасаду.", "Вспомнить расположение кнопки в приложении.", "Запомнить, на какой полке лежал товар.", "Воссоздать расположение вещей после осмотра комнаты."], ["Найти нужную строку в большой таблице.", "Заметить нужный товар среди похожих упаковок.", "Найти нужный документ среди файлов с похожими названиями.", "Выделить важные данные в перегруженном интерфейсе.", "Найти конкретную дату в длинном расписании."], ["Сверить номер банковского счёта перед переводом.", "Заметить переставленные цифры в номере билета.", "Сравнить артикулы двух похожих товаров.", "Проверить суммы и номера в счёте.", "Быстро сверить данные паспорта с бронью."], ["Посчитать скидку в уме, удерживая промежуточный результат.", "Выполнить несколько устных указаний подряд.", "Удержать аргументы собеседника, формулируя ответ.", "Переставить пункты плана в уме.", "Сравнить несколько вариантов покупки без постоянного перечитывания."], ["Перестроить работу после изменения требований заказчика.", "Заполнять разные типы документов по разным правилам.", "Изменить план поездки при отмене рейса.", "Переключаться между задачами с разными критериями.", "Применять разные правила к разным категориям писем."], ["Не нажать привычную кнопку после обновления приложения.", "Остановиться и проверить первый импульсивный ответ.", "Следовать новой инструкции, несмотря на старую привычку.", "Не перепутать действие при смене правил в работе.", "Заметить и исправить автоматическую ошибку до отправки сообщения."], ["Определить направление движения по карте в незнакомом городе.", "Понять, куда повернуть после выхода из метро.", "Спланировать маршрут с несколькими остановками.", "Представить расположение мебели по плану квартиры.", "Выбрать порядок посещения мест с учётом ограничений."], ["Сопоставить разные версии одного события.", "Проверить, подтверждается ли обещание условиями договора.", "Отличить убедительную догадку от факта.", "Исключить неподходящие варианты при выборе квартиры.", "Проверить противоречивые отзывы перед покупкой."], ["Вечером вспомнить договорённости утренней встречи.", "На следующий день пересказать содержание лекции.", "Вспомнить детали увиденного объявления без повторного просмотра.", "Вернуться к книге после перерыва и вспомнить сюжет.", "Вспомнить содержание разговора спустя несколько часов."]];
const qualityRules=[["Большинство смысловых деталей и ответов верны; пересказ связный, без существенных искажений.", "Много пропусков или искажений; трудно самостоятельно восстановить содержание.", "Пересказ и ответы заметно различаются либо общий смысл сохранён, но детали теряются."], ["Большинство предметов и признаков воспроизведены без существенных подмен.", "Много пропусков, подмен предметов или признаков.", "Предметы вспоминает, но путает цвета, количество или расположение; либо вопросы заметно помогают."], ["10–12 целей, не более одной ложной отметки.", "До 6 целей или 4 и более ложных отметок.", "7–9 целей либо 2–3 ложные отметки; учитывайте стратегию поиска."], ["Точное сравнение при достаточном для условий задания объёме.", "Много ошибок или небольшой объём правильно обработанного материала. Учитывайте условия выполнения.", "Точность и объём выполнения дают разные ориентиры, например выполнено мало пар с высокой точностью."], ["Уверенно выполняет короткие и более длинные последовательности во всех предъявленных сериях.", "Повторные ошибки уже на коротких последовательностях или систематическая потеря правила.", "Прямой порядок даётся легче обратного или сортировки; отдельные серии различаются."], ["На каждом этапе 16–18 верных размещений, удерживает правила самостоятельно.", "На нескольких этапах 12 или меньше верных либо регулярно возвращается к старому правилу.", "Простые этапы точны, на сложных появляются ошибки или заметно возрастает время."], ["В каждой серии количество ошибок не превышает 2; удерживает инструкцию.", "В нескольких сериях количество ошибок составляет 6 и более или теряет правило.", "Ошибки или замедление преимущественно в конфликтной серии; учитывайте самоисправления."], ["7–8 баллов за ориентацию и 6–7 за маршрут без подсказки.", "До 4 за ориентацию и/или до 3 за маршрут при полном предъявлении.", "Ориентация и планирование различаются либо маршрут найден с подсказкой."], ["5–6 баллов, верный подозреваемый и опора на объективные улики.", "До 2 баллов либо вывод противоречит доказательствам.", "3–4 балла или верная догадка без достаточного обоснования."], ["Сохраняет большинство ранее воспроизведённых деталей обеих модальностей.", "Теряет значительную часть ранее воспроизведённых деталей в обеих модальностях.", "Сохранность рассказа и фотографии различается либо вопросы помогают восстановить детали."]];
function qualityGuide(k){return `<div class="qualityguide"><h3>Как выбрать качественную оценку</h3>${['Уверенное выполнение','Потребовало усилий','Смешанный результат'].map((x,i)=>`<p><b>${x}:</b> ${qualityRules[k-1][i]}</p>`).join('')}<p><b>Недостаточно информации:</b> пропуск, неполное предъявление, технические помехи или существенная помощь, мешающие выводу.</p><small>Рабочие ориентиры для этого задания, не возрастные нормы. Учитывайте наблюдения и условия.</small></div>`}
function interpretation(k){let m=metrics(k).filter(x=>x[1]!==null&&x[2]>0);if(!m.length)return 'Недостаточно данных.';if(S.status[k]==='partial')return 'Частичное выполнение — вывод ограничен.';let parts=m.map(([t,a,b])=>{let p=a/b;return t+': '+(p>=.8?'высокая доля верных компонентов':p>=.5?'часть компонентов выполнена верно':'небольшая доля верных компонентов')});if(k===3){let e=bounded('keysWrong',45);if(e!==null)parts.push('Ложные отметки: '+e)}
if(k===4){let a=codeStats();if(a)parts.push('Не обработано: '+(40-a.last))}if(k===6||k===7)parts.push('Время по этапам: '+Array.from({length:k===6?4:3},(_,i)=>wt((k===6?'sortW':'stroopW')+i)).join(' / '));if(k===9&&!val('alibi_4'))parts.push('Верный подозреваемый не отмечен');return parts.join('. ')+'.'}
function bars(k){return metrics(k).map(([t,a,b])=>`<div class="metric"><b>${t}</b> · ${a===null?'не зафиксировано':a+' / '+b}<div class="bar"><i style="width:${a===null||!b?0:Math.min(100,a/b*100)}%"></i></div></div>`).join('')}
function result(k){if(S.status[k]==='skip')return 'Не исследовано';if(!S.status[k])return 'Не подтверждено';let r=metrics(k).map(([t,a,b])=>t+': '+(a===null?'—':a+'/'+b)).join('; ');if(k===3)r+='; '+calc('keys');if(k===4)r+='; '+calc('codes');if(k===6||k===7)r+='; время: '+Array.from({length:k===6?4:3},(_,i)=>wt((k===6?'sortW':'stroopW')+i)).join(' / ');if(k===9)r+='; время '+wt('alibiW');return (S.status[k]==='partial'?'Частично: ':'')+r}
function feedback(k){return `<section id="feedback" class="panel summarybox"><h2>Итог задания ${k}</h2>${k===8?spaceTimeSummary():''}${bars(k)}<h3>Что получилось</h3><p>${esc(interpretation(k))}</p><p><b>Оценка специалиста:</b> ${esc(val('quality'+k)||'Не выбрана')}</p><h3>Где это пригодится в жизни</h3><ul>${lifeExamples[k-1].map(x=>'<li>'+esc(x)+'</li>').join('')}</ul></section>`}
function finish(k, x) {
  if (storageBlocked || k !== S.step - 2 || k < 1 || k > 10 || !taskStatuses.includes(x)) return;
  if (x === 'done' && completionIssues(k).length) {
    completionAttempt = k;
    refreshEntryControls();
    document.getElementById('completion-error')?.focus();
    return;
  }
  completionAttempt = null;
  const sample = timeSample();
  let expired = false;
  for (const key of taskClocks[k] || []) expired = pauseClock(key, sample) || expired;
  if (x === 'done' || x === 'partial') {
    for (const key of taskStopwatches[k] || []) {
      if (!S.watchResults?.[key]) storeWatchResult(key, 'completion');
    }
  }
  S.status[k] = x;
  save();
  if (expired) beep();
  render();
  const feedbackPanel = document.getElementById('feedback');
  if (feedbackPanel) feedbackPanel.scrollIntoView({block:'start',behavior:'smooth'});
}
