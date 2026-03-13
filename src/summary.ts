export interface RecordedDecision {
  endpoint: string;
  blocked: boolean;
  limit?: number;
  remaining?: number;
  resetAt?: number;
  timestamp: number;
}

export interface EndpointSummary {
  endpoint: string;
  totalRequests: number;
  allowedRequests: number;
  blockedRequests: number;
  blockRate: number;
  configuredLimit?: number;
  minimumRemaining?: number;
  latestResetAt?: number;
  burstLongestStreak: number;
}

export interface SummaryOptions {
  burstWindowMs?: number;
}

export function summarizeByEndpoint(
  records: RecordedDecision[],
  options: SummaryOptions = {},
): EndpointSummary[] {
  const burstWindowMs = options.burstWindowMs ?? 1000;
  const grouped = new Map<string, RecordedDecision[]>();

  for (const record of records) {
    const items = grouped.get(record.endpoint) ?? [];
    items.push(record);
    grouped.set(record.endpoint, items);
  }

  const summaries: EndpointSummary[] = [];

  for (const [endpoint, endpointRecords] of grouped.entries()) {
    const sorted = [...endpointRecords].sort((a, b) => a.timestamp - b.timestamp);
    const totalRequests = sorted.length;
    const blockedRequests = sorted.filter((record) => record.blocked).length;
    const allowedRequests = totalRequests - blockedRequests;

    let configuredLimit: number | undefined;
    let minimumRemaining: number | undefined;
    let latestResetAt: number | undefined;
    let burstLongestStreak = 0;
    let currentBurst = 0;
    let previousTimestamp: number | undefined;

    for (const record of sorted) {
      if (configuredLimit === undefined && typeof record.limit === 'number') {
        configuredLimit = record.limit;
      }

      if (typeof record.remaining === 'number') {
        if (minimumRemaining === undefined || record.remaining < minimumRemaining) {
          minimumRemaining = record.remaining;
        }
      }

      if (typeof record.resetAt === 'number') {
        if (latestResetAt === undefined || record.resetAt > latestResetAt) {
          latestResetAt = record.resetAt;
        }
      }

      if (
        previousTimestamp === undefined ||
        record.timestamp - previousTimestamp <= burstWindowMs
      ) {
        currentBurst += 1;
      } else {
        currentBurst = 1;
      }

      if (currentBurst > burstLongestStreak) {
        burstLongestStreak = currentBurst;
      }

      previousTimestamp = record.timestamp;
    }

    summaries.push({
      endpoint,
      totalRequests,
      allowedRequests,
      blockedRequests,
      blockRate: totalRequests === 0 ? 0 : blockedRequests / totalRequests,
      configuredLimit,
      minimumRemaining,
      latestResetAt,
      burstLongestStreak,
    });
  }

  return summaries.sort((a, b) => a.endpoint.localeCompare(b.endpoint));
}
