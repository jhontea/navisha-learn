# 03. Partitioning

## Why Partition?

For very large datasets or very high query throughput, replication alone is not enough — we need to **break the data into partitions** (also called **shards**). Each partition is a separate dataset that can be stored on a different node.

Goals of partitioning:
- **Even data distribution**: Spread data and query load evenly across nodes
- **Even load distribution**: Avoid hot spots that overwhelm individual nodes

<img src="https://pagefy.io/api/asset?path=%2Fvar%2Ftask%2Fcontent%2FDesigning%20Data-Intensive%20Applications%20by%20Martin%20Kleppmann%2F6.%20Partitioning%2Fimages%2Freplication-and-partitioning.png" alt="Replication and Partitioning" />

## Partitioning by Key Range

- Assign a continuous range of keys to each partition (like encyclopedia volumes: A–B, C–E, etc.)
- Keys are sorted within each partition ? efficient **range queries**
- **Hot spot risk**: If the key space has a sequential pattern (e.g., timestamps), all writes may go to one partition

<img src="https://pagefy.io/api/asset?path=%2Fvar%2Ftask%2Fcontent%2FDesigning%20Data-Intensive%20Applications%20by%20Martin%20Kleppmann%2F6.%20Partitioning%2Fimages%2Fkey-range-partitioning.png" alt="Key Range Partitioning" />

### Mitigation
- Use a prefix per tenant/user to spread load
- Choose key ranges carefully based on known access patterns

## Partitioning by Hash of Key

- Apply a hash function to the key and assign the hash value to a partition
- Eliminates the hot spot problem for sequential keys
- **Trade-off**: Loses the ability to do efficient range queries because adjacent keys may be on different partitions

### Consistent Hashing

A technique for mapping keys to partitions that minimizes data movement when partitions are added or removed. Each partition is assigned a range of hash values on a "ring." When a new partition is added, it only takes over keys from its immediate neighbors.

<img src="https://pagefy.io/api/asset?path=%2Fvar%2Ftask%2Fcontent%2FDesigning%20Data-Intensive%20Applications%20by%20Martin%20Kleppmann%2F6.%20Partitioning%2Fimages%2Fhash-partitioning.png" alt="Hash Partitioning" />

### Hybrid Approach (Cassandra)

Cassandra uses a **composite primary key**: the first column determines the partition (via hash), and remaining columns sort data within the partition (for range queries). This gives you the best of both worlds.

## Skewed Workloads and Hot Spots

Even with hash partitioning, some keys can become hot spots:
- **Celebrities**: A popular user's posts may dominate one partition
- **Sequential IDs**: Auto-incrementing IDs (1, 2, 3, ...) concentrate writes on a single partition

### Relieving Hot Spots

- Add a random prefix or suffix to the key (e.g., `user123_{0-99}`) to spread writes across partitions
- Keep track of which prefixed keys belong together for reads
- This adds complexity to reads (you must query all prefixes and combine)

## Partitioning and Secondary Indexes

Secondary indexes are much harder to partition than primary keys. Two approaches:

### Local Indexes (Document-Partitioned)

- Each partition maintains its own secondary index
- **Write**: Only the partition containing the document needs to be updated ? efficient
- **Read**: Must query **all partitions** (scatter/gather) ? slow for reads

<img src="https://pagefy.io/api/asset?path=%2Fvar%2Ftask%2Fcontent%2FDesigning%20Data-Intensive%20Applications%20by%20Martin%20Kleppmann%2F6.%20Partitioning%2Fimages%2Fdocument-partitioned-index.png" alt="Document-Partitioned Index" />

### Global Indexes (Term-Partitioned)

- Construct a global secondary index, partitioned by the indexed term
- **Read**: Only need to query the partition containing the index term ? efficient
- **Write**: Must update index entries that may be on different partitions ? slower writes and harder to make transactional

<img src="https://pagefy.io/api/asset?path=%2Fvar%2Ftask%2Fcontent%2FDesigning%20Data-Intensive%20Applications%20by%20Martin%20Kleppmann%2F6.%20Partitioning%2Fimages%2Fterm-partitioned-index.png" alt="Term-Partitioned Index" />

## Rebalancing Partitions

As data grows or nodes change, you need to move data between partitions.

### Strategies

1. **Hash mod N**: Simple but moves almost all data when N changes ? terrible
2. **Fixed number of partitions**: Create many more partitions than nodes; assign multiple partitions per node; when adding a node, steal partitions from existing nodes ? **good** (used by Elasticsearch, Riak)

<img src="https://pagefy.io/api/asset?path=%2Fvar%2Ftask%2Fcontent%2FDesigning%20Data-Intensive%20Applications%20by%20Martin%20Kleppmann%2F6.%20Partitioning%2Fimages%2Fadding-node-fixed-partitions.png" alt="Adding Node Fixed Partitions" />

3. **Dynamic partitioning**: Split partitions when they get too big; merge when too small (like B-tree splits) ? **good** (used by HBase, MongoDB)
4. **Proportional partitioning**: Each node gets a fixed fraction of the key space ? **good** (used by Cassandra)

### Automatic vs Manual Rebalancing

- **Fully automatic** (no human input) can cause cascading rebalancing during load spikes
- **Fully manual** is safer but slower
- **Best practice**: Automatic suggestion + human approval

## Request Routing

How does a client know which partition to contact?

1. **Client contacts any node**, which forwards the request ? extra network hop
2. **Client contacts a routing tier** (proxy/middleware) that knows the partition map ? clean separation
3. **Client is partition-aware** ? most efficient but more complex client code

<img src="https://pagefy.io/api/asset?path=%2Fvar%2Ftask%2Fcontent%2FDesigning%20Data-Intensive%20Applications%20by%20Martin%20Kleppmann%2F6.%20Partitioning%2Fimages%2Frequest-routing.png" alt="Request Routing" />

All approaches need a **consistent view** of which node owns which partition. This is typically maintained using:
- **ZooKeeper** or **etcd** for coordination
- **Gossip protocol** (used by Cassandra and Dynamo) for peer-to-peer discovery

<img src="https://pagefy.io/api/asset?path=%2Fvar%2Ftask%2Fcontent%2FDesigning%20Data-Intensive%20Applications%20by%20Martin%20Kleppmann%2F6.%20Partitioning%2Fimages%2Fzookeeper-routing.png" alt="ZooKeeper Routing" />

## Key Takeaways

1. **Key range partitioning** enables efficient range scans but is vulnerable to hot spots
2. **Hash partitioning** distributes load evenly but sacrifices range queries
3. **Composite keys** can give you hash-based partition distribution + range-sorted local data
4. **Secondary indexes** are fundamentally harder to partition than primary keys
5. **Rebalancing** must minimize data movement; fixed-number-of-partitions is the simplest good strategy
6. **Request routing** needs a service discovery or coordination mechanism
