import { IntegrationRepository } from '../repositories/integration.repository';
import type { SyncResult } from '../models/syncresult.model';

const integrationRepo = new IntegrationRepository();

export async function listIntegrations() {
  return integrationRepo.findAll();
}

export async function simulateSync(id: string): Promise<SyncResult> {
  const integration = await integrationRepo.findById(id);
  if (!integration) {
    const error: any = new Error('Integration not found');
    error.status = 404;
    error.code = 'NOT_FOUND';
    throw error;
  }
  // No provider connector is wired to this API, so a sync can never be reported as started or successful.
  const error: any = new Error('No hay un conector activo para esta fuente.');
  error.status = 501;
  error.code = 'CONNECTOR_UNAVAILABLE';
  throw error;
}
