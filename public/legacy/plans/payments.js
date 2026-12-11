// Browser checkout only: all amounts, capture and activation are handled by the server.
import {paymentsEnabled,paymentPausedMessage} from './payment-config.js';
let snapshot=null,generation=0,buttons=null,sdkPromise=null;
const current=()=>accountId();
function status(text){const e=document.getElementById('pl-status');if(e)e.textContent=text}
function state(){const uid=current();if(snapshot?.userId!==uid)return {plan:'free',extra:0};return {...snapshot,plan:snapshot.until&&Date.parse(snapshot.until)>Date.now()?'pro':'free'}}
async function request(action,body){
 if(action!=='state'&&!paymentsEnabled())throw new Error(paymentPausedMessage);
 if(!navigator.onLine)throw new Error('Liga-te à internet para verificar o plano ou pagar.');
 if(!window.MSD_API_BASE&&(!['http:','https:'].includes(location.protocol)||location.hostname==='localhost'||location.hostname==='127.0.0.1')){
  // Local development has a server; packaged desktop/Android builds do not.
  if(window.Capacitor?.isNativePlatform?.()||!window.parent?.document.querySelector('iframe'))throw new Error('Os pagamentos estão disponíveis na versão web da app.');
 }
 const uid=current(),{data,error}=await sb.auth.getSession();
 if(error||!uid||data.session?.user.id!==uid||!data.session?.access_token)throw new Error('Inicia sessão para continuar.');
 const response=await fetch((window.MSD_API_BASE||'')+'/api/public/paypal/'+action,{method:body?'POST':'GET',cache:'no-store',headers:{Authorization:'Bearer '+data.session.access_token,...(body?{'Content-Type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{})});
 const result=await response.json();
 if(current()!==uid)throw new Error('A conta mudou. Volta a abrir os planos.');
 if(!response.ok)throw new Error(result.error||'Não foi possível verificar o pagamento.');
 return result;
}
async function refresh(){const data=await request('state');if(data.userId===current())snapshot=data;return state()}
function close(){generation++;if(buttons){Promise.resolve(buttons.close()).catch(()=>{});buttons=null}}
function busy(value){document.querySelectorAll('#plansLayer .pl-sub,#pl-buyPro,#pl-buyExtra,#pl-buyStorage,#pl-minus,#pl-plus').forEach(e=>{e.disabled=value||(!paymentsEnabled()&&['pl-buyPro','pl-buyExtra','pl-buyStorage'].includes(e.id))})}
function sdk(clientId){
 if(window.paypal?.Buttons)return Promise.resolve(window.paypal);
 if(sdkPromise)return sdkPromise;
 sdkPromise=new Promise((resolve,reject)=>{
  const script=document.createElement('script');script.src='https://www.paypal.com/sdk/js?client-id='+encodeURIComponent(clientId)+'&currency=EUR&intent=capture&components=buttons';
  script.onload=()=>window.paypal?.Buttons?resolve(window.paypal):reject(new Error('O PayPal não carregou. Tenta novamente.'));
  script.onerror=()=>{script.remove();sdkPromise=null;reject(new Error('Não foi possível carregar o PayPal. Verifica a ligação.'))};document.head.appendChild(script);
 });return sdkPromise;
}
async function capture(requestId){
 if(!paymentsEnabled())throw new Error(paymentPausedMessage);
 const uid=current(),g=generation;
 if(!pinUnlocked)throw new Error('Desbloqueia a app antes de confirmar.');
 status('A confirmar o pagamento…');await request('capture',{requestId});
 if(current()!==uid||generation!==g||!pinUnlocked)return;
 await refresh();if(current()!==uid||generation!==g)return;
 status('Pagamento confirmado. O teu plano foi atualizado.');
 window.__plansPaid?.();
}
async function checkout(selection){
 if(!paymentsEnabled()){status(paymentPausedMessage);return}
 close();const g=generation,uid=current();busy(true);status('A carregar o PayPal…');
 try{
  const plan=await refresh();if(generation!==g||current()!==uid||!pinUnlocked)return;
  if(selection.kind==='extra'&&plan.plan!=='pro')throw new Error('Ativa o Pro antes de comprar diários adicionais.');
  if(!plan.clientId)throw new Error('O PayPal não está configurado.');
  const paypal=await sdk(plan.clientId);if(generation!==g||current()!==uid||!pinUnlocked)return;
  const target=document.getElementById('pl-paypal');if(!target)return;target.replaceChildren();
  const requestId=crypto.randomUUID();
  const valid=()=>generation===g&&current()===uid&&pinUnlocked;
  buttons=paypal.Buttons({
   createOrder:async()=>{if(!valid())throw new Error('A sessão mudou.');const result=await request('create',{...selection,requestId});if(!valid())throw new Error('A sessão mudou.');return result.orderId},
   onApprove:async()=>{if(valid())await capture(requestId)},
   onCancel:()=>{if(valid()){status('Pagamento cancelado. O plano não foi alterado.');busy(false)}},
   onError:error=>{if(valid()){status(error?.message||'Não foi possível concluir. Usa “Verificar pagamento” se já aprovaste no PayPal.');busy(false);refresh().then(()=>window.__plansOrders?.()).catch(()=>{})}},
  });
  await buttons.render(target);if(valid())status('Confirma o pagamento no PayPal. Será cobrado o valor selecionado, sem renovação automática.');
 }catch(error){if(generation===g&&current()===uid){status(error.message||'Não foi possível iniciar o pagamento.');busy(false)}}
}
window.__payments={state,refresh,close,checkout,capture};
window.__plansRefresh=()=>refresh();