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

---

## HTTP Caching

**Cache-Control Header** tells browsers how to handle resources:
- **Static resources** (HTML, CSS, JS): Can be cached aggressively
- **Dynamic resources** (user profiles, API data): Require careful caching

**Benefits:**
- Reduces network calls
- Improves response time
- Reduces server load

---

## Content Delivery Networks (CDN)

Distributed network of servers that cache content geographically close to users.

**Benefits:**
- Lower latency (content served from nearby location)
- Reduced load on origin servers
- Better availability through geographic distribution

**Use cases:**
- Static assets (images, CSS, JavaScript)
- Video streaming
- API responses (with careful cache invalidation)

---

## Partitioning

Splitting data across multiple nodes to distribute load.

### Partitioning Strategies

**Range-based**: Partition by key ranges (A-M, N-Z)
- Simple to implement
- Risk of hotspots if data not uniformly distributed

**Hash-based**: Use hash function to determine partition
- Better load distribution
- Makes range queries difficult

**Consistent Hashing**: Minimize data movement when nodes added/removed
- Nodes and keys mapped to ring
- Key assigned to first node clockwise on ring
- Adding/removing node only affects immediate neighbors

---

## Load Balancing

Distribute incoming requests across multiple servers.

### Load Balancing Algorithms

- **Round Robin**: Distribute requests sequentially
- **Least Connections**: Send to server with fewest active connections
- **Least Response Time**: Send to fastest responding server
- **IP Hash**: Use client IP to determine server (session affinity)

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
- Simple to implement
- Write bottleneck at leader
- Read scaling via replicas

**Multi-leader**: Multiple nodes accept writes
- Better write performance
- Complex conflict resolution
- Used in multi-datacenter setups

**Leaderless**: All nodes accept reads and writes
- High availability
- Requires quorum reads/writes
- Eventually consistent

---

## Caching

### Cache Strategies

**Cache-aside**: Application checks cache first, loads from DB on miss
- Application controls caching logic
- Cache failures don't break application

**Write-through**: Write to cache and DB simultaneously
- Always consistent
- Higher write latency

**Write-behind**: Write to cache, async write to DB
- Lower write latency
- Risk of data loss if cache fails

### Cache Invalidation

> "There are only two hard things in Computer Science: cache invalidation and naming things." - Phil Karlton

**Strategies:**
- **TTL (Time-to-Live)**: Expire after fixed duration
- **Event-based**: Invalidate when data changes
- **LRU (Least Recently Used)**: Evict least-used items when full

---

## Microservices

Architectural pattern where application is composed of small, independent services.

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
