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
| Empty DB                  | 12.19          |
| After Load (100k records) | 108.39         |

---

### Results

**Dataset:** 100k messages

| Operation                            |     ms/op |     Ops/sec |    ±% | Samples |
| ------------------------------------ | --------: | ----------: | ----: | ------: |
| get(id)                              |  0.000055 |  18,102,530 |  2.35 |      96 |
| bulkGet(50 ids)                      |  0.005712 |     175,070 |  0.28 |      98 |
| has(id)                              |  0.000004 | 255,168,306 |  3.92 |      81 |
| count()                              |  0.000003 | 286,015,300 |  4.24 |      84 |
| where(criteriaObject)                | 10.750076 |          93 |  5.35 |      67 |
| where(index).equals()                | 10.674577 |          94 |  5.69 |      63 |
| where(index).anyOf()                 | 33.446406 |          30 |  4.13 |      54 |
| where(multiEntry).allOf()            | 16.824912 |          59 |  0.48 |      68 |
| sortBy(pk).limit(50)                 |  0.003264 |     306,415 |  0.13 |      99 |
| sortBy(index).limit(50)              |  0.002910 |     343,632 |  0.22 |     101 |
| sortBy(index).reverse().limit(50)    |  0.004271 |     234,127 |  0.26 |     100 |
| sortBy(pk).limit(50).offset(1000)    |  0.026287 |      38,041 |  0.63 |      94 |
| where(index).sortBy(index).limit(50) |  4.493864 |         223 |  0.86 |      89 |
| add(doc)                             |  0.003865 |     258,709 |  4.04 |      78 |
| put(doc)                             |  0.004825 |     207,264 | 17.19 |      80 |
| update(id, changes)                  |  0.000691 |   1,446,768 |  0.26 |     100 |
| bulkPut(100 docs)                    |  0.452458 |       2,210 |  3.27 |      93 |
| bulkUpdate(50 ids)                   |  0.048384 |      20,668 |  1.02 |      95 |
| where(index).modify()                | 27.946409 |          36 | 22.19 |      54 |
| delete(id)                           |  0.000032 |  30,836,212 |  2.02 |      89 |
| bulkDelete(100 ids)                  |  0.003324 |     300,816 |  2.37 |      89 |

---

_All benchmarks run until achieving statistical significance._
