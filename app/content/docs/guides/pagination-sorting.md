---
title: 'Ramify JS Pagination & Sorting'
description:
  'Master pagination and sorting in Ramify JS with offset-based and cursor-based techniques for
  handling large datasets efficiently.'
---

# Pagination & Sorting

Efficiently handle large datasets with Ramify JS's built-in pagination and sorting capabilities.

## Sorting

You can sort results in ascending or descending order using `sortBy()` and `reverse()`. Both
top-level and nested fields are supported.

```typescript
// Sort by an indexed field (ascending)
const sorted = db.users.sortBy('age').toArray();

// Sort by an indexed nested field
const byScore = db.users.sortBy('stats.score').toArray();

// Sort in descending order
const reversed = db.users.sortBy('age').reverse().toArray();

// Combine with where queries
const managers = db.users.where('roles').anyOf(['manager']).sortBy('name').toArray();
```

> [!TIP] **Inconsistent Ordering**: Always sort by a unique field (like `id`) for stable pagination,
> especially if the secondary sort field (like `age`) contains duplicate values.

> [!NOTE] Just like `where()`, the field passed to `sortBy()` must be a primary key or an index
> (including nested indexes and multi-entry indexes), or an error will be thrown. When calling
> `sortBy()` directly without a `where()` filter, Ramify streams results from a balanced B+Tree
> index in $O(\text{offset} + \text{limit})$ instead of sorting the full collection. Filtered
> `where()` queries sort the matching subset in memory.

## Offset Pagination

The most common pagination method, using `limit()` and `offset()`. Perfect for data tables and
traditional page-based UIs.

```typescript
// First page (10 items)
const page1 = db.users.sortBy('id').limit(10).offset(0).toArray();

// Second page
const page2 = db.users.sortBy('id').limit(10).offset(10).toArray();

// With filtering
const activePage1 = db.users
	.where({ status: 'active' })
	.sortBy('createdAt')
	.limit(20)
	.offset(0)
	.toArray();
```

> [!CAUTION] **Large Offsets**: Avoid using `offset(10000)` or larger on huge datasets. Ramify JS
> must iterate through all offset records, which can impact performance. Use cursor-based pagination
> for deep pagination.

## Cursor-Based Pagination

Alternatively you can use cursor pagination if you are data is likely to change often.

```typescript
const firstPageByDate = db.users.sortBy('createdAt').limit(10).toArray();
const lastTimestamp = firstPageByDate.at(-1)?.createdAt;

// Get records where createdAt > lastTimestamp (filter runs before sortBy + limit)
const usersAfter = lastTimestamp
	? db.users
			.filter((u) => u.createdAt > lastTimestamp)
			.sortBy('createdAt')
			.limit(10)
			.toArray()
	: [];
```
