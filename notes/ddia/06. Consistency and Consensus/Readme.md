# 06. Consistency and Consensus

## Why Consensus Matters

Consensus — getting all nodes to agree on something — is fundamental to distributed systems. It's needed for:
- Leader election (which node is the leader?)
- Atomic commit (do all nodes agree to commit a transaction?)
- Distributed locks (who holds the lock?)

## Consistency Guarantees

### Linearizability

The strongest consistency model — also called **strong consistency** or **atomic consistency**:

- Every operation appears to execute at a single point in time
- Once a write is seen by one reader, all subsequent reads must see that value or a later one
- **Total order** of all operations

**Linearizability is expensive**: It requires coordination between nodes, limiting availability during network partitions (CAP theorem).

**Use cases**:
- Locking and leader election
- Unique constraints (e.g., username registration)
- Cross-channel timing guarantees

### Causality and Causal Consistency

**Causal consistency** is weaker than linearizability but stronger than eventual consistency:
- Events that are **causally related** must be seen in order
- Concurrent events can be seen in any order
- No coordination needed for concurrent writes → higher availability

**Capturing causality**: Use **version vectors** or **Lamport timestamps** to track which operations happened-before others.

### Implementing Causal Consistency

- Track the **happened-before** relationship between operations
- When a node serves a read, it includes the version vector of the data it's seen
- When a node receives a write, it waits until it has seen all causally preceding writes

## Consensus Algorithms

### Two-Phase Commit (2PC)

Used for **atomic commit** across multiple databases/nodes:

1. **Phase 1 (Prepare)**: Coordinator asks all participants "can you commit?"
   - Each participant checks if it can commit and locks the relevant data
2. **Phase 2 (Commit/Abort)**: If all participants said "yes", coordinator sends "commit"; otherwise "abort"

**Problems**:
- **Blocking**: If the coordinator crashes after Phase 1, participants are stuck holding locks forever
- **Not a consensus algorithm**: It ensures atomicity but not fault-tolerance — a crashed participant blocks everyone

### Three-Phase Commit (3PC)

Adds a "pre-commit" phase to make the protocol non-blocking — but only works with synchronous networks (bounded message delay), which don't exist in practice.

### Paxos

The first correct consensus algorithm (Leslie Lamport, 1990):
- **Multi-Paxos**: Efficient for a sequence of values (like a log)
- **Complex**: Very difficult to implement correctly; many production variants exist
- **Used by**: Google Chubby, Google Spanner

### Raft

A more understandable consensus algorithm (Ongaro & Ousterhout, 2014):

**Key properties**:
- **Leader-based**: One node is the leader; all writes go through the leader
- **Term-based**: Time is divided into terms; each term has at most one leader
- **Log replication**: Leader appends entries to its log, replicates to followers
- **Safety**: If a log entry is committed on one server, it will be present on all leaders' logs in future terms

**Raft mechanics**:
1. **Leader election**: Nodes time out and become candidates; they request votes; majority vote wins
2. **Log replication**: Leader sends `AppendEntries` RPCs; entries are committed when a majority of followers acknowledge
3. **Safety**: Election restriction — a candidate can only win if its log is at least as up-to-date as the majority

**Membership changes**: Raft supports joint consensus for configuration changes (adding/removing nodes)

## ZooKeeper and Similar Services

ZooKeeper (and etcd, Consul) provides:
- **Linearizable writes**: All writes go through the leader
- **Causal-consistent reads**: Followers serve reads from their local state (may be slightly stale)
- **Watch notifications**: Clients can watch for changes

Used for:
- Distributed locks (with fencing tokens)
- Leader election
- Service discovery
- Configuration management

## Key Takeaways

1. **Linearizability is expensive** — most systems don't need it everywhere
2. **Causal consistency** provides useful guarantees without sacrificing availability
3. **2PC is for atomic commit**, not for consensus — and it has a blocking problem
4. **Raft** is the go-to consensus algorithm for new systems — understood, well-documented, well-tested
5. **ZooKeeper/etcd** are infrastructure services that solve distributed coordination problems so your application doesn't have to
6. **CAP theorem**: During a network partition, you must choose between consistency (C) and availability (A) — choose wisely based on your use case
