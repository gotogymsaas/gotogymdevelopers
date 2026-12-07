import { SmartwatchRepository } from '../src/repositories/smartwatch.repository';
import { IntegrationRepository } from '../src/repositories/integration.repository';

describe('no sample data is served', () => {
  it('an account without a connected device has no smartwatch metrics', async () => {
    expect(await new SmartwatchRepository().findAllByUser('any-user')).toEqual([]);
  });

  it('no provider is reported as connected or synced before a person links it', async () => {
    const providers = await new IntegrationRepository().findAll();
    expect(providers.length).toBeGreaterThan(0);
    for (const provider of providers) {
      expect(provider.state).toBe('disconnected');
      expect(provider.lastSync).toBeNull();
    }
  });
});
