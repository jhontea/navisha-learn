# 01. Encoding and Evolution

## Why Encoding Matters

Applications inevitably evolve over time. Data formats change, schemas evolve, and systems must handle both old and new versions simultaneously. This chapter explores how data is encoded (serialized) for storage, transmission across the network, and archival — and how to handle schema changes gracefully.

## Formats for Encoding Data

### Language-Specific Serialization

Most programming languages provide built-in serialization (Java's `Serializable`, Python's `pickle`, Ruby's `Marshal`). These are convenient but problematic:

- **Tied to a language**: Can't easily share data with services written in other languages
- **Security risks**: Decoding arbitrary data can lead to remote code execution
- **Versioning**: Often don't handle schema evolution well
- **Efficiency**: Generally poor space efficiency compared to generic formats

### JSON, XML, and CSV

These text-based formats are widely used for data interchange:

- **XML**: Verbose, schema support (XSD), good for documents
- **JSON**: Simple, web-native, but lacks binary string support and has ambiguous number precision
- **CSV**: Flat, simple, but no nested structure, ambiguous formatting

Limitations:
- **Ambiguity in numbers**: JSON has no distinction between integers and floating-point; large numbers lose precision in IEEE 754 double
- **No binary string support**: JSON requires text; binary data must be Base64-encoded (33% overhead)
- **Schema evolution**: CSV has no schema; XML/JSON have optional schemas but many implementations don't use them

<img src="https://pagefy.io/api/asset?path=%2Fvar%2Ftask%2Fcontent%2FDesigning%20Data-Intensive%20Applications%20by%20Martin%20Kleppmann%2F4.%20Encoding%20and%20Evolution%2Fimages%2Fmessagepack-encoding.png" alt="MessagePack Encoding" />

### Binary Formats

**Thrift and Protocol Buffers (Protobuf)** — Both developed at large scale (Facebook and Google respectively):

- Require a schema defined in an IDL (Interface Definition Language)
- Code generation produces typed classes in target languages
- Encode data more compactly than JSON/XML
- Support **field tags** (numeric IDs) that allow schema evolution

<img src="https://pagefy.io/api/asset?path=%2Fvar%2Ftask%2Fcontent%2FDesigning%20Data-Intensive%20Applications%20by%20Martin%20Kleppmann%2F4.%20Encoding%20and%20Evolution%2Fimages%2Fthrift-binary-protocol.png" alt="Thrift BinaryProtocol" />

<img src="https://pagefy.io/api/asset?path=%2Fvar%2Ftask%2Fcontent%2FDesigning%20Data-Intensive%20Applications%20by%20Martin%20Kleppmann%2F4.%20Encoding%20and%20Evolution%2Fimages%2Fthrift-compact-protocol.png" alt="Thrift CompactProtocol" />

<img src="https://pagefy.io/api/asset?path=%2Fvar%2Ftask%2Fcontent%2FDesigning%20Data-Intensive%20Applications%20by%20Martin%20Kleppmann%2F4.%20Encoding%20and%20Evolution%2Fimages%2Fprotocol-buffers.png" alt="Protocol Buffers" />

**Apache Avro** — Developed for Hadoop:

- Also uses a schema but doesn't require field tags
- Supports schema evolution through **reader's schema** vs **writer's schema** resolution
- Better for dynamically typed data and when schemas change frequently
- The writer's schema can be embedded in the data or stored separately

<img src="https://pagefy.io/api/asset?path=%2Fvar%2Ftask%2Fcontent%2FDesigning%20Data-Intensive%20Applications%20by%20Martin%20Kleppmann%2F4.%20Encoding%20and%20Evolution%2Fimages%2Favro-encoding.png" alt="Avro Encoding" />

### Key Comparison

| Format | Schema Required | Schema Evolution | Compactness | Human Readable |
|--------|----------------|-------------------|------------|----------------|
| JSON | No | Limited | Low | Yes |
| XML | Optional | DTD/XSD | Very Low | Yes |
| Protobuf | Yes (proto3) | Good (field tags) | High | No |
| Thrift | Yes | Good (field IDs) | High | No |
| Avro | Yes | Excellent (schema resolution) | High | No |

## Schema Evolution Rules

### Forward and Backward Compatibility

- **Backward compatibility**: Newer code can read data written by older code
- **Forward compatibility**: Older code can read data written by newer code

Both are typically needed in rolling upgrades where different versions of a service run simultaneously.

### Protobuf/Thrift Evolution Rules

- **Adding a field**: Give it a new field tag number ? old code ignores the new field (forward compat), new code fills default for missing field (backward compat)
- **Removing a field**: Cannot reuse the field tag number ? mark as `reserved` or `deprecated`
- **Changing a field type**: Possible but risky; some types are compatible (e.g., int32 ? int64), others aren't

### Avro Evolution Rules

- Avro uses field **names** (not numeric tags) for matching
- Adding a field with a default ? backward compatible
- Removing a field with a default ? forward compatible

<img src="https://pagefy.io/api/asset?path=%2Fvar%2Ftask%2Fcontent%2FDesigning%20Data-Intensive%20Applications%20by%20Martin%20Kleppmann%2F4.%20Encoding%20and%20Evolution%2Fimages%2Favro-schema-resolution.png" alt="Avro Schema Resolution" />

- The schema resolution process matches fields by name between writer's and reader's schemas

<img src="https://pagefy.io/api/asset?path=%2Fvar%2Ftask%2Fcontent%2FDesigning%20Data-Intensive%20Applications%20by%20Martin%20Kleppmann%2F4.%20Encoding%20and%20Evolution%2Fimages%2Fdata-loss-older-version.png" alt="Data Loss with Older Versions" />

## Modes of Dataflow

### Via Databases

- The database acts as a channel between processes (one writes, another reads later)
- Schema evolution is critical: data written by an old version may be read years later by a new version
- Think of the database as a "data contract" that must support backward compatibility indefinitely

### Via Service Calls (REST and RPC)

- **REST**: Uses HTTP verbs, resources identified by URLs, JSON/XML payloads
- **RPC (Remote Procedure Call)**: Tries to make remote calls look like local function calls — a flawed abstraction
  - Network problems: variable latency, packet loss, timeouts
  - Idempotency: retrying a failed call may cause duplicate execution
  - gRPC: Modern RPC framework using Protobuf over HTTP/2, with streaming support

### Via Message Passing (Async Messaging)

- **Message brokers** (RabbitMQ, Kafka): Decouple senders from receivers
- **Advantages**: 
  - Sender doesn't need to know the receiver
  - Buffering: if the receiver is down, messages queue up
  - Natural one-to-many (pub/sub) patterns
- **Actor model**: Encapsulates state + behavior in actors that communicate by message passing. Used in Erlang, Akka.

## Key Takeaways

1. **Rolling upgrades require both forward and backward compatibility** in your data encoding
2. **Schema-evolution-aware formats** (Protobuf, Thrift, Avro) are safer than schemaless formats for long-lived data
3. **Avro** excels when schemas change frequently or you need dynamic typing
4. **Don't use language-specific serialization** for data interchange
5. **The data flow model** (databases, services, messages) determines which encoding format and evolution strategy is appropriate
6. **RPC is not like a local function call** — always account for partial failures, retries, and idempotency
