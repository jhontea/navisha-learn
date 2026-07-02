# Understanding Distributed Systems - Communication

**Book:** Understanding Distributed Systems by Roberto Vitillo  
**Chapter:** 2 - Communication

---

## Network Protocol Stack

Protocols are arranged in layers, each building on the one below:

- **Link layer**: Interface for network hardware (Ethernet)
- **Internet layer**: Machine-to-machine transmission with best-effort guarantee (IP protocol)
- **Transport layer**: Process-to-process transmission (TCP adds reliability to IP)
- **Application layer**: High-level protocols for applications (HTTP, DNS)

<img src="https://pagefy.io/api/asset?path=%2Fvar%2Ftask%2Fcontent%2FUnderstanding%20Distributed%20Systems%20by%20Roberto%20Vitillo%2F02.%20Communication%2Fimages%2Fnetwork-protocols.png" alt="Network protocol stack layers">

---

## TCP: Reliable Links

### Core Reliability Mechanisms

TCP provides reliable communication over unreliable IP by:
- Splitting byte streams into segments with sequence numbers and checksums
- Detecting holes, duplicates, and corruption
- Requiring acknowledgment for every segment; retransmitting when needed

### Connection Lifecycle

**Three-way handshake** establishes connections by exchanging starting sequence numbers.

<img src="https://pagefy.io/api/asset?path=%2Fvar%2Ftask%2Fcontent%2FUnderstanding%20Distributed%20Systems%20by%20Roberto%20Vitillo%2F02.%20Communication%2Fimages%2Ftcp-handshake.png" alt="TCP three-way handshake diagram">

**Key overhead considerations:**
- Connection setup driven by round-trip time
- Teardown time when closing connections
- Sockets not released immediately after close
- Constantly opening/closing connections drains available sockets

**Mitigation strategies:**
- Use connection pools
- Keep TCP connections open between request/response pairs

### Flow Control

Prevents sender from overflowing receiver's buffer. The receive buffer size is communicated back to sender, who uses it to determine when to back-off.

<img src="https://pagefy.io/api/asset?path=%2Fvar%2Ftask%2Fcontent%2FUnderstanding%20Distributed%20Systems%20by%20Roberto%20Vitillo%2F02.%20Communication%2Fimages%2Ftcp-receive-buffer.png" alt="TCP receive buffer diagram">

<img src="https://pagefy.io/api/asset?path=%2Fvar%2Ftask%2Fcontent%2FUnderstanding%20Distributed%20Systems%20by%20Roberto%20Vitillo%2F02.%20Communication%2Fimages%2Fack-receive-buffer-size.png" alt="ACK receive buffer size communication">

### Congestion Control

Protects the underlying network using a **congestion window** that specifies total packets that can be in-flight (sent but not acknowledged).

- Starts at system default, adjusts based on network feedback
- Timeouts/missed packets â' decrease window
- Successful transmissions â' increase window
- **Key insight**: Slower round trip times yield larger bandwidths. Place servers close to clients.

<img src="https://pagefy.io/api/asset?path=%2Fvar%2Ftask%2Fcontent%2FUnderstanding%20Distributed%20Systems%20by%20Roberto%20Vitillo%2F02.%20Communication%2Fimages%2Fcongestion-window.png" alt="TCP congestion window behavior">

---

## TLS: Secure Links

TLS provides **encryption, authentication, and integrity** for application-layer protocols.

### Encryption
- Initial connection uses asymmetric encryption to negotiate shared secret
- Ongoing communication uses symmetric encryption with shared secret
- Shared secret periodically renegotiated for security

### Authentication

**Digital signature**: Server signs data with private key; client verifies with public key.

**Certificate chain verification:**
- Certificate includes server info, CA info, public key, signed by CA's private key
- Client verifies by following certificate chain up to trusted root CA
- Browsers have pre-installed list of trusted root CAs

<img src="https://pagefy.io/api/asset?path=%2Fvar%2Ftask%2Fcontent%2FUnderstanding%20Distributed%20Systems%20by%20Roberto%20Vitillo%2F02.%20Communication%2Fimages%2Fcertificate-chain.png" alt="Certificate chain verification diagram">

### Integrity

Uses **HMACs** (secure hash functions) to detect tampering and corruption.

---

## DNS: Discovery

DNS is a **distributed, hierarchical, eventually consistent key-value store** mapping hostnames to IP addresses.

### Resolution Process

1. Browser cache check
2. DNS resolver (ISP server) cache check
3. Root name server maps TLD (`.com`) to responsible NS
4. TLD NS returns authoritative NS for domain
5. Authoritative NS returns IP address

**Caching occurs at every step** based on TTL (time-to-live) values.

<img src="https://pagefy.io/api/asset?path=%2Fvar%2Ftask%2Fcontent%2FUnderstanding%20Distributed%20Systems%20by%20Roberto%20Vitillo%2F02.%20Communication%2Fimages%2Fdns-resolution-process.png" alt="DNS resolution process diagram">

### Static Stability

**Static stability**: Property of a system to continue functioning even when a dependency is down.

---

## HTTP APIs

### Communication Styles

- **Direct**: Both processes up and running, real-time communication
- **Indirect**: Communication via broker, asynchronous

### Data Formats

- **JSON**: Textual, human-readable, larger payloads, parsing overhead
- **Protocol buffers**: Binary, efficient, smaller payloads, not human-readable

### IPC Technologies

- **HTTP**: Slower but more adopted (client-to-server)
- **gRPC**: Faster but not all browsers support (server-to-server)

<img src="https://pagefy.io/api/asset?path=%2Fvar%2Ftask%2Fcontent%2FUnderstanding%20Distributed%20Systems%20by%20Roberto%20Vitillo%2F02.%20Communication%2Fimages%2Fhttp-request-response-example.png" alt="HTTP request-response example">
