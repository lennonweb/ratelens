# ratelens

ratelens is a TypeScript utility for recording and explaining API rate-limit behavior in real time. It provides middleware-friendly request capture, endpoint summaries, and debug-friendly insight output.

## Installation

```bash
npm install
npm run build
```

## Usage

Create a small app and wire ratelens into your request flow:

```ts
import { createRateLens } from './dist';

const lens = createRateLens();
const capture = lens.middleware();

const event = capture({ method: 'GET', path: '/users', clientId: 'demo' }, {
  allowed: false,
  limit: 10,
  remaining: 0,
  retryAfterMs: 1500,
  reason: 'per-minute quota exhausted'
});

console.log(event.blocked, lens.getSummary('/users'));
console.log(JSON.stringify(lens.getDebugSnapshot(), null, 2));
```

Build the library:

```bash
npm run build
```

Lint the source:

```bash
npm run lint
```

Use the generated `dist` output from another service or framework middleware layer.
