---
title: 'Ramify JS React Hooks'
description:
  'Build reactive React applications with Ramify JS using the useLiveQuery hook for automatic UI
  updates when data changes.'
---

# React Hooks

Ramify JS exposes a single powerful hook `useLiveQuery` that enables any functional component to
reactively update when database content changes.

---

## `useLiveQuery<T>(callback, deps)`

Executes the callback immediately and re-executes it whenever any dependent collection or React
dependency changes.

**Example:**

```typescript
import { useLiveQuery } from '@ramifyjs/react-hooks';

function MyComponent() {
	const data = useLiveQuery(
		() => {
			// Your query logic here
			return db.users.where('status').equals('active').toArray();
		},
		// List every collection and React value referenced inside the callback
		[db.users]
	);

	return <div>{data?.length}</div>;
}
```

**Parameters:**

1. **`callback`**: `() => T`
   - A synchronous function that queries the database
   - Runs on mount and whenever dependencies change
   - Should return the query result
   - **Performance Note**: The callback re-runs on database changes and dependency changes. Keep it
     fast. For expensive transformations, use `useMemo` on the query result rather than in the
     callback.

2. **`deps`**: `readonly unknown[]` (works just like React's `useEffect` / `useMemo` dependency
   array)
   - Include **every Ramify collection** (`Subscribable`) queried inside the callback (e.g.
     `db.users`)
   - Include **every React prop, state value, or outer variable** used inside the callback (e.g.
     `userId`)
   - `useLiveQuery` automatically separates subscribable collections (to observe `create`, `update`,
     `delete`, and `clear` events) from standard React dependencies
   - **Important**: If you omit a queried collection or outer variable from `deps`, the component
     won't update when that data changes

Where `Subscribable` is defined as:

```typescript
type Subscribable = {
	subscribe: (cb: () => void | Promise<void>) => () => void;
};
```

**Returns:** `T`

- Executes `callback()` synchronously during the initial render and returns its result directly
- Re-runs whenever any subscribed collection in `deps` emits a change (`create`, `update`, `delete`,
  or `clear`) or any React value in `deps` changes

---

## Usage Patterns

### Reactive Query

Query all documents matching a criteria and reactively update when the collection changes.

```typescript
function ActiveUsers() {
	const activeUsers = useLiveQuery(() => db.users.where({ status: 'active' }).toArray(), [db.users]);

	return (
		<div>
			<h2>Active Users: {activeUsers?.length ?? 0}</h2>
			{activeUsers?.map((user) => (
				<div key={user.id}>{user.name}</div>
			))}
		</div>
	);
}
```

---

### Multiple Collections & React Props

Query across multiple collections and pass both collections and React dependencies in the same
`deps` array.

```typescript
function UserMessages({ userId }: { userId: string }) {
	const data = useLiveQuery(
		() => {
			const user = db.users.get(userId);
			const messages = db.messages.where('senderId').equals(userId).toArray();
			return { user, messages };
		},
		[db.users, db.messages, userId]
	);

	return (
		<div>
			<h1>{data?.user?.name}</h1>
			<h2>Messages: {data?.messages?.length ?? 0}</h2>
			{data?.messages?.map((message) => (
				<div key={message.id}>{message.content}</div>
			))}
		</div>
	);
}
```

---
