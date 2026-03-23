export type RateLimitDecision = 'allowed' | 'blocked';

export interface RequestMetadata {
  endpoint: string;
  method?: string;
  key?: string;
  timestamp?: number;
  limit?: number;
  remaining?: number;
  reset?: number;
  decision: RateLimitDecision;
  reason?: string;
  statusCode?: number;
}

export interface RecordedRequest {
  endpoint: string;
  method: string;
  key?: string;
  timestamp: number;
  limit?: number;
  remaining?: number;
  reset?: number;
  decision: RateLimitDecision;
  reason?: string;
  statusCode?: number;
}

export interface RecorderOptions {
  maxEntries?: number;
}

export interface RateLimitSnapshot {
  limit?: number;
  remaining?: number;
  reset?: number;
}

export function normalizeMethod(method?: string): string {
  return (method || 'GET').toUpperCase();
}

export function normalizeTimestamp(timestamp?: number): number {
  return typeof timestamp === 'number' ? timestamp : Date.now();
}

export function normalizeRateLimitValue(value?: number): number | undefined {
  return typeof value === 'number' && Number.isFinite(value) ? value : undefined;
}

export function normalizeRateLimitSnapshot(snapshot: RateLimitSnapshot = {}): RateLimitSnapshot {
  return {
    limit: normalizeRateLimitValue(snapshot.limit),
    remaining: normalizeRateLimitValue(snapshot.remaining),
    reset: normalizeRateLimitValue(snapshot.reset)
  };
}

export function normalizeRequest(metadata: RequestMetadata): RecordedRequest {
  const snapshot = normalizeRateLimitSnapshot({
    limit: metadata.limit,
    remaining: metadata.remaining,
    reset: metadata.reset
  });

  return {
    endpoint: metadata.endpoint,
    method: normalizeMethod(metadata.method),
    key: metadata.key,
    timestamp: normalizeTimestamp(metadata.timestamp),
    limit: snapshot.limit,
    remaining: snapshot.remaining,
    reset: snapshot.reset,
    decision: metadata.decision,
    reason: metadata.reason,
    statusCode: metadata.statusCode
  };
}

export class RateLimitRecorder {
  private readonly entries: RecordedRequest[] = [];
  private readonly maxEntries: number;

  constructor(options: RecorderOptions = {}) {
    this.maxEntries = options.maxEntries ?? 1000;
  }

  record(metadata: RequestMetadata): RecordedRequest {
    const entry = normalizeRequest(metadata);

    this.entries.push(entry);

    if (this.entries.length > this.maxEntries) {
      this.entries.splice(0, this.entries.length - this.maxEntries);
    }

    return entry;
  }

  getEntries(): RecordedRequest[] {
    return [...this.entries];
  }

  clear(): void {
    this.entries.length = 0;
  }
}
