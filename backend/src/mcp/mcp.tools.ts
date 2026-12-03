import type { OAuthIntrospectionResponse } from '../models/oauth.model';
import { buildCoachContext } from '../coach-integrations/services/coach-context-orchestrator.service';
import { getAggregateMetrics } from '../coach-integrations/services/aggregate-metrics.service';
import { parseGrantedScopes } from '../coach-integrations/services/third-party-consent-policy.service';
import type { DeveloperScope } from '../types/developer-scopes';
import { INTEGRATION_DOCS, INTEGRATION_DOC_TOPICS, type IntegrationDocTopic } from './integration-docs';

export interface McpTool {
  name: string;
  title: string;
  description: string;
  requiredScope: DeveloperScope;
  inputSchema: Record<string, unknown>;
  run: (token: OAuthIntrospectionResponse, args: Record<string, unknown>) => Promise<unknown> | unknown;
}

export const COACH_CAPABILITIES = {
  contracts: ['quantum_coach.context.v1', 'quantum_coach.qaf_execution.v1', 'quantum_coach.aggregate_metrics.v1'],
  supportedExperiences: [
    'daily_checkin',
    'habit_reinforcement',
    'recovery_guidance',
    'progress_review',
    'corporate_wellbeing_summary',
  ],
  security: { consentRequired: true, aggregateOnlyMetrics: true, multiTenantEnforced: true },
};

/**
 * The coach context and aggregate metrics still come from simulated generators.
 * Tools must say so: a company must never take decisions on invented data.
 */
const SIMULATED = {
  dataSource: 'simulated',
  notice: 'Datos de demostración. No representan información real de ninguna persona ni organización.',
} as const;

export const MCP_TOOLS: McpTool[] = [
  {
    name: 'get_integration_documentation',
    title: 'Documentación de integración',
    description: 'Devuelve la documentación de GoToGym Developers: autenticación, OAuth, API del Quantum Coach y MCP.',
    requiredScope: 'profile.read',
    inputSchema: {
      type: 'object',
      properties: { topic: { type: 'string', enum: INTEGRATION_DOC_TOPICS, description: 'Tema a consultar. Por defecto, overview.' } },
      additionalProperties: false,
    },
    run: (_token, args) => {
      const topic = (typeof args.topic === 'string' ? args.topic : 'overview') as IntegrationDocTopic;
      if (!INTEGRATION_DOC_TOPICS.includes(topic)) {
        throw Object.assign(new Error('Tema de documentación no disponible.'), { code: 'INVALID_TOPIC' });
      }
      return { topic, content: INTEGRATION_DOCS[topic] };
    },
  },
  {
    name: 'get_coach_capabilities',
    title: 'Capacidades del Quantum Coach',
    description: 'Lista los contratos y experiencias del Quantum Coach disponibles para integraciones autorizadas.',
    requiredScope: 'profile.read',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
    run: () => COACH_CAPABILITIES,
  },
  {
    name: 'get_coach_context',
    title: 'Contexto autorizado del Quantum Coach',
    description: 'Contexto de bienestar permitido por los consentimientos del usuario. Actualmente simulado.',
    requiredScope: 'wellbeing.read',
    inputSchema: {
      type: 'object',
      properties: { includeDocuments: { type: 'boolean' } },
      additionalProperties: false,
    },
    run: async (token, args) => ({
      ...(await buildCoachContext(token, { includeDocuments: args.includeDocuments === true } as never)),
      ...SIMULATED,
    }),
  },
  {
    name: 'get_aggregate_metrics',
    title: 'Métricas agregadas de bienestar',
    description: 'Métricas agregadas con protección de grupos pequeños. Actualmente simuladas.',
    requiredScope: 'analytics.read',
    inputSchema: {
      type: 'object',
      properties: {
        period: { type: 'string', enum: ['7d', '30d', '90d'] },
        cohort: { type: 'string' },
      },
      additionalProperties: false,
    },
    run: (token, args) => ({
      ...getAggregateMetrics(token, {
        period: (typeof args.period === 'string' ? args.period : '30d') as never,
        cohort: typeof args.cohort === 'string' ? args.cohort : 'all',
      }),
      ...SIMULATED,
    }),
  },
];

export const scopesOf = (token: OAuthIntrospectionResponse): DeveloperScope[] => parseGrantedScopes(token.scope);

export const SUPPORTED_SCOPES: DeveloperScope[] = Array.from(new Set(MCP_TOOLS.map(tool => tool.requiredScope)));
