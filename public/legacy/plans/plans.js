import {pricing} from './pricing.js';
import {paymentsEnabled,paymentPausedMessage} from './payment-config.js';
import './payments.js';
/* Ecrã de planos; os pagamentos e a confirmação requerem internet. */
(()=>{
const P=pricing;
const ENFORCE=true;
const planState=()=>window.__payments.state();
let chosen='annual',extra=1,pack=P.STORAGE_PACKS[0].gb,pending=null;

const css=document.createElement('style');css.textContent=`
#plansLayer{position:fixed;inset:0;z-index:900;background:rgba(18,8,10,.82);display:flex;align-items:center;justify-content:center;padding:14px;font-family:Karla,Arial,sans-serif;color:#33291f}
#plansLayer .pl-card{background:#fffdf7;border-radius:14px;border:1px solid #d8c9a3;box-shadow:0 18px 50px rgba(0,0,0,.5);padding:18px;max-width:520px;width:100%;max-height:92vh;overflow:auto}
#plansLayer h2{font-family:'Playfair Display',Georgia,serif;color:#5a0f1c;font-size:21px;margin:0 30px 4px 0}
#plansLayer h3{font-family:'Playfair Display',Georgia,serif;color:#5a0f1c;font-size:16px;margin:18px 0 6px}
#plansLayer p{font-size:13px;line-height:1.45;margin:6px 0;color:#5e5245}
#plansLayer button{font-family:inherit;cursor:pointer}
#plansLayer .pl-x{float:right;border:none;background:#f3e8d8;color:#33291f;border-radius:50%;width:32px;height:32px;font-size:14px}
#plansLayer .pl-now{display:inline-block;background:#f3e8d8;border-radius:20px;padding:4px 10px;font-size:12px;font-weight:700;color:#5a0f1c}
#plansLayer table{width:100%;border-collapse:collapse;font-size:12.5px;margin-top:8px}
#plansLayer th,#plansLayer td{padding:7px 6px;border-bottom:1px solid #e6dcc6;text-align:center}
#plansLayer th:first-child,#plansLayer td:first-child{text-align:left}
#plansLayer thead th{font-size:12px;color:#7a6d5d}
#plansLayer thead th.pro{color:#5a0f1c}
#plansLayer td.pro{background:#fbf3df;font-weight:700;color:#5a0f1c}
#plansLayer .pl-subs{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-top:8px}
#plansLayer .pl-sub{position:relative;border:1.5px solid #d8cdb8;background:#fff;border-radius:12px;padding:16px 4px 10px;text-align:center;color:#33291f}
#plansLayer .pl-sub[aria-checked="true"]{border-color:#5a0f1c;background:#fbf3df;box-shadow:0 0 0 2px rgba(90,15,28,.18)}
#plansLayer .pl-sub b{display:block;font-size:13px}
#plansLayer .pl-sub .pr{display:block;font-family:'Playfair Display',Georgia,serif;font-size:19px;color:#5a0f1c;margin:4px 0 2px;white-space:nowrap}
#plansLayer .pl-sub small{display:block;font-size:10.5px;color:#7a6d5d;line-height:1.3;white-space:nowrap}
#plansLayer .pl-best{position:absolute;top:-9px;left:50%;transform:translateX(-50%);background:#d4af37;color:#3a0610;font-size:9.5px;font-weight:800;border-radius:10px;padding:2px 8px;white-space:nowrap;letter-spacing:.3px}
#plansLayer .pl-main{display:block;width:100%;margin-top:12px;padding:13px;border:none;border-radius:10px;background:#5a0f1c;color:#fff;font-weight:700;font-size:14px}
#plansLayer .pl-alt{display:block;width:100%;margin-top:8px;padding:12px;border-radius:10px;border:1.5px solid #5a0f1c;background:none;color:#5a0f1c;font-weight:700;font-size:14px}
#plansLayer .pl-quiet{display:block;width:100%;margin-top:8px;padding:10px;border:none;background:none;color:#7a6d5d;font-weight:700;font-size:13px;text-decoration:underline}
#plansLayer .pl-box{border:1px solid #d8c9a3;background:#fbf7ec;border-radius:12px;padding:12px;margin-top:6px}
#plansLayer .pl-step{display:flex;align-items:center;justify-content:center;gap:16px;margin:8px 0}
#plansLayer .pl-step button{width:44px;height:44px;border-radius:50%;border:1.5px solid #5a0f1c;background:#fff;color:#5a0f1c;font-size:22px;font-weight:700;line-height:1}
#plansLayer .pl-step button:disabled{opacity:.35;cursor:default}
#plansLayer .pl-step output{min-width:120px;text-align:center;font-weight:700;font-size:15px}
#plansLayer .pl-total{text-align:center;font-family:'Playfair Display',Georgia,serif;font-size:26px;color:#5a0f1c}
#plansLayer .pl-save{text-align:center;font-size:12px;font-weight:700;color:#1a7a3a;min-height:17px}
#plansLayer .pl-status{font-size:12.5px;font-weight:700;color:#5a0f1c;text-align:center;min-height:18px}
#plansLayer .pl-key{font-size:34px;text-align:center;margin:0}
`;document.head.appendChild(css);

function layer(html,label){let l=$('#plansLayer');
 if(!l){l=document.createElement('div');l.id='plansLayer';l.setAttribute('role','dialog');l.setAttribute('aria-modal','true');document.body.appendChild(l)}
 l.setAttribute('aria-label',label);l.innerHTML='<div class="pl-card"><button class="pl-x" data-a="plansClose" aria-label="Fechar">✕</button>'+html+'</div>';l.classList.remove('hidden');l.querySelector('.pl-card').scrollTop=0}
function close(){pending=null;window.__payments.close();const l=$('#plansLayer');if(l){l.classList.add('hidden');l.innerHTML=''}}
window.__plansClose=close;

const ROWS=[['Número de diários','1 pessoal','Até '+P.PRO_DIARIES+' diários'],['Escrita de texto','Ilimitada','Ilimitada'],['Espaço base na nuvem','500 MB','2 GB incluídos'],['Notas de voz e áudios','Até 5 min (10 MB)','Até 1 hora (1 GB)'],['Vídeos e ficheiros','Até 50 MB cada','Até 1 GB cada'],['Sincronização na nuvem','—','✓ Automática'],['Livro de Memórias (PDF/Word)','—','✓ Exportação completa'],['Anúncios','Nunca','Nunca']];
const subNote=s=>s.months===1?'sem compromisso':`${P.euro(P.monthlyCents(s))} / mês<br>poupa ${P.euro(P.subscriptionSavingCents(s))}`;
const plural=n=>n===1?'1 diário adicional':n+' diários adicionais';

function paintExtra(){const n=extra,save=P.extraSavingCents(n);
 $('#pl-count').textContent='+ '+plural(n);$('#pl-total').textContent=P.euro(P.extraCents(n));
 $('#pl-save').textContent=save?'Poupas '+P.euro(save):n%3===2?'Mais um e o 3.º sai grátis':'';
 $('#pl-minus').disabled=n<=1;$('#pl-plus').disabled=n>=P.MAX_EXTRA;
 $('#pl-buyExtra').disabled=!paymentsEnabled();$('#pl-buyExtra').textContent=`Comprar ${plural(n)} — ${P.euro(P.extraCents(n))}`}
function paintSub(){const s=P.SUBSCRIPTIONS.find(x=>x.id===chosen);
 document.querySelectorAll('#plansLayer .pl-sub:not(.pl-pack)').forEach(b=>b.setAttribute('aria-checked',String(b.dataset.i===chosen)));
 $('#pl-buyPro').disabled=!paymentsEnabled();$('#pl-buyPro').textContent=`Subscrever Pro — ${P.euro(s.cents)} / ${s.per}`}

function paintPack(){const p=P.storagePack(pack),st=planState();
 document.querySelectorAll('#plansLayer .pl-pack').forEach(b=>b.setAttribute('aria-checked',String(Number(b.dataset.i)===pack)));
 $('#pl-packNow').textContent=st.packGb?`Pacote ativo: +${st.packGb} GB até ${new Date(st.packUntil).toLocaleDateString('pt-PT')}`:'';
 $('#pl-buyStorage').disabled=!paymentsEnabled();$('#pl-buyStorage').textContent=`Comprar +${p.gb} GB — ${P.euro(p.cents)} / mês`}

act.plans=focus=>{if($('#modal')&&!$('#modal').classList.contains('hidden'))act.closeModal();
 const st=planState();
 layer(`<h2>👑 Planos Pro &amp; Diários</h2><span class="pl-now">O teu plano: ${st.plan==='pro'?'Pro':'Gratuito'}</span>
<table><thead><tr><th scope="col">Funcionalidade</th><th scope="col">Gratuito</th><th scope="col" class="pro">Pro</th></tr></thead><tbody>${ROWS.map(r=>`<tr><td>${r[0]}</td><td>${r[1]}</td><td class="pro">${r[2]}</td></tr>`).join('')}</tbody></table>
<h3>👑 Subscrição Pro</h3><p>Escolhe a duração (sem renovação automática):</p>
<div class="pl-subs" role="radiogroup" aria-label="Período da subscrição">${P.SUBSCRIPTIONS.map(s=>`<button type="button" class="pl-sub" role="radio" data-a="plansPick" data-i="${s.id}">${s.best?'<span class="pl-best">★ MELHOR VALOR ★</span>':''}<b>${s.label}</b><span class="pr">${P.euro(s.cents)}</span><small>${subNote(s)}</small></button>`).join('')}</div>
<button type="button" class="pl-main" id="pl-buyPro" data-a="plansBuy" data-i="pro"></button>
<h3 id="pl-extraTitle">➕ Adicionar diários (Além dos ${P.PRO_DIARIES} do Pro)</h3>
<div class="pl-box"><p style="margin-top:0">Cada diário adicional custa <span style="white-space:nowrap">${P.euro(P.EXTRA_CENTS)}</span> e, a cada 3, o 3.º é grátis.</p>
<div class="pl-step"><button type="button" id="pl-minus" data-a="plansStep" data-i="-1" aria-label="Menos um diário">−</button><output id="pl-count" aria-live="polite"></output><button type="button" id="pl-plus" data-a="plansStep" data-i="1" aria-label="Mais um diário">+</button></div>
<div class="pl-total" id="pl-total" aria-live="polite"></div><div class="pl-save" id="pl-save"></div>
<button type="button" class="pl-alt" id="pl-buyExtra" data-a="plansBuy" data-i="extra"></button></div>
<h3 id="pl-storageTitle">☁️ Mais espaço na nuvem (0,50 € / GB)</h3>
<div class="pl-box"><p style="margin-top:0">Para fotos, vídeos e áudios. Válido por 1 mês, sem renovação.<br>Disponível para qualquer conta (Gratuita ou Pro).</p>
<div class="pl-subs" role="radiogroup" aria-label="Pacote de espaço">${P.STORAGE_PACKS.map(p=>`<button type="button" class="pl-sub pl-pack" role="radio" data-a="plansPack" data-i="${p.gb}"><b>+${p.gb} GB</b><span class="pr">${P.euro(p.cents)}</span><small>por mês</small></button>`).join('')}</div>
<div class="pl-save" id="pl-packNow"></div>
<button type="button" class="pl-alt" id="pl-buyStorage" data-a="plansBuy" data-i="storage"></button></div>
 <p style="text-align:center">${paymentsEnabled()?'PayPal · Pagamento real pelo período selecionado, sem renovação automática.':paymentPausedMessage}</p>
 <div id="pl-paypal"></div><p class="pl-status" id="pl-status" role="status"></p><div id="pl-orders"></div>
<p style="text-align:center">🔒 Pagamentos seguros via PayPal · Sem anúncios, nunca.<br>O teu diário continua a funcionar normalmente sem internet.</p>
<p style="text-align:center;font-size:12px"><a href="${(window.MSD_API_BASE||'')+'/privacidade'}" target="_blank" rel="noopener">Privacidade</a> · <a href="${(window.MSD_API_BASE||'')+'/termos'}" target="_blank" rel="noopener">Termos de Serviço</a></p>`,'Planos Pro e Diários');
 paintSub();paintExtra();paintPack();window.__payments.refresh().then(()=>{if($('#plansLayer')&&!$('#plansLayer').classList.contains('hidden')){const state=planState();$('#plansLayer .pl-now').textContent='O teu plano: '+(state.plan==='pro'?'Pro':'Gratuito')+(state.plan==='pro'&&state.until?' — até '+new Date(state.until).toLocaleDateString('pt-PT'):'');paintPack();paintOrders()}}).catch(e=>{if($('#pl-status'))$('#pl-status').textContent=e.message});if(focus==='extra')$('#pl-extraTitle').scrollIntoView({block:'start'});if(focus==='storage')$('#pl-storageTitle').scrollIntoView({block:'start'})};
act.plansClose=close;
act.plansPick=id=>{if(P.SUBSCRIPTIONS.some(s=>s.id===id)){chosen=id;paintSub()}};
act.plansPack=gb=>{if(P.storagePack(gb)){pack=Number(gb);paintPack()}};
act.plansStep=d=>{extra=P.clampExtra(extra+Number(d));paintExtra()};
act.plansBuy=kind=>{window.__payments.checkout(kind==='storage'?{kind:'storage',gb:pack}:kind==='extra'?{kind:'extra',quantity:extra}:{kind:'pro',period:chosen}).catch(e=>{if($('#pl-status'))$('#pl-status').textContent=e.message})};
function paintOrders(){const target=$('#pl-orders');if(!target)return;if(!paymentsEnabled()){target.replaceChildren();return}const rows=planState().orders||[];target.innerHTML=rows.filter(o=>o.paypal_id&&o.status!=='completed').map(o=>`<button type="button" class="pl-quiet" data-a="plansVerify" data-i="${esc(o.id)}">Verificar pagamento — ${P.euro(o.cents)}</button>`).join('')}
window.__plansOrders=paintOrders;
window.__plansPaid=()=>{window.__payments.close();$('#pl-paypal')?.replaceChildren();const s=planState();if($('#plansLayer .pl-now'))$('#plansLayer .pl-now').textContent='O teu plano: '+(s.plan==='pro'?'Pro':'Gratuito')+(s.plan==='pro'&&s.until?' — até '+new Date(s.until).toLocaleDateString('pt-PT'):'');paintOrders();paintSub();paintExtra();paintPack();document.querySelectorAll('#plansLayer .pl-sub').forEach(b=>b.disabled=false)};
act.plansVerify=id=>{window.__payments.capture(id).catch(e=>{if($('#pl-status'))$('#pl-status').textContent=e.message})};

// Chamado antes de criar um diário: devolve true se mostrou o aviso (e a criação fica à espera da escolha).
window.__plansGuard=(owned,create)=>{const n=P.limitNotice(planState(),owned);if(!n)return false;
 layer(`<p class="pl-key">🗝️</p><h2 style="text-align:center;margin:0 0 6px">${esc(n.title)}</h2><p style="text-align:center">${esc(n.text)}</p>
<button type="button" class="pl-main" data-a="plans" data-i="${n.plan==='pro'?'extra':''}">${esc(n.cta)}</button>
${ENFORCE?'':'<button type="button" class="pl-alt" data-a="plansProceed">Criar o diário mesmo assim</button><p style="text-align:center;font-size:11.5px">Enquanto os pagamentos não estão ativos, ainda podes criar este diário.</p>'}
<button type="button" class="pl-quiet" data-a="plansClose">Agora não</button>`,n.title);
 pending=ENFORCE?null:create;return true};
act.plansProceed=()=>{const f=pending;close();if(f)f()};
})();
