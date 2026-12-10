import asyncio,json,base64,time,zipfile,sys
from pathlib import Path
from xml.dom import minidom
from playwright.async_api import async_playwright
# Network-isolated check of the Memory Book: never authenticates against or writes to the real project.
ROOT=Path('/tmp/browser/book');ROOT.mkdir(parents=True,exist_ok=True)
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
  context=await browser.new_context(accept_downloads=True,viewport={'width':900,'height':1500})
  errors=[]
  async def mock(route):
   req=route.request;url=req.url;single='application/vnd.pgrst.object+json' in req.headers.get('accept','')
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
  await f.locator('#list button').click();await f.locator('#dtitle').filter(has_text='Diário de auditoria').wait_for()
  await f.locator('#l-diario .paper').filter(has_text='Verão').wait_for()
  fr=next(x for x in page.frames if '/legacy/' in x.url)
  # One photo is saved on the device; the other is not and cannot be downloaded.
  await fr.evaluate('''async path=>{const c=document.createElement('canvas');c.width=640;c.height=420;const g=c.getContext('2d');g.fillStyle='#2b6cb0';g.fillRect(0,0,640,420);g.fillStyle='#f6c453';g.beginPath();g.arc(320,210,90,0,7);g.fill();const blob=await new Promise(r=>c.toBlob(r,'image/jpeg',.9));await idbPut({k:offlineKey(path),blob,name:'praia.jpg',type:'image/jpeg'})}''',PHOTO['path'])
  # Both entry points open the same screen.
  await f.get_by_role('button',name='Definições',exact=True).click()
  await f.get_by_role('button',name='Livro de Memórias').click();await f.locator('#bk-author').wait_for()
  await f.locator('#x').click()
  await f.locator('[data-a="tab"][data-i="momentos"]').click()
  await f.get_by_role('button',name='Criar Livro de Memórias').click();await f.locator('#bk-author').wait_for()
  summary=await f.locator('#bk-sum').inner_text();print('summary:',summary)
  assert summary.startswith('4 memórias · 3 fotografia(s)'),summary
  assert await f.locator('#bk-author').input_value()=='Auditoria'
  assert 'Guardado sob chave' in await f.locator('#bk-back').inner_html()
  assert 'Diário de auditoria' in await f.locator('#bk-front').inner_html()
  await f.locator('#mc').screenshot(path=str(ROOT/'screen.png'))
  # Period and content filters.
  await f.locator('#bk-period').select_option('year');await f.locator('#bk-year').select_option('2025')
  assert (await f.locator('#bk-sum').inner_text()).startswith('1 memória ·')
  await f.locator('#bk-period').select_option('range');await f.locator('#bk-from').fill('2026-07-01');await f.locator('#bk-to').fill('2026-07-31')
  assert (await f.locator('#bk-sum').inner_text()).startswith('2 memórias')
  await f.locator('#bk-pages').uncheck();assert (await f.locator('#bk-sum').inner_text()).startswith('1 memória')
  await f.locator('#bk-reflexos').uncheck();assert 'Sem memórias' in await f.locator('#bk-sum').inner_text()
  assert await f.locator('#bk-pdf').is_disabled() and await f.locator('#bk-docx').is_disabled()
  await f.locator('#bk-pages').check();await f.locator('#bk-reflexos').check();await f.locator('#bk-period').select_option('all')
  # Own photograph as the front cover, then back to the automatic one.
  png=base64.b64decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==')
  async with page.expect_file_chooser() as fc:await f.locator('[data-a="bookPick"][data-i="front"]').click()
  await (await fc.value).set_files({'name':'capa.png','mimeType':'image/png','buffer':png})
  await f.locator('#bk-clearFront').wait_for(state='visible');assert '<image' in await f.locator('#bk-front').inner_html()
  await f.locator('#bk-clearFront').click();assert '<image' not in await f.locator('#bk-front').inner_html()
  await f.locator('#bk-author').fill('Ana & Rui')
  # Word file.
  async with page.expect_download() as dl:await f.locator('#bk-docx').click()
  d=await dl.value;docx=ROOT/d.suggested_filename;await d.save_as(str(docx));print('docx:',d.suggested_filename,docx.stat().st_size)
  await f.locator('#bk-status').filter(has_text='Livro Word descarregado').wait_for()
  status=await f.locator('#bk-status').inner_text();print('status:',status);assert '1 fotografia(s) não estão guardadas' in status
  z=zipfile.ZipFile(docx);names=z.namelist();assert z.testzip() is None
  for n in names:
   if n.endswith('.xml') or n.endswith('.rels'):minidom.parseString(z.read(n))
  doc=z.read('word/document.xml').decode()
  for t in ['Primeiro dia &amp; &lt;início&gt;','Ana &amp; Rui','Índice','Reflexo 1 — Sobre o tempo','O tempo passa devagar.','Pôr do sol','w:dropCap']:assert t in doc,t
  # Covers carry no running title or page number.
  assert doc.count('r:id="rIdHdr0"')==2 and doc.count('r:id="rIdHdr"')==1
  assert '<w:t' not in z.read('word/header0.xml').decode()+z.read('word/footer0.xml').decode()
  images=[n for n in names if n.startswith('word/media/img')];print('images:',images);assert len(images)==4
  assert all(z.read(n)[:2]==b'\xff\xd8' for n in images)
  # PDF: the print window is opened with the finished book.
  await fr.evaluate("window.__printed=0;const o=HTMLIFrameElement.prototype;Object.defineProperty(o,'__hook',{value:1});new MutationObserver(m=>m.forEach(x=>x.addedNodes.forEach(n=>{if(n.tagName==='IFRAME')n.addEventListener('load',()=>{})}))).observe(document.body,{childList:true})")
  await fr.evaluate("(()=>{const add=document.body.appendChild.bind(document.body);document.body.appendChild=n=>{const r=add(n);if(n.tagName==='IFRAME'&&n.contentWindow)n.contentWindow.print=()=>{window.__printed++;window.__bookHtml=n.contentDocument.documentElement.outerHTML};return r}})()")
  await f.locator('#bk-pdf').click();await f.locator('#bk-status').filter(has_text='Livro pronto para guardar em PDF').wait_for()
  assert await fr.evaluate('window.__printed')==1
  html=await fr.evaluate('window.__bookHtml');(ROOT/'book.html').write_text('<!doctype html>'+html)
  for t in ['Primeiro dia &amp; &lt;início&gt;','Ana &amp; Rui','Índice','class="dc"','<blockquote>','<figcaption>praia</figcaption>']:assert t in html,t
  pdfpage=await context.new_page();await pdfpage.set_content('<!doctype html>'+html.replace('href="http','href="http'),wait_until='load');await pdfpage.wait_for_timeout(800)
  await pdfpage.pdf(path=str(ROOT/'book.pdf'),prefer_css_page_size=True,print_background=True)
  print('pdf bytes:',(ROOT/'book.pdf').stat().st_size,'errors:',errors);assert not errors
  await browser.close()
asyncio.run(main())
