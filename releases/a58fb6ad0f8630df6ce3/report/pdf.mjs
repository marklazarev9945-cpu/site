import {BRAIN_PDF_WIDTH, BRAIN_PDF_HEIGHT, BRAIN_PDF_FONT_FAMILY, BrainPdfLayoutError} from './design.mjs';
import {brainPdfCover, brainPdfAuthor, brainPdfMap, brainPdfMemory} from './pages.mjs';
import {brainPdfProcessing, brainPdfControl, brainPdfReasoning} from './analytical-pages.mjs';

const fontPaths = {
  display: './fonts/cormorant-garamond-display.ttf',
  body: './fonts/manrope-body.ttf',
  strong: './fonts/manrope-strong.ttf'
};
const portraitURL = new URL('../assets/images/ekaterina.jpeg', import.meta.url);

const libraries = new Map();
function loadLibrary(globalName, path) {
  if (!libraries.has(globalName)) {
    const script = document.createElement('script');
    script.src = new URL(path, import.meta.url).href;
    const loading = new Promise((resolve, reject) => {
      script.onload = () => {
        if (globalThis[globalName]) resolve(globalThis[globalName]);
        else reject(new Error('PDF library did not initialize: ' + globalName));
      };
      script.onerror = () => reject(new Error('Could not load PDF library: ' + globalName));
      document.head.append(script);
    }).catch(error => {
      script.remove();
      libraries.delete(globalName);
      throw error;
    });
    libraries.set(globalName, loading);
  }
  return libraries.get(globalName);
}

async function readPdfAsset(url) {
  const response = await fetch(url);
  if (!response.ok) throw new Error('Could not load PDF asset: ' + url.pathname);
  return response.arrayBuffer();
}

let pdfAssets;
let previewPortraitURL;
function previewPortrait(portrait) {
  if (!previewPortraitURL) {
    previewPortraitURL = URL.createObjectURL(new Blob([portrait],{type:'image/jpeg'}));
  }
  return previewPortraitURL;
}

function loadBrainPdfAssets() {
  if (!pdfAssets) {
    const fonts = Promise.all(Object.entries(fontPaths).map(async ([face,path]) =>
      [face, await readPdfAsset(new URL(path, import.meta.url))]));
    pdfAssets = Promise.all([fonts, readPdfAsset(portraitURL)]).then(([entries,portrait]) =>
      ({fonts:Object.fromEntries(entries),portrait})).catch(error => {
      pdfAssets = undefined;
      throw error;
    });
  }
  return pdfAssets;
}

async function makeBrainPdf(data, {formatScoringNumber, chartLabels}) {
  const [pdfAssets, PDFLib, fontkit] = await Promise.all([
    loadBrainPdfAssets(),
    loadLibrary('PDFLib', './vendor/pdf-lib.min.js'),
    loadLibrary('fontkit', './vendor/fontkit.min.js')
  ]);
  const doc=await PDFLib.PDFDocument.create({updateMetadata:false});
  doc.setTitle('Brain Report');
  doc.registerFontkit(fontkit);
  const fonts=Object.fromEntries(await Promise.all(Object.entries(pdfAssets.fonts).map(async ([face,bytes])=>{
    const pdf=await doc.embedFont(bytes,{subset:false});
    return [face,{pdf,characters:new Set(pdf.getCharacterSet())}];
  })));
  const sheets=[
    brainPdfCover(fonts,data),brainPdfAuthor(fonts,data,formatScoringNumber),
    brainPdfMap(fonts,data,formatScoringNumber,chartLabels),brainPdfMemory(fonts,data,formatScoringNumber),
    brainPdfProcessing(fonts,data,formatScoringNumber),brainPdfControl(fonts,data,formatScoringNumber),
    brainPdfReasoning(fonts,data,formatScoringNumber)
  ];
  const portrait=await doc.embedJpg(pdfAssets.portrait);
  const colorCache=new Map();
  const color=hex=>{
    if (!hex) return undefined;
    if (!colorCache.has(hex)) colorCache.set(hex,PDFLib.rgb(...hex.slice(1).match(/../g).map(n=>parseInt(n,16)/255)));
    return colorCache.get(hex);
  };
  for (const sheet of sheets) {
    const page=doc.addPage([BRAIN_PDF_WIDTH,BRAIN_PDF_HEIGHT]);
    page.drawRectangle({x:0,y:0,width:BRAIN_PDF_WIDTH,height:BRAIN_PDF_HEIGHT,color:color(sheet.background)});
    for (const command of sheet.commands) {
      const {x,y,w,h}=command;
      switch(command.type) {
        case 'text':
          page.drawText(command.value,{x,y:BRAIN_PDF_HEIGHT-y,size:command.size,font:fonts[command.font].pdf,color:color(command.color)});
          break;
        case 'rect':
          page.drawRectangle({x,y:BRAIN_PDF_HEIGHT-y-h,width:w,height:h,color:color(command.fill)});
          break;
        case 'path':
          page.drawSvgPath(command.d,{x:0,y:BRAIN_PDF_HEIGHT,color:color(command.fill),
            borderColor:color(command.stroke),borderWidth:command.stroke?command.weight:0,
            opacity:command.opacity,borderOpacity:command.opacity});
          break;
        case 'image':
          page.drawImage(portrait,{x,y:BRAIN_PDF_HEIGHT-y-h,width:w,height:h});
          break;
      }
    }
  }
  return {sheets,bytes:await doc.save({useObjectStreams:false,objectsPerTick:80})};
}

let brainPdfPreviewFonts;
async function loadBrainPdfPreviewFonts() {
  if (!brainPdfPreviewFonts) {
    brainPdfPreviewFonts=loadBrainPdfAssets().then(({fonts})=>Promise.all(Object.entries(fonts).map(async ([face,bytes])=>{
      const font=new FontFace(BRAIN_PDF_FONT_FAMILY[face],bytes);
      await font.load();
      document.fonts.add(font);
    }))).catch(error=>{
      brainPdfPreviewFonts=undefined;
      throw error;
    });
  }
  return brainPdfPreviewFonts;
}

async function brainPdfPreviewMarkup(sheets, esc) {
  const photo = previewPortrait((await loadBrainPdfAssets()).portrait);
  return sheets.map(sheet=>'<svg class="bf-report-sheet" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 '+
    BRAIN_PDF_WIDTH+' '+BRAIN_PDF_HEIGHT+'" role="img" aria-label="'+esc(sheet.title)+'">'+
    '<rect width="'+BRAIN_PDF_WIDTH+'" height="'+BRAIN_PDF_HEIGHT+'" fill="'+sheet.background+'"/>'+
    sheet.commands.map(o=>{
      switch(o.type) {
        case 'text':
          return '<text x="'+o.x+'" y="'+o.y+'" font-family="'+BRAIN_PDF_FONT_FAMILY[o.font]+'" font-size="'+o.size+
            '" fill="'+o.color+'" textLength="'+o.width+'" lengthAdjust="spacingAndGlyphs">'+esc(o.value)+'</text>';
        case 'rect':
          return '<rect x="'+o.x+'" y="'+o.y+'" width="'+o.w+'" height="'+o.h+'" fill="'+o.fill+'"/>';
        case 'path':
          return '<path d="'+o.d+'" fill="'+(o.fill||'none')+'" stroke="'+(o.stroke||'none')+
            '" stroke-width="'+o.weight+'" opacity="'+o.opacity+'"/>';
        case 'image':
          return '<image x="'+o.x+'" y="'+o.y+'" width="'+o.w+'" height="'+o.h+'" href="'+photo+'"/>';
      }
    }).join('')+'</svg>').join('');
}

export {BrainPdfLayoutError, makeBrainPdf, loadBrainPdfPreviewFonts, brainPdfPreviewMarkup};
