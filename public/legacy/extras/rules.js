/* Regras sem ecrã: etiquetas (#viagem) escritas no texto, humor por mês e tempos de bloqueio.
   As etiquetas vivem dentro do próprio texto, por isso funcionam sem internet e chegam a todos os aparelhos. */
(function(){
'use strict';
const TAG_MAX=30,TAGS_PER_ENTRY=10;
const WORD='[\\p{L}][\\p{L}\\p{N}_-]{0,'+(TAG_MAX-1)+'}';
const FIND=new RegExp('(?:^|[\\s(,;.!?])#('+WORD+')(?![\\p{L}\\p{N}_-])','gu');
const TAIL=new RegExp('(?:^|\\s+)((?:#'+WORD+'\\s*)+)$','u');
const key=t=>String(t||'').replace(/^#/,'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
function unique(list){const seen=new Set(),out=[];for(const t of list){const k=key(t);if(k&&!seen.has(k)){seen.add(k);out.push(t)}}return out}
/* Etiquetas presentes num texto, pela ordem em que aparecem e sem repetições. */
function find(text){return unique([...String(text||'').matchAll(FIND)].map(m=>m[1]))}
/* O que a pessoa escreve no campo "Etiquetas": separado por vírgulas ou espaços, com ou sem #. */
function parseInput(value){
 const words=String(value||'').split(/[\s,;]+/).map(w=>w.replace(/^#+/,'').replace(/[^\p{L}\p{N}_-]/gu,'').replace(/^[^\p{L}]+/u,'').slice(0,TAG_MAX)).filter(Boolean);
 return unique(words).slice(0,TAGS_PER_ENTRY)}
/* Separa as etiquetas finais do resto do texto. */
function split(text){const s=String(text||''),m=s.match(TAIL);if(!m)return{text:s.trim(),tags:[]};return{text:s.slice(0,m.index).trim(),tags:find(m[1])}}
/* Junta ao texto as etiquetas que ainda lá não estão. */
function join(text,tags,sep){const s=String(text||'').trim(),have=new Set(find(s).map(key));const add=unique(tags||[]).filter(t=>!have.has(key(t)));if(!add.length)return s;const line=add.map(t=>'#'+t).join(' ');return s?s+(sep===undefined?'\n\n':sep)+line:line}
const has=(text,k)=>find(text).some(t=>key(t)===k);
/* Etiquetas de vários textos, das mais usadas para as menos usadas. */
function count(texts){const map=new Map();for(const text of texts||[])for(const t of find(text)){const k=key(t),row=map.get(k);if(row)row.n++;else map.set(k,{key:k,label:t,n:1})}
 return [...map.values()].sort((a,b)=>b.n-a.n||a.key.localeCompare(b.key))}

const ym=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0');
/* Humor por mês: os últimos `months` meses até `end`, com o total e o humor mais frequente de cada um. */
function moodMonths(entries,months,end){
 const last=end instanceof Date?end:new Date(),rows=[];
 for(let i=months-1;i>=0;i--){const d=new Date(last.getFullYear(),last.getMonth()-i,1);rows.push({ym:ym(d),year:d.getFullYear(),month:d.getMonth(),total:0,counts:{},top:null})}
 const by=new Map(rows.map(r=>[r.ym,r]));
 for(const e of entries||[]){if(!e||!e.mood||!e.at)continue;const d=new Date(e.at);if(Number.isNaN(d.getTime()))continue;const row=by.get(ym(d));if(!row)continue;row.total++;row.counts[e.mood]=(row.counts[e.mood]||0)+1}
 for(const r of rows){let best=0;for(const m of Object.keys(r.counts)){if(r.counts[m]>best){best=r.counts[m];r.top=m}}}
 return rows}
function moodTotals(rows){const sum={};let total=0;for(const r of rows)for(const m of Object.keys(r.counts)){sum[m]=(sum[m]||0)+r.counts[m];total+=r.counts[m]}
 return{total,list:Object.keys(sum).map(m=>({mood:m,n:sum[m],pct:Math.round(sum[m]*100/total)})).sort((a,b)=>b.n-a.n||a.mood.localeCompare(b.mood))}}

/* Bloqueio por inatividade: minutos permitidos (0 = nunca) e o valor usado quando nada foi escolhido. */
const IDLE_CHOICES=[0,1,5,15],IDLE_DEFAULT=5;
function idleMinutes(stored){const n=Number(stored);return stored!==null&&stored!==undefined&&stored!==''&&IDLE_CHOICES.includes(n)?n:IDLE_DEFAULT}
const idleDue=(minutes,lastActivity,now)=>minutes>0&&now-lastActivity>=minutes*60000;
const idleLabel=m=>m===0?'Nunca':m===1?'1 minuto':m+' minutos';

/* Biometria: só se oferece para abrir o diário quando já há código local, a opção está ligada e o aparelho tem sensor. */
const BIO_KINDS=['native','webauthn'];
function bioSetting(stored){try{const v=JSON.parse(stored||'null');return v&&BIO_KINDS.includes(v.kind)&&(v.kind==='native'||typeof v.id==='string'&&v.id.length>0)?v:null}catch(e){return null}}
const bioOffer=(pinSaved,setting,availableKind)=>!!(pinSaved&&setting&&availableKind&&setting.kind===availableKind);

window.__tags={TAG_MAX,TAGS_PER_ENTRY,key,find,parseInput,split,join,has,count};
window.__moods={moodMonths,moodTotals};
window.__idle={IDLE_CHOICES,IDLE_DEFAULT,idleMinutes,idleDue,idleLabel};
window.__bio={bioSetting,bioOffer};

/* Limites de áudio e vídeo por plano. O texto nunca é limitado. */
const MB=1048576;
const MEDIA={free:{audioSeconds:300,videoBytes:50*MB},pro:{audioSeconds:3600,videoBytes:1024*MB}};
const mediaLimits=pro=>pro?MEDIA.pro:MEDIA.free;
// duration em segundos; quando o aparelho não a consegue ler, o ficheiro não é recusado por isso.
function mediaRefusal(f){const l=mediaLimits(f.pro),type=String(f.type||'');
 if(type.startsWith('video/')&&f.size>l.videoBytes)return f.pro?'Os vídeos podem ter até 1 GB.':'No plano Gratuito os vídeos podem ter até 50 MB. Com o Pro ou um pacote de espaço chegam a 1 GB.';
 if(!f.pro&&type.startsWith('audio/')&&f.size>10*MB)return 'No plano Gratuito os áudios podem ter até 10 MB. Com o Pro ou um pacote de espaço chegam a 1 GB.';
 if(!type.startsWith('video/')&&f.size>l.videoBytes)return f.pro?'Os ficheiros podem ter até 1 GB.':'No plano Gratuito os ficheiros podem ter até 50 MB. Com o Pro ou um pacote de espaço chegam a 1 GB.';
 if(type.startsWith('audio/')&&Number.isFinite(f.duration)&&f.duration>l.audioSeconds)return f.pro?'Os áudios podem ter até 1 hora.':'No plano Gratuito os áudios podem ter até 5 minutos. Com o Pro chegam a 1 hora.';
 return null}
const NOUN={Foto:'foto','Vídeo':'vídeo','Áudio':'áudio',Documento:'documento'};
const downloadLabel=(kind,bytes)=>{const b=Number(bytes)||0;return '☁️ Baixar '+(NOUN[kind]||'ficheiro')+' ('+(b>=MB?(b/MB).toFixed(1).replace('.',',')+' MB':Math.max(1,Math.round(b/1024))+' KB')+')'};
window.__media={limits:mediaLimits,refusal:mediaRefusal,downloadLabel};
// Atualizações: compara versões "1.2.0" por partes numéricas e decide o aviso da app instalada.
const cmpVersion=(a,b)=>{const x=String(a||'0').split('.').map(Number),y=String(b||'0').split('.').map(Number);for(let i=0;i<Math.max(x.length,y.length);i++){const d=(x[i]||0)-(y[i]||0);if(d)return d<0?-1:1}return 0};
const updateState=(installed,release)=>{if(!release||!release.download_url||cmpVersion(installed,release.version)>=0)return'none';return release.force_update?'locked':'optional'};
window.__updates={compare:cmpVersion,state:updateState};
})();
