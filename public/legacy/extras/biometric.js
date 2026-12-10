/* Desbloqueio por impressão digital ou rosto. O código local de 8 caracteres continua a ser
   a chave principal: a biometria só substitui o escrever do código neste aparelho.
   Android: sensor do sistema (NativeBiometric). Browser/computador: chave do aparelho (WebAuthn). */
(function(){
'use strict';
const B=window.__bio;
if(!B||typeof act==='undefined')return;
const KEY='msd_bio_v1';
const native=()=>window.Capacitor?.isNativePlatform?.()?window.Capacitor.Plugins?.NativeBiometric:null;
const saved=()=>{let v=null;try{v=localStorage.getItem(KEY)}catch(e){}return B.bioSetting(v)};
const pinSaved=()=>{try{return!!localStorage.getItem(pinKey)}catch(e){return false}};
const b64=buf=>btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
const unb64=s=>Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));
let kind=null;
/* Qual sensor existe aqui: 'native', 'webauthn' ou null. */
const ready=async()=>{if(kind)return kind;try{const n=native();if(n){const r=await n.isAvailable({useFallback:false});kind=r?.isAvailable?'native':null;return kind}
 if(window.PublicKeyCredential?.isUserVerifyingPlatformAuthenticatorAvailable&&await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable())kind='webauthn'}catch(e){kind=null}return kind};
async function verify(s){
 if(s.kind==='native'){await native().verifyIdentity({reason:'Abrir o teu diário',title:'My Secret Diary',subtitle:'Confirma que és tu',negativeButtonText:'Usar código'});return true}
 const cred=await navigator.credentials.get({publicKey:{challenge:crypto.getRandomValues(new Uint8Array(32)),allowCredentials:[{type:'public-key',id:unb64(s.id)}],userVerification:'required',timeout:60000}});
 return!!cred&&b64(cred.rawId)===s.id}
async function enroll(){
 if(kind==='native'){await verify({kind:'native'});return{kind:'native'}}
 const cred=await navigator.credentials.create({publicKey:{challenge:crypto.getRandomValues(new Uint8Array(32)),rp:{name:'My Secret Diary'},user:{id:crypto.getRandomValues(new Uint8Array(16)),name:'diario-local',displayName:'Diário neste aparelho'},pubKeyCredParams:[{type:'public-key',alg:-7},{type:'public-key',alg:-257}],authenticatorSelection:{authenticatorAttachment:'platform',userVerification:'required',residentKey:'discouraged'},timeout:60000}});
 if(!cred)throw new Error('cancelado');return{kind:'webauthn',id:b64(cred.rawId)}}

/* Cada vez que o ecrã do código aparece ou fecha, um pedido antigo deixa de poder abrir a app. */
let gate=0,busy=false;
async function tryBio(){const s=saved(),mine=gate;if(busy||!B.bioOffer(pinSaved(),s,kind))return;busy=true;
 try{const ok=await verify(s);if(ok&&mine===gate&&pinMode==='unlock'&&!$('#pinGate').classList.contains('hidden'))hidePin()}
 catch(e){if(mine===gate)$('#pinError').textContent='Não foi possível confirmar. Usa o teu código.'}
 finally{busy=false}}
window.__bioGate=async open=>{gate++;const mine=gate;$('#pinBio').classList.add('hidden');if(!open)return;await ready();
 if(mine!==gate||!B.bioOffer(pinSaved(),saved(),kind))return;$('#pinBio').classList.remove('hidden');
 if(kind==='native')tryBio()};
$('#pinBio').addEventListener('click',tryBio);
window.__bioLabel=()=>saved()?'Ligado':'Desligado';

act.settingsBio=async()=>{await ready();const on=!!saved();
 const why=!pinSaved()?'Cria primeiro o teu código local.':!kind?'Este aparelho não tem impressão digital ou rosto configurados.':'';
 modal(`<h2>👆 Desbloqueio por biometria</h2><p class="sm" style="margin:6px 0 12px;display:block;line-height:1.5">Abre o diário com a impressão digital ou o rosto. O teu código de 8 caracteres continua a funcionar sempre, e a biometria fica só neste aparelho.</p>
${why?`<p class="sm" role="status" style="display:block;margin-bottom:12px">${esc(why)}</p>`:`<button class="btn" data-a="${on?'bioOff':'bioOn'}">${on?'Desligar biometria':'Ligar biometria'}</button>`}
<p id="bioMsg" class="sm" role="alert" style="display:block;margin:8px 0"></p>
<button class="btn2" data-a="settingsBack">← Voltar às Definições</button>`)};
act.bioOn=async()=>{try{const s=await enroll();localStorage.setItem(KEY,JSON.stringify(s));act.settingsBio()}
 catch(e){const m=document.getElementById('bioMsg');if(m)m.textContent='A biometria não foi ligada. Tenta novamente.'}};
act.bioOff=()=>{try{localStorage.removeItem(KEY)}catch(e){}act.settingsBio()};
})();
