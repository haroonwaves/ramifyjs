# @ramifyjs/core

Reactive, synchronous in-memory database for TypeScript and JavaScript applications.

Built for Browser, Edge runtimes, and Node.js—Ramify JS combines `O(log N)` B+Tree indexes, range &
prefix queries, lazy-clone immutability, and observable collections in a zero-dependency package.

> **Important:** **Ramify JS is an in-memory store, not a durable disk database.** Data lives in
> process memory (or browser tab session) and is cleared on restart. Need persistence? Subscribe to
> collection change events to sync with `localStorage`, IndexedDB, or external storage.

[Documentation →](https://ramifyjs.haroonwaves.com/docs)

[Benchmarks →](https://ramifyjs.haroonwaves.com/docs/guides/performance#benchmark)

[@ramifyjs/react-hooks →](https://www.npmjs.com/package/@ramifyjs/react-hooks)

[GitHub →](https://github.com/haroonwaves/ramifyjs)

## Install

```bash
npm install @ramifyjs/core
# or
pnpm add @ramifyjs/core
# or
yarn add @ramifyjs/core
```

## Quick Start

```ts
import { Ramify, defineCollection } from '@ramifyjs/core';

type User = {
	id: string;
	name: string;
	email: string;
	age: number;
	tags: string[];
};

const db = new Ramify().createStore({
	users: defineCollection<User>()({
		primaryKey: 'id',
		indexes: ['email', 'age', 'name'],
		multiEntry: ['tags'],
	}),
});

db.users.add({
	id: '1',
	name: 'Alice',
	email: 'alice@example.com',
	age: 28,
	tags: ['admin', 'ts'],
});

// Range queries, prefix search, sorting, and pagination
const adults = db.users.where('age').between(18, 65).sortBy('name').limit(10).toArray();

// Multi-entry array tag queries
const tsUsers = db.users.where('tags').anyOf(['ts', 'react']).toArray();

// Observe writes reactively
const unsubscribe = db.users.subscribe((operation, keys) => {
	console.log(operation, keys);
});
```

## Features

- **Synchronous & Fast:** Zero `async/await` or IndexedDB IPC overhead—sub-millisecond in-process
  reads and bulk writes.
- **B+Tree Indexes:** `O(log N)` ordered lookups, range operators (`gt`, `gte`, `lt`, `lte`,
  `between`), string prefix (`startsWith`), and `O(K)` sorted pagination (`sortBy`, `offset`,
  `limit`).
- **Nested & Multi-Entry Indexing:** Index dot-notation paths (e.g. `'profile.city'`) and array
  values (`multiEntry`) with `anyOf` / `allOf` / `equals`.
- **TypeScript-First Inference:** `defineCollection<T>()(schema)` validates primary keys and index
  paths at compile time without duplicating type maps.
- **Lazy-Clone Immutability:** Reads return lazy copy-on-write proxies so caller mutations never
  corrupt stored documents.
- **Zero Dependencies:** Pure TypeScript/JavaScript across Browser, Node.js, and Edge runtimes.

## License

MIT — [LICENSE](./LICENSE)
