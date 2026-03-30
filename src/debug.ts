import { summarizeEndpointRecords, summarizeRecorder } from './summary';
import type { EndpointSummary, RecorderSnapshot } from './summary';

export interface DebugResponseOptions {
  endpoint?: string;
  includeRecords?: boolean;
}

export interface DebugResponse {
  generatedAt: string;
  endpoint?: string;
  summary: EndpointSummary | ReturnType<typeof summarizeRecorder>;
  records?: RecorderSnapshot['records'];
}

export function createDebugResponse(
  snapshot: RecorderSnapshot,
  options: DebugResponseOptions = {}
): DebugResponse {
  const { endpoint, includeRecords = false } = options;

  if (endpoint) {
    const records = snapshot.records.filter((record) => record.endpoint === endpoint);

    return {
      generatedAt: new Date().toISOString(),
      endpoint,
      summary: summarizeEndpointRecords(endpoint, records),
      ...(includeRecords ? { records } : {})
    };
  }

  return {
    generatedAt: new Date().toISOString(),
    summary: summarizeRecorder(snapshot),
    ...(includeRecords ? { records: snapshot.records } : {})
  };
}

export function formatDebugResponse(response: DebugResponse): string {
  return JSON.stringify(response, null, 2);
}
