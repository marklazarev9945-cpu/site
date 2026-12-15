const PROFILE_NOTE = 'Индексы отражают достижение авторских ориентиров в рамках проведённых заданий. Значение 100 не означает максимальную когнитивную способность. Используемые шкалы не являются возрастными или психометрическими нормами';
const PROFILE_CONTENT = {
  verbalMemory: {
    chart: ['Слухоречевая','память'],
    definition:'Запоминание и воспроизведение смысла и деталей услышанного сразу и после других задач.',
    why:'Помогает использовать информацию после разговора или устного объяснения.',
    examples:['Запоминать договорённости после рабочих встреч.','Усваивать лекции и устные инструкции.','Вспоминать важные детали разговоров.'],
    practice:'После короткой аудиозаписи назвать три ключевые мысли и позже повторить их.'
  },
  visualMemory: {
    chart:['Зрительная','память'],
    definition:'Запоминание предметов, их признаков и расположения на изображении, воспроизведение сразу и после других задач.',
    why:'Помогает возвращаться к ранее увиденной информации без повторного просмотра.',
    examples:['Вспоминать содержание презентаций и схем.','Запоминать расположение предметов.','Находить знакомые элементы интерфейса по памяти.'],
    practice:'Рассмотреть сцену, закрыть изображение и восстановить предметы и их расположение.'
  },
  attention: {
    chart:['Внимание'],
    definition:'Поиск нужных объектов среди отвлекающих и точность сравнения похожих элементов.',
    why:'Помогает замечать важные детали при работе с большим количеством информации.',
    examples:['Находить нужные строки в таблицах.','Проверять информацию среди похожих записей.','Замечать отличия в документах или интерфейсах.'],
    practice:'Искать нужные элементы по зонам, затем перепроверять найденное.'
  },
  processingProductivity: {
    chart:['Продуктивность','обработки','информации'],
    definition:'Объём материала, правильно обработанного за время, отведённое на задание.',
    why:'Помогает в задачах, где одновременно важны объём обработки и точность.',
    examples:['Сравнивать большие списки и документы.','Проверять реквизиты, номера и артикулы.','Сопоставлять данные в повторяющихся рабочих задачах.'],
    practice:'Сравнивать пары записей в заданных условиях и отдельно отмечать объём и точность.'
  },
  workingMemory: {
    chart:['Рабочая','память'],
    definition:'Удержание информации и одновременное преобразование её в уме.',
    why:'Помогает работать с несколькими элементами, сохраняя контекст задачи.',
    examples:['Выполнять вычисления в уме.','Удерживать многоступенчатую инструкцию.','Сопоставлять несколько аргументов в разговоре.'],
    practice:'Удержать короткую последовательность и перестроить её по заданному правилу.'
  },
  executiveFunctions: {
    chart:['Исполнительные','функции'],
    definition:'Удержание актуального правила, переключение между правилами и контроль автоматических реакций.',
    why:'Помогает адаптировать действия при изменении условий.',
    examples:['Перестраивать рабочий процесс при новых требованиях.','Переключаться между задачами с разными правилами.','Проверять привычное действие перед его выполнением.'],
    practice:'Чередовать правила сортировки и отмечать случаи самостоятельного исправления.'
  },
  spatialThinking: {
    chart:['Пространственное','мышление'],
    definition:'Ориентация по визуальным условиям, понимание пространственных отношений и мысленные повороты.',
    why:'Помогает читать схемы и представлять взаимное расположение элементов.',
    examples:['Ориентироваться в незнакомом здании.','Читать карты и технические планы.','Представлять расположение мебели или деталей конструкции.'],
    practice:'Мысленно повернуть схему и описать положение объектов в новом ракурсе.'
  },
  logicalThinking: {
    chart:['Логическое','мышление'],
    definition:'Сопоставление условий и доказательств, проверка альтернатив и обоснование вывода.',
    why:'Помогает принимать решения с учётом фактов и ограничений.',
    examples:['Анализировать причины рабочих проблем.','Проверять гипотезы и сопоставлять аргументы.','Планировать действия с несколькими условиями.'],
    practice:'Выдвинуть два возможных объяснения и проверить каждое по имеющимся фактам.'
  }
};

const PROFILE_SOURCE_TASK = {I1:1,I2:2,I3:3,A4:4,I4:4,I5:5,I6:6,I7:7,I8a:8,I8b:8,I9:9,I10v:10,I10z:10};
const PROFILE_SOURCE_LABEL = {
  A4:'точность сравнения',I4:'продуктивность',I8a:'ориентация',I8b:'маршрут',
  I10v:'рассказ',I10z:'фотография'
};
const profileNumber = value => Number.isFinite(value)?value:null;
const profileText = value => typeof value==='string'&&value.trim()?value:null;
const profileFact = (label,value,unit='points') => ({label,value:value??null,unit});
const profilePlot = (label,points,max,percent) => ({label,points:profileNumber(points),max,percent:profileNumber(percent)});
const profileGroup = (title,facts=[],bars=[]) => ({title,facts,bars});
const profileTime = (label,time) => profileFact(label,profileNumber(time?.ms),'time');
const profilePercent = (label,value) => profileFact(label,value,'percent');
const profileFraction = (label,points,max) => ({label,value:profileNumber(points),max,unit:'fraction'});

function profileMemoryGroups(initial,delayed,comparison,modality) {
  const firstLabel=modality==='story'?'Свободный пересказ':'Свободное воспроизведение';
  const part=(title,entry)=>{
    if (!entry) return profileGroup(title);
    const {recall,questions}=entry;
    return profileGroup(title,[
      profilePercent('Выполнение свободного воспроизведения',recall.percent),
      profilePercent('Выполнение ответов на вопросы',questions.percent)
    ],[
      profilePlot(firstLabel,recall.points,recall.maxPoints,recall.percent),
      profilePlot('Ответы на вопросы',questions.points,questions.maxPoints,questions.percent)
    ]);
  };
  const groups=[part('Первоначальное воспроизведение',initial),part('Отсроченное воспроизведение',delayed)];
  if (Number.isFinite(comparison.deltaPoints)) {
    groups.push({...profileGroup('Свободное воспроизведение сразу и позже',[
      profileFact('Разница свободного воспроизведения',comparison.deltaPoints,'signedPoints')
    ],[
      profilePlot('Первоначально',comparison.immediate,comparison.maxPoints,100*comparison.immediate/comparison.maxPoints),
      profilePlot('Отсроченно',comparison.delayed,comparison.maxPoints,100*comparison.delayed/comparison.maxPoints)
    ]),note:MINI_MEMORY_NOTE+'.'});
  }
  return groups;
}

function profileStageGroups(title,stages,labels,stroop=false) {
  const group=profileGroup(title);
  if (!stages) return group;
  group.stages=stages.map((s,i)=>{
    const facts=s.valid?[
      profilePercent('Точность',s.accuracy),profileTime('Подтверждённое время',s.time),
      ...(stroop?[
        profileFact('Ошибочных элементов',s.total),profileFact('Самоисправления',s.corrected),profileFact('Неисправленные ошибки',s.finalErrors)
      ]:[profileFact('Итоговые ошибки',s.errors),...(i?[profileFact('Ошибки старого правила',s.previousRuleErrors)]:[])])
    ]:[];
    return profileGroup(labels[i],facts,s.valid?[profilePlot('Правильные ответы',s.correct,s.maxPoints,s.accuracy)]:[]);
  });
  return group;
}

function profileShift(title,comparison) {
  return profileGroup(title,[
    profileFact('Абсолютное изменение',comparison.deltaSeconds,'signedSeconds'),
    profileFact('Относительное изменение',comparison.deltaPercent,'signedPercent'),
    ...(comparison.reason?[profileFact('Пояснение',MINI_COMPARISON_REASONS[comparison.reason]||'Сравнение недоступно','text')]:[])
  ]);
}

function profileAxisGroups(id,snapshot) {
  const t=snapshot.taskMetrics;
  const metric=k=>miniCanShowMetrics(t[k])?t[k].metrics:null;
  const group=profileGroup;
  const fact=profileFact;
  switch(id) {
    case 'verbalMemory':return profileMemoryGroups(metric(1),metric(10)?.story,snapshot.memoryComparison.story,'story');
    case 'visualMemory':return profileMemoryGroups(metric(2),metric(10)?.photo,snapshot.memoryComparison.photo,'photo');
    case 'attention':{
      const keys=metric(3),pairs=metric(4);
      const guide=snapshot.qualitySuggestions[3]?.expertGuide;
      return [
        {...group('Поиск целей',keys?[
          fact('Найдено целей',keys.H),fact('Пропущено целей',keys.misses),fact('Ложные отметки',keys.F),
          profilePercent('Полнота поиска',keys.completeness),profilePercent('Точность выбора',keys.choiceAccuracy),
          ...(guide?[fact('Рабочий ориентир для специалиста',miniKeyGuide(guide),'text')]:[])
        ]:[]),tiles:keys?{found:keys.H,missed:keys.misses}:null},
        group('Точность сравнения пар',pairs?[
          profilePercent('Точность обработанного материала',pairs.accuracy),
          fact('Правильно обработано',pairs.C),fact('Обработано пар',pairs.L)
        ]:[])
      ];
    }
    case 'processingProductivity':{
      const m=metric(4);
      return [{...group('Фактический объём работы',m?[
        fact('Обработано пар',m.L),fact('Целевой объём, пар',m.targetPairs),
        profilePercent('Достижение целевого объёма',m.targetAttainment),profilePercent('Точность',m.accuracy),
        fact('Индекс продуктивности',m.productivity,'index'),
        ...miniPairCategories(m).map(([label,value])=>fact(label,value,'text')),
        ...(Number.isFinite(m.averageSecondsPerPair)?[fact('Среднее время на пару, с',m.averageSecondsPerPair)]:[])
      ]:[]),segments:Number.isFinite(m?.C)?[
        {label:'Правильно обработано',value:m.C,tone:'correct'},
        {label:'С ошибками',value:m.E,tone:'errors'},
        {label:'Не обработано',value:m.unprocessed,tone:'rest'}
      ]:null,maxSegments:SCORING_CONFIG.maxima.pairs,
        note:m?.accuracyCategory?.id==='many_errors'?PAIR_ACCURACY_WARNING:null}];
    }
    case 'workingMemory':{
      const m=metric(5);
      return m?m.series.map(s=>{
        const title=MINI_SEQUENCE_NAMES[s.id];
        if (!s.valid&&!s.conducted) return group(title);
        return group(title,[
          fact('Максимальная успешная длина',s.maxSuccessfulLength??(s.calibratedScore!==null?'Нет успешных попыток':null),
            s.maxSuccessfulLength===null?'text':'points'),
          profileFraction('Правильные из предъявленных',s.correct,s.presented),
          fact('Предусмотрено попыток',s.maxPoints),fact('Неверные ответы',s.incorrect),
          fact('Не смог назвать',s.noRecall),fact('Непредъявленные попытки',s.notPresented),
          fact('Завершение серии',sequenceEndChoices[s.mode]??null,'text'),
          profileFraction('Стабильность на достигнутой длине',s.stability?.correct,s.stability?.presented),
          ...miniSequenceFeatures(s).map(([label,value])=>fact(label,value,'text'))
        ],[profilePlot('Балл серии',s.calibratedScore,100,s.calibratedScore)]);
      }):[group('Прямой порядок, обратный порядок и сортировка')];
    }
    case 'executiveFunctions':{
      const sorting=metric(6),stroop=metric(7);
      const sortGroup=profileStageGroups('Переключение правил',sorting?.stages,sorting?.stages.map(s=>'Этап '+s.id));
      const signalGroup=profileStageGroups('Контроль автоматических реакций',stroop?.series,MINI_SERIES_NAMES,true);
      if (sorting) sortGroup.stages.push(...sorting.comparisons.map(c=>profileShift('Время этапов '+c.from+' → '+c.to,c)));
      if (stroop) signalGroup.stages.push(profileShift('Изменение времени третьей серии относительно второй',stroop.interference));
      return [sortGroup,signalGroup];
    }
    case 'spatialThinking':{
      const m=metric(8)?.orientation;
      return [group('Пространственная ориентация',m?[
        fact('Полные компоненты',m.fullMarks),fact('Половинные компоненты',m.halfMarks),
        profileTime('Подтверждённое время',m.valid?m.time:null)
      ]:[],m?[profilePlot('Зачтённый результат',m.points,m.maxPoints,m.percent)]:[])];
    }
    case 'logicalThinking':{
      const m=metric(8)?.route, a=metric(9), choice=a?.correctChoice;
      return [
        group('Построение маршрута',m?[
          fact('Результат до штрафа',m.rawPoints),
          fact('Альтернативный маршрут',m.alternativeAccepted?'Принят специалистом':m.valid?'Зачёт не подтверждён':null,'text'),
          fact('Подсказка',m.help?'Использована':m.valid?'Не отмечена':null,'text'),
          fact('Штраф',m.valid?-m.penalty:null,'signedPoints'),
          profileTime('Подтверждённое время маршрута',m.valid?m.time:null)
        ]:[],m?[profilePlot('Итог маршрута',m.finalPoints,m.maxPoints,m.percent)]:[]),
        group('Анализ доказательств',a?[
          fact('Зачтено за анализ',miniEvidencePoints(t[9])),profileFraction('Зачтено критериев',a.points,a.maxPoints),
          fact('Итоговый выбор',a.suspect==='undetermined'?'Не смог определить':choice===null?null:choice?'Верный':'Неверный','text'),
          fact('Обоснование',choice===null?null:choice&&a.argument===true?'Подтверждено':'Не зачтено','text'),
          profileTime('Подтверждённое время анализа',a.time)
        ]:[])
      ];
    }
  }
}

function profileAxisSource(source,included,snapshot) {
  const task=snapshot.taskMetrics[PROFILE_SOURCE_TASK[source.id]];
  const number=task.id;
  const title=D.tasks[number].title;
  const detail=PROFILE_SOURCE_LABEL[source.id];
  const label='№'+number+' · '+title+(detail?' ('+detail+')':'');
  return {number,title,label,included,index:included?source.index:null,
    reasons:included?[]:[...new Set(source.reasons.map(({code})=>MINI_RESULT_REASONS[code]||scoringReasonLabels[code]||'Недостаточно данных'))]};
}

function profileCalibration(id,snapshot) {
  if (id==='processingProductivity') {
    const task=snapshot.taskMetrics[4];
    if (!miniCanShowMetrics(task)) return {};
    const {targetPairs,targetAttainment,L,C,E,unprocessed,accuracy,volumeCategory,accuracyCategory,averageSecondsPerPair}=task.metrics;
    return {productivity:{targetPairs,targetAttainment,processed:L,correct:C,errors:E,unprocessed,accuracy,
      volumeCategory:volumeCategory?.label??null,accuracyCategory:accuracyCategory?.label??null,
      ...(Number.isFinite(averageSecondsPerPair)?{averageSecondsPerPair}:{})}};
  }
  if (id==='workingMemory') {
    const task=snapshot.taskMetrics[5];
    if (!miniCanShowMetrics(task)) return {};
    return {workingMemory:{series:task.metrics.series.map(s=>({
      label:MINI_SEQUENCE_NAMES[s.id],calibratedScore:s.calibratedScore,maxSuccessfulLength:s.maxSuccessfulLength,
      correct:s.conducted?s.correct:null,presented:s.conducted?s.presented:null,
      incorrect:s.conducted?s.incorrect:null,noRecall:s.conducted?s.noRecall:null,notPresented:s.notPresented,
      planned:s.maxPoints,stability:s.stability,completion:sequenceEndChoices[s.mode]??null
    }))}};
  }
  return {};
}

function profileAxis(id,domain,snapshot,includeObservation) {
  const sources=[
    ...domain.usedSources.map(source=>profileAxisSource(source,true,snapshot)),
    ...domain.missingSources.map(source=>profileAxisSource(source,false,snapshot))
  ].sort((a,b)=>a.number-b.number);
  const specialist=sources.filter(source=>miniCanShowMetrics(snapshot.taskMetrics[source.number])).map(source=>{
    const {expertAssessment,observations}=snapshot.taskMetrics[source.number];
    return {number:source.number,title:source.title,shared:source.number===8||source.number===10,
      assessment:expertAssessment,observations:observations.filter(item=>includeObservation(
        {taskNumber:source.number,id:item.id,label:item.label}
      )).map(item=>item.label)};
  }).filter(entry=>entry.assessment||entry.observations.length);
  const warningLabels=snapshot.warnings.filter(w=>w.code==='invalid_confirmed_time'&&sources.some(source=>source.number===w.task))
    .map(w=>'№'+w.task+' · '+scoringReasonLabels[w.code]);
  const base=PROFILE_CONTENT[id];
  const example=({verbalMemory:1,visualMemory:2,attention:3,processingProductivity:4,workingMemory:5,
    executiveFunctions:6,spatialThinking:8,logicalThinking:9})[id];
  const education={...base,examples:[...base.examples.slice(0,2),EXPERT_PURPOSES[example-1].examples[2]]};
  return {id,label:domain.label,index:domain.index,category:domain.category?.label??null,
    coveragePercent:domain.coveragePercent,coverageState:domain.coverageState,sources,
    groups:profileAxisGroups(id,snapshot),education,specialist,warnings:[...new Set(warningLabels)],...profileCalibration(id,snapshot)};
}

function profileTextRevision(state) {
  return Number.isSafeInteger(state.fk006.profileTextRevision)&&state.fk006.profileTextRevision>=0?state.fk006.profileTextRevision:0;
}

function profileInputRevision(state) {
  return Number.isSafeInteger(state.fk006.inputRevision)&&state.fk006.inputRevision>=0?state.fk006.inputRevision:0;
}

function profileReviewState(state) {
  const review=state.fk006.profileConfirmation;
  if (review?.version===1) {
    const current=review.inputRevision===profileInputRevision(state)&&review.textRevision===profileTextRevision(state)&&
      review.scoringVersion===SCORING_CONFIG.scoringVersion;
    return current?'confirmed':'stale';
  }
  return draftNeedsReview(state)?'stale':'draft';
}

function getReportViewModel(snapshot=getScoringSnapshot(), {includeObservation=()=>false}={}) {
  const reading=clockReading('meeting',0,timeSample());
  const tasks=Object.values(snapshot.taskMetrics).map(task=>({
    number:task.id,title:D.tasks[task.id].title,status:task.status,state:task.state
  }));
  return {
    scoringVersion:snapshot.scoringVersion,
    client:{name:profileText(S.v.name),date:profileText(S.v.date)},
    duration:{ms:reading.state==='ready'?null:reading.ms,state:reading.state},
    request:{text:profileText(S.v.request),context:profileText(S.v.context),work:profileText(S.v.work),
      goals:goals.filter((_,i)=>S.v['goal'+i]===true)},
    tasks,
    counts:{done:tasks.filter(task=>task.status==='done').length,partial:tasks.filter(task=>task.status==='partial').length,
      skipped:tasks.filter(task=>task.status==='skip').length,unavailable:tasks.filter(task=>task.status==='done'&&task.state!=='valid').length},
    directions:SCORING_AXIS_KEYS.map(id=>profileAxis(id,snapshot.domainMetrics[id],snapshot,includeObservation)),
    selfAssessment:{answers:self.map((label,i)=>({label,value:entryScoringNumber(S.v['self'+i])}))
      .filter(({value})=>Number.isInteger(value)&&value>=1&&value<=10),
      changed:profileText(S.v.selfChanged),priority:profileText(S.v.selfNote)},
    conclusion:typeof S.v.reportDraft==='string'?S.v.reportDraft:'',
    recommendations:typeof S.v.next==='string'?S.v.next:'',
    reviewState:profileReviewState(S),limitation:PROFILE_NOTE
  };
}

const PROFILE_REVIEW_LABELS = {draft:'Черновик',stale:'Требуется повторная проверка',confirmed:'Подтверждено специалистом'};

function profileReviewMessage(state) {
  if (state==='confirmed') return 'Заключение и рекомендации проверены по текущим данным встречи.';
  if (state==='stale') return 'Данные встречи изменились. Проверьте заключение и рекомендации повторно.';
  return 'Подтвердите после проверки результатов, заключения и рекомендаций.';
}

function profileStorageText() {
  if (!storageOK) return 'Изменения не удалось сохранить в браузере. Можно скачать текущую JSON-копию.';
  if (storedSessionRaw===null) return 'В этом браузере пока нет сохранённой встречи.';
  return 'Текущая встреча сохранена в этом браузере';
}

function refreshProfileStatus() {
  if (S.step!==13) return;
  const status=profileReviewState(S);
  for (const [id,value] of [
    ['profile-review-state',PROFILE_REVIEW_LABELS[status]],
    ['profile-review-message',profileReviewMessage(status)],
    ['profile-storage-status',profileStorageText()],
    ['profile-editor-error',storageOK?'':'Не удалось сохранить изменения в этом браузере.']
  ]) {
    const node=document.getElementById(id);
    if (node&&node.textContent!==value) node.textContent=value;
  }
  const button=document.getElementById('profile-confirm');
  if (button) button.disabled=status==='confirmed';
}

function confirmProfileReview() {
  if (S.step!==13||storageBlocked||profileReviewState(S)==='confirmed') return;
  const previous=S.fk006.profileConfirmation;
  S.fk006.profileConfirmation={version:1,inputRevision:profileInputRevision(S),textRevision:profileTextRevision(S),
    scoringVersion:SCORING_CONFIG.scoringVersion};
  save();
  if (!storageOK) {
    if (previous===undefined) delete S.fk006.profileConfirmation;
    else S.fk006.profileConfirmation=previous;
  }
  refreshProfileStatus();
}

function profileDurationText(ms,state) {
  return state==='ready'?'':clockFormat(ms,false,false)+(state==='running'?' · идёт отсчёт':'');
}

function refreshProfileDuration(elapsed) {
  if (S.step!==13) return;
  const node=document.getElementById('profile-duration');
  if (!node) return;
  const value=profileDurationText(elapsed,S.meetStart?'running':S.meeting||S.meetingPaused?'paused':'ready');
  node.hidden=!value;
  const text=value?'Продолжительность · '+value:'';
  if (node.textContent!==text) node.textContent=text;
}

function profilePolar(i,index) {
  const angle=i*Math.PI/4-Math.PI/2;
  const radius=143*index/100;
  return [320+radius*Math.cos(angle),228+radius*Math.sin(angle)];
}

function profileRadar(directions,idPrefix='profile') {
  const vertices=directions.map((axis,i)=>Number.isFinite(axis.index)?profilePolar(i,axis.index):null);
  if (!vertices.some(Boolean)) return '<p class="profile-empty">Недостаточно подтверждённых данных для построения профиля</p>';
  const pair=point=>point.join(',');
  const complete=vertices.every(Boolean)&&directions.every(axis=>axis.coverageState==='full');
  const levels=[20,40,60,80,100];
  const grid=levels.map(level=>'<polygon class="profile-gridline" points="'+directions.map((_,i)=>pair(profilePolar(i,level))).join(' ')+'"/>').join('');
  const positions=[[320,40,'middle'],[438,78,'start'],[493,231,'start'],[438,368,'start'],
    [320,409,'middle'],[202,368,'end'],[157,222,'end'],[202,78,'end']];
  const axes=directions.map((axis,i)=>{
    const [x,y,align]=positions[i];
    const [endX,endY]=profilePolar(i,100);
    return '<line class="profile-gridline" x1="320" y1="228" x2="'+endX+'" y2="'+endY+'"/>'+
      '<text class="profile-axis-label" x="'+x+'" y="'+y+'" text-anchor="'+align+'">'+axis.education.chart.map((line,j)=>
        '<tspan x="'+x+'" dy="'+(j?20:0)+'">'+esc(line)+'</tspan>').join('')+'</text>';
  }).join('');
  const outline=complete
    ?'<polygon class="profile-radar-fill" points="'+vertices.map(pair).join(' ')+'"/>'
    :vertices.map((point,i)=>{
      const next=vertices[(i+1)%vertices.length];
      return point&&next?'<polyline class="profile-radar-segment" data-edge="'+i+'" points="'+pair(point)+' '+pair(next)+'"/>':'';
    }).join('');
  const markers=vertices.map((point,i)=>{
    if (!point) return '';
    const [x,y]=point;
    const axis=directions[i];
    const tooltip='<title>'+esc(axis.label+' · '+formatScoringNumber(axis.index,'index')+'/100 · покрытие '+
      formatScoringNumber(axis.coveragePercent,'coverage'))+'</title>';
    if (axis.coverageState==='partial') {
      const diamond=[[x,y-6],[x+6,y],[x,y+6],[x-6,y]].map(pair).join(' ');
      return '<polygon class="profile-marker-partial" points="'+diamond+'">'+tooltip+'</polygon>';
    }
    return '<circle class="profile-marker-full" cx="'+x+'" cy="'+y+'" r="4.5">'+tooltip+'</circle>';
  }).join('');
  const scale=[0,...levels].map(level=>'<text class="profile-scale-label" x="328" y="'+(223-143*level/100)+'">'+level+'</text>').join('');
  const partial=directions.some(axis=>axis.coverageState==='partial');
  const missing=vertices.some(point=>!point);
  return '<svg class="profile-radar" viewBox="0 0 640 465" role="img" aria-labelledby="'+idPrefix+'-chart-title '+idPrefix+'-chart-description">'+
    '<title id="'+idPrefix+'-chart-title">Лепестковая диаграмма восьми направлений</title>'+
    '<desc id="'+idPrefix+'-chart-description">Шкала от 0 до 100. Значения и покрытие приведены в списке направлений.</desc>'+
    grid+axes+scale+outline+markers+'</svg>'+
    '<div class="profile-legend"><span><i class="profile-legend-full" aria-hidden="true"></i>Полное покрытие</span>'+
    (partial?'<span><i class="profile-legend-partial" aria-hidden="true"></i>Частичное покрытие</span>':'')+
    (missing?'<span>Пропуск на контуре · данных недостаточно</span>':'')+'</div>';
}

function profileCoverageText(axis) {
  if (axis.coverageState==='none') return 'Нет подтверждённых источников · покрытие 0%';
  return (axis.coverageState==='partial'?'Частичное покрытие — ':'Покрытие — ')+formatScoringNumber(axis.coveragePercent,'coverage');
}

function profileAxisSummary(axis) {
  const hasValue=Number.isFinite(axis.index);
  const category=axis.productivity
    ?[axis.productivity.volumeCategory,axis.productivity.accuracyCategory].filter(Boolean).join(' · ')
    :axis.category;
  return '<details class="profile-axis" data-profile-axis="'+axis.id+'" ontoggle="openProfileAxis(this)"><summary>'+
    '<span class="profile-axis-header"><strong>'+esc(axis.label)+'</strong><span class="profile-axis-number">'+
    esc(hasValue?formatScoringNumber(axis.index,'index')+'/100':'—')+'</span></span>'+
    (hasValue?(category?'<span class="profile-axis-category">'+esc(category)+'</span>':'')+
      '<span class="mini-meter" aria-hidden="true"><span style="width:'+axis.index+'%"></span></span>':'')+
    '<span class="profile-axis-coverage">'+esc(profileCoverageText(axis))+'</span>'+
    '</summary><div class="profile-axis-content" data-profile-content></div></details>';
}

function profileFactValue({value,unit,max}) {
  if (value===null) return '—';
  switch(unit) {
    case 'text':return value;
    case 'time':return formatScoringTime(value);
    case 'fraction':return miniFraction(value,max);
    case 'index':return miniIndexFraction(value);
    case 'signedPoints':return miniSigned(value,'points');
    case 'signedSeconds':return miniSigned(value,'points',' с');
    case 'signedPercent':return miniSigned(value,'percent');
    default:return formatScoringNumber(value,unit);
  }
}

function profileAnalyticsGroup(group,heading='h4') {
  const facts=group.facts.length?miniPairs(group.facts.map(fact=>[fact.label,profileFactValue(fact)])):'';
  const bars=group.bars.map(bar=>miniBar(bar.label,bar.points,bar.max,bar.percent)).join('');
  const tiles=group.tiles?miniTiles(group.tiles.found,group.tiles.missed):'';
  const segments=group.segments?miniSegments(group.segments.map(item=>[item.label,item.value,item.tone]),group.maxSegments):'';
  const stages=group.stages?'<div class="profile-group-stages">'+group.stages.map(stage=>profileAnalyticsGroup(stage,'h5')).join('')+'</div>':'';
  const note=group.note?'<p class="mini-caption">'+esc(group.note)+'</p>':'';
  return '<section class="profile-facts"><'+heading+'>'+esc(group.title)+'</'+heading+'>'+
    (facts+bars+tiles+segments+stages+note||'<p class="mini-caption">Недостаточно подтверждённых данных</p>')+'</section>';
}

function profileAxisDetails(axis) {
  const intro=axis.coverageState==='partial'
    ?'<p class="profile-callout">Результат рассчитан по доступной части предусмотренных методикой заданий.</p>'
    :axis.coverageState==='none'?'<p class="profile-callout">Индекс появится после получения подтверждённых результатов предусмотренных заданий.</p>':'';
  const sources='<h3>Задания, из которых складывается результат</h3><ul class="profile-sources">'+axis.sources.map(source=>
    '<li><strong>'+esc(source.label)+'</strong><br><span>'+esc(source.included?
      'Учтено · '+formatScoringNumber(source.index,'index')+'/100':source.reasons.join(' · '))+'</span></li>').join('')+'</ul>';
  const education='<div class="profile-education"><h3>Что исследуется</h3><p>'+esc(axis.education.definition)+'</p>'+
    '<h3>Зачем это в жизни</h3><p>'+esc(axis.education.why)+'</p><ul>'+axis.education.examples.map(example=>'<li>'+esc(example)+'</li>').join('')+
    '</ul><p><strong>Пример практики.</strong> '+esc(axis.education.practice)+'</p></div>';
  const specialist=axis.specialist.length?'<h3>Оценки и наблюдения специалиста</h3>'+axis.specialist.map(entry=>
    '<div class="profile-observation"><strong>'+esc('№'+entry.number+' · '+entry.title)+'</strong>'+
    (entry.shared?'<p class="mini-caption">Общая запись по заданию</p>':'')+
    (entry.assessment?'<p class="mini-expert">Экспертная оценка · '+esc(entry.assessment)+'</p>':'')+
    (entry.observations.length?'<ul class="mini-notes">'+entry.observations.map(note=>'<li>'+esc(note)+'</li>').join('')+'</ul>':'')+
    '</div>').join(''):'';
  return intro+sources+'<h3>Что показало исследование</h3><div class="profile-analysis">'+
    axis.groups.map(group=>profileAnalyticsGroup(group)).join('')+'</div>'+education+specialist+miniReasonList(axis.warnings);
}

function profileContext(model) {
  const {counts,request,client,duration}=model;
  const stats=miniPairs([['Полностью проведено',counts.done+' из 10'],['Частично проведено',counts.partial],['Не исследовано',counts.skipped]],true);
  const warning=counts.unavailable?'<p class="profile-callout">Заданий со статусом «Выполнено», для которых требуется проверить данные: '+counts.unavailable+'.</p>':'';
  const durationValue=profileDurationText(duration.ms,duration.state);
  const header='<section class="profile-hero"><p class="profile-brand">Brain Check-up Studio</p><h1>Когнитивный профиль</h1>'+
    (client.name?'<p class="profile-client">'+esc(client.name)+'</p>':'')+
    '<div class="profile-meta">'+(client.date?'<span>'+esc(client.date)+'</span>':'')+
    '<span id="profile-duration"'+(durationValue?'':' hidden')+'>'+esc(durationValue?'Продолжительность · '+durationValue:'')+'</span></div></section>';
  const context=request.text||request.context||request.work||request.goals.length
    ?'<section class="panel profile-context"><h2>Запрос и цели исследования</h2>'+
      (request.text?'<p class="profile-request">'+esc(request.text)+'</p>':'')+
      (request.goals.length?'<ul class="mini-notes">'+request.goals.map(goal=>'<li>'+esc(goal)+'</li>').join('')+'</ul>':'')+
      (request.context?'<p><strong>Условия встречи.</strong> '+esc(request.context)+'</p>':'')+
      (request.work?'<p><strong>Профессия и образ жизни.</strong> '+esc(request.work)+'</p>':'')+'</section>':'';
  return header+'<section class="panel profile-counts">'+stats+warning+'</section>'+context;
}

function profileSelfAssessment(model) {
  const {answers,changed,priority}=model.selfAssessment;
  return '<section class="panel"><h2>Как клиент оценивает свои возможности</h2>'+
    (answers.length?'<div class="profile-self-grid">'+answers.map(({label,value})=>
      miniBar(label,value,10,10*value)).join('')+'</div>':
      '<p class="mini-caption">Ответы по шкале от 1 до 10 пока не отмечены.</p>')+
    (changed?'<p class="profile-text"><strong>Какие навыки изменились за последнее время?</strong><br>'+esc(changed)+'</p>':'')+
    (priority?'<p class="profile-text"><strong>Что бы вы хотели прокачать в первую очередь и почему?</strong><br>'+esc(priority)+'</p>':'')+'</section>';
}

function profileEditors(model) {
  const status=model.reviewState;
  return '<section class="panel profile-editors"><h2>Заключение специалиста</h2>'+
    field('reportDraft','Текст заключения',true)+'<p class="mini-caption">Текст сохраняется автоматически в этом браузере.</p></section>'+
    '<section class="panel profile-editors"><h2>Рекомендации и дальнейшие шаги</h2>'+field('next','Дальнейшие шаги',true)+'</section>'+
    '<section class="panel profile-review"><h2>Актуальность заключения</h2><p class="profile-review-state" id="profile-review-state" role="status">'+
    esc(PROFILE_REVIEW_LABELS[status])+'</p><p id="profile-review-message">'+esc(profileReviewMessage(status))+'</p>'+
    '<p id="profile-editor-error" class="profile-error" role="status">'+(storageOK?'':'Не удалось сохранить изменения в этом браузере.')+'</p>'+
    '<button class="primary" id="profile-confirm" type="button" onclick="confirmProfileReview()"'+(status==='confirmed'?' disabled':'')+
    '>Подтвердить заключение и рекомендации</button></section>';
}

let profileScreen;
function openProfileAxis(details) {
  if (!details.open||profileScreen?.session!==S||S.step!==13) return;
  const content=details.querySelector('[data-profile-content]');
  if (!content||content.childElementCount) return;
  const axis=profileScreen.model.directions.find(item=>item.id===details.dataset.profileAxis);
  if (axis) content.innerHTML=profileAxisDetails(axis);
}

function renderBrainProfile() {
  const snapshot=getScoringSnapshot();
  const model=getReportViewModel(snapshot,{includeObservation:()=>true});
  profileScreen={session:S,snapshot,model};
  return '<div class="brain-profile">'+profileContext(model)+
    '<section class="profile-overview"><div class="panel profile-map"><h2>Карта когнитивных возможностей</h2>'+
    profileRadar(model.directions)+'<p class="profile-disclaimer">'+esc(model.limitation)+'.</p></div>'+
    '<div class="profile-directions"><h2>Восемь направлений</h2>'+model.directions.map(profileAxisSummary).join('')+'</div></section>'+
    profileSelfAssessment(model)+profileEditors(model)+
    '<section class="panel"><h2>Персональный Brain Report</h2><p>Первая версия для внутренней проверки дизайна. Доступны четыре раздела отчёта по текущей встрече.</p>'+
    '<button type="button" class="primary" id="bf-report-open" onclick="openBrainReport()">Предпросмотр PDF</button>'+
    '<p id="bf-report-message" class="mini-caption" role="status"></p></section>'+
    '<section class="panel"><h2>Сохранение встречи</h2><p id="profile-storage-status" role="status"><strong>'+esc(profileStorageText())+
    '</strong></p><p class="mini-caption">Это не отдельный файл и не облачный архив. При очистке данных браузера сохранённая встреча может быть потеряна.</p>'+
    recoveryTools()+'</section>'+
    '<details class="panel profile-technical" ontoggle="openScoringReview(this)"><summary>Технические данные исследования</summary>'+
    '<div data-scoring-review-content></div></details></div>';
}
