---
title: 'Ramify JS Store API'
description: 'Store API for creating and managing collections in Ramify JS'
---

# Store API

The **Store API** is initialized via the `Ramify` class. It serves as the central database instance,
managing collections, definitions, and schemas.

---

## Core Methods

### `new Ramify<T>()`

Creates a new Ramify instance.

**Example:**

```typescript
import { Ramify, type Schema } from '@ramifyjs/core';

const ramify = new Ramify();
```

**Parameters:** None

**Returns:** A new `Ramify<T>` instance

---

### `defineCollection<T>()(schema)`

Helper for defining collections without duplicating the document/primary-key generic map on
`createStore()`.

**Example:**

```typescript
import { Ramify, defineCollection } from '@ramifyjs/core';

const db = Ramify.createStore({
	users: defineCollection<User>()({
		primaryKey: 'id',
		indexes: ['email', 'status', 'stats.level'],
		multiEntry: ['roles'],
	}),
	messages: defineCollection<Message>()({
		primaryKey: 'id',
		indexes: ['senderId', 'channelId', 'metadata.priority'],
		multiEntry: ['mentions', 'tags', 'metadata.readBy'],
	}),
});
```

---

### `createStore<S>(storeDefinition)` / `Ramify.createStore<S>(storeDefinition)`

Defines the database schema and creates collections. Can be called as an instance method on
`new Ramify()` or statically via `Ramify.createStore()`. This method infers document types and
primary keys from the schema definition.

**Example:**

```typescript
const db = ramify.createStore<{
	users: Schema<User, 'id'>;
	messages: Schema<Message, 'id'>;
}>({
	users: {
		primaryKey: 'id',
		indexes: ['email', 'status', 'stats.level'],
		multiEntry: ['roles'],
	},
	messages: {
		primaryKey: 'id',
		indexes: ['senderId', 'channelId', 'metadata.priority'],
		multiEntry: ['mentions', 'tags', 'metadata.readBy'],
	},
});

// db.users is now typed as Collection<User, 'id'>
// db.messages is now typed as Collection<Message, 'id'>
```

**Parameters:**

- **`storeDefinition`**: `S` - An object mapping collection names to their schema definition
  - **`primaryKey`**: `Pk extends keyof T` - The field used as the unique identifier (required)
  - **`indexes`**: `Array<NestedKeyOf<T>>` - Array of fields to be indexed for fast lookups.
  - **`multiEntry`**: `Array<NestedKeyOf<T>>` - Array of array-fields where each element should be
    indexed individually.

**Returns:** A typed `Store<S>` object where:

- Each collection is accessible as a property with type `Collection<T, Pk>`
- Provides a `delete()` method to clear collections and detach active observers

---

### `delete()`

Clears all collection data and detaches all active observers in the store.

**Example:**

```typescript
db.delete();
```

**Parameters:** None

**Returns:** `void`

---

## Schema Definition

The `Schema` type is defined as:

```typescript
type Schema<T, PK extends keyof T = keyof T> = {
	primaryKey: PK;
	indexes?: Array<NestedKeyOf<T>>;
	multiEntry?: Array<NestedKeyOf<T>>;
};
```

**Type Parameters:**

- **`T`**: The document type for the collection
- **`Pk`**: The primary key field name, must be a key of `T`

> [!IMPORTANT]
>
> - **Primary Key Requirement**: Every collection requires a valid `primaryKey`.
> - **Type Alignment**: Ensure the `primaryKey` specified in the schema matches a field in your
>   document type.
