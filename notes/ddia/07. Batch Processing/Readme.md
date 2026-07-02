# 07. Batch Processing

## What Is Batch Processing?

Batch processing processes large volumes of data without user interaction, typically:
- **Reads from files or databases**
- **Processes the data in bulk**
- **Writes the results somewhere**

Key characteristics: **bounded input**, **no timing requirements**, **high throughput**.

## Unix Philosophy and Pipe-Based Processing

The Unix approach to batch processing:

- Each program does one thing well
- Programs can be composed via pipes
- Text as the universal interface format

Example: `cat access.log | awk '{print $7}' | sort | uniq -c | sort -rn | head -10`

**Strengths**: Simple, composable, transparent
**Limitations**: Single-machine, text-only, no schema, hard to parallelize

## MapReduce

Google's MapReduce framework (Dean & Ghemawat, 2004) brought the Unix philosophy to large-scale distributed computation.

### How MapReduce Works

1. **Map phase**: Input data is split; each mapper applies a user-defined map function to produce key-value pairs
2. **Shuffle/sort**: The framework groups all values for the same key together (the magic that makes it distributed)
3. **Reduce phase**: A user-defined reduce function processes each group of values

<img src="https://pagefy.io/api/asset?path=%2Fvar%2Ftask%2Fcontent%2FDesigning%20Data-Intensive%20Applications%20by%20Martin%20Kleppmann%2F10.%20Batch%20Processing%2Fimages%2Fmapreduce-job.png" alt="MapReduce Job" />

```
Map(key, value) ? list(key2, value2)
Reduce(key2, list(value2)) ? list(result)
```

### Example: Counting URL Visits

```
Map: For each log line, emit (URL, 1)
Reduce: For each URL, sum all the 1s ? total count
```

### Map's??

The input to a MapReduce job is a set of files in a distributed filesystem (HDFS, GFS):
- **HDFS**: Hadoop Distributed File System — files split into large blocks (128MB), replicated across machines
- Designed for **sequential reads** of large files; not for random access

### Mapper and Reducer Composition

Complex jobs are composed as pipelines of MapReduce steps, where the output of one step is the input to the next.

### Fault Tolerance

- If a mapper or reducer fails, the framework re-executes it on another machine
- Intermediate data (mapper output) is materialized to disk ? significant I/O overhead

## Beyond MapReduce: Dataflow Engines

MapReduce's materialize-every-step-to-disk approach is very expensive. **Dataflow engines** (Spark, Flink, Flume) improve on this:

### Key Innovations

1. **In-memory pipelining**: Instead of writing intermediate results to disk, pass them through operators in memory
2. **Whole-dataflow optimization**: Can optimize across the entire job graph
3. **Richer operators**: Not limited to map and reduce; join, filter, aggregate, etc.

### Join Algorithms in Batch Processing

**Sort-merge join**: Sort both datasets by join key; merge them ? efficient on large data

<img src="https://pagefy.io/api/asset?path=%2Fvar%2Ftask%2Fcontent%2FDesigning%20Data-Intensive%20Applications%20by%20Martin%20Kleppmann%2F10.%20Batch%20Processing%2Fimages%2Fsort-merge-join.png" alt="Sort-Merge Join" />

**Broadcast hash join**: If one dataset is small, broadcast it to all nodes and build a hash table ? avoids the shuffle

**Partitioned hash join**: Both datasets partitioned by the same key ? co-partitioned joins

<img src="https://pagefy.io/api/asset?path=%2Fvar%2Ftask%2Fcontent%2FDesigning%20Data-Intensive%20Applications%20by%20Martin%20Kleppmann%2F10.%20Batch%20Processing%2Fimages%2Fuser-activity-join.png" alt="User Activity Join" />

### Dataflow APIs

Spark, Flink, and similar engines provide high-level APIs:
- **Declarative**: SQL-like queries that the engine optimizes
- **Imperative**: RDD/DataFrame operations that specify the computation explicitly
- **Hybrid**: SQL + user-defined functions

## Graph and Iterative Processing

Some algorithms need to iterate until convergence (PageRank, BFS):

- **Pregel model**: Bulk Synchronous Parallel (BSP) — nodes send messages to each other in supersteps separated by synchronization barriers
- **Spark GraphX**: Expresses graph-parallel computation as a series of join and group-by operations

## The Output of Batch Processing

Where does the result go?

1. **Search indexes**: Build a Lucene/Solr index from a batch job output
2. **Key-value stores**: Write results to a database for serving (e.g., Cassandra, HBase)
3. **Materialized views**: Pre-computed tables that are updated by batch jobs

### Building Search Indexes

One common use of batch processing: build a full-text search index:
- Parse all documents, extract terms
- Build an inverted index mapping terms ? documents
- Write the index to the search engine's storage format

## Key Takeaways

1. **Unix pipes** are the original batch processing — still relevant for small-scale tasks
2. **MapReduce** was the first widely-used distributed batch framework but suffered from I/O overhead
3. **Dataflow engines** (Spark, Flink) replaced MapReduce by keeping intermediate data in memory
4. **Joins** in batch processing use different strategies than in databases — sort-merge, broadcast hash, partitioned hash
5. **Batch job outputs** often build search indexes, key-value stores, or materialized views
6. **Graph/iterative** algorithms need special frameworks (Pregel/BSP, GraphX)
