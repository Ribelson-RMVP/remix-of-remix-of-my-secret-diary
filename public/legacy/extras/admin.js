/* Definições extra: espaço na nuvem, código promocional e feedback (com as respostas do Administrador).
   Todas as decisões (limites, cupões, permissões) são do servidor; aqui só se desenha. */
(function(){
'use strict';
if(typeof act==='undefined'||typeof modal!=='function'||typeof openSettings!=='function')return;
const MB=1024*1024,GB=1024*MB,LIMIT={free:500*MB,pro:2*GB};
const size=b=>b>=GB?(b/GB).toFixed(2).replace('.',',')+' GB':Math.round(b/MB)+' MB';
const euro=c=>(c/100).toFixed(2).replace('.',',')+' €';
const back='<button class="btn2" data-a="settingsBack" style="margin-top:12px">← Voltar às Definições</button>';
const note=(id,t)=>{const e=document.getElementById(id);if(e)e.textContent=t};
const css=document.createElement('style');css.textContent=`
#diaryApp .meter{height:10px;border-radius:6px;background:var(--line);overflow:hidden;margin:8px 0}
#diaryApp .meter i{display:block;height:100%;background:var(--acc)}
#diaryApp .adm-tabs{display:flex;gap:6px;overflow-x:auto;margin:8px 0 12px}
#diaryApp .adm-tabs button{flex:none;padding:7px 10px;border-radius:16px;border:1px solid var(--line);background:var(--card);color:var(--ink);font:700 12px Karla,sans-serif}
#diaryApp .adm-tabs button.on{background:var(--acc);color:#fff;border-color:var(--acc)}
#diaryApp .adm-stats{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}
#diaryApp .adm-stats div{border:1px solid var(--line);border-radius:10px;padding:10px}
#diaryApp .adm-stats b{display:block;font-size:20px}
#diaryApp .adm-row{border:1px solid var(--line);border-radius:10px;padding:10px;margin-bottom:8px;font-size:13px;min-width:0}
#diaryApp .adm-row b{word-break:break-all}
#diaryApp .adm-actions{display:flex;flex-wrap:wrap;gap:5px;margin-top:8px}
#diaryApp .adm-actions button,#diaryApp .adm-actions select{padding:5px 8px;border-radius:8px;border:1px solid var(--acc);background:var(--card);color:var(--acc);font:700 11px Karla,sans-serif}
#diaryApp .adm-form{display:grid;gap:8px}
#diaryApp .adm-form input,#diaryApp .adm-form select,#diaryApp .adm-form textarea{width:100%;padding:10px;border-radius:8px;border:1px solid var(--line);background:var(--bg);color:var(--ink);font:14px Karla,sans-serif}
#diaryApp .adm-msg{min-height:18px;font-size:13px;margin-top:8px;color:var(--acc)}
#diaryApp .fb-reply{margin-top:8px;padding:8px 10px;border-left:3px solid var(--acc);border-radius:0 8px 8px 0;background:var(--chip)}
#diaryApp .fb-reply small{color:var(--mut)}
#diaryApp .fb-reply p{white-space:pre-wrap;margin-top:4px}`;document.head.appendChild(css);

async function token(){const{data}=await sb.auth.getSession();const t=data?.session?.access_token;if(!t)throw new Error('A sessão expirou. Inicia sessão novamente.');return t}
async function post(url,body,headers){const r=await fetch(url,{method:'POST',cache:'no-store',headers:{'Content-Type':'application/json',...headers},body:JSON.stringify(body)});const j=await r.json().catch(()=>({}));if(!r.ok)throw Object.assign(new Error(j.error||'O serviço recusou o pedido.'),{status:r.status});return j}

/* ---------- Definições ---------- */
const original=openSettings;
openSettings=function(){original();const list=document.querySelector('#diaryApp .settings-list');if(!list)return;
 list.insertAdjacentHTML('beforeend',`<button class="btn2" data-a="settingsStorage">☁️ Espaço na nuvem<small style="display:block;font-weight:400">Quanto já usaste do teu plano</small></button>
<button class="btn2" data-a="settingsPromo">🎟️ Tens um código promocional?<small style="display:block;font-weight:400">Resgatar dias Pro ou espaço extra</small></button>
<button class="btn2" data-a="settingsFeedback">💬 Enviar sugestão ou feedback<small style="display:block;font-weight:400">Fala diretamente com quem faz a app<b id="fbNew"></b></small></button>`);markReplies()};
const btn=document.getElementById('settingsBtn');if(btn)btn.onclick=openSettings;

act.settingsStorage=async()=>{modal(`<h2>☁️ Espaço na nuvem</h2><p class="sm" id="stTxt" style="display:block;margin:8px 0">A verificar…</p><div class="meter"><i id="stBar" style="width:0"></i></div><p class="sm" style="display:block;line-height:1.5">O espaço conta fotografias, vídeos, áudios e ficheiros de todos os diários de que és dono. Páginas, mensagens e reflexos nunca contam e nunca são bloqueados.</p><button class="btn2" data-a="plans" data-i="storage">➕ Mais espaço na nuvem</button>${back}`);
 try{const uid=accountId();const[l,p]=await Promise.all([sb.from('user_storage_ledger').select('bytes_used,files_count').eq('user_id',uid).maybeSingle(),sb.from('plan_entitlements').select('pro_until,bonus_storage_bytes,storage_pack_bytes,storage_pack_until').eq('user_id',uid).maybeSingle()]);
  if(l.error)throw l.error;if(accountId()!==uid)return;
  const pro=!!(p.data?.pro_until&&Date.parse(p.data.pro_until)>Date.now()),packOn=!!(p.data?.storage_pack_until&&Date.parse(p.data.storage_pack_until)>Date.now()),total=(pro?LIMIT.pro:LIMIT.free)+(p.data?.bonus_storage_bytes||0)+(packOn?p.data.storage_pack_bytes||0:0),used=l.data?.bytes_used||0;
  note('stTxt',`${size(used)} de ${size(total)} usados • ${l.data?.files_count||0} ficheiros • Plano ${pro?'Pro':'Gratuito'}${packOn?' • pacote de espaço até '+new Date(p.data.storage_pack_until).toLocaleDateString('pt-PT'):''}`);
  const bar=document.getElementById('stBar');if(bar)bar.style.width=Math.min(100,used/total*100).toFixed(1)+'%';
 }catch(e){note('stTxt','Não foi possível ler o espaço. Verifica a ligação.')}};

act.settingsPromo=()=>{modal(`<h2>🎟️ Código promocional</h2><form class="adm-form" id="promoForm"><input id="promoCode" placeholder="EX: LANCAMENTO2026" autocapitalize="characters" autocomplete="off" maxlength="40" required><button class="btn" type="submit">Resgatar</button></form><div class="adm-msg" id="promoMsg" role="status"></div>${back}`);
 document.getElementById('promoForm').onsubmit=async e=>{e.preventDefault();const code=document.getElementById('promoCode').value.trim();if(!code)return;note('promoMsg','A validar…');
  try{const{benefit}=await post((window.MSD_API_BASE||'')+'/api/public/promo',{code},{Authorization:'Bearer '+await token()});
   note('promoMsg',benefit.type==='pro_days'?`Feito! Ganhaste ${benefit.value} dias de Pro.`:`Feito! Ganhaste ${benefit.value} GB de espaço extra.`);window.__plansRefresh?.()?.catch?.(()=>{})}
  catch(err){note('promoMsg',err.message)}}};

/* ---------- Feedback: enviar e ler as respostas ---------- */
const CAT={suggestion:'💡 Sugestão',bug:'🐛 Problema',praise:'❤️ Elogio',other:'❓ Outro'};
const seenKey=uid=>'msd_fb_seen:'+uid;
const when=t=>new Date(t).toLocaleString('pt-PT',{dateStyle:'short',timeStyle:'short'});
// Avisa nas Definições quando chegou uma resposta que ainda não foi aberta neste aparelho.
async function markReplies(){const uid=accountId();if(!uid||!navigator.onLine||!document.getElementById('fbNew'))return;
 let seen='';try{seen=localStorage.getItem(seenKey(uid))||''}catch(e){}
 let q=sb.from('feedbacks').select('id',{count:'exact',head:true}).eq('user_id',uid).not('replied_at','is',null);if(seen)q=q.gt('replied_at',seen);
 const{count}=await q;const el=document.getElementById('fbNew');
 if(accountId()===uid&&el&&count)el.textContent=' • '+(count===1?'1 resposta nova':count+' respostas novas')}
async function myFeedbacks(){const uid=accountId();if(!uid||!document.getElementById('fbMine'))return;
 const{data,error}=await sb.from('feedbacks').select('id,category,message,created_at,admin_reply,replied_at').eq('user_id',uid).order('created_at',{ascending:false}).limit(30);
 const box=document.getElementById('fbMine');if(accountId()!==uid||!box)return;
 if(error){box.innerHTML='<p class="sm">Não foi possível ler as tuas mensagens. Verifica a ligação.</p>';return}
 const rows=data||[];
 box.innerHTML=rows.map(f=>`<div class="adm-row"><div class="sm"><span>${CAT[f.category]||''}</span><span>${when(f.created_at)}</span></div><p style="white-space:pre-wrap;margin:6px 0">${esc(f.message)}</p>${f.admin_reply?`<div class="fb-reply"><b>↩️ Resposta do Administrador</b> <small>${when(f.replied_at)}</small><p>${esc(f.admin_reply)}</p></div>`:'<div class="sm"><span>⏳ A aguardar resposta</span></div>'}</div>`).join('')||'<p class="sm">Ainda não enviaste nenhuma mensagem.</p>';
 const last=rows.map(f=>f.replied_at).filter(Boolean).reduce((a,b)=>a>b?a:b,'');if(last)try{localStorage.setItem(seenKey(uid),last)}catch(e){}}

act.settingsFeedback=()=>{modal(`<h2>💬 Sugestão ou feedback</h2><form class="adm-form" id="fbForm"><select id="fbCat" aria-label="Categoria"><option value="suggestion">💡 Sugestão</option><option value="bug">🐛 Relato de problema</option><option value="praise">❤️ Elogio</option><option value="other">❓ Outro</option></select><textarea id="fbMsg" rows="6" maxlength="4000" placeholder="Escreve aqui a tua mensagem…" required></textarea><button class="btn" type="submit">Enviar ao Administrador</button></form><div class="adm-msg" id="fbNote" role="status"></div><h3 style="margin:14px 0 8px;font-size:15px">As tuas mensagens e respostas</h3><div id="fbMine"><p class="sm">A carregar…</p></div>${back}`);
 myFeedbacks();
 document.getElementById('fbForm').onsubmit=async e=>{e.preventDefault();const message=document.getElementById('fbMsg').value.trim();if(!message){note('fbNote','Escreve uma mensagem.');return}
  const uid=accountId();if(!uid){note('fbNote','Inicia sessão para enviar.');return}note('fbNote','A enviar…');
  const{error}=await sb.from('feedbacks').insert({user_id:uid,category:document.getElementById('fbCat').value,message});
  if(error){note('fbNote','Não foi possível enviar. Verifica a ligação e tenta novamente.');return}
  document.getElementById('fbMsg').value='';note('fbNote','Obrigado! A tua mensagem foi enviada.');myFeedbacks()}};
})();
