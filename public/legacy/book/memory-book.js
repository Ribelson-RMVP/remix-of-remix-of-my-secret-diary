/* Livro de Memórias: PDF (impressão A5) e Word (.docx), gerados só neste aparelho. */
(()=>{
const BK={front:null,back:null};
const GOLD='#d4af37',LEATHER='#5a0f1c';
const xs=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
const MONTHS=['janeiro','fevereiro','março','abril','maio','junho','julho','agosto','setembro','outubro','novembro','dezembro'];
const dayLabel=d=>d.getDate()+' de '+MONTHS[d.getMonth()]+' de '+d.getFullYear();
const monthLabel=d=>MONTHS[d.getMonth()].replace(/^./,c=>c.toUpperCase())+' de '+d.getFullYear();
const isImg=f=>/^image\//.test(f?.type||'')||/\.(jpe?g|png|gif|webp|bmp)$/i.test(f?.name||f?.path||'');
const paras=t=>String(t||'').split(/\n+/).map(s=>s.trim()).filter(Boolean);
const authorDefault=()=>(names&&names[me])||($('#hi')?.textContent||'').replace(/^Olá,\s*/,'')||'';

// Escolhe as entradas pelo período e pelos filtros escolhidos.
/* As etiquetas finais (#viagem) servem para filtrar na app e não entram no livro. */
const noTags=s=>window.__tags?window.__tags.split(s||'').text:(s||'');
function bookEntries(o){
 const inRange=r=>{const d=new Date(r.created_at);if(isNaN(d))return false;if(o.period==='year')return d.getFullYear()===Number(o.year);if(o.period==='range'){const t=d.toISOString().slice(0,10);if(o.from&&t<o.from)return false;if(o.to&&t>o.to)return false}return true};
 const out=[];
 if(o.pages)S.pages.filter(inRange).forEach(p=>out.push({kind:'page',at:new Date(p.created_at),title:p.title||'Sem título',mood:p.mood||'',body:noTags(p.body),files:o.photos?vf(p.files).filter(isImg):[]}));
 if(o.reflexos)S.reflexos.filter(inRange).forEach(r=>out.push({kind:'reflexo',at:new Date(r.created_at),title:'Reflexo '+(r.num??'')+(r.sub?' — '+r.sub:''),author:who(r.author_id),body:noTags(r.body),files:o.photos?vf(r.files).filter(isImg):[]}));
 if(o.moments)S.moments.filter(inRange).filter(m=>m.file&&m.file.path&&isImg(m.file)).forEach(m=>out.push({kind:'moment',at:new Date(m.created_at),title:noTags(m.caption)||'Momento',files:[m.file]}));
 return out.sort((a,b)=>a.at-b.at);
}
const rangeLabel=E=>{if(!E.length)return '';const a=E[0].at,b=E[E.length-1].at;const f=d=>MONTHS[d.getMonth()]+' de '+d.getFullYear();return f(a)===f(b)?f(a):f(a)+' — '+f(b)};

// Capas automáticas: couro borgonha, arabescos dourados, chave e selo.
function coverSvg(side,o){
 const img=side==='front'?BK.front:BK.back;
 if(img)return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 148 210" preserveAspectRatio="xMidYMid slice"><image href="${img}" x="0" y="0" width="148" height="210" preserveAspectRatio="xMidYMid slice"/></svg>`;
 const corner=`<g fill="none" stroke="${GOLD}" stroke-width=".7" stroke-linecap="round"><path d="M13 34C13 21 21 13 34 13"/><path d="M17 26c3-6 9-9 15-9"/><path d="M19 19c5-4 11-2 10 3-1 4-7 4-7 0 0-2 2-3 4-2"/><path d="M13 44c2-4 0-8-3-7M44 13c-4 2-8 0-7-3"/><circle cx="22" cy="22" r=".9" fill="${GOLD}"/></g>`;
 const corners=[[0,0,1,1],[148,0,-1,1],[0,210,1,-1],[148,210,-1,-1]].map(([x,y,a,b])=>`<g transform="translate(${x} ${y}) scale(${a} ${b})">${corner}</g>`).join('');
 const base=`<defs><radialGradient id="lea" cx="50%" cy="42%" r="75%"><stop offset="0" stop-color="#7a1828"/><stop offset=".6" stop-color="${LEATHER}"/><stop offset="1" stop-color="#2c050c"/></radialGradient><filter id="grain"><feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" seed="7"/><feColorMatrix values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 .22 0"/><feComposite in2="SourceGraphic" operator="in"/></filter></defs><rect width="148" height="210" fill="url(#lea)"/><rect width="148" height="210" fill="#000" filter="url(#grain)"/><rect x="7" y="7" width="134" height="196" fill="none" stroke="${GOLD}" stroke-width="1"/><rect x="10" y="10" width="128" height="190" fill="none" stroke="${GOLD}" stroke-width=".35"/>${corners}`;
 const T=(t,y,s,st='')=>`<text x="74" y="${y}" text-anchor="middle" font-family="'IM Fell English',Georgia,serif" font-size="${s}" fill="${GOLD}" ${st}>${xs(t)}</text>`;
 if(side==='front'){
  const title=o.title||'Diário',ts=title.length>22?8:title.length>14?10:12.5;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 148 210">${base}${T('LIVRO DE MEMÓRIAS',46,5,'letter-spacing="1.6"')}<path d="M44 52h60" stroke="${GOLD}" stroke-width=".4"/>${T(title,72,ts)}<g transform="translate(74 112)" fill="none" stroke="${GOLD}"><circle r="19" stroke-width=".8"/><circle r="16" stroke-width=".35"/><circle cx="-7" cy="0" r="5" stroke-width="1.4"/><circle cx="-7" cy="0" r="1.8" stroke-width=".7"/><path d="M-2 0h13M8 0v4M11 0v5M5 0v3" stroke-width="1.4" stroke-linecap="round"/></g>${T(o.author||'',150,7,'font-style="italic"')}<path d="M54 156h40" stroke="${GOLD}" stroke-width=".4"/>${T(o.dates||'',165,4.6)}</svg>`;
 }
 return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 148 210">${base}<g transform="translate(74 96)"><circle r="22" fill="${GOLD}" opacity=".92"/><circle r="18.5" fill="none" stroke="#7a5a12" stroke-width=".6"/><circle r="15" fill="none" stroke="#7a5a12" stroke-width=".3" stroke-dasharray="1 1"/><g fill="none" stroke="#5a3d08" stroke-width="1.3" stroke-linecap="round"><circle cx="-5" cy="0" r="4"/><path d="M-1 0h10M7 0v3M9.5 0v4"/></g></g>${T('Guardado sob chave',140,8,'font-style="italic"')}<path d="M50 147h48" stroke="${GOLD}" stroke-width=".4"/>${T(o.title||'',158,4.6,'letter-spacing=".8"')}</svg>`;
}
const svgUrl=svg=>'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg);
async function rasterCover(svg){const im=new Image();im.src=svgUrl(svg);await im.decode();const c=document.createElement('canvas');c.width=1240;c.height=1748;const g=c.getContext('2d');const s=Math.max(c.width/im.width,c.height/im.height)||1;g.drawImage(im,0,0,c.width,c.height);return new Promise(r=>c.toBlob(r,'image/jpeg',.92))}
const readUrl=b=>new Promise((res,rej)=>{const r=new FileReader();r.onload=()=>res(r.result);r.onerror=()=>rej(r.error);r.readAsDataURL(b)});

// Fotografias: só a cópia já guardada neste aparelho ou descarregada da própria conta.
async function bookImage(f,valid){
 let c=await idbGet(offlineKey(f.path));if(!valid())return null;
 if(!c?.blob&&navigator.onLine){await cacheRemoteFile(f);if(!valid())return null;c=await idbGet(offlineKey(f.path))}
 if(!c?.blob)return null;
 try{const bm=await createImageBitmap(c.blob);const k=Math.min(1,1400/Math.max(bm.width,bm.height));const cv=document.createElement('canvas');cv.width=Math.round(bm.width*k);cv.height=Math.round(bm.height*k);cv.getContext('2d').drawImage(bm,0,0,cv.width,cv.height);bm.close&&bm.close();const blob=await new Promise(r=>cv.toBlob(r,'image/jpeg',.88));return{blob,url:await readUrl(blob),w:cv.width,h:cv.height,name:f.name||''}}catch(e){return null}
}
async function prepare(o,valid,progress){
 const E=bookEntries(o);let done=0;const total=E.reduce((n,e)=>n+e.files.length,0);
 for(const e of E){e.images=[];for(const f of e.files){const im=await bookImage(f,valid);if(!valid())throw new Error('cancel');if(im)e.images.push(im);progress(++done,total)}}
 return E;
}
const groupByMonth=E=>{const g=[];E.forEach(e=>{const k=monthLabel(e.at);if(!g.length||g[g.length-1].k!==k)g.push({k,items:[]});g[g.length-1].items.push(e)});return g};

// PDF: livro A5 com página de rosto, índice, capitulares e numeração, impresso pelo próprio aparelho.
function bookHtml(o,E){
 const fonts=new URL('../vendor/fonts.css',document.currentScript?.src||location.href).href;
 const G=groupByMonth(E);
 const fig=im=>`<figure><img src="${im.url}" alt=""><figcaption>${esc(im.name.replace(/\.[^.]+$/,''))}</figcaption></figure>`;
 const entry=e=>{const ps=paras(e.body);const date=`<div class="date">${dayLabel(e.at)}${e.mood?' · '+esc(e.mood):''}</div>`;
  if(e.kind==='reflexo')return `<article>${date}<h3>${esc(e.title)}</h3><blockquote>${ps.map(p=>`<p>${esc(p)}</p>`).join('')}<cite>— ${esc(e.author||'')}</cite></blockquote>${e.images.map(fig).join('')}</article>`;
  if(e.kind==='moment')return `<article>${date}${e.images.map(im=>`<figure><img src="${im.url}" alt=""><figcaption>${esc(e.title)}</figcaption></figure>`).join('')}</article>`;
  return `<article>${date}<h3>${esc(e.title)}</h3>${ps.map((p,i)=>`<p${i?'':' class="dc"'}>${esc(p)}</p>`).join('')}${e.images.map(fig).join('')}</article>`};
 const front=`<section class="cover">${coverSvg('front',o)}</section>`,back=`<section class="cover">${coverSvg('back',o)}</section>`;
 return `<!doctype html><html lang="pt"><head><meta charset="utf-8"><title>${esc(o.title)} — Livro de Memórias</title><link rel="stylesheet" href="${fonts}"><style>
@page{size:148mm 210mm;margin:20mm 16mm 20mm;@top-center{content:string(running);font:italic 8pt 'IM Fell English',Georgia,serif;color:#8a6d3b}@bottom-center{content:counter(page);font:9pt 'IM Fell English',Georgia,serif;color:#5a0f1c}}
@page cover{margin:0;@top-center{content:none}@bottom-center{content:none}}@page plain{@top-center{content:none}@bottom-center{content:none}}
*{box-sizing:border-box}html,body{margin:0;background:#fff}body{font:10.5pt/1.55 Karla,Georgia,serif;color:#2a1b17;-webkit-print-color-adjust:exact;print-color-adjust:exact}
.running{string-set:running content(text);display:none}
.cover{page:cover;width:148mm;height:210mm;break-after:page;overflow:hidden}.cover svg{width:148mm;height:210mm;display:block}
.plain{page:plain;break-after:page;text-align:center}
.title-page{padding-top:48mm}.title-page .k{font:italic 11pt 'IM Fell English',serif;color:#8a6d3b;letter-spacing:2px}.title-page h1{font:400 26pt 'IM Fell English',serif;color:#5a0f1c;margin:8mm 0 4mm}.title-page .a{font:italic 13pt 'IM Fell English',serif}.title-page .d{margin-top:6mm;font-size:9pt;color:#8a6d3b}
.orn{color:#b08d2e;font-size:14pt;margin:6mm 0}
.toc{text-align:left}.toc h2{text-align:center;font:400 18pt 'IM Fell English',serif;color:#5a0f1c}.toc ol{list-style:none;padding:0;margin:8mm 0}.toc li{display:flex;gap:6px;border-bottom:1px dotted #c9b27a;padding:2.2mm 0;font-family:'IM Fell English',serif}.toc li span:first-child{flex:1}
h2.chapter{break-before:page;text-align:center;font:400 20pt 'IM Fell English',serif;color:#5a0f1c;margin:14mm 0 2mm}h2.chapter+.orn{text-align:center;margin-bottom:9mm}
article{margin:0 0 4mm}.date{font:italic 8.5pt 'IM Fell English',serif;color:#8a6d3b;letter-spacing:.6px;text-transform:uppercase}
h3{font:400 14pt 'IM Fell English',serif;color:#5a0f1c;margin:1mm 0 3mm;break-after:avoid}p{margin:0 0 2.5mm;text-align:justify;hyphens:auto;text-indent:5mm}p.dc{text-indent:0}
p.dc::first-letter{float:left;font:400 38pt/0.82 'IM Fell English',serif;color:#5a0f1c;padding:2.2mm 2mm 0 0}
blockquote{margin:2mm 0 3mm;padding:2mm 0 2mm 5mm;border-left:1.2mm solid #c9a440;font-style:italic;background:#faf5ea}blockquote p{text-indent:0}cite{display:block;text-align:right;font:italic 9pt 'IM Fell English',serif;color:#8a6d3b}
figure{margin:4mm auto;text-align:center;break-inside:avoid}figure img{max-width:100%;max-height:110mm;padding:2.2mm;background:#fff;border:.4mm solid #c9a440;box-shadow:0 0 0 1.6mm #faf5ea,0 0 0 2mm #c9a440}figcaption{font:italic 8.5pt 'IM Fell English',serif;color:#6b5a3b;margin-top:3mm}
.sep{text-align:center;color:#b08d2e;letter-spacing:6px;margin:5mm 0 6mm}
</style></head><body>${front}
<section class="plain title-page"><div class="k">LIVRO DE MEMÓRIAS</div><h1>${esc(o.title)}</h1><div class="orn">❦</div><div class="a">${esc(o.author)}</div><div class="d">${esc(o.dates)}</div></section>
<section class="plain toc"><h2>Índice</h2><div class="orn">❦</div><ol>${G.map(g=>`<li><span>${esc(g.k)}</span><span>${g.items.length} ${g.items.length===1?'memória':'memórias'}</span></li>`).join('')}</ol></section>
<span class="running">${esc(o.title)}</span>
${G.map(g=>`<h2 class="chapter">${esc(g.k)}</h2><div class="orn">❦</div>${g.items.map(entry).join('<div class="sep">• ❦ •</div>')}`).join('')}
${back}</body></html>`;
}
async function printPdf(o,E){
 const fr=document.createElement('iframe');fr.setAttribute('aria-hidden','true');fr.style.cssText='position:fixed;right:0;bottom:0;width:0;height:0;border:0';document.body.appendChild(fr);
 const d=fr.contentDocument;d.open();d.write(bookHtml(o,E));d.close();
 await Promise.all([...d.images].map(i=>i.decode().catch(()=>{})));try{await d.fonts.ready}catch(e){}
 fr.contentWindow.focus();fr.contentWindow.print();setTimeout(()=>fr.remove(),60000);
}

// Word: pacote .docx montado aqui com JSZip, com estilos, capas, capitulares e numeração.
async function buildDocx(o,E){
 const zip=new JSZip(),media=[];let pid=1;
 const addMedia=(blob,w,h)=>{const n=media.length+1;media.push({n,blob});return{rid:'rIdImg'+n,w,h}};
 const EMU=36000;
 const drawing=(m,wmm,hmm)=>{const cx=Math.round(wmm*EMU),cy=Math.round(hmm*EMU),id=pid++;return `<w:r><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0"><wp:extent cx="${cx}" cy="${cy}"/><wp:docPr id="${id}" name="Imagem ${id}"/><a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic><pic:nvPicPr><pic:cNvPr id="${id}" name="img${id}.jpg"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="${m.rid}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r>`};
 const run=(t,rp='')=>`<w:r>${rp?`<w:rPr>${rp}</w:rPr>`:''}<w:t xml:space="preserve">${xs(t)}</w:t></w:r>`;
 const P=(style,inner,extra='')=>`<w:p><w:pPr><w:pStyle w:val="${style}"/>${extra}</w:pPr>${inner}</w:p>`;
 const brk='<w:p><w:r><w:br w:type="page"/></w:r></w:p>';
 const sect=(m,hdr)=>`<w:sectPr>${hdr?'<w:headerReference w:type="default" r:id="rIdHdr"/><w:footerReference w:type="default" r:id="rIdFtr"/>':'<w:headerReference w:type="default" r:id="rIdHdr0"/><w:footerReference w:type="default" r:id="rIdFtr0"/>'}<w:pgSz w:w="8391" w:h="11906"/><w:pgMar w:top="${m}" w:right="${m?907:0}" w:bottom="${m}" w:left="${m?907:0}" w:header="${hdr?567:0}" w:footer="${hdr?567:0}" w:gutter="0"/>${hdr?'<w:pgNumType w:start="1"/>':''}</w:sectPr>`;
 const coverPara=(m,s)=>`<w:p><w:pPr><w:spacing w:before="0" w:after="0" w:line="240" w:lineRule="auto"/>${s||''}</w:pPr>${drawing(m,147.5,208.8)}</w:p>`;
 const fb=await rasterCover(coverSvg('front',o)),bb=await rasterCover(coverSvg('back',o));
 const fm=addMedia(fb),bmed=addMedia(bb);
 let body=coverPara(fm,sect(0,false));
 body+=P('Kicker',run('LIVRO DE MEMÓRIAS'),'<w:spacing w:before="2600"/>')+P('Title',run(o.title))+P('Orn',run('❦'))+P('Author',run(o.author))+P('Kicker',run(o.dates))+brk;
 const G=groupByMonth(E);
 body+=P('TocTitle',run('Índice'))+P('Orn',run('❦'))+G.map(g=>P('TocLine',run(g.k)+'<w:r><w:tab/></w:r>'+run(g.items.length+(g.items.length===1?' memória':' memórias')))).join('');
 const photo=(im,cap)=>{const m=addMedia(im.blob,im.w,im.h);const maxW=100,maxH=110;let w=maxW,h=maxW*im.h/im.w;if(h>maxH){h=maxH;w=maxH*im.w/im.h}return P('Photo',drawing(m,w,h))+P('Caption',run(cap))};
 G.forEach((g,gi)=>{body+=P('Chapter',run(g.k),'<w:pageBreakBefore/>')+P('Orn',run('❦'));
  g.items.forEach((e,i)=>{if(i)body+=P('Sep',run('•  ❦  •'));
   body+=P('Date',run((dayLabel(e.at)+(e.mood?' · '+e.mood:'')).toUpperCase()));
   const ps=paras(e.body);
   if(e.kind!=='moment')body+=P('EntryTitle',run(e.title));
   if(e.kind==='reflexo'){ps.forEach(p=>body+=P('Quote',run(p)));body+=P('Cite',run('— '+(e.author||'')))}
   else if(e.kind==='page')ps.forEach((p,j)=>{if(!j&&p.length>1){body+=`<w:p><w:pPr><w:pStyle w:val="Body"/><w:keepNext/><w:framePr w:dropCap="drop" w:lines="3" w:wrap="around" w:vAnchor="text" w:hAnchor="text"/><w:spacing w:after="0" w:line="240" w:lineRule="auto"/><w:ind w:firstLine="0"/></w:pPr>${run(p[0],'<w:rFonts w:ascii="Garamond" w:hAnsi="Garamond"/><w:color w:val="5A0F1C"/><w:position w:val="-6"/><w:sz w:val="66"/>')}</w:p>`;body+=P('Body',run(p.slice(1)),'<w:ind w:firstLine="0"/>')}else body+=P('Body',run(p))});
   e.images.forEach(im=>body+=photo(im,e.kind==='moment'?e.title:im.name.replace(/\.[^.]+$/,'')));
  })});
 if(!E.length)body+=P('Body',run('Sem memórias no período escolhido.'));
 body+=`<w:p><w:pPr>${sect(1134,true)}</w:pPr></w:p>`;
 body+=coverPara(bmed,'');
 const NS='xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"';
 const doc=`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document ${NS}><w:body>${body}${sect(0,false)}</w:body></w:document>`;
 const st=(id,name,ppr,rpr,based='Normal')=>`<w:style w:type="paragraph" w:customStyle="1" w:styleId="${id}"><w:name w:val="${name}"/><w:basedOn w:val="${based}"/><w:pPr>${ppr}</w:pPr><w:rPr>${rpr}</w:rPr></w:style>`;
 const serif='<w:rFonts w:ascii="Garamond" w:hAnsi="Garamond" w:cs="Garamond"/>',wine='<w:color w:val="5A0F1C"/>',gold='<w:color w:val="8A6D3B"/>',c='<w:jc w:val="center"/>';
 const styles=`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Georgia" w:hAnsi="Georgia" w:cs="Georgia"/><w:color w:val="2A1B17"/><w:sz w:val="20"/><w:lang w:val="pt-PT"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="100" w:line="300" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults><w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/></w:style>
${st('Title','Title',c+'<w:spacing w:before="200" w:after="200"/>',serif+wine+'<w:sz w:val="52"/>')}
${st('Kicker','Livro - Destaque',c,serif+gold+'<w:i/><w:spacing w:val="30"/><w:sz w:val="20"/>')}
${st('Author','Livro - Autor',c,serif+'<w:i/><w:sz w:val="26"/>')}
${st('Orn','Livro - Ornamento',c+'<w:spacing w:after="240"/>','<w:color w:val="B08D2E"/><w:sz w:val="28"/>')}
${st('TocTitle','Livro - Índice',c+'<w:spacing w:before="600"/>',serif+wine+'<w:sz w:val="36"/>')}
${st('TocLine','Livro - Linha do índice','<w:tabs><w:tab w:val="right" w:leader="dot" w:pos="6570"/></w:tabs><w:spacing w:after="120"/>',serif+'<w:sz w:val="21"/>')}
<w:style w:type="paragraph" w:styleId="Heading1"><w:name w:val="heading 1"/><w:basedOn w:val="Normal"/><w:pPr><w:keepNext/><w:outlineLvl w:val="0"/></w:pPr></w:style>
${st('Chapter','Livro - Capítulo',c+'<w:spacing w:before="600" w:after="80"/><w:outlineLvl w:val="0"/><w:keepNext/>',serif+wine+'<w:sz w:val="40"/>')}
${st('Date','Livro - Data','<w:keepNext/><w:spacing w:before="160" w:after="0"/>',serif+gold+'<w:i/><w:sz w:val="16"/><w:spacing w:val="10"/>')}
${st('EntryTitle','Livro - Título da entrada','<w:keepNext/><w:spacing w:after="120"/><w:outlineLvl w:val="1"/>',serif+wine+'<w:sz w:val="28"/>')}
${st('Body','Livro - Texto','<w:jc w:val="both"/><w:ind w:firstLine="284"/>','')}
${st('Quote','Livro - Reflexo','<w:pBdr><w:left w:val="single" w:sz="24" w:space="8" w:color="C9A440"/></w:pBdr><w:shd w:val="clear" w:color="auto" w:fill="FAF5EA"/><w:ind w:left="284" w:right="113"/><w:jc w:val="both"/>','<w:i/>')}
${st('Cite','Livro - Assinatura','<w:jc w:val="right"/><w:spacing w:after="200"/>',serif+gold+'<w:i/><w:sz w:val="18"/>')}
${st('Photo','Livro - Fotografia',c+'<w:keepNext/><w:spacing w:before="200" w:after="60"/><w:pBdr><w:top w:val="double" w:sz="6" w:space="6" w:color="C9A440"/><w:left w:val="double" w:sz="6" w:space="6" w:color="C9A440"/><w:bottom w:val="double" w:sz="6" w:space="6" w:color="C9A440"/><w:right w:val="double" w:sz="6" w:space="6" w:color="C9A440"/></w:pBdr><w:ind w:left="567" w:right="567"/>','')}
${st('Caption','Livro - Legenda',c+'<w:spacing w:before="120" w:after="200"/>',serif+'<w:i/><w:color w:val="6B5A3B"/><w:sz w:val="17"/>')}
${st('Sep','Livro - Separador',c+'<w:spacing w:before="160" w:after="200"/>','<w:color w:val="B08D2E"/>')}
${st('HF','Livro - Cabeçalho',c+'<w:spacing w:after="0"/>',serif+gold+'<w:i/><w:sz w:val="16"/>')}
</w:styles>`;
 // As capas usam cabeçalho e rodapé vazios próprios, para não herdarem o título nem o número de página.
 const blank='<w:p><w:pPr><w:spacing w:before="0" w:after="0" w:line="20" w:lineRule="exact"/></w:pPr></w:p>';
 const hdr=`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:hdr ${NS}>${P('HF',run(o.title))}</w:hdr>`;
 const ftr=`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:ftr ${NS}><w:p><w:pPr><w:pStyle w:val="HF"/></w:pPr><w:r><w:rPr><w:i w:val="0"/><w:color w:val="5A0F1C"/><w:sz w:val="18"/></w:rPr><w:fldChar w:fldCharType="begin"/></w:r><w:r><w:instrText xml:space="preserve"> PAGE </w:instrText></w:r><w:r><w:fldChar w:fldCharType="separate"/></w:r><w:r><w:t>1</w:t></w:r><w:r><w:fldChar w:fldCharType="end"/></w:r></w:p></w:ftr>`;
 zip.file('[Content_Types].xml',`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="jpeg" ContentType="image/jpeg"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/><Override PartName="/word/header1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.header+xml"/><Override PartName="/word/header0.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.header+xml"/><Override PartName="/word/footer1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.footer+xml"/><Override PartName="/word/footer0.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.footer+xml"/><Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/></Types>`);
 zip.file('_rels/.rels',`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/></Relationships>`);
 zip.file('docProps/core.xml',`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:title>${xs(o.title)} — Livro de Memórias</dc:title><dc:creator>${xs(o.author)}</dc:creator></cp:coreProperties>`);
 zip.file('word/document.xml',doc);zip.file('word/styles.xml',styles);zip.file('word/header1.xml',hdr);zip.file('word/footer1.xml',ftr);zip.file('word/header0.xml',`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:hdr ${NS}>${blank}</w:hdr>`);zip.file('word/footer0.xml',`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:ftr ${NS}>${blank}</w:ftr>`);
 zip.file('word/_rels/document.xml.rels',`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rIdStyles" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/><Relationship Id="rIdHdr" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/header" Target="header1.xml"/><Relationship Id="rIdHdr0" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/header" Target="header0.xml"/><Relationship Id="rIdFtr" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/footer" Target="footer1.xml"/><Relationship Id="rIdFtr0" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/footer" Target="footer0.xml"/>${media.map(m=>`<Relationship Id="rIdImg${m.n}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/img${m.n}.jpeg"/>`).join('')}</Relationships>`);
 media.forEach(m=>zip.file(`word/media/img${m.n}.jpeg`,m.blob));
 return zip.generateAsync({type:'blob',mimeType:'application/vnd.openxmlformats-officedocument.wordprocessingml.document'});
}
const saveBlob=(blob,name)=>{const u=URL.createObjectURL(blob),a=document.createElement('a');a.href=u;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),30000)};

// Ecrã do livro.
function opts(){const v=id=>$('#bk-'+id);return{author:v('author').value.trim(),title:D?.name||'Diário',period:v('period').value,year:v('year').value,from:v('from').value,to:v('to').value,pages:v('pages').checked,reflexos:v('reflexos').checked,moments:v('moments').checked,photos:v('photos').checked}}
function refresh(){if(!$('#bk-author'))return;const o=opts();$('#bk-yearRow').classList.toggle('hidden',o.period!=='year');$('#bk-rangeRow').classList.toggle('hidden',o.period!=='range');
 const E=bookEntries(o);o.dates=rangeLabel(E);const ph=E.reduce((n,e)=>n+e.files.length,0);
 $('#bk-sum').textContent=E.length?`${E.length} ${E.length===1?'memória':'memórias'}${ph?' · '+ph+' fotografia(s)':''} · ${o.dates}`:'Sem memórias no período e filtros escolhidos.';
 $('#bk-front').innerHTML=coverSvg('front',o);$('#bk-back').innerHTML=coverSvg('back',o);
 $('#bk-pdf').disabled=$('#bk-docx').disabled=!E.length;
 $('#bk-clearFront').classList.toggle('hidden',!BK.front);$('#bk-clearBack').classList.toggle('hidden',!BK.back)}
act.memoryBook=()=>{if(!D)return;BK.front=BK.back=null;
 const years=[...new Set([...S.pages,...S.reflexos,...S.moments].map(r=>new Date(r.created_at).getFullYear()).filter(Boolean))].sort((a,b)=>b-a);
 const ck=(id,l)=>`<label style="display:flex;gap:8px;align-items:center;margin:6px 0"><input type="checkbox" id="bk-${id}" checked> ${l}</label>`;
 modal(`<h2>📖 Livro de Memórias <span style="font-size:11px;background:${GOLD};color:#3a0610;border-radius:6px;padding:2px 6px;vertical-align:middle">PRO</span></h2><p class="sm">O livro é montado neste aparelho. Os textos e as fotografias não são enviados para lado nenhum.</p>
<div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin:12px 0"><figure style="margin:0;text-align:center"><div id="bk-front" style="aspect-ratio:148/210;border-radius:4px 8px 8px 4px;overflow:hidden;box-shadow:0 6px 18px rgba(0,0,0,.35)"></div><figcaption class="sm">Capa</figcaption></figure><figure style="margin:0;text-align:center"><div id="bk-back" style="aspect-ratio:148/210;border-radius:8px 4px 4px 8px;overflow:hidden;box-shadow:0 6px 18px rgba(0,0,0,.35)"></div><figcaption class="sm">Contracapa</figcaption></figure></div>
<label for="bk-author">Nome do autor</label><input id="bk-author" value="${esc(authorDefault())}">
<div class="row"><button class="pill" data-a="bookPick" data-i="front">🖼️ Foto da capa</button><button class="pill hidden" id="bk-clearFront" data-a="bookClear" data-i="front">↺ Capa automática</button><button class="pill" data-a="bookPick" data-i="back">🖼️ Foto da contracapa</button><button class="pill hidden" id="bk-clearBack" data-a="bookClear" data-i="back">↺ Contracapa automática</button><input type="file" id="bk-file" accept="image/*" class="hidden"></div>
<label for="bk-period">Período</label><select id="bk-period"><option value="all">Todo o diário</option><option value="year">Um ano</option><option value="range">Intervalo de datas</option></select>
<div id="bk-yearRow" class="hidden"><label for="bk-year">Ano</label><select id="bk-year">${years.map(y=>`<option>${y}</option>`).join('')||`<option>${new Date().getFullYear()}</option>`}</select></div>
<div id="bk-rangeRow" class="hidden row"><label style="flex:1">De<input type="date" id="bk-from"></label><label style="flex:1">Até<input type="date" id="bk-to"></label></div>
<div class="paper" style="margin:10px 0"><b>Incluir</b>${ck('pages','📖 Páginas do Diário')}${ck('photos','📷 Fotografias das páginas e reflexos')}${ck('reflexos','✨ Reflexos')}${ck('moments','🖼️ Momentos')}</div>
<p class="sm" id="bk-sum" aria-live="polite"></p><p class="sm" id="bk-status" role="status"></p>
<button class="btn" id="bk-pdf" data-a="bookPdf">📕 Descarregar PDF</button><button class="btn2" id="bk-docx" data-a="bookDocx">📝 Descarregar Word</button>`);
 $('#mc').dataset.panel='book';
 $('#mc').querySelectorAll('input,select').forEach(el=>el.addEventListener(el.type==='text'||el.tagName==='INPUT'&&el.type!=='checkbox'&&el.type!=='file'?'input':'change',refresh));
 $('#bk-file').addEventListener('change',async e=>{const f=e.target.files[0],side=e.target.dataset.side;e.target.value='';if(!f||!/^image\//.test(f.type))return;BK[side]=await readUrl(f);refresh()});
 refresh();
};
act.bookPick=side=>{const f=$('#bk-file');f.dataset.side=side;f.click()};
act.bookClear=side=>{BK[side]=null;refresh()};
async function generate(kind){
 const uid=accountId(),diaryId=D?.id,generation=diaryGeneration,valid=()=>currentDiary(uid,diaryId,generation)&&$('#mc').dataset.panel==='book';
 const o=opts(),st=$('#bk-status'),btns=[$('#bk-pdf'),$('#bk-docx')];btns.forEach(b=>b.disabled=true);
 try{st.textContent='A preparar as memórias…';
  const E=await prepare(o,valid,(d,t)=>{if(valid())st.textContent=`A preparar fotografias ${d}/${t}…`});o.dates=rangeLabel(E);
  const missing=E.reduce((n,e)=>n+e.files.length-e.images.length,0);
  st.textContent=kind==='pdf'?'A abrir a impressão: escolhe "Guardar como PDF".':'A montar o ficheiro Word…';
  const file=(D.name||'diario').replace(/[^\p{L}\p{N}]+/gu,'-').replace(/^-|-$/g,'')+'-livro-de-memorias';
  if(kind==='pdf')await printPdf(o,E);else{const blob=await buildDocx(o,E);if(!valid())return;saveBlob(blob,file+'.docx')}
  if(valid())st.textContent=(kind==='pdf'?'Livro pronto para guardar em PDF.':'Livro Word descarregado.')+(missing?` ${missing} fotografia(s) não estão guardadas neste aparelho e ficaram de fora.`:'');
 }catch(e){if(valid())st.textContent=e.message==='cancel'?'':'Não foi possível criar o livro: '+(e.message||'erro')}
 finally{if($('#bk-pdf'))refresh()}
}
act.bookPdf=()=>generate('pdf');act.bookDocx=()=>generate('docx');
window.__memoryBook={bookEntries,coverSvg,buildDocx,bookHtml};
})();
