# ratelens

A TypeScript utility for recording, inspecting, and explaining rate-limit behavior across HTTP endpoints.

`ratelens` helps you capture request metadata, summarize limit activity, and expose the results through a debug API or structured logs.

## Features

- Middleware-friendly request recording
- Endpoint-level summaries for:
  - total requests
  - allowed vs blocked traffic
  - burst intensity
  - status-code distribution
- Debug helpers for surfacing insights in an API response or logs
- Small TypeScript-first surface area with no framework lock-in

## Installation

```bash
npm install ratelens
```

## Core concepts

The library is centered around three pieces:

- `RateLensRecorder`: stores request and rate-limit decision events
- summary utilities: aggregate events into endpoint-level insights
- debug utilities: convert summaries into response-ready or log-friendly data

## Basic usage

```ts
import { RateLensRecorder, createRateLensMiddleware } from 'ratelens';

const recorder = new RateLensRecorder();

const middleware = createRateLensMiddleware(recorder, {
  getRoute(req) {
    return req.route?.path ?? req.path ?? req.url ?? 'unknown';
  },
  getMethod(req) {
    return req.method ?? 'GET';
  },
  getStatusCode(_req, res) {
    return typeof res.statusCode === 'number' ? res.statusCode : undefined;
  },
  getLimit(req, res) {
    const value = res.getHeader?.('x-ratelimit-limit');
    return value ? Number(value) : undefined;
  },
  getRemaining(req, res) {
    const value = res.getHeader?.('x-ratelimit-remaining');
    return value ? Number(value) : undefined;
  },
  getResetMs(req, res) {
    const value = res.getHeader?.('x-ratelimit-reset');
    return value ? Number(value) * 1000 : undefined;
  },
  isBlocked(_req, res) {
    return res.statusCode === 429;
  }
});
```

The middleware does not require a specific framework. It only expects request and response objects that match the accessors you provide.

## Recording events directly

If you already have rate-limit metadata available in your own middleware or gateway layer, you can record events manually:

```ts
import { RateLensRecorder } from 'ratelens';

const recorder = new RateLensRecorder();

recorder.record({
  endpoint: '/v1/search',
  method: 'GET',
  statusCode: 200,
  blocked: false,
  limit: 100,
  remaining: 42,
  resetMs: 60_000,
  timestamp: Date.now()
});

recorder.record({
  endpoint: '/v1/search',
  method: 'GET',
  statusCode: 429,
  blocked: true,
  limit: 100,
  remaining: 0,
  resetMs: 60_000,
  timestamp: Date.now()
});
```

## Generating summaries

Use the summary utilities to aggregate recorded events by endpoint.

```ts
import { summarizeRecorder } from 'ratelens';

const summary = summarizeRecorder(recorder);

console.log(summary.endpoints['GET /v1/search']);
```

A typical endpoint summary includes:

- request totals
- blocked request counts
- allowed request counts
- observed limits and remaining values
- burst metrics based on recent request clustering
- status-code counts

## Exposing a debug API

You can expose a lightweight internal endpoint for diagnostics:

```ts
import { createDebugPayload, summarizeRecorder } from 'ratelens';

app.get('/_debug/ratelimits', (_req, res) => {
  const summary = summarizeRecorder(recorder);
  res.json(createDebugPayload(summary));
});
```

Example response shape:

```json
{
  "generatedAt": "2026-01-01T12:00:00.000Z",
  "totals": {
    "requests": 1200,
    "blocked": 37,
    "allowed": 1163
  },
  "endpoints": [
    {
      "key": "GET /v1/search",
      "requests": 300,
      "blocked": 12,
      "blockRate": 0.04,
      "burstPeak": 18
    }
  ]
}
```

## Structured logging

If you prefer logs over a debug endpoint, emit the generated payload periodically:

```ts
import { createDebugPayload, summarizeRecorder } from 'ratelens';

setInterval(() => {
  const summary = summarizeRecorder(recorder);
  const payload = createDebugPayload(summary);

  console.log(JSON.stringify({
    event: 'ratelens.summary',
    ...payload
  }));
}, 60_000);
```

## Working with retention

The recorder keeps events in memory. In long-running processes, trim old events periodically if you only need recent history.

```ts
const oneHourAgo = Date.now() - 60 * 60 * 1000;
recorder.prune((event) => event.timestamp >= oneHourAgo);
```

If your version of integration uses a time-based retention strategy externally, summarize only the currently retained dataset.

## Recommended integration points

`ratelens` works well in:

- application middleware after a rate-limit decision is known
- edge services or API gateways that attach rate-limit headers
- internal tooling endpoints for support and debugging
- periodic telemetry or structured log emission jobs

## API overview

### `RateLensRecorder`

Primary event store.

Common methods:

- `record(event)`
- `getEvents()`
- `clear()`
- `prune(predicate)`

### `createRateLensMiddleware(recorder, options)`

Creates middleware that captures request metadata using accessor functions you provide.

### `summarizeRecorder(recorder)`

Builds endpoint summaries from the recorder's current event set.

### `createDebugPayload(summary)`

Transforms summary data into a compact debug payload suitable for JSON APIs or logs.

## Notes

- This package is intended for diagnostics and observability, not enforcement.
- It complements your existing rate limiter and does not make allow/block decisions itself.
- In-memory recording is simple and fast, but persistence should be handled by your application if needed.

## License

MIT
