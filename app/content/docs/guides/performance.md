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
| Empty DB                  | 12.17          |
| After Load (100k records) | 95.59          |

---

### Results

**Dataset:** 100k messages

| Operation                            |     ms/op |     Ops/sec |    ±% | Samples |
| ------------------------------------ | --------: | ----------: | ----: | ------: |
| get(id)                              |  0.000060 |  16,615,194 |  1.25 |      99 |
| bulkGet(50 ids)                      |  0.005557 |     179,957 |  0.25 |      99 |
| has(id)                              |  0.000004 | 257,130,123 |  5.27 |      84 |
| count()                              |  0.000004 | 270,820,147 |  4.03 |      78 |
| where(criteriaObject)                | 10.961930 |          91 |  5.25 |      70 |
| where(index).equals()                | 10.523683 |          95 |  5.37 |      70 |
| where(index).anyOf()                 | 31.204118 |          32 |  4.53 |      58 |
| where(multiEntry).allOf()            | 13.559941 |          74 |  0.89 |      78 |
| sortBy(pk).limit(50)                 |  0.003213 |     311,281 |  0.14 |     100 |
| sortBy(index).limit(50)              |  0.002933 |     341,006 |  0.12 |     101 |
| sortBy(index).reverse().limit(50)    |  0.004146 |     241,182 |  0.18 |      99 |
| sortBy(pk).limit(50).offset(1000)    |  0.023663 |      42,260 |  0.68 |      97 |
| where(index).sortBy(index).limit(50) |  4.590273 |         218 |  1.29 |      87 |
| add(doc)                             |  0.003466 |     288,500 |  4.52 |      74 |
| put(doc)                             |  0.004418 |     226,338 | 18.98 |      81 |
| update(id, changes)                  |  0.000204 |   4,899,745 |  0.22 |      98 |
| bulkPut(100 docs)                    |  0.442941 |       2,258 | 15.43 |      83 |
| bulkUpdate(50 ids)                   |  0.013211 |      75,697 |  0.34 |      99 |
| where(index).modify()                | 38.829324 |          26 | 30.20 |      54 |
| delete(id)                           |  0.000036 |  27,815,063 |  2.43 |      85 |
| bulkDelete(100 ids)                  |  0.003324 |     300,832 |  1.03 |      91 |

---

_All benchmarks run until achieving statistical significance._
