export interface RequestMetadata {
  method: string;
  path: string;
  clientId?: string;
  timestamp?: number;
}

export interface RateLimitDecision {
  allowed: boolean;
  limit?: number;
  remaining?: number;
  retryAfterMs?: number;
  reason?: string;
}

export interface RateLimitEvent extends RequestMetadata, RateLimitDecision {
  blocked: boolean;
  observedAt: number;
}

export interface EndpointSummary {
  path: string;
  totalRequests: number;
  allowedRequests: number;
  blockedRequests: number;
  blockRate: number;
  latestRemaining?: number;
  latestLimit?: number;
  latestRetryAfterMs?: number;
  burstScore: number;
  clients: number;
  reasons: Record<string, number>;
}

export interface DebugSnapshot {
  generatedAt: number;
  totals: {
    requests: number;
    blocked: number;
    endpoints: number;
  };
  endpoints: EndpointSummary[];
  recentEvents: RateLimitEvent[];
}

export interface StructuredLogRecord {
  level: 'debug';
  type: 'ratelens.rate_limit_event';
  message: string;
  event: RateLimitEvent;
  summary: EndpointSummary;
}

export interface RateLensOptions {
  maxRecentEvents?: number;
  now?: () => number;
}

interface EndpointState {
  events: RateLimitEvent[];
  reasons: Map<string, number>;
  clients: Set<string>;
}

const DEFAULT_MAX_RECENT_EVENTS = 250;
const BURST_WINDOW_MS = 1000;

export class RateLens {
  private readonly endpoints = new Map<string, EndpointState>();
  private readonly recentEvents: RateLimitEvent[] = [];
  private readonly maxRecentEvents: number;
  private readonly now: () => number;

  public constructor(options: RateLensOptions = {}) {
    this.maxRecentEvents = options.maxRecentEvents ?? DEFAULT_MAX_RECENT_EVENTS;
    this.now = options.now ?? (() => Date.now());
  }

  public record(metadata: RequestMetadata, decision: RateLimitDecision): RateLimitEvent {
    const observedAt = metadata.timestamp ?? this.now();
    const event: RateLimitEvent = {
      ...metadata,
      ...decision,
      blocked: !decision.allowed,
      observedAt
    };

    const state = this.getOrCreateState(metadata.path);
    state.events.push(event);

    if (metadata.clientId) {
      state.clients.add(metadata.clientId);
    }

    if (decision.reason) {
      state.reasons.set(decision.reason, (state.reasons.get(decision.reason) ?? 0) + 1);
    }

    this.recentEvents.push(event);
    if (this.recentEvents.length > this.maxRecentEvents) {
      this.recentEvents.shift();
    }

    return event;
  }

  public middleware() {
    return (metadata: RequestMetadata, decision: RateLimitDecision): RateLimitEvent => {
      return this.record(metadata, decision);
    };
  }

  public getSummary(path: string): EndpointSummary | undefined {
    const state = this.endpoints.get(path);
    if (!state) {
      return undefined;
    }

    const totalRequests = state.events.length;
    const blockedRequests = state.events.filter((event) => event.blocked).length;
    const allowedRequests = totalRequests - blockedRequests;
    const latest = state.events[state.events.length - 1];

    return {
      path,
      totalRequests,
      allowedRequests,
      blockedRequests,
      blockRate: totalRequests === 0 ? 0 : blockedRequests / totalRequests,
      latestRemaining: latest?.remaining,
      latestLimit: latest?.limit,
      latestRetryAfterMs: latest?.retryAfterMs,
      burstScore: this.calculateBurstScore(state.events),
      clients: state.clients.size,
      reasons: Object.fromEntries(state.reasons.entries())
    };
  }

  public getAllSummaries(): EndpointSummary[] {
    return Array.from(this.endpoints.keys())
      .sort()
      .map((path) => this.getSummary(path))
      .filter((summary): summary is EndpointSummary => summary !== undefined);
  }

  public getDebugSnapshot(): DebugSnapshot {
    const endpoints = this.getAllSummaries();
    const blocked = this.recentEvents.filter((event) => event.blocked).length;

    return {
      generatedAt: this.now(),
      totals: {
        requests: this.recentEvents.length,
        blocked,
        endpoints: endpoints.length
      },
      endpoints,
      recentEvents: [...this.recentEvents]
    };
  }

  public toStructuredLog(event: RateLimitEvent): StructuredLogRecord {
    const summary = this.getSummary(event.path) ?? {
      path: event.path,
      totalRequests: 0,
      allowedRequests: 0,
      blockedRequests: 0,
      blockRate: 0,
      burstScore: 0,
      clients: 0,
      reasons: {}
    };

    return {
      level: 'debug',
      type: 'ratelens.rate_limit_event',
      message: event.blocked
        ? `Rate limit blocked request on ${event.path}`
        : `Rate limit allowed request on ${event.path}`,
      event,
      summary
    };
  }

  private getOrCreateState(path: string): EndpointState {
    const existing = this.endpoints.get(path);
    if (existing) {
      return existing;
    }

    const created: EndpointState = {
      events: [],
      reasons: new Map<string, number>(),
      clients: new Set<string>()
    };

    this.endpoints.set(path, created);
    return created;
  }

  private calculateBurstScore(events: RateLimitEvent[]): number {
    if (events.length < 2) {
      return events.length;
    }

    let bursts = 1;
    let currentBurst = 1;

    for (let index = 1; index < events.length; index += 1) {
      const previous = events[index - 1];
      const current = events[index];
      const delta = current.observedAt - previous.observedAt;

      if (delta <= BURST_WINDOW_MS) {
        currentBurst += 1;
      } else {
        bursts = Math.max(bursts, currentBurst);
        currentBurst = 1;
      }
    }

    return Math.max(bursts, currentBurst);
  }
}

export function createRateLens(options: RateLensOptions = {}): RateLens {
  return new RateLens(options);
}
