# 08. Stream Processing

## From Batch to Stream

Batch processing processes bounded data on a schedule (hourly, daily). But many applications need to process events **as they happen** — this is stream processing.

## Representing Streams

### Event Streams

A **stream** is an unbounded, ordered sequence of events. Sources of streams:
- **User events**: Clicks, page views, searches
- **Machine events**: Metrics, logs, sensor readings
- **Database changes**: Row inserts/updates/deletes (Change Data Capture)

### Messaging Systems

**Producer ? Message Broker ? Consumer**

#### Direct Messaging (No Broker)

- TCP/RPC between producers and consumers
- **Limitations**: No buffering, no durability, limited scalability

#### Message Brokers

Several categories:

| Type | Examples | Durability | Ordering | Delivery |
|------|----------|-----------|----------|----------|
| Log-based | Kafka, Kinesis | Yes (append-only log) | Per-partition | At-least-once |
| Traditional | RabbitMQ, ActiveMQ | Optional | Per-queue | Various |
| Pull-based | Kafka | Yes | Per-partition | Consumer pulls |
| Push-based | RabbitMQ | Optional | Per-queue | Broker pushes |

### Apache Kafka

Kafka is a distributed, partitioned, replicated commit log:
- **Topics**: Streams of records
- **Partitions**: Each topic is split into partitions for parallelism
- **Consumers**: Part of a consumer group; each partition is read by one consumer

<img src="https://pagefy.io/api/asset?path=%2Fvar%2Ftask%2Fcontent%2FDesigning%20Data-Intensive%20Applications%20by%20Martin%20Kleppmann%2F11.%20Stream%20Processing%2Fimages%2Fload-balancing-fanout.png" alt="Load Balancing Fanout" />

- **Retention**: Messages are retained for a configurable time, not deleted on read
- **Offsets**: Consumers track their position in each partition — enables reprocessing

<img src="https://pagefy.io/api/asset?path=%2Fvar%2Ftask%2Fcontent%2FDesigning%20Data-Intensive%20Applications%20by%20Martin%20Kleppmann%2F11.%20Stream%20Processing%2Fimages%2Fmessage-redelivery-ordering.png" alt="Message Redelivery Ordering" />

<img src="https://pagefy.io/api/asset?path=%2Fvar%2Ftask%2Fcontent%2FDesigning%20Data-Intensive%20Applications%20by%20Martin%20Kleppmann%2F11.%20Stream%20Processing%2Fimages%2Fpartitioned-log.png" alt="Partitioned Log" />

### Change Data Capture (CDC)

<img src="https://pagefy.io/api/asset?path=%2Fvar%2Ftask%2Fcontent%2FDesigning%20Data-Intensive%20Applications%20by%20Martin%20Kleppmann%2F11.%20Stream%20Processing%2Fimages%2Fchange-data-capture.png" alt="Change Data Capture" />

- Capture all row-level changes from a database as a stream
- The database's replication log IS the stream of changes
- Used to keep other systems (search indexes, caches, data warehouses) in sync
- Tools: Debezium, Maxwell

## Processing Streams

### Operations on Streams

- **Filter**: Select events matching a condition
- **Map/Transform**: Modify each event
- **Aggregate**: Count, sum, average over a window
- **Windowing**: Group events into time windows
- **Join**: Enrich events with data from other streams or tables

### Windowing Types

1. **Tumbling window**: Fixed-size, non-overlapping (e.g., 1-minute windows)
2. **Hopping window**: Fixed-size, overlapping (e.g., 5-minute windows advanced by 1 minute)
3. **Sliding window**: All events within a time interval of each other
4. **Session window**: Grouped by activity gaps (e.g., 30 minutes of inactivity ends a session)

### Stream-Stream Join

Join two event streams on a time window:
1. For each event, search for matching events in the other stream within the window
2. Requires a **state store** to keep recent events buffered
3. The state must be cleaned up when the window expires

### Stream-Table Join

Enrich an event stream with data from a database:
1. The database table is loaded into the stream processor as a **local state store**
2. Changes to the table are streamed via CDC to keep the local state up-to-date
3. Each event is joined with the latest state of the table

### Table-Table Join

Maintain a materialized view: when the source tables change, update the derived table.

<img src="https://pagefy.io/api/asset?path=%2Fvar%2Ftask%2Fcontent%2FDesigning%20Data-Intensive%20Applications%20by%20Martin%20Kleppmann%2F11.%20Stream%20Processing%2Fimages%2Fdual-writes-race-condition.png" alt="Dual Writes Race Condition" />

<img src="https://pagefy.io/api/asset?path=%2Fvar%2Ftask%2Fcontent%2FDesigning%20Data-Intensive%20Applications%20by%20Martin%20Kleppmann%2F11.%20Stream%20Processing%2Fimages%2Fstate-and-event-stream.png" alt="State and Event Stream" />

## Time in Stream Processing

### Event Time vs Processing Time

- **Event time**: When the event actually occurred
- **Processing time**: When the stream processor sees the event

<img src="https://pagefy.io/api/asset?path=%2Fvar%2Ftask%2Fcontent%2FDesigning%20Data-Intensive%20Applications%20by%20Martin%20Kleppmann%2F11.%20Stream%20Processing%2Fimages%2Fprocessing-time-artifacts.png" alt="Processing Time Artifacts" />

These can differ significantly due to:
- Network delays
- Processing backlogs
- Clock skew between machines

### Watermarks

A watermark is a bound on how far behind "event time" may be compared to processing time. Events with event times before the watermark are assumed to have all arrived.
- **Heuristic watermarks**: Approximate — may miss some late events or wait unnecessarily
- **Perfect watermarks**: Exact — impossible to achieve in general

### Late Events

Events that arrive after the watermark has passed their time window:
- **Gives up**: Ignore them (acceptable for some applications)
- **Re-process**: Allow late events to update previous windows (the "allow-lateness" approach)

## Exactly-Once Semantics

Processing events "exactly once" is critical for correctness:

- **At-most-once**: Fire and forget; if processing fails, the event is lost
- **At-least-once**: Retry on failure; events may be processed multiple times ? incorrect counts
- **Exactly-once**: Side effects happen exactly once even with retries

**Implementations**:
- **Idempotent operations**: Make operations safe to retry (e.g., use a unique key and upsert)
- **Transaction-based**: Kafka transactions ensure that consume-process-produce cycles are atomic
- **Deduplication**: Track processed event IDs and skip duplicates

## Key Takeaways

1. **Streams** are unbounded sequences of events — they never end
2. **Kafka** is the dominant log-based messaging system for stream processing
3. **Change Data Capture** bridges databases and stream processing
4. **Windowing** is essential — you can't aggregate an infinite stream without windows
5. **Event time vs processing time** is a fundamental challenge — watermarks help but aren't perfect
6. **Exactly-once semantics** are achievable with idempotent operations or Kafka transactions
7. **Stream-table duality**: A table is a stream at a point in time; a stream is the changelog of a table
