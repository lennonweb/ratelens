import {
  EndpointSummary,
  summarizeByEndpoint,
  summarizeEndpoint,
  type EndpointInsight,
  type SummaryInput
} from './summary';

export interface DebugEndpointInsight extends EndpointInsight {
  endpoint: string;
}

export interface DebugInsights {
  generatedAt: string;
  totals: {
    endpoints: number;
    requests: number;
    allowed: number;
    blocked: number;
    blockRate: number;
  };
  endpoints: DebugEndpointInsight[];
}

function toDebugEndpointInsight(endpoint: string, summary: EndpointSummary): DebugEndpointInsight {
  return {
    endpoint,
    totalRequests: summary.totalRequests,
    allowedRequests: summary.allowedRequests,
    blockedRequests: summary.blockedRequests,
    blockRate: summary.blockRate,
    limitHits: summary.limitHits,
    burstCount: summary.burstCount
  };
}

export function createDebugInsights(records: SummaryInput[]): DebugInsights {
  const grouped = summarizeByEndpoint(records);
  const endpoints = Object.entries(grouped)
    .map(([endpoint, summary]) => toDebugEndpointInsight(endpoint, summary))
    .sort((left, right) => {
      if (right.blockedRequests !== left.blockedRequests) {
        return right.blockedRequests - left.blockedRequests;
      }

      return right.totalRequests - left.totalRequests;
    });

  const totals = endpoints.reduce(
    (accumulator, endpoint) => {
      accumulator.requests += endpoint.totalRequests;
      accumulator.allowed += endpoint.allowedRequests;
      accumulator.blocked += endpoint.blockedRequests;
      return accumulator;
    },
    {
      requests: 0,
      allowed: 0,
      blocked: 0
    }
  );

  return {
    generatedAt: new Date().toISOString(),
    totals: {
      endpoints: endpoints.length,
      requests: totals.requests,
      allowed: totals.allowed,
      blocked: totals.blocked,
      blockRate: totals.requests === 0 ? 0 : totals.blocked / totals.requests
    },
    endpoints
  };
}

export function createEndpointDebugInsight(endpoint: string, records: SummaryInput[]): DebugEndpointInsight {
  const summary = summarizeEndpoint(records);
  return toDebugEndpointInsight(endpoint, summary);
}
