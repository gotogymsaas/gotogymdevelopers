import { SmartwatchMetric } from '../models/smartwatch.model';

/**
 * Device readings have no real source connected yet (no provider sync is wired to this API),
 * so an account has no metrics. Returning an empty list is the truthful answer; invented
 * series are never served.
 */
export class SmartwatchRepository {
  async findAllByUser(_userId: string): Promise<SmartwatchMetric[]> {
    return [];
  }
}
