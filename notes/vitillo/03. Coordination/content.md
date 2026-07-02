# Understanding Distributed Systems - Coordination

**Book:** Understanding Distributed Systems by Roberto Vitillo  
**Chapter:** 3 - Coordination

---

## System Models

System models define assumptions about process behavior, communication links, and timing.

### Communication Link Models
- **Fair-loss link**: Messages may be lost/duplicated, but retransmission eventually delivers them
- **Reliable link**: Exactly-once delivery without loss or duplication
- **Authenticated reliable link**: Reliable link + sender authentication

### Process Failure Models
- **Arbitrary-fault (Byzantine)**: Process can deviate unpredictably due to bugs or malicious activity
- **Crash-recovery**: Process follows algorithm but can crash/restart, losing in-memory state
- **Crash-stop**: Process follows algorithm but crashes permanently

### Timing Models
- **Synchronous**: Operations bounded by maximum time
- **Asynchronous**: Operations can take indefinite time
- **Partially synchronous**: System behaves synchronously most of the time (most realistic)

**Book's default assumption**: Fair-loss links, crash-recovery processes, partial synchrony

---

## Failure Detection

<img src="https://pagefy.io/api/asset?path=%2Fvar%2Ftask%2Fcontent%2FUnderstanding%20Distributed%20Systems%20by%20Roberto%20Vitillo%2F03.%20Coordination%2Fimages%2Ffailure-detection.png" alt="Failure detection diagram">

---

## Time and Clocks

### Physical Clocks
- **Quartz clocks**: Cheap but inaccurate, require periodic synchronization
- **Atomic clocks**: Accurate to 1s in 3 million years
- **NTP (Network Time Protocol)**: Synchronizes clocks accounting for network latency
- **Monotonic clock**: Forward-only, measures elapsed time

### Logical Clocks

#### Lamport Clock
Counter-based logical clock with cross-machine synchronization:
- Each message includes sender's counter
- Receiver takes max(local_counter, received_counter) + 1
- Process ID breaks ties for identical timestamps

<img src="https://pagefy.io/api/asset?path=%2Fvar%2Ftask%2Fcontent%2FUnderstanding%20Distributed%20Systems%20by%20Roberto%20Vitillo%2F03.%20Coordination%2Fimages%2Flamport-clock.png" alt="Lamport clock example">

**Limitation**: Timestamp order doesn't imply causality

#### Vector Clocks
- Array of counters (one per process)
- Guarantees: Event A happened before B if every counter in A â¤ every counter in B

<img src="https://pagefy.io/api/asset?path=%2Fvar%2Ftask%2Fcontent%2FUnderstanding%20Distributed%20Systems%20by%20Roberto%20Vitillo%2F03.%20Coordination%2Fimages%2Fvector-clock.png" alt="Vector clock example">

---

## Leader Election

### Raft Algorithm

Three process states:
- **Follower**: Recognizes another process as leader
- **Candidate**: Proposes self as leader in election
- **Leader**: Currently elected leader

#### Election Process
1. Time divided into numbered election terms
2. Followers expect periodic leader heartbeats
3. Timeout â' transition to candidate â' request votes
4. **Win**: Majority votes â' become leader
5. **Lose**: Receive heartbeat with term â¥ current â' revert to follower
6. **Split vote**: Random timeout â' new election

<img src="https://pagefy.io/api/asset?path=%2Fvar%2Ftask%2Fcontent%2FUnderstanding%20Distributed%20Systems%20by%20Roberto%20Vitillo%2F03.%20Coordination%2Fimages%2Fraft-state-machine.png" alt="Raft state machine diagram">

---

## Replication

### State Machine Replication with Raft

> "As long as the followers execute the same sequence of operations as the leader, they will end up with the same state."

#### Replication Flow
1. Only leader accepts state updates
2. Leader persists to local log
3. Leader sends `AppendEntries` to all followers
4. Followers append to local log, send acknowledgment
5. Leader receives quorum (>50%) â' applies to state
6. Followers apply on next `AppendEntries`

<img src="https://pagefy.io/api/asset?path=%2Fvar%2Ftask%2Fcontent%2FUnderstanding%20Distributed%20Systems%20by%20Roberto%20Vitillo%2F03.%20Coordination%2Fimages%2Fevent-log-raft.png" alt="Raft event log replication">

**Fault tolerance**: System tolerates F failures with 2F+1 total nodes

### Consistency Models

<img src="https://pagefy.io/api/asset?path=%2Fvar%2Ftask%2Fcontent%2FUnderstanding%20Distributed%20Systems%20by%20Roberto%20Vitillo%2F03.%20Coordination%2Fimages%2Finstant-write.png" alt="Instant write model">

In reality, writes take some time:

<img src="https://pagefy.io/api/asset?path=%2Fvar%2Ftask%2Fcontent%2FUnderstanding%20Distributed%20Systems%20by%20Roberto%20Vitillo%2F03.%20Coordination%2Fimages%2Fnon-instant-write.png" alt="Non-instant write model">

#### Strong Consistency
All reads and writes go through the leader, guaranteeing all observers see the write after it's persisted.

<img src="https://pagefy.io/api/asset?path=%2Fvar%2Ftask%2Fcontent%2FUnderstanding%20Distributed%20Systems%20by%20Roberto%20Vitillo%2F03.%20Coordination%2Fimages%2Fstrong-consistency.png" alt="Strong consistency model">

#### Sequential Consistency
Enable followers to serve reads, attach clients to particular followers. Operations always occur in the same order.

<img src="https://pagefy.io/api/asset?path=%2Fvar%2Ftask%2Fcontent%2FUnderstanding%20Distributed%20Systems%20by%20Roberto%20Vitillo%2F03.%20Coordination%2Fimages%2Fsequential-consistency.png" alt="Sequential consistency model">

### Chain Replication

- Processes arranged in a chain: head â' tail
- Clients send writes to head; head persists and forwards to next node
- Writes propagate to tail; acknowledgments flow back
- Reads served exclusively by tail

<img src="https://pagefy.io/api/asset?path=%2Fvar%2Ftask%2Fcontent%2FUnderstanding%20Distributed%20Systems%20by%20Roberto%20Vitillo%2F03.%20Coordination%2Fimages%2Fchain-replication.png" alt="Chain replication diagram">

#### Dirty Read Optimization
Replicas mark objects as dirty if a write passed through without acknowledgment. To read a dirty object, consult the tail first.

<img src="https://pagefy.io/api/asset?path=%2Fvar%2Ftask%2Fcontent%2FUnderstanding%20Distributed%20Systems%20by%20Roberto%20Vitillo%2F03.%20Coordination%2Fimages%2Fdirty-read-chain-replication.png" alt="Dirty read chain replication">

---

## Coordination Avoidance

### Broadcast Protocols

**Best-effort broadcast**: Guarantees message delivery to all non-faulty receivers.

<img src="https://pagefy.io/api/asset?path=%2Fvar%2Ftask%2Fcontent%2FUnderstanding%20Distributed%20Systems%20by%20Roberto%20Vitillo%2F03.%20Coordination%2Fimages%2Fbest-effort-broadcast.png" alt="Best-effort broadcast">

**Reliable broadcast**: Guarantees delivery even if sender crashes. Uses eager reliable broadcast (NÂ² messages).

<img src="https://pagefy.io/api/asset?path=%2Fvar%2Ftask%2Fcontent%2FUnderstanding%20Distributed%20Systems%20by%20Roberto%20Vitillo%2F03.%20Coordination%2Fimages%2Feager-reliable-broadcast.png" alt="Eager reliable broadcast">

**Gossip broadcast**: Sends to subset of nodes. Probabilistic, scales better with large node counts.

<img src="https://pagefy.io/api/asset?path=%2Fvar%2Ftask%2Fcontent%2FUnderstanding%20Distributed%20Systems%20by%20Roberto%20Vitillo%2F03.%20Coordination%2Fimages%2Fgossip-broadcast.png" alt="Gossip broadcast">

### Conflict-Free Replicated Data Types (CRDTs)

Without total order, replicas can diverge:

<img src="https://pagefy.io/api/asset?path=%2Fvar%2Ftask%2Fcontent%2FUnderstanding%20Distributed%20Systems%20by%20Roberto%20Vitillo%2F03.%20Coordination%2Fimages%2Fdivergence.png" alt="Replica divergence diagram">

CRDTs guarantee **strong eventual consistency** through semilattice properties:

<img src="https://pagefy.io/api/asset?path=%2Fvar%2Ftask%2Fcontent%2FUnderstanding%20Distributed%20Systems%20by%20Roberto%20Vitillo%2F03.%20Coordination%2Fimages%2Fsemilattice.png" alt="Semilattice state diagram">

#### LWW Registers
Last-writer-wins registers use Lamport timestamps for ordering:

<img src="https://pagefy.io/api/asset?path=%2Fvar%2Ftask%2Fcontent%2FUnderstanding%20Distributed%20Systems%20by%20Roberto%20Vitillo%2F03.%20Coordination%2Fimages%2Flww-register.png" alt="LWW register diagram">

#### MV Registers
Multi-value registers store both concurrent states and let applications decide:

<img src="https://pagefy.io/api/asset?path=%2Fvar%2Ftask%2Fcontent%2FUnderstanding%20Distributed%20Systems%20by%20Roberto%20Vitillo%2F03.%20Coordination%2Fimages%2Fmv-register.png" alt="MV register diagram">

### Dynamo-Style Data Stores

Write quorum (W) + read quorum (R) > N ensures strong consistency:

<img src="https://pagefy.io/api/asset?path=%2Fvar%2Ftask%2Fcontent%2FUnderstanding%20Distributed%20Systems%20by%20Roberto%20Vitillo%2F03.%20Coordination%2Fimages%2Fw-r-greater-than-n.png" alt="W+R greater than N consistency">

### Causal Consistency

COPS causally-consistent key-value store ensures happens-before relationships:

<img src="https://pagefy.io/api/asset?path=%2Fvar%2Ftask%2Fcontent%2FUnderstanding%20Distributed%20Systems%20by%20Roberto%20Vitillo%2F03.%20Coordination%2Fimages%2Fcops-example.png" alt="COPS causal consistency example">

---

## Transactions

### ACID Properties
- **Atomicity**: All operations succeed or none do
- **Consistency**: Database transitions from valid state to valid state
- **Isolation**: Concurrent transactions don't interfere
- **Durability**: Committed changes persist

### Isolation Levels
- **Serializable**: Strongest isolation, equivalent to serial execution
- **Repeatable Read**: Prevents dirty and non-repeatable reads
- **Read Committed**: Only reads committed data
- **Read Uncommitted**: Weakest, allows dirty reads

<img src="https://pagefy.io/api/asset?path=%2Fvar%2Ftask%2Fcontent%2FUnderstanding%20Distributed%20Systems%20by%20Roberto%20Vitillo%2F03.%20Coordination%2Fimages%2Ftx-isolation-levels.png" alt="Transaction isolation levels comparison">

### Two-Phase Commit (2PC)

Coordinator-based protocol for distributed transactions:

**Phase 1 (Prepare)**:
1. Coordinator sends prepare request to all participants
2. Participants vote yes (can commit) or no (abort)

**Phase 2 (Commit/Abort)**:
1. If all voted yes, coordinator sends commit
2. If any voted no, coordinator sends abort
3. Participants execute decision and acknowledge

<img src="https://pagefy.io/api/asset?path=%2Fvar%2Ftask%2Fcontent%2FUnderstanding%20Distributed%20Systems%20by%20Roberto%20Vitillo%2F03.%20Coordination%2Fimages%2F2pc-example.png" alt="Two-phase commit protocol diagram">

**Trade-offs**:
- Provides atomicity across distributed systems
- Blocking protocol - coordinator failure blocks all participants
- High latency due to multiple round trips
