"""Admin UI regression audit with isolated auth and data; never writes to Supabase."""
import asyncio
import base64
import json
import time
from pathlib import Path
from playwright.async_api import async_playwright

OUT = Path('/tmp/browser/admin-audit')
OUT.mkdir(parents=True, exist_ok=True)
UID = '11111111-1111-4111-8111-111111111111'
DID = '22222222-2222-4222-8222-222222222222'
FID = '33333333-3333-4333-8333-333333333333'

def jwt():
    def encode(value):
        return base64.urlsafe_b64encode(json.dumps(value).encode()).decode().rstrip('=')
    return encode({'alg': 'HS256', 'typ': 'JWT'}) + '.' + encode({'sub': UID, 'exp': int(time.time()) + 3600, 'role': 'authenticated'}) + '.simulation'

async def main():
    feedback = {'id': FID, 'user_id': UID, 'user_email': 'reader@example.invalid', 'category': 'suggestion', 'message': 'Gostava de mais opções de leitura.', 'status': 'pending', 'created_at': '2026-12-10T06:00:00Z', 'admin_reply': None, 'replied_at': None}
    async with async_playwright() as p:
        browser = await p.chromium.launch(headless=True)
        for mobile in (False, True):
            for master in (True, False):
                options = {'viewport': {'width': 390, 'height': 844}} if mobile else {}
                context = await browser.new_context(**options)
                errors, actions = [], []
                login_started, release_login = asyncio.Event(), asyncio.Event()
                delay_login = False
                async def mock_admin(route):
                    body = route.request.post_data_json
                    action = body['action']
                    actions.append(action)
                    status = 200
                    if action == 'whoami': result = {'admin': master}
                    elif action == 'login':
                        if delay_login:
                            login_started.set()
                            await release_login.wait()
                        if body['password'] != 'isolated-master':
                            status, result = 403, {'error': 'Palavra-passe master incorreta.'}
                        else: result = {'token': 'isolated-ticket', 'expiresAt': int(time.time() * 1000) + 1800000}
                    elif action == 'overview': result = {'users': 2, 'pro': 1, 'free': 1, 'diaries': 1, 'bytes': 1024, 'monthlyCents': 200, 'yearlyCents': 2400, 'pendingFeedbacks': 1}
                    elif action == 'users': result = {'more': False, 'users': [{'id': UID, 'email': 'reader@example.invalid', 'plan': 'free', 'diaries': 1, 'diaryLimit': 1, 'bytes': 1024, 'quota': 524288000, 'suspended': False}]}
                    elif action == 'promos': result = {'promos': []}
                    elif action == 'feedbacks': result = {'feedbacks': [feedback]}
                    elif action == 'replyFeedback':
                        feedback.update(admin_reply=body['reply'], replied_at='2026-12-10T06:30:00Z', status='resolved')
                        result = {'ok': True}
                    elif action == 'system': result = {'storage': {'configured': True, 'reachable': True}, 'payments': {'enabled': False, 'configured': False}, 'sessionMinutes': 30, 'plans': {'freeDiaries': 1, 'proDiaries': 10, 'extraCents': 200, 'freeBytes': 524288000, 'proBytes': 10737418240, 'freeVideoBytes': 52428800, 'proVideoBytes': 314572800, 'subscriptions': [{'label': 'Mensal', 'cents': 200}], 'packs': [{'gb': 20, 'cents': 200}]}}
                    else: raise AssertionError('Unexpected admin action ' + action)
                    await route.fulfill(status=status, content_type='application/json', body=json.dumps(result))
                async def mock_supabase(route):
                    req, url = route.request, route.request.url
                    user = {'id': UID, 'email': 'master@example.invalid' if master else 'reader@example.invalid', 'aud': 'authenticated', 'role': 'authenticated', 'email_confirmed_at': '2026-01-01T00:00:00Z', 'user_metadata': {'name': 'Auditoria'}}
                    if '/auth/v1/token' in url: result = {'access_token': jwt(), 'token_type': 'bearer', 'expires_in': 3600, 'refresh_token': 'simulation', 'user': user}
                    elif '/auth/v1/user' in url: result = user
                    elif '/rest/v1/profiles' in url: result = {'name': 'Auditoria'} if 'object+json' in req.headers.get('accept', '') else [{'id': UID, 'name': 'Auditoria'}]
                    elif '/rest/v1/members' in url:
                        member = {'role': 'dono', 'user_id': UID, 'diaries': {'id': DID, 'name': 'Diário de auditoria', 'key': 'KEY-TEST1234'}}
                        result = member if 'object+json' in req.headers.get('accept', '') else [member]
                    elif '/rest/v1/feedbacks' in url:
                        if req.method == 'HEAD':
                            await route.fulfill(status=200, headers={'content-type': 'application/json', 'access-control-expose-headers': 'content-range', 'content-range': '0-0/1' if feedback['admin_reply'] else '*/0'}); return
                        result = [feedback]
                    elif '/rest/v1/plan_entitlements' in url: result = None if 'object+json' in req.headers.get('accept', '') else []
                    else: result = []
                    await route.fulfill(status=200, content_type='application/json', body=json.dumps(result))
                await context.route('https://*.supabase.co/**', mock_supabase)
                await context.route('**/api/public/admin', mock_admin)
                await context.route('**/api/public/paypal/state', lambda route: route.fulfill(status=200, content_type='application/json', body=json.dumps({'userId': UID, 'plan': 'free', 'extra': 0, 'orders': [], 'paymentsEnabled': False})))
                page = await context.new_page()
                page.on('pageerror', lambda e: errors.append(str(e)))
                page.on('dialog', lambda d: d.accept())
                await page.goto('http://localhost:8080', wait_until='domcontentloaded')
                f = page.frame_locator('iframe')
                await f.get_by_role('button', name='Abrir o diário', exact=True).click()
                await f.locator('#pinInput').fill('TEST1234')
                await f.locator('#pinConfirm').fill('TEST1234')
                await f.locator('#pinSubmit').click()
                await f.locator('#email').fill('master@example.invalid' if master else 'reader@example.invalid')
                await f.locator('#pass').fill('simulation-only')
                await f.locator('#go').click()
                if master:
                    await f.locator('#admLogin').wait_for(state='visible')
                    assert await f.locator('#v-home').is_hidden()
                    assert 'overview' not in actions
                    await f.get_by_label('Palavra-passe master', exact=True).fill('wrong')
                    await f.get_by_role('button', name='Abrir o painel', exact=True).click()
                    await f.locator('#admMsg').filter(has_text='incorreta').wait_for()
                    assert 'overview' not in actions
                    await f.get_by_label('Palavra-passe master', exact=True).fill('isolated-master')
                    await f.get_by_role('button', name='Abrir o painel', exact=True).click()
                    await f.locator('#admMain h2').filter(has_text='Resumo').wait_for()
                    for tab, label in [('users', 'Utilizadores'), ('promos', 'Códigos'), ('feedbacks', 'Feedbacks'), ('system', 'Sistema')]:
                        await f.locator('#admNav [data-i="' + tab + '"]').click()
                        await f.locator('#admMain h2').filter(has_text=label).wait_for()
                    await page.screenshot(path=str(OUT / ('mobile' if mobile else 'desktop') / 'system.png'))
                    await f.locator('#admNav [data-i="feedbacks"]').click()
                    await f.get_by_label('Resposta para reader@example.invalid', exact=True).fill('Obrigado! Vamos analisar a sugestão.')
                    await f.locator('.adm-reply button').click()
                    await f.locator('.fb-reply').filter(has_text='Obrigado! Vamos analisar a sugestão.').wait_for()
                    await page.screenshot(path=str(OUT / ('mobile' if mobile else 'desktop') / 'reply.png'))
                    await f.get_by_role('button', name='Trancar o painel', exact=True).click()
                    await f.locator('#admLogin').wait_for(state='visible')
                    assert await f.locator('#admMain h2').count() == 0
                    delay_login = True
                    await f.get_by_label('Palavra-passe master', exact=True).fill('isolated-master')
                    await f.get_by_role('button', name='Abrir o painel', exact=True).click()
                    await login_started.wait()
                    await f.get_by_role('button', name='Trancar o painel', exact=True).click()
                    release_login.set()
                    await page.wait_for_timeout(250)
                    assert await f.locator('#admLogin').is_visible(), 'Late login unlocked the panel'
                    assert await f.locator('#admMain h2').count() == 0
                    print('admin:', 'mobile' if mobile else 'desktop', 'five tabs, master gate, reply and lock race passed')
                else:
                    await f.locator('#list button').click()
                    await f.locator('#dtitle').filter(has_text='Diário de auditoria').wait_for()
                    await f.get_by_role('button', name='Definições', exact=True).click()
                    assert await f.locator('#mc [data-a="adminPanel"]').count() == 0
                    await page.screenshot(path=str(OUT / 'reader-settings.png'))
                    await f.locator('#fbNew').filter(has_text='resposta nova').wait_for()
                    await f.locator('[data-a="settingsFeedback"]').click()
                    await f.locator('#fbMine .fb-reply').filter(has_text='Obrigado! Vamos analisar a sugestão.').wait_for()
                    await page.screenshot(path=str(OUT / ('mobile' if mobile else 'desktop') / 'reader.png'))
                    print('reader:', 'mobile' if mobile else 'desktop', 'no admin button, new reply and readback passed')
                frame = next(x for x in page.frames if '/legacy/' in x.url)
                assert await frame.evaluate('document.documentElement.scrollWidth <= innerWidth'), 'Horizontal overflow'
                assert not errors, errors
                await context.close()
        await browser.close()

asyncio.run(main())
