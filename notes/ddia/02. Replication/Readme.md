# 02. Replication

## Why Replicate?

Replication means keeping a copy of the same data on multiple machines. There are three primary reasons:

1. **Latency**: Keep data geographically close to users
2. **Availability**: System stays up even if some machines fail
3. **Read throughput**: Scale read capacity by distributing queries across replicas

This chapter focuses on replication of **single-partition** data; Chapter 3 covers partitioning.

## Leader-Based Replication

Also called **active/passive** or **master-slave** replication.

### How It Works

1. One replica is designated the **leader** (primary/master)

<img src="https://pagefy.io/api/asset?path=%2Fvar%2Ftask%2Fcontent%2FDesigning%20Data-Intensive%20Applications%20by%20Martin%20Kleppmann%2F5.%20Replication%2Fimages%2Fleader-based-replication.png" alt="Leader-Based Replication" />

2. Clients send all writes to the leader
3. The leader writes to its local storage and sends the data change to all **followers** (read replicas/slaves) via a **replication log** or **change stream**
4. Followers apply the writes in the same order the leader processed them
5. Clients can read from any replica, but reads from followers may be stale

### Synchronous vs Asynchronous Replication

<img src="https://pagefy.io/api/asset?path=%2Fvar%2Ftask%2Fcontent%2FDesigning%20Data-Intensive%20Applications%20by%20Martin%20Kleppmann%2F5.%20Replication%2Fimages%2Fsync-vs-async-replication.png" alt="Sync vs Async Replication" />

- **Synchronous**: Leader waits for follower confirmation before acknowledging the write ? strong consistency, but one slow follower blocks all writes
- **Asynchronous**: Leader doesn't wait ? faster writes, but followers may lag behind (**replication lag**)
- **Semi-synchronous**: At least one follower is synchronous — good balance in practice

**Most production systems use asynchronous replication** because synchronous adds too much latency and availability risk.

### Setting Up New Followers

1. Take a consistent snapshot of the leader's database
2. Copy the snapshot to the new follower
3. The follower requests all changes since the snapshot from the leader's replication log
4. Once caught up, the follower can process new writes in real-time

### Handling Node Outages

**Follower failure — catch-up recovery**: The follower re-connects to the leader, requests all changes it missed since disconnection, and catches up.

**Leader failure — failover**:
1. **Detect failure**: Typically via heartbeat timeout
2. **Choose a new leader**: Either via election (consensus) or appointment by an external controller
3. **Reconfigure the system**: Clients route writes to new leader; other followers start consuming from new leader

Failover is fraught with problems:
- **Stale reads**: If the old leader unacknowledged writes, the new leader may not have them
- **Split-brain**: If the old leader comes back and believes it's still the leader — two leaders accepting writes
- **Timeout tradeoff**: Longer timeout = slower failover; shorter timeout = unnecessary failovers

## Multi-Leader Replication

Also called **active/active** or **master-master** replication.

### Use Cases

- **Multi-datacenter operations**: A leader in each datacenter ? lower latency for writes within that datacenter

<img src="https://pagefy.io/api/asset?path=%2Fvar%2Ftask%2Fcontent%2FDesigning%20Data-Intensive%20Applications%20by%20Martin%20Kleppmann%2F5.%20Replication%2Fimages%2Fmulti-leader-multi-datacenter.png" alt="Multi-Leader Multi-Datacenter" />

- **Clients with offline operation**: E.g., calendar apps on phones; each device is a "leader" that syncs later
- **Collaborative editing**: Each user's local copy acts as a leader

### Handling Write Conflicts

The biggest problem with multi-leader replication is **conflict detection and resolution**:

<img src="https://pagefy.io/api/asset?path=%2Fvar%2Ftask%2Fcontent%2FDesigning%20Data-Intensive%20Applications%20by%20Martin%20Kleppmann%2F5.%20Replication%2Fimages%2Fwrite-conflict.png" alt="Write Conflict" />

1. **Last write wins (LWW)**: Assign each write a timestamp; the latest one wins. Simple but loses data silently.
2. **Custom conflict resolution**: Application-specific logic (e.g., merge both versions)
3. **CRDTs (Conflict-Free Replicated Data Types)**: Data structures designed so that concurrent writes can always be merged automatically

### Replication Topologies

<img src="https://pagefy.io/api/asset?path=%2Fvar%2Ftask%2Fcontent%2FDesigning%20Data-Intensive%20Applications%20by%20Martin%20Kleppmann%2F5.%20Replication%2Fimages%2Freplication-topologies.png" alt="Replication Topologies" />

- **Circular**: A ? B ? C ? A; a broken node stops the entire chain
- **Star**: One central node relays; single point of failure
- **All-to-all**: Every leader sends to every other; most robust but may have issues with ordering

<img src="https://pagefy.io/api/asset?path=%2Fvar%2Ftask%2Fcontent%2FDesigning%20Data-Intensive%20Applications%20by%20Martin%20Kleppmann%2F5.%20Replication%2Fimages%2Fwrites-wrong-order.png" alt="Writes Wrong Order" />

## Leaderless Replication

Also called **Dynamo-style** replication (after Amazon's Dynamo system).

### How It Works

- There is no leader; any replica can accept writes
- A **coordinator** node forwards writes to several replicas, but it doesn't enforce ordering
- **Quorum reads/writes**: If there are `n` replicas, and a write must be confirmed by `w` replicas, and a read must query `r` replicas, then:
  - If `w + r > n`, you're guaranteed to read the latest value (strong consistency)
  - Common: `n = 3`, `w = 2`, `r = 2` (tolerates one failure)

<img src="https://pagefy.io/api/asset?path=%2Fvar%2Ftask%2Fcontent%2FDesigning%20Data-Intensive%20Applications%20by%20Martin%20Kleppmann%2F5.%20Replication%2Fimages%2Fquorum-write-read-repair.png" alt="Quorum Write Read Repair" />

### Stale Reads and Read Repair

- **Read repair**: When a read detects stale data on some replicas, the coordinator writes the newer value back to the lagging replicas
- **Anti-entropy process**: Background process that constantly compares replicas and repairs differences

### Quorum Consistency Limitations

<img src="https://pagefy.io/api/asset?path=%2Fvar%2Ftask%2Fcontent%2FDesigning%20Data-Intensive%20Applications%20by%20Martin%20Kleppmann%2F5.%20Replication%2Fimages%2Fquorum-overlap.png" alt="Quorum Overlap" />

Quorum `w + r > n` is necessary but not sufficient for strong consistency:
- **Concurrent writes**: Two clients writing the same key simultaneously may result in different values on different replicas

<img src="https://pagefy.io/api/asset?path=%2Fvar%2Ftask%2Fcontent%2FDesigning%20Data-Intensive%20Applications%20by%20Martin%20Kleppmann%2F5.%20Replication%2Fimages%2Fconcurrent-writes-no-ordering.png" alt="Concurrent Writes No Ordering" />

- **Sloppy quorums**: During network partitions, writes may go to nodes outside the designated `n` for that key
- **No linearizability**: Leaderless systems typically provide only eventual consistency

## Replication Lag and Its Consequences

When using asynchronous replication, followers may lag seconds or even minutes. This causes:

1. **Reading your own writes**: A user writes, then reads from a follower that hasn't caught up ? they don't see their own data

<img src="https://pagefy.io/api/asset?path=%2Fvar%2Ftask%2Fcontent%2FDesigning%20Data-Intensive%20Applications%20by%20Martin%20Kleppmann%2F5.%20Replication%2Fimages%2Fread-after-write.png" alt="Read After Write" />

   - Solution: **Read-after-write consistency** — read from the leader for a time after the user writes

2. **Monotonic reads**: A user reads from one follower, then a different follower that is further behind ? time appears to go backward

<img src="https://pagefy.io/api/asset?path=%2Fvar%2Ftask%2Fcontent%2FDesigning%20Data-Intensive%20Applications%20by%20Martin%20Kleppmann%2F5.%20Replication%2Fimages%2Fmonotonic-reads.png" alt="Monotonic Reads" />

   - Solution: **Sticky sessions** — always read from the same replica for a given user

3. **Consistent prefix reads**: In a causally related sequence of writes, if reads come from different replicas with different lags, causality may be violated (e.g., seeing a reply before the question)

<img src="https://pagefy.io/api/asset?path=%2Fvar%2Ftask%2Fcontent%2FDesigning%20Data-Intensive%20Applications%20by%20Martin%20Kleppmann%2F5.%20Replication%2Fimages%2Fconsistent-prefix-reads.png" alt="Consistent Prefix Reads" />

   - Solution: **Causal consistency** — ensure that causally related writes are always read in order

## Key Takeaways

1. **Asynchronous replication is the default** — understand the lag implications
2. **Single-leader** is simplest, works well for many cases, but has failover complexity
3. **Multi-leader** is beneficial for multi-DC and offline scenarios but requires conflict resolution
4. **Leaderless** (Dynamo-style) provides better write availability and fault tolerance but eventual consistency by default
5. **Replication lag** causes consistency anomalies — your application must handle them
6. **Quorum reads** (`w + r > n`) improve consistency but don't guarantee it
