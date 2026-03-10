export type RateLimitDecision = 'allowed' | 'blocked';

export interface RateLimitWindow {
  limit?: number;
  remaining?: number;
  resetAt?: string;
  retryAfterMs?: number;
}

export interface RateLimitEvent {
  endpoint: string;
  method: string;
  decision: RateLimitDecision;
  timestamp: string;
  statusCode?: number;
  durationMs?: number;
  identifier?: string;
  source?: string;
  window?: RateLimitWindow;
  metadata?: Record<string, string | number | boolean | null>;
}

export interface RateLimitRecorder {
  record(event: RateLimitEvent): void;
  list(): RateLimitEvent[];
  clear(): void;
  size(): number;
}

export interface InMemoryRateLimitRecorderOptions {
  maxEvents?: number;
}

export class InMemoryRateLimitRecorder implements RateLimitRecorder {
  private readonly maxEvents: number;

  private readonly events: RateLimitEvent[] = [];

  constructor(options: InMemoryRateLimitRecorderOptions = {}) {
    this.maxEvents = Math.max(1, options.maxEvents ?? 1000);
  }

  record(event: RateLimitEvent): void {
    this.events.push({
      ...event,
      timestamp: event.timestamp ?? new Date().toISOString(),
      metadata: event.metadata ? { ...event.metadata } : undefined,
      window: event.window ? { ...event.window } : undefined
    });

    if (this.events.length > this.maxEvents) {
      this.events.splice(0, this.events.length - this.maxEvents);
    }
  }

  list(): RateLimitEvent[] {
    return this.events.map((event) => ({
      ...event,
      metadata: event.metadata ? { ...event.metadata } : undefined,
      window: event.window ? { ...event.window } : undefined
    }));
  }

  clear(): void {
    this.events.length = 0;
  }

  size(): number {
    return this.events.length;
  }
}
