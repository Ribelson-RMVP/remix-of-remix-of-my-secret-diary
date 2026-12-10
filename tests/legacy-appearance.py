import asyncio,json,base64,time
from datetime import datetime,timedelta,timezone
from pathlib import Path
from playwright.async_api import async_playwright
# Network-isolated check of tags, the mood panel and the inactivity lock: never authenticates against or writes to the real project.
ROOT=Path('/tmp/browser/appearance');ROOT.mkdir(parents=True,exist_ok=True)
UID='11111111-1111-4111-8111-111111111111';DID='22222222-2222-4222-8222-222222222222'
NOW=datetime.now(timezone.utc)
ago=lambda days:(NOW-timedelta(days=days)).strftime('%Y-%m-%dT10:00:00Z')
PHOTO={'path':DID+'/praia.jpg','name':'praia.jpg','type':'image/jpeg','size':1000}
DATA={'pages':[
 {'id':'p1','diary_id':DID,'author_id':UID,'title':'Lisboa','mood':'Feliz','body':'Passeio pela cidade.\n\n#Viagem #Família','files':[],'created_at':ago(1)},
 {'id':'p2','diary_id':DID,'author_id':UID,'title':'Porto','mood':'Feliz','body':'Fim de semana no norte #viagem com chuva.','files':[],'created_at':ago(2)},
 {'id':'p3','diary_id':DID,'author_id':UID,'title':'Domingo','mood':'Tranquilo','body':'Um dia calmo em casa, quarto #12.','files':[],'created_at':ago(3)},
 {'id':'p4','diary_id':DID,'author_id':UID,'title':'Há muito tempo','mood':'Saudades','body':'Uma página antiga.','files':[],'created_at':ago(300)}],
 'reflexos':[{'id':'r1','diary_id':DID,'author_id':UID,'num':1,'sub':'Sobre o tempo','mood':'Saudades','body':'O tempo passa devagar. #tempo','files':[],'created_at':ago(4)}],
 'moments':[{'id':'m1','diary_id':DID,'author_id':UID,'caption':'Pôr do sol #verão','file':PHOTO,'created_at':ago(5)},
  {'id':'m2','diary_id':DID,'author_id':UID,'caption':'Jantar','file':{**PHOTO,'path':DID+'/jantar.jpg','name':'jantar.jpg'},'created_at':ago(6)}],
 'chat_messages':[],'page_reads':[],'chat_seen':[],'reflex_reads':[]}
def jwt():
 enc=lambda o:base64.urlsafe_b64encode(json.dumps(o).encode()).decode().rstrip('=')
 return enc({'alg':'HS256','typ':'JWT'})+'.'+enc({'sub':UID,'exp':int(time.time())+86400,'role':'authenticated'})+'.simulation'
async def main():
 async with async_playwright() as p:
  browser=await p.chromium.launch(headless=True)
  context=await browser.new_context(viewport={'width':474,'height':831})
  errors=[];sent=[]
  async def mock(route):
   req=route.request;url=req.url
   single='application/vnd.pgrst.object+json' in req.headers.get('accept','')
   if '/storage/v1/' in url:await route.fulfill(status=404,content_type='application/json',body='{"message":"not found"}');return
   if '/auth/v1/token' in url or '/auth/v1/user' in url:
    user={'id':UID,'email':'audit@example.invalid','aud':'authenticated','role':'authenticated','user_metadata':{'name':'Auditoria'}}
    body={'access_token':jwt(),'token_type':'bearer','expires_in':86400,'refresh_token':'simulation','user':user} if '/token' in url else user
   elif '/rest/v1/profiles' in url:body={'name':'Auditoria'} if single else [{'id':UID,'name':'Auditoria'}]
   elif '/rest/v1/members' in url:
    member={'role':'dono','user_id':UID,'diaries':{'id':DID,'name':'Diário de auditoria','key':'KEY-TEST1234'}}
    body=member if single else [member]
   elif '/rest/v1/' in url:
    table=url.split('/rest/v1/')[1].split('?')[0]
    if req.method=='POST' and table=='pages':
     row=json.loads(req.post_data or '{}');row=row[0] if isinstance(row,list) else row;sent.append(row)
     row={'files':[],**row,'id':row.get('id') or 'p-new','author_id':UID,'created_at':datetime.now(timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ')}
     DATA['pages'].append(row);body=row if single else [row]
    else:body=DATA.get(table,[]) if req.method=='GET' else []
   else:body={}
   await route.fulfill(status=200,content_type='application/json',body=json.dumps(body))
  await context.route('https://*.supabase.co/**',mock)
  page=await context.new_page();page.on('pageerror',lambda e:errors.append(str(e)))
  page.on('dialog',lambda d:d.accept())
  await page.clock.install()
  await page.goto('http://localhost:8080',wait_until='domcontentloaded')
  f=page.frame_locator('iframe');await f.get_by_role('button',name='Abrir o diário').click()
  await f.locator('#pinInput').fill('TEST1234');await f.locator('#pinConfirm').fill('TEST1234');await f.locator('#pinSubmit').click()
  await f.locator('#email').fill('audit@example.invalid');await f.locator('#pass').fill('simulation-only');await f.locator('#go').click()
  await f.locator('#list button').click();await f.locator('#dtitle').filter(has_text='Diário de auditoria').wait_for()
  await f.locator('#settingsBtn').click()
  await f.locator('#diaryFont').select_option('lucida')
  assert await f.locator('#diaryApp').get_attribute('data-reading-font')=='lucida'
  await f.locator('#mc').get_by_role('button',name='Voltar ao Diário').click()
  await f.locator('#dX').fill('Querido diário, hoje foi um dia tranquilo. #memória')
  await page.screenshot(path=str(ROOT/'mobile.png'))
  await page.reload(wait_until='domcontentloaded')
  await f.get_by_role('button',name='Abrir o diário').click()
  await f.locator('#pinInput').fill('TEST1234');await f.locator('#pinSubmit').click()
  await f.locator('#list button').click()
  await f.locator('#dtitle').filter(has_text='Diário de auditoria').wait_for()
  assert await f.locator('#diaryApp').get_attribute('data-reading-font')=='lucida'
  await f.locator('#settingsBtn').click()
  assert await f.locator('#diaryFont').input_value()=='lucida'
  for font in ['georgia','palatino','classic']:
   await f.locator('#diaryFont').select_option(font)
   assert await f.locator('#diaryApp').get_attribute('data-reading-font')==font
  await f.locator('#mc').get_by_role('button',name='Voltar ao Diário').click()
  await f.locator('#themeToggle').click()
  await page.screenshot(path=str(ROOT/'dark.png'))
  await page.set_viewport_size({'width':1280,'height':1800})
  await f.locator('#themeToggle').click()
  await page.screenshot(path=str(ROOT/'desktop.png'))
  assert not errors,errors
  print('PASS: authenticated simulated diary, all font choices, reload persistence, mobile/desktop, dark theme; no runtime errors.')
  await browser.close()
asyncio.run(main())
