# Understanding Distributed Systems - Resiliency

**Book:** Understanding Distributed Systems by Roberto Vitillo  
**Chapter:** 5 - Resiliency

---

## Core Concepts

**Availability formula:**
```
availability = uptime / total time
```

**Availability Targets:**
- **99%** (two nines): 15 minutes downtime per day
- **99.9%** (three nines): 43 minutes downtime per month
- **99.99%** (four nines): 4.3 minutes downtime per month
- **99.999%** (five nines): 26 seconds downtime per month

**Key Principle:** More moving parts = higher probability of failure

---

## Common Failure Causes

### 1. Incorrect Error Handling
- Completely ignoring errors
- Catching overly generic exceptions
- Partial handlers with `FIXME`/`TODO` comments

### 2. Configuration Changes
- Leading cause of major failures
- Valid but rarely-used configurations may not work
- **Solution:** Treat configuration like code - version control, test, release

### 3. Network Faults
> "Slow network calls are the silent killers of distributed systems."

### 4. Resource Leaks
- Memory leaks (even in garbage-collected languages)
- Thread pools (blocked threads)
- Socket pools (connections without timeouts)
- Third-party dependency leaks

### 5. Load Pressure
- Seasonality patterns
- Expensive requests (scrapers)
- Malicious traffic (DDoS)

### 6. Cascading Failures

<img src="https://pagefy.io/api/asset?path=%2Fvar%2Ftask%2Fcontent%2FUnderstanding%20Distributed%20Systems%20by%20Roberto%20Vitillo%2F05.%20Resiliency%2Fimages%2Fcascade-failure-1.png" alt="Cascading failure diagram">

### Managing Risk

<img src="https://pagefy.io/api/asset?path=%2Fvar%2Ftask%2Fcontent%2FUnderstanding%20Distributed%20Systems%20by%20Roberto%20Vitillo%2F05.%20Resiliency%2Fimages%2Frisk-matrix.png" alt="Risk matrix for prioritizing faults">

---

## Redundancy

> "Redundancy == replication of functionality or state. This is the first line of defense against failures."

### Prerequisites for Effective Redundancy
1. Added complexity must not cost more availability than it adds
2. Reliable health detection for components
3. Ability to run in degraded mode
4. Recovery path to fully redundant mode

### Geographic Distribution

**Availability Zones (AZ):**
- Multiple data centers per region
- Cross-connected with high-speed links
- Far enough to minimize correlated failures
- Close enough for low latency (enables synchronous replication)

**Multi-Region Architecture:**

<img src="https://pagefy.io/api/asset?path=%2Fvar%2Ftask%2Fcontent%2FUnderstanding%20Distributed%20Systems%20by%20Roberto%20Vitillo%2F05.%20Resiliency%2Fimages%2Fdc-replication.png" alt="Datacenter replication across regions">

---

## Fault Isolation

### Bulkhead Pattern
Named after ship hull compartments - if one floods, others stay intact.

**Partitioning:**
- Limit blast radius to one partition
- 6 instances in 3 partitions = only 33% impact
- More partitions = smaller blast radius

<img src="https://pagefy.io/api/asset?path=%2Fvar%2Ftask%2Fcontent%2FUnderstanding%20Distributed%20Systems%20by%20Roberto%20Vitillo%2F05.%20Resiliency%2Fimages%2Fpartitioning.png" alt="Partitioning for fault isolation">

### Shuffle Sharding
- Assign instances to multiple "virtual partitions"
- Users unlikely to share same partition combination
- Partial overlap = partial (not complete) degradation

<img src="https://pagefy.io/api/asset?path=%2Fvar%2Ftask%2Fcontent%2FUnderstanding%20Distributed%20Systems%20by%20Roberto%20Vitillo%2F05.%20Resiliency%2Fimages%2Fshuffle-sharding.png" alt="Shuffle sharding diagram">

### Cellular Architecture
- Partition entire stack with dependencies into cells
- Each cell completely independent
- Gateway routes requests to appropriate cell
- Scale by adding cells, not growing existing ones

<img src="https://pagefy.io/api/asset?path=%2Fvar%2Ftask%2Fcontent%2FUnderstanding%20Distributed%20Systems%20by%20Roberto%20Vitillo%2F05.%20Resiliency%2Fimages%2Fazure-storage-cellular-architecture.png" alt="Azure Storage cellular architecture">

---

## Downstream Resiliency Patterns

### Timeouts
> "Rule of thumb - always set timeouts when making external calls."

**Duration guideline:** Set to 99.9th percentile of downstream response time

### Retry with Exponential Backoff

**Formula:**
```
delay = min(cap, initial_backoff * 2^attempt)
```

**With jitter:**
```
delay = random(0, min(cap, initial_backoff * 2^attempt))
```

**Retry Storm:**

<img src="https://pagefy.io/api/asset?path=%2Fvar%2Ftask%2Fcontent%2FUnderstanding%20Distributed%20Systems%20by%20Roberto%20Vitillo%2F05.%20Resiliency%2Fimages%2Fretry-storm.png" alt="Retry storm diagram">

**Retry Amplification:**

<img src="https://pagefy.io/api/asset?path=%2Fvar%2Ftask%2Fcontent%2FUnderstanding%20Distributed%20Systems%20by%20Roberto%20Vitillo%2F05.%20Resiliency%2Fimages%2Fretry-amplification.png" alt="Retry amplification in service chain">

**Solution:** Retry at single level, fail fast at others

### Circuit Breaker
Detects long-term degradations and blocks requests until resolved.

**States:**
- **Closed:** All requests pass through
- **Open:** All requests immediately fail
- **Half-open:** Limited requests to test recovery

<img src="https://pagefy.io/api/asset?path=%2Fvar%2Ftask%2Fcontent%2FUnderstanding%20Distributed%20Systems%20by%20Roberto%20Vitillo%2F05.%20Resiliency%2Fimages%2Fcircuit-breaker.png" alt="Circuit breaker state diagram">

**Benefits:**
- Fast failure (no waiting for timeout)
- Reduces load on struggling service
- Automatic recovery testing

---

## Upstream Resiliency Patterns

### Load Shedding
Drop low-priority requests when overloaded.

**Strategies:**
- Reject at load balancer before reaching application
- Return 503 Service Unavailable
- Use priority queues (serve high-priority first)

### Load Leveling

<img src="https://pagefy.io/api/asset?path=%2Fvar%2Ftask%2Fcontent%2FUnderstanding%20Distributed%20Systems%20by%20Roberto%20Vitillo%2F05.%20Resiliency%2Fimages%2Fload-leveling.png" alt="Load leveling with message queue">

### Rate Limiting
Limit requests per user/IP to prevent abuse.

**Algorithms:**
- **Token bucket:** Tokens added at fixed rate, consumed per request
- **Leaky bucket:** Requests processed at fixed rate
- **Fixed window:** Count resets at fixed intervals
- **Sliding window:** More accurate but complex

**Single-process implementation:**

<img src="https://pagefy.io/api/asset?path=%2Fvar%2Ftask%2Fcontent%2FUnderstanding%20Distributed%20Systems%20by%20Roberto%20Vitillo%2F05.%20Resiliency%2Fimages%2Fepochs-1m.png" alt="Rate limiting time buckets">

<img src="https://pagefy.io/api/asset?path=%2Fvar%2Ftask%2Fcontent%2FUnderstanding%20Distributed%20Systems%20by%20Roberto%20Vitillo%2F05.%20Resiliency%2Fimages%2Fincrementing-bucket-counter.png" alt="Incrementing bucket counter">

<img src="https://pagefy.io/api/asset?path=%2Fvar%2Ftask%2Fcontent%2FUnderstanding%20Distributed%20Systems%20by%20Roberto%20Vitillo%2F05.%20Resiliency%2Fimages%2Fsliding-window.png" alt="Sliding window rate limiting">

**Distributed implementation:**

<img src="https://pagefy.io/api/asset?path=%2Fvar%2Ftask%2Fcontent%2FUnderstanding%20Distributed%20Systems%20by%20Roberto%20Vitillo%2F05.%20Resiliency%2Fimages%2Fbatch-update.png" alt="Batch update distributed rate limiting">

### Backpressure
Downstream service signals upstream to slow down.

**Mechanisms:**
- Queue size limits
- TCP flow control
- Explicit backpressure in streaming protocols

---

## Testing for Resiliency

### Chaos Engineering
Deliberately inject failures to test system resilience.

**Examples:**
- Randomly terminate instances (Chaos Monkey)
- Inject network latency
- Simulate datacenter failures
- Inject resource exhaustion

**Principles:**
- Start small (canary environment)
- Define steady-state metrics
- Minimize blast radius
- Automate experiments

### Game Days
Scheduled exercises where team practices incident response.

**Benefits:**
- Validates runbooks and procedures
- Trains team on failure scenarios
- Identifies gaps in monitoring/alerting
- Builds confidence in handling real incidents

---

## Monitoring and Alerting

### Observability Pillars

**Metrics:** Numerical measurements over time
- Request rate, error rate, latency
- System resources (CPU, memory, disk)
- Business metrics (signups, revenue)

**Logs:** Discrete event records
- Structured logging (JSON)
- Centralized aggregation
- Search and analysis

**Traces:** Request flow across services
- Distributed tracing (Jaeger, Zipkin)
- Identify bottlenecks
- Understand service dependencies

### Alerting Best Practices

**Alert on symptoms, not causes:**
- Bad: "Disk 90% full"
- Good: "API latency p99 > 500ms"

**Reduce noise:**
- Alert fatigue leads to ignored alerts
- Every alert should be actionable
- Use appropriate severity levels

**Runbooks:**
- Document investigation steps
- Link from alert to runbook
- Keep updated based on incidents
