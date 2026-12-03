import { Router, type Request, type Response } from 'express';
import * as OAuthService from '../services/oauth.service';
import { MCP_TOOLS, SUPPORTED_SCOPES, scopesOf } from './mcp.tools';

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

mcpRouter.get('/.well-known/oauth-protected-resource', (req, res) => {
  const origin = baseUrl(req);
  res.json({
    resource: `${origin}/mcp`,
    authorization_servers: [origin],
    scopes_supported: SUPPORTED_SCOPES,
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
  const token = await OAuthService.introspectToken(authorization.slice(7).trim());
  if (!token.active) {
    return challenge(req, res, 'invalid_token');
  }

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
        instructions: 'Herramientas del Quantum Coach. Los datos marcados como simulated no son reales.',
      }));
    case 'ping':
      return res.json(rpcResult(id, {}));
    case 'tools/list': {
      const granted = scopesOf(token);
      return res.json(rpcResult(id, {
        tools: MCP_TOOLS.filter(tool => granted.includes(tool.requiredScope)).map(({ name, title, description, inputSchema }) => ({
          name, title, description, inputSchema,
        })),
      }));
    }
    case 'tools/call': {
      const tool = MCP_TOOLS.find(candidate => candidate.name === params.name);
      if (!tool) {
        return res.json(rpcError(id, -32602, 'Herramienta desconocida.'));
      }
      if (!scopesOf(token).includes(tool.requiredScope)) {
        return challenge(req, res, 'insufficient_scope');
      }
      try {
        const args = (params.arguments && typeof params.arguments === 'object' ? params.arguments : {}) as Record<string, unknown>;
        return res.json(rpcResult(id, toolText(await tool.run(token, args))));
      } catch (error) {
        const message = error instanceof Error ? error.message : 'La herramienta no pudo completarse.';
        return res.json(rpcResult(id, toolText({ error: message }, true)));
      }
    }
    default:
      return res.json(rpcError(id, -32601, 'Método no soportado.'));
  }
});
