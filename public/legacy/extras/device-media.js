/* Ficheiros neste aparelho e limites de envio.
   Depois de libertar espaço, os ficheiros ficam só na nuvem e cada um é descarregado a pedido (☁️ Baixar).
   Antes do envio, avisa dos limites de áudio e vídeo do plano. As regras estão em rules.js; o texto nunca passa por aqui. */
(function(){
'use strict';
if(typeof act==='undefined'||typeof cacheReceivedFiles!=='function'||!window.__media)return;
const M=window.__media;
const css=document.createElement('style');css.textContent=`
[data-offline-path].cloud-get{display:inline-block;margin-left:4px;padding:1px 8px;border:1px solid var(--acc);border-radius:10px;font-weight:700;white-space:nowrap}
#mc .dev-auto{display:flex;gap:10px;align-items:flex-start;margin:10px 0 4px;font-size:14px;line-height:1.4}
#mc .dev-auto input{width:20px;height:20px;flex:none;margin-top:1px}`;document.head.appendChild(css);

/* ---------- Só na nuvem, a pedido ---------- */
const manualKey=(uid,diaryId)=>'msd-manual-files:'+uid+':'+diaryId;
const manual=()=>{try{return !!D&&localStorage.getItem(manualKey(accountId(),D.id))==='1'}catch(e){return false}};
const setManual=(uid,diaryId,on)=>{try{if(on)localStorage.setItem(manualKey(uid,diaryId),'1');else localStorage.removeItem(manualKey(uid,diaryId))}catch(e){}};
const TABLES=['pages','chat_messages','reflexos','moments'];

cacheReceivedFiles=(orig=>function(t,rows){return manual()?Promise.resolve():orig(t,rows)})(cacheReceivedFiles);

refreshOfflineLabels=async function(arr){
 for(const f of arr||[]){if(!f||!f.path)continue;
  const el=document.querySelector(`[data-offline-path="${CSS.escape(f.path)}"]`);if(!el)continue;
  let saved=null;try{saved=await idbGet(offlineKey(f.path))}catch(e){}
  const here=!!(saved&&saved.blob);
  el.textContent=here?'• Disponível offline':M.downloadLabel(cat(f),f.size);
  el.style.color=here?'#27834a':'var(--acc)';el.classList.toggle('cloud-get',!here)}
};
for(const name of ['openFile','launchFile']){const orig=act[name];
 act[name]=async(...a)=>{const f=FM[a[0]];try{return await orig(...a)}finally{if(f)refreshOfflineLabels([f]).catch(()=>{})}}}

renderOfflineSettings=(orig=>async function(){await orig();
 const clear=document.querySelector('#mc [data-a="settingsClearOffline"]');if(!clear)return;
 clear.textContent='🧹 Libertar espaço neste aparelho';
 clear.insertAdjacentHTML('beforebegin',`<label class="dev-auto"><input type="checkbox" id="devAuto" ${manual()?'':'checked'}><span>Guardar neste aparelho os ficheiros deste diário<small class="sm" style="display:block">Desligado, os ficheiros ficam só na nuvem e descarregas cada um quando quiseres, em ☁️ Baixar.</small></span></label>`);
 const uid=accountId(),diaryId=D?.id,generation=diaryGeneration;
 document.getElementById('devAuto').onchange=e=>{if(!currentDiary(uid,diaryId,generation))return;setManual(uid,diaryId,!e.target.checked);
  if(e.target.checked)for(const t of TABLES)cacheReceivedFiles(t,S[t]).catch(()=>{})};
})(renderOfflineSettings);

act.settingsClearOffline=async()=>{
 if(!confirm('Libertar espaço neste aparelho? As cópias guardadas aqui são removidas. Os ficheiros continuam na nuvem e podes baixar cada um quando quiseres. Os envios pendentes são mantidos.'))return;
 const uid=accountId(),diaryId=D?.id,generation=diaryGeneration;if(!diaryId)return;
 // Primeiro deixa de guardar sozinho, para nada voltar a ser descarregado a meio da limpeza.
 setManual(uid,diaryId,true);
 const all=await cacheAll();
 for(const x of all||[]){if(!currentDiary(uid,diaryId,generation))return;if(typeof x.k==='string'&&x.k.startsWith('file:'+diaryId+'/'))await tx('cache','readwrite',st=>st.delete(x.k))}
 if(!currentDiary(uid,diaryId,generation))return;
 if(typeof clearThumbs==='function')clearThumbs();draw();await renderOfflineSettings()};

/* ---------- Limites de áudio e vídeo ---------- */
// Num diário de outra pessoa conta o plano do dono, que só o servidor conhece.
const pro=()=>{const s=window.__payments?.state();return !isOwner||s?.plan==='pro'||(s?.packGb||0)>0};
function audioSeconds(file){return new Promise(resolve=>{const a=document.createElement('audio'),url=URL.createObjectURL(file);
 const done=v=>{clearTimeout(timer);a.removeAttribute('src');URL.revokeObjectURL(url);resolve(v)},timer=setTimeout(()=>done(null),4000);
 a.preload='metadata';a.onloadedmetadata=()=>done(a.duration);a.onerror=()=>done(null);a.src=url})}
async function review(t,added){const refused=[];
 for(const f of added){const type=f.type||'';
  const duration=type.startsWith('audio/')?await audioSeconds(f):null;
  const why=M.refusal({pro:pro(),type,size:f.size,duration});if(!why)continue;
  const i=pend[t].indexOf(f);if(i>=0)pend[t].splice(i,1);refused.push('“'+f.name+'”: '+why)}
 if(refused.length){pv(t);alert(refused.join('\n')+'\n\nO texto continua a ser guardado normalmente.')}}
for(const t of Object.keys(pend)){const input=document.getElementById('f-'+t),orig=input&&input.onchange;if(!orig)continue;
 input.onchange=e=>{const before=pend[t].length;orig.call(input,e);const added=pend[t].slice(before);if(added.length)review(t,added).catch(()=>{})}}

let recTimer=null;
act.rec=(orig=>async(t,e)=>{clearTimeout(recTimer);const was=recorder;await orig(t,e);const r=recorder;if(was||!r)return;
 const isPro=pro(),seconds=M.limits(isPro).audioSeconds;
 recTimer=setTimeout(()=>{if(recorder!==r)return;stopRecording(true);
  alert(isPro?'A gravação parou ao chegar a 1 hora. Ficou pronta para enviar.':'A gravação parou aos 5 minutos do plano Gratuito e ficou pronta para enviar. Com o Pro podes gravar até 1 hora.')},seconds*1000)})(act.rec);
})();
