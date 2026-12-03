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
  - `where()` queries run in $O(1)$ exact-match filtering (`equals`, `anyOf`, `allOf`).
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
| Empty DB                  | 12.23          |
| After Load (100k records) | 103.27         |

---

### Results

**Dataset:** 100k messages

| Operation                            |     ms/op |     Ops/sec |    ±% | Samples |
| ------------------------------------ | --------: | ----------: | ----: | ------: |
| get(id)                              |  0.000060 |  16,726,319 |  1.49 |      94 |
| bulkGet(50 ids)                      |  0.005565 |     179,708 |  0.13 |      93 |
| has(id)                              |  0.000004 | 262,477,272 |  3.91 |      82 |
| count()                              |  0.000004 | 259,880,246 |  4.99 |      78 |
| where(criteriaObject)                |  9.010955 |         111 |  5.00 |      65 |
| where(index).equals()                |  9.081736 |         110 |  4.92 |      59 |
| where(index).anyOf()                 | 22.136009 |          45 |  5.76 |      61 |
| where(multiEntry).allOf()            |  1.478234 |         676 |  2.31 |      88 |
| sortBy(pk).limit(50)                 |  0.003492 |     286,374 |  1.63 |      97 |
| sortBy(index).limit(50)              |  0.002921 |     342,339 |  0.14 |      98 |
| sortBy(index).reverse().limit(50)    |  0.004498 |     222,335 |  0.50 |      98 |
| sortBy(pk).limit(50).offset(1000)    |  0.026193 |      38,178 |  0.96 |      94 |
| where(index).sortBy(index).limit(50) |  4.055663 |         247 |  0.80 |      88 |
| add(doc)                             |  0.003951 |     253,130 |  4.17 |      77 |
| put(doc)                             |  0.005062 |     197,564 | 16.41 |      87 |
| update(id, changes)                  |  0.000709 |   1,411,205 |  0.43 |      97 |
| bulkPut(100 docs)                    |  0.470539 |       2,125 |  2.33 |      93 |
| bulkUpdate(50 ids)                   |  0.050615 |      19,757 |  1.02 |      95 |
| where(index).modify()                |  0.008459 |     118,211 |  2.13 |      92 |
| delete(id)                           |  0.000033 |  30,122,893 |  2.66 |      87 |
| bulkDelete(100 ids)                  |  0.003332 |     300,104 |  0.99 |      88 |

---

_All benchmarks run until achieving statistical significance._
