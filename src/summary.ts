import { RecordedRequest } from './recorder';

export interface EndpointSummary {
  endpoint: string;
  totalRequests: number;
  allowedRequests: number;
  blockedRequests: number;
  latestLimit?: number;
  latestRemaining?: number;
  latestReset?: number;
  burstCount: number;
}

export function summarizeByEndpoint(entries: RecordedRequest[]): EndpointSummary[] {
  const byEndpoint = new Map<string, EndpointSummary>();

  for (const entry of entries) {
    const existing = byEndpoint.get(entry.endpoint) ?? {
      endpoint: entry.endpoint,
      totalRequests: 0,
      allowedRequests: 0,
      blockedRequests: 0,
      latestLimit: undefined,
      latestRemaining: undefined,
      latestReset: undefined,
      burstCount: 0
    };

    existing.totalRequests += 1;

    if (entry.decision === 'blocked') {
      existing.blockedRequests += 1;
    } else {
      existing.allowedRequests += 1;
    }

    if (typeof entry.limit === 'number') {
      existing.latestLimit = entry.limit;
    }

    if (typeof entry.remaining === 'number') {
      existing.latestRemaining = entry.remaining;
      if (entry.remaining <= 0 && entry.decision === 'allowed') {
        existing.burstCount += 1;
      }
    }

    if (typeof entry.reset === 'number') {
      existing.latestReset = entry.reset;
    }

    byEndpoint.set(entry.endpoint, existing);
  }

  return Array.from(byEndpoint.values()).sort((left, right) =>
    left.endpoint.localeCompare(right.endpoint)
  );
}
