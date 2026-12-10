"""Sending and receiving files, mainly in the chat. All external requests are intercepted; no real data is changed."""
import asyncio, base64, json, time, uuid
from datetime import datetime, timedelta, timezone
from pathlib import Path
from urllib.parse import parse_qs, urlparse
from playwright.async_api import async_playwright, expect

OUT = Path('/tmp/browser/diary-upload'); OUT.mkdir(parents=True, exist_ok=True)
UID = '11111111-1111-4111-8111-111111111111'
DID = '22222222-2222-4222-8222-222222222222'
expect.set_options(timeout=15_000)

def jwt():
    enc = lambda o: base64.urlsafe_b64encode(json.dumps(o).encode()).decode().rstrip('=')
    return enc({'alg': 'HS256', 'typ': 'JWT'}) + '.' + enc({'sub': UID, 'exp': int(time.time()) + 3600, 'role': 'authenticated'}) + '.simulation'

async def main():
    async with async_playwright() as p:
        browser = await p.chromium.launch(headless=True)
        context = await browser.new_context(viewport={'width': 474, 'height': 888})
        now = datetime.now(timezone.utc)
        data = {t: [] for t in ['pages', 'chat_messages', 'reflexos', 'moments', 'page_reads', 'chat_seen']}
        # A long conversation: more rows than the service returns in one request.
        for i in range(1200):
            data['chat_messages'].append({'id': str(uuid.uuid4()), 'diary_id': DID, 'author_id': UID, 'body': 'antiga %d' % i, 'files': [],
                                          'created_at': (now - timedelta(days=3, seconds=1200 - i)).isoformat()})
        state = {'limit': 1_000_000, 'allow_update': True, 'hold': None}
        tus, dialogs, errors, auth_headers = {}, [], [], []

        async def mock(route):
            req = route.request; url = req.url; q = parse_qs(urlparse(url).query)
            cors = {'access-control-allow-origin': '*', 'access-control-expose-headers': 'Location, Upload-Offset, Upload-Length, Tus-Resumable', 'tus-resumable': '1.0.0'}
            if '/storage/v1/upload/resumable' in url:
                if req.method == 'OPTIONS':
                    await route.fulfill(status=204, headers={**cors, 'access-control-allow-headers': '*', 'access-control-allow-methods': '*'}); return
                auth_headers.append(req.headers.get('authorization', ''))
                if req.method == 'POST':
                    size = int(req.headers.get('upload-length', '0'))
                    if size > state['limit']:
                        await route.fulfill(status=413, headers=cors, body='Maximum size exceeded'); return
                    key = str(uuid.uuid4()); tus[key] = {'size': size, 'offset': 0}
                    await route.fulfill(status=201, headers={**cors, 'location': url.split('?')[0] + '/' + key}); return
                key = url.rstrip('/').split('/')[-1]; item = tus.get(key)
                if not item:
                    await route.fulfill(status=404, headers=cors); return
                if req.method == 'PATCH':
                    if state['hold']:
                        state['entered'].set(); await state['hold'].wait()
                    item['offset'] += len(req.post_data_buffer or b'')
                await route.fulfill(status=204 if req.method == 'PATCH' else 200, headers={**cors, 'upload-offset': str(item['offset']), 'upload-length': str(item['size'])}); return
            single = 'object+json' in req.headers.get('accept', '')
            user = {'id': UID, 'email': 'upload@example.invalid', 'aud': 'authenticated', 'role': 'authenticated'}
            if '/auth/v1/token' in url:
                body = {'access_token': jwt(), 'refresh_token': 'simulation', 'token_type': 'bearer', 'expires_in': 3600, 'user': user}
            elif '/auth/v1/' in url:
                body = user
            elif '/rest/v1/profiles' in url:
                body = {'name': 'Envio'} if single else [{'id': UID, 'name': 'Envio'}]
            elif '/rest/v1/members' in url:
                m = {'role': 'dono', 'user_id': UID, 'diaries': {'id': DID, 'name': 'Diário de envio', 'key': 'KEY-TEST1234'}}
                body = m if single else [m]
            elif '/rest/v1/' in url:
                table = url.split('/rest/v1/')[1].split('?')[0]; rows = data.setdefault(table, [])
                rid = q.get('id', [''])[0].removeprefix('eq.')
                if req.method == 'POST':
                    new = req.post_data_json; new = new if isinstance(new, list) else [new]
                    for r in new:
                        if not any(x.get('id') == r.get('id') for x in rows):
                            rows.append({**r, 'created_at': datetime.now(timezone.utc).isoformat(), 'num': len(rows) + 1})
                    body = []
                elif req.method == 'PATCH':
                    if state['allow_update']:
                        for x in rows:
                            if x.get('id') == rid: x.update(req.post_data_json)
                    body = []
                else:
                    found = [x for x in rows if not rid or x.get('id') == rid]
                    desc = 'desc' in q.get('order', [''])[0]
                    if table == 'chat_messages': found = sorted(found, key=lambda x: x['created_at'], reverse=desc)
                    off = int(q.get('offset', ['0'])[0]); lim = min(int(q.get('limit', ['1000'])[0]), 1000)
                    found = found[off:off + lim]
                    body = (found[0] if found else None) if single else found
            else:
                body = {}
            await route.fulfill(status=200, content_type='application/json', body=json.dumps(body))

        await context.route('https://*.supabase.co/**', mock)
        page = await context.new_page()
        page.on('pageerror', lambda e: errors.append(str(e)))
        async def on_dialog(d):
            dialogs.append(d.message); await d.accept()
        page.on('dialog', on_dialog)
        f = page.frame_locator('iframe')
        try:
            await page.goto('http://localhost:8080', wait_until='domcontentloaded')
            await f.get_by_role('button', name='Abrir o diário').click()
            await f.locator('#pinInput').fill('TEST1234'); await f.locator('#pinConfirm').fill('TEST1234'); await f.locator('#pinSubmit').click()
            await f.locator('#email').fill('upload@example.invalid'); await f.locator('#pass').fill('simulation-only'); await f.locator('#go').click()
            await f.locator('#list button').click()
            await expect(f.locator('#dtitle')).to_contain_text('Diário de envio')
            real = next(x for x in page.frames if '/legacy/' in x.url)
            async def pick(name, mime, content):
                async with page.expect_file_chooser() as fc:
                    await f.locator('[data-a="pick"][data-i="chat"]').click()
                await (await fc.value).set_files({'name': name, 'mimeType': mime, 'buffer': content})
                await expect(f.locator('#pv-chat')).to_contain_text(name)
            await f.locator('[data-a="tab"][data-i="chat"]').click()

            # 1. Android hides the page behind the file picker, which locks the app: the chosen file must survive.
            async with page.expect_file_chooser() as chooser:
                await f.locator('[data-a="pick"][data-i="chat"]').click()
            await real.evaluate('lockApp()')
            await (await chooser.value).set_files({'name': 'relatorio.docx', 'mimeType': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'buffer': b'documento' * 500})
            await f.locator('#pinInput').fill('TEST1234'); await f.locator('#pinSubmit').click()
            await expect(f.locator('#pv-chat')).to_contain_text('relatorio.docx')
            print('check 1 ok: file chosen while the app locked is kept')

            # 2. Text and document arrive together, in a conversation longer than one request returns.
            await f.locator('#cX').fill('Segue o documento')
            await f.locator('[data-a="sendChat"]').click()
            sent = f.locator('#l-chat .bub').filter(has_text='Segue o documento')
            await expect(sent.locator('.fr')).to_contain_text('relatorio.docx')
            await expect(sent).to_contain_text('Enviada')
            row = next(x for x in data['chat_messages'] if x.get('body') == 'Segue o documento')
            assert len(row['files']) == 1 and row['files'][0]['name'] == 'relatorio.docx', row
            assert auth_headers and all(h == 'Bearer ' + h.split(' ')[-1] and ',' not in h for h in auth_headers), auth_headers[:3]
            await page.screenshot(path=str(OUT / '1_sent.png'))
            print('check 2 ok: message with document shown in a 1200-message chat; one clean authorization per request')

            # 3. A refused file is reported once, does not block later sends, and can be retried.
            state['limit'] = 1000
            await pick('grande.pdf', 'application/pdf', b'x' * 5000)
            await f.locator('#cX').fill('Ficheiro grande'); await f.locator('[data-a="sendChat"]').click()
            await expect(f.locator('#uploadQueue')).to_contain_text('maior do que o limite')
            await f.locator('#cX').fill('Mensagem seguinte'); await f.locator('[data-a="sendChat"]').click()
            await expect(f.locator('#l-chat .bub').filter(has_text='Mensagem seguinte')).to_contain_text('Enviada')
            await real.evaluate('flush()'); await real.evaluate('flush()')
            refused = [d for d in dialogs if 'Não foi possível enviar' in d]
            assert len(refused) == 1 and 'grande.pdf' in refused[0], dialogs
            await expect(f.locator('#l-chat .bub').filter(has_text='Ficheiro grande')).to_contain_text('Não enviada')
            await page.screenshot(path=str(OUT / '2_refused.png'))
            state['limit'] = 1_000_000
            await f.locator('#uploadQueue').get_by_role('button', name='Tentar de novo').click()
            await expect(f.locator('#l-chat .bub').filter(has_text='Ficheiro grande').locator('.fr')).to_contain_text('grande.pdf')
            await expect(f.locator('#uploadQueue')).to_be_hidden()
            print('check 3 ok: refused file warned once, queue not blocked, retry sends it')

            # 4. A message published earlier without its attachments, where the service ignores the change: files are not lost.
            old = str(uuid.uuid4()); state['allow_update'] = False
            data['chat_messages'].append({'id': old, 'diary_id': DID, 'author_id': UID, 'body': 'Texto já publicado', 'files': [], 'created_at': datetime.now(timezone.utc).isoformat()})
            await real.evaluate("""async id=>{await obPut({userId:accountId(),id,diary:D.id,table:'chat_messages',row:{body:'Texto já publicado'},files:[new File(['pdf'],'antigo.pdf',{type:'application/pdf'})],ts:Date.now()});await flush()}""", old)
            await expect(f.locator('#l-chat .bub .fr').filter(has_text='antigo.pdf')).to_be_visible()
            print('check 4 ok: attachments of an already published message are still delivered')

            # 5. Leaving the diary during an upload is silent and the send is kept.
            state['allow_update'] = True; state['hold'] = asyncio.Event(); state['entered'] = asyncio.Event()
            await pick('emcurso.txt', 'text/plain', b'y' * 2000)
            await f.locator('[data-a="sendChat"]').click()
            await asyncio.wait_for(state['entered'].wait(), 10)
            before = len(dialogs)
            await f.get_by_role('button', name='Voltar', exact=True).click()
            await expect(f.locator('#v-home')).to_be_visible()
            hold = state['hold']; state['hold'] = None; hold.set()
            await real.wait_for_function('!flushing')
            assert len(dialogs) == before, dialogs[before:]
            assert await real.evaluate("(async()=>(await obAll()).length)()") == 1
            print('check 5 ok: leaving mid-upload shows no warning and keeps the send')
            assert not errors, errors
        except Exception:
            print('FAILED'); print('dialogs:', dialogs); print('errors:', errors)
            print(await f.locator('body').aria_snapshot())
            await page.screenshot(path=str(OUT / 'failure.png'))
            raise
        await browser.close()

asyncio.run(main())
