import asyncio,json,base64,time
from datetime import datetime,timedelta,timezone
from pathlib import Path
from playwright.async_api import async_playwright
# Network-isolated check of tags, the mood panel and the inactivity lock: never authenticates against or writes to the real project.
ROOT=Path('/tmp/browser/extras');ROOT.mkdir(parents=True,exist_ok=True)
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
  bar=f.locator('#tagBar');cards=f.locator('#l-diario .paper')
  # Tags are read from the text: #Viagem twice (whatever the capitals), #Família once, and "#12" is not a tag.
  await bar.get_by_role('button',name='#Viagem').wait_for()
  assert await bar.locator('button').all_inner_texts()==['🏷️ Todas','#Viagem2','#Família1'],await bar.locator('button').all_inner_texts()
  assert await cards.count()==4
  await bar.get_by_role('button',name='#Viagem').click()
  assert await cards.locator('h3').all_inner_texts()==['Lisboa','Porto'],await cards.locator('h3').all_inner_texts()
  await page.screenshot(path=str(ROOT/'tags.png'))
  # The tag on a card filters too, and "Todas" brings everything back.
  await cards.first.get_by_role('button',name='#Família').click()
  assert await cards.locator('h3').all_inner_texts()==['Lisboa'] and await f.locator('#modal').is_hidden()
  await bar.get_by_role('button',name='Todas').click();assert await cards.count()==4
  # A new page keeps the tags typed in the tag field at the end of its text.
  await f.locator('#dT').fill('Praia');await f.locator('#dX').fill('Mergulho de manhã.');await f.locator('#dG').fill('praia, #Família')
  await f.get_by_role('button',name='Guardar página').click()
  await bar.get_by_role('button',name='#praia').wait_for()
  # The local tag appears before the asynchronous outbox reaches the server.
  for _ in range(100):
   if sent:break
   await asyncio.sleep(0.1)
  assert len(sent)==1 and sent[0]['body']=='Mergulho de manhã.\n\n#praia #Família',sent
  assert await f.locator('#dG').input_value()==''
  assert await bar.locator('button').all_inner_texts()==['🏷️ Todas','#Família2','#Viagem2','#praia1'],await bar.locator('button').all_inner_texts()
  # Editing gives the tags back to the tag field.
  await cards.get_by_role('button',name='Editar').click()
  assert await f.locator('#dX').input_value()=='Mergulho de manhã.' and await f.locator('#dG').input_value()=='#praia #Família'
  await f.get_by_role('button',name='Cancelar edição').click()
  # Reflexos and Memórias have their own tags; the choice does not follow to another tab.
  await bar.get_by_role('button',name='#praia').click();assert await cards.count()==1
  await f.locator('.nav').get_by_role('button',name='Reflexos').click()
  assert await bar.locator('button').all_inner_texts()==['🏷️ Todas','#tempo1'] and await f.locator('#l-reflexos .paper').count()==1
  await f.locator('.nav').get_by_role('button',name='Memórias').click()
  assert await bar.locator('button').all_inner_texts()==['🏷️ Todas','#verão1']
  assert '2 ficheiros' in await f.locator('#mcount').inner_text()
  await bar.get_by_role('button',name='#verão').click();assert '1 ficheiros' in await f.locator('#mcount').inner_text()
  await f.locator('.nav').get_by_role('button',name='Chat').click();assert await bar.is_hidden()
  # Mood panel from the Calendar: the last 12 months leave out the 300-day-old page? No: it is inside 12 months only if under a year old.
  await f.locator('.nav').get_by_role('button',name='Calendário').click();assert await bar.is_hidden()
  await f.locator('#t-calendario').get_by_role('button',name='Humor').click()
  mc=f.locator('#mc');await mc.get_by_role('heading',name='Painel de humor').wait_for()
  assert await mc.locator('#moodSum').inner_text()=='Nos últimos 12 meses: 6 registos. Humor mais frequente: 😊 Feliz.',await mc.locator('#moodSum').inner_text()
  rows={await r.get_attribute('data-mood'):await r.locator('b').inner_text() for r in await mc.locator('.ml').all()}
  assert rows=={'Feliz':'3 · 50%','Saudades':'2 · 33%','Tranquilo':'1 · 17%'},rows
  assert await mc.locator('.mood-chart rect').count()>=3
  await page.screenshot(path=str(ROOT/'mood.png'))
  await mc.get_by_role('button',name='6 meses').click()
  assert await mc.locator('#moodSum').inner_text()=='Nos últimos 6 meses: 5 registos. Humor mais frequente: 😊 Feliz.',await mc.locator('#moodSum').inner_text()
  await mc.get_by_role('button',name='Voltar ao Diário').click()
  # Settings open the panel as well and show the inactivity time in use: 5 minutes when nothing was chosen.
  await f.get_by_role('button',name='Definições',exact=True).click()
  await mc.get_by_role('button',name='Painel de humor').click();await mc.get_by_role('heading',name='Painel de humor').wait_for()
  await mc.get_by_role('button',name='Voltar ao Diário').click()
  await f.get_by_role('button',name='Definições',exact=True).click()
  await mc.get_by_role('button',name='Bloqueio por inatividade — 5 minutos').click()
  assert await mc.locator('[data-a=setIdle][data-i="5"]').get_attribute('aria-checked')=='true'
  assert await mc.get_by_role('radio').all_inner_texts()==['Nunca','1 minuto','✓ 5 minutos','15 minutos']
  await page.screenshot(path=str(ROOT/'idle.png'))
  await mc.get_by_role('button',name='Voltar às Definições').click();await mc.get_by_role('button',name='Voltar ao Diário').click()
  gate=f.locator('#pinGate')
  async def unlock():
   await f.locator('#pinInput').fill('TEST1234');await f.locator('#pinSubmit').click();await gate.wait_for(state='hidden')
  # 4 minutes without touching the app: still open. Past 5 minutes: it asks for the local code.
  await page.clock.fast_forward('04:00');assert await gate.is_hidden()
  await page.clock.fast_forward('01:10');await gate.wait_for(state='visible')
  await unlock()
  # Touching the app starts the count again.
  await page.clock.fast_forward('04:00');await f.locator('.nav [data-i=diario]').click()
  await page.clock.fast_forward('04:00');assert await gate.is_hidden()
  # 1 minute, then never.
  await f.get_by_role('button',name='Definições',exact=True).click();await mc.get_by_role('button',name='Bloqueio por inatividade').click()
  await mc.locator('[data-a=setIdle][data-i="1"]').click();assert await mc.locator('[data-a=setIdle][data-i="1"]').get_attribute('aria-checked')=='true'
  await page.clock.fast_forward('01:10');await gate.wait_for(state='visible');await unlock()
  await f.get_by_role('button',name='Definições',exact=True).click();await mc.get_by_role('button',name='Bloqueio por inatividade — 1 minuto').click()
  await mc.locator('[data-a=setIdle][data-i="0"]').click()
  await page.clock.fast_forward('30:00');assert await gate.is_hidden()
  print('sent:',sent,'errors:',errors);assert not errors,errors
  await browser.close()
asyncio.run(main())
