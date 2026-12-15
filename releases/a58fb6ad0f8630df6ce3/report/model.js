// Maps the report's memory sections to the existing scoring snapshot.
const BRAIN_REPORT_MEMORY_SOURCES = {
  verbalMemory: {task:1, delayed:'story'},
  visualMemory: {task:2, delayed:'photo'}
};

const brainReportReviewTime = new WeakMap();

function brainReportMinutes(duration, binding) {
  if (!Number.isFinite(duration.ms) || duration.ms<=0) return null;
  const review=brainReportReviewTime.get(binding.session);
  const sameClock=review&&(review.start===binding.meetingStart||binding.meetingElapsed>=review.end);
  return Math.round(Math.max(0,duration.ms-(sameClock?review.ms:0))/60000);
}

function excludeBrainReportReviewTime(preview) {
  const {binding,duration}=preview;
  if (duration.state!=='running'||binding.session!==S||
      S.meetStart!==binding.meetingStart||S.meeting!==binding.meetingElapsed) return;
  const end=clockReading('meeting',0,timeSample()).ms;
  const past=brainReportReviewTime.get(S);
  const sameClock=past&&(past.start===binding.meetingStart||binding.meetingElapsed>=past.end);
  brainReportReviewTime.set(S,{
    start:binding.meetingStart, end, ms:(sameClock?past.ms:0)+Math.max(0,end-duration.ms)
  });
}

function brainReportBinding() {
  return {session:S, sessionId:S.fk006.sessionId, input:profileInputRevision(S),
    text:profileTextRevision(S), scoring:S.fk006.appliedScoringVersion, meetingElapsed:S.meeting, meetingStart:S.meetStart};
}

function brainReportStorageCurrent() {
  if (storageBlocked || !storageOK) return false;
  try {
    return localStorage.getItem(SESSION_KEY)===storedSessionRaw;
  } catch {
    return false;
  }
}

function brainReportMemoryPart(task, measures) {
  const fact=measure=>({
    points:miniCanShowMetrics(task)&&measure.confirmed&&measure.valid&&Number.isFinite(measure.points)?measure.points:null,
    max:measure.maxPoints
  });
  return {recall:fact(measures.recall), questions:fact(measures.questions)};
}

function brainReportComparison(comparison) {
  return Number.isFinite(comparison?.deltaSeconds)
    ? {seconds:comparison.deltaSeconds,percent:comparison.deltaPercent}
    : null;
}

function brainReportAnalytics(tasks) {
  // A missing confirmation on one part does not invalidate another confirmed part.
  const metric=number=>['done','partial'].includes(tasks[number].status)?tasks[number].metrics:null;
  const keys=metric(3), pairs=metric(4);
  const targets=SCORING_CONFIG.maxima.targets;
  const [accuracyWarningThreshold]=SCORING_CONFIG.pairCalibration.accuracyCategories.find(([,id])=>id==='noticeable_errors');
  const pairFacts=Number.isFinite(pairs?.C)?{
    processed:pairs.L,correct:pairs.C,errors:pairs.E,unprocessed:pairs.unprocessed,
    missed:pairs.missedDifferences,falseMarks:pairs.F,accuracy:pairs.accuracy,
    volumeCategory:pairs.volumeCategory?.label??null,accuracyCategory:pairs.accuracyCategory?.label??null,
    warning:pairs.accuracy!==null&&pairs.accuracy<accuracyWarningThreshold?PAIR_ACCURACY_WARNING:null
  }:null;
  const series=metric(5)?.series;
  const sorting=metric(6), stroop=metric(7);
  const space=metric(8), alibi=metric(9);
  const {orientation,route}=space??{};
  return {
    attention:{
      found:keys?.H??null,missed:keys?.misses??null,falseMarks:keys?.F??null,
      completeness:{percent:keys?.completeness??null,numerator:keys?.H??null,denominator:targets},
      choice:{percent:keys?.choiceAccuracy??null,numerator:keys?.H??null,
        denominator:keys?.H!=null&&keys?.F!=null?keys.H+keys.F:null},
      comparison:pairFacts&&{percent:pairFacts.accuracy,numerator:pairFacts.correct,denominator:pairFacts.processed}
    },
    productivity:{target:SCORING_CONFIG.pairCalibration.targetPairs,capacity:SCORING_CONFIG.maxima.pairs,facts:pairFacts},
    workingMemory:Object.entries(SCORING_CONFIG.sequences).map(([id,{rows}],i)=>{
      const s=series?.[i];
      const length=s?.valid?s.maxSuccessfulLength:null;
      const completion=s?.valid?s.mode:s?.mode==='interrupted'?'interrupted':s?.mode||s?.conducted?'unconfirmed':'unavailable';
      return {id,capacity:Math.max(...rows.map(row=>row.length)),completion,length,
        score:s?.calibratedScore??null,stability:s?.valid?s.stability:null,
        correct:s?.conducted?s.correct:null,presented:s?.conducted?s.presented:null,
        notPresented:s?.valid?s.notPresented:null};
    }),
    executive:{
      sorting:Array.from({length:4},(_,i)=>{
        const stage=sorting?.stages[i];
        return {correct:stage?.valid?stage.correct:null,max:SCORING_CONFIG.maxima.sort,
          time:stage?.valid?stage.time?.ms??null:null};
      }),
      comparisons:sorting?.comparisons.map(({from,to,...result})=>({from,to,change:brainReportComparison(result)}))??[],
      signals:Array.from({length:3},(_,i)=>{
        const stage=stroop?.series[i];
        return stage?.valid?{total:stage.total,corrected:stage.corrected,remaining:stage.finalErrors,time:stage.time?.ms??null}:null;
      }),
      interference:brainReportComparison(stroop?.interference)
    },
    space:{
      orientation:{points:orientation?.points??null,max:tasks[8].metrics?.orientation.maxPoints??null,
        time:orientation?.valid?orientation.time?.ms??null:null},
      route:{points:route?.finalPoints??null,max:SCORING_CONFIG.maxima.route,time:route?.valid?route.time?.ms??null:null,
        help:route?.valid?route.help:null,original:route?.rawPoints??null,penalty:route?.valid?route.penalty:null,
        alternative:route?.valid?route.alternativeAccepted:null},
      evidence:{points:alibi?.points??null,max:SCORING_CONFIG.maxima.alibi,
        analysis:alibi?.points!=null?alibi.evidencePoints:null,
        choice:alibi?.points==null?null:alibi.suspect==='undetermined'?'undetermined':alibi.correctChoice?'correct':'incorrect',
        argument:alibi?.points!=null?alibi.correctChoice&&alibi.argument:null,
        time:alibi?.points!=null?alibi.time?.ms??null:null}
    }
  };
}

function captureBrainReport() {
  const binding=brainReportBinding();
  const snapshot=getScoringSnapshot();
  if (snapshot.sessionId!==binding.sessionId||snapshot.scoringVersion!==binding.scoring||
      snapshot.scoringVersion!==SCORING_CONFIG.scoringVersion) return null;
  const view=getReportViewModel(snapshot);
  const axes=view.directions.map(({id,label,index,category,coveragePercent,coverageState})=>({
    id,label,index,category,coveragePercent,coverageState
  }));
  const tasks=snapshot.taskMetrics;
  const memory=Object.fromEntries(Object.entries(BRAIN_REPORT_MEMORY_SOURCES).map(([id,source])=>[
    id,{
      immediate:brainReportMemoryPart(tasks[source.task],tasks[source.task].metrics),
      delayed:brainReportMemoryPart(tasks[10],tasks[10].metrics[source.delayed])
    }
  ]));
  const data={
    client:{name:view.client.name,date:view.client.date},
    request:{text:view.request.text,goals:view.request.goals},
    counts:{done:view.counts.done,partial:view.counts.partial},
    minutes:brainReportMinutes(view.duration,binding),
    axes,memory,analytics:brainReportAnalytics(tasks)
  };
  return {binding,data,duration:view.duration};
}

function brainReportCurrent(preview) {
  if (!preview||S.step!==13||!brainReportStorageCurrent()) return false;
  const binding=brainReportBinding();
  if (Object.keys(binding).some(key=>binding[key]!==preview.binding[key])) return false;
  const current=captureBrainReport();
  return current!==null&&JSON.stringify({...current.data,minutes:preview.minutes})===preview.dataKey;
}
