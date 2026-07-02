# 04. Transactions

## The Purpose of Transactions

A transaction groups multiple read and write operations into a single logical unit. It either **commits** (all operations succeed) or **aborts/rolls back** (none of them take effect). This simplifies error handling and concurrency issues for application developers.

The ACID properties define what transactions guarantee:
- **Atomicity**: All-or-nothing — no partial updates
- **Consistency**: Application-level invariants are preserved (the database can't enforce all business rules)
- **Isolation**: Concurrent transactions don't interfere with each other
- **Durability**: Once committed, data survives system crashes

## Isolation Levels

When multiple transactions run concurrently, their interleaving can cause various anomalies. Isolation levels define which anomalies are prevented:

<img src="https://pagefy.io/api/asset?path=%2Fvar%2Ftask%2Fcontent%2FDesigning%20Data-Intensive%20Applications%20by%20Martin%20Kleppmann%2F7.%20Transactions%2Fimages%2Frace-condition-counter.png" alt="Race Condition Counter" />

### Read Committed

- **Guarantees**: No dirty reads (you never see uncommitted data); no dirty writes (overwriting uncommitted data)

<img src="https://pagefy.io/api/asset?path=%2Fvar%2Ftask%2Fcontent%2FDesigning%20Data-Intensive%20Applications%20by%20Martin%20Kleppmann%2F7.%20Transactions%2Fimages%2Fdirty-writes-car-sale.png" alt="Dirty Writes Car Sale" />

- **Implementation**: Row-level locks for writes; for reads, either short-term locks or return the last committed version (MVCC)

<img src="https://pagefy.io/api/asset?path=%2Fvar%2Ftask%2Fcontent%2FDesigning%20Data-Intensive%20Applications%20by%20Martin%20Kleppmann%2F7.%20Transactions%2Fimages%2Fno-dirty-reads.png" alt="No Dirty Reads" />

- **Anomalies still possible**: Non-repeatable reads, phantom reads

<img src="https://pagefy.io/api/asset?path=%2Fvar%2Ftask%2Fcontent%2FDesigning%20Data-Intensive%20Applications%20by%20Martin%20Kleppmann%2F7.%20Transactions%2Fimages%2Fread-skew-alice-bank.png" alt="Read Skew Alice Bank" />

### Repeatable Read (Snapshot Isolation)

- **Guarantees**: Each transaction reads from a **consistent snapshot** of the database at the start of the transaction
- **Implementation**: MVCC — each write creates a new version; reads use the version visible at the snapshot time

<img src="https://pagefy.io/api/asset?path=%2Fvar%2Ftask%2Fcontent%2FDesigning%20Data-Intensive%20Applications%20by%20Martin%20Kleppmann%2F7.%20Transactions%2Fimages%2Fmvcc-snapshot-isolation.png" alt="MVCC Snapshot Isolation" />

- **Anomalies still possible**: Write skew, phantom reads

### Write Skew

A subtle anomaly under snapshot isolation:

<img src="https://pagefy.io/api/asset?path=%2Fvar%2Ftask%2Fcontent%2FDesigning%20Data-Intensive%20Applications%20by%20Martin%20Kleppmann%2F7.%20Transactions%2Fimages%2Fwrite-skew-doctors.png" alt="Write Skew Doctors" />

1. Two doctors concurrently check that no other doctor is on-call, both see it's okay to leave, and both update their own status to "off duty"
2. Result: No doctors on call — a violation of the business rule
3. The writes don't conflict (they update different rows), so snapshot isolation allows it

**Solutions**:
- Use `SELECT ... FOR UPDATE` to lock the rows you're checking
- Use a materialized view (e.g., a count column) and add a constraint
- Use serializable isolation

### Phantom Reads

A phantom read occurs when a transaction's query result set changes because another transaction inserted or deleted a matching row:
1. Transaction A queries for all meetings at 3 PM, finds none
2. Transaction B inserts a meeting at 3 PM and commits
3. Transaction A tries to book 3 PM, but now there's a conflict

**Solutions**:
- `SELECT ... FOR UPDATE` (locks matching rows, but not gaps)
- **Predicate locking** — lock the entire search condition, not just existing rows
- **Index-range locks** — approximate predicate locks by locking the index range

### Serializable Isolation

The strongest isolation level — guarantees that transactions behave as if executed sequentially. Three implementations:

#### 1. Actual Serial Execution

- Execute all transactions on a single thread, one at a time
- Used by Redis, Datomic
- **Limitations**: Transaction throughput limited to single-core; transactions must be small and fast; must keep all data in memory

#### 2. Two-Phase Locking (2PL)

- **Phase 1 (Growing)**: Acquire all needed locks
- **Phase 2 (Shrinking)**: Release locks after commit/abort
- Several transactions can lock the same row for reading, but a writer needs exclusive access ? strong isolation but **poor performance** (lots of waiting)
- **Predicate locks** prevent phantoms

<img src="https://pagefy.io/api/asset?path=%2Fvar%2Ftask%2Fcontent%2FDesigning%20Data-Intensive%20Applications%20by%20Martin%20Kleppmann%2F7.%20Transactions%2Fimages%2Fstored-procedure-vs-interactive.png" alt="Stored Procedure vs Interactive" />

#### 3. Serializable Snapshot Isolation (SSI)

- A newer algorithm used by PostgreSQL (since 9.1) and FoundationDB
- Uses optimistic concurrency: transactions proceed without blocking, but before committing, the system checks for dangerous patterns
- **Detects write skew** by tracking **rw-dependencies**: if transaction A reads data that transaction B later writes, and both commit, that's a conflict
- Only aborts transactions that actually conflict ? much better performance than 2PL in low-contention workloads

<img src="https://pagefy.io/api/asset?path=%2Fvar%2Ftask%2Fcontent%2FDesigning%20Data-Intensive%20Applications%20by%20Martin%20Kleppmann%2F7.%20Transactions%2Fimages%2Fssi-detecting-stale-mvcc-reads.png" alt="SSI Detecting Stale MVCC Reads" />

<img src="https://pagefy.io/api/asset?path=%2Fvar%2Ftask%2Fcontent%2FDesigning%20Data-Intensive%20Applications%20by%20Martin%20Kleppmann%2F7.%20Transactions%2Fimages%2Fssi-detecting-writes-affecting-reads.png" alt="SSI Detecting Writes Affecting Reads" />

## Key Takeaways

1. **Transactions are not just about ACID** — understanding isolation levels is critical for correctness
2. **Read committed** is the default but allows many anomalies
3. **Snapshot isolation** (repeatable read) prevents most issues but not write skew
4. **Serializable** is the gold standard; SSI provides it with good performance
5. **Write skew** is a real and common bug in applications using snapshot isolation
6. **Weak isolation levels** are widely used because serializable isolation has traditionally been too expensive — SSI changes this equation
