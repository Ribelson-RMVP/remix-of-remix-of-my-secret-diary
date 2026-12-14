- PayPal orders are durable and account-bound; only verified server captures apply entitlements atomically, so retries cannot grant duplicate or unpaid access.
- Import the shared legacy payment-config switch for server and browser payment gates; why: pausing checkout must also block direct captures without removing existing entitlements.
- Import the browser-safe legacy pricing module for server quotes, so checkout and the displayed amounts share one source.- B2 attachments: server-signed URLs via /api/public/storage/b2 (membership-checked), saved with a `b2:` path prefix; old paths stay in Supabase; why: no key exposure, no migration.

- B2 uploads reserve the declared size in user_storage_ledger (diary owner pool) and sign Content-Length; deletes subtract HEAD sizes; why: quota enforced server-side, never on text.
- Master admin: /api/public/admin requires both a current confirmed master account and a 30-min HMAC token for every privileged action; tokens stay in memory and are cleared on lock/leave; why: a token alone must not authorize another or signed-out account. Promo redemption uses redeem_promo only.
- Storage packs are a paypal_orders kind applied by apply_paypal_capture; quota adds them through addedBytes only while active; why: one paid path, expiry needs no job.

- Diary deletion cleanup runs on the server (purge removes B2 and older Supabase attachments with the service key after the diary row is gone); the admin 'recalcStorage' rebuilds user_storage_ledger from the bucket and removes files of deleted diaries; why: the browser loses storage access once the diary is deleted.
- Native apps reach /api/public through window.MSD_API_BASE (from native-api.json, injected by prepare-native.mjs, build fails if empty) and native-cors.ts allows only local app origins; why: APK/EXE have no server of their own, and bearer tokens make CORS safe.
- Legal page texts (contact email, merchant) live in legal.ts; legacy links prefix window.MSD_API_BASE; why: one place to edit, native apps open the web pages.
