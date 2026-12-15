import { Router, type Request, type Response } from 'express';
import * as OAuthService from '../services/oauth.service';
import * as identity from '../services/identity.service';
import { centralAccessFor } from './central-session-cache';
import { DYNAMIC_CLIENT_SCOPES } from '../services/dynamic-client.service';
import type { DeveloperScope } from '../types/developer-scopes';
import { MCP_TOOLS, SIMULATED_ONLY_TOOLS, SUPPORTED_SCOPES, WRITING_TOOLS, simulatedDataAllowed, centralTokensAccepted, scopesOf, type McpContext, type McpTool } from './mcp.tools';

export const MCP_PROTOCOL_VERSION = '2025-06-18';

const baseUrl = (req: Request): string => {
  const configured = process.env.MCP_PUBLIC_BASE_URL;
  if (configured) {
    return configured.replace(/\/+$/, '');
  }
  return `${req.protocol}://${req.get('host')}`;
};

const rpcError = (id: unknown, code: number, message: string) => ({ jsonrpc: '2.0', id: id ?? null, error: { code, message } });
const rpcResult = (id: unknown, result: unknown) => ({ jsonrpc: '2.0', id, result });

const challenge = (req: Request, res: Response, error?: string) => {
  const params = [`resource_metadata="${baseUrl(req)}/.well-known/oauth-protected-resource"`];
  if (error) {
    params.push(`error="${error}"`);
  }
  res.set('WWW-Authenticate', `Bearer ${params.join(', ')}`);
  return res.status(error === 'insufficient_scope' ? 403 : 401).json({ error: error ?? 'unauthorized' });
};

const toolText = (payload: unknown, isError = false) => ({
  content: [{ type: 'text', text: JSON.stringify(payload) }],
  structuredContent: isError ? undefined : payload,
  isError,
});

export const mcpRouter = Router();

/**
 * Verificación de dominio de OpenAI: el panel entrega un token que debe servirse como texto plano en
 * /.well-known/openai-apps-challenge. Se lee de OPENAI_APPS_CHALLENGE_TOKEN; sin variable (o con un valor
 * inválido) la ruta no existe, así que no cambia nada hasta que se configure.
 */
mcpRouter.get('/.well-known/openai-apps-challenge', (_req, res) => {
  const token = (process.env.OPENAI_APPS_CHALLENGE_TOKEN ?? '').trim();
  if (!/^[\x21-\x7e]{8,512}$/.test(token)) {
    return res.status(404).json({ error: 'not_found' });
  }
  res.set('Cache-Control', 'no-store');
  return res.type('text/plain').send(token);
});

mcpRouter.get('/.well-known/oauth-protected-resource', (req, res) => {
  const origin = baseUrl(req);
  res.json({
    resource: `${origin}/mcp`,
    authorization_servers: [origin],
    // Only what a dynamically registered client (ChatGPT, Codex, Claude) can actually obtain.
    // organization.read gates the company tools (bridged through the person's own role), so it is announced too.
    scopes_supported: Array.from(new Set<DeveloperScope>([...SUPPORTED_SCOPES, 'organization.read'])).filter(scope => DYNAMIC_CLIENT_SCOPES.includes(scope)),
    bearer_methods_supported: ['header'],
    resource_name: 'GoToGym Developers MCP',
  });
});

mcpRouter.get('/mcp', (_req, res) => {
  res.set('Allow', 'POST').status(405).json({ error: 'method_not_allowed' });
});

mcpRouter.post('/mcp', async (req, res) => {
  const authorization = req.header('authorization') ?? '';
  if (!authorization.toLowerCase().startsWith('bearer ')) {
    return challenge(req, res);
  }
  const bearer = authorization.slice(7).trim();
  const token = await OAuthService.introspectToken(bearer);
  // A GoToGym session (JWT) is accepted only when explicitly enabled; the central API authorizes every call.
  const centralSession = !token.active && centralTokensAccepted() && /^[\w-]+\.[\w-]+\.[\w-]+$/.test(bearer);
  if (!token.active && !centralSession) {
    return challenge(req, res, 'invalid_token');
  }
  const context: McpContext = token.active ? { token, bearer } : { bearer };
  // An OAuth token with wellbeing.read may also use the central tools: the person's own central session is derived
  // server-side and the central API still authorizes every call (membership, role, organization).
  const corporateTool=(tool:McpTool)=>tool.central && tool.name!=='get_my_coach_context';
  const boundOrg=token.active && typeof token.organization_id==='string'?/^org-(\d+)$/.exec(token.organization_id)?.[1]:undefined;
  const bridged = (tool: McpTool): boolean => Boolean(token.active && tool.oauthBridge && identity.centralEnabled() && scopesOf(token).includes('wellbeing.read') && (!corporateTool(tool)||(tool.name!=='query_quantum_coach_rrhh'&&boundOrg&&scopesOf(token).includes('organization.read'))));
  const available = (tool: McpTool): boolean => (SIMULATED_ONLY_TOOLS.has(tool.name) && !simulatedDataAllowed()) ? false : token.active
    ? Boolean((tool.requiredScope && scopesOf(token).includes(tool.requiredScope)) || bridged(tool))
    : Boolean(tool.central || tool.requiredScope === 'profile.read');

  const body = req.body as { jsonrpc?: string; id?: unknown; method?: string; params?: Record<string, unknown> } | unknown[];
  if (Array.isArray(body) || !body || typeof body !== 'object' || body.jsonrpc !== '2.0' || typeof body.method !== 'string') {
    return res.status(400).json(rpcError(null, -32600, 'Solicitud JSON-RPC inválida.'));
  }

  const { id, method, params = {} } = body;
  const isNotification = id === undefined;

  if (isNotification) {
    return res.status(202).end();
  }

  switch (method) {
    case 'initialize':
      return res.json(rpcResult(id, {
        protocolVersion: MCP_PROTOCOL_VERSION,
        capabilities: { tools: { listChanged: false } },
        serverInfo: { name: 'gotogym-developers', title: 'GoToGym Developers', version: '1.0.0' },
        instructions: 'Herramientas del Quantum Coach. Los datos provienen de la API central; sin sesión central no se entregan datos.',
      }));
    case 'ping':
      return res.json(rpcResult(id, {}));
    case 'tools/list': {
      return res.json(rpcResult(id, {
        tools: MCP_TOOLS.filter(available).map(({ name, title, description, inputSchema }) => ({
          name, title, description, inputSchema,
          // The HR chat can persist a conversation and the report endpoint creates an artifact.
          annotations: {
            readOnlyHint: !WRITING_TOOLS.has(name),
            destructiveHint: false,
            openWorldHint: false,
          },
        })),
      }));
    }
    case 'tools/call': {
      const tool = MCP_TOOLS.find(candidate => candidate.name === params.name);
      if (!tool) {
        return res.json(rpcError(id, -32602, 'Herramienta desconocida.'));
      }
      if (!available(tool)) {
        return challenge(req, res, 'insufficient_scope');
      }
      try {
        const args = (params.arguments && typeof params.arguments === 'object' ? params.arguments : {}) as Record<string, unknown>;
        let runContext = context;
        if (token.active && tool.central) {
          const subject = identity.subjectOfUserId(String(token.sub ?? ''));
          if (!subject) throw new Error('No se pudo asociar este acceso con tu cuenta GoToGym.');
          if(corporateTool(tool)){if(!boundOrg||!scopesOf(token).includes('organization.read'))throw new Error('Acceso empresarial no autorizado.');if(args.org!==undefined&&String(args.org)!==boundOrg)throw new Error('La organización no coincide.');args.org=boundOrg;}
          runContext = { token, bearer: await centralAccessFor(subject) };
        }
        return res.json(rpcResult(id, toolText(await tool.run(runContext, args))));
      } catch (error) {
        const message = error instanceof Error ? error.message : 'La herramienta no pudo completarse.';
        return res.json(rpcResult(id, toolText({ error: message }, true)));
      }
    }
    default:
      return res.json(rpcError(id, -32601, 'Método no soportado.'));
  }
});
