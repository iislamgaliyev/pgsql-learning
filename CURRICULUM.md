# PostgreSQL curriculum review

DBHelm’s PostgreSQL curriculum had 82 lessons, 44 modules and nine levels when reviewed on November 25, 2026. We opened every lesson from the curriculum and examined how the pages move from a concept through an applied example to internal behavior, mistakes, limits and practice. Its role filters make a broad systems curriculum navigable. One audience missing from its named filters is the business analyst, whose daily decisions often involve populations, denominators and incomplete observations. [DBHelm curriculum](https://dbhelm.com/learn/postgresql#/learn)

## What to carry into this course

A useful lesson gives the learner a decision they can test. DBHelm’s join material explains how choosing a join determines the fate of unmatched rows. Its plan-reading lesson distinguishes an estimate from observed execution. Its schema-design lesson connects keys and normalization to the ownership of facts. In our course, each of these decisions has an original worked explanation and a role-specific question. The existing interactive models let learners change a case, predict a result and run its SQL. [Joins](https://dbhelm.com/learn/postgresql#/learn/joins) · [Reading plans](https://dbhelm.com/learn/postgresql#/learn/explain-basics) · [Schema design](https://dbhelm.com/learn/postgresql#/learn/schema-design)

Keep a shared foundation in types, grain, identity, NULL and joins. Sequence later readings by the work a specialist must deliver. A developer can inspect the affected row from a reservation, an architect can trace the owner of an invoice price, and an analyst can explain a zero-activity day. Each task has a different success criterion despite using the same SQL fundamentals. The role paths are reading routes with direct access to previews. The prerequisite tree still governs graded core assessments.

## Changes across the core

| Module | Decision the learner should be able to defend |
| --- | --- |
| Relational foundations | Choose a row grain and a type that preserves the value’s business meaning. |
| Query results and pagination | Publish a stable result shape and resolve ties at a page boundary. |
| Predicates and missing values | Translate a policy into conditions and test boundaries, missing data and literal search input. |
| Aggregation and metric design | Choose the population and denominator, then reconcile a summary to its contributing rows. |
| Keys, joins and cardinality | Predict empty matches and fan-out before using joined values in a report. |
| Schema design and migrations | Describe the invariant and migrate historical rows while writers are active. |
| Writes, conflicts and retries | Identify which rows changed and determine what a second delivery would do. |
| Multi-stage analysis | Name intermediate grains and distinguish row-based windows from calendar periods. |
| Document data with JSONB | Decide when a variable attribute needs a stable relational type. |
| Query plans and transaction control | Compare estimated and observed work, and place a commit boundary around a business operation. |

Each of the 30 core lessons now includes a worked professional decision and four perspectives. The application, architecture, analysis and engineering paths each lead to an optional two-part SQL workshop. The specialist workshops can be explored with fresh fixtures independently of the graded course.

## What the broader DBHelm syllabus suggests

| DBHelm level | Decision for this platform |
| --- | --- |
| Foundations | Keep data types near the start. The first lesson introduces the client, database, schema and search path. A future server orientation can add psql and its client-side commands. |
| Querying | Teach row preservation and grain in the core. The analyst workshop adds local calendar dates, zero days and an explicit denominator. |
| Advanced SQL | The core covers window functions and JSONB. The engineering workshop adds deterministic revision selection with DISTINCT ON. Next candidates are recursive hierarchies, ranges and text search. |
| Performance | Keep plan evidence attached to a concrete question. A future performance module should compare estimated and actual cardinalities on skewed data and evaluate a composite index with a realistic query mix. |
| Internals | Connect snapshots to what a caller can observe. The developer workshop demonstrates replay in one session. Concurrent lock schedules and isolation anomalies need separately identified sessions. |
| Design and security | The architecture workshop teaches normalization and views through a historical invoice. Future studies should cover role grants and row-level policies with authenticated fixtures. |
| Operations | Propose a separate DBA path on restore verification, replication lag and service monitoring. A real restore drill needs a server environment with independent backups. |
| Scaling | Teach workload measurement, cache freshness and consistency requirements before distributed topology. A platform path should ask learners to choose an RPO and RTO for a concrete service. |
| AI and vector search | Treat search as an elective after access paths and evaluation. A meaningful project needs a labeled relevance set and measurements of recall, latency and filtering behavior. |

DBHelm’s operational breadth makes sense for a server specialist. For this browser-based course, the next additions with the broadest audience are reusable reporting views, more time-zone and interval cases, and a two-session concurrency lab. Distinguish a runnable single-session case from an explanation of behavior across sessions. [Time handling](https://dbhelm.com/learn/postgresql#/learn/dates-strings) · [Transaction isolation](https://dbhelm.com/learn/postgresql#/learn/isolation-levels) · [Production architecture](https://dbhelm.com/learn/postgresql#/learn/production-architecture)

## Module-by-module decisions

The numbers below refer to the source curriculum’s module order. “Next” identifies proposed material. “Workshop” identifies an investigation available in this release. [Source module index](https://dbhelm.com/learn/postgresql#/learn)

| Source modules | Coverage and proposed placement |
| --- | --- |
| 1–3 | **1** Introduce connection, database and schema in the opening lesson. Put psql automation in a later server lab. **2** Retain separate projection, filtering and paging lessons so beginners can see which operation changes the population. **3** Teach identifiers, exact amounts and instants early. Put domains and collation choices in the architect path next. |
| 4–5 | **4** Teach insert receipts, targeted writes and conflict handling separately, then bring them together in the developer workshop. **5** Put keys and integrity rules before migration planning. An advanced case can later measure lock duration during a staged migration. |
| 6–10 | **6** Judge joins by their effect on population and grain. **7** Make the denominator and the distinction between row and group filters explicit. **8** Use correlated existence as the bridge from a business condition to a subquery. **9** Start with independently testable stages and add recursion in a future hierarchy exercise. **10** Use literal versus pattern matching in the core and business-day conversion in the analyst workshop. |
| 11–14 | **11** Separate rank, order, ties and frames. **12** Let an architect decide when to promote a document field to a typed column. **13** Include arrays and ranges in a future scheduling exercise where overlap is a real requirement. **14** Place linguistic and fuzzy search after basic pattern matching, with a labeled set of expected matches. |
| 15–19 | **15** Use actual versus estimated rows to read a plan. **16** Next, evaluate a composite B-tree for a filtered, ordered endpoint. **17** Introduce alternative index families through the operators they support. **18** Teach statistics on skewed fixtures where estimates can be measured. **19** Reserve workload-wide tuning for a lab with repeatable application traffic. |
| 20–23 | **20** Add process and memory architecture to a future DBA orientation. **21** Pair row versions with a two-session visibility timeline. **22** Use a changing table and repeated measurements to teach vacuum. **23** Keep commit, rollback and savepoints executable now, then teach isolation using separate clients. |
| 24–27 | **24** Use a blocked migration and a lock graph in the future concurrency lab. **25** Teach log and checkpoint behavior alongside crash recovery. **26** Compare configuration choices under a defined workload. **27** Introduce catalog inspection through schema discovery, followed by a dependency audit for architects. |
| 28–33 | **28** Use the invoice workshop to identify functional dependencies and preserve a historical price. **29** Consider partitioning once a learner can describe pruning and retention requirements. **30** Introduce stored routines when a rule must hold across independent writers. **31** Assess extensions by deployment support and upgrade cost. **32** Run a reporting view now and add materialized-view freshness as a later comparison. **33** Use distinct service and reporting identities in a future privileges and row-policy lab. |
| 34–39 | **34** Require proof that a restored database meets a recovery target. **35** Measure replication lag under writes. **36** Assess failover and recovery using independent instances. **37** Give developers a pooling exercise about session state and transaction boundaries. **38** Teach monitoring with an incident timeline. **39** Rehearse upgrades with compatibility checks and a tested recovery route. These need an operations environment. |
| 40–42 | **40** Measure the limiting resource before choosing a scaling approach. **41** Ask architects to choose a distribution key and identify operations that cross it. **42** End the platform path with a design review against recovery objectives, capacity and cost. |
| 43–44 | **43** Introduce vector retrieval through a measured speed and recall trade-off. **44** Evaluate hybrid retrieval against labeled questions, including the effect of filtering. Both belong in a later search specialization. |

## Technical references

The workshop calculations use PostgreSQL’s named-time-zone conversion, series generation, view semantics and conflict handling. The tests execute the starters and worked investigations against fresh PGlite databases and compare the published result tables. [Date and time functions](https://www.postgresql.org/docs/current/functions-datetime.html) · [Set-returning functions](https://www.postgresql.org/docs/current/functions-srf.html) · [CREATE VIEW](https://www.postgresql.org/docs/current/sql-createview.html) · [INSERT](https://www.postgresql.org/docs/current/sql-insert.html)
