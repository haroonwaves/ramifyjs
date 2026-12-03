# @ramifyjs/react-hooks

Reactive React hooks for [Ramify JS](https://www.npmjs.com/package/@ramifyjs/core)—powered by
`useSyncExternalStore`.

Subscribe React components to Ramify collections with synchronous initial renders, StrictMode & SSR
safety, and standard React dependency arrays.

[Documentation →](https://ramifyjs.haroonwaves.com/docs/api/react-hooks)

[Benchmarks →](https://ramifyjs.haroonwaves.com/docs/guides/performance#benchmark)

[@ramifyjs/core →](https://www.npmjs.com/package/@ramifyjs/core)

[GitHub →](https://github.com/haroonwaves/ramifyjs)

## Install

```bash
npm install @ramifyjs/react-hooks @ramifyjs/core
# or
pnpm add @ramifyjs/react-hooks @ramifyjs/core
# or
yarn add @ramifyjs/react-hooks @ramifyjs/core
```

## Usage

Pass every queried Ramify collection and any external React prop/state used inside your callback in
the `deps` array—just like `useEffect` or `useMemo`.

### Single Collection

```tsx
import { useLiveQuery } from '@ramifyjs/react-hooks';
import { db } from './db';

function ActiveUsers() {
	const users = useLiveQuery(
		() => db.users.where('age').gte(18).sortBy('name').toArray(),
		[db.users]
	);

	return (
		<ul>
			{users.map((user) => (
				<li key={user.id}>{user.name}</li>
			))}
		</ul>
	);
}
```

### Multiple Collections & React Props

```tsx
import { useLiveQuery } from '@ramifyjs/react-hooks';
import { db } from './db';

function UserProfile({ userId }: { userId: string }) {
	const data = useLiveQuery(
		() => ({
			user: db.users.get(userId),
			posts: db.posts.where('userId').equals(userId).toArray(),
		}),
		[db.users, db.posts, userId]
	);

	return (
		<div>
			<h2>{data.user?.name}</h2>
			<p>{data.posts.length} posts</p>
		</div>
	);
}
```

## Upgrading from `0.0.x` to `1.0.0`

`useLiveQuery` now accepts a single flat `deps` array instead of `{ collections, others }` and
renders synchronously on mount via `useSyncExternalStore`:

```ts
// Before (0.0.x)
useLiveQuery(() => db.users.get(userId), {
	collections: [db.users],
	others: [userId],
});

// Now (1.0.0)
useLiveQuery(() => db.users.get(userId), [db.users, userId]);
```

## Features

- **Concurrent & SSR Safe:** Built on `useSyncExternalStore` with synchronous snapshot caching (no
  `undefined` flash on mount).
- **Familiar `deps` API:** Automatically separates subscribable collections from React dependencies
  in a single `[collection, prop]` array.
- **Type-Safe:** Infers return types directly from your synchronous query callback.

## License

MIT — [LICENSE](./LICENSE)
