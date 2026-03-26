export type RateLimitDecision = 'allowed' | 'blocked';

export interface RequestRecord {
  endpoint: string;
  method: string;
  timestamp: number;
  decision: RateLimitDecision;
  limit?: number;
  remaining?: number;
  resetAt?: number;
  requestId?: string;
  metadata?: Record<string, unknown>;
}

export interface RecordInput extends Omit<RequestRecord, 'timestamp'> {
  timestamp?: number | Date;
}

export interface RecorderOptions {
  maxRecords?: number;
}

const DEFAULT_MAX_RECORDS = 1000;

export class RateLimitRecorder {
  private readonly maxRecords: number;
  private records: RequestRecord[] = [];

  constructor(options: RecorderOptions = {}) {
    this.maxRecords = options.maxRecords ?? DEFAULT_MAX_RECORDS;
  }

  record(input: RecordInput): RequestRecord {
    const timestamp = normalizeTimestamp(input.timestamp);

    const record: RequestRecord = {
      endpoint: input.endpoint,
      method: input.method.toUpperCase(),
      timestamp,
      decision: input.decision,
      limit: input.limit,
      remaining: input.remaining,
      resetAt: input.resetAt,
      requestId: input.requestId,
      metadata: input.metadata
    };

    this.records.push(record);

    if (this.records.length > this.maxRecords) {
      this.records = this.records.slice(this.records.length - this.maxRecords);
    }

    return record;
  }

  getRecords(): RequestRecord[] {
    return [...this.records];
  }

  getRecordsForEndpoint(endpoint: string): RequestRecord[] {
    return this.records.filter((record) => record.endpoint === endpoint);
  }

  clear(): void {
    this.records = [];
  }
}

function normalizeTimestamp(value?: number | Date): number {
  if (value instanceof Date) {
    const dateValue = value.getTime();
    return Number.isFinite(dateValue) && dateValue >= 0 ? dateValue : Date.now();
  }

  if (typeof value === 'number') {
    return Number.isFinite(value) && value >= 0 ? value : Date.now();
  }

  return Date.now();
}
