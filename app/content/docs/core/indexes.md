---
title: 'Ramify JS Indexes Guide'
description:
  'Master indexing in Ramify JS to speed up queries with primary keys, secondary indexes, and
  multi-entry indexes for optimal performance.'
---

# Indexes

Indexes in Ramify JS are defined in your **Store Schema**. They enable O(1) lookups and efficient
sorting. Unlike some databases, you define indexes upfront when creating the store.

## Defining Indexes

Indexes are declared in the `createStore` configuration.

> [!NOTE] **Schema-Driven**: Indexes must be defined upfront in the schema. Ramify JS does not
> support dynamic index creation (e.g., via `createIndex`) after the store has been initialized.

```typescript
import { Ramify, defineCollection } from '@ramifyjs/core';

const db = new Ramify().createStore({
	users: defineCollection<User>()({
		primaryKey: 'id',
		indexes: ['email', 'active', 'stats.level'], // Single field indexes
		multiEntry: ['roles'], // Multi-entry indexes (arrays)
	}),
});
```

## Types of Indexes

### Primary Key

Every collection has exactly one primary key. It is always indexed and must be unique. Primary keys
can be a `string`, `number`, `boolean`, `Date` (compared by timestamp value), `null`, or
`undefined`.

```typescript
{
	primaryKey: 'id';
}
```

### Secondary Indexes

Added via the `indexes` array. Use these for fields you frequently query with `.where()`. Indexed
fields must be primitive values (`string`, `number`, `boolean`, `Date`, `null`, or `undefined`).
Nested properties are supported using dot notation (e.g., `'stats.level'`).

```typescript
{
	indexes: ['email', 'active', 'stats.level'];
}
```

### Multi-Entry Indexes (Tags)

Added via the `multiEntry` array. If a field contains an array of values (e.g.,
`roles: ['manager']`), a multi-entry index allows you to query for documents that contain a specific
role. Nested properties are also supported using dot notation.

> [!IMPORTANT] **Multi-Entry vs standard**: Don't put array fields in `indexes` if you want to match
> individual elements; put them in `multiEntry`.

```typescript
// Query: Find users whose 'roles' array contains 'manager'
db.users.where('roles').anyOf(['manager']).toArray();
```

## Best Practices

- **Index what you query**: If you filter by it with `where()` or sort with `sortBy()`, index it.
- **Understand the trade-off**: Indexes speed up reads and sorting, at the cost of extra work on
  writes (`add`, `put`, and `delete` update all indexes, while `update()` only updates indexes for
  fields present in `changes` unless the primary key itself changes). Memory overhead is much lower
  than copying documents because indexes store references, though high-cardinality and `multiEntry`
  indexes still allocate per-value `Map` buckets and `BTree` keys.
