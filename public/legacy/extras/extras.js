/* Ecrãs das etiquetas, do painel de humor e do bloqueio por inatividade.
   As regras estão em rules.js; aqui só se desenha e se liga aos botões da app. */
(function(){
'use strict';
const T=window.__tags,M=window.__moods,I=window.__idle;
if(!T||!M||!I||typeof act==='undefined')return;

const css=document.createElement('style');
css.textContent=`
#diaryApp #tagBar{padding:8px 16px 0;display:flex;gap:6px;overflow-x:auto;scrollbar-width:none}
#diaryApp #tagBar::-webkit-scrollbar{display:none}
#diaryApp #tagBar .chip{flex:none;white-space:nowrap}
#diaryApp #tagBar .chip small{opacity:.65;font-weight:400;margin-left:3px}
#diaryApp .tagrow{display:flex;flex-wrap:wrap;gap:4px;margin:6px 0 2px}
#diaryApp .tg{padding:2px 8px;border-radius:12px;border:1px solid var(--line);background:var(--chip);color:var(--acc);font:700 11px Karla,sans-serif;cursor:pointer}
#diaryApp .tg.on{background:var(--acc);color:#fff;border-color:var(--acc)}
#diaryApp .mood-sum{font-size:13px;line-height:1.5;margin:8px 0 10px;color:var(--mut)}
#diaryApp .mood-sum b{color:var(--ink)}
#diaryApp .mood-chart{width:100%;height:auto;display:block;background:var(--bg);border:1px solid var(--line);border-radius:10px}
#diaryApp .mood-chart text{font-family:Karla,sans-serif;fill:var(--mut)}
#diaryApp .mood-legend{margin:12px 0;display:grid;gap:7px}
#diaryApp .mood-legend .ml{display:grid;grid-template-columns:118px 1fr 62px;gap:8px;align-items:center;font-size:12px}
#diaryApp .mood-legend .ml i{display:inline-block;width:10px;height:10px;border-radius:3px;margin-right:5px;vertical-align:-1px}
#diaryApp .mood-legend .tr{height:8px;border-radius:5px;background:var(--line);overflow:hidden}
#diaryApp .mood-legend .tr span{display:block;height:100%;border-radius:5px}
#diaryApp .mood-legend .ml b{text-align:right;font-weight:700;white-space:nowrap}
#diaryApp .seg{display:flex;gap:6px;margin:10px 0}
#diaryApp .seg .chip{flex:1}`;
document.head.appendChild(css);

/* ---------- Etiquetas ---------- */
const BAR_TABS=['diario','reflexos','momentos'];
let sel=null;
const queued=table=>{try{return OB.filter(it=>it.diary===D.id&&it.table===table).map(it=>it.row||{})}catch(e){return[]}};
function tabTexts(){
 const pages=()=>[...S.pages,...queued('pages')].map(p=>(p.title||'')+'\n'+(p.body||''));
 const reflexos=()=>[...S.reflexos,...queued('reflexos')].map(r=>(r.sub||'')+'\n'+(r.body||''));
 if(tab==='diario')return pages();
 if(tab==='reflexos')return reflexos();
 if(tab==='momentos')return [...S.moments.map(m=>m.caption||''),...S.pages.filter(p=>vf(p.files).length).map(p=>(p.title||'')+'\n'+(p.body||'')),...S.reflexos.filter(r=>vf(r.files).length).map(r=>(r.sub||'')+'\n'+(r.body||''))];
 return[]}
window.__tagHit=parts=>!sel||!BAR_TABS.includes(tab)||T.has(parts.join('\n'),sel);
window.__tagReset=()=>{sel=null};
window.__tagRow=text=>{const tags=T.find(text);return tags.length?'<div class="tagrow">'+tags.map(t=>`<button type="button" class="tg${T.key(t)===sel?' on':''}" data-a="tagPick" data-i="${esc(T.key(t))}">#${esc(t)}</button>`).join('')+'</div>':''};
window.__extrasDraw=()=>{const bar=$('#tagBar');if(!bar||!D)return;
 const list=BAR_TABS.includes(tab)?T.count(tabTexts()):[];
 if(sel&&BAR_TABS.includes(tab)&&!list.some(t=>t.key===sel)){sel=null;draw();return}
 bar.classList.toggle('hidden',!list.length);
 bar.innerHTML=list.length?`<button type="button" class="chip${sel?'':' on'}" data-a="tagAll">🏷️ Todas</button>`+list.map(t=>`<button type="button" class="chip${t.key===sel?' on':''}" data-a="tagPick" data-i="${esc(t.key)}" aria-pressed="${t.key===sel}">#${esc(t.label)}<small>${t.n}</small></button>`).join(''):''};
act.tagPick=(k,e)=>{e?.stopPropagation?.();sel=sel===k?null:k;draw()};
act.tagAll=()=>{sel=null;draw()};

/* ---------- Painel de humor ---------- */
const COLORS={Feliz:'#e0a526',Carinho:'#e07a9a',Saudades:'#6f8fc9','Nostálgico':'#a8794f',Tranquilo:'#5fa88a',Apaixonado:'#c23b4e',Emocionado:'#9a6fc0',Outro:'#8d8577'};
const color=m=>COLORS[m]||'#8d8577';
const MONTHS=['jan','fev','mar','abr','mai','jun','jul','ago','set','out','nov','dez'];
function chart(rows){
 const W=340,H=178,L=24,R=8,top=22,base=H-30,span=base-top,max=Math.max(1,...rows.map(r=>r.total)),slot=(W-L-R)/rows.length,bw=Math.min(22,slot*.62);
 const ticks=[...new Set([0,Math.ceil(max/2),max])];
 let out=ticks.map(v=>{const y=base-span*v/max;return `<line x1="${L}" x2="${W-R}" y1="${y}" y2="${y}" stroke="currentColor" stroke-opacity=".14"/><text x="${L-5}" y="${y+3}" font-size="8" text-anchor="end">${v}</text>`}).join('');
 rows.forEach((r,i)=>{const cx=L+slot*i+slot/2;let y=base;
  for(const m of MOODS.filter(m=>r.counts[m]).concat(Object.keys(r.counts).filter(m=>!MOODS.includes(m)))){const h=span*r.counts[m]/max;y-=h;out+=`<rect x="${(cx-bw/2).toFixed(1)}" y="${y.toFixed(1)}" width="${bw.toFixed(1)}" height="${Math.max(0,h-.6).toFixed(1)}" rx="1.5" fill="${color(m)}"><title>${esc(MONTHS[r.month]+' '+r.year+': '+m+' '+r.counts[m])}</title></rect>`}
  if(r.top)out+=`<text x="${cx}" y="${(y-4).toFixed(1)}" font-size="${rows.length>6?10:13}" text-anchor="middle">${moodIcon(r.top)}</text>`;
  out+=`<text x="${cx}" y="${base+12}" font-size="8.5" text-anchor="middle">${MONTHS[r.month]}</text>`;
  if(i===0||r.month===0)out+=`<text x="${cx}" y="${base+23}" font-size="8" text-anchor="middle" font-weight="700">${r.year}</text>`});
 return out}
function moodPanel(months){
 if(!D)return;const n=months===6?6:12;
 const entries=[...S.pages,...S.reflexos].map(x=>({mood:x.mood,at:x.created_at}));
 const rows=M.moodMonths(entries,n,new Date()),sum=M.moodTotals(rows),best=sum.list[0];
 const label=sum.total?`Nos últimos ${n} meses: ${sum.total} ${sum.total===1?'registo':'registos'}. Humor mais frequente: ${best.mood}.`:`Ainda não há páginas nem reflexos nos últimos ${n} meses.`;
 modal(`<h2>📊 Painel de humor</h2><div class="sm" style="margin:5px 0 0">${esc(D.name)} • páginas e reflexos</div>
<div class="seg" role="group" aria-label="Período"><button type="button" class="chip${n===6?' on':''}" data-a="moodPanel" data-i="6" aria-pressed="${n===6}">6 meses</button><button type="button" class="chip${n===12?' on':''}" data-a="moodPanel" data-i="12" aria-pressed="${n===12}">12 meses</button></div>
<p class="mood-sum" id="moodSum">${sum.total?`Nos últimos ${n} meses: <b>${sum.total} ${sum.total===1?'registo':'registos'}</b>. Humor mais frequente: <b>${moodIcon(best.mood)} ${esc(best.mood)}</b>.`:esc(label)}</p>
${sum.total?`<svg class="mood-chart" viewBox="0 0 340 178" role="img" aria-label="${esc(label)}">${chart(rows)}</svg>
<div class="mood-legend">${sum.list.map(x=>`<div class="ml" data-mood="${esc(x.mood)}"><span><i style="background:${color(x.mood)}"></i>${moodIcon(x.mood)} ${esc(x.mood)}</span><div class="tr"><span style="width:${x.pct}%;background:${color(x.mood)}"></span></div><b>${x.n} · ${x.pct}%</b></div>`).join('')}</div>
<p class="sm" style="margin:0 0 12px">O emoji por cima de cada mês mostra o humor que mais apareceu nesse mês.</p>`:''}
<button class="btn" data-a="closeModal">← Voltar ao Diário</button>`);
 $('#mc').dataset.panel='mood'}
act.moodPanel=i=>moodPanel(Number(i)||12);

/* ---------- Bloqueio por inatividade ---------- */
const IDLE_KEY='msd_idle_min';
const minutes=()=>{let v=null;try{v=localStorage.getItem(IDLE_KEY)}catch(e){}return I.idleMinutes(v)};
window.__idleLabel=()=>I.idleLabel(minutes());
let last=Date.now();
const bump=()=>{last=Date.now()};
['pointerdown','keydown','input','wheel','touchstart','scroll'].forEach(ev=>addEventListener(ev,bump,{capture:true,passive:true}));
const playing=()=>[...document.querySelectorAll('video,audio')].some(m=>!m.paused&&!m.ended);
function idleTick(){const now=Date.now();
 const locked=!pinUnlocked||!$('#pinGate').classList.contains('hidden')||!$('#book').classList.contains('open');
 /* Uma gravação, um envio ou um vídeo a tocar contam como utilização. */
 if(locked||recorder||uploadActive||playing()){last=now;return}
 if(I.idleDue(minutes(),last,now)){last=now;lockApp()}}
setInterval(idleTick,5000);
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')idleTick()});
act.settingsIdle=()=>{const cur=minutes();modal(`<h2>⏱️ Bloqueio por inatividade</h2><p class="sm" style="margin:6px 0 12px;display:block;line-height:1.5">Se não tocares na app durante este tempo, ela fecha-se e pede o teu código local. Gravações, envios e vídeos a tocar não são interrompidos.</p>
<div class="settings-list" role="radiogroup" aria-label="Tempo sem utilização">${I.IDLE_CHOICES.map(m=>`<button class="btn2" role="radio" aria-checked="${m===cur}" data-a="setIdle" data-i="${m}">${m===cur?'✓ ':''}${I.idleLabel(m)}</button>`).join('')}</div>
<button class="btn" data-a="settingsBack">← Voltar às Definições</button>`)};
act.setIdle=i=>{const n=Number(i);if(!I.IDLE_CHOICES.includes(n))return;try{localStorage.setItem(IDLE_KEY,String(n))}catch(e){}bump();act.settingsIdle()};
})();
