// Filled once by start.mjs before initializeSession() or the first render.
let SCORING_AXIS_KEYS, SCORING_CONFIG, computeSession,
  entryScoringNumber, scoringPresent, scoringConfirmed, scoringGroupStop,
  scoringSequenceRule, scoringCodeCounts, taskScoringContext, scoreKeySearch,
  formatScoringNumber, formatScoringTime;

// The interface reads a fresh derived snapshot on demand. It is never written to storage.
function getScoringSnapshot() {
  // Reject invalid historical representations at the scoring boundary, leaving the stored answer editable.
  let values=S.v;
  for (const key of Object.keys(INTEGER_INPUT_LIMITS)) {
    const value=S.v[key];
    if (!scoringPresent(value) || integerInputValue(value)!==null) continue;
    if (values===S.v) values={...S.v};
    values[key]=NaN;
  }
  return computeSession(values===S.v?S:{...S,v:values},SCORING_CONFIG);
}

const scoringReasonLabels={
  invalid_scoring_configuration:'Некорректная конфигурация',
  not_completed:'Задание не завершено',partial:'Задание проведено частично',skipped:'Не исследовано',
  missing_confirmation:'Не хватает подтверждения',stale_confirmation:'Требуется повторное подтверждение',
  missing_number:'Не введено число',invalid_number:'Недопустимое число',invalid_checkbox:'Некорректная отметка',
  zero_processed_pairs:'Нет обработанных пар для расчёта индекса и точности',
  difference_outside_processed_range:'Есть отметки за пределами обработанных строк',
  false_marks_exceed_matching_pairs:'Ложных отметок больше, чем одинаковых пар в обработанных строках',
  invalid_attempt:'Недопустимый результат попытки',missing_attempts:'Нет результатов некоторых обязательных попыток',
  answers_after_stop:'Отметки есть после точки остановки',stop_not_reached:'Условие остановки не выполнено',
  missing_before_stop:'Не заполнены попытки до остановки',invalid_series_mode:'Недопустимый способ завершения серии',
  interrupted_series:'Серия прервана',corrections_exceed_errors:'Самоисправлений больше, чем ошибочных элементов',
  stale_alternative:'Альтернативу нужно подтвердить повторно',alternative_without_description:'У подтверждённой альтернативы нет описания',
  missing_suspect_choice:'Подозреваемый не выбран',invalid_suspect_choice:'Недопустимый вариант подозреваемого',
  argument_contradicts_choice:'Обоснование противоречит выбору',insufficient_data:'Недостаточно данных',
  invalid_confirmed_time:'Некорректное подтверждённое время'
};

function scoringReasons(reasons) {
  return [...new Set(reasons.map(({code})=>scoringReasonLabels[code]||code))].join('; ');
}

function scoringPrimary(task,comparison) {
  const m=task.metrics;
  if (!m) return '';
  const pair=p=>formatScoringNumber(p.points,'points')+'/'+p.maxPoints;
  const recall=m=>pair(m.recall)+' · вопросы '+pair(m.questions);
  const time=w=>formatScoringTime(w?.ms);
  const change=c=>Number.isFinite(c.deltaMs)?formatScoringNumber(c.deltaSeconds,'points')+' с · '+formatScoringNumber(c.deltaPercent,'percent'):'—';
  switch(task.id) {
    case 1:case 2:return 'Воспроизведение '+recall(m);
    case 3:return 'Пропуски '+formatScoringNumber(m.misses,'points')+' · ложные отметки '+formatScoringNumber(m.F,'points')+
      ' · полнота '+formatScoringNumber(m.completeness,'percent')+' · точность '+formatScoringNumber(m.choiceAccuracy,'percent');
    case 4:return 'Обработано '+miniNumber(m.L)+' · верно '+miniNumber(m.C)+' · ошибки '+miniNumber(m.E)+
      ' · точность '+miniPercent(m.accuracy)+' · целевой объём '+miniPercent(m.targetAttainment)+
      [m.volumeCategory?.label,m.accuracyCategory?.label].filter(Boolean).map(label=>' · '+label).join('');
    case 5:return m.series.map(s=>s.id+' · балл '+miniFraction(s.calibratedScore,100)+
      ' · правильные из предъявленных '+miniFraction(s.conducted?s.correct:null,s.presented)+
      ' · успешная длина '+miniLength(s)+' · стабильность '+miniFraction(s.stability?.correct,s.stability?.presented)).join(' / ');
    case 6:return 'Время этапов '+m.stages.map(s=>time(s.time)).join(' / ')+' · изменения '+m.comparisons.map(change).join(' / ');
    case 7:return 'Итоговые ошибки '+m.series.map(s=>formatScoringNumber(s.finalErrors,'points')).join(' / ')+' · интерференция '+change(m.interference);
    case 8:return 'Ориентация '+pair(m.orientation)+' · маршрут до/после подсказки '+
      formatScoringNumber(m.route.rawPoints,'points')+' / '+formatScoringNumber(m.route.finalPoints,'points')+' · время '+time(m.orientation.time)+' / '+time(m.route.time);
    case 9:return 'Критерии '+pair(m)+' · время '+time(m.time);
    case 10:return 'Рассказ '+recall(m.story)+' · фото '+recall(m.photo)+' · разницы воспроизведения '+
      formatScoringNumber(comparison.story.deltaPoints,'points')+' / '+formatScoringNumber(comparison.photo.deltaPoints,'points')+' балла.';
  }
}

function scoringReviewMarkup(snapshot) {
  const rows=Object.values(snapshot.taskMetrics).map(task=>{
    const result=Object.entries(task.indices).map(([id,x])=>id+' '+formatScoringNumber(x.index,'index')).join(' · ');
    const reasons=scoringReasons([...Object.values(task.indices).flatMap(x=>x.reasons),...task.warnings]);
    return '<tr><th scope="row">'+esc(D.tasks[task.id].title)+'</th><td>'+esc(result)+'</td><td>'+
      esc([scoringPrimary(task,snapshot.memoryComparison),reasons].filter(Boolean).join(' · '))+'</td></tr>';
  }).join('');
  const axes=Object.values(snapshot.domainMetrics).map(axis=>{
    const reasons=scoringReasons(axis.missingSources.flatMap(source=>source.reasons));
    return '<tr><th scope="row">'+esc(axis.label)+'</th><td>'+esc(formatScoringNumber(axis.index,'index'))+
      '</td><td>'+esc(formatScoringNumber(axis.coveragePercent,'coverage'))+'</td><td>'+esc(reasons)+'</td></tr>';
  }).join('');
  return '<p class="muted">Версия '+esc(snapshot.scoringVersion??'—')+
    '. Успешность выполнения авторских заданий, 0–100. Не возрастная норма.</p>'+
    '<table class="scoring-review"><thead><tr><th scope="col">Задание</th><th scope="col">Индекс</th><th scope="col">Показатели и причины</th></tr></thead><tbody>'+rows+'</tbody></table>'+
    '<p class="muted">'+esc(snapshot.memoryComparison.note)+'</p>'+
    '<table class="scoring-review"><thead><tr><th scope="col">Направление</th><th scope="col">Индекс</th><th scope="col">Покрытие</th><th scope="col">Причины</th></tr></thead><tbody>'+axes+'</tbody></table>';
}

function openScoringReview(details) {
  if (!details.open) return;
  const snapshot=profileScreen?.session===S&&S.step===13?profileScreen.snapshot:getScoringSnapshot();
  details.querySelector('[data-scoring-review-content]').innerHTML='<h3>Проверка расчётов v'+esc(snapshot.scoringVersion??'—')+'</h3>'+scoringReviewMarkup(snapshot);
}

function expertPurposeCard(k) {
  const {purpose,examples}=EXPERT_PURPOSES[k-1];
  const skipped=S.status[k]==='skip';
  return `<section class="panel summarybox expert-purpose"><h2>${skipped?'Что исследует это задание?':'Зачем мы выполняли это задание?'}</h2><p>${esc(purpose)}</p>
    <h3>Как это применяется в жизни?</h3><ul>${examples.map(example=>'<li>'+esc(example)+'</li>').join('')}</ul></section>`;
}

const EXPERT_PURPOSES=[
  ['Задание исследует, как человек запоминает и воспроизводит смысл и детали услышанного.',[0,1,4]],
  ['Задание исследует, как человек запоминает предметы, их признаки и расположение на изображении.',[0,2,4]],
  ['Задание исследует поиск нужной информации среди похожих отвлекающих элементов.',[0,1,2]],
  ['Задание исследует точность и объём последовательного сравнения информации за ограниченное время.',[0,1,3]],
  ['Задание исследует удержание информации в рабочей памяти и её мысленное преобразование.',[0,1,2]],
  ['Задание исследует удержание правил и переключение между ними при изменении условий.',[0,1,2]],
  ['Задание исследует, как человек удерживает текущее правило, когда привычная реакция ему противоречит.',[0,2,3]],
  ['Задание исследует пространственную ориентацию, мысленные повороты и построение маршрута по условиям.',[0,2,4]],
  ['Задание исследует сопоставление улик, проверку альтернативных объяснений и обоснование вывода.',[0,1,3]],
  ['Задание исследует воспроизведение услышанного и увиденного после того, как человек занялся другими задачами.',[0,1,3]]
].map(([purpose,exampleIds],i)=>({purpose,examples:exampleIds.map(id=>lifeExamples[i][id])}));

const MINI_SERIES_NAMES = ['Чтение слов','Цвет символов','Цвет текста'];
const MINI_SEQUENCE_NAMES = {A:'Прямой порядок',B:'Обратный порядок',C:'Сортировка'};
const MINI_CRITERIA = [
  'Определение временного интервала','Анализ доказательств совещания','Анализ записи камеры',
  'Анализ кассы и видеозаписи','Итоговый выбор','Обоснование вывода'
];
const MINI_MEMORY_NOTE = 'Некоторые детали могли повторно встречаться в ходе детективного сюжета. Сравнение отражает объём воспроизведения, а не точную долю сохранившихся деталей';
const MINI_NORM_NOTE = 'Показатель отражает результат выполнения авторского задания и не является медицинской или возрастной нормой';
const MINI_COMPARISON_REASONS = {
  comparison_requires_confirmed_parts:'Недостаточно подтверждённых этапов или серий',
  comparison_requires_confirmed_time:'Для сравнения нужно зафиксировать оба времени',
  comparison_requires_positive_time:'Для сравнения нужны два положительных времени',
  zero_reference_time:'Относительное изменение при нулевом исходном времени недоступно',
  unrepresentable_time_ratio:'Относительное изменение недоступно'
};
const MINI_RESULT_REASONS = {
  not_completed:'Завершите задание, чтобы увидеть результаты',
  missing_confirmation:'Подтвердите полноту проведения',
  stale_confirmation:'Ответы изменились. Подтвердите результаты повторно',
  corrections_exceed_errors:'Проверьте количество ошибок и самоисправлений',
  stale_alternative:'Подтвердите альтернативный маршрут повторно',
  missing_number:'Заполните обязательные числовые поля',
  invalid_number:'Проверьте допустимые значения числовых полей'
};
const miniNumber = value => formatScoringNumber(value,'points');
const miniPercent = value => formatScoringNumber(value,'percent');
const miniTime = time => formatScoringTime(time?.ms);

function miniFraction(value,max) {
  return Number.isFinite(value)&&Number.isFinite(max)?miniNumber(value)+'/'+miniNumber(max):'—';
}

function miniSigned(value,kind,unit='') {
  if (!Number.isFinite(value)) return '—';
  const formatted=formatScoringNumber(value,kind).replace(/^-/,'−');
  return (value>0?'+':'')+formatted+unit;
}

function miniPairs(rows,primary=false) {
  return '<dl class="'+(primary?'mini-kpis':'mini-data')+'">'+rows.map(([label,value])=>
    '<div><dt>'+esc(label)+'</dt><dd>'+esc(value??'—')+'</dd></div>').join('')+'</dl>';
}

function miniBar(label,points,max,percent,hint='') {
  if (!Number.isFinite(points)||!Number.isFinite(max)||!Number.isFinite(percent)) return '';
  return `<div class="mini-row"><div class="mini-row-label"><span>${esc(label)}</span><strong>${esc(miniFraction(points,max))}</strong></div>
    <div class="mini-meter" aria-hidden="true"><span style="width:${Math.max(0,Math.min(100,percent))}%"></span></div>${hint?'<small class="mini-bar-hint">'+esc(hint)+'</small>':''}</div>`;
}

function miniFractionBar(label,points,max) {
  return miniBar(label,points,max,Number.isFinite(points)&&max>0?100*points/max:null);
}

function miniTiles(found,misses) {
  if (!Number.isInteger(found)||!Number.isInteger(misses)||found<0||misses<0||found+misses!==SCORING_CONFIG.maxima.targets) return '';
  const tiles=Array.from({length:found+misses},(_,i)=>i<found?'<span></span>':'<span class="mini-rest"></span>').join('');
  return '<div class="mini-tiles" aria-hidden="true">'+tiles+'</div>';
}

function miniSegments(items,max) {
  if (!items.every(item=>Number.isFinite(item[1])&&item[1]>=0)||items.reduce((sum,item)=>sum+item[1],0)!==max) return '';
  const geometry=items.filter(([,count])=>count>0).map(([,count,tone])=>
    `<span class="mini-${tone}" style="width:${100*count/max}%"></span>`).join('');
  return '<div class="mini-segments" aria-hidden="true">'+geometry+'</div>'+miniPairs(items.map(([label,count])=>[label,miniNumber(count)]));
}

function miniIndex(result,ring=false,caption='Индекс выполнения задания') {
  if (!Number.isFinite(result?.index)) return '';
  const value=formatScoringNumber(result.index,'index');
  const graphic=ring?`<svg viewBox="0 0 64 64" aria-hidden="true" focusable="false"><circle class="mini-ring-track" cx="32" cy="32" r="27"/>${
    result.index>0?`<circle class="mini-ring-value" cx="32" cy="32" r="27" pathLength="100" stroke-dasharray="${result.index} 100"/>`:''}</svg>`:'';
  const label=result.category?.label;
  return `<div class="mini-hero">${graphic}<div><small>${esc(caption)}</small><strong class="mini-index">${esc(value)}<small>/100</small></strong>${
    label?`<p class="mini-category">Автоматическая оценка: <strong>${esc(label)}</strong></p>`:''}</div></div>`;
}

function miniPart(title,body) {
  return `<section class="mini-part"><h3>${esc(title)}</h3>${body||'<p class="mini-caption">Результат недоступен</p>'}</section>`;
}

function miniDetailGroup(title,rows) {
  return '<section class="mini-detail-group"><h3>'+esc(title)+'</h3>'+miniPairs(rows)+'</section>';
}

function miniExpert(task) {
  return task.expertAssessment?`<p class="mini-expert">Экспертная оценка: <strong>${esc(task.expertAssessment)}</strong></p>`:'';
}

function miniObservations(task) {
  if (!task.observations?.length) return '';
  return '<h3>Отмеченные наблюдения</h3><ul class="mini-notes">'+task.observations.map(item=>'<li>'+esc(item.label)+'</li>').join('')+'</ul>';
}

function miniReasons(task) {
  const entries=[...task.reasons,...task.warnings,...Object.values(task.indices).flatMap(result=>result.reasons)];
  return [...new Set(entries.filter(({code})=>!['partial','skipped'].includes(code)).map(({code})=>
    MINI_RESULT_REASONS[code]||scoringReasonLabels[code]||'Недостаточно данных для расчёта'))];
}

function miniReasonList(reasons) {
  return reasons.length?'<ul class="mini-reasons">'+reasons.map(label=>'<li>'+esc(label)+'</li>').join('')+'</ul>':'';
}

function miniState(task) {
  if (task.state==='partial') return '<p class="mini-state">Задание проведено частично</p>';
  if (task.state==='skipped') return '<p class="mini-state">Задание не исследовано</p>';
  if (task.state==='valid') {
    return task.id===4&&task.metrics.L===0?'<p class="mini-state">Задание проведено. Ни одна пара не обработана.</p>':'';
  }
  const reasons=miniReasons(task);
  return `<p class="mini-state">${esc(reasons[0]||'Недостаточно данных для расчёта')}</p>`;
}

function miniMemoryCharts(m,recallLabel) {
  return miniBar(recallLabel,m.recall.points,m.recall.maxPoints,m.recall.percent)+
    miniBar('Ответы на вопросы',m.questions.points,m.questions.maxPoints,m.questions.percent);
}

function miniMemoryDetails(m,recallLabel) {
  return miniDetailGroup(recallLabel,[['Зачтённые компоненты',miniFraction(m.recall.points,m.recall.maxPoints)],['Выполнение',miniPercent(m.recall.percent)]])+
    miniDetailGroup('Ответы на вопросы',[['Зачтённые компоненты',miniFraction(m.questions.points,m.questions.maxPoints)],['Выполнение',miniPercent(m.questions.percent)]]);
}

function miniStageCharts(rows,labels,errors=false) {
  return rows.map((stage,i)=>{
    if (!stage.valid) return '';
    const facts=['точность '+miniPercent(stage.accuracy)];
    if (errors) facts.push('Ошибочных элементов '+miniNumber(stage.total),
      'самоисправлено '+miniNumber(stage.corrected),'неисправленных '+miniNumber(stage.finalErrors));
    if (stage.time) facts.push('время '+miniTime(stage.time));
    return miniBar(labels[i],stage.correct,stage.maxPoints,stage.accuracy,facts.join(' · '));
  }).join('');
}

function miniTimeRows(c) {
  if (!c) return [['Абсолютное изменение','—'],['Относительное изменение','—']];
  return [['Абсолютное изменение',miniSigned(c.deltaSeconds,'points',' с')],
    ['Относительное изменение',miniSigned(c.deltaPercent,'percent')],
    ...(c.reason?[['Примечание',MINI_COMPARISON_REASONS[c.reason]||'Сравнение недоступно']]:[])];
}

function miniSequenceFeatures(series) {
  return series.features.flatMap((feature,i)=>{
    const labels=[feature.intrusion?'Привнесение':'',feature.order?'Перепутан порядок':'',feature.omission?'Пропускает элементы':''].filter(Boolean);
    return labels.length?[['Попытка '+(i+1),labels.join(', ')]]:[];
  });
}

function miniEvidencePoints(task) {
  const m=task.metrics;
  const invalid=task.reasons.some(({code,field})=>code==='invalid_checkbox'&&Object.hasOwn(m.criteria,field));
  return invalid?null:m.evidencePoints;
}

function miniCriterionStates(task) {
  const m=task.metrics;
  const evidence=Number.isFinite(miniEvidencePoints(task));
  const chosen=m.correctChoice;
  return ['interval','meeting','camera','video'].map(name=>evidence?m.criteria['alibiV11_'+name]:null)
    .concat([chosen,chosen===null?null:chosen&&m.argument===true]);
}

function miniCriteria(task) {
  const statuses=miniCriterionStates(task);
  const label=status=>status===null?'Данные отсутствуют':status?'Зачтён':'Не зачтён';
  return '<ul class="mini-criteria">'+statuses.map((status,i)=>
    '<li><strong>'+esc(MINI_CRITERIA[i])+'</strong><span class="mini-criterion-state'+(status===true?' mini-credited':'')+'">'+esc(label(status))+'</span></li>').join('')+'</ul>';
}

function miniMemoryComparison(comparisons) {
  const entries=[['Рассказ',comparisons.story],['Фотография',comparisons.photo]]
    .filter(([,item])=>Number.isFinite(item.deltaPoints)&&Number.isFinite(item.immediate)&&Number.isFinite(item.delayed));
  if (!entries.length) return '';
  return '<h3>Свободное воспроизведение: сразу и позже</h3><div class="mini-compare">'+entries.map(([title,item])=>
    miniPart(title,miniFractionBar('Первоначально',item.immediate,item.maxPoints)+
      miniFractionBar('Отсроченно',item.delayed,item.maxPoints))).join('')+'</div><p class="mini-caption">'+esc(MINI_MEMORY_NOTE)+'</p>';
}

function miniKeyGuide(guide) {
  return ({effort:'Потребовало усилий',confident:'Уверенное выполнение',mixed:'Смешанный результат'})[guide]||null;
}

const PAIR_ACCURACY_WARNING='Низкая точность. Учитывайте количество ошибок при интерпретации индекса.';

function miniIndexFraction(index) {
  return Number.isFinite(index)?formatScoringNumber(index,'index')+'/100':'—';
}

function miniPairCategories(metrics) {
  return [['Объём правильных сравнений',metrics.volumeCategory?.label],
    ['Характеристика точности',metrics.accuracyCategory?.label]].filter(([,value])=>value);
}

function miniLength(series) {
  if (series.maxSuccessfulLength!==null) return miniNumber(series.maxSuccessfulLength);
  return series.calibratedScore!==null?'Нет успешных попыток':'—';
}

function miniSeriesCalibration(series) {
  const label='Серия '+series.id+' · '+MINI_SEQUENCE_NAMES[series.id];
  const length='<p class="mini-caption">Максимальная успешная длина · '+esc(miniLength(series))+'</p>';
  const attempts='Правильные из предъявленных · '+miniFraction(series.correct,series.presented);
  if (series.calibratedScore===null) return series.conducted?miniPairs([[label,attempts]])+length:'';
  return miniBar(label+' · балл серии',series.calibratedScore,100,series.calibratedScore,attempts)+length;
}

function miniMainMetrics(task,snapshot) {
  const m=task.metrics;
  switch(task.id) {
    case 1:return miniMemoryCharts(m,'Свободный пересказ');
    case 2:return miniMemoryCharts(m,'Свободное воспроизведение');
    case 3:return miniPairs([['Найдено целей',miniNumber(m.H)],['Пропущено целей',miniNumber(m.misses)],['Ложные отметки',miniNumber(m.F)]],true)+miniTiles(m.H,m.misses);
    case 4:return miniPairs([['Обработано пар',miniNumber(m.L)],['Целевой объём, пар',miniNumber(m.targetPairs)],
      ['Точность A4',miniPercent(m.accuracy)],['Ошибки',miniNumber(m.E)],...miniPairCategories(m)],true)+
      (m.accuracyCategory?.id==='many_errors'?'<p class="mini-state">'+esc(PAIR_ACCURACY_WARNING)+'</p>':'')+
      (Number.isFinite(m.C)?'<h3>Фактический объём работы</h3>'+miniSegments(
        [['Правильно',m.C,'correct'],['С ошибками',m.E,'errors'],['Не обработано',m.unprocessed,'rest']],SCORING_CONFIG.maxima.pairs):'');
    case 5:return m.series.map(miniSeriesCalibration).join('');
    case 6:return miniStageCharts(m.stages,m.stages.map(s=>'Этап '+s.id));
    case 7:return miniStageCharts(m.series,MINI_SERIES_NAMES,true);
    case 8:{
      const a=m.orientation,b=m.route;
      return '<div class="mini-pair">'+miniPart('Пространственная ориентация',miniIndex(task.indices.I8a)+
        miniBar('Результат части',a.points,a.maxPoints,a.percent))+miniPart('Построение маршрута',miniIndex(task.indices.I8b)+
        miniBar('Итог маршрута',b.finalPoints,b.maxPoints,b.percent)+(b.help&&b.finalPoints!==null?
          '<p class="mini-caption">За использование подсказки учтено −1 балл'+(b.rawPoints===0?' · минимальный итог 0':'')+'</p>':''))+'</div>';
    }
    case 9:return (Number.isFinite(m.points)?miniPairs([['Зачтено критериев',miniFraction(m.points,m.maxPoints)]],true):'')+miniCriteria(task);
    case 10:return '<div class="mini-pair">'+miniPart('Отсроченное воспроизведение рассказа',miniIndex(task.indices.I10v)+miniMemoryCharts(m.story,'Свободный пересказ'))+
      miniPart('Отсроченное воспроизведение фотографии',miniIndex(task.indices.I10z)+miniMemoryCharts(m.photo,'Свободное описание'))+'</div>'+miniMemoryComparison(snapshot.memoryComparison);
  }
}

function miniDetailMetrics(task,snapshot) {
  const m=task.metrics;
  switch(task.id) {
    case 1:return miniMemoryDetails(m,'Свободный пересказ');
    case 2:return miniMemoryDetails(m,'Свободное воспроизведение');
    case 3:return miniPairs([['Полнота поиска',miniPercent(m.completeness)],['Точность выбора',miniPercent(m.choiceAccuracy)],
      ['Найдено целей',miniNumber(m.H)],['Пропущено целей',miniNumber(m.misses)],['Ложные отметки',miniNumber(m.F)],
      ...(snapshot.qualitySuggestions[3]?[['Ориентир для специалиста',miniKeyGuide(snapshot.qualitySuggestions[3].expertGuide)]]:[])]);
    case 4:return miniPairs([['Обработано пар',miniNumber(m.L)],['Правильно обработано',miniNumber(m.C)],['Ошибки',miniNumber(m.E)],
      ['Пропущенные различия',miniNumber(m.missedDifferences)],['Ложные отметки',miniNumber(Number.isFinite(m.C)?m.F:null)],
      ['Необработанные пары',miniNumber(Number.isFinite(m.C)?m.unprocessed:null)],['Точность A4',miniPercent(m.accuracy)],
      ['Достижение целевого объёма',miniPercent(m.targetAttainment)],['Индекс продуктивности',miniIndexFraction(m.productivity)],
      ...miniPairCategories(m),...(Number.isFinite(m.averageSecondsPerPair)?[['Среднее время на пару, с',miniNumber(m.averageSecondsPerPair)]]:[])]);
    case 5:return m.series.map(s=>miniDetailGroup('Серия '+s.id+' · '+MINI_SEQUENCE_NAMES[s.id],[
      ...(s.conducted||s.valid?[
        ['Попыток с ответом',miniNumber(s.presented)],['Правильные ответы',miniNumber(s.correct)],
        ['Неправильные ответы',miniNumber(s.incorrect)],['Не смог назвать',miniNumber(s.noRecall)]
      ]:[['Попытки','Ответы не записаны']]),
      ...(Number.isFinite(s.notPresented)?[['Непредъявленные попытки',miniNumber(s.notPresented)]]:[]),
      ['Завершение серии',Object.hasOwn(sequenceEndChoices,s.mode)?sequenceEndChoices[s.mode]:'—'],
      ['Предусмотрено попыток',miniNumber(s.maxPoints)],['Балл серии',miniFraction(s.calibratedScore,100)],
      ['Максимальная успешная длина',miniLength(s)],['Стабильность на достигнутой длине',miniFraction(s.stability?.correct,s.stability?.presented)],
      ...miniSequenceFeatures(s)])).join('');
    case 6:return m.stages.map(s=>miniDetailGroup('Этап '+s.id,[
      ['Правильно размещено',miniFraction(s.correct,s.maxPoints)],['Точность',miniPercent(s.accuracy)],
      ['Итоговые ошибки после самоисправлений',miniNumber(s.valid?s.errors:null)],
      ...(s.id>1?[['Ошибки старого правила',miniNumber(s.previousRuleErrors)]]:[]),
      ['Подтверждённое время',miniTime(s.valid?s.time:null)]])).join('')+
      m.comparisons.map(c=>miniDetailGroup('Этапы '+c.from+' → '+c.to,miniTimeRows(c))).join('');
    case 7:return m.series.map(s=>miniDetailGroup(MINI_SERIES_NAMES[s.id-1],[
      ['Правильные итоговые ответы',miniFraction(s.correct,s.maxPoints)],['Ошибочные элементы',miniNumber(s.valid?s.total:null)],
      ['Самоисправления',miniNumber(s.valid?s.corrected:null)],['Неисправленные ошибки',miniNumber(s.finalErrors)],
      ['Точность',miniPercent(s.accuracy)],['Подтверждённое время',miniTime(s.valid?s.time:null)]])).join('')+
      miniDetailGroup('Изменение времени выполнения третьей серии относительно второй',miniTimeRows(m.interference));
    case 8:return miniDetailGroup('Пространственная ориентация',[
      ['Полные компоненты',miniNumber(m.orientation.fullMarks)],['Половинные компоненты',miniNumber(m.orientation.halfMarks)],
      ['Результат',miniFraction(m.orientation.points,m.orientation.maxPoints)],['Подтверждённое время',miniTime(m.orientation.time)]])+
      miniDetailGroup('Построение маршрута',[
        ['Баллы по эталонным позициям',miniNumber(m.route.referencePoints)],
        ['Альтернативный маршрут',m.route.alternativeAccepted?'Принят специалистом':m.route.valid?'Зачёт не подтверждён':'—'],
        ['До штрафа',miniNumber(m.route.rawPoints)],
        ['Подсказка',m.route.help===true?'Использована':m.route.valid?'Не отмечена':'—'],
        ['Штраф',miniSigned(m.route.valid?-m.route.penalty:null,'points')],
        ['Итог маршрута',miniFraction(m.route.finalPoints,m.route.maxPoints)],['Подтверждённое время',miniTime(m.route.time)]]);
    case 9:return miniDetailGroup('Анализ доказательств',[
      ['Зачтено за анализ',miniNumber(miniEvidencePoints(task))],['Зачтено всего',miniFraction(m.points,m.maxPoints)],
      ['Итоговый выбор',m.suspect==='undetermined'?'Не смог определить':m.correctChoice===null?'Данные отсутствуют':m.correctChoice?'Верный':'Неверный'],
      ['Обоснование',m.correctChoice===null?'Данные отсутствуют':m.correctChoice&&m.argument===true?'Подтверждено':'Не зачтено'],
      ['Время выполнения',miniTime(m.time)]]);
    case 10:return ['story','photo'].map((name,i)=>{
      const part=m[name],c=snapshot.memoryComparison[name];
      return miniDetailGroup(i?'Фотография':'Рассказ',[
        ['Первоначальное свободное воспроизведение',miniFraction(snapshot.taskMetrics[i+1].state==='valid'?c.immediate:null,c.maxPoints)],['Отсроченное свободное воспроизведение',miniFraction(c.delayed,c.maxPoints)],
        ['Выполнение отсроченного воспроизведения',miniPercent(part.recall.percent)],['Ответы на отсроченные вопросы',miniFraction(part.questions.points,part.questions.maxPoints)],
        ['Выполнение отсроченных вопросов',miniPercent(part.questions.percent)],['Разница свободного воспроизведения',miniSigned(c.deltaPoints,'points',' балла')]]);
    }).join('');
  }
}

function miniCanShowMetrics(task) {
  return task.metrics && (task.state==='valid'||task.state==='partial');
}

function miniPrimary(task,snapshot) {
  const show=miniCanShowMetrics(task);
  const index=show&&task.id!==8&&task.id!==10?miniIndex({index:task.index,category:task.category},true,
    task.id===4?'Индекс продуктивности':'Индекс выполнения задания'):'';
  return '<h2 class="mini-title">Результаты задания</h2>'+miniState(task)+index+
    (show?miniMainMetrics(task,snapshot)||'':'')+(task.state!=='skipped'?miniExpert(task):'');
}

function miniDetails(task,snapshot) {
  return (miniCanShowMetrics(task)?miniDetailMetrics(task,snapshot)||'':'')+
    (task.state!=='skipped'&&task.state!=='not_completed'?miniExpert(task)+miniObservations(task):'')+
    miniReasonList(task.state==='skipped'?[]:miniReasons(task))+
    (task.state==='skipped'?'<p class="mini-state">Задание не исследовано</p>':'')+
    '<p class="mini-caption">'+esc(MINI_NORM_NOTE)+'</p>';
}

let miniDebriefSession;
function renderMiniDebrief(k) {
  const previous=document.getElementById('mini-details');
  const open=miniDebriefSession===S&&previous?.dataset.task===String(k)&&previous.open;
  miniDebriefSession=S;
  const snapshot=getScoringSnapshot(), task=snapshot.taskMetrics[k];
  return `<div class="mini-debrief" id="feedback" data-debrief-task="${k}">
    <section class="panel mini-card"><div data-mini-primary>${miniPrimary(task,snapshot)}</div>
    <details class="mini-details" id="mini-details" data-task="${k}" ontoggle="openMiniDetails(this)"${open?' open':''}>
      <summary>Подробные результаты</summary>
      <div data-mini-content>${open?miniDetails(task,snapshot):''}</div>
    </details></section>${task.status?expertPurposeCard(k):''}</div>`;
}

function openMiniDetails(details) {
  const k=Number(details.dataset.task);
  if (!details.open||k!==S.step-2) return;
  const container=details.querySelector('[data-mini-content]');
  if (!container||container.childElementCount) return;
  const snapshot=getScoringSnapshot();
  container.innerHTML=miniDetails(snapshot.taskMetrics[k],snapshot);
}

function refreshMiniDebrief() {
  const host=document.getElementById('feedback'), k=S.step-2;
  if (!host||host.dataset.debriefTask!==String(k)||!S.status[k]) return;
  const snapshot=getScoringSnapshot(), task=snapshot.taskMetrics[k];
  host.querySelector('[data-mini-primary]').innerHTML=miniPrimary(task,snapshot);
  const details=host.querySelector('#mini-details');
  const content=details.querySelector('[data-mini-content]');
  content.innerHTML=details.open?miniDetails(task,snapshot):'';
}
