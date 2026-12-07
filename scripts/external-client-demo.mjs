#!/usr/bin/env node
/**
 * Demonstrates what an external integrator (an ERP, an AI agent) does against GoToGym Developers.
 * Read-only unless --register is passed (dynamic client registration creates one OAuth client).
 *
 *   node scripts/external-client-demo.mjs --base https://api-gotogym-developers.azurewebsites.net
 *   node scripts/external-client-demo.mjs --base http://localhost:3999 --register
 *   node scripts/external-client-demo.mjs --base https://... --token <GoToGym session or OAuth access token>
 *
 * Steps: 1 discovery (RFC 8414), 2 optional registration (RFC 7591), 3 unauthenticated MCP call must be
 * challenged, 4 with --token: initialize, tools/list and a documentation call over MCP (JSON-RPC 2.0).
 */
const args = process.argv.slice(2);
const flag = name => { const i = args.indexOf(`--${name}`); return i < 0 ? null : (args[i + 1]?.startsWith('--') || args[i + 1] === undefined ? true : args[i + 1]); };
const base = String(flag('base') || 'http://localhost:3000').replace(/\/+$/, '');
const token = typeof flag('token') === 'string' ? flag('token') : null;
const results = [];
const check = (name, ok, detail = '') => { results.push(ok); console.log(`${ok ? 'OK ' : 'FALLO'}  ${name}${detail ? ` — ${detail}` : ''}`); };
const rpc = (id, method, params, bearer) => fetch(`${base}/mcp`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json', Accept: 'application/json', ...(bearer ? { Authorization: `Bearer ${bearer}` } : {}) },
  body: JSON.stringify({ jsonrpc: '2.0', id, method, ...(params ? { params } : {}) }),
});

const metadataResponse = await fetch(`${base}/.well-known/oauth-authorization-server`);
const metadata = metadataResponse.ok ? await metadataResponse.json() : {};
check('1. Descubrimiento OAuth (RFC 8414)', metadataResponse.ok && Boolean(metadata.authorization_endpoint && metadata.token_endpoint),
  metadata.issuer ? `issuer ${metadata.issuer}` : `HTTP ${metadataResponse.status}`);
check('   PKCE S256 y registro dinámico anunciados', Array.isArray(metadata.code_challenge_methods_supported) && metadata.code_challenge_methods_supported.includes('S256') && Boolean(metadata.registration_endpoint));

if (flag('register')) {
  const registration = await fetch(metadata.registration_endpoint || `${base}/oauth/register`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ client_name: 'Demo de integración externa', redirect_uris: ['http://localhost:8765/callback'], token_endpoint_auth_method: 'none', grant_types: ['authorization_code'], response_types: ['code'], scope: 'profile.read' }),
  });
  const client = registration.ok ? await registration.json() : {};
  check('2. Registro dinámico de cliente (RFC 7591)', registration.status === 201 && Boolean(client.client_id), client.client_id ? `client_id ${client.client_id}` : `HTTP ${registration.status}`);
} else {
  console.log('--  2. Registro dinámico omitido (usa --register para crear un cliente de prueba)');
}

const challenge = await rpc(1, 'tools/list');
check('3. Sin credenciales el servidor MCP responde 401 con desafío', challenge.status === 401, challenge.headers.get('www-authenticate') ? 'WWW-Authenticate presente' : 'sin WWW-Authenticate');

if (token) {
  const init = await rpc(2, 'initialize', { protocolVersion: '2025-03-26', capabilities: {}, clientInfo: { name: 'demo', version: '1.0.0' } }, token);
  const initBody = init.ok ? await init.json() : {};
  check('4a. MCP initialize con credenciales', init.ok && Boolean(initBody.result?.serverInfo), initBody.result?.serverInfo?.name ?? `HTTP ${init.status}`);
  const list = await rpc(3, 'tools/list', undefined, token);
  const tools = list.ok ? (await list.json()).result?.tools ?? [] : [];
  check('4b. tools/list devuelve herramientas', tools.length > 0, tools.map(tool => tool.name).join(', '));
  if (tools.some(tool => tool.name === 'get_integration_documentation')) {
    const call = await rpc(4, 'tools/call', { name: 'get_integration_documentation', arguments: { topic: 'mcp' } }, token);
    const body = call.ok ? await call.json() : {};
    check('4c. tools/call get_integration_documentation', body.result?.isError === false);
  }
} else {
  console.log('--  4. Llamadas autenticadas omitidas (usa --token con un token de acceso)');
}

const failed = results.filter(ok => !ok).length;
console.log(failed ? `\n${failed} verificación(es) fallaron.` : '\nTodas las verificaciones ejecutadas pasaron.');
process.exitCode = failed ? 1 : 0;
