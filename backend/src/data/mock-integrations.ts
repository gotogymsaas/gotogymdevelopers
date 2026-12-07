import { Integration } from '../models/integration.model';

/**
 * Catalog of supported providers. Nothing is reported as connected or synced
 * until a person actually links a provider; there is no invented sync history.
 */
const provider = (id: string, name: string, type: Integration['type']): Integration => ({
  id, name, type, state: 'disconnected', lastSync: null, source: type,
});

export const integrations: Integration[] = [
  provider('1', 'Apple HealthKit', 'HealthKit'),
  provider('2', 'Google Health Connect', 'HealthConnect'),
  provider('3', 'Garmin', 'Garmin'),
  provider('4', 'Fitbit', 'Fitbit'),
  provider('5', 'Manual Input', 'ManualInput'),
];
