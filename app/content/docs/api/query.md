---
title: 'Ramify JS Query API'
description:
  'Master the Ramify JS query API with complete syntax reference for filtering, sorting, pagination.'
---

# Query API

Queries in Ramify JS are built using a **fluent interface**. You start a query with `.where()`,
chain operators, and execute it with a termination method (like `toArray()` or `first()`).

---

## Starting a Query

### `where(field)`

Target a specific field for filtering operations.

**Example:**

```typescript
db.users.where('email').equals('alice@example.com');
```

**Parameters:**

- **`field`**: `keyof T | NestedKeyOf<T>` - The field name or dot-notation path to query

**Returns:** `WhereStage<T, K> | WhereStageNested<T, K>` - A query stage with filtering operators

---

### `where(criteria)`

Match fields by strict equality (deep equality for arrays).

**Example:**

```typescript
// Exact match (including booleans, numbers, Dates, or arrays)
db.users.where({ status: 'active', active: false, roles: ['admin'] });
```

**Parameters:**

- **`criteria`**: `Criteria<T>` - An object with field-value pairs to match

Where `Criteria<T>` is defined as:

```typescript
export type Criteria<T> = {
	[K in keyof T]?: T[K];
} & {
	[K in NestedKeyOf<T>]?: K extends keyof T ? T[K] : GetNestedType<T, K>;
};
```

**Returns:** `ExecutableStage<T>` - An executable query stage

---

## Filtering Methods

Available after `where(field)`.

### `equals(value)`

Exact match for the specified field.

**Example:**

```typescript
db.users.where('status').equals('active').toArray();

// Same as
// db.users.where({ status: 'active' }).toArray();
```

**Parameters:**

- **`value`**: `T[K]` - The value to match

**Returns:** `ExecutableStage<T>` - An executable query stage

---

### `anyOf(values)`

Match any value in the provided array.

**Example:**

```typescript
db.users.where('status').anyOf(['inactive', 'banned']).toArray();
```

**Parameters:**

- **`values`**: Array of values - Match documents where the field equals any of these values

**Returns:** `ExecutableStage<T>` - An executable query stage

---

### `allOf(values)`

Match all values in the provided array (for multi-entry indexes).

**Example:**

```typescript
// Assuming 'roles' is a multi-entry index
db.users.where('roles').allOf(['admin', 'moderator']).toArray();
```

**Parameters:**

- **`values`**: Array of values - Match documents where the field contains all of these values

**Returns:** `ExecutableStage<T>` - An executable query stage

**Note:** This is primarily useful for multi-entry indexed array fields (and is only available on
array fields).

---

### `gt(value)` / `gte(value)` / `lt(value)` / `lte(value)`

Range comparisons for `number`, `string`, and `Date` fields executed in $O(\log N + K)$ over the
sorted B+Tree index. `null`, `undefined`, and `NaN` values are excluded automatically.

**Example:**

```typescript
db.users.where('age').gte(18).toArray();
db.events.where('createdAt').lt(new Date('2026-06-01T00:00:00Z')).limit(20).toArray();
```

**Returns:** `ExecutableStage<T>`

---

### `between(lower, upper)`

Match `number`, `string`, or `Date` values within an inclusive range (`lower <= value <= upper`).

**Example:**

```typescript
db.users.where('age').between(18, 64).toArray();
```

**Parameters:**

- **`lower`**: `number | string | Date` - Inclusive lower bound
- **`upper`**: `number | string | Date` - Inclusive upper bound

**Returns:** `ExecutableStage<T>`

---

### `startsWith(prefix)`

Match `string` (or `string[]` multi-entry) values starting with `prefix` in $O(\log N + K)$ over the
sorted B+Tree index.

**Example:**

```typescript
db.users.where('name').startsWith('Al').toArray();
```

**Parameters:**

- **`prefix`**: `string` - String prefix to match

**Returns:** `ExecutableStage<T>`

---

## Modifiers

Chain these to sort, paginate, or apply additional filtering.

### `sortBy(field)`

Sort results by the specified field in ascending order. Supports both top-level and nested fields
(using dot notation). The field must be a primary key or an index (throws otherwise). Direct
`sortBy()` calls stream from a balanced B+Tree index (making `.limit()` queries
$O(\text{offset} + \text{limit})$), while filtered `where()` queries sort the matching subset.

**Example:**

```typescript
db.users.where('status').equals('active').sortBy('name').toArray();

// Nested field sorting
db.users.sortBy('stats.score').toArray();
```

**Parameters:**

- **`field`**: `keyof T | NestedKeyOf<T>` - The field or nested path to sort by

**Returns:** `OrderableStage<T>` - An orderable query stage (supports `.reverse()`)

---

### `reverse()`

Reverse the sort order (only available after `sortBy()`).

**Example:**

```typescript
db.users.where('status').equals('active').sortBy('name').reverse().toArray(); // Descending order
```

**Parameters:** None

**Returns:** `SortedStage<T>` - A reversed query stage (disallows `.sortBy()`, `.filter()`, and
duplicate `.reverse()`)

---

### `limit(n)`

Take the first N results.

**Example:**

```typescript
db.users.where('status').equals('active').limit(10).toArray();
```

**Parameters:**

- **`count`**: `number` - Maximum number of results to return

**Returns:** `LimitedStage<T>` - A limited query stage (allows `.offset()`, disallows `.sortBy()`
and duplicate `.limit()`)

---

### `offset(n)`

Skip the first N results.

**Example:**

```typescript
db.users.where('status').equals('active').limit(10).offset(10).toArray();
```

**Parameters:**

- **`count`**: `number` - Number of results to skip

**Returns:** `OffsetStage<T>` - A paginated query stage (allows `.limit()`, disallows `.sortBy()`
and duplicate `.offset()`)

---

### `filter(callback)`

Apply an arbitrary JavaScript filter. This runs **after** index queries.

**Example:**

```typescript
db.users
	.where({ status: 'active' })
	.filter((u) => u.email.endsWith('@company.com') && u.roles.length > 1)
	.toArray();
```

**Parameters:**

- **`callback`**: `(document: T) => boolean` - Predicate function to filter documents

**Returns:** `ExecutableStage<T>` - An executable query stage

---

## Execution Methods

Terminate the query chain and get results.

### `toArray()`

Returns all matching documents as an array.

**Example:**

```typescript
const activeUsers = db.users.where({ status: 'active' }).toArray();
```

**Parameters:** None

**Returns:** `T[]` - Array of matching documents

---

### `first()`

Returns the first matching document.

**Example:**

```typescript
const firstAdmin = db.users.where('roles').anyOf(['admin']).first();
```

**Parameters:** None

**Returns:** `T | undefined` - The first matching document, or `undefined` if no matches

---

### `last()`

Returns the last matching document.

**Example:**

```typescript
const lastUser = db.users.where({ status: 'active' }).sortBy('createdAt').last();
```

**Parameters:** None

**Returns:** `T | undefined` - The last matching document, or `undefined` if no matches

---

### `count()`

Returns the number of matching documents.

**Example:**

```typescript
const activeCount = db.users.where({ status: 'active' }).count();
```

**Parameters:** None

**Returns:** `number` - The count of matching documents

---

### `delete()`

Deletes all matching documents.

**Example:**

```typescript
const deleted = db.users.where('status').anyOf(['inactive', 'banned']).delete();
console.log(`Deleted userIds:`, deleted.filter(Boolean));
```

**Parameters:** None

**Returns:** `Array<T[Pk] | undefined>` - Array of deleted primary keys

---

### `modify(changes)`

Updates all matching documents with the specified changes.

**Example:**

```typescript
const modified = db.users.where('status').equals('pending').modify({ status: 'active' });
console.log(`Modified userIds:`, modified.filter(Boolean));
```

**Parameters:**

- **`changes`**: `Partial<T>` - An object containing the fields to update

**Returns:** `Array<T[Pk] | undefined>` - Array of modified primary keys

---

## Query Stages

The query API uses a type-safe fluent interface with different stages:

### `WhereStage<T, K>`

Available after `where(field)`. Exposes operators valid for the field type:

- `equals(value)` / `anyOf(values)` (all fields)
- `allOf(values)` (array / multi-entry fields)
- `gt(value)` / `gte(value)` / `lt(value)` / `lte(value)` / `between(lower, upper)` (`number`,
  `string`, `Date`)
- `startsWith(prefix)` (`string`)

### `ExecutableStage<T>`

Available after applying a filter or using `where(criteria)`. Provides:

- Modifiers: `sortBy()`, `limit()`, `offset()`, `filter()`
- Execution: `toArray()`, `first()`, `last()`, `count()`, `delete()`, `modify()`

### `OrderableStage<T>` / `SortedStage<T>`

Available after `sortBy()`. Matches `Omit<ExecutableStage<T>, 'sortBy' | 'filter'>` with:

- `reverse()` (returns `SortedStage<T>`, omitting `reverse()`)

### `LimitedStage<T>` / `OffsetStage<T>` / `PaginatedStage<T>`

Available after `limit()` or `offset()`. Omits `sortBy()` and `filter()`, and prevents calling
`limit()` or `offset()` twice, while allowing `.limit().offset()` or `.offset().limit()` in either
order (plus execution methods).

---

## Performance Tips

- **Use indexed queries** – Queries on indexed fields are significantly faster than `filter()`.
- **Order matters** – Apply indexed filters first, then use `filter()` for additional criteria.
- **Limit early** – Use `limit()` to reduce the number of documents processed.
- **Multi-entry indexes** – Use `allOf()` for array fields with multi-entry indexes.
