---
title: 'Ramify JS Query Guide'
description:
  'Learn how to query data in Ramify JS using the fluent API with filtering, sorting, and pagination
  for fast, indexed lookups.'
---

# Queries

Queries allow you to retrieve subsets of data from your collections based on specific criteria.
Ramify DB uses a **fluent interface** (method chaining) to build queries, making them intuitive to
read and write.

Unlike simple array filters, Ramify queries leverage **indexes** to maintain high performance even
as your datasets grow.

## Query Mechanics

### Fluent API

Queries start with `.where()` and proceed through a chain of operations.

- **Selection**: Target a field or criteria (`where('tags')`).
- **Filtering**: Apply constraints (`anyOf(['needsAction'])`).
- **Modification**: Sort or paginate (`sortBy('createdAt')`, `limit(10)`).
- **Execution**: Run the query (`toArray()`).
  > [!IMPORTANT] **Execution Requirement**: The query builder object is lazy; you must call an
  > execution method like `.toArray()` to actually run the query and retrieve results.

### Index Usage

For a query to be performant, it generally needs to use an index. Ramify enforces this for queries:
you can only call `.where('field')` or `.where({ field: value })` if `field` is indexed. This
"fail-fast" design prevents accidental full-collection scans in production.

> [!CAUTION] **Index Enforcement**: `where(field)` or `where({ field: value })` will throw an error
> if the field is not indexed. Use `.filter()` for arbitrary logic on non-indexed fields.

### Execution Model

Queries in Ramify are synchronous. Methods that return documents (`get`, `bulkGet`, `toArray`,
`first`, `last`) wrap results in "lazy" copy-on-write proxies (`structuredClone` on first mutation),
so modifying properties or arrays on returned documents persists on your local copy without
affecting the underlying store data. Note that `.filter()` callbacks inspect the raw internal
documents for performance, so avoid mutating documents inside `.filter()`.

## Examples

```typescript
// Simple equality
const highPriorityMessages = db.messages.where('metadata.priority').equals('high').toArray();

// AND condition: using exact match for multiple fields
const special = db.messages
	.where({ channelId: 'h9asa09ajh38' }) // exact match
	.filter((m) => m.metadata.readBy.length > 0) // manual filter for complex AND logic
	.toArray();

// OR condition: using anyOf for single field
const adminsOrMods = db.messages.where('metadata.priority').anyOf(['high', 'normal']).toArray();

// Sorting (uses indexed fields)
const sorted = db.messages.where({ channelId: 'general' }).sortBy('senderId').reverse().toArray();
```
