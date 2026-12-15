import {BRAIN_PDF_WIDTH, BRAIN_PDF_MARGIN, BRAIN_PDF_INNER, BRAIN_PDF_COLOR, BrainPdfLayoutError, brainPdfSurface} from './design.mjs';

const BRAIN_REPORT_MEMORY = {
  verbalMemory: {
    definition:'Запоминание и воспроизведение услышанной информации.',
    examples:[
      'Вспоминать договорённости после звонка.',
      'Помнить несколько устных просьб.',
      'Пересказывать главную мысль подкаста.',
      'Вспоминать шаги устной инструкции.'
    ]
  },
  visualMemory: {
    definition:'Запоминание и воспроизведение зрительных образов, деталей и их расположения.',
    examples:[
      'Вспоминать, где оставили ключи.',
      'Вспоминать детали фотографии.',
      'Помнить место на странице.',
      'Вспоминать схемы и места предметов.'
    ]
  }
};

function brainPdfCover(fonts,{client,axes}) {
  const c=BRAIN_PDF_COLOR;
  const sheet=brainPdfSurface(fonts,'Персональный когнитивный профиль',c.dark);
  const x=BRAIN_PDF_WIDTH/2, complete=axes.every(axis=>Number.isFinite(axis.index)&&axis.coverageState==='full');
  const brand={font:'display',color:c.paper,align:'center'};
  const caption={align:'center',color:c.lightGold,size:10};
  for (const angle of [0,29,-29]) sheet.ellipse(x,62,24,6.5,angle,{stroke:c.lightGold,weight:.8});
  sheet.text('Brain Fitness',x,117,{...brand,size:44});
  sheet.text('Ekaterina Lazareva',x,146,{...brand,size:24});
  sheet.text('Искусство мыслить.',x,170,caption);
  sheet.ellipse(x,352,209,141,0,{stroke:c.gold,weight:.8,opacity:.42});
  axes.forEach(({index},i)=>{
    const offset=complete?(index-50)/50:0;
    sheet.ellipse(x,352,(145+offset*16)*1.13,(36+i%4*6-offset*7)*1.13,
      i*22.5+offset*8,{stroke:i%2?c.rose:c.lightGold,weight:.88,opacity:i%2?.64:.82});
  });
  sheet.ellipse(x,352,2.8,2.8,0,{fill:c.lightGold});
  sheet.text('Персональный',x,558,{...brand,size:36});
  sheet.text('когнитивный профиль',x,599,{...brand,size:36});
  if (client.name) sheet.paragraph(client.name,x,680,466,{...brand,color:c.lightGold,size:29,leading:30,maxLines:3,centerLines:true});
  sheet.text('Ваше первое знакомство с Brain Fitness',x,745,{size:12,align:'center',color:c.paper});
  if (client.date) sheet.paragraph(client.date,x,771,449,{...caption,maxLines:1});
  sheet.text('Brain Check-up',x,794,caption);
  return sheet;
}

function brainPdfBadgeRows(sheet,goals,w) {
  const rows=[];
  let row=[];
  let used=0;
  for(const goal of goals) {
    const goalWidth=sheet.width(goal,'strong',10)+20;
    if(row.length&&used+goalWidth>w) {
      rows.push(row);
      row=[];
      used=0;
    }
    row.push({goal,width:goalWidth,left:used});
    used+=goalWidth+6;
  }
  if(row.length) rows.push(row);
  return rows;
}

function brainPdfMinutes(formatScoringNumber,minutes) {
  const form=new Intl.PluralRules('ru').select(minutes);
  const unit={one:'минута',few:'минуты',many:'минут',other:'минуты'}[form];
  return formatScoringNumber(minutes,'points')+' '+unit;
}

function brainPdfAuthor(fonts,{request,counts,minutes},formatScoringNumber) {
  const c=BRAIN_PDF_COLOR, m=BRAIN_PDF_MARGIN,w=BRAIN_PDF_INNER;
  const sheet=brainPdfSurface(fonts,'Автор проекта',c.paper);
  const heading={font:'display',size:27,color:c.dark};
  sheet.text('Автор проекта',m,78,{...heading,size:34});
  const photoW=181,photoH=photoW*1280/912,bioX=m+photoW+24;
  sheet.photo(m,103,photoW,photoH);
  sheet.text('Екатерина Лазарева',bioX,148,{...heading,size:28});
  let y=182;
  const credentials=[
    'Профессиональный психолог.',
    'Нейропсихолог.',
    'Более 1500 часов консультаций с детьми и взрослыми.',
    'Приглашённый эксперт в международной детской онлайн-школе.',
    'Автор материалов и разработок для развития мозга и мышления.'
  ];
  for (const value of credentials) {
    sheet.polygon([[bioX+3,y-7],[bioX+6,y-4],[bioX+3,y-1],[bioX,y-4]],{fill:c.dark});
    y=sheet.paragraph(value,bioX+14,y,BRAIN_PDF_WIDTH-m-bioX-14,{size:11.4,leading:16})+24;
  }
  sheet.line(m,380,m+w,380,c.rose);
  sheet.text('Ваше первое знакомство с Brain Fitness',m,416,heading);
  sheet.paragraph('В рамках первой консультации мы познакомились с особенностями выполнения вами интеллектуальных заданий и определили отправную точку для дальнейшей индивидуальной работы.',m,443,w,{size:12,leading:17});
  const stats=[
    {value:String(counts.done),label:'Выполненных заданий'},
    {value:brainPdfMinutes(formatScoringNumber,minutes??60),label:minutes===null?'Стандартная продолжительность консультации':'Продолжительность встречи'}
  ];
  if(counts.partial) stats.push({value:String(counts.partial),label:'Частично проведённых заданий'});
  stats.forEach(({value,label},i)=>{
    const statsX=m+(w/stats.length)*i;
    sheet.text(value,statsX,514,{font:'display',size:39,color:c.dark});
    sheet.paragraph(label,statsX,533,w/stats.length-12,{size:10,color:c.muted,leading:12,maxLines:2});
  });
  const rows=brainPdfBadgeRows(sheet,request.goals,w);
  const short=rows.length<=2&&(request.text?.length??0)<=120;
  const requestY=short?632:585;
  const bodyY=requestY+25;
  sheet.line(m,requestY-32,m+w,requestY-32,c.rose);
  sheet.text('Ваш индивидуальный запрос',m,requestY,heading);
  const bottomBadgeTop=793-23*rows.length;
  const maxLines=Math.floor(((rows.length?bottomBadgeTop-14:786)-bodyY)/17)+1;
  const body=request.text||(!rows.length?'Запрос и цели не указаны.':'');
  const last=body?sheet.paragraph(body,m,bodyY,w,{size:12,leading:17,maxLines}):requestY;
  const badgeTop=short?Math.min(bottomBadgeTop,last+40):bottomBadgeTop;
  rows.forEach((row,i)=>row.forEach(({goal,width,left})=>{
    const by=badgeTop+23*i;
    sheet.rect(m+left,by,width,19,c.panel,8);
    sheet.text(goal,m+left+10,by+13.3,{size:10,font:'strong',color:c.dark});
  }));
  return sheet;
}

function brainPdfIndex(formatScoringNumber,axis) {
  return Number.isFinite(axis.index)?formatScoringNumber(axis.index,'index')+'/100':'—';
}

function brainPdfCoverage(formatScoringNumber,axis) {
  if (axis.coverageState==='none') return 'Нет данных · покрытие 0%';
  return (axis.coverageState==='partial'?'Частичное покрытие':'Покрытие')+' '+formatScoringNumber(axis.coveragePercent,'coverage');
}

function brainPdfMap(fonts,{axes},formatScoringNumber,chartLabels) {
  const c=BRAIN_PDF_COLOR,m=BRAIN_PDF_MARGIN,w=BRAIN_PDF_INNER;
  const sheet=brainPdfSurface(fonts,'Карта мышления',c.paper);
  const cx=BRAIN_PDF_WIDTH/2,cy=310,r=140;
  sheet.text('ВАША ТОЧКА А',m,60,{font:'strong',size:10,color:c.muted});
  sheet.text('Карта мышления',m,101,{font:'display',size:35,color:c.dark});
  const polar=(i,level)=>{
    const theta=i*Math.PI/4-Math.PI/2;
    return [+(cx+r*level/100*Math.cos(theta)).toFixed(3),+(cy+r*level/100*Math.sin(theta)).toFixed(3)];
  };
  const available=axes.map(a=>Number.isFinite(a.index));
  const all=available.every(Boolean)&&axes.every(a=>a.coverageState==='full');
  const any=available.some(Boolean);
  if (any) {
    for (const level of [20,40,60,80,100]) {
      sheet.polygon(axes.map((_,i)=>polar(i,level)),{stroke:c.rose,weight:.9});
      sheet.text(String(level),cx+7,cy-r*level/100-3,{font:'strong',size:10,color:c.muted});
    }
    const labels=[[cx,132,'center'],[423,176,'left'],[456,313,'left'],[425,428,'left'],
      [cx,473,'center'],[166,428,'right'],[155,309,'right'],[169,176,'right']];
    axes.forEach((axis,i)=>{
      const end=polar(i,100),[lx,ly,align]=labels[i];
      sheet.line(cx,cy,...end,c.rose,.9);
      const lines=axis.id==='spatialThinking'?['Пространственное','мышление']:chartLabels[axis.id];
      lines.forEach((label,j)=>sheet.text(label,lx,ly+14*j,{size:11,font:'strong',align}));
    });
    sheet.text('0',cx+7,cy+13,{font:'strong',size:10,color:c.muted});
    const vertices=axes.map((a,i)=>available[i]?polar(i,a.index):null);
    if (all) {
      sheet.polygon(vertices,{fill:c.dark,opacity:.16});
      sheet.polygon(vertices,{stroke:c.dark,weight:1.6});
    } else {
      vertices.forEach((point,i)=>{
        const next=vertices[(i+1)%vertices.length];
        if (point&&next) sheet.polygon([point,next],{stroke:c.dark,weight:1.6},false);
      });
    }
    vertices.forEach((point,i)=>{
      if (!point) return;
      const [px,py]=point;
      if (axes[i].coverageState==='partial') {
        sheet.polygon([[px,py-4.6],[px+4.6,py],[px,py+4.6],[px-4.6,py]],{fill:c.paper,stroke:c.dark,weight:1.4});
      } else sheet.ellipse(px,py,3.3,3.3,0,{fill:c.dark});
    });
    if(all) {
      sheet.ellipse(cx-52,521,3.2,3.2,0,{fill:c.dark});
      sheet.text('Полное покрытие',cx-43,525,{size:10,color:c.muted});
    } else {
      sheet.polygon([[m+4,517],[m+8,521],[m+4,525],[m,521]],{fill:c.paper,stroke:c.dark,weight:1.2});
      sheet.text('Частичное покрытие',m+14,525,{size:10,color:c.muted});
      sheet.text('Разрыв контура · результат отсутствует',m+164,525,{size:10,color:c.muted});
    }
  } else {
    sheet.paragraph('Недостаточно подтверждённых данных для построения карты. Ниже отмечено покрытие каждого направления.',m,326,w,{size:13,leading:20});
  }
  const colW=(w-24)/2;
  axes.forEach((axis,i)=>{
    const x=m+(i%2)*(colW+24), y=557+Math.floor(i/2)*47;
    const value=brainPdfIndex(formatScoringNumber,axis), vw=sheet.width(value,'strong',12);
    sheet.paragraph(axis.label,x,y,colW-vw-10,{font:'strong',size:10.6,leading:12,maxLines:2});
    sheet.text(value,x+colW,y,{font:'strong',size:12,color:c.dark,align:'right'});
    sheet.rect(x,y+17,colW,5,c.track,2);
    if(available[i]) sheet.rect(x,y+17,colW*axis.index/100,5,c.dark,2);
    if(axis.coverageState!=='full') sheet.text(brainPdfCoverage(formatScoringNumber,axis),x,y+34,{color:c.muted,size:9.5});
  });
  sheet.line(m,750,m+w,750,c.rose);
  sheet.paragraph('Индексы отражают успешность выполнения авторских заданий по шкале от 0 до 100. Они не являются возрастными нормами, оценкой интеллекта или медицинскими диагностическими показателями. Различия между индексами не доказывают различия в уровне развития способностей.',
    m,768,w,{color:c.muted,size:9.5,leading:13,maxLines:3});
  return sheet;
}

function brainPdfFraction(formatScoringNumber,{points,max}) {
  return Number.isFinite(points)?formatScoringNumber(points,'points')+'/'+max:'Нет данных';
}

function brainPdfRecall(sheet,fact,label,x,y,w,fill,formatScoringNumber) {
  const c=BRAIN_PDF_COLOR;
  sheet.text(label,x,y,{size:10.6});
  sheet.text(brainPdfFraction(formatScoringNumber,fact),x+w,y,{font:'strong',size:11,color:c.dark,align:'right'});
  if (!Number.isFinite(fact.points)) return;
  const cell=(w-19*2.3)/20;
  for(let i=0;i<20;i++) sheet.rect(x+i*(cell+2.3),y+7,cell,10,i<fact.points?fill:c.track,1.6);
}

function brainPdfMemory(fonts,{axes,memory},formatScoringNumber) {
  const c=BRAIN_PDF_COLOR,m=BRAIN_PDF_MARGIN,w=BRAIN_PDF_INNER;
  const sheet=brainPdfSurface(fonts,'Запоминать и воспроизводить',c.paper);
  sheet.text('Запоминать и воспроизводить',m,80,{font:'display',size:34,color:c.dark});
  sheet.line(m,104,m+w,104,c.rose);
  const columns=axes.filter(axis=>Object.hasOwn(memory,axis.id));
  const colW=(w-24)/2;
  columns.forEach((axis,i)=>{
    const x=m+i*(colW+24);
    const content=BRAIN_REPORT_MEMORY[axis.id], {immediate,delayed}=memory[axis.id];
    const label={font:'strong',size:11,color:c.dark};
    sheet.text(axis.label,x,147,{font:'display',size:24,color:c.dark});
    sheet.text(brainPdfIndex(formatScoringNumber,axis),x,195,{font:'display',size:42,color:c.dark});
    sheet.paragraph([axis.category,brainPdfCoverage(formatScoringNumber,axis)].filter(Boolean).join(' · '),x,217,colW,
      {size:10,color:c.muted,leading:12,maxLines:2});
    sheet.paragraph(content.definition,x,254,colW,{size:11.4,leading:15,maxLines:3});
    const research=i===0?'Задание: пересказ рассказа и ответы на вопросы.':'Задание: описание фотографии и ответы на вопросы.';
    sheet.paragraph(research,x,295,colW,{size:11,leading:14,maxLines:2});
    sheet.text('Свободное воспроизведение',x,340,label);
    brainPdfRecall(sheet,immediate.recall,'Сразу',x,367,colW,c.dark,formatScoringNumber);
    brainPdfRecall(sheet,delayed.recall,'Позже',x,406,colW,c.gold,formatScoringNumber);
    sheet.text('Ответы на вопросы',x,453,label);
    for (const [index,[title,fact]] of [['Первоначальные',immediate.questions],['Отсроченные',delayed.questions]].entries()) {
      const y=477+index*21;
      sheet.text(title,x,y,{size:11});
      sheet.text(brainPdfFraction(formatScoringNumber,fact),x+colW,y,{...label,align:'right'});
    }
    sheet.rect(x,528,colW,204,c.panel);
    const bx=x+12,bw=colW-24;
    sheet.text('В повседневной жизни',bx,555,{...label,size:12});
    let y=583;
    for (const example of content.examples) {
      sheet.ellipse(bx+2,y-3.6,1.65,1.65,0,{fill:c.dark});
      y=sheet.paragraph(example,bx+10,y,bw-10,{size:11.5,leading:17,maxLines:2})+23;
    }
    if(y-23+5>732) throw new BrainPdfLayoutError('Примеры памяти не помещаются на листе.');
  });
  sheet.line(m,752,m+w,752,c.rose);
  sheet.paragraph('Сравнивается общий объём свободного воспроизведения. Отдельные детали могли повторно встречаться в сюжете. Наборы вопросов различаются.',
    m,771,w,{color:c.muted,size:9.5,leading:13,maxLines:3});
  return sheet;
}

export {brainPdfMinutes, brainPdfCover, brainPdfAuthor, brainPdfMap, brainPdfMemory, brainPdfIndex, brainPdfCoverage};
