export function createScoringModule({
  free1, free2, q1, q2, q10, v10,
  different, sequenceRows, D, route, alibiChoices, obs, isRecord
}) {
  // Scoring v1.2. This section only consumes the supplied raw state and configuration.
  const ALLOW_SCORED_STATUS = ['done','partial'];
  const SCORING_TASK_IDS = {
    1:['I1'],2:['I2'],3:['I3'],4:['A4','I4'],5:['I5'],6:['I6'],7:['I7'],
    8:['I8a','I8b'],9:['I9'],10:['I10v','I10z']
  };
  const SCORING_AXIS_KEYS = ['verbalMemory','visualMemory','attention','processingProductivity','workingMemory','executiveFunctions','spatialThinking','logicalThinking'];

  function createScoringConfig() {
    const keys = (prefix, size) => Array.from({length:size}, (_,i)=>prefix+i);
    const questionKeys = (prefix, questions) => questions.flatMap((row,i)=>keys(prefix+i+'_',row.length-1));
    return {
      scoringVersion:'1.2',
      pairCalibration:{
        targetPairs:20,weights:[.60,.40],
        volumeCategories:[
          [25,'exceptional','Исключительно успешное выполнение'],
          [20,'very_confident','Очень уверенное выполнение'],
          [16,'confident','Уверенное выполнение'],
          [12,'moderate','Умеренная продуктивность'],
          [8,'small','Небольшой объём выполнения'],
          [0,'review','Требуется дополнительный анализ']
        ],
        accuracyCategories:[
          [95,'very_high','Очень высокая точность'],
          [90,'high','Высокая точность'],
          [80,'some_errors','Отдельные ошибки'],
          [70,'noticeable_errors','Заметное количество ошибок'],
          [0,'many_errors','Значительное количество ошибок']
        ]
      },
      sequenceCalibration:{
        noSuccess:20,
        scores:{A:{4:40,5:60,6:80,7:90,8:100},B:{3:45,4:70,5:90,6:95,7:100},C:{4:60,5:80,6:90,7:95,8:100}},
        categories:[
          [90,'very_confident','Очень уверенное выполнение'],
          [75,'confident','Уверенное выполнение'],
          [60,'sufficient','Достаточно успешное выполнение'],
          [40,'basic','Базовое выполнение'],
          [0,'review','Требуется дополнительный анализ']
        ]
      },
      scoringWeights:{memory:[.6,.4],sequence:[.2,.4,.4],sorting:[.1,.15,.30,.45],stroop:[.10,.20,.70]},
      maxima:{targets:12,distractors:45,pairs:40,sort:18,stroop:40,route:7,alibi:6},
      routePenalty:1,
      categories:[
        [90,'very_confident','Очень уверенное выполнение'],
        [75,'confident','Уверенное выполнение'],
        [50,'uneven','Неравномерное выполнение'],
        [25,'effort','Потребовало усилий'],
        [0,'difficult','Выраженные сложности в задании']
      ],
      rounding:{index:0,percent:1,points:1,coverage:0,time:3},
      memory:{
        recall1:keys('f1_',free1.length),questions1:questionKeys('q1_',q1),
        recall2:keys('f2_',free2.length),questions2:questionKeys('q2_',q2),
        delayedStory:keys('df_',free1.length),delayedStoryQuestions:questionKeys('dq_',q10),
        delayedPhoto:keys('dvf_',free2.length),delayedPhotoQuestions:questionKeys('dv_',v10)
      },
      pairDifferences:different.slice(),
      sequences:Object.fromEntries(['A','B','C'].map(series=>[series,{
        groupSize:series==='C'?1:2,
        rows:sequenceRows(series).map(({key,stimulus})=>({key,length:stimulus.length}))
      }])),
      spaceKeys:keys('space_',D.tables[13].slice(1,8).length),
      halfSpaceKeys:keys('spaceHalf_',2),
      routeKeys:keys('route_',route.length),
      alibiKeys:['interval','meeting','camera','video'].map(key=>'alibiV11_'+key),
      suspectChoices:Object.keys(alibiChoices),
      correctSuspect:'kramer',
      observations:obs.map(labels=>labels.slice()),
      axes:[
        {id:'verbalMemory',label:'Слухоречевая память',sources:{I1:.60,I10v:.40}},
        {id:'visualMemory',label:'Зрительная память',sources:{I2:.60,I10z:.40}},
        {id:'attention',label:'Внимание',sources:{I3:.60,A4:.40}},
        {id:'processingProductivity',label:'Продуктивность обработки информации',sources:{I4:1}},
        {id:'workingMemory',label:'Рабочая память',sources:{I5:1}},
        {id:'executiveFunctions',label:'Исполнительные функции',sources:{I6:.50,I7:.50}},
        {id:'spatialThinking',label:'Пространственное мышление',sources:{I8a:1}},
        {id:'logicalThinking',label:'Логическое мышление',sources:{I8b:.30,I9:.70}}
      ]
    };
  }

  function freezeScoringConfig(value) {
    if (value && typeof value === 'object') Object.values(value).forEach(freezeScoringConfig);
    return Object.freeze(value);
  }

  function entryScoringNumber(value) {
    if (typeof value==='number') return Number.isFinite(value)?value:null;
    if (typeof value!=='string' || !/^-?(?:[0-9]+(?:\.[0-9]+)?|\.[0-9]+)(?:[eE][+-]?[0-9]+)?$/.test(value)) return null;
    const numeric=Number(value);
    return Number.isFinite(numeric)?numeric:null;
  }

  function scoringPresent(value) {
    return value!==undefined && value!==null && !(typeof value==='string' && !value.trim());
  }

  function scoringPercent(x,n) {
    return Number.isFinite(x) && Number.isFinite(n) && n>0 && x>=0 && x<=n ? 100*(x/n) : null;
  }

  function scoringCategory(value, config=SCORING_CONFIG, categories=config.categories) {
    if (scoringPercent(value,100)===null) return null;
    const [,id,label]=categories.find(([threshold])=>value>=threshold);
    return {id,label};
  }

  function scoringWeightsValid(weights, length) {
    return Array.isArray(weights) && weights.length===length &&
      Array.from(weights).every(w=>Number.isFinite(w)&&w>0&&w<=1) &&
      Math.abs(weights.reduce((sum,w)=>sum+w,0)-1)<=1e-10;
  }

  function scoringConfigError(config) {
    if (!isRecord(config) || config.scoringVersion!==SCORING_CONFIG.scoringVersion) return 'scoringVersion';
    for (const [key,count] of Object.entries({memory:2,sequence:3,sorting:4,stroop:3})) {
      if (!scoringWeightsValid(config.scoringWeights?.[key],count)) return 'scoringWeights.'+key;
    }
    if (!isRecord(config.maxima) || Object.entries(SCORING_CONFIG.maxima).some(([key,value])=>config.maxima[key]!==value)
        || config.routePenalty!==1) return 'maxima_or_penalty';
    if (!Array.isArray(config.axes) || config.axes.length!==8) return 'axes';
    for (const [i,axis] of config.axes.entries()) {
      const expected=SCORING_CONFIG.axes[i];
      if (!isRecord(axis)||axis.id!==expected.id||typeof axis.label!=='string'||!isRecord(axis.sources)||
          Object.keys(expected.sources).some(id=>!Object.hasOwn(axis.sources,id))||
          !scoringWeightsValid(Object.values(axis.sources),Object.keys(expected.sources).length)) return 'axes.'+expected.id;
    }
    const sameArray=(actual,expected)=>Array.isArray(actual)&&actual.length===expected.length&&expected.every((v,i)=>actual[i]===v);
    for (const key of ['pairDifferences','spaceKeys','halfSpaceKeys','routeKeys','alibiKeys','suspectChoices']) {
      if (!sameArray(config[key],SCORING_CONFIG[key])) return key;
    }
    if (config.correctSuspect!==SCORING_CONFIG.correctSuspect) return 'correctSuspect';
    for (const [key,expected] of Object.entries(SCORING_CONFIG.memory)) {
      if (!sameArray(config.memory?.[key],expected)) return 'memory.'+key;
    }
    for (const [series,expected] of Object.entries(SCORING_CONFIG.sequences)) {
      const actual=config.sequences?.[series];
      if (actual?.groupSize!==expected.groupSize||!Array.isArray(actual.rows)||
          actual.rows.length!==expected.rows.length||expected.rows.some((r,i)=>
            actual.rows[i]?.key!==r.key||actual.rows[i]?.length!==r.length)) return 'sequences.'+series;
    }
    const sameCategories=(actual,expected)=>Array.isArray(actual)&&actual.length===expected.length&&
      expected.every((row,i)=>sameArray(actual[i],row));
    const pair=config.pairCalibration, expectedPair=SCORING_CONFIG.pairCalibration;
    if (!isRecord(pair)||pair.targetPairs!==expectedPair.targetPairs||!sameArray(pair.weights,expectedPair.weights)||
        !sameCategories(pair.volumeCategories,expectedPair.volumeCategories)||
        !sameCategories(pair.accuracyCategories,expectedPair.accuracyCategories)) return 'pairCalibration';
    const sequence=config.sequenceCalibration, expectedSequence=SCORING_CONFIG.sequenceCalibration;
    if (!isRecord(sequence)||sequence.noSuccess!==expectedSequence.noSuccess||
        !sameCategories(sequence.categories,expectedSequence.categories)||
        Object.entries(expectedSequence.scores).some(([series,scores])=>
          !isRecord(sequence.scores?.[series])||Object.entries(scores).some(([length,points])=>sequence.scores[series][length]!==points))) {
      return 'sequenceCalibration';
    }
    if (!sameCategories(config.categories,SCORING_CONFIG.categories)) return 'categories';
    if (!Array.isArray(config.observations)||config.observations.length!==10||
        SCORING_CONFIG.observations.some((row,i)=>!sameArray(config.observations[i],row))) return 'observations';
    if (!isRecord(config.rounding)||Object.entries(SCORING_CONFIG.rounding).some(([k,v])=>config.rounding[k]!==v)) return 'rounding';
    return null;
  }

  function scoringConfirmed(raw,id) {
    return raw.fk006?.confirmations?.[id]===true && !raw.fk006?.stale?.[id] &&
      (!/^stroop[0-2]$/.test(id) || raw.v?.[id+'full']===true);
  }

  function scoringGroupStop(outcomes,groupSize) {
    const unsuccessful=value=>value==='−'||value==='noRecall';
    for (let i=0;i<outcomes.length;i+=groupSize) {
      if (outcomes.slice(i,i+groupSize).every(unsuccessful)) return i+groupSize-1;
    }
    return -1;
  }

  function scoringSequenceRule(mode,outcomes,stop,extra) {
    const entered=value=>['+','−','noRecall'].includes(value);
    if (outcomes.some(value=>scoringPresent(value)&&!entered(value))) return 'invalid_attempt';
    if (mode==='complete') {
      if (!outcomes.every(entered)) return 'missing_attempts';
      if (stop>=0&&stop<outcomes.length-1) return 'answers_after_stop';
    }
    if (mode==='protocol') {
      if (stop<0) return 'stop_not_reached';
      if (!outcomes.slice(0,stop+1).every(entered)) return 'missing_before_stop';
      if (outcomes.slice(stop+1).some(scoringPresent)||extra.slice(stop+1).some(Boolean)) return 'answers_after_stop';
    }
    return null;
  }

  function scoringCodeCounts(last,falseCount,rawValues,differences) {
    if (last===null) return {T:null,H:null,aboveRange:false,excessFalse:false};
    const T=differences.filter(pair=>pair<=last).length;
    const H=differences.filter((pair,i)=>pair<=last&&rawValues['diff_'+i]===true).length;
    return {T,H,
      aboveRange:differences.some((pair,i)=>pair>last&&rawValues['diff_'+i]===true),
      excessFalse:falseCount!==null&&falseCount>last-T};
  }

  function scoringWeighted(values,weights) {
    if (values.some(value=>scoringPercent(value,100)===null)) return null;
    const anchor=Math.max(...values);
    // The offset form keeps the exact common endpoint when all components are 0 or 100.
    return anchor+values.reduce((sum,value,i)=>sum+weights[i]*(value-anchor),0)/weights.reduce((a,b)=>a+b,0);
  }

  function scoringIssue(code,field) {
    return field ? {code,field} : {code};
  }

  function taskScoringContext(raw,config,k) {
    const v=isRecord(raw.v)?raw.v:{};
    const status=raw.status?.[k]??null;
    const issues=[];
    const warnings=[];
    const add=(code,field)=>issues.push(scoringIssue(code,field));
    const warn=(code,field)=>warnings.push(scoringIssue(code,field));
    const number=(key,max,required=true)=>{
      const value=entryScoringNumber(v[key]);
      if (value!==null&&Number.isInteger(value)&&value>=0&&value<=max) return value;
      if (scoringPresent(v[key])) add('invalid_number',key);
      else if (required) add('missing_number',key);
      return null;
    };
    const bool=key=>{
      if (scoringPresent(v[key])&&typeof v[key]!=='boolean') add('invalid_checkbox',key);
      return v[key]===true;
    };
    const confirm=id=>{
      if (scoringConfirmed(raw,id)) return true;
      add(raw.fk006?.stale?.[id]?'stale_confirmation':'missing_confirmation',id);
      return false;
    };
    const time=id=>{
      const result=raw.watchResults?.[id];
      if (result===undefined||result===null) return null;
      if (!isRecord(result)||!Number.isFinite(result.ms)||result.ms<0||!['manual','completion'].includes(result.source)) {
        warn('invalid_confirmed_time',id);
        return null;
      }
      return {ms:result.ms,source:result.source};
    };
    const checklist=(id,keys,weight=1)=>{
      const complete=confirm(id);
      const start=issues.length;
      const marked=keys.filter(bool).length;
      const valid=complete&&issues.length===start;
      return {confirmed:complete,valid,points:valid?marked*weight:null,maxPoints:keys.length*weight};
    };
    return {raw,config,k,v,status,issues,warnings,add,warn,number,bool,confirm,time,checklist};
  }

  function scoringMemoryPart(ctx,recallId,questionsId) {
    const record=id=>{
      const part=ctx.checklist(id,ctx.config.memory[id]);
      return {...part,percent:scoringPercent(part.points,part.maxPoints)};
    };
    const recall=record(recallId);
    const questions=record(questionsId);
    return {recall,questions};
  }

  function scoreMemoryTask(ctx,recallId,questionsId,indexId) {
    const metrics=scoringMemoryPart(ctx,recallId,questionsId);
    const index=scoringWeighted([metrics.recall.percent,metrics.questions.percent],ctx.config.scoringWeights.memory);
    return {metrics,indices:{[indexId]:index}};
  }

  function scoreKeySearch(ctx) {
    const {targets,distractors}=ctx.config.maxima;
    const H=ctx.number('keysCorrect',targets);
    const F=ctx.number('keysWrong',distractors);
    const both=H!==null&&F!==null;
    return {
      metrics:{H,F,completeness:scoringPercent(H,targets),choiceAccuracy:both?scoringPercent(H,H+F):null,
        misses:H===null?null:targets-H,expertGuide:both?(H<=6||F>=4?'effort':H>=10&&F<=1?'confident':'mixed'):null},
      indices:{I3:both?200*H/(targets+H+F):null}
    };
  }

  function scorePairTask(ctx) {
    const {pairs}=ctx.config.maxima;
    const differences=ctx.config.pairDifferences;
    const confirmed=ctx.confirm('codes');
    const L=ctx.number('codeLast',pairs);
    const F=ctx.number('codeFalse',pairs-differences.length);
    differences.forEach((_,i)=>ctx.bool('diff_'+i));
    const {T,H,aboveRange,excessFalse}=scoringCodeCounts(L,F,ctx.v,differences);
    if (aboveRange) ctx.add('difference_outside_processed_range','diff');
    if (excessFalse) ctx.add('false_marks_exceed_matching_pairs','codeFalse');
    const C=confirmed&&!ctx.issues.length?L-T+H-F:null;
    const A4=scoringPercent(C,L);
    const {targetPairs,weights,volumeCategories,accuracyCategories}=ctx.config.pairCalibration;
    const eligible=ctx.status==='done'&&A4!==null;
    const targetAttainment=eligible?scoringPercent(Math.min(L,targetPairs),targetPairs):null;
    const I4=eligible?scoringWeighted([targetAttainment,A4],weights):null;
    const volumeCategory=eligible?scoringCategory(C,ctx.config,volumeCategories):null;
    const accuracyCategory=eligible?scoringCategory(A4,ctx.config,accuracyCategories):null;
    // The mutable countdown is not a duration recorded for this confirmed attempt.
    const averageSecondsPerPair=null;
    const empty=C===0&&L===0?[scoringIssue('zero_processed_pairs','codeLast')]:[];
    return {metrics:{L,F,T,H,C,E:C===null?null:L-C,missedDifferences:C===null?null:T-H,
      unprocessed:L===null?null:pairs-L,accuracy:A4,productivity:I4,targetPairs,targetAttainment,
      volumeCategory,accuracyCategory,averageSecondsPerPair},
      indices:{A4,I4},unavailable:{A4:empty,I4:empty}};
  }

  function scoreSequences(ctx) {
    const entered=value=>['+','−','noRecall'].includes(value);
    const series=['A','B','C'].map(name=>{
      const {rows,groupSize}=ctx.config.sequences[name];
      const outcomes=rows.map(({key})=>ctx.v[key]);
      const start=ctx.issues.length;
      const features=rows.map(({key})=>({
        key,intrusion:ctx.bool('intr'+key),order:ctx.bool('order'+key),omission:ctx.bool('omit'+key)
      }));
      const extra=features.map(f=>f.intrusion||f.order||f.omission);
      const mode=ctx.raw.fk006?.sequenceEnd?.[name]??null;
      const field='series'+name;
      const stop=scoringGroupStop(outcomes,groupSize);
      const ruleIssue=scoringSequenceRule(mode,outcomes,stop,extra);
      if (ruleIssue) ctx.add(ruleIssue,field);
      if (mode===null||mode==='') ctx.add('missing_confirmation',field);
      else if (!['complete','protocol','interrupted'].includes(mode)) ctx.add('invalid_series_mode',field);
      else if (ctx.raw.fk006?.stale?.[field]) ctx.add('stale_confirmation',field);
      else if (mode==='interrupted') ctx.add('interrupted_series',field);
      const attemptsRecorded=outcomes.filter(entered).length;
      const success=rows.filter((_,i)=>outcomes[i]==='+');
      const valid=ctx.issues.length===start;
      const maxSuccessfulLength=success.length?Math.max(...success.map(row=>row.length)):null;
      const stability=maxSuccessfulLength===null?null:{
        correct:success.filter(row=>row.length===maxSuccessfulLength).length,
        presented:rows.filter((row,i)=>row.length===maxSuccessfulLength&&entered(outcomes[i])).length
      };
      const {noSuccess,scores}=ctx.config.sequenceCalibration;
      const calibratedScore=valid&&ALLOW_SCORED_STATUS.includes(ctx.status)
        ?(maxSuccessfulLength===null?noSuccess:scores[name][maxSuccessfulLength]):null;
      return {id:name,mode:['complete','protocol','interrupted'].includes(mode)?mode:null,valid,
        presented:attemptsRecorded,conducted:attemptsRecorded>0,correct:success.length,
        incorrect:outcomes.filter(value=>value==='−').length,noRecall:outcomes.filter(value=>value==='noRecall').length,
        withoutRecordedAnswer:rows.length-attemptsRecorded,notPresented:valid?(mode==='protocol'?rows.length-stop-1:0):null,
        maxPoints:rows.length,percent:valid?scoringPercent(success.length,rows.length):null,
        maxSuccessfulLength,calibratedScore,stability,features};
    });
    return {metrics:{series},indices:{I5:scoringWeighted(series.map(s=>s.calibratedScore),ctx.config.scoringWeights.sequence)}};
  }

  function scoringTimeChange(previous,current,requirePositiveCurrent=false) {
    const unavailable={deltaMs:null,deltaSeconds:null,deltaPercent:null};
    if (!previous?.valid||!current?.valid) return {...unavailable,reason:'comparison_requires_confirmed_parts'};
    const t1=previous.time?.ms;
    const t2=current.time?.ms;
    if (t1===undefined||t2===undefined) return {...unavailable,reason:'comparison_requires_confirmed_time'};
    if (requirePositiveCurrent&&(t1===0||t2===0)) return {...unavailable,reason:'comparison_requires_positive_time'};
    const deltaMs=t2-t1;
    const deltaPercent=t1>0?100*(deltaMs/t1):null;
    return {deltaMs,deltaSeconds:deltaMs/1000,deltaPercent:Number.isFinite(deltaPercent)?deltaPercent:null,
      reason:t1===0?'zero_reference_time':deltaPercent===null||!Number.isFinite(deltaPercent)?'unrepresentable_time_ratio':null};
  }

  function scoreSorting(ctx) {
    const max=ctx.config.maxima.sort;
    const stages=Array.from({length:4},(_,i)=>{
      const confirmed=ctx.confirm('sort'+i);
      const errors=ctx.number('sort'+i+'err',max);
      const previousRuleErrors=i>0?ctx.number('sort'+i+'e',max,false):null;
      const valid=confirmed&&errors!==null;
      const correct=valid?max-errors:null;
      return {id:i+1,confirmed,valid,errors,previousRuleErrors,correct,maxPoints:max,
        accuracy:scoringPercent(correct,max),time:ctx.time('sortW'+i)};
    });
    const comparisons=stages.slice(1).map((stage,i)=>({from:i+1,to:stage.id,
      ...(ALLOW_SCORED_STATUS.includes(ctx.status)?scoringTimeChange(stages[i],stage):scoringTimeChange(null,null))}));
    return {metrics:{stages,comparisons},indices:{I6:scoringWeighted(stages.map(s=>s.accuracy),ctx.config.scoringWeights.sorting)}};
  }

  function scoreStroop(ctx) {
    const max=ctx.config.maxima.stroop;
    const series=Array.from({length:3},(_,i)=>{
      const confirmed=ctx.confirm('stroop'+i);
      const total=ctx.number('stroop'+i+'Total',max);
      const corrected=ctx.number('stroop'+i+'Corrected',max);
      const contradictory=total!==null&&corrected!==null&&corrected>total;
      if (contradictory) ctx.add('corrections_exceed_errors','stroop'+i+'Corrected');
      const valid=confirmed&&total!==null&&corrected!==null&&!contradictory;
      const finalErrors=valid?total-corrected:null;
      const correct=valid?max-finalErrors:null;
      return {id:i+1,confirmed,valid,total,corrected,finalErrors,correct,maxPoints:max,
        accuracy:scoringPercent(correct,max),time:ctx.time('stroopW'+i)};
    });
    const interference=ALLOW_SCORED_STATUS.includes(ctx.status)?scoringTimeChange(series[1],series[2],true):scoringTimeChange(null,null,true);
    return {metrics:{series,interference},indices:{I7:scoringWeighted(series.map(s=>s.accuracy),ctx.config.scoringWeights.stroop)}};
  }

  function scoreSpace(ctx) {
    const spaceConfirmed=ctx.confirm('space');
    const spaceStart=ctx.issues.length;
    const fullMarks=ctx.config.spaceKeys.filter(ctx.bool).length;
    const halfMarks=ctx.config.halfSpaceKeys.filter(ctx.bool).length;
    const totalMax=ctx.config.spaceKeys.length+.5*ctx.config.halfSpaceKeys.length;
    const spaceValid=spaceConfirmed&&ctx.issues.length===spaceStart;
    const points=spaceValid?fullMarks+.5*halfMarks:null;
    const orientation={confirmed:spaceConfirmed,valid:spaceValid,fullMarks:spaceValid?fullMarks:null,
      halfMarks:spaceValid?halfMarks:null,points,maxPoints:totalMax,percent:scoringPercent(points,totalMax),time:ctx.time('space')};
    const routeConfirmed=ctx.confirm('route');
    const routeStart=ctx.issues.length;
    const reference=ctx.config.routeKeys.filter(ctx.bool).length;
    const help=ctx.bool('routeHelp');
    const alternativeMarked=ctx.raw.fk006?.confirmations?.routeAlternative===true;
    const stale=ctx.raw.fk006?.stale?.routeAlternative;
    const description=typeof ctx.v.routeAlt==='string'&&!!ctx.v.routeAlt.trim();
    if (stale) ctx.add('stale_alternative','routeAlt');
    if (alternativeMarked&&!description) ctx.add('alternative_without_description','routeAlt');
    const valid=routeConfirmed&&ctx.issues.length===routeStart;
    const max=ctx.config.maxima.route;
    const alternativeAccepted=alternativeMarked&&!stale&&description;
    const rawPoints=valid?(alternativeAccepted?max:reference):null;
    const penalty=help?ctx.config.routePenalty:0;
    const finalPoints=rawPoints===null?null:Math.max(0,rawPoints-penalty);
    const route={confirmed:routeConfirmed,valid,referencePoints:valid?reference:null,alternativeAccepted,help,
      penalty,rawPoints,finalPoints,maxPoints:max,percent:scoringPercent(finalPoints,max),time:ctx.time('route')};
    return {metrics:{orientation,route},indices:{I8a:orientation.percent,I8b:route.percent}};
  }

  function scoreAlibi(ctx) {
    const confirmed=ctx.confirm('alibi');
    const suspect=ctx.v.alibiV11_suspect;
    const validChoice=ctx.config.suspectChoices.includes(suspect);
    if (!validChoice) ctx.add(scoringPresent(suspect)?'invalid_suspect_choice':'missing_suspect_choice','alibiV11_suspect');
    const correctChoice=validChoice?suspect===ctx.config.correctSuspect:null;
    const argument=ctx.bool('alibiV11_argument');
    if (argument&&correctChoice!==true) ctx.add('argument_contradicts_choice','alibiV11_argument');
    const criteria=Object.fromEntries(ctx.config.alibiKeys.map(key=>[key,ctx.bool(key)]));
    const evidencePoints=confirmed?Object.values(criteria).filter(Boolean).length:null;
    const max=ctx.config.maxima.alibi;
    const points=confirmed&&!ctx.issues.length?evidencePoints+Number(correctChoice)+Number(argument):null;
    return {metrics:{criteria,suspect:validChoice?suspect:null,correctChoice,argument,evidencePoints,points,maxPoints:max,time:ctx.time('alibiW')},
      indices:{I9:scoringPercent(points,max)}};
  }

  function scoreDelayedMemory(ctx) {
    const story=scoringMemoryPart(ctx,'delayedStory','delayedStoryQuestions');
    const photo=scoringMemoryPart(ctx,'delayedPhoto','delayedPhotoQuestions');
    const weights=ctx.config.scoringWeights.memory;
    return {metrics:{story,photo},indices:{
      I10v:scoringWeighted([story.recall.percent,story.questions.percent],weights),
      I10z:scoringWeighted([photo.recall.percent,photo.questions.percent],weights)
    }};
  }

  function taskScoringDetails(ctx) {
    switch (ctx.k) {
      case 1:return scoreMemoryTask(ctx,'recall1','questions1','I1');
      case 2:return scoreMemoryTask(ctx,'recall2','questions2','I2');
      case 3:return scoreKeySearch(ctx);
      case 4:return scorePairTask(ctx);
      case 5:return scoreSequences(ctx);
      case 6:return scoreSorting(ctx);
      case 7:return scoreStroop(ctx);
      case 8:return scoreSpace(ctx);
      case 9:return scoreAlibi(ctx);
      case 10:return scoreDelayedMemory(ctx);
    }
  }

  function scoringTaskStatus(status,issues) {
    if (status==='partial') return 'partial';
    if (status==='skip') return 'skipped';
    if (status!=='done') return 'not_completed';
    if (!issues.length) return 'valid';
    return issues.some(({code})=>!['missing_confirmation','stale_confirmation','missing_number','missing_suspect_choice','interrupted_series'].includes(code))
      ?'invalid':'unconfirmed';
  }

  function scoringTask(raw,config,k,configError) {
    const ctx=taskScoringContext(raw,config,k);
    const detail=configError?{metrics:null,indices:{}}:taskScoringDetails(ctx);
    const state=configError?'invalid':scoringTaskStatus(ctx.status,ctx.issues);
    const entryStatus=typeof ctx.status==='string'&&['done','partial','skip'].includes(ctx.status)?ctx.status:null;
    const reasons=state==='valid'?[]:configError?[scoringIssue('invalid_scoring_configuration',configError)]:
      [...(entryStatus!=='done'?[scoringIssue(state,'status')]:[]),...ctx.issues];
    const indices=Object.fromEntries(SCORING_TASK_IDS[k].map(id=>{
      const value=state==='valid'?detail.indices[id]:null;
      const unavailable=value===null?(reasons.length?reasons:detail.unavailable?.[id]||[scoringIssue('insufficient_data',id)]):[];
      const categories=id==='I5'?config.sequenceCalibration.categories:config.categories;
      return [id,{index:value,category:id==='I4'?null:scoringCategory(value,config,categories),reasons:unavailable}];
    }));
    const mainId=k===4?'I4':SCORING_TASK_IDS[k].length===1?SCORING_TASK_IDS[k][0]:null;
    const observations=config.observations[k-1].flatMap((label,i)=>{
      const id='obs'+k+'_'+i;
      return ctx.v[id]===true?[{id,label,...(id==='obs2_1'?{historical:true}:{})}]:[];
    });
    return {id:k,status:entryStatus,state,confirmedAndValid:state==='valid',index:mainId?indices[mainId].index:null,
      category:mainId?indices[mainId].category:null,indices,metrics:detail.metrics,
      expertAssessment:typeof ctx.v['quality'+k]==='string'&&ctx.v['quality'+k]?ctx.v['quality'+k]:null,
      observations,reasons,warnings:[...ctx.warnings,...(state==='valid'?[]:reasons)]};
  }

  function scoringDomains(taskMetrics, config) {
    const byId=Object.assign({},...Object.values(taskMetrics).map(task=>task.indices));
    return Object.fromEntries(config.axes.map(({id,label,sources})=>{
      const usedSources=[];
      const missingSources=[];
      for (const [source,weight] of Object.entries(sources)) {
        const result=byId[source];
        if (result.index===null) missingSources.push({id:source,weight,reasons:result.reasons});
        else usedSources.push({id:source,weight,index:result.index});
      }
      const index=usedSources.length?scoringWeighted(usedSources.map(s=>s.index),usedSources.map(s=>s.weight)):null;
      const coveragePercent=100*usedSources.reduce((sum,s)=>sum+s.weight,0);
      const categories=id==='workingMemory'?config.sequenceCalibration.categories:config.categories;
      return [id,{label,index,category:id==='processingProductivity'?null:scoringCategory(index,config,categories),coveragePercent,
        coverageState:!usedSources.length?'none':missingSources.length?'partial':'full',usedSources,missingSources}];
    }));
  }

  function scoringMemoryComparison(taskMetrics) {
    const compare=(initial,modality)=>{
      const a=taskMetrics[initial];
      const b=taskMetrics[10];
      const immediate=a.metrics?.recall.points??null;
      const delayed=b.metrics?.[modality].recall.points??null;
      return {immediate,delayed,maxPoints:20,
        deltaPoints:a.state==='valid'&&b.state==='valid'&&immediate!==null&&delayed!==null?delayed-immediate:null};
    };
    return {story:compare(1,'story'),photo:compare(2,'photo'),
      note:'Детали могли быть предъявлены повторно в ходе сюжета. Разница общих баллов сама по себе не измеряет забывание.'};
  }

  function computeSession(raw,config=SCORING_CONFIG) {
    const session=isRecord(raw)?raw:{};
    const configError=scoringConfigError(config);
    const safeConfig=configError?SCORING_CONFIG:config;
    const taskMetrics=Object.fromEntries(Array.from({length:10},(_,i)=>[i+1,scoringTask(session,safeConfig,i+1,configError)]));
    const domainMetrics=scoringDomains(taskMetrics,safeConfig);
    const keyGuide=taskMetrics[3];
    const pairGuide=taskMetrics[4];
    return {sessionId:typeof session.fk006?.sessionId==='string'?session.fk006.sessionId:null,
      schemaVersion:Number.isInteger(session.fk006?.schemaVersion)?session.fk006.schemaVersion:null,
      stimulusVersion:typeof session.fk006?.stimulusVersion==='string'?session.fk006.stimulusVersion:null,
      scoringVersion:configError?null:safeConfig.scoringVersion,taskMetrics,domainMetrics,
      coverage:Object.fromEntries(Object.entries(domainMetrics).map(([id,d])=>[id,d.coveragePercent])),
      qualitySuggestions:{
        3:keyGuide.state==='valid'?{expertGuide:keyGuide.metrics.expertGuide}:null,
        4:pairGuide.state==='valid'?{volume:pairGuide.metrics.volumeCategory,accuracy:pairGuide.metrics.accuracyCategory}:null
      },
      memoryComparison:scoringMemoryComparison(taskMetrics),
      warnings:Object.values(taskMetrics).flatMap(task=>task.warnings.map(w=>({...w,task:task.id})))};
  }

  const SCORING_CONFIG=freezeScoringConfig(createScoringConfig());

  function formatScoringNumber(value,kind,config=SCORING_CONFIG) {
    if (!Number.isFinite(value)) return '—';
    const decimals=config.rounding[kind];
    const number=new Intl.NumberFormat('ru-RU',{minimumFractionDigits:kind==='percent'?decimals:0,
      maximumFractionDigits:decimals}).format(value);
    return kind==='percent'||kind==='coverage'?number+'%':number;
  }

  function formatScoringTime(ms,config=SCORING_CONFIG) {
    if (!Number.isFinite(ms)||ms<0) return '—';
    const whole=Math.round(ms);
    const two=v=>String(v).padStart(2,'0');
    const hours=Math.floor(whole/3600000);
    return (hours?two(hours)+':':'')+two(Math.floor(whole/60000)%60)+':'+
      two(Math.floor(whole/1000)%60)+'.'+String(whole%1000).padStart(config.rounding.time,'0');
  }

  return {
    SCORING_AXIS_KEYS, SCORING_CONFIG, computeSession,
    entryScoringNumber, scoringPresent, scoringConfirmed, scoringGroupStop,
    scoringSequenceRule, scoringCodeCounts, taskScoringContext, scoreKeySearch,
    formatScoringNumber, formatScoringTime
  };
}
