import type { OAuthIntrospectionResponse } from '../models/oauth.model';
import { buildCoachContext } from '../coach-integrations/services/coach-context-orchestrator.service';
import { getAggregateMetrics } from '../coach-integrations/services/aggregate-metrics.service';
import { parseGrantedScopes } from '../coach-integrations/services/third-party-consent-policy.service';
import type { DeveloperScope } from '../types/developer-scopes';
import { buildCorporateWellbeingQuery } from '../services/corporate-wellbeing.service';
import { centralGetJson, centralPostBinary, centralPostJson } from './central-api';
import { INTEGRATION_DOCS, INTEGRATION_DOC_TOPICS, type IntegrationDocTopic } from './integration-docs';

export interface McpTool {
  name: string;
  title: string;
  description: string;
  /** OAuth tools need a scope of the Developers token; central tools use the user's own GoToGym session. */
  requiredScope?: DeveloperScope;
  central?: boolean;
  /** Central tool that an OAuth token with wellbeing.read may also call: the person's own central session is derived server-side. */
  oauthBridge?: boolean;
  inputSchema: Record<string, unknown>;
  run: (context: McpContext, args: Record<string, unknown>) => Promise<unknown> | unknown;
}

export interface McpContext {
  token?: OAuthIntrospectionResponse;
  bearer: string;
}

/** Simulated generators are never served unless explicitly enabled (tests only); real data comes from the central API. */
export const simulatedDataAllowed = (): boolean => process.env.ALLOW_SIMULATED_COACH_DATA === 'true';

const oauthToken = (context: McpContext): OAuthIntrospectionResponse => {
  if (!context.token) throw new Error('Esta herramienta requiere un token OAuth de Developers.');
  return context.token;
};
const requireSimulated = () => {
  if (!simulatedDataAllowed()) {
    throw Object.assign(new Error('Esta fuente de datos aún no está conectada a información real.'), { code: 'DATA_SOURCE_UNAVAILABLE' });
  }
};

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

/** Lo que se anuncia depende de lo que el token puede usar: sin organization.read no se mencionan indicadores de empresa. */
export const capabilitiesFor = (scopes: readonly string[]) => {
  if (scopes.includes('organization.read')) return COACH_CAPABILITIES;
  return {
    ...COACH_CAPABILITIES,
    contracts: COACH_CAPABILITIES.contracts.filter((c) => c !== 'quantum_coach.aggregate_metrics.v1'),
    supportedExperiences: COACH_CAPABILITIES.supportedExperiences.filter((e) => e !== 'corporate_wellbeing_summary'),
  };
};

/**
 * The coach context and aggregate metrics still come from simulated generators.
 * Tools must say so: a company must never take decisions on invented data.
 */
const SIMULATED = {
  dataSource: 'simulated',
  notice: 'Datos de demostración. No representan información real de ninguna persona ni organización.',
} as const;

/**
 * Tools that only serve simulated data. They answer DATA_SOURCE_UNAVAILABLE in production, so they are not
 * listed (nor callable) until real data is connected, unless simulated data is explicitly allowed (contract tests).
 */
export const SIMULATED_ONLY_TOOLS: ReadonlySet<string> = new Set(['get_coach_context', 'get_aggregate_metrics']);

/** Tools that save something (a conversation, a report). Everything else only reads. Explicit list: a `get_` prefix must never decide this. */
export const WRITING_TOOLS: ReadonlySet<string> = new Set(['query_quantum_coach_rrhh', 'generate_business_report']);

export const MCP_TOOLS: McpTool[] = [
  {
    name: 'get_integration_documentation',
    title: 'Integration documentation',
    description: 'Returns the GoToGym Developers documentation: how to connect and authorize an account, OAuth permissions, the Quantum Coach API and MCP. Use it when the user asks how to connect, authorize or what permissions are requested. Devuelve la documentación de GoToGym Developers.',
    requiredScope: 'profile.read',
    inputSchema: {
      type: 'object',
      properties: { topic: { type: 'string', enum: INTEGRATION_DOC_TOPICS, description: 'Tema a consultar. Por defecto, overview.' } },
      additionalProperties: false,
    },
    run: (_context, args) => {
      const topic = (typeof args.topic === 'string' ? args.topic : 'overview') as IntegrationDocTopic;
      if (!INTEGRATION_DOC_TOPICS.includes(topic)) {
        throw Object.assign(new Error('Tema de documentación no disponible.'), { code: 'INVALID_TOPIC' });
      }
      return { topic, content: INTEGRATION_DOCS[topic] };
    },
  },
  {
    name: 'get_coach_capabilities',
    title: 'Quantum Coach capabilities',
    description: 'Lists what the GoToGym Quantum Coach can do for the connected account: available experiences and security policies. Use it when the user asks what the plugin can do. No personal data is returned. Lista los contratos y experiencias del Quantum Coach disponibles.',
    requiredScope: 'profile.read',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
    run: (context) => capabilitiesFor(context.token ? scopesOf(context.token) : []),
  },
  {
    name: 'get_coach_context',
    title: 'Contexto autorizado del Quantum Coach',
    description: 'Contexto de bienestar por consentimiento (token OAuth). Aún no está conectado a datos reales: responde DATA_SOURCE_UNAVAILABLE. Para datos reales usa get_my_coach_context o get_corporate_wellbeing con tu sesión GoToGym.',
    requiredScope: 'wellbeing.read',
    inputSchema: {
      type: 'object',
      properties: { includeDocuments: { type: 'boolean' } },
      additionalProperties: false,
    },
    run: async (context, args) => {
      requireSimulated();
      return {
        ...(await buildCoachContext(oauthToken(context), { includeDocuments: args.includeDocuments === true } as never)),
        ...SIMULATED,
      };
    },
  },
  {
    name: 'get_aggregate_metrics',
    title: 'Métricas agregadas de bienestar',
    description: 'Métricas agregadas (token OAuth). Aún no están conectadas a datos reales: responde DATA_SOURCE_UNAVAILABLE. Para datos reales usa get_corporate_wellbeing, get_happiness_aggregate, get_adoption_metrics o get_active_breaks_report con tu sesión GoToGym.',
    requiredScope: 'analytics.read',
    inputSchema: {
      type: 'object',
      properties: {
        period: { type: 'string', enum: ['7d', '30d', '90d'] },
        cohort: { type: 'string' },
      },
      additionalProperties: false,
    },
    run: (context, args) => {
      requireSimulated();
      return {
        ...getAggregateMetrics(oauthToken(context), {
          period: (typeof args.period === 'string' ? args.period : '30d') as never,
          cohort: typeof args.cohort === 'string' ? args.cohort : 'all',
        }),
        ...SIMULATED,
      };
    },
  },
  // Real data: the user's own GoToGym session is used and the central API authorizes each call.
  {
    name: 'get_corporate_wellbeing',
    title: 'Bienestar corporativo',
    description: 'Indicadores agregados de bienestar de tu organización (7 a 180 días). Solo operadores de empresa.',
    central: true,
    oauthBridge: true,
    inputSchema: { type: 'object', properties: { days: { type: 'integer', minimum: 7, maximum: 180 }, org: { type: 'string' } }, additionalProperties: false },
    run: async (context, args) => {
      const query = buildCorporateWellbeingQuery(args);
      const search = new URLSearchParams({ days: String(query.days ?? 30), ...(query.org ? { org: query.org } : {}) });
      return centralGetJson(context.bearer, `/api/business/wellbeing/corporate/summary/?${search}`);
    },
  },
  // Focused views over the same real endpoint. They project sections of the central answer and never compute or invent values.
  ...([
    {
      name: 'get_happiness_aggregate',
      title: 'Índice de felicidad agregado',
      description: 'Bienestar global y variables del índice de felicidad (IF) de tu organización, solo agregados y con protección de grupos pequeños. Solo operadores de empresa.',
      sections: ['global_wellbeing', 'if_variable_aggregate'],
    },
    {
      name: 'get_adoption_metrics',
      title: 'Indicadores de adopción',
      description: 'Adopción y uso de GoToGym en tu organización (activación, recurrencia y experiencias más usadas). Solo operadores de empresa.',
      sections: ['global_wellbeing', 'experience_intelligence'],
    },
    {
      name: 'get_active_breaks_report',
      title: 'Pausas activas',
      description: 'Resultados agregados de pausas activas (SG-SST) de tu organización. Es información operativa, no una certificación de cumplimiento legal. Solo operadores de empresa.',
      sections: ['active_breaks_corporate'],
    },
  ] as const).map(focused => ({
    name: focused.name,
    title: focused.title,
    description: focused.description,
    central: true as const,
    oauthBridge: true as const,
    inputSchema: { type: 'object' as const, properties: { days: { type: 'integer', minimum: 7, maximum: 180 }, org: { type: 'string' } }, additionalProperties: false },
    run: async (context: McpContext, args: Record<string, unknown>) => {
      const query = buildCorporateWellbeingQuery(args);
      const search = new URLSearchParams({ days: String(query.days ?? 30), ...(query.org ? { org: query.org } : {}) });
      const full = await centralGetJson(context.bearer, `/api/business/wellbeing/corporate/summary/?${search}`) as Record<string, unknown>;
      return pickSections(full, [...focused.sections]);
    },
  })),
  {
    name: 'query_quantum_coach_rrhh',
    title: 'Consultar al Quantum Coach RRHH',
    description: 'Hace una consulta al Quantum Coach de Recursos Humanos sobre información agregada y autorizada. Guarda la conversación en tu sesión del Coach para poder continuarla (no modifica datos de personas ni de la organización).',
    central: true,
    oauthBridge: true,
    inputSchema: {
      type: 'object',
      properties: { message: { type: 'string', minLength: 1, maxLength: 2000 }, session_id: { type: 'integer' } },
      required: ['message'],
      additionalProperties: false,
    },
    run: (context, args) => {
      const message = typeof args.message === 'string' ? args.message.trim() : '';
      if (!message) throw new Error('El mensaje es obligatorio.');
      return centralPostJson(context.bearer, '/api/agents/business/message/', {
        message, page: 'developers-mcp', ...(Number.isInteger(args.session_id) ? { session_id: args.session_id } : {}),
      });
    },
  },
  {
    name: 'generate_business_report',
    title: 'Generar informe empresarial',
    description: 'Crea un informe PDF autorizado de tu organización (queda registrado como informe generado) y lo devuelve codificado en base64.',
    central: true,
    inputSchema: {
      type: 'object',
      properties: { organization_id: { type: 'integer' }, report_type: { type: 'string', default: 'hr_monthly' }, artifact_format: { type: 'string', enum: ['pdf'], default: 'pdf' } },
      required: ['organization_id'],
      additionalProperties: false,
    },
    run: (context, args) => centralPostBinary(context.bearer, '/api/business/reports/generate/', {
      organization_id: args.organization_id,
      report_type: typeof args.report_type === 'string' ? args.report_type : 'hr_monthly',
      artifact_format: 'pdf',
    }),
  },
  {
    name: 'get_my_coach_context',
    title: 'My Quantum Coach context',
    description: 'Returns the connected user\'s own Quantum Coach context: age, weight and height ranges, wellbeing goal, activity level, wellbeing scores and happiness index. Call it whenever the user asks to see their own Quantum Coach context, profile, wellbeing or happiness index (for example "Show me my Quantum Coach context"). Summary by default; detail="full" (exact values) only if the user explicitly asks for it. Document text is never returned. Does not require belonging to a company. Tu propia información autorizada del Quantum Coach personal. No requiere pertenecer a una empresa. Por defecto devuelve un resumen (rangos de edad, peso y estatura, sin correo ni texto de documentos). Usa detail="full" solo si la persona pide valores exactos; el texto de los documentos nunca se entrega.',
    central: true,
    oauthBridge: true,
    inputSchema: {
      type: 'object',
      properties: { detail: { type: 'string', enum: ['summary', 'full'], description: 'summary (por defecto) o full.' } },
      additionalProperties: false,
    },
    run: async (context, args) => {
      const full = args.detail === 'full';
      // The document text (nutrition and training plans, health content) is never requested: minimum data for the assistant.
      const answer = await centralGetJson(context.bearer, '/api/coach_context/?include_text=false&sync=0');
      return full ? withoutDocumentText(answer as Record<string, unknown>) : summarizePersonalContext(answer as Record<string, unknown>);
    },
  },
];

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);
const pickKeys = (source: unknown, keys: string[]): Record<string, unknown> => {
  const out: Record<string, unknown> = {};
  if (isRecord(source)) for (const key of keys) if (key in source) out[key] = source[key];
  return out;
};

/** Keys that describe commercial plans: the assistant never receives them (no subscription plans in tool responses). */
const PLAN_KEYS = new Set(['plan', 'organization_plan', 'subscription', 'subscription_plan', 'plan_type']);

/**
 * Defense in depth for detail="full": even if the central answer carried document text, it never reaches the assistant,
 * and neither do plan fields (personal or organization).
 */
export const withoutDocumentText = (full: Record<string, unknown>): Record<string, unknown> => {
  const strip = (value: unknown): unknown => {
    if (Array.isArray(value)) return value.map(strip);
    if (!isRecord(value)) return value;
    const out: Record<string, unknown> = {};
    for (const [key, inner] of Object.entries(value)) {
      if (PLAN_KEYS.has(key) || key === 'extracted_text') continue;
      out[key] = strip(inner);
    }
    return out;
  };
  return strip(full) as Record<string, unknown>;
};

/**
 * Personal context for the model: what the Coach needs to talk with the person, without exact body measures,
 * e-mail, subscription plan, document text or company ids. Exact values remain available with detail="full" (still without document text).
 */
export const summarizePersonalContext = (full: Record<string, unknown>): Record<string, unknown> => {
  const documents = isRecord(full.documents) ? full.documents : {};
  const business = isRecord(full.business) ? full.business : {};
  const workspaces = Array.isArray(business.workspaces) ? business.workspaces : [];
  const devices = isRecord(full.devices) ? full.devices : {};
  const snapshot = isRecord(full.if_snapshot) ? full.if_snapshot : {};
  return {
    ...pickKeys(full, ['contract', 'generated_at']),
    profile: pickKeys(full.profile, [
      'account_type', 'timezone', 'profession', 'favorite_exercise_time', 'favorite_sport', 'goal_type', 'activity_level',
      'age_range', 'weight_range', 'height_range', 'happiness_index', 'scores', 'current_streak', 'badges',
    ]),
    documents: { types: documents.types ?? [], count: documents.count ?? 0 },
    devices: { connected_providers: devices.connected_providers ?? [] },
    if_snapshot: pickKeys(snapshot, ['week_id', 'scores', 'qualitative_interpretation']),
    business: {
      has_business_workspace: Boolean(business.has_business_workspace),
      workspaces: workspaces.map(workspace => pickKeys(workspace, ['organization_name', 'role'])),
    },
    detail: 'summary',
    notice: 'Resumen. Para valores exactos y datos de identificación pídelos de forma explícita con detail="full". El texto de los documentos nunca se entrega.',
  };
};

/** Keeps the sharing policy and context of the central answer plus only the requested sections. */
export const pickSections = (full: Record<string, unknown>, sections: string[]): Record<string, unknown> => {
  const result: Record<string, unknown> = {};
  for (const key of ['contract', 'generated_at', 'requested_window_days', 'workspace', 'sharing_policy', ...sections]) {
    if (key in full) result[key] = full[key];
  }
  return result;
};

export const scopesOf = (token: OAuthIntrospectionResponse): DeveloperScope[] => parseGrantedScopes(token.scope);

export const SUPPORTED_SCOPES: DeveloperScope[] = Array.from(new Set(MCP_TOOLS.flatMap(tool => (tool.requiredScope ? [tool.requiredScope] : []))));

export const centralTokensAccepted = (): boolean => process.env.MCP_ACCEPT_CENTRAL_TOKENS === 'true';
