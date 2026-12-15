const BRAIN_PDF_WIDTH=210*72/25.4;
const BRAIN_PDF_HEIGHT=297*72/25.4;
const BRAIN_PDF_MARGIN=48;
const BRAIN_PDF_INNER=BRAIN_PDF_WIDTH-2*BRAIN_PDF_MARGIN;
const BRAIN_PDF_COLOR={
  dark:'#521F2C', paper:'#FAF5EC', gold:'#C6A16D', rose:'#D8BDB1',
  ink:'#292022', lightGold:'#E4C598', muted:'#805C4E', track:'#EADFD3', panel:'#EDE1D6'
};
const BRAIN_PDF_FONT_FAMILY={display:'BrainReportDisplay',body:'BrainReportBody',strong:'BrainReportStrong'};

class BrainPdfLayoutError extends Error {}

function brainPdfWrap(value, width, measure, maxLines) {
  const lines=[];
  const append=line=>{
    lines.push(line);
    if (lines.length>maxLines) throw new BrainPdfLayoutError('Сократите текст, чтобы он поместился на листе A4.');
  };
  for (const paragraph of value.split(/\r\n|[\r\n]/)) {
    let line='';
    for (const word of paragraph.trim().split(/\s+/u)) {
      if (!word) continue;
      const candidate=line?line+' '+word:word;
      if (measure(candidate)<=width) {
        line=candidate;
        continue;
      }
      if (line) append(line);
      line='';
      for (const character of word) {
        if (line&&measure(line+character)>width) {
          append(line);
          line='';
        }
        line+=character;
      }
    }
    append(line);
  }
  return lines;
}

function brainPdfSurface(fonts, title, background) {
  const commands=[];
  const width=(value,font,size)=>fonts[font].pdf.widthOfTextAtSize(value,size);
  function text(value,x,y,options={}) {
    const {font='body',size=11,color=BRAIN_PDF_COLOR.ink,align='left'}=options;
    value=String(value??'').normalize('NFC');
    if (!value) return;
    for (const character of value) {
      if (!fonts[font].characters.has(character.codePointAt(0))) {
        throw new BrainPdfLayoutError(title+' содержит символ без глифа: «'+character+'». Замените его в редакции для PDF.');
      }
    }
    const advance=width(value,font,size);
    const left=x-(align==='center'?advance/2:align==='right'?advance:0);
    if (left<BRAIN_PDF_MARGIN-1||left+advance>BRAIN_PDF_WIDTH-BRAIN_PDF_MARGIN+1||
        y-size<32||y+size*.26>BRAIN_PDF_HEIGHT-36) {
      throw new BrainPdfLayoutError('Текст в разделе «'+title+'» выходит за границы листа A4.');
    }
    commands.push({type:'text',value,x:left,y,size,font,color,width:advance});
  }
  function paragraph(value,x,y,w,options={}) {
    const {font='body',size=11,align='left',leading=size*1.4,maxLines=12}=options;
    const normalized=String(value??'').normalize('NFC');
    if (!normalized.trim()) return y;
    let lines;
    try {
      lines=brainPdfWrap(normalized,w,s=>width(s,font,size),maxLines);
    } catch (error) {
      if (!(error instanceof BrainPdfLayoutError)) throw error;
      throw new BrainPdfLayoutError('Не помещается текст в разделе «'+title+'». Сократите его в редакции для PDF.');
    }
    const span=(lines.length-1)*leading;
    const firstY=options.centerLines?y-span/2:y;
    lines.forEach((line,i)=>text(line,x,firstY+i*leading,{...options,font,size,align}));
    return firstY+span;
  }
  function rect(x,y,w,h,fill,radius=0) {
    if (w<=0||h<=0) return;
    if (radius) {
      const right=x+w,bottom=y+h,r=Math.min(radius,w/2,h/2);
      const k=r*.55228475;
      path('M '+(x+r)+' '+y+' L '+(right-r)+' '+y+
        ' C '+(right-r+k)+' '+y+' '+right+' '+(y+r-k)+' '+right+' '+(y+r)+
        ' L '+right+' '+(bottom-r)+' C '+right+' '+(bottom-r+k)+' '+(right-r+k)+' '+bottom+' '+(right-r)+' '+bottom+
        ' L '+(x+r)+' '+bottom+' C '+(x+r-k)+' '+bottom+' '+x+' '+(bottom-r+k)+' '+x+' '+(bottom-r)+
        ' L '+x+' '+(y+r)+' C '+x+' '+(y+r-k)+' '+(x+r-k)+' '+y+' '+(x+r)+' '+y+' Z',{fill});
    } else commands.push({type:'rect',x,y,w,h,fill});
  }
  function path(d,{fill,stroke,weight=1,opacity=1}={}) {
    commands.push({type:'path',d,fill,stroke,weight,opacity});
  }
  function polygon(points,options,closed=true) {
    if (!points.length) return;
    path('M '+points[0].join(' ')+points.slice(1).map(point=>' L '+point.join(' ')).join('')+(closed?' Z':''),options);
  }
  function line(x1,y1,x2,y2,stroke,weight=.7) {
    polygon([[x1,y1],[x2,y2]],{stroke,weight},false);
  }
  function ellipse(cx,cy,rx,ry,degrees,options) {
    const theta=degrees*Math.PI/180,c=Math.cos(theta),s=Math.sin(theta),k=.5522847498;
    const p=(x,y)=>[cx+x*c-y*s,cy+x*s+y*c].map(n=>+n.toFixed(3)).join(' ');
    path('M '+p(rx,0)+' C '+p(rx,ry*k)+' '+p(rx*k,ry)+' '+p(0,ry)+
      ' C '+p(-rx*k,ry)+' '+p(-rx,ry*k)+' '+p(-rx,0)+
      ' C '+p(-rx,-ry*k)+' '+p(-rx*k,-ry)+' '+p(0,-ry)+
      ' C '+p(rx*k,-ry)+' '+p(rx,-ry*k)+' '+p(rx,0)+' Z',options);
  }
  return {title,background,commands,width,text,paragraph,rect,path,polygon,line,ellipse,
    photo(x,y,w,h){commands.push({type:'image',x,y,w,h});}};
}

export {BRAIN_PDF_WIDTH, BRAIN_PDF_HEIGHT, BRAIN_PDF_MARGIN, BRAIN_PDF_INNER, BRAIN_PDF_COLOR, BRAIN_PDF_FONT_FAMILY, BrainPdfLayoutError, brainPdfSurface};
