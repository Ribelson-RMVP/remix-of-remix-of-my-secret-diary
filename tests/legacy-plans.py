import asyncio,json,base64,time,zipfile,sys
from pathlib import Path
from xml.dom import minidom
from playwright.async_api import async_playwright
# Network-isolated check of the Plans screen and the diary limit: never authenticates against or writes to the real project.
ROOT=Path('/tmp/browser/plans');ROOT.mkdir(parents=True,exist_ok=True)
UID='11111111-1111-4111-8111-111111111111';DID='22222222-2222-4222-8222-222222222222'
PHOTO={'path':DID+'/praia.jpg','name':'praia.jpg','type':'image/jpeg','size':1000}
GONE={'path':DID+'/perdida.jpg','name':'perdida.jpg','type':'image/jpeg','size':1000}
DATA={'pages':[{'id':'p1','diary_id':DID,'author_id':UID,'title':'Primeiro dia & <início>','mood':'😊','body':'Hoje começou o diário.\nSegundo parágrafo com "aspas".','files':[PHOTO,GONE],'created_at':'2025-03-04T10:00:00Z'},
 {'id':'p2','diary_id':DID,'author_id':UID,'title':'Verão','mood':'','body':'Um dia de praia.','files':[],'created_at':'2026-07-15T10:00:00Z'}],
 'reflexos':[{'id':'r1','diary_id':DID,'author_id':UID,'num':1,'sub':'Sobre o tempo','body':'O tempo passa devagar.','files':[],'created_at':'2026-07-20T10:00:00Z'}],
 'moments':[{'id':'m1','diary_id':DID,'author_id':UID,'caption':'Pôr do sol','file':PHOTO,'created_at':'2026-12-01T10:00:00Z'}],
 'chat_messages':[],'page_reads':[],'chat_seen':[],'reflex_reads':[]}
def jwt():
 enc=lambda o:base64.urlsafe_b64encode(json.dumps(o).encode()).decode().rstrip('=')
 return enc({'alg':'HS256','typ':'JWT'})+'.'+enc({'sub':UID,'exp':int(time.time())+3600,'role':'authenticated'})+'.simulation'
async def main():
 async with async_playwright() as p:
  browser=await p.chromium.launch(headless=True)
  context=await browser.new_context(accept_downloads=True,viewport={'width':int(sys.argv[1]) if len(sys.argv)>1 else 474,'height':831})
  errors=[];created=[];payments=[];paid=False
  async def payment_mock(route):
   nonlocal paid
   action=route.request.url.rsplit('/',1)[-1]
   if action=='state':body={'userId':UID,'plan':'pro' if paid else 'free','extra':0,'until':'2099-01-01T00:00:00Z' if paid else None,'clientId':'simulation','orders':[]}
   elif action=='create':
    data=route.request.post_data_json;payments.append(data);body={'requestId':data['requestId'],'orderId':'SIMULATED1'}
   elif action=='capture':paid=True;body={'completed':True}
   else:raise Exception(action)
   await route.fulfill(status=200,content_type='application/json',body=json.dumps(body))
  await context.route('**/api/public/paypal/*',payment_mock)
  await context.route('https://www.paypal.com/sdk/js*',lambda route:route.fulfill(content_type='application/javascript',body="window.paypal={Buttons:o=>({close:()=>Promise.resolve(),render:async target=>{const b=document.createElement('button');b.textContent='PayPal de teste';b.onclick=async()=>{await o.createOrder();await o.onApprove()};target.appendChild(b)}})}"))
  async def mock(route):
   req=route.request;url=req.url
   if '/rpc/create_diary' in url:created.append(url)
   single='application/vnd.pgrst.object+json' in req.headers.get('accept','')
   if '/storage/v1/' in url:await route.fulfill(status=404,content_type='application/json',body='{"message":"not found"}');return
   if '/auth/v1/token' in url or '/auth/v1/user' in url:
    user={'id':UID,'email':'audit@example.invalid','aud':'authenticated','role':'authenticated','user_metadata':{'name':'Auditoria'}}
    body={'access_token':jwt(),'token_type':'bearer','expires_in':3600,'refresh_token':'simulation','user':user} if '/token' in url else user
   elif '/rest/v1/profiles' in url:body={'name':'Auditoria'} if single else [{'id':UID,'name':'Auditoria'}]
   elif '/rest/v1/members' in url:
    member={'role':'dono','user_id':UID,'diaries':{'id':DID,'name':'Diário de auditoria','key':'KEY-TEST1234'}}
    body=member if single else [member]
   elif '/rest/v1/' in url:body=DATA.get(url.split('/rest/v1/')[1].split('?')[0],[]) if req.method=='GET' else []
   else:body={}
   await route.fulfill(status=200,content_type='application/json',body=json.dumps(body))
  await context.route('https://*.supabase.co/**',mock)
  page=await context.new_page();page.on('pageerror',lambda e:errors.append(str(e)))
  page.on('dialog',lambda d:d.accept())
  await page.goto('http://localhost:8080',wait_until='domcontentloaded')
  f=page.frame_locator('iframe');await f.get_by_role('button',name='Abrir o diário').click()
  await f.locator('#pinInput').fill('TEST1234');await f.locator('#pinConfirm').fill('TEST1234');await f.locator('#pinSubmit').click()
  await f.locator('#email').fill('audit@example.invalid');await f.locator('#pass').fill('simulation-only');await f.locator('#go').click()
  await f.locator('#list button').wait_for()
  L=f.locator('#plansLayer')
  # The account already owns its one free diary: a second one is refused and nothing is sent.
  await f.locator('#dn').fill('Segundo diário');await f.get_by_role('button',name='+ Criar diário').click()
  await L.get_by_role('heading',name='O plano Gratuito inclui 1 diário').wait_for()
  assert await L.get_by_role('button',name='Criar o diário mesmo assim').count()==0
  await L.screenshot(path=str(ROOT/'limit.png'))
  await L.get_by_role('button',name='Ver planos Pro').click()
  await L.get_by_role('heading',name='Planos Pro & Diários').wait_for()
  assert created==[],created
  # Subscriptions: yearly is preselected and marked as best value.
  assert await L.get_by_role('radio',name='Anual').get_attribute('aria-checked')=='true'
  assert 'MELHOR VALOR' in await L.get_by_role('radio',name='Anual').inner_text()
  assert await L.locator('#pl-buyPro').inner_text()=='Subscrever Pro — 19,99 € / ano'
  await L.get_by_role('radio',name='Mensal').click();assert await L.locator('#pl-buyPro').inner_text()=='Subscrever Pro — 2,00 € / mês'
  await L.get_by_role('radio',name='Semestral').click();assert await L.locator('#pl-buyPro').inner_text()=='Subscrever Pro — 10,99 € / 6 meses'
  await L.get_by_role('radio',name='Anual').click()
  # Extra diaries: live price with every third one free.
  seen=[]
  for n in range(1,7):
   seen.append((await L.locator('#pl-total').inner_text(),await L.locator('#pl-save').inner_text()))
   if n<6:await L.get_by_role('button',name='Mais um diário').click()
  print(seen)
  assert [t for t,_ in seen]==['2,00 €','4,00 €','4,00 €','6,00 €','8,00 €','8,00 €'],seen
  assert seen[2][1]=='Poupas 2,00 €' and seen[5][1]=='Poupas 4,00 €',seen
  assert await L.locator('#pl-buyExtra').inner_text()=='Comprar 6 diários adicionais — 8,00 €'
  await L.locator('.pl-card').screenshot(path=str(ROOT/'plans.png'))
  await L.locator('.pl-card').evaluate('e=>e.scrollTop=e.scrollHeight');await page.screenshot(path=str(ROOT/'plans-bottom.png'))
  for _ in range(5):await L.get_by_role('button',name='Menos um diário').click()
  assert await L.locator('#pl-total').inner_text()=='2,00 €' and await L.get_by_role('button',name='Menos um diário').is_disabled()
  assert await L.locator('#pl-buyPro').is_enabled()
  assert await L.locator('#pl-buyExtra').is_enabled()
  await L.locator('#pl-buyPro').click()
  await L.get_by_role('button',name='PayPal de teste').click()
  await L.locator('.pl-now').filter(has_text='O teu plano: Pro').wait_for()
  assert len(payments)==1 and paid,payments
  assert payments[0]['kind']=='pro' and payments[0]['period']=='annual',payments
  assert 'cents' not in payments[0],payments
  assert await L.locator('#pl-paypal').locator('button').count()==0
  assert await L.locator('.pl-card').evaluate('e=>e.scrollWidth<=e.clientWidth'), 'Plans overflow horizontally'
  await L.screenshot(path=str(ROOT/'paid.png'))
  await L.get_by_role('button',name='Fechar').click();assert await L.is_hidden()
  # The home screen and the Settings both open the plans.
  await f.locator('#v-home').get_by_role('button',name='Planos Pro & Diários').click();await L.get_by_role('heading',name='Planos Pro & Diários').wait_for()
  await page.screenshot(path=str(ROOT/'home-plans.png'))
  await L.get_by_role('button',name='Fechar').click()
  await page.screenshot(path=str(ROOT/'home.png'))
  await f.locator('#list button').click();await f.locator('#dtitle').filter(has_text='Diário de auditoria').wait_for()
  await f.get_by_role('button',name='Definições',exact=True).click()
  await f.locator('#mc').get_by_role('button',name='Planos Pro & Diários').click();await L.get_by_role('heading',name='Planos Pro & Diários').wait_for()
  # Locking hides the plans.
  await f.locator('#lockBtn').evaluate('b=>b.click()');assert await L.is_hidden()
  assert created==[],created
  print('create requests:',created,'simulated payments:',len(payments),'errors:',errors);assert not errors,errors
  await browser.close()
asyncio.run(main())
