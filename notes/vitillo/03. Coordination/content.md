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

**Limitation**: Timestamp order doesn't imply causality

#### Vector Clocks
- Array of counters (one per process)
- Guarantees: Event A happened before B if every counter in A ≤ every counter in B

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
3. Timeout → transition to candidate → request votes
4. **Win**: Majority votes → become leader
5. **Lose**: Receive heartbeat with term ≥ current → revert to follower
6. **Split vote**: Random timeout → new election

---

## Replication

### State Machine Replication with Raft

> "As long as the followers execute the same sequence of operations as the leader, they will end up with the same state."

#### Replication Flow
1. Only leader accepts state updates
2. Leader persists to local log
3. Leader sends `AppendEntries` to all followers
4. Followers append to local log, send acknowledgment
5. Leader receives quorum (>50%) → applies to state
6. Followers apply on next `AppendEntries`

**Fault tolerance**: System tolerates F failures with 2F+1 total nodes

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

### Two-Phase Commit (2PC)

Coordinator-based protocol for distributed transactions:

**Phase 1 (Prepare)**:
1. Coordinator sends prepare request to all participants
2. Participants vote yes (can commit) or no (abort)

**Phase 2 (Commit/Abort)**:
1. If all voted yes, coordinator sends commit
2. If any voted no, coordinator sends abort
3. Participants execute decision and acknowledge

**Trade-offs**:
- Provides atomicity across distributed systems
- Blocking protocol - coordinator failure blocks all participants
- High latency due to multiple round trips
