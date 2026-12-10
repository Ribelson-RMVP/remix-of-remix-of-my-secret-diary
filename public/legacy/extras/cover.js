/* Capa personalizada: a imagem escolhida fica só neste dispositivo e substitui o fundo da capa.
   O cadeado, a moldura e a marca RMVP continuam por cima da imagem. */
(function(){
'use strict';
const KEY='msd_cover_img';
const cover=document.getElementById('cover'),colors=document.getElementById('colors');if(!cover||!colors)return;
const css=document.createElement('style');css.textContent=`
#authApp .cover.custom{background-size:calc(100% - 20px) 100%!important;background-position:right center!important;background-repeat:no-repeat!important}
#authApp .cover.custom .texts,#authApp .cover.custom .corner{display:none}
#authApp .cover.custom .frame{border-color:rgba(201,162,75,.55)}
#authApp .cover.custom .bottom{font-size:15px;opacity:.85;text-shadow:0 1px 3px rgba(0,0,0,.8)}
#authApp .cover-pick{width:32px;height:32px;border-radius:50%;border:2px solid #fff;background:#2a1b17;color:#fff;font-size:15px;cursor:pointer;display:flex;align-items:center;justify-content:center}`;
document.head.appendChild(css);
const read=()=>{try{return localStorage.getItem(KEY)}catch(e){return null}};
function apply(){const img=read();cover.classList.toggle('custom',!!img);cover.style.backgroundImage=img?`url("${img}")`:''}
function resize(file){return new Promise((ok,bad)=>{const url=URL.createObjectURL(file),im=new Image();
 im.onload=()=>{const w=560,h=860,c=document.createElement('canvas');c.width=w;c.height=h;const g=c.getContext('2d');
  // Fundo: a mesma imagem ampliada e desfocada, para não ficarem partes vazias.
  const sc=Math.max(w/im.width,h/im.height);g.filter='blur(18px) brightness(.75)';g.drawImage(im,(w-im.width*sc)/2,(h-im.height*sc)/2,im.width*sc,im.height*sc);g.filter='none';
  // Frente: a imagem inteira, sem cortes nem deformação.
  const s=Math.min(w/im.width,h/im.height);g.drawImage(im,(w-im.width*s)/2,(h-im.height*s)/2,im.width*s,im.height*s);URL.revokeObjectURL(url);ok(c.toDataURL('image/jpeg',.85))};
 im.onerror=()=>{URL.revokeObjectURL(url);bad(new Error('Não foi possível ler esta imagem.'))};im.src=url})}
const input=document.createElement('input');input.type='file';input.accept='image/*';input.className='hidden';input.style.display='none';document.body.appendChild(input);
input.onchange=async()=>{const f=input.files?.[0];input.value='';if(!f)return;
 try{const data=await resize(f);localStorage.setItem(KEY,data);apply();window.__coverChanged?.()}catch(e){alert(e.message||'Não foi possível guardar a capa neste dispositivo.')}};
const pick=()=>input.click();
const reset=()=>{try{localStorage.removeItem(KEY)}catch(e){}apply()};
const btn=document.createElement('button');btn.type='button';btn.className='cover-pick';btn.title='Imagem de capa';btn.setAttribute('aria-label','Escolher imagem de capa');btn.textContent='📷';btn.onclick=pick;colors.appendChild(btn);
// Escolher uma cor volta à capa clássica.
colors.addEventListener('click',e=>{if(e.target.closest('.dot'))reset()});
window.__cover={pick,reset,has:()=>!!read()};
if(typeof act!=='undefined'){
 act.coverPick=()=>{window.__coverChanged=()=>{window.__coverChanged=null;openSettings()};pick()};
 act.coverReset=()=>{reset();openSettings()};
 act.settingsCover=()=>modal(`<h2>🖼️ Capa do diário</h2><p class="sm" style="margin:8px 0 14px">Escolhe uma imagem para a capa. O cadeado e a marca RMVP continuam visíveis. A imagem fica guardada só neste dispositivo.</p>${read()?`<img src="${read()}" alt="Capa atual" style="width:140px;aspect-ratio:560/860;object-fit:cover;border-radius:4px 8px 8px 4px;display:block;margin:0 auto 10px;box-shadow:0 6px 18px rgba(0,0,0,.35)">`:''}<button class="btn" data-a="coverPick">📷 Escolher imagem</button>${read()?'<button class="btn2" data-a="coverReset">↺ Voltar à capa clássica</button>':''}<button class="btn2" data-a="settingsBack">← Voltar às Definições</button>`);
}
if(typeof openSettings==='function'){const orig=openSettings;openSettings=function(...a){const r=orig.apply(this,a);const list=document.querySelector('#mc .settings-list');
 if(list&&!list.querySelector('[data-a="settingsCover"]')){const color=list.querySelector('[data-a="settingsColor"]');const b=document.createElement('div');
  b.innerHTML='<button class="btn2" data-a="settingsCover">🖼️ Capa do diário<small style="display:block;font-weight:400">Usar uma imagem tua na capa, com o cadeado</small></button>';
  (color||list.lastElementChild)?.after(b.firstElementChild)}return r}}
apply();
})();
