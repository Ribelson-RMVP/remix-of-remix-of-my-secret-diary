"""Files kept only in the cloud after freeing device space, upload limits by plan and storage packs.
All external requests are intercepted; no real data is changed."""
import asyncio, base64, json, time, uuid
from datetime import datetime, timezone
from pathlib import Path
from urllib.parse import parse_qs, urlparse
from playwright.async_api import async_playwright, expect

OUT = Path('/tmp/browser/device-media'); OUT.mkdir(parents=True, exist_ok=True)
UID = '11111111-1111-4111-8111-111111111111'
DID = '22222222-2222-4222-8222-222222222222'
PNG = base64.b64decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==')
expect.set_options(timeout=15_000)

def jwt():
    enc = lambda o: base64.urlsafe_b64encode(json.dumps(o).encode()).decode().rstrip('=')
    return enc({'alg': 'HS256', 'typ': 'JWT'}) + '.' + enc({'sub': UID, 'exp': int(time.time()) + 3600, 'role': 'authenticated'}) + '.simulation'

async def main():
    async with async_playwright() as p:
        browser = await p.chromium.launch(headless=True)
        context = await browser.new_context(viewport={'width': 474, 'height': 888})
        photo = {'path': DID + '/foto.png', 'name': 'foto.png', 'type': 'image/png', 'size': 2048}
        data = {t: [] for t in ['pages', 'chat_messages', 'reflexos', 'moments', 'page_reads', 'chat_seen']}
        data['chat_messages'].append({'id': str(uuid.uuid4()), 'diary_id': DID, 'author_id': UID, 'body': 'Olha esta fotografia', 'files': [photo], 'created_at': datetime.now(timezone.utc).isoformat()})
        downloads, dialogs, errors = [], [], []

        async def mock(route):
            req = route.request; url = req.url; q = parse_qs(urlparse(url).query)
            single = 'object+json' in req.headers.get('accept', '')
            user = {'id': UID, 'email': 'device@example.invalid', 'aud': 'authenticated', 'role': 'authenticated'}
            if '/storage/v1/object/sign/' in url and req.method == 'POST':
                body = {'signedURL': '/object/sign/' + url.split('/object/sign/')[1] + '?token=simulation'}
            elif '/storage/v1/object/sign/' in url:
                downloads.append(url)
                await route.fulfill(status=200, content_type='image/png', headers={'access-control-allow-origin': '*'}, body=PNG); return
            elif '/auth/v1/token' in url:
                body = {'access_token': jwt(), 'refresh_token': 'simulation', 'token_type': 'bearer', 'expires_in': 3600, 'user': user}
            elif '/auth/v1/' in url:
                body = user
            elif '/rest/v1/profiles' in url:
                body = {'name': 'Aparelho'} if single else [{'id': UID, 'name': 'Aparelho'}]
            elif '/rest/v1/members' in url:
                m = {'role': 'dono', 'user_id': UID, 'diaries': {'id': DID, 'name': 'Diário do aparelho', 'key': 'KEY-TEST1234'}}
                body = m if single else [m]
            elif '/rest/v1/' in url:
                table = url.split('/rest/v1/')[1].split('?')[0]; rows = data.setdefault(table, [])
                if req.method in ('POST', 'PATCH'):
                    body = []
                else:
                    off = int(q.get('offset', ['0'])[0]); found = rows[off:off + 1000]
                    body = (found[0] if found else None) if single else found
            else:
                body = {}
            await route.fulfill(status=200, content_type='application/json', body=json.dumps(body))

        await context.route('https://*.supabase.co/**', mock)
        await context.route('**/api/public/paypal/*', lambda route: route.fulfill(status=200, content_type='application/json', body=json.dumps(
            {'userId': UID, 'plan': 'free', 'extra': 0, 'until': None, 'packGb': 0, 'packUntil': None, 'orders': [], 'clientId': None, 'paymentsEnabled': False})))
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
            await f.locator('#email').fill('device@example.invalid'); await f.locator('#pass').fill('simulation-only'); await f.locator('#go').click()
            await f.locator('#list button').click()
            await expect(f.locator('#dtitle')).to_contain_text('Diário do aparelho')
            real = next(x for x in page.frames if '/legacy/' in x.url)
            await f.locator('[data-a="tab"][data-i="chat"]').click()
            row = f.locator('#l-chat .fr').filter(has_text='foto.png')
            label = row.locator('[data-offline-path]')

            # 1. As before: a received file is saved on the device by itself.
            await expect(label).to_have_text('• Disponível offline')
            assert len(downloads) == 1, downloads
            print('check 1 ok: received photo saved on the device automatically')

            # 2. Freeing space removes the device copy, keeps the file in the cloud and offers a manual download.
            await f.get_by_role('button', name='Definições', exact=True).click()
            await f.locator('#mc [data-a="settingsOffline"]').click()
            await expect(f.locator('#mc')).to_contain_text('1 ficheiro(s) guardado(s)')
            await expect(f.locator('#devAuto')).to_be_checked()
            await f.get_by_role('button', name='🧹 Libertar espaço neste aparelho').click()
            await expect(f.locator('#mc')).to_contain_text('0 ficheiro(s) guardado(s)')
            await expect(f.locator('#devAuto')).not_to_be_checked()
            assert any('continuam na nuvem' in d for d in dialogs), dialogs
            await page.screenshot(path=str(OUT / '1_freed.png'))
            await f.locator('#x').click()
            await expect(label).to_have_text('☁️ Baixar foto (2 KB)')
            await row.screenshot(path=str(OUT / '2_cloud_label.png'))
            print('check 2 ok: space freed, row shows the manual download label')

            # 3. Reloading the conversation does not download it again.
            await real.evaluate("load('chat_messages')")
            await expect(label).to_have_text('☁️ Baixar foto (2 KB)')
            assert len(downloads) == 1, downloads
            print('check 3 ok: nothing is downloaded again by itself')

            # 4. Tapping the row downloads that one file.
            await row.click()
            await expect(f.locator('#mc img')).to_be_visible()
            assert len(downloads) == 2, downloads
            await f.locator('#x').click()
            await expect(label).to_have_text('• Disponível offline')
            print('check 4 ok: one tap downloads the file on request')

            # 5. Free plan: a video over 50 MB is refused before sending; a small one and a photo stay.
            await real.evaluate("""()=>{act.pick('chat');const dt=new DataTransfer();
              dt.items.add(new File([new Uint8Array(51*1048576)],'grande.mp4',{type:'video/mp4'}));
              dt.items.add(new File([new Uint8Array(1024)],'curto.mp4',{type:'video/mp4'}));
              const i=document.getElementById('f-chat');i.files=dt.files;i.dispatchEvent(new Event('change'))}""")
            await expect(f.locator('#pv-chat')).to_contain_text('curto.mp4')
            await expect(f.locator('#pv-chat')).not_to_contain_text('grande.mp4')
            assert any('grande.mp4' in d and '50 MB' in d for d in dialogs), dialogs
            print('check 5 ok: 51 MB video refused on the free plan with the reason')

            # 6. Storage packs on the Plans screen, at the agreed prices.
            await f.get_by_role('button', name='Definições', exact=True).click()
            await f.locator('#mc').get_by_role('button', name='Planos Pro & Diários').click()
            L = f.locator('#plansLayer')
            await expect(L.get_by_role('heading', name='☁️ Mais espaço na nuvem')).to_be_visible()
            await expect(L.locator('#pl-buyStorage')).to_have_text('Comprar +5 GB — 2,50 € / mês')
            await L.get_by_role('radio', name='+10 GB').click()
            await expect(L.locator('#pl-buyStorage')).to_have_text('Comprar +10 GB — 5,00 € / mês')
            await L.get_by_role('radio', name='+20 GB').click()
            await expect(L.locator('#pl-buyStorage')).to_have_text('Comprar +20 GB — 10,00 € / mês')
            await expect(L.get_by_role('radio', name='Anual')).to_have_attribute('aria-checked', 'true')
            await L.locator('#pl-storageTitle').scroll_into_view_if_needed()
            await page.screenshot(path=str(OUT / '3_packs.png'))
            print('check 6 ok: storage packs listed with their prices')
            assert not errors, errors
        except Exception:
            print('FAILED'); print('dialogs:', dialogs); print('errors:', errors); print('downloads:', downloads)
            print(await f.locator('body').aria_snapshot())
            await page.screenshot(path=str(OUT / 'failure.png'))
            raise
        await browser.close()

asyncio.run(main())
