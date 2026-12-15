function firstUnconfirmedStep() {
  for (let k = 1; k <= 10; k++) {
    if (!taskStatuses.includes(S.status[k])) return k + 2;
  }
  return 13;
}

function canGo(step) {
  return Number.isInteger(step) && step >= 0 && step <= firstUnconfirmedStep();
}

function go(step) {
  if (storageBlocked || !canGo(step)) return;
  closeBrainReport('',false);
  S.step = step;
  completionAttempt = null;
  save();
  render();
  window.scrollTo(0, 0);
}

function restoreStep() {
  if (!Number.isInteger(S.step) || S.step < 0 || S.step > 13) {
    S.step = 0;
    return true;
  }
  if (canGo(S.step)) return false;
  S.step = firstUnconfirmedStep();
  return true;
}

function stepButton(title, step, availableThrough) {
  const selected = S.step === step;
  const locked = step > availableThrough;
  const statusIndex = taskStatuses.indexOf(S.status[step - 2]);
  const taskMarker = [' ✓', ' ·', ' —'][statusIndex] || '';
  const label = ['Старт', 'Оценка', 'Ввод'][step] ?? (step === 13 ? 'Итоги' : (step - 2) + taskMarker);
  const detail = locked ? ' — заблокировано' : taskStatusLabels[statusIndex] ? ' — ' + taskStatusLabels[statusIndex] : '';
  return `<button type="button" class="small ${selected ? 'active' : ''}" onclick="go(${step})" title="${esc(title + detail)}" aria-label="${esc(title + detail)}"${selected ? ' aria-current="step"' : ''}${locked ? ' disabled' : ''}>${label}</button>`;
}

function recommendation(){let g=goals.filter((x,i)=>val('goal'+i));let focus=g.some(x=>['Концентрация','Снижение скроллинга'].includes(x)),mem=g.includes('Улучшение памяти'),challenge=g.includes('Развитие мышления')||g.includes('Обучение');let parts=[];if(focus)parts.push('упражнения на удержание внимания и возвращение к задаче');if(mem)parts.push('стратегии запоминания и структурирования информации');if(challenge)parts.push('логические задачи и освоение новых правил');return parts.length?'Индивидуальные тематические занятия с акцентом на '+parts.join(', ')+'.':'Комплексный Brain Fitness: разнообразные тематические интеллектуальные встречи для интересного досуга и регулярной умственной активности, без обязательной коррекции отдельной способности.'}

function exportData(){let a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(S,null,2)],{type:'application/json'}));a.download='brain-session.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)}function reset(){if(confirm('Удалить текущую встречу из браузера? Сначала сохраните резервную копию.')){S=emptySession();save();render()}}function report(){return panel('Сводный профиль',Array.from({length:10},(_,i)=>`<div class="q"><b>${domains[i]}</b><p>${esc(result(i+1))}</p><small>${esc(val('quality'+(i+1)))} ${esc(val('note'+(i+1)))}</small></div>`).join(''))+panel('Обратная связь и предложение',`<p>Спросите, что понравилось и что оказалось сложным. Сопоставьте с запросом клиента.</p><p>${esc(recommendation())}</p><p>«На индивидуальных встречах я подбираю сложность под вас, предлагаю разные темы и способы решения. Мы можем включать задачи, которые сегодня потребовали больше усилий, если вам это интересно. Хотите обсудить формат и расписание?»</p>`+field('next','Договорённость',true))+panel('Brain Report',`<div class="no-print"><p>Проверьте и отредактируйте заключение перед отправкой. Внутренние заметки не включены.</p><button onclick="set('reportDraft',reportText())">Собрать заново</button><textarea id="report" oninput="put('reportDraft',this.value)">${esc(val('reportDraft')||reportText())}</textarea><button class="primary" onclick="printReport()">Печать / сохранить PDF</button></div><div id="printReport"></div>`)}

function render(){
document.getElementById('meetingClock').hidden=storageBlocked;
if(storageBlocked){
  document.getElementById('nav').innerHTML='';
  document.getElementById('main').innerHTML=panel('Сессия не открыта',
    '<p>'+esc(storageMessage)+'</p><p>Сохранённая запись оставлена без изменений.</p>'+recoveryTools());
  document.getElementById('prevStep').disabled=true;
  document.getElementById('nextStep').disabled=true;
  bindClocks();
  tick();
  return;
}
const availableThrough=firstUnconfirmedStep();
document.getElementById('nav').innerHTML=names.map((title,step)=>stepButton(title,step,availableThrough)).join('');
let html=`<small>ЭТАП ${S.step+1} / 14</small>`+(S.step===13?'':`<h1>${esc(names[S.step])}</h1>`);if(S.step===0)html+=panel('Начало встречи','«Меня зовут Екатерина, я психолог и создатель Brain Fitness. Провожу индивидуальные интеллектуальные занятия для взрослых — для развития конкретных навыков или интересного досуга».')+panel('Карточка клиента',field('name','Имя или код клиента')+field('date','Дата')+num('age','Возраст')+field('work','Профессия и образ жизни',true)+field('request','Запрос словами клиента',true)+'<h3>Что важно клиенту? (можно несколько)</h3>'+chips('goal',goals)+field('context','Сон, стресс, усталость, условия встречи',true)+recoveryTools());else if(S.step===1)html+=panel('Самооценка от 1 до 10',self.map((x,i)=>`<div class="q">${x}<div class="chips">${Array.from({length:10},(_,j)=>`<button class="${val('self'+i)===j+1?'active':''}" onclick="set('self${i}',${j+1})">${j+1}</button>`).join('')}</div></div>`).join('')+field('selfChanged','Какие навыки изменились за последнее время?',true)+field('selfNote','Что бы вы хотели прокачать в первую очередь и почему?',true));else if(S.step===2)html+=panel('Что сегодня будет','В повседневной жизни мы постоянно запоминаем договорённости, переключаемся между делами, ищем нужную информацию и принимаем решения. Не всегда понятно, что даётся нам легко, а где приходится прикладывать больше усилий. Сегодня десять разных заданий помогут увидеть ваши способы решения задач. В конце обсудим, что получилось, что было сложнее и какие занятия могут быть интересны именно вам. Это не экзамен и не медицинская диагностика, а исследование в форме детективной истории. Можно остановиться в любой момент.')+panel('Погружение','Добро пожаловать в частную галерею «Велари», основанную в 1897 году. Один из её ценных экспонатов, «Портрет неизвестной», готовили к закрытому аукциону. Но незадолго до него картина исчезла. На стене осталась пустая рама, часть записей камер повреждена, а показания сотрудников предстоит проверить. В вашем распоряжении свидетельские показания, фотографии, архивные документы и материалы службы безопасности. Вам предстоит восстановить обстоятельства исчезновения и установить личность преступника. Дело №001. Расследование начинается.');else if(S.step===13)html+=renderBrainProfile();else html+=task(S.step-2);document.getElementById('main').innerHTML=html;document.getElementById('prevStep').disabled=!canGo(S.step-1);
document.getElementById('nextStep').disabled=!canGo(S.step+1);
bindClocks();
tick()}

const oldReport=report;report=function(){let chart=panel('Визуальный профиль выполнения','<p>Полосы показывают долю выполненных компонентов отдельных заданий, а не уровень способности или возрастную норму.</p>'+Array.from({length:10},(_,i)=>`<div class="reportcard"><b>${domains[i]}</b>${S.status[i+1]==='done'||S.status[i+1]==='partial'?bars(i+1):'<p>Не исследовано / не подтверждено</p>'}</div>`).join(''));return chart+oldReport()};
function reportText(){let lines=['BRAIN FITNESS / Brain Report','Клиент: '+(val('name')||'—'),'Дата: '+(val('date')||new Date().toLocaleDateString('ru-RU')),'','Ваш запрос: '+(val('request')||goals.filter((x,i)=>val('goal'+i)).join(', ')||'Не уточнён'),'','Как прошла встреча'];for(let k=1;k<=10;k++){lines.push(domains[k-1]+': '+result(k));if(['done','partial'].includes(S.status[k]))lines.push(interpretation(k),'В жизни:\n• '+lifeExamples[k-1].join('\n• '),val('quality'+k)||'','')}lines.push('Ваш следующий шаг',recommendation(),'На индивидуальных встречах: тематические задачи, подбор сложности, обсуждение стратегий и регулярная интеллектуальная активность.','Это описание авторских заданий, не медицинская диагностика и не сравнение с нормой.','Екатерина Лазарева · психолог');return lines.join('\n')}
function legacyPrintReport(){let e=document.getElementById('printReport');e.innerHTML='<h1>Brain Report</h1><div style="white-space:pre-wrap">'+esc(document.getElementById('report').value)+'</div><h2>Визуальные результаты</h2>'+Array.from({length:10},(_,i)=>['done','partial'].includes(S.status[i+1])?`<div class="reportcard"><b>${domains[i]}</b>${bars(i+1)}</div>`:'').join('');window.print()}
function printReport() {
  return false;
}

function startBrainStudio(createScoringModule) {
  ({
    SCORING_AXIS_KEYS, SCORING_CONFIG, computeSession,
    entryScoringNumber, scoringPresent, scoringConfirmed, scoringGroupStop,
    scoringSequenceRule, scoringCodeCounts, taskScoringContext, scoreKeySearch,
    formatScoringNumber, formatScoringTime
  } = createScoringModule({
    free1, free2, q1, q2, q10, v10,
    different, sequenceRows, D, route, alibiChoices, obs, isRecord
  }));
  initializeSession();
  document.getElementById('meetingClock').innerHTML=clockControl('meeting');
  render();
}
