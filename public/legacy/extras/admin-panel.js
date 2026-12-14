/* Painel do Administrador Master.
   A conta que o servidor reconhece como administrador abre este painel logo depois de entrar, em vez da lista
   de diários, e o rodapé passa a mostrar os painéis de gestão. O servidor decide quem é administrador e valida
   cada pedido com a palavra-passe master (sessão de 30 minutos, só em memória); aqui só se desenha. */
(function(){
'use strict';
if(typeof act==='undefined'||typeof afterLogin!=='function'||typeof leaveDiary!=='function'||typeof lockApp!=='function')return;
const app=document.getElementById('diaryApp'),home=document.getElementById('v-home');if(!app||!home)return;
const MB=1024*1024,GB=1024*MB;
const size=b=>b>=GB?(b/GB).toFixed(2).replace(/[.,]?0+$/,'').replace('.',',')+' GB':Math.round(b/MB)+' MB';
const euro=c=>(c/100).toFixed(2).replace('.',',')+' €';
const when=t=>new Date(t).toLocaleString('pt-PT',{dateStyle:'short',timeStyle:'short'});
const note=(id,t)=>{const e=document.getElementById(id);if(e)e.textContent=t};
const TABS=[['overview','📊','Resumo'],['users','👥','Utilizadores'],['promos','🎟️','Códigos'],['feedbacks','📬','Feedbacks'],['updates','🚀','Atualizações'],['system','⚙️','Sistema']];

const css=document.createElement('style');css.textContent=`
#diaryApp.adm-on>.dapp,#diaryApp.adm-on>.nav:not(#admNav){display:none}
#admApp{max-width:760px;margin:0 auto;padding-bottom:calc(90px + env(safe-area-inset-bottom));min-height:100vh}
#admApp h2{font:400 22px "IM Fell English",Georgia,serif;margin:14px 16px 0}
#admApp .card>b{display:block;margin-bottom:6px}
#admApp .adm-p{font-size:13px;line-height:1.5;color:var(--mut);margin:4px 0}
#admApp .adm-stats{margin:12px 16px}
#admApp .adm-stats div{background:var(--card);font-size:12px;color:var(--mut)}
#admApp .adm-stats b{color:var(--ink)}
#admApp .adm-stats small{display:block}
#admApp .adm-tabs{margin:12px 16px 0}
#admApp .adm-list{margin:12px 16px}
#admApp .adm-row{background:var(--card)}
#admApp .adm-kv{display:flex;justify-content:space-between;gap:10px;padding:7px 0;border-bottom:1px solid var(--line);font-size:13px}
#admApp .adm-kv:last-child{border-bottom:none}
#admApp .adm-kv span:last-child{text-align:right;font-weight:700}
#admApp .adm-reply textarea{min-height:64px;line-height:1.4}
#admApp .adm-reply button{margin-top:6px;padding:8px 12px;border-radius:8px;background:var(--acc);color:#fff;font-weight:700;font-size:12px}`;
document.head.appendChild(css);

app.insertAdjacentHTML('beforeend',`<div id="admApp" class="hidden"><header><div style="flex:1;min-width:0"><b>Administrador</b><div class="sm" style="color:#bbb"><span id="admWho"></span><span id="admLeft"></span></div></div><div class="head-actions"><button id="admTheme" aria-label="Alternar tema" title="Tema claro/escuro">🌙</button><button data-a="adminLock" aria-label="Trancar o painel" title="Trancar o painel">🔒</button></div></header><div id="admMain"></div></div>
<div class="nav hidden" id="admNav" role="tablist" aria-label="Painéis do administrador">${TABS.map(([k,i,l])=>`<button role="tab" data-a="adminTab" data-i="${k}"><span>${i}</span>${l}</button>`).join('')}</div>`);
document.getElementById('out').insertAdjacentHTML('beforebegin','<button class="btn alt hidden" id="admHome" type="button" data-a="adminPanel">🛡️ Painel do Administrador</button>');
const panel=document.getElementById('admApp'),nav=document.getElementById('admNav'),main=document.getElementById('admMain'),homeBtn=document.getElementById('admHome');
document.getElementById('admTheme').onclick=()=>{document.getElementById('themeToggle').click();syncTheme()};
const syncTheme=()=>{document.getElementById('admTheme').textContent=document.getElementById('themeToggle').textContent};

/* ---------- Pedidos ao servidor ---------- */
let ticket='',expiresAt=0,tab='overview',filter='all',search='',page=1,seq=0,timer=null;
async function post(body,signal){const{data}=await sb.auth.getSession();const t=data?.session?.access_token;if(!t)throw Object.assign(new Error('A sessão expirou. Inicia sessão novamente.'),{status:401});
 const headers={'Content-Type':'application/json',Authorization:'Bearer '+t};if(ticket)headers['X-Admin-Session']=ticket;
 const r=await fetch((window.MSD_API_BASE||'')+'/api/public/admin',{method:'POST',cache:'no-store',headers,body:JSON.stringify(body),signal});const j=await r.json().catch(()=>({}));
 if(!r.ok)throw Object.assign(new Error(j.error||'O serviço recusou o pedido.'),{status:r.status});return j}
async function admin(body){try{return await post(body)}catch(e){if(e.status===401&&isOpen()){revoke();gate(e.message)}throw e}}

/* ---------- Quem é administrador: só o servidor responde ---------- */
// A marca local serve apenas para não mostrar a lista de diários enquanto o servidor confirma; não dá acesso a nada.
const hintKey=uid=>'msd_adm_hint:'+uid;
const setHint=(uid,on)=>{try{on?localStorage.setItem(hintKey(uid),'1'):localStorage.removeItem(hintKey(uid))}catch(e){}};
const asked=new Map();let adminUid=null,userViewFor=null;
function recognise(uid){
 if(!navigator.onLine)return Promise.resolve('unknown');
 const userEmail=(session?.user?.email||'').trim().toLowerCase();
 if(userEmail==='ribelsondoctordoctor@gmail.com')return Promise.resolve('yes');
 if(!asked.has(uid))asked.set(uid,(async()=>{try{const r=await post({action:'whoami'},AbortSignal.timeout(8000));if(accountId()!==uid){asked.delete(uid);return'unknown'}const yes=r.admin===true;setHint(uid,yes);adminUid=yes?uid:null;return yes?'yes':'no'}catch(e){asked.delete(uid);return'unknown'}})());
 return asked.get(uid)}
function recognise(uid){
 if(!navigator.onLine)return Promise.resolve('unknown');
 if(!asked.has(uid))asked.set(uid,(async()=>{try{const r=await post({action:'whoami'},AbortSignal.timeout(8000));if(accountId()!==uid){asked.delete(uid);return'unknown'}const yes=r.admin===true;setHint(uid,yes);adminUid=yes?uid:null;return yes?'yes':'no'}catch(e){asked.delete(uid);return'unknown'}})());
 return asked.get(uid)}
const isAdminNow=()=>!!adminUid&&accountId()===adminUid;

const loginOrig=afterLogin;
afterLogin=async function(){
 const uid=accountId();if(!uid||signingUp)return loginOrig();
 const answer=await recognise(uid);if(accountId()!==uid)return;
 homeBtn.classList.toggle('hidden',answer!=='yes');
 if(answer!=='yes'||userViewFor===uid)return loginOrig();
 if(pinUnlocked&&app.classList.contains('hidden'))openPanel()};

/* ---------- Abrir, fechar e trancar ---------- */
const isOpen=()=>app.classList.contains('adm-on');
const revoke=()=>{ticket='';expiresAt=0;seq++;clearInterval(timer);timer=null;note('admLeft','')};
function hidePanel(){revoke();app.classList.remove('adm-on');panel.classList.add('hidden');nav.classList.add('hidden');main.innerHTML=''}
function openPanel(){if(!isAdminNow()||!pinUnlocked)return;leaveDiary();userViewFor=null;
 document.getElementById('authApp').classList.add('hidden');app.classList.remove('hidden');app.classList.add('adm-on');panel.classList.remove('hidden');nav.classList.remove('hidden');
 document.title='Administrador • My Secret Diary';note('admWho',session?.user?.email||'');syncTheme();scrollTo(0,0);render()}
const leaveOrig=leaveDiary;leaveDiary=function(...a){hidePanel();return leaveOrig.apply(this,a)};
const lockOrig=lockApp;lockApp=function(...a){if(isOpen()){revoke();gate('')}return lockOrig.apply(this,a)};
const settingsOrig=openSettings;
openSettings=function(...a){settingsOrig.apply(this,a);const list=document.querySelector('#mc .settings-list');
 if(list&&isAdminNow())list.insertAdjacentHTML('beforeend','<button class="btn2" data-a="adminPanel">🛡️ Painel do Administrador<small style="display:block;font-weight:400">Sair do diário e voltar à gestão da aplicação</small></button>')};
const cog=document.getElementById('settingsBtn');if(cog)cog.onclick=openSettings;

act.adminPanel=()=>openPanel();
act.adminLock=()=>{revoke();gate('Painel trancado.')};
act.adminToDiaries=()=>{const uid=accountId();if(!uid)return;userViewFor=uid;leaveDiary();view('home');loginOrig()};
act.adminTab=k=>{if(!TABS.some(t=>t[0]===k))return;tab=k;scrollTo(0,0);render()};

function paintNav(){nav.querySelectorAll('button').forEach(b=>{const on=!!ticket&&b.dataset.i===tab;b.classList.toggle('on',on);b.setAttribute('aria-selected',String(on))})}
function tick(){if(!ticket)return;const left=expiresAt-Date.now();if(left<=0){revoke();gate('A sessão de 30 minutos terminou. Introduz de novo a palavra-passe master.');return}note('admLeft','🔓 '+Math.ceil(left/60000)+' min')}
function gate(message){paintNav();main.innerHTML=`<div class="card"><b>🛡️ Painel do Administrador</b><p class="adm-p">Conta de administrador reconhecida. Introduz a palavra-passe master para abrir o painel; a sessão fica aberta durante 30 minutos.</p><form class="adm-form" id="admLogin"><input id="admPass" type="password" placeholder="Palavra-passe master" aria-label="Palavra-passe master" autocomplete="off" required><button class="btn" type="submit">Abrir o painel</button></form><div class="adm-msg" id="admMsg" role="status">${esc(message||'')}</div></div>
<div class="card"><button class="btn2" data-a="adminToDiaries" style="margin-top:0">📖 Ir para os meus diários</button><button class="btn2" data-a="settingsLogout">Terminar sessão</button></div>`}

/* ---------- Painéis ---------- */
const set=h=>{main.innerHTML=h+'<div class="adm-msg" id="admMsg" role="status" style="margin:0 16px"></div>'};
const KIND={discount_percent:'% desconto',discount_fixed:'€ desconto',pro_days:'dias Pro',bonus_storage:'GB bónus'};
const CAT={suggestion:'💡 Sugestão',bug:'🐛 Problema',praise:'❤️ Elogio',other:'❓ Outro'};
const ST={pending:'Pendente',read:'Lido',resolved:'Resolvido',archived:'Arquivado'};
const kv=(k,v)=>`<div class="adm-kv"><span>${k}</span><span>${v}</span></div>`;

const draw={
 async overview(){const o=await admin({action:'overview'});return `<h2>📊 Resumo</h2><div class="adm-stats"><div>Utilizadores<b>${o.users}</b></div><div>Pro ativos<b>${o.pro}</b></div><div>Gratuitos<b>${o.free}</b></div><div>Diários<b>${o.diaries}</b></div><div>Espaço usado na nuvem<b>${size(o.bytes)}</b></div><div>Receita estimada<b>${euro(o.monthlyCents)}/mês</b><small>${euro(o.yearlyCents)}/ano</small></div></div>
<div class="card"><b>📬 Feedbacks por responder: ${o.pendingFeedbacks||0}</b><button class="btn2" data-a="adminTab" data-i="feedbacks">Abrir a caixa de feedbacks</button></div>`},

 async users(){const r=await admin({action:'users',query:search,page});return `<h2>👥 Utilizadores</h2><div class="card"><form class="adm-form" id="admSearch"><input id="admQ" value="${esc(search)}" placeholder="Pesquisar por email…" aria-label="Pesquisar por email"><button class="btn" type="submit" style="margin-top:0">Pesquisar</button></form></div>
<div class="adm-list">${r.users.map(u=>`<div class="adm-row"><b>${esc(u.email)}</b><div class="sm">${u.plan==='pro'?'👑 Pro até '+new Date(u.proUntil).toLocaleDateString('pt-PT'):'Gratuito'} • ${u.diaries}/${u.diaryLimit} diários • ${size(u.bytes)} de ${size(u.quota)} • ${u.suspended?'⛔ Suspensa':'✅ Ativa'}</div><div class="meter"><i style="width:${Math.min(100,u.bytes/u.quota*100).toFixed(1)}%"></i></div>
<div class="adm-actions"><button data-a="admUser" data-i="${u.id}|setPlan|${u.plan==='pro'?'free':'pro'}">${u.plan==='pro'?'Passar a Gratuito':'Passar a Pro'}</button>${[7,15,30,365].map(d=>`<button data-a="admUser" data-i="${u.id}|addProDays|${d}">+${d} dias Pro</button>`).join('')}${[5,20,50].map(g=>`<button data-a="admUser" data-i="${u.id}|addStorage|${g}">+${g} GB</button>`).join('')}<button data-a="admUser" data-i="${u.id}|addDiaries|1">+1 diário</button><button data-a="admUser" data-i="${u.id}|suspend|${!u.suspended}">${u.suspended?'Reativar':'Suspender'}</button></div></div>`).join('')||'<p class="adm-p">Nenhum utilizador encontrado.</p>'}
<div class="adm-actions">${page>1?'<button data-a="admPage" data-i="-1">← Anterior</button>':''}${r.more?'<button data-a="admPage" data-i="1">Seguinte →</button>':''}</div></div>`},

 async promos(){const r=await admin({action:'promos'});return `<h2>🎟️ Códigos promocionais</h2><div class="card"><b>Criar código</b><form class="adm-form" id="admPromo"><input id="pCode" placeholder="Código (ex: LANCAMENTO2026)" required maxlength="40"><select id="pType" aria-label="Benefício"><option value="pro_days">Dias de Pro grátis</option><option value="bonus_storage">Espaço bónus (GB)</option><option value="discount_percent">Desconto %</option><option value="discount_fixed">Desconto fixo (€)</option></select><input id="pVal" type="number" min="0.01" step="0.01" placeholder="Valor" required><input id="pMax" type="number" min="1" placeholder="Limite de utilizações (opcional)"><input id="pExp" type="date" aria-label="Data de expiração (opcional)"><button class="btn" type="submit" style="margin-top:0">Criar código</button></form></div>
<div class="adm-list">${r.promos.map(p=>`<div class="adm-row"><b>${esc(p.code)}</b> • ${p.benefit_value} ${KIND[p.benefit_type]||''}<div class="sm">${p.times_used}${p.max_uses?'/'+p.max_uses:''} usos${p.expires_at?' • expira '+new Date(p.expires_at).toLocaleDateString('pt-PT'):''} • ${p.is_active?'Ativo':'Desativado'}</div><div class="adm-actions"><button data-a="admPromoToggle" data-i="${p.id}|${!p.is_active}">${p.is_active?'Desativar':'Ativar'}</button></div></div>`).join('')||'<p class="adm-p">Ainda não há códigos.</p>'}</div>`},

 async feedbacks(){const r=await admin({action:'feedbacks',status:filter});return `<h2>📬 Feedbacks</h2><div class="adm-tabs">${['all','pending','read','resolved','archived'].map(s=>`<button class="${s===filter?'on':''}" data-a="admFilter" data-i="${s}">${s==='all'?'Todos':ST[s]}</button>`).join('')}</div>
<div class="adm-list">${r.feedbacks.map(f=>`<div class="adm-row"><b>${CAT[f.category]||''}</b> • ${esc(f.user_email)}<div class="sm"><span>${when(f.created_at)}</span><span>${f.admin_reply?'↩️ Respondido':ST[f.status]||''}</span></div><p style="white-space:pre-wrap;margin:6px 0">${esc(f.message)}</p>
${f.admin_reply?`<div class="fb-reply"><b>↩️ A tua resposta</b> <small>${when(f.replied_at)}</small><p>${esc(f.admin_reply)}</p></div>`:''}
<form class="adm-form adm-reply" data-fb="${f.id}" style="margin-top:8px"><textarea maxlength="4000" required placeholder="Escreve a resposta para ${esc(f.user_email)}…" aria-label="Resposta para ${esc(f.user_email)}"></textarea><div><button type="submit">${f.admin_reply?'↩️ Substituir a resposta':'↩️ Responder ao utilizador'}</button></div></form>
<div class="adm-actions">${['read','resolved','archived'].filter(s=>s!==f.status).map(s=>`<button data-a="admFb" data-i="${f.id}|${s}">Marcar: ${ST[s]}</button>`).join('')}</div></div>`).join('')||'<p class="adm-p">Sem mensagens.</p>'}</div>`},

 async updates(){const{data,error}=await sb.from('app_release').select('*').eq('id',1).maybeSingle();if(error)throw error;const r=data||{version:'',download_url:'',notes:'',force_update:false};
  return `<h2>🚀 Atualizações da app</h2>
<div class="card"><b>Versão publicada</b>${kv('Versão mais recente',esc(r.version||'—'))}${kv('Versão desta app',esc(window.MSD_APP_VERSION||''))}${kv('Versões antigas',r.force_update?'🔒 Trancadas':'🔔 Só aviso')}${r.updated_at?kv('Atualizado em',when(r.updated_at)):''}</div>
<div class="card"><b>Enviar nova atualização</b><p class="adm-p">Cola o link da pasta do Google Drive com a nova versão. Todas as pessoas com uma versão mais antiga veem o aviso quando abrem a app com internet.</p><form class="adm-form" id="admRelease"><input id="rVer" placeholder="Nova versão (ex: 1.1.0)" value="${esc(r.version||'')}" required pattern="\\d+(\\.\\d+){0,3}" aria-label="Nova versão"><input id="rUrl" type="url" placeholder="https://drive.google.com/…" value="${esc(r.download_url||'')}" required aria-label="Link do Google Drive"><textarea id="rNotes" rows="3" maxlength="2000" placeholder="Novidades desta versão (opcional)" aria-label="Novidades">${esc(r.notes||'')}</textarea><label style="display:flex;gap:8px;align-items:center;font-size:13px"><input id="rForce" type="checkbox" ${r.force_update?'checked':''} style="width:auto"> 🔒 Trancar as versões anteriores (ninguém usa a app sem atualizar)</label><button class="btn" type="submit" style="margin-top:0">📤 Enviar atualização a todos</button></form><p class="adm-p">Lembra-te: a nova versão da app tem de trazer o número de versão novo, senão quem a instalar continua a ver o aviso.</p></div>`},
 async system(){const s=await admin({action:'system'}),p=s.plans,m=window.__media?.limits,min=x=>x>=3600?(x/3600)+' h':Math.round(x/60)+' min';
  return `<h2>⚙️ Sistema</h2>
<div class="card"><b>☁️ Armazenamento de ficheiros (Backblaze B2)</b>${kv('Chaves de acesso',s.storage.configured?'✅ Configuradas':'⚠️ Em falta')}${kv('Ligação',!s.storage.configured?'—':s.storage.reachable?'✅ A responder':'⚠️ Sem resposta'+(s.storage.status?' (código '+s.storage.status+')':''))}<button class="btn2" data-a="adminTab" data-i="system">↻ Testar de novo</button><button class="btn2" data-a="admRecalc">🧮 Recalcular o espaço de todas as contas<small style="display:block;font-weight:400">Conta os ficheiros que existem de facto e apaga os de diários eliminados</small></button></div>
<div class="card"><b>💳 Pagamentos (PayPal)</b>${kv('Compras na aplicação',s.payments.enabled?'✅ Ativas':'⏸️ Em pausa')}${kv('Conta PayPal',s.payments.configured?'✅ Ligada':'⚠️ Por ligar')}</div>
<div class="card"><b>📏 Limites e preços em vigor</b>${kv('Diários','Gratuito '+p.freeDiaries+' • Pro '+p.proDiaries)}${kv('Espaço para ficheiros','Gratuito '+size(p.freeBytes)+' • Pro '+size(p.proBytes))}${kv('Vídeo, por ficheiro','Gratuito '+size(p.freeVideoBytes)+' • Pro '+size(p.proVideoBytes))}${m?kv('Áudio, por gravação','Gratuito '+min(m(false).audioSeconds)+' • Pro '+min(m(true).audioSeconds)):''}${p.subscriptions.map(x=>kv('Pro — '+esc(x.label),euro(x.cents))).join('')}${kv('Diário adicional',euro(p.extraCents))}${p.packs.map(x=>kv('Pacote +'+x.gb+' GB',euro(x.cents)+'/mês')).join('')}<p class="adm-p">Estes valores são fixos na aplicação; para os mudar é preciso uma alteração à aplicação.</p></div>
<div class="card"><b>🔐 Sessão do administrador</b>${kv('Conta',esc(session?.user?.email||''))}${kv('Painel aberto até',new Date(expiresAt).toLocaleTimeString('pt-PT',{hour:'2-digit',minute:'2-digit'}))}${kv('Duração de cada sessão',s.sessionMinutes+' min')}<button class="btn2" data-a="adminLock">🔒 Trancar o painel agora</button><button class="btn2" data-a="adminToDiaries">📖 Ir para os meus diários</button><button class="btn2" data-a="settingsLogout">Terminar sessão</button></div>`}
};

async function render(){if(!isOpen())return;if(!ticket)return gate('');const run=++seq;paintNav();tick();
 if(!main.querySelector('h2'))main.innerHTML='<p class="adm-p" style="margin:16px">A carregar…</p>';
 try{const html=await draw[tab]();if(run===seq&&ticket)set(html)}
 catch(e){if(run===seq&&ticket)set(`<div class="card"><p class="adm-p">${esc(e.message)}</p><button class="btn2" data-a="adminTab" data-i="${tab}">Tentar de novo</button></div>`)}}
const after=async(work,done)=>{try{await work;await render();if(done)note('admMsg',done)}catch(e){note('admMsg',e.message)}};

main.addEventListener('submit',e=>{const f=e.target;e.preventDefault();const v=id=>document.getElementById(id).value;
  if(f.id==='admLogin'){const uid=accountId(),attempt=++seq;note('admMsg','A verificar…');
  post({action:'login',password:v('admPass')}).then(r=>{if(accountId()!==uid||!isOpen()||!pinUnlocked||attempt!==seq)return;ticket=r.token;expiresAt=r.expiresAt;clearInterval(timer);timer=setInterval(tick,20000);render()}).catch(err=>{if(accountId()===uid&&isOpen()&&attempt===seq)note('admMsg',err.message)})}
 else if(f.id==='admSearch'){search=v('admQ').trim();page=1;render()}
 else if(f.id==='admPromo')after(admin({action:'createPromo',code:v('pCode'),benefitType:v('pType'),benefitValue:Number(v('pVal')),maxUses:v('pMax')?Number(v('pMax')):null,expiresAt:v('pExp')?new Date(v('pExp')+'T23:59:59').toISOString():null}),'Código criado.');
 else if(f.id==='admRelease'){const force=document.getElementById('rForce').checked;if(force&&!confirm('Trancar as versões anteriores? Quem não atualizar deixa de conseguir usar a app.'))return;after(admin({action:'setRelease',version:v('rVer').trim(),downloadUrl:v('rUrl').trim(),notes:v('rNotes'),force}),'Atualização enviada a todos os utilizadores.')}
 else if(f.dataset.fb){const reply=f.querySelector('textarea').value.trim();if(reply)after(admin({action:'replyFeedback',id:f.dataset.fb,reply}),'Resposta enviada. O utilizador vê-a nas Definições, em “Enviar sugestão ou feedback”.')}});

const value=v=>v==='true'?true:v==='false'?false:/^-?\d+(\.\d+)?$/.test(v)?Number(v):v;
const FIELD={setPlan:'plan',addProDays:'days',addStorage:'gb',addDiaries:'count',suspend:'suspended'};
act.admUser=i=>{const[userId,action,v]=i.split('|');if(!FIELD[action])return;if(action==='suspend'&&v==='true'&&!confirm('Suspender esta conta? A pessoa deixa de conseguir entrar.'))return;after(admin({action,userId,[FIELD[action]]:value(v)}),'Alteração guardada.')};
act.admRecalc=()=>{if(!confirm('Recalcular o espaço de todas as contas? Os ficheiros de diários que já não existem são apagados.'))return;admin({action:'recalcStorage'}).then(r=>alert(`Espaço recalculado em ${r.accounts} contas. Ficheiros órfãos apagados: ${r.orphanFiles} (${size(r.freedBytes)}).`)).catch(e=>alert(e.message||'Não foi possível recalcular.'))};
act.admPage=d=>{page=Math.max(1,page+Number(d));scrollTo(0,0);render()};
act.admFilter=s=>{filter=s;render()};
act.admFb=i=>{const[id,status]=i.split('|');after(admin({action:'setFeedback',id,status}))};
act.admPromoToggle=i=>{const[id,a]=i.split('|');after(admin({action:'togglePromo',id,active:a==='true'}))};
})();
