/* Aviso de atualização das apps instaladas (Android e computador).
   O Administrador publica a versão e o link do Google Drive no painel; aqui compara-se com a versão desta app.
   Com "trancar", a app fica bloqueada até ser instalada a nova versão, mesmo sem internet (guarda o último aviso). */
(function(){
'use strict';
// Aumentar este número sempre que se gera uma nova versão da app para distribuir.
const APP_VERSION='1.0.0';window.MSD_APP_VERSION=APP_VERSION;
const U=window.__updates;if(!U||typeof sb==='undefined'||!sb)return;
const escS=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
// Definições → "Atualizações da App": disponível para todos, também na versão web.
if(typeof act!=='undefined')act.appUpdates=async()=>{
 const back='<button class="btn2" data-a="settingsBack">← Voltar às Definições</button>';
 modal(`<h2>🚀 Atualizações da App</h2><p class="sm" style="display:block">A verificar…</p>${back}`);
 let r=null;try{const{data,error}=await sb.from('app_release').select('version,download_url,notes,force_update').eq('id',1).maybeSingle();if(error)throw error;r=data}catch(e){try{r=JSON.parse(localStorage.getItem('msd_release')||'null')}catch(_){}}
 const newer=r&&U.state(APP_VERSION,r)!=='none',url=r&&/^https:\/\//.test(r.download_url)?r.download_url:'';
 modal(`<h2>🚀 Atualizações da App</h2><div class="paper" style="margin:8px 0"><div class="sm" style="display:block">Versão instalada: <b>${escS(APP_VERSION)}</b></div><div class="sm" style="display:block">Versão mais recente: <b>${escS(r?.version||'—')}</b></div><p style="margin:8px 0 0">${!r?'Não foi possível verificar agora. Tenta com internet.':newer?'🆕 Há uma nova versão disponível.':'✅ Tens a versão mais recente.'}</p></div>
${r?.notes?`<h3 style="font-size:15px;margin:12px 0 6px">Novidades</h3><div class="paper" style="white-space:pre-wrap;font-size:14px">${escS(r.notes)}</div>`:''}
${url?`<a class="btn" style="display:block;text-align:center;text-decoration:none" href="${escS(url)}" target="_blank" rel="noopener">📥 Descarregar do Google Drive</a>`:''}${back}`)};
// A versão web é sempre a mais recente; o aviso só aparece nas apps instaladas.
if(window.parent!==window)return;
const KEY='msd_release',SEEN='msd_release_seen';
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const css=document.createElement('style');css.textContent=`#updGate{position:fixed;inset:0;z-index:2147483000;background:rgba(20,8,10,.92);display:flex;align-items:center;justify-content:center;padding:20px}
#updGate .upd{background:#fffaf2;color:#2b1b14;max-width:420px;width:100%;border-radius:16px;padding:22px;text-align:center;font-family:Georgia,serif;box-shadow:0 20px 60px rgba(0,0,0,.5)}
#updGate h2{margin:6px 0 10px;font-size:22px}#updGate p{line-height:1.5;font-size:14px;margin:8px 0}
#updGate .notes{white-space:pre-wrap;text-align:left;background:#f3e9d8;border-radius:10px;padding:10px;font-size:13px}
#updGate a,#updGate button{display:block;width:100%;margin-top:10px;padding:12px;border-radius:10px;font-weight:700;font-size:15px;text-decoration:none;border:0;cursor:pointer}
#updGate a{background:#5a0f1c;color:#fff}#updGate button{background:transparent;color:#5a0f1c;border:1px solid #5a0f1c}`;
document.head.appendChild(css);
function show(r,state){let g=document.getElementById('updGate');if(g)g.remove();
 const url=/^https:\/\//.test(r.download_url)?r.download_url:'';
 document.body.insertAdjacentHTML('beforeend',`<div id="updGate" role="dialog" aria-modal="true" aria-labelledby="updTitle"><div class="upd"><div style="font-size:38px">${state==='locked'?'🛑':'🚀'}</div><h2 id="updTitle">${state==='locked'?'Atualização obrigatória':'Nova versão disponível'}</h2>
<p>${state==='locked'?'Esta versão do My Secret Diary foi descontinuada. Para continuares a usar os teus diários, instala a nova versão.':'Há uma nova versão do My Secret Diary com melhorias.'}</p><p style="font-size:12px;opacity:.75">A tua versão: ${esc(APP_VERSION)} · Nova: ${esc(r.version)}</p>
${r.notes?`<div class="notes">${esc(r.notes)}</div>`:''}<a href="${esc(url)}" target="_blank" rel="noopener">📥 Descarregar do Google Drive</a>${state==='locked'?'':'<button type="button" id="updLater">Lembrar mais tarde</button>'}</div></div>`);
 const later=document.getElementById('updLater');if(later)later.onclick=()=>{try{localStorage.setItem(SEEN,r.version)}catch(e){}document.getElementById('updGate')?.remove()}}
function apply(r,fromServer){const state=U.state(APP_VERSION,r);
 if(state==='none'){document.getElementById('updGate')?.remove();return}
 if(state==='locked'){if(typeof stopRecording==='function')try{stopRecording(false)}catch(e){}show(r,state);return}
 let seen='';try{seen=localStorage.getItem(SEEN)||''}catch(e){}
 if(fromServer&&seen!==r.version)show(r,state)}
try{const cached=JSON.parse(localStorage.getItem(KEY)||'null');if(cached)apply(cached,false)}catch(e){}
let busy=false;
async function check(){if(busy||!navigator.onLine)return;busy=true;try{const{data,error}=await sb.from('app_release').select('version,download_url,notes,force_update').eq('id',1).maybeSingle();if(error||!data)return;try{localStorage.setItem(KEY,JSON.stringify(data))}catch(e){}apply(data,true)}catch(e){}finally{busy=false}}
check();addEventListener('online',check);document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')check()});
})();
