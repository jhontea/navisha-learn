# Understanding Distributed Systems - Introduction

**Book:** Understanding Distributed Systems by Roberto Vitillo  
**Chapter:** 1 - Introduction

---

## Core Definition

> **Distributed system == group of nodes, communicating over some channel to accomplish a task.** Nodes can be a computer, phone, browser, etc.

**Target Audience:** Not for experts; focuses on breadth rather than depth, aiming for middle ground between theory and practice.

---

## Why Build Distributed Systems?

1. **Inherently distributed applications** - e.g., the web
2. **High availability** - System survives individual node failures
3. **Data-intensive workloads** - Handle data that can't fit on a single machine
4. **Performance requirements** - e.g., Netflix serves content from nearby datacenters

---

## Five Fundamental Challenges

### 1. Communication
**Key questions:**
- How are request/response messages represented on the wire?
- What happens during temporary network outages?
- How to prevent man-in-the-middle attacks?

Network libraries abstract these details, but abstractions leak—understanding underlying mechanics is essential.

### 2. Coordination
**Metaphor:** The Two Generals Problem
- Two generals must agree on attack timing
- Messages can be intercepted and dropped
- Challenge: ensure synchronized action despite faulty communication

### 3. Scalability
**Load Measurements:**
- **Throughput** - Requests per second (RPS) the application can process
- **Response time** - Time elapsed between sending request and receiving response

**Capacity threshold behavior:** When load reaches certain threshold, throughput degrades.

**Scaling approaches:**
- **Vertical (scaling up)** - Buy more expensive hardware (has limits)
- **Horizontal** - Add more machines working together (preferred for distributed systems)

### 4. Resiliency
**Definition:** System doesn't crash when facing failures

**Availability formula:**
```
availability = uptime / total time
```

**Availability tiers (nines):**
- **Three nines (99.9%)** - Acceptable for users
- **Four+ nines (99.99%+)** - Considered highly available

**Mitigation techniques:** Fault isolation, self-healing mechanisms, redundancy

### 5. Maintainability
**Key insight:** Most software cost is in maintenance (fixing bugs, adding features, operations)

**Critical aspects:**
- **Testing** - Unit, integration, and end-to-end tests
- **Operational tools** - Health monitoring, feature flags, rollback mechanisms

**Modern trend:** Developers, testers, and operators are now typically the same team (DevOps)

---

## System Architecture

### Three Perspectives

1. **Hardware** - Machines communicating over network links
2. **Runtime** - Processes communicating via inter-process communication (IPC), e.g., HTTP
3. **Implementation** - Loosely-coupled components communicating via APIs

### Ports and Adapters Pattern

**Structure:**
- **Core:** Business logic
- **Sides:** Interfaces defining external system functionalities (database, other services)
- **Adapters:** Implement technical connection details

**Key principle:** Dependency inversion—technical details depend on business logic, not vice versa. Business logic remains independent of technical implementation details.

---

## Book Organization

Focuses on backend distributed systems running on commodity machines, covering the five fundamental challenges across subsequent chapters: Communication, Coordination, Scalability, Resiliency, and Maintainability.
