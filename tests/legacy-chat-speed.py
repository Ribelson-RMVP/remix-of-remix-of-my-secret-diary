"""Chat speed: messages are shown from the realtime event or the publish response, never by reloading the conversation,
and a text message never waits behind an upload or another send. All external requests are intercepted."""
import asyncio, base64, json, re, time, uuid
from datetime import datetime, timezone
from pathlib import Path
from urllib.parse import parse_qs, urlparse
from playwright.async_api import async_playwright, expect

OUT = Path('/tmp/browser/diary-chat-speed'); OUT.mkdir(parents=True, exist_ok=True)
UID = '11111111-1111-4111-8111-111111111111'
OTHER = '33333333-3333-4333-8333-333333333333'
DID = '22222222-2222-4222-8222-222222222222'
# Well under the 15 s periodic retry: a pass here means the message did not wait for it.
expect.set_options(timeout=6_000)

def jwt():
    enc = lambda o: base64.urlsafe_b64encode(json.dumps(o).encode()).decode().rstrip('=')
    return enc({'alg': 'HS256', 'typ': 'JWT'}) + '.' + enc({'sub': UID, 'exp': int(time.time()) + 3600, 'role': 'authenticated'}) + '.simulation'

async def main():
    async with async_playwright() as p:
        browser = await p.chromium.launch(headless=True)
        context = await browser.new_context(viewport={'width': 474, 'height': 888})
        data = {t: [] for t in ['pages', 'chat_messages', 'reflexos', 'moments', 'page_reads', 'chat_seen']}
        state = {'hold_upload': None, 'upload_entered': asyncio.Event(), 'hold_post': None, 'post_entered': asyncio.Event()}
        tus, dialogs, errors, chat_reads, sockets, bindings = {}, [], [], [], [], {}

        async def mock(route):
            req = route.request; url = req.url; q = parse_qs(urlparse(url).query)
            cors = {'access-control-allow-origin': '*', 'access-control-expose-headers': 'Location, Upload-Offset, Upload-Length, Tus-Resumable', 'tus-resumable': '1.0.0'}
            if '/storage/v1/upload/resumable' in url:
                if req.method == 'OPTIONS':
                    await route.fulfill(status=204, headers={**cors, 'access-control-allow-headers': '*', 'access-control-allow-methods': '*'}); return
                if req.method == 'POST':
                    key = str(uuid.uuid4()); tus[key] = {'size': int(req.headers.get('upload-length', '0')), 'offset': 0}
                    await route.fulfill(status=201, headers={**cors, 'location': url.split('?')[0] + '/' + key}); return
                item = tus.get(url.rstrip('/').split('/')[-1])
                if not item:
                    await route.fulfill(status=404, headers=cors); return
                if req.method == 'PATCH':
                    if state['hold_upload']:
                        state['upload_entered'].set(); await state['hold_upload'].wait()
                    item['offset'] += len(req.post_data_buffer or b'')
                await route.fulfill(status=204 if req.method == 'PATCH' else 200, headers={**cors, 'upload-offset': str(item['offset']), 'upload-length': str(item['size'])}); return
            single = 'object+json' in req.headers.get('accept', '')
            user = {'id': UID, 'email': 'speed@example.invalid', 'aud': 'authenticated', 'role': 'authenticated'}
            if '/auth/v1/token' in url:
                body = {'access_token': jwt(), 'refresh_token': 'simulation', 'token_type': 'bearer', 'expires_in': 3600, 'user': user}
            elif '/auth/v1/' in url:
                body = user
            elif '/rest/v1/profiles' in url:
                body = [{'id': UID, 'name': 'Eu'}, {'id': OTHER, 'name': 'Marta'}]
            elif '/rest/v1/members' in url:
                m = {'role': 'dono', 'user_id': UID, 'diaries': {'id': DID, 'name': 'Diário rápido', 'key': 'KEY-TEST1234'}}
                body = m if single else [m]
            elif '/rest/v1/' in url:
                table = url.split('/rest/v1/')[1].split('?')[0]; rows = data.setdefault(table, [])
                if req.method == 'POST':
                    new = req.post_data_json; new = new if isinstance(new, list) else [new]; added = []
                    if table == 'chat_messages' and state['hold_post']:
                        hold = state['hold_post']; state['hold_post'] = None; state['post_entered'].set(); await hold.wait()
                    for r in new:
                        if not any(x.get('id') == r.get('id') for x in rows):
                            row = {**r, 'created_at': datetime.now(timezone.utc).isoformat()}; rows.append(row); added.append(row)
                    body = added if 'return=representation' in req.headers.get('prefer', '') else []
                elif req.method == 'GET':
                    if table == 'chat_messages' and 'offset=' in url: chat_reads.append(url)  # full reloads only; the 4 s catch-up check is incremental
                    body = None if single and not rows else (rows[0] if single else rows)
                else:
                    body = []
            else:
                body = {}
            await route.fulfill(status=200, content_type='application/json', body=json.dumps(body))

        def on_socket(ws):
            sockets.append(ws)
            def on_message(raw):
                d = json.loads(raw)
                if d.get('event') == 'phx_join':
                    wanted = d['payload'].get('config', {}).get('postgres_changes', [])
                    bindings[d['topic']] = [{**b, 'id': i + 1} for i, b in enumerate(wanted)]
                    ws.send(json.dumps({'topic': d['topic'], 'event': 'phx_reply', 'ref': d['ref'], 'payload': {'status': 'ok', 'response': {'postgres_changes': bindings[d['topic']]}}}))
                elif d.get('ref'):
                    ws.send(json.dumps({'topic': d['topic'], 'event': 'phx_reply', 'ref': d['ref'], 'payload': {'status': 'ok', 'response': {}}}))
            ws.on_message(on_message)

        def push(table, kind, record=None, old=None):
            topic = next(t for t in bindings if DID in t)
            ids = [b['id'] for b in bindings[topic] if b['table'] == table]
            assert ids, bindings
            sockets[-1].send(json.dumps({'topic': topic, 'event': 'postgres_changes', 'ref': None, 'payload': {'ids': ids, 'data': {
                'schema': 'public', 'table': table, 'commit_timestamp': datetime.now(timezone.utc).isoformat(), 'type': kind,
                'columns': [], 'record': record or {}, 'old_record': old or {}, 'errors': None}}}))

        await context.route('https://*.supabase.co/**', mock)
        await context.route_web_socket(re.compile(r'wss://.*\.supabase\.co/.*'), on_socket)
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
            await f.locator('#email').fill('speed@example.invalid'); await f.locator('#pass').fill('simulation-only'); await f.locator('#go').click()
            await f.locator('#list button').click()
            await expect(f.locator('#dtitle')).to_contain_text('Diário rápido')
            real = next(x for x in page.frames if '/legacy/' in x.url)
            await f.locator('[data-a="tab"][data-i="chat"]').click()
            await real.wait_for_function("chan && chan.state === 'joined'")
            bubble = lambda text: f.locator('#l-chat .bub').filter(has_text=text)

            # 1. A message from someone else is shown from the realtime event itself.
            reads = len(chat_reads)
            incoming = {'id': str(uuid.uuid4()), 'diary_id': DID, 'author_id': OTHER, 'body': 'Olá do outro lado', 'files': [], 'created_at': datetime.now(timezone.utc).isoformat()}
            data['chat_messages'].append(incoming); push('chat_messages', 'INSERT', incoming)
            await expect(bubble('Olá do outro lado')).to_contain_text('Marta')
            assert len(chat_reads) == reads, chat_reads[reads:]
            print('check 1 ok: received message shown without reloading the conversation')

            # 2. A sent text is confirmed from the publish response.
            await f.locator('#cX').fill('Resposta imediata'); await f.locator('[data-a="sendChat"]').click()
            await expect(bubble('Resposta imediata')).to_contain_text('Enviada')
            assert len(chat_reads) == reads, chat_reads[reads:]
            await expect(bubble('Olá do outro lado')).to_be_visible()
            print('check 2 ok: sent message confirmed without reloading the conversation')

            # 3. A message deleted by someone else disappears from the event.
            push('chat_messages', 'DELETE', None, {'id': incoming['id']})
            await expect(bubble('Olá do outro lado')).to_have_count(0)
            assert len(chat_reads) == reads, chat_reads[reads:]
            print('check 3 ok: deleted message removed without reloading')

            # 4. A text sent while another is still being published goes out as soon as the first finishes.
            state['hold_post'] = asyncio.Event(); hold = state['hold_post']
            await f.locator('#cX').fill('Primeira seguida'); await f.locator('[data-a="sendChat"]').click()
            await asyncio.wait_for(state['post_entered'].wait(), 6)
            await f.locator('#cX').fill('Segunda seguida'); await f.locator('[data-a="sendChat"]').click()
            await expect(bubble('Segunda seguida')).to_contain_text('Pendente')
            hold.set()
            await expect(bubble('Primeira seguida')).to_contain_text('Enviada')
            await expect(bubble('Segunda seguida')).to_contain_text('Enviada')
            print('check 4 ok: back-to-back messages do not wait for the periodic retry')

            # 5. A text never waits behind a file that is still uploading.
            state['hold_upload'] = asyncio.Event()
            async with page.expect_file_chooser() as fc:
                await f.locator('[data-a="pick"][data-i="chat"]').click()
            await (await fc.value).set_files({'name': 'video.mp4', 'mimeType': 'video/mp4', 'buffer': b'v' * 4000})
            await expect(f.locator('#pv-chat')).to_contain_text('video.mp4')
            await f.locator('#cX').fill('Com vídeo'); await f.locator('[data-a="sendChat"]').click()
            await asyncio.wait_for(state['upload_entered'].wait(), 6)
            await f.locator('#cX').fill('Texto durante o envio'); await f.locator('[data-a="sendChat"]').click()
            await expect(bubble('Texto durante o envio')).to_contain_text('Enviada')
            await expect(bubble('Com vídeo')).to_contain_text('Pendente')
            await page.screenshot(path=str(OUT / 'during-upload.png'))
            hold = state['hold_upload']; state['hold_upload'] = None; hold.set()
            await expect(bubble('Com vídeo')).to_contain_text('Enviada')
            await expect(bubble('Com vídeo').locator('.fr')).to_contain_text('video.mp4')
            print('check 5 ok: text published while a file was still uploading')

            # 6. A message whose realtime event never arrives still shows up from the 4 s catch-up check.
            lost = {'id': str(uuid.uuid4()), 'diary_id': DID, 'author_id': OTHER, 'body': 'Sem evento em tempo real', 'files': [], 'created_at': datetime.now(timezone.utc).isoformat()}
            data['chat_messages'].append(lost)
            await expect(bubble('Sem evento em tempo real')).to_contain_text('Marta')
            print('check 6 ok: missed realtime message shown by the catch-up check')
            assert not dialogs, dialogs
            assert not errors, errors
        except Exception:
            print('FAILED'); print('dialogs:', dialogs); print('errors:', errors); print('bindings:', bindings)
            print(await f.locator('body').aria_snapshot())
            await page.screenshot(path=str(OUT / 'failure.png'))
            raise
        await browser.close()

asyncio.run(main())
