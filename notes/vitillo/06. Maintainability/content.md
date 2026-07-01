# Understanding Distributed Systems - Maintainability

**Book:** Understanding Distributed Systems by Roberto Vitillo  
**Chapter:** 6 - Maintainability

---

## Core Concept

> "The majority of the cost of software is spent in maintaining it after its initial development: fixing bugs, adding new features, operating it."

**Goal**: Make systems easy to modify, extend, and operate through:
- Good testing practices
- Automated deployment pipelines
- Comprehensive monitoring and observability
- Effective manageability through configuration

---

## Testing

### Why Testing Matters

- **Early bug detection** - Cheaper to fix bugs earlier
- **Confidence in changes** - Enable system alterations without breaking behavior
- **Living documentation** - Tests are always up-to-date
- **Better interfaces** - Forces viewing system from client's perspective

### Test Pyramid

```
        /\
       /  \     E2E Tests (Few)
      /    \
     /------\   Integration Tests (Some)
    /        \
   /----------\  Unit Tests (Many)
```

> "As the scope of a test increases, it becomes more brittle, slow and costly."

### Test Types

**Unit Tests:**
- Validate single component behavior
- Work with public interface only
- Fast, deterministic

**Integration Tests:**
- Narrow: Single service + external dependency
- Broad: Multiple services (end-to-end)

**End-to-End Tests:**
- Validate multi-service user scenarios
- Slower, more brittle
- Should not impact other users

### Test Doubles

- **Fake:** Lightweight implementation (in-memory database)
- **Stub:** Always returns same value
- **Mock:** Has expectations on how it should be called

**Trade-offs:** Lower confidence but faster execution

### Contract Tests

Define request/response contracts between services:
- Consumer tests against contract (mocked)
- Provider validates it meets contract
- Good compromise for integration testing

---

## Continuous Delivery and Deployment

### Problems with Manual Deployment
- Infrequent releases
- Multiple changes bundled (risky)
- Hard to identify problematic changes
- Manual monitoring required

### CD Pipeline Stages

**1. Review:**
- Code review
- Automated checks (linting, security scan)

**2. Build:**
- Compile code
- Run unit tests
- Create artifacts

**3. Pre-production:**
- Deploy to staging
- Run integration and E2E tests
- Performance testing

**4. Production:**
- Deploy to production
- Gradual rollout (canary/blue-green)
- Monitor metrics
- Automatic rollback on issues

### Deployment Strategies

**Blue-Green Deployment:**
- Two identical environments (blue = current, green = new)
- Deploy to green, test, switch traffic
- Quick rollback by switching back

**Canary Deployment:**
- Deploy to small subset of servers/users first
- Monitor metrics closely
- Gradually increase traffic if healthy
- Full rollback if issues detected

**Rolling Deployment:**
- Update servers one at a time or in small batches
- Service never fully down
- Slower but less risky

---

## Configuration Management

### Configuration Sources

**Environment Variables:**
- Simple, widely supported
- Limited structure
- Good for secrets (not committed to repo)

**Configuration Files:**
- Structured data (JSON, YAML)
- Version controlled
- Templating support

**Configuration Service:**
- Centralized config (Consul, etcd)
- Dynamic updates without restart
- Audit trail

### Feature Flags

Control feature visibility at runtime without deployment.

**Use cases:**
- Gradual rollout (% of users)
- A/B testing
- Kill switch (disable broken feature)
- Ops toggle (reduce load)

**Best practices:**
- Remove flags after full rollout
- Don't let flags accumulate
- Track flag dependencies

---

## Observability

### Metrics

Numerical measurements over time:
- Request rate, error rate, latency (RED metrics)
- CPU, memory, disk (USE metrics)
- Business metrics (signups, revenue)

**Aggregation:**
- Counter (cumulative)
- Gauge (point-in-time value)
- Histogram (distribution)

### Logs

Discrete event records:
- Structured logging (JSON)
- Correlation IDs (trace requests)
- Log levels (DEBUG, INFO, WARN, ERROR)
- Centralized aggregation (ELK, Splunk)

### Traces

Request flow across services:
- Distributed tracing (Jaeger, Zipkin)
- Identify bottlenecks
- Understand dependencies
- Debug production issues

### Service Level Objectives (SLOs)

**SLI (Service Level Indicator):** Metric that matters
- Example: Request latency, error rate

**SLO (Service Level Objective):** Target for SLI
- Example: 99% of requests < 200ms

**SLA (Service Level Agreement):** Contract with customers
- Example: 99.9% uptime or money back

**Error Budget:**
- Allowed downtime = 100% - SLO
- 99.9% SLO = 43 minutes/month error budget
- Spent budget = slow down feature work, focus on reliability

---

## Incident Management

### On-Call Rotation

**Best practices:**
- Rotate responsibility across team
- Clear escalation path
- Compensate on-call time
- Post-incident rest time

### Incident Response

**Roles:**
- **Incident Commander:** Coordinates response
- **Technical Lead:** Investigates and fixes
- **Communications:** Updates stakeholders

**Process:**
1. Detect (automated monitoring)
2. Respond (page on-call)
3. Mitigate (stop the bleeding)
4. Resolve (fix root cause)
5. Learn (postmortem)

### Blameless Postmortems

**Purpose:** Learn from incidents, not assign blame

**Structure:**
- Timeline of events
- Root cause analysis (5 Whys)
- What went well
- What went wrong
- Action items with owners

**Key principle:** Systems fail, humans make mistakes - focus on systemic improvements

---

## Documentation

### Types of Documentation

**Architecture Decision Records (ADRs):**
- Document significant decisions
- Context, options considered, decision, consequences
- Immutable history of choices

**Runbooks:**
- Operational procedures
- How to handle common issues
- Linked from alerts

**API Documentation:**
- OpenAPI/Swagger specs
- Examples and error codes
- Authentication and rate limits

**README files:**
- Getting started guide
- Local development setup
- How to run tests

### Documentation Best Practices

- Keep documentation close to code (same repo)
- Update docs in same PR as code changes
- Prefer code comments for "why", not "what"
- Treat docs like code (review, test links)
- Use diagrams for architecture
