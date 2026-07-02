# 09. The Future of Data Systems

## Current Problems with Data Integration

Most applications are built from multiple data systems (databases, caches, search indexes, message queues), integrated via application code. This creates:

- **Inconsistency**: Same data in different systems may be out of sync
- **Complexity**: Application code must handle many data systems
- **Correctness bugs**: Hard to reason about the combination of systems

## Unbundling Databases

### The "Unbundling" Trend

Rather than using one database for everything, modern architectures use specialized tools:
- **OLTP databases**: For transactional workloads
- **Search indexes**: For full-text search
- **Analytics stores**: For OLAP queries
- **Cache layers**: For low-latency reads
- **Message queues**: For asynchronous communication

### Keeping Everything in Sync

The challenge: how to keep all these systems consistent with each other?

**Approach 1: Dual writes (application-level)**
- Application writes to both the database and the search index
- **Problem**: Race conditions, partial failures ? inconsistency

**Approach 2: Change Data Capture (single source of truth)**
- Database is the source of truth
- All changes are captured as a stream
- Other systems subscribe and keep themselves updated
- **Problem**: Requires coordination, eventual consistency

### Derived Data Systems

A **derived dataset** is one that can be re-created from other data:
- **Materialized views**: Pre-computed query results
- **Search indexes**: Derived from source data
- **Caches**: Derived from authoritative data
- **ML model predictions**: Derived from training data

<img src="https://pagefy.io/api/asset?path=%2Fvar%2Ftask%2Fcontent%2FDesigning%20Data-Intensive%20Applications%20by%20Martin%20Kleppmann%2F12.%20The%20Future%20of%20Data%20Systems%2Fimages%2Fwrite-path-read-path.png" alt="Write Path Read Path" />

Derived data systems can be rebuilt from the source — they are **redundant by design** for performance.

## The "Log as Source of Truth" Architecture

Also called **event sourcing** or **log-centric architecture**:

1. Every state change is an immutable event appended to a log
2. The log is the source of truth
3. Derived views (tables, indexes, caches) are built by consuming the log
4. If a derived view is corrupted, replay the log from scratch

### Advantages

- **Immutability**: Once written, events never change — time-travel debugging
- **Replayability**: Can rebuild any derived system by replaying the log
- **Loose coupling**: Producers don't need to know about consumers
- **Auditability**: Complete history of all changes

### Challenges

- **Log compaction**: Must eventually clean up old events
- **Schema evolution**: Events written years ago must still be processable
- **Performance**: Replaying large logs takes time

## Designing for Correctness

### End-to-End Correctness

**The problem with internal guarantees**: A database may guarantee ACID internally, but if the application has a bug or the network drops a request between the application and the database, correctness can be violated.

**End-to-end argument**: Correctness guarantees must be enforced at the **application level**, not just at the database level.

Examples:
- **Unique constraints** prevent duplicates in one database but not across systems
- **Exactly-once delivery** at the message broker level doesn't prevent duplicate processing at the application level
- **Atomic commit** doesn't help if the client crashes after receiving a success response

### Enforcing Constraints

- **Uniqueness requires linearizability**: You need a single source of truth for uniqueness
- **Multi-object constraints**: Need consensus across all affected systems
- **Eventual consistency + constraints = conflict**: Eventually consistent systems can't enforce uniqueness without coordination

### Uniqueness in Event Sourcing

- Assign each event a **unique ID** (UUID or ULID)
- Make the log append-only ? event IDs are naturally unique
- Derived systems check for duplicates using the event ID

## Ethics and Data Systems

### Unintended Consequences

Data systems can cause harm:
- **Surveillance**: Tracking users without consent
- **Bias**: ML models trained on biased data perpetuate discrimination
- **Manipulation**: Recommendations that optimize for engagement at the cost of well-being
- **Predictive policing**: Reinforcing existing biases in law enforcement

### Responsibility

Engineers who build data systems have a responsibility to consider:
- **What data is collected** and whether it should be
- **How algorithms make decisions** and whether they're fair
- **Who has access** and how power is distributed
- **What happens when things go wrong** — errors in automated decisions

### Privacy and Consent

- **Data minimization**: Collect only what you need
- **Transparency**: Users should know what data is collected and how it's used
- **Right to be forgotten**: Supporting data deletion is not just a legal requirement but an ethical one
- **Anonymization**: Truly anonymous data is hard; re-identification attacks are common

## Key Takeaways

1. **Unbundling** is the trend — use specialized tools and connect them via derived data pipelines
2. **Derived data** systems (indexes, caches, materialized views) offer a path to consistency without distributed transactions
3. **The log as source of truth** + CDC is the emerging architecture for data integration
4. **End-to-end correctness** can't be achieved by database guarantees alone — applications must participate
5. **Immutability** enables replayability, auditability, and time-travel debugging
6. **Ethics** are inseparable from data system design — engineers bear responsibility for the systems they build
7. **The future** is about combining batch and stream processing, building data systems that are correct by construction, and designing for human benefit
