# Ramify JS

Reactive, synchronous in-memory database for TypeScript and JavaScript applications.

Built for Browser, Edge runtimes, and Node.js—Ramify JS gives you `O(log N)` B+Tree indexes, fluent
range & prefix queries, lazy-clone immutability, and `useSyncExternalStore`-backed React hooks with
zero runtime dependencies.

> [!IMPORTANT] **Ramify JS is not a durable database.** It is designed for in-process data
> management, request-scoped caching, and transient state. Data is lost when the process or page is
> terminated.

## Packages

- [`@ramifyjs/core`](./packages/core/README.md) — Core synchronous in-memory store, B+Tree indexes,
  query engine, and observers
- [`@ramifyjs/react-hooks`](./packages/react-hooks/README.md) — `useLiveQuery` hook for React 18+

## Quick Example

```ts
import { Ramify, defineCollection } from '@ramifyjs/core';

type User = { id: string; name: string; age: number };

const db = new Ramify().createStore({
	users: defineCollection<User>()({
		primaryKey: 'id',
		indexes: ['name', 'age'],
	}),
});

db.users.add({ id: '1', name: 'Alice', age: 28 });
const adults = db.users.where('age').gte(18).sortBy('name').toArray();
```

## Documentation

- [Main Documentation](https://ramifyjs.haroonwaves.com/docs)
- [Getting Started](https://ramifyjs.haroonwaves.com/docs/getting-started)
- [React Hooks API](https://ramifyjs.haroonwaves.com/docs/api/react-hooks)
- [Benchmarks](https://ramifyjs.haroonwaves.com/docs/guides/performance#benchmark)

## Development

This is a monorepo managed with pnpm workspaces.

```bash
# Install dependencies
pnpm install

# Build all packages
pnpm build

# Run tests
pnpm test

# Run type checking
pnpm type-check

# Run linting
pnpm lint

# Format code
pnpm format

# Run full validation (lint, format check, type-check, and tests)
pnpm check

# Run benchmarks (default: 100k records)
pnpm benchmark
```

# Contributing

Fork the Project

## Branching Strategy

- Feature branches: `feature/*`
  ```bash
  git checkout -b feature/YOUR-BRANCH-NAME
  ```
- Bug fix branches: `fix/*`
  ```bash
  git checkout -b fix/YOUR-BRANCH-NAME
  ```

## Commit Message Format

All commits follow [Conventional Commits](https://www.conventionalcommits.org/):

```
type(scope): subject

[optional body]
```

### Examples

```bash
feat(core): support for reactive queries
fix(react): infinite loop in useLiveQuery
docs(app): update query api documentation
```

## Development Workflow

1. Create your Feature Branch `git checkout -b feature/YOUR-BRANCH-NAME` from the `main` branch
2. Push to the Branch `git push origin feature/YOUR-BRANCH-NAME`
3. Open a Pull Request against the `main` branch

## License

[LICENSE](/LICENSE)
