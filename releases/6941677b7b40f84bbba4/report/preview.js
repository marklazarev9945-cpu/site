const brainPdfEntry = new URL('./pdf.mjs', document.currentScript.src).href;

let brainReportPreview = null;

function clearBrainPdf(preview) {
  if (preview.url) {
    const url=preview.url;
    if (preview.used) setTimeout(()=>URL.revokeObjectURL(url),30000);
    else URL.revokeObjectURL(url);
  }
  preview.url=null;
  preview.file=null;
  preview.used=false;
  preview.save.disabled=true;
  preview.open.hidden=true;
  preview.open.removeAttribute('href');
}

function closeBrainReport(message='', restoreFocus=true) {
  if (!brainReportPreview) return;
  const preview=brainReportPreview;
  brainReportPreview=null;
  excludeBrainReportReviewTime(preview);
  clearBrainPdf(preview);
  preview.root.remove();
  document.body.classList.remove('bf-report-open');
  window.scrollTo(0,preview.scroll);
  if (restoreFocus) document.getElementById('bf-report-open')?.focus({preventScroll:true});
  if (message) document.getElementById('bf-report-message').textContent=message;
}

function validateBrainReport(preview) {
  if (brainReportCurrent(preview)) return true;
  if (brainReportPreview===preview) closeBrainReport('Данные встречи изменились. Откройте предпросмотр заново.');
  return false;
}

async function renderBrainPdf(preview,data) {
  const revision=++preview.revision;
  clearBrainPdf(preview);
  preview.pages.replaceChildren();
  preview.status.textContent='Формируем четыре страницы отчёта…';
  let engine;
  try {
    engine=await import(brainPdfEntry);
    if (brainReportPreview!==preview||preview.revision!==revision||!validateBrainReport(preview)) return;
    const chartLabels=Object.fromEntries(Object.entries(PROFILE_CONTENT).map(([id,content])=>[id,content.chart]));
    const {sheets,bytes}=await engine.makeBrainPdf(data,{formatScoringNumber,chartLabels});
    const markup=await engine.loadBrainPdfPreviewFonts()
      .then(()=>engine.brainPdfPreviewMarkup(sheets,esc)).catch(()=>null);
    if (brainReportPreview!==preview||preview.revision!==revision||!validateBrainReport(preview)) return;
    const options={type:'application/pdf'};
    const name='Brain Report.pdf';
    const file=typeof File==='function'?new File([bytes],name,options):new Blob([bytes],options);
    preview.file=file;
    preview.url=URL.createObjectURL(file);
    if (markup) preview.pages.innerHTML=markup;
    preview.open.href=preview.url;
    preview.open.hidden=false;
    preview.save.disabled=false;
    preview.status.textContent=markup?'':'Предпросмотр доступен по кнопке «Открыть PDF».';
    preview.edit.open=false;
  } catch (error) {
    if (brainReportPreview!==preview||preview.revision!==revision) return;
    const layout=engine && error instanceof engine.BrainPdfLayoutError;
    preview.status.textContent=layout?error.message:'Не удалось сформировать PDF. Вернитесь к итогам и откройте отчёт снова.';
    if (layout) {
      preview.edit.hidden=false;
      preview.edit.open=true;
    }
  }
}

function saveBrainPdf(preview) {
  if (!validateBrainReport(preview)||!preview.url) return;
  preview.used=true;
  const shareData={files:[preview.file]};
  if (navigator.share&&navigator.canShare&&navigator.canShare(shareData)) {
    navigator.share(shareData).catch(error=>{
      if (brainReportPreview===preview&&error.name!=='AbortError') {
        preview.status.textContent='Откройте PDF и сохраните его через меню браузера.';
      }
    });
    return;
  }
  const anchor=document.createElement('a');
  anchor.href=preview.url;
  anchor.download='Brain Report.pdf';
  preview.root.append(anchor);
  anchor.click();
  anchor.remove();
}

function openBrainReport() {
  if (S.step!==13||brainReportPreview) return;
  const report=brainReportStorageCurrent()?captureBrainReport():null;
  if (!report) {
    document.getElementById('bf-report-message').textContent='Обновите итоги актуальной встречи и попробуйте снова.';
    return;
  }
  const root=document.createElement('div');
  root.className='bf-report-preview';
  root.innerHTML='<div class="bf-report-toolbar"><div><strong>Предпросмотр Brain Report</strong>'+
    '<p>Четыре главы · предварительная версия</p></div><div class="bf-report-actions">'+
    '<button type="button" data-bf-back>Вернуться к итогам</button>'+
    '<a class="bf-report-open-file" data-bf-open target="_blank" rel="noopener" hidden>Открыть PDF</a>'+
    '<button type="button" data-bf-save disabled>Сохранить PDF</button></div><p data-bf-status role="status"></p>'+
    '<details class="bf-report-edit" data-bf-edit hidden><summary>Редакция текста для PDF</summary>'+
    '<form><p>Правки действуют только в этом отчёте. Тексты встречи сохраняются полностью.</p>'+
    '<label>Имя или код <textarea name="name" rows="2"></textarea></label>'+
    '<label>Дата консультации <textarea name="date" rows="1"></textarea></label>'+
    '<label>Индивидуальный запрос <textarea name="request" rows="4"></textarea></label>'+
    '<button type="submit">Применить к PDF</button></form></details></div>'+
    '<div class="bf-report-pages" role="main" aria-label="Страницы Brain Report"></div>';
  const back=root.querySelector('[data-bf-back]');
  const edit=root.querySelector('[data-bf-edit]');
  const form=edit.querySelector('form');
  const preview={root,edit,form,save:root.querySelector('[data-bf-save]'),open:root.querySelector('[data-bf-open]'),
    status:root.querySelector('[data-bf-status]'),pages:root.querySelector('.bf-report-pages'),
    binding:report.binding,duration:report.duration,dataKey:JSON.stringify(report.data),minutes:report.data.minutes,
    scroll:window.scrollY,revision:0,url:null,file:null,used:false};
  form.elements.name.value=report.data.client.name??'';
  form.elements.date.value=report.data.client.date??'';
  form.elements.request.value=report.data.request.text??'';
  brainReportPreview=preview;
  back.addEventListener('click',()=>closeBrainReport());
  preview.save.addEventListener('click',()=>saveBrainPdf(preview));
  preview.open.addEventListener('click',event=>{
    if (!validateBrainReport(preview)||!preview.url) event.preventDefault();
    else preview.used=true;
  });
  form.addEventListener('submit',event=>{
    event.preventDefault();
    if (!validateBrainReport(preview)) return;
    renderBrainPdf(preview,{...report.data,
      client:{name:profileText(form.elements.name.value),date:profileText(form.elements.date.value)},
      request:{...report.data.request,text:profileText(form.elements.request.value)}
    });
  });
  root.addEventListener('keydown',event=>{
    if (event.key==='Escape') {
      event.preventDefault();
      closeBrainReport();
    }
  });
  document.body.append(root);
  document.body.classList.add('bf-report-open');
  window.scrollTo(0,0);
  back.focus({preventScroll:true});
  renderBrainPdf(preview,report.data);
}

window.addEventListener('storage',event=>{
  if ((event.key===SESSION_KEY||event.key===null)&&brainReportPreview&&!brainReportStorageCurrent()) {
    closeBrainReport('Встреча изменилась в другой вкладке. Откройте актуальные итоги.');
  }
});
