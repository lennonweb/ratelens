import { RateLimitRecord } from './recorder';

export interface EndpointSummary {
  endpoint: string;
  totalRequests: number;
  allowedRequests: number;
  blockedRequests: number;
  burstCount: number;
  limitHits: number;
  windowStartedAt?: string;
  lastSeenAt?: string;
}

export interface SummaryOptions {
  burstThreshold?: number;
  windowMs?: number;
}

interface MutableEndpointSummary {
  endpoint: string;
  totalRequests: number;
  allowedRequests: number;
  blockedRequests: number;
  burstCount: number;
  limitHits: number;
  windowStartedAt?: number;
  lastSeenAt?: number;
}

const DEFAULT_BURST_THRESHOLD = 5;
const DEFAULT_WINDOW_MS = 60_000;

export function summarizeByEndpoint(
  records: RateLimitRecord[],
  options: SummaryOptions = {}
): EndpointSummary[] {
  const burstThreshold = options.burstThreshold ?? DEFAULT_BURST_THRESHOLD;
  const windowMs = options.windowMs ?? DEFAULT_WINDOW_MS;
  const summaries = new Map<string, MutableEndpointSummary>();

  for (const record of records) {
    const key = record.endpoint;
    const timestamp = getRecordTimestamp(record);
    const summary = summaries.get(key) ?? createSummary(key, timestamp);

    if (summary.windowStartedAt === undefined) {
      summary.windowStartedAt = timestamp;
    }

    if (timestamp - summary.windowStartedAt >= windowMs) {
      summary.windowStartedAt = timestamp;
      summary.burstCount = 0;
    }

    summary.totalRequests += 1;
    summary.lastSeenAt = timestamp;

    if (record.allowed) {
      summary.allowedRequests += 1;
    } else {
      summary.blockedRequests += 1;
      summary.limitHits += 1;
    }

    if (summary.totalRequests >= burstThreshold) {
      summary.burstCount += 1;
    }

    summaries.set(key, summary);
  }

  return Array.from(summaries.values()).map(toEndpointSummary);
}

function createSummary(endpoint: string, timestamp: number): MutableEndpointSummary {
  return {
    endpoint,
    totalRequests: 0,
    allowedRequests: 0,
    blockedRequests: 0,
    burstCount: 0,
    limitHits: 0,
    windowStartedAt: timestamp,
    lastSeenAt: timestamp
  };
}

function toEndpointSummary(summary: MutableEndpointSummary): EndpointSummary {
  return {
    endpoint: summary.endpoint,
    totalRequests: summary.totalRequests,
    allowedRequests: summary.allowedRequests,
    blockedRequests: summary.blockedRequests,
    burstCount: summary.burstCount,
    limitHits: summary.limitHits,
    windowStartedAt: toIsoString(summary.windowStartedAt),
    lastSeenAt: toIsoString(summary.lastSeenAt)
  };
}

function toIsoString(value?: number): string | undefined {
  return value === undefined ? undefined : new Date(value).toISOString();
}

function getRecordTimestamp(record: RateLimitRecord): number {
  const rawTimestamp = (record as RateLimitRecord & { timestamp?: string | number | Date }).timestamp;

  if (rawTimestamp instanceof Date) {
    return rawTimestamp.getTime();
  }

  if (typeof rawTimestamp === 'number') {
    return rawTimestamp;
  }

  if (typeof rawTimestamp === 'string') {
    const parsed = Date.parse(rawTimestamp);
    if (!Number.isNaN(parsed)) {
      return parsed;
    }
  }

  return Date.now();
}
