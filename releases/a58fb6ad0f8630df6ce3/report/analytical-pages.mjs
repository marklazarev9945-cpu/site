import {BRAIN_PDF_MARGIN as M, BRAIN_PDF_INNER as W, BRAIN_PDF_COLOR as C, brainPdfSurface} from './design.mjs';
import {brainPdfCoverage, brainPdfIndex} from './pages.mjs';

const GUTTER=24;
const COL=(W-GUTTER)/2;
const STRONG={font:'strong',size:11,color:C.dark};
const SMALL={size:9.5,color:C.muted};
const MISSING='Нет подтверждённых данных';
const SECONDS=new Intl.NumberFormat('ru-RU',{maximumFractionDigits:3});
const COMPACT_SECONDS=new Intl.NumberFormat('ru-RU',{notation:'scientific',maximumFractionDigits:2});

const CONTENT={
  attention:{
    definition:'Выделение значимой информации среди других стимулов.',
    research:'Задания: поиск целей среди похожих объектов и сравнение пар кодов.',
    examples:['Находить нужную вещь.','Следить за разговором в шуме.','Замечать опечатки.','Находить строку в таблице.']
  },
  processingProductivity:{
    definition:'Объём и точность обработки материала за отведённое время.',
    research:'Авторское задание: сравнение пар кодов.',
    examples:['Проверять реквизиты перевода.','Сверять данные бронирования.','Сопоставлять товары.','Проверять позиции в чеке.']
  },
  workingMemory:{
    definition:'Временное удержание информации и мысленная работа с ней.',
    research:'Задание: повторение последовательностей и их мысленная сортировка.',
    examples:['Считать скидку в уме.','Готовить по рецепту.','Следовать инструкции.','Удерживать мысль в беседе.']
  },
  executiveFunctions:{
    definition:'Контроль действий, переключение правил и регуляция реакций.',
    research:'Задания: распределение объектов по меняющимся правилам и контроль автоматической реакции.',
    examples:['Перестраивать планы.','Переключаться между задачами.','Осваивать новые правила.','Замечать и исправлять ошибки.']
  },
  spatialThinking:{
    definition:'Мысленное представление формы, положения и отношений объектов.',
    research:'Задание: пространственная ориентация.',
    examples:['Ориентироваться в новом здании.','Представлять мебель в комнате.','Компактно укладывать вещи.','Собирать мебель по схеме.']
  },
  logicalThinking:{
    definition:'Сопоставление фактов, анализ условий и обоснование выводов.',
    research:'Задания: построение маршрута с условиями и анализ доказательств.',
    examples:['Оценивать аргументы.','Разбираться в причинах проблемы.','Сравнивать условия предложений.','Планировать поездку с ограничениями.']
  }
};

function page(fonts,title) {
  const sheet=brainPdfSurface(fonts,title,C.paper);
  sheet.text(title,M,80,{font:'display',size:34,color:C.dark});
  sheet.line(M,104,M+W,104,C.rose);
  return sheet;
}

function direction(sheet,axes,id,x,w,format) {
  const axis=axes.find(axis=>axis.id===id);
  const {definition,research}=CONTENT[id];
  sheet.paragraph(axis.label,x,145,w,{font:'display',size:24,color:C.dark,leading:25,maxLines:2});
  sheet.text(brainPdfIndex(format,axis),x,213,{font:'display',size:42,color:C.dark});
  const details=[axis.category,brainPdfCoverage(format,axis)].filter(Boolean).join(' · ');
  sheet.paragraph(details,x,236,w,{...SMALL,leading:12,maxLines:2});
  const bottom=sheet.paragraph(definition,x,273,w,{size:11,leading:14,maxLines:3});
  sheet.paragraph(research,x,bottom+20,w,{size:11,leading:14,maxLines:3});
}

function examples(sheet,id,x,w) {
  const top=657;
  sheet.rect(x,top,w,132,C.panel);
  sheet.text('В повседневной жизни',x+12,top+24,STRONG);
  let y=top+48;
  for (const value of CONTENT[id].examples) {
    sheet.rect(x+12,y-5,3,3,C.dark);
    y=sheet.paragraph(value,x+22,y,w-33,{size:11,leading:12,maxLines:2})+19;
  }
}

function fraction(n,d,format) {
  return Number.isFinite(n)&&Number.isFinite(d)?format(n,'points')+'/'+format(d,'points'):'—';
}

function fact(sheet,label,value,x,y,w) {
  const width=sheet.width(value,'strong',11);
  sheet.paragraph(label,x,y,w-width-9,{size:11,leading:13,maxLines:2});
  sheet.text(value,x+w,y,{...STRONG,align:'right'});
}

function timeNumber(seconds) {
  return (Math.abs(seconds)>=100000?COMPACT_SECONDS:SECONDS).format(seconds);
}

function time(ms) {
  return Number.isFinite(ms)?timeNumber(ms/1000)+' с':'—';
}

function signed(value,label) {
  return (value>0?'+':value<0?'−':'')+label(Math.abs(value));
}

function timeChange(change,format) {
  if (!change) return '—';
  const seconds=signed(change.seconds,timeNumber)+' с';
  return Number.isFinite(change.percent)
    ?seconds+' / '+signed(change.percent,n=>n>=100000?COMPACT_SECONDS.format(n)+'%':format(n,'percent'))
    :seconds;
}

function ring(sheet,{percent,numerator,denominator},label,x,y,format) {
  const r=34;
  sheet.ellipse(x,y,r,r,0,{stroke:C.track,weight:6});
  if (percent===100) sheet.ellipse(x,y,r,r,0,{stroke:C.dark,weight:6});
  else if (percent>0) {
    const steps=Math.ceil(percent*0.64);
    const points=Array.from({length:steps+1},(_,i)=>{
      const a=2*Math.PI*i*percent/(steps*100)-Math.PI/2;
      return [+(x+r*Math.cos(a)).toFixed(3),+(y+r*Math.sin(a)).toFixed(3)];
    });
    sheet.polygon(points,{stroke:C.dark,weight:6},false);
  }
  sheet.text(format(percent,'percent'),x,y+4,{...STRONG,size:12,align:'center'});
  sheet.text(label,x,y+57,{...SMALL,align:'center'});
  sheet.text(fraction(numerator,denominator,format),x,y+75,{...STRONG,align:'center'});
}

function tiles(sheet,x,y,count,size,gap,points) {
  for (let i=0;i<count;i++) {
    const left=x+i*(size+gap);
    sheet.rect(left,y,size,size,C.track);
    if (Number.isFinite(points)) sheet.rect(left,y,size*Math.min(1,points-i),size,C.dark);
  }
}

function pointsPlot(sheet,{points,max},label,x,y,w,format) {
  fact(sheet,label,fraction(points,max,format),x,y,w);
  if (Number.isFinite(points)) tiles(sheet,x,y+11,max,15,4,points);
}

function pairTiles(sheet,{correct,errors},capacity,x,y,w) {
  const colors=[C.dark,C.gold,C.track];
  const columns=capacity/2, gap=2.5, size=(w-gap*(columns-1))/columns;
  for (let i=0;i<capacity;i++) {
    const shade=i<correct?0:i<correct+errors?1:2;
    sheet.rect(x+(i%columns)*(size+gap),y+Math.floor(i/columns)*(size+gap),size,size,colors[shade]);
  }
}

function pairLegend(sheet,label,value,fill,x,y,w) {
  sheet.rect(x,y-8,9,9,fill);
  fact(sheet,label,String(value),x+17,y,w-17);
}

function brainPdfProcessing(fonts,{axes,analytics:{attention,productivity}},format) {
  const sheet=page(fonts,'Замечать и обрабатывать');
  const right=M+COL+GUTTER;
  direction(sheet,axes,'attention',M,COL,format);
  direction(sheet,axes,'processingProductivity',right,COL,format);

  sheet.text('Поиск целей',M,365,STRONG);
  ring(sheet,attention.completeness,'Полнота поиска',M+COL/4,418,format);
  ring(sheet,attention.choice,'Точность выбора',M+COL*3/4,418,format);
  for (const [i,[label,value]] of [
    ['Правильные отметки',attention.found],['Пропущенные цели',attention.missed],['Ошибочные отметки',attention.falseMarks]
  ].entries()) {
    fact(sheet,label,format(value,'points'),M,521+i*19,COL);
  }
  sheet.line(M,580,M+COL,580,C.rose);
  sheet.text('Точность сравнения пар',M,604,STRONG);
  const comparison=attention.comparison;
  sheet.text(comparison?.percent!=null
    ?format(comparison.percent,'percent')+' · '+fraction(comparison.numerator,comparison.denominator,format)
    :comparison?.denominator===0?'Обработано 0 пар':MISSING,M,625,{size:11});

  sheet.text('Обработанные пары',right,365,STRONG);
  const {facts,target,capacity}=productivity;
  fact(sheet,'Фактический объём',facts?facts.processed+'/'+capacity:'—',right,386,COL);
  if (facts) {
    pairTiles(sheet,facts,capacity,right,397,COL);
    pairLegend(sheet,'Верно',facts.correct,C.dark,right,438,COL);
    pairLegend(sheet,'С ошибками',facts.errors,C.gold,right,457,COL);
    pairLegend(sheet,'Остались необработанными',facts.unprocessed,C.track,right,476,COL);
    fact(sheet,'Точность',format(facts.accuracy,'percent'),right,509,COL);
    const detail='Пропущено различий: '+facts.missed+' · ложных отметок: '+facts.falseMarks;
    sheet.text(detail,right,529,SMALL);
    if (facts.volumeCategory) sheet.text('Объём: '+facts.volumeCategory,right,550,SMALL);
    if (facts.accuracyCategory) sheet.text('Точность: '+facts.accuracyCategory,right,567,SMALL);
    if (facts.warning) {
      sheet.rect(right,579,COL,34,C.panel);
      sheet.paragraph(facts.warning,right+8,592,COL-16,{...STRONG,size:9.5,leading:11,maxLines:2});
    }
  } else {
    sheet.text(MISSING,right,418,{size:11});
    fact(sheet,'Точность','—',right,509,COL);
    sheet.paragraph('Объём и точность появятся после подтверждения результатов сравнения пар.',
      right,550,COL,{size:11,leading:14,maxLines:3});
  }
  sheet.paragraph('Ориентир — '+target+' пар; запас — '+capacity+' пар. Сегменты показывают количество в каждой группе.',
    right,628,COL,{...SMALL,leading:12,maxLines:2});
  examples(sheet,'attention',M,COL);
  examples(sheet,'processingProductivity',right,COL);
  return sheet;
}

const SERIES_LABELS={A:'Прямой порядок',B:'Обратный порядок',C:'Сортировка'};
const SERIES_COMPLETION={
  complete:'Серия завершена',protocol:'Остановка по протоколу',interrupted:'Серия прервана',
  unconfirmed:'Серия не подтверждена',unavailable:'Серия не исследована'
};

function sequences(sheet,series,x,w,format) {
  for (const [i,s] of series.entries()) {
    const y=363+i*94;
    sheet.text(s.id+' · '+SERIES_LABELS[s.id],x,y,STRONG);
    if (s.score!==null) tiles(sheet,x,y+8,s.capacity,11,3,s.length);
    const length=s.length!==null?'Успешная длина: '+s.length+'/'+s.capacity:
      s.score!==null?'Нет успешных попыток':'Успешная длина: —';
    sheet.text(length,x,y+35,{size:11});
    sheet.text('Балл: '+fraction(s.score,100,format)+' · стабильность: '+
      fraction(s.stability?.correct,s.stability?.presented,format),x,y+52,SMALL);
    const attempts=s.presented===null?'Попытки: —':'Верно из предъявленных: '+s.correct+'/'+s.presented;
    sheet.text(attempts,x,y+66,SMALL);
    sheet.text(SERIES_COMPLETION[s.completion]+(s.notPresented>0?' · не предъявлено: '+s.notPresented:''),x,y+80,SMALL);
  }
  sheet.paragraph('Стабильность — на достигнутой длине.',x,644,w,{...SMALL,maxLines:1});
}

function executivePlots(sheet,{sorting,comparisons,signals,interference},x,w,format) {
  sheet.text('Переключение правил',x,363,STRONG);
  const col={name:x,bar:x+45,mid:x+158,right:x+w};
  sheet.text('Верно',col.mid,382,{...SMALL,align:'right'});
  sheet.text('Время',col.right,382,{...SMALL,align:'right'});
  sorting.forEach((stage,i)=>{
    const y=397+i*16;
    sheet.text('Этап '+(i+1),col.name,y,SMALL);
    if (stage.correct!==null) {
      sheet.rect(col.bar,y-7,75,7,C.track);
      sheet.rect(col.bar,y-7,75*stage.correct/stage.max,7,C.dark);
    }
    sheet.text(fraction(stage.correct,stage.max,format),col.mid,y,{...SMALL,align:'right'});
    sheet.text(time(stage.time),col.right,y,{...SMALL,align:'right'});
  });
  sheet.text('Изменение времени между этапами',x,463,SMALL);
  const available=comparisons.filter(result=>result.change!==null);
  if (available.length) {
    const colw=w/3;
    available.forEach(({from,to,change},i)=>{
      sheet.text(from+' → '+to,x+i*colw,479,SMALL);
      sheet.paragraph(timeChange(change,format),x+i*colw,491,colw-5,{...SMALL,leading:11,maxLines:2});
    });
  } else sheet.text(MISSING,x,480,SMALL);

  sheet.text('Контроль автоматических реакций',x,523,STRONG);
  const counts=[['Ошибок',x+121],['Испр.',x+164],['Осталось',x+215]];
  counts.forEach(([label,at])=>sheet.text(label,at,540,{...SMALL,align:'right'}));
  sheet.text('Время',col.right,540,{...SMALL,align:'right'});
  const max=Math.max(1,...signals.map(stage=>stage?.total??0));
  signals.forEach((stage,i)=>{
    const y=556+i*16;
    sheet.text('Этап '+(i+1),x,y,SMALL);
    if (stage) {
      const scale=56/max, remaining=stage.remaining*scale;
      sheet.rect(col.bar,y-7,56,7,C.track);
      sheet.rect(col.bar,y-7,remaining,7,C.dark);
      sheet.rect(col.bar+remaining,y-7,stage.corrected*scale,7,C.gold);
    }
    [stage?.total,stage?.corrected,stage?.remaining].forEach((count,j)=>
      sheet.text(format(count,'points'),counts[j][1],y,{...SMALL,align:'right'}));
    sheet.text(time(stage?.time),col.right,y,{...SMALL,align:'right'});
  });
  sheet.rect(x,602,7,7,C.dark);
  sheet.text('Ошибки после исправлений',x+11,609,SMALL);
  sheet.rect(x+158,602,7,7,C.gold);
  sheet.text('Самоисправления',x+169,609,SMALL);
  sheet.text('Временная интерференция · этапы 2 → 3',x,628,SMALL);
  sheet.text(timeChange(interference,format),x+1,643,SMALL);
}

function brainPdfControl(fonts,{axes,analytics:{workingMemory,executive}},format) {
  const sheet=page(fonts,'Удерживать и управлять');
  const left=190, right=M+left+GUTTER, rest=W-left-GUTTER;
  direction(sheet,axes,'workingMemory',M,left,format);
  direction(sheet,axes,'executiveFunctions',right,rest,format);
  sequences(sheet,workingMemory,M,left,format);
  executivePlots(sheet,executive,right,rest,format);
  examples(sheet,'workingMemory',M,left);
  examples(sheet,'executiveFunctions',right,rest);
  return sheet;
}

function cube(sheet,x) {
  const y=533;
  const top=[[x,y-71],[x+75,y-31],[x,y+9],[x-75,y-31]];
  const bottom=top.map(([px,py])=>[px,py+71]);
  sheet.polygon([top[3],top[2],bottom[2],bottom[3]],{fill:C.panel,stroke:C.rose,weight:1});
  sheet.polygon([top[2],top[1],bottom[1],bottom[2]],{fill:C.track,stroke:C.rose,weight:1});
  sheet.polygon(top,{fill:C.paper,stroke:C.gold,weight:1.1});
}

function brainPdfReasoning(fonts,{axes,analytics:{space:{orientation,route,evidence}}},format) {
  const sheet=page(fonts,'Ориентироваться и рассуждать');
  const right=M+COL+GUTTER;
  direction(sheet,axes,'spatialThinking',M,COL,format);
  direction(sheet,axes,'logicalThinking',right,COL,format);

  pointsPlot(sheet,orientation,'Ориентация',M,375,COL,format);
  fact(sheet,'Зафиксированное время',time(orientation.time),M,426,COL);
  cube(sheet,M+COL/2);

  pointsPlot(sheet,route,'Построение маршрута',right,375,COL,format);
  fact(sheet,'Зафиксированное время',time(route.time),right,426,COL);
  if (route.help!==null) {
    const help=route.help?'Использована':'Без подсказки';
    sheet.text('Подсказка: '+help,right,447,{size:11});
    if (route.help) {
      const effect=route.original===0?' · итог ограничен нулём':' · поправка: −'+format(route.penalty,'points')+' балл';
      sheet.text('До учёта подсказки: '+fraction(route.original,route.max,format)+effect,right,464,SMALL);
    }
    if (route.alternative) sheet.text('Альтернативный маршрут принят',right,481,SMALL);
  }
  sheet.line(right,493,right+COL,493,C.rose);
  pointsPlot(sheet,evidence,'Логический анализ',right,513,COL,format);
  fact(sheet,'Баллы за анализ',format(evidence.analysis,'points'),right,558,COL);
  const choice={correct:'Верный',incorrect:'Неверный',undetermined:'Не определён'};
  fact(sheet,'Итоговый выбор',choice[evidence.choice]??'—',right,579,COL);
  fact(sheet,'Обоснование',evidence.argument===null?'—':evidence.argument?'Подтверждено':'Не зачтено',right,600,COL);
  fact(sheet,'Зафиксированное время',time(evidence.time),right,621,COL);

  examples(sheet,'spatialThinking',M,COL);
  examples(sheet,'logicalThinking',right,COL);
  return sheet;
}

export {brainPdfProcessing, brainPdfControl, brainPdfReasoning};
