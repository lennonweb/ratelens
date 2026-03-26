import { RequestRecord } from './recorder';

export interface EndpointSummary {
  endpoint: string;
  totalRequests: number;
  allowedRequests: number;
  blockedRequests: number;
  blockRate: number;
  burstPeak: number;
  firstSeenAt?: number;
  lastSeenAt?: number;
  windowMs?: number;
}

export function summarizeByEndpoint(records: RequestRecord[]): EndpointSummary[] {
  const grouped = new Map<string, RequestRecord[]>();

  for (const record of records) {
    const existing = grouped.get(record.endpoint) ?? [];
    existing.push(record);
    grouped.set(record.endpoint, existing);
  }

  return Array.from(grouped.entries()).map(([endpoint, endpointRecords]) =>
    summarizeEndpoint(endpoint, endpointRecords)
  );
}

export function summarizeEndpoint(endpoint: string, records: RequestRecord[]): EndpointSummary {
  const endpointRecords = records
    .filter((record) => record.endpoint === endpoint)
    .filter((record) => Number.isFinite(record.timestamp) && record.timestamp >= 0)
    .sort((a, b) => a.timestamp - b.timestamp);

  const totalRequests = endpointRecords.length;
  const blockedRequests = endpointRecords.filter((record) => record.decision === 'blocked').length;
  const allowedRequests = totalRequests - blockedRequests;
  const blockRate = totalRequests === 0 ? 0 : blockedRequests / totalRequests;
  const firstSeenAt = endpointRecords[0]?.timestamp;
  const lastSeenAt = endpointRecords[endpointRecords.length - 1]?.timestamp;
  const windowMs =
    firstSeenAt === undefined || lastSeenAt === undefined
      ? undefined
      : Math.max(0, lastSeenAt - firstSeenAt);

  return {
    endpoint,
    totalRequests,
    allowedRequests,
    blockedRequests,
    blockRate,
    burstPeak: calculateBurstPeak(endpointRecords),
    firstSeenAt,
    lastSeenAt,
    windowMs
  };
}

function calculateBurstPeak(records: RequestRecord[], bucketMs = 1000): number {
  if (records.length === 0) {
    return 0;
  }

  const counts = new Map<number, number>();

  for (const record of records) {
    if (!Number.isFinite(record.timestamp) || record.timestamp < 0) {
      continue;
    }

    const bucket = Math.floor(record.timestamp / bucketMs) * bucketMs;
    counts.set(bucket, (counts.get(bucket) ?? 0) + 1);
  }

  return Math.max(0, ...counts.values());
}
