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
    axes,memory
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
