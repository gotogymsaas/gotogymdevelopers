// Temporary startup preload: read-only diagnostics, never log credentials or user data.
'use strict';
const { createRequire } = require('node:module');
const { dirname, resolve } = require('node:path');
const appRequire = createRequire(resolve(dirname(process.argv[1]), '../package.json'));
const report = (step, details) => console.log('GTG_IDENTITY_DIAG ' + JSON.stringify({ step, ...details }));
const resolved = (name) => {
  const v = process.env[name] || '';
  return Boolean(v) && !v.startsWith('@Microsoft.KeyVault');
};
const safeCode = (err) => {
  const c = err?.code || err?.cause?.code;
  return typeof c === 'string' && /^[A-Z0-9_]{2,50}$/.test(c) ? c : 'UNCLASSIFIED';
};
const secureUrl = (v) => {
  const u = new URL(v || '');
  return u.protocol === 'https:' && !u.username && !u.password && !u.hash;
};
async function run() {
  const keys = ['OIDC_CLIENT_ID', 'OIDC_CLIENT_SECRET', 'OIDC_DATABASE_URL', 'CENTRAL_SESSION_HMAC_KEY', 'JWT_SECRET'];
  report('environment', { oidcFlag: process.env.OIDC_ENABLED === 'true', ...Object.fromEntries(keys.map(k => [k, resolved(k)])) });
  let issuerValid = false, redirectValid = false, frontendValid = false, bindingsValid = false;
  try { issuerValid = secureUrl(process.env.OIDC_ISSUER); } catch {}
  try { redirectValid = secureUrl(process.env.OIDC_REDIRECT_URI); } catch {}
  try { frontendValid = secureUrl(process.env.OIDC_FRONTEND_CALLBACK); } catch {}
  try { bindingsValid = Array.isArray(JSON.parse(process.env.OIDC_BINDINGS_JSON || '[]')); } catch {}
  report('config', { issuerValid, redirectValid, frontendValid, bindingsValid,
    callbackExact: process.env.OIDC_REDIRECT_URI === 'https://api-gotogym-developers.azurewebsites.net/api/v1/auth/identity/callback',
    frontendExact: process.env.OIDC_FRONTEND_CALLBACK === 'https://developers.gotogym.store/login',
    centralExact: process.env.CENTRAL_SESSION_EXCHANGE_URL === 'https://api.gotogym.store/api/identity/developers/session/' });
  const provider = async () => {
    try {
      const url = process.env.OIDC_DISCOVERY_URL || (process.env.OIDC_ISSUER || '').replace(/\/$/, '') + '/.well-known/openid-configuration';
      if (!secureUrl(url)) throw Object.assign(new Error(), { code: 'INVALID_DISCOVERY_URL' });
      const r = await fetch(url, { redirect: 'error', signal: AbortSignal.timeout(5000) });
      if (!r.ok) { report('provider', { http: r.status, ok: false }); return; }
      const m = await r.json();
      const issuerExact = m.issuer === process.env.OIDC_ISSUER;
      const endpointsHttps = ['authorization_endpoint', 'token_endpoint', 'jwks_uri'].every(k => secureUrl(m[k]));
      report('provider', { http: r.status, issuerExact, endpointsHttps, ok: issuerExact && endpointsHttps });
    } catch (e) { report('provider', { ok: false, code: safeCode(e) }); }
  };
  const database = async () => {
    let pool;
    try {
      if (!resolved('OIDC_DATABASE_URL')) throw Object.assign(new Error(), { code: 'DATABASE_URL_UNRESOLVED' });
      const { Pool } = appRequire('pg');
      pool = new Pool({ connectionString: process.env.OIDC_DATABASE_URL, ssl: process.env.NODE_ENV === 'production' ? { rejectUnauthorized: true } : undefined, max: 1, connectionTimeoutMillis: 5000, statement_timeout: 5000 });
      const r = await pool.query("SELECT current_database() = 'gotogym_developers' AS correct_db, current_user = 'gotogym_developers_user' AS correct_role");
      report('db_connection', { ok: true, ...r.rows[0] });
      await pool.query('SELECT state_hash FROM gotogym_identity_flows LIMIT 0');
      await pool.query('SELECT digest FROM gotogym_identity_tickets LIMIT 0');
      const grants = await pool.query(`SELECT
        has_table_privilege(current_user, 'gotogym_identity_flows', 'INSERT') AS flow_insert,
        has_table_privilege(current_user, 'gotogym_identity_flows', 'DELETE') AS flow_delete,
        has_table_privilege(current_user, 'gotogym_identity_tickets', 'INSERT') AS ticket_insert,
        has_table_privilege(current_user, 'gotogym_identity_tickets', 'DELETE') AS ticket_delete`);
      report('db_grants', { ...grants.rows[0], ok: Object.values(grants.rows[0]).every(Boolean) });
    } catch (e) { report('database', { ok: false, code: safeCode(e) }); }
    finally { if (pool) await pool.end().catch(() => {}); }
  };
  await Promise.all([provider(), database()]);
  report('complete', { ok: true });
}
setImmediate(() => { run().catch(e => report('unexpected', { code: safeCode(e) })); });
