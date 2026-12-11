import { cp, mkdir, readFile, writeFile, rm } from 'node:fs/promises';

// Package the imported, browser-only app, not the SSR server output.
await rm('native-dist', { recursive: true, force: true });
await mkdir('native-dist', { recursive: true });
await cp('public/legacy', 'native-dist/legacy', { recursive: true });
// Android and desktop builds call the published web server for admin, storage, promo and payments.
const apiBase = (process.env.MSD_API_BASE || JSON.parse(await readFile('native-api.json', 'utf8')).apiBase || '').replace(/\/+$/, '');
if (!/^https:\/\/[^/]+$/.test(apiBase)) {
  console.error('native-api.json needs "apiBase": the published https address of the app (e.g. https://my-app.lovable.app).');
  process.exit(1);
}
const html = (await readFile('public/legacy/index.html', 'utf8')).replace('<head>', `<head><script>window.MSD_API_BASE=${JSON.stringify(apiBase)}</script>`);
await writeFile('native-dist/index.html', html.replaceAll('src="vendor/', 'src="legacy/vendor/').replaceAll('href="vendor/', 'href="legacy/vendor/').replaceAll('src="book/', 'src="legacy/book/').replaceAll('src="plans/', 'src="legacy/plans/').replaceAll('src="extras/', 'src="legacy/extras/'));
console.log('Local Android assets ready in native-dist.');