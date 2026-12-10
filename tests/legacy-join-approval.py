"""Guest approval flow. All external requests are intercepted; no real data is changed."""
import asyncio, base64, json, time
from pathlib import Path
from playwright.async_api import async_playwright

OUTPUT = Path('/tmp/browser/join-approval'); OUTPUT.mkdir(parents=True, exist_ok=True)
OWNER = '11111111-1111-4111-8111-111111111111'
GUEST = '33333333-3333-4333-8333-333333333333'
MINE = '22222222-2222-4222-8222-222222222222'
OTHER = '55555555-5555-4555-8555-555555555555'

def token():
    enc = lambda v: base64.urlsafe_b64encode(json.dumps(v).encode()).decode().rstrip('=')
    return enc({'alg': 'HS256', 'typ': 'JWT'}) + '.' + enc({'sub': OWNER, 'exp': int(time.time()) + 3600}) + '.simulation'

async def main():
    async with async_playwright() as p:
        browser = await p.chromium.launch(headless=True)
        context = await browser.new_context(viewport={'width': 379, 'height': 784})
        state = {'mine': [], 'asks': [{'user_id': GUEST, 'name': 'Ana', 'email': 'ana@example.invalid', 'status': 'pending', 'created_at': '2026-12-09T09:00:00Z'}], 'guest_member': False}
        decisions, errors = [], []

        async def mock(route):
            req, url = route.request, route.request.url
            single = 'object+json' in req.headers.get('accept', '')
            user = {'id': OWNER, 'email': 'owner@example.invalid', 'aud': 'authenticated', 'role': 'authenticated'}
            if '/auth/v1/token' in url: body = {'access_token': token(), 'refresh_token': 'simulation', 'token_type': 'bearer', 'expires_in': 3600, 'user': user}
            elif '/auth/v1/user' in url: body = user
            elif '/rpc/join_diary' in url:
                state['mine'] = [{'diary_id': OTHER, 'status': 'pending', 'created_at': '2026-12-09T09:00:00Z'}]; body = {'status': 'pending'}
            elif '/rpc/my_join_requests' in url: body = state['mine']
            elif '/rpc/cancel_join_request' in url: state['mine'] = []; body = None
            elif '/rpc/list_join_requests' in url: body = state['asks']
            elif '/rpc/decide_join_request' in url:
                d = json.loads(req.post_data); decisions.append(d['p_decision'])
                if d['p_decision'] == 'allow': state['asks'] = []; state['guest_member'] = True
                elif d['p_decision'] == 'refuse': state['asks'][0]['status'] = 'refused'
                else: state['asks'] = []
                body = None
            elif '/rest/v1/profiles' in url: body = {'name': 'Dono'} if single else [{'id': OWNER, 'name': 'Dono'}, {'id': GUEST, 'name': 'Ana'}]
            elif '/rest/v1/members' in url:
                if 'select=user_id' in url: body = [{'user_id': OWNER, 'role': 'dono'}] + ([{'user_id': GUEST, 'role': 'convidado'}] if state['guest_member'] else [])
                else:
                    m = [{'user_id': OWNER, 'role': 'dono', 'diaries': {'id': MINE, 'name': 'Diário Meu', 'key': 'KEY-TEST1234'}}]
                    body = m[0] if single else m
            elif '/rest/v1/' in url: body = []
            else: body = {}
            await route.fulfill(status=200, content_type='application/json', body=json.dumps(body))

        await context.route('https://*.supabase.co/**', mock)
        page = await context.new_page()
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.on('dialog', lambda d: d.accept())
        await page.goto('http://localhost:8080', wait_until='domcontentloaded')
        f = page.frame_locator('iframe')
        await f.get_by_role('button', name='Abrir o diário').click()
        await f.locator('#pinInput').fill('TEST1234'); await f.locator('#pinConfirm').fill('TEST1234'); await f.locator('#pinSubmit').click()
        await f.locator('#email').fill('owner@example.invalid'); await f.locator('#pass').fill('simulation-only'); await f.locator('#go').click()
        try:
            await f.locator('#v-home').wait_for(state='visible')
        except Exception:
            print('errors', errors, await f.locator('#msg').inner_text()); raise

        # Requester: the KEY creates a pending request and reveals no diary.
        await f.locator('#jk').fill('KEY-OTHER123'); await f.get_by_role('button', name='Entrar com KEY').click()
        await f.locator('#msgH').filter(has_text='A aguardar autorização').wait_for()
        await f.locator('#reqs').filter(has_text='Pedido enviado ao dono do diário').wait_for()
        assert await f.locator('#list .diary').count() == 1, 'pending request must not list a diary'
        await page.screenshot(path=str(OUTPUT / '1_pending.png'))
        await f.get_by_role('button', name='Cancelar pedido').click()
        await f.locator('#reqs .diary').wait_for(state='detached')

        # Owner: sees the notice, refuses, unblocks nothing by accident, then authorises a fresh request.
        await f.locator('#list .diary').get_by_role('button', name='Abrir').click()
        notice = f.locator('#joinReqs .joinreq')
        await notice.filter(has_text='Ana / ana@example.invalid').wait_for()
        await page.screenshot(path=str(OUTPUT / '2_owner_notice.png'))
        await notice.get_by_role('button', name='Recusar').click()
        await notice.wait_for(state='detached')
        await f.get_by_role('button', name='Definições', exact=True).click(); await f.locator('[data-a="settingsGuests"]').click()
        await f.locator('#mc').filter(has_text='Pedido recusado').wait_for()
        await page.screenshot(path=str(OUTPUT / '3_refused.png'))
        await f.get_by_role('button', name='Permitir novo pedido').click()
        await f.locator('#mc').filter(has_text='Pedido recusado').wait_for(state='detached')
        state['asks'] = [{'user_id': GUEST, 'name': 'Ana', 'email': 'ana@example.invalid', 'status': 'pending', 'created_at': '2026-12-09T09:05:00Z'}]
        await f.locator('[data-a="settingsBack"]').click(); await f.locator('[data-a="settingsGuests"]').click()
        await f.locator('#mc').get_by_role('button', name='Autorizar').click()
        await f.locator('#mc').get_by_role('button', name='Remover').wait_for()
        await page.screenshot(path=str(OUTPUT / '4_authorised.png'))
        assert decisions == ['refuse', 'forget', 'allow'], decisions
        assert not errors, errors
        print('ok', decisions)
        await browser.close()

asyncio.run(main())
