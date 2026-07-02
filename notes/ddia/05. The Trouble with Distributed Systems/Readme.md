# 05. The Trouble with Distributed Systems

## Working with Distributed Systems Is Hard

Distributed systems are fundamentally different from single-machine programs because many more things can go wrong — and they do. This chapter catalogs the many ways distributed systems fail.

## Unreliable Networks

The internet (and most datacenter networks) is an **asynchronous packet network**: messages may be lost, delayed, or reordered. There is no guarantee of delivery time.

<img src="https://pagefy.io/api/asset?path=%2Fvar%2Ftask%2Fcontent%2FDesigning%20Data-Intensive%20Applications%20by%20Martin%20Kleppmann%2F8.%20The%20Trouble%20with%20Distributed%20Systems%2Fimages%2Fnetwork-problems.png" alt="Network Problems" />

### What Can Go Wrong With a Network Request

1. Request lost (network issue)
2. Request queued and delayed (network congestion)
3. Remote node crashed
4. Remote node temporarily stopped (GC pause) and then resumed
5. Response lost
6. Response delayed

**You cannot distinguish between these cases!** If you don't get a response, you can't tell why.

### Timeouts

Since you can't tell why a request failed, you must use **timeouts** to decide when to give up:
- Too short ? spurious failures during load spikes
- Too long ? slow to detect real failures
- **Adaptive timeouts**: Track response time distributions and adjust dynamically (like Phi Accrual Failure Detector)

### Network Faults in Practice

<img src="https://pagefy.io/api/asset?path=%2Fvar%2Ftask%2Fcontent%2FDesigning%20Data-Intensive%20Applications%20by%20Martin%20Kleppmann%2F8.%20The%20Trouble%20with%20Distributed%20Systems%2Fimages%2Fnetwork-congestion.png" alt="Network Congestion" />

Network faults are not rare — they happen regularly even in well-managed datacenters. Systems must be designed to tolerate them:
- **Retry**: Try again; use exponential backoff
- **Idempotent operations**: So retries don't cause duplicate effects
- **Circuit breakers**: Stop retrying after repeated failures

## Unreliable Clocks

### Time and Order

Computers measure time with **clocks**, but clocks are unreliable in distributed systems:

- **Time-of-day clocks**: Return current date/time (wall clock). Subject to NTP adjustments, can jump backwards.
- **Monotonic clocks**: Always move forward. Good for measuring durations, but absolute values are meaningless across nodes.

### Clock Synchronization Issues

- NTP synchronization is imperfect — ms-level accuracy at best
- **Clock drift**: Different machines' clocks run at slightly different rates
- **Leap seconds**: 61-second minutes cause issues
- **VM pauses**: A VM suspended and resumed may have its clock offset by seconds

### Timestamps for Ordering Are Dangerous

Using wall-clock timestamps for ordering events across nodes is fundamentally flawed:
- Two events may appear to happen in the wrong order if the clocks differ
- Google's TrueTime API (Spanner) explicitly reports **confidence intervals** — the earliest and latest possible time

<img src="https://pagefy.io/api/asset?path=%2Fvar%2Ftask%2Fcontent%2FDesigning%20Data-Intensive%20Applications%20by%20Martin%20Kleppmann%2F8.%20The%20Trouble%20with%20Distributed%20Systems%2Fimages%2Fclock-skew-lww.png" alt="Clock Skew LWW" />

### Logical Clocks

- **Lamport timestamps**: Simple counter + node ID — establishes causal ordering, not total ordering
- **Vector clocks**: Track causality across multiple nodes; used in Dynamo for conflict detection

## Knowledge, Truth, and Lies

### The Truth Is Defined by the Majority

In a distributed system, you cannot trust any single node — it may be:
- **Crashed**: Unreachable
- **Slow**: Not responding promptly
- **Byzantine**: Sending contradictory messages (malicious or buggy)

### Fencing Tokens

To prevent a split-brain scenario where a stale leader accepts writes after a failover:
- The lock service (e.g., ZooKeeper) issues a **fencing token** — a monotonically increasing number

<img src="https://pagefy.io/api/asset?path=%2Fvar%2Ftask%2Fcontent%2FDesigning%20Data-Intensive%20Applications%20by%20Martin%20Kleppmann%2F8.%20The%20Trouble%20with%20Distributed%20Systems%2Fimages%2Fincorrect-lock.png" alt="Incorrect Lock" />

- When the new leader acquires the lock, it gets a higher token
- Storage services reject writes with older tokens

<img src="https://pagefy.io/api/asset?path=%2Fvar%2Ftask%2Fcontent%2FDesigning%20Data-Intensive%20Applications%20by%20Martin%20Kleppmann%2F8.%20The%20Trouble%20with%20Distributed%20Systems%2Fimages%2Ffencing-tokens.png" alt="Fencing Tokens" />

### Byzantine Faults

- **Byzantine fault**: A node that lies — sends incorrect or contradictory information
- **Byzantine fault-tolerant (BFT)**: Systems that work correctly even with some lying nodes
- BFT adds significant complexity and cost; most systems assume nodes are honest but may crash

## System Model and Reality

Common distributed system models:

| Model | Crash Assumptions | Network Assumptions |
|-------|-------------------|---------------------|
| Synchronous | Bounded crash recovery time | Bounded message delay |
| Partially synchronous | Mostly async, occasionally synchronous | Mostly async |
| Asynchronous | No timing guarantees | No timing guarantees |

**Crash models**:
- **Crash-stop**: A crashed node never comes back
- **Crash-recovery**: A node may come back after crashing (most realistic)
- **Byzantine**: A node may behave arbitrarily

## Key Takeaways

1. **Networks are unreliable** — design for failure, retry with backoff, use circuit breakers
2. **Clocks are unreliable** — don't trust timestamps for ordering across nodes
3. **You can't tell the difference** between a crashed node, a slow node, and a lost message
4. **Fencing tokens** prevent stale leaders from causing split-brain damage
5. **Byzantine faults** are real in some domains (cryptography, aerospace) but most systems assume crash-faults only
6. **Choose the right system model** — partially synchronous with crash-recovery is the most practical
