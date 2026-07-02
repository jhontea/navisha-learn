# Understanding Distributed Systems - Scalability

**Book:** Understanding Distributed Systems by Roberto Vitillo  
**Chapter:** 4 - Scalability

---

## Core Concepts

To scale, an application must run without performance degradation. The only long-term solution is to scale horizontally.

**Scaling Approaches:**
- **Vertical (scaling up)**: Buy more expensive hardware (has limits)
- **Horizontal (scaling out)**: Add more machines working together
- **Functional decomposition**: Break application into independent components
- **Partitioning**: Split data into partitions & distribute among nodes
- **Replication**: Replicate data or functionality across nodes

<img src="https://pagefy.io/api/asset?path=%2Fvar%2Ftask%2Fcontent%2FUnderstanding%20Distributed%20Systems%20by%20Roberto%20Vitillo%2F04.%20Scalability%2Fimages%2Fcruder-app.png" alt="Initial CRUDE application architecture">

<img src="https://pagefy.io/api/asset?path=%2Fvar%2Ftask%2Fcontent%2FUnderstanding%20Distributed%20Systems%20by%20Roberto%20Vitillo%2F04.%20Scalability%2Fimages%2Fcruder-enhanced.png" alt="CRUDE application with functional decomposition">

---

## HTTP Caching

**Cache-Control Header** tells browsers how to handle resources:
- **Static resources** (HTML, CSS, JS): Can be cached aggressively
- **Dynamic resources** (user profiles, API data): Require careful caching

<img src="https://pagefy.io/api/asset?path=%2Fvar%2Ftask%2Fcontent%2FUnderstanding%20Distributed%20Systems%20by%20Roberto%20Vitillo%2F04.%20Scalability%2Fimages%2Fhttp-caching-example.png" alt="HTTP caching example with Cache-Control header">

**Benefits:**
- Reduces network calls
- Improves response time
- Reduces server load

### Reverse Proxies

<img src="https://pagefy.io/api/asset?path=%2Fvar%2Ftask%2Fcontent%2FUnderstanding%20Distributed%20Systems%20by%20Roberto%20Vitillo%2F04.%20Scalability%2Fimages%2Fstale-data-not-modified.png" alt="Stale data not modified response">

<img src="https://pagefy.io/api/asset?path=%2Fvar%2Ftask%2Fcontent%2FUnderstanding%20Distributed%20Systems%20by%20Roberto%20Vitillo%2F04.%20Scalability%2Fimages%2Freverse-proxy.png" alt="Reverse proxy architecture">

---

## Content Delivery Networks (CDN)

Distributed network of servers that cache content geographically close to users.

**Benefits:**
- Lower latency (content served from nearby location)
- Reduced load on origin servers
- Better availability through geographic distribution

<img src="https://pagefy.io/api/asset?path=%2Fvar%2Ftask%2Fcontent%2FUnderstanding%20Distributed%20Systems%20by%20Roberto%20Vitillo%2F04.%20Scalability%2Fimages%2Fcdn-example.png" alt="CDN architecture example">

**Use cases:**
- Static assets (images, CSS, JavaScript)
- Video streaming
- API responses (with careful cache invalidation)

---

## Partitioning

Splitting data across multiple nodes to distribute load.

<img src="https://pagefy.io/api/asset?path=%2Fvar%2Ftask%2Fcontent%2FUnderstanding%20Distributed%20Systems%20by%20Roberto%20Vitillo%2F04.%20Scalability%2Fimages%2Fpartition-example.png" alt="Partitioning example with gateway service">

### Partitioning Strategies

**Range-based**: Partition by key ranges (A-M, N-Z)
- Simple to implement
- Risk of hotspots if data not uniformly distributed

<img src="https://pagefy.io/api/asset?path=%2Fvar%2Ftask%2Fcontent%2FUnderstanding%20Distributed%20Systems%20by%20Roberto%20Vitillo%2F04.%20Scalability%2Fimages%2Frange-partitioning.png" alt="Range partitioning diagram">

**Hash-based**: Use hash function to determine partition
- Better load distribution
- Makes range queries difficult

<img src="https://pagefy.io/api/asset?path=%2Fvar%2Ftask%2Fcontent%2FUnderstanding%20Distributed%20Systems%20by%20Roberto%20Vitillo%2F04.%20Scalability%2Fimages%2Fhash-partitioning.png" alt="Hash partitioning diagram">

**Consistent Hashing**: Minimize data movement when nodes added/removed
- Nodes and keys mapped to ring
- Key assigned to first node clockwise on ring
- Adding/removing node only affects immediate neighbors

<img src="https://pagefy.io/api/asset?path=%2Fvar%2Ftask%2Fcontent%2FUnderstanding%20Distributed%20Systems%20by%20Roberto%20Vitillo%2F04.%20Scalability%2Fimages%2Fconsistent-hashing.png" alt="Consistent hashing ring">

<img src="https://pagefy.io/api/asset?path=%2Fvar%2Ftask%2Fcontent%2FUnderstanding%20Distributed%20Systems%20by%20Roberto%20Vitillo%2F04.%20Scalability%2Fimages%2Fconsistent-hashing-rebalancing.png" alt="Consistent hashing rebalancing when node added">

---

## File Storage

### Blob Storage Architecture

<img src="https://pagefy.io/api/asset?path=%2Fvar%2Ftask%2Fcontent%2FUnderstanding%20Distributed%20Systems%20by%20Roberto%20Vitillo%2F04.%20Scalability%2Fimages%2Fas-architecture.png" alt="Azure Storage architecture">

<img src="https://pagefy.io/api/asset?path=%2Fvar%2Ftask%2Fcontent%2FUnderstanding%20Distributed%20Systems%20by%20Roberto%20Vitillo%2F04.%20Scalability%2Fimages%2Fas-partition-layer.png" alt="Azure Storage partition layer">

<img src="https://pagefy.io/api/asset?path=%2Fvar%2Ftask%2Fcontent%2FUnderstanding%20Distributed%20Systems%20by%20Roberto%20Vitillo%2F04.%20Scalability%2Fimages%2Fas-partition-manager.png" alt="Azure Storage partition manager">

---

## Load Balancing

Distribute incoming requests across multiple servers.

### Load Balancing Algorithms

- **Round Robin**: Distribute requests sequentially
- **Least Connections**: Send to server with fewest active connections
- **Least Response Time**: Send to fastest responding server
- **IP Hash**: Use client IP to determine server (session affinity)

### DNS Load Balancing

<img src="https://pagefy.io/api/asset?path=%2Fvar%2Ftask%2Fcontent%2FUnderstanding%20Distributed%20Systems%20by%20Roberto%20Vitillo%2F04.%20Scalability%2Fimages%2Fdns-load-balancing.png" alt="DNS load balancing diagram">

### Network Load Balancing

<img src="https://pagefy.io/api/asset?path=%2Fvar%2Ftask%2Fcontent%2FUnderstanding%20Distributed%20Systems%20by%20Roberto%20Vitillo%2F04.%20Scalability%2Fimages%2Fnetwork-load-balancer.png" alt="Network load balancer architecture">

### Health Checks

Load balancers must detect unhealthy servers:
- **Active health checks**: Periodic requests to health endpoint
- **Passive health checks**: Monitor real traffic for failures

---

## Data Storage

### SQL vs NoSQL

**SQL (Relational)**:
- Strong consistency guarantees
- ACID transactions
- Complex queries with JOINs
- Vertical scaling limitations

**NoSQL**:
- Horizontal scalability
- Flexible schema
- Eventually consistent (often)
- Limited query capabilities

### Replication Patterns

**Single-leader**: One primary handles writes, replicas handle reads

<img src="https://pagefy.io/api/asset?path=%2Fvar%2Ftask%2Fcontent%2FUnderstanding%20Distributed%20Systems%20by%20Roberto%20Vitillo%2F04.%20Scalability%2Fimages%2Fleader-follower-replication.png" alt="Leader-follower replication">

**Multi-leader**: Multiple nodes accept writes
- Better write performance
- Complex conflict resolution
- Used in multi-datacenter setups

**Leaderless**: All nodes accept reads and writes
- High availability
- Requires quorum reads/writes
- Eventually consistent

### NoSQL Examples

<img src="https://pagefy.io/api/asset?path=%2Fvar%2Ftask%2Fcontent%2FUnderstanding%20Distributed%20Systems%20by%20Roberto%20Vitillo%2F04.%20Scalability%2Fimages%2Fdynamodb-table-example-1.png" alt="DynamoDB table example - orders by customer">

<img src="https://pagefy.io/api/asset?path=%2Fvar%2Ftask%2Fcontent%2FUnderstanding%20Distributed%20Systems%20by%20Roberto%20Vitillo%2F04.%20Scalability%2Fimages%2Fdynamodb-table-example-2.png" alt="DynamoDB table example - multiple entity types">

---

## Caching

### Cache Strategies

**Cache-aside (write-through-aside)**: Application checks cache first, loads from DB on miss

<img src="https://pagefy.io/api/asset?path=%2Fvar%2Ftask%2Fcontent%2FUnderstanding%20Distributed%20Systems%20by%20Roberto%20Vitillo%2F04.%20Scalability%2Fimages%2Fwrite-aside.png" alt="Write-through-aside cache pattern">

**Write-through**: Write to cache and DB simultaneously

<img src="https://pagefy.io/api/asset?path=%2Fvar%2Ftask%2Fcontent%2FUnderstanding%20Distributed%20Systems%20by%20Roberto%20Vitillo%2F04.%20Scalability%2Fimages%2Fwrite-through-cache.png" alt="Write-through cache pattern">

**Write-behind**: Write to cache, async write to DB

<img src="https://pagefy.io/api/asset?path=%2Fvar%2Ftask%2Fcontent%2FUnderstanding%20Distributed%20Systems%20by%20Roberto%20Vitillo%2F04.%20Scalability%2Fimages%2Fwrite-back-cache.png" alt="Write-back cache pattern">

### Cache Invalidation

> "There are only two hard things in Computer Science: cache invalidation and naming things." - Phil Karlton

**Strategies:**
- **TTL (Time-to-Live)**: Expire after fixed duration
- **Event-based**: Invalidate when data changes
- **LRU (Least Recently Used)**: Evict least-used items when full

### Local Cache

<img src="https://pagefy.io/api/asset?path=%2Fvar%2Ftask%2Fcontent%2FUnderstanding%20Distributed%20Systems%20by%20Roberto%20Vitillo%2F04.%20Scalability%2Fimages%2Flocal-cache.png" alt="Local in-process cache">

### External Cache

<img src="https://pagefy.io/api/asset?path=%2Fvar%2Ftask%2Fcontent%2FUnderstanding%20Distributed%20Systems%20by%20Roberto%20Vitillo%2F04.%20Scalability%2Fimages%2Fexternal-cache.png" alt="External distributed cache">

---

## Microservices

Architectural pattern where application is composed of small, independent services.

### Monolithic vs Microservices

<img src="https://pagefy.io/api/asset?path=%2Fvar%2Ftask%2Fcontent%2FUnderstanding%20Distributed%20Systems%20by%20Roberto%20Vitillo%2F04.%20Scalability%2Fimages%2Fmonolithic-app.png" alt="Monolithic application architecture">

<img src="https://pagefy.io/api/asset?path=%2Fvar%2Ftask%2Fcontent%2FUnderstanding%20Distributed%20Systems%20by%20Roberto%20Vitillo%2F04.%20Scalability%2Fimages%2Fmicroservices.png" alt="Microservices architecture">

**Benefits:**
- Independent deployment
- Technology diversity
- Fault isolation
- Team autonomy

**Challenges:**
- Distributed system complexity
- Network latency between services
- Difficult to test end-to-end
- Operational overhead

### Service Mesh

Infrastructure layer handling service-to-service communication:
- Load balancing
- Service discovery
- Failure recovery
- Metrics and monitoring
- Access control

### API Gateway

<img src="https://pagefy.io/api/asset?path=%2Fvar%2Ftask%2Fcontent%2FUnderstanding%20Distributed%20Systems%20by%20Roberto%20Vitillo%2F04.%20Scalability%2Fimages%2Fapi-gateway.png" alt="API gateway architecture">

---

## Control Planes and Data Planes

**Data plane**: Handles actual user requests
- Optimized for low latency
- Horizontally scalable
- Stateless when possible

**Control plane**: Manages system configuration
- Can tolerate higher latency
- Handles admin operations
- Updates data plane configuration

**File store as buffer:**

<img src="https://pagefy.io/api/asset?path=%2Fvar%2Ftask%2Fcontent%2FUnderstanding%20Distributed%20Systems%20by%20Roberto%20Vitillo%2F04.%20Scalability%2Fimages%2Ffile-store-as-buffer.png" alt="File store as buffer between control and data planes">

**Push-based configuration:**

<img src="https://pagefy.io/api/asset?path=%2Fvar%2Ftask%2Fcontent%2FUnderstanding%20Distributed%20Systems%20by%20Roberto%20Vitillo%2F04.%20Scalability%2Fimages%2Fcontrol-plane-data-plane.png" alt="Control plane pushing configuration to data plane">

**Separation benefits:**
- Independent scaling
- Control plane issues don't affect data plane
- Easier to reason about system behavior

---

## Messaging

### Message Queues

Decouple producers from consumers using asynchronous messaging.

**Benefits:**
- Load leveling (absorb traffic spikes)
- Fault tolerance (retry failed messages)
- Scalability (add consumers as needed)

**Patterns:**
- **Point-to-point**: One consumer per message
- **Publish-subscribe**: Multiple consumers per message
- **Dead letter queue**: Store messages that failed processing

### Event Streaming

Durable, ordered log of events (e.g., Apache Kafka).

**Use cases:**
- Event sourcing
- Change data capture
- Real-time analytics
- Microservice communication

**Benefits:**
- Replay capability
- Multiple consumers
- High throughput
- Persistent storage
