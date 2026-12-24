// The last donations and the goal in the left column.
import {createHttpClient} from '../shared/http-client.js';
import {normalizeDonationsPayload} from '../shared/data-schema.js';
import {DATA} from './addresses.js';
import {change} from './site-state.js';

export async function loadDonations() {
  change({donationsLoading: true, donationsError: false});
  try {
    const answer = await createHttpClient({defaultTimeoutMs: 12000})
      .requestJson(DATA + 'donations-api/recent', {cache: 'no-store', retries: 1});
    change({donations: normalizeDonationsPayload(answer), donationsLoading: false});
  } catch {
    change({donationsLoading: false, donationsError: true});
  }
}
