---
title: 'Ramify JS Performance Guide'
description:
  'Optimize Ramify JS for maximum speed with indexing strategies, batch operations, and live query
  best practices. Includes benchmarks.'
---

# Performance

Ramify DB is designed for speed, operating entirely in-memory. However, as datasets grow, following
performance best practices ensures your application remains buttery smooth.

## Performance Strategies

### 1. Strategic Indexing

Indexes are the single most important factor for read performance in `where` queries.

- **Always index fields used in `where` and `sortBy` clauses**:
  - Exact `where()` queries run in $O(1)$ bucket lookup (`equals`, `anyOf`, `allOf`).
  - Range `where()` queries (`gt`, `gte`, `lt`, `lte`, `between`, `startsWith`) stream over the
    sorted B+Tree index in $O(\log N + K)$.
  - `sortBy()` requires the target field to be a primary key or an index. Direct `sortBy()` queries
    stream from a balanced B+Tree in $O(\text{offset} + \text{limit})$ when paginated, avoiding a
    full-collection sort; filtered `where()` queries sort only the matching subset.
- **Over-indexing Warning**: Each index adds write overhead to add/put/delete and to update calls
  that modify that indexed field. Memory overhead is much lower than duplicating documents because
  indexes store document references, though high-cardinality and multiEntry indexes still allocate
  per-value Map buckets and BTree key entries.

### 2. Batch Operations

When inserting or updating multiple records, always use bulk methods (`bulkAdd`, `bulkPut`,
`bulkDelete`).

- **Why?** Each individual operation triggers index updates and event emissions (for Live Queries).
  Bulk methods coalesce these into a single event and optimized index build, which is significantly
  faster.

### 3. Optimize Live Queries

Live Queries are powerful but come with overhead.

- **Granularity**: Subscribe to specific datasets rather than whole collections if possible.
- **Component Design**: Avoid having hundreds of small components each with their own
  `useLiveQuery`. Instead, query data higher up the tree and pass it down via props.
- **Selective Subscriptions**: Subscribing to data that rarely changes still consumes cycles. Only
  use Live Queries for data that requires reactive updates.

---

## Benchmark

> Benchmarked using [Benchmark.js](https://benchmarkjs.com/) for statistically significant results.

### Environment

- **CPU:** Apple M4 (10 cores)
- **RAM:** 16.00 GB
- **OS:** darwin arm64
- **Runtime:** Node.js v22.19.0
- **Flags:** None

### Memory Usage

| Scenario                  | Heap Used (MB) |
| ------------------------- | -------------- |
| Empty DB                  | 12.26          |
| After Load (100k records) | 101.38         |

---

### Results

**Dataset:** 100k messages

| Operation                            |     ms/op |    Ops/sec |    ±% | Samples |
| ------------------------------------ | --------: | ---------: | ----: | ------: |
| get(id)                              |  0.000065 | 15,405,389 |  0.48 |      94 |
| bulkGet(50 ids)                      |  0.005936 |    168,455 |  1.71 |      96 |
| where(criteriaObject)                | 10.149233 |         99 |  5.48 |      66 |
| where(index).anyOf()                 | 24.182385 |         41 |  5.53 |      57 |
| where(multiEntry).allOf()            |  1.664400 |        601 |  3.97 |      83 |
| where(index).between().limit(50)     |  0.003287 |    304,218 |  1.50 |      97 |
| where(pk).startsWith().limit(50)     |  0.005098 |    196,165 |  1.17 |      94 |
| sortBy(pk).limit(50)                 |  0.003711 |    269,457 |  2.10 |      90 |
| sortBy(index).limit(50)              |  0.002996 |    333,795 |  2.19 |      87 |
| sortBy(pk).limit(50).offset(1000)    |  0.026155 |     38,233 |  0.60 |      90 |
| where(index).sortBy(index).limit(50) |  4.190241 |        239 |  0.80 |      89 |
| add(doc)                             |  0.004205 |    237,792 |  7.67 |      77 |
| put(doc)                             |  0.005141 |    194,519 | 17.94 |      85 |
| update(id, changes)                  |  0.000782 |  1,278,060 |  0.92 |      88 |
| bulkPut(100 docs)                    |  0.467220 |      2,140 |  2.99 |      91 |
| bulkUpdate(50 ids)                   |  0.054827 |     18,239 |  3.72 |      90 |
| where(index).modify()                |  0.008767 |    114,062 |  0.84 |      92 |
| delete(id)                           |  0.000033 | 30,469,528 |  3.20 |      89 |
| bulkDelete(100 ids)                  |  0.003367 |    296,964 |  0.97 |      93 |

---

_All benchmarks run until achieving statistical significance._
