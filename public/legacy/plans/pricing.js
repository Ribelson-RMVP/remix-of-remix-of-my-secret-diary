/* Planos e preços: regras sem ecrã, usadas pelo ecrã de Planos e pelos testes. */
const pricing=(()=>{
const SUBSCRIPTIONS=[
 {id:'monthly',label:'Mensal',per:'mês',months:1,cents:200},
 {id:'semiannual',label:'Semestral',per:'6 meses',months:6,cents:1099},
 {id:'annual',label:'Anual',per:'ano',months:12,cents:1999,best:true}];
// Pacotes de espaço na nuvem, por mês, para qualquer conta.
const STORAGE_PACKS=[{gb:5,cents:250},{gb:10,cents:500},{gb:20,cents:1000}];
const storagePack=gb=>STORAGE_PACKS.find(p=>p.gb===Number(gb))||null;
const EXTRA_CENTS=200,FREE_DIARIES=1,PRO_DIARIES=10,MAX_EXTRA=30;
const euro=cents=>(cents/100).toFixed(2).replace('.',',')+' €';
const clampExtra=n=>Math.min(MAX_EXTRA,Math.max(1,Math.floor(Number(n))||1));
// Em cada lote de 3 diários adicionais, o terceiro é oferecido.
const freeExtras=n=>Math.floor(n/3);
const extraCents=n=>(n-freeExtras(n))*EXTRA_CENTS;
const extraSavingCents=n=>freeExtras(n)*EXTRA_CENTS;
const monthlyCents=s=>Math.round(s.cents/s.months);
const subscriptionSavingCents=s=>SUBSCRIPTIONS[0].cents*s.months-s.cents;
const diaryLimit=(plan,extra)=>plan==='pro'?PRO_DIARIES+Math.max(0,extra||0):FREE_DIARIES;
// Devolve o aviso a mostrar quando a conta já tem todos os diários do seu plano.
function limitNotice(state,owned){
 const limit=diaryLimit(state.plan,state.extra);if(owned<limit)return null;
 return state.plan==='pro'
  ?{plan:'pro',limit,title:'Chegaste ao limite do plano Pro',text:`O teu plano inclui ${limit} diários. Podes acrescentar diários adicionais a partir de ${euro(EXTRA_CENTS)}.`,cta:'Adicionar diários'}
  :{plan:'free',limit,title:'O plano Gratuito inclui 1 diário',text:`Com o Pro tens até ${PRO_DIARIES} diários, notas de voz, fotografias, ficheiros, sincronização na nuvem e o Livro de Memórias.`,cta:'Ver planos Pro'};
}
return {SUBSCRIPTIONS,STORAGE_PACKS,storagePack,EXTRA_CENTS,FREE_DIARIES,PRO_DIARIES,MAX_EXTRA,euro,clampExtra,extraCents,extraSavingCents,monthlyCents,subscriptionSavingCents,diaryLimit,limitNotice};
})();
if(typeof window!=='undefined')window.__pricing=pricing;
export {pricing};
