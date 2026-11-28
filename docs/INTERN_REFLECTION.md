# Intern Final Project Reflection

**Project**: Nexvia — Multi-Vendor E-Commerce Marketplace  
**Role**: Full-Stack Software Engineering Intern  
**Domain**: Distributed E-Commerce Architecture, Node.js, Express, React, TypeScript, PostgreSQL, Prisma, Redis, Elasticsearch  

---

## 1. What I Owned

Throughout the project, I took end-to-end ownership of the multi-vendor marketplace engineering lifecycle across backend architecture, database modeling, frontend user experiences, and automated testing:

1. **Architecture & Modular Design**:
   - Designed the modular backend system separating routes, controllers, middleware, and business services.
   - Built a dual-persistence resilience layer that detects database, Redis, and Elasticsearch availability and transitions seamlessly to in-memory fallbacks when infrastructure is offline.

2. **Authentication & RBAC Security**:
   - Built JWT authentication with password hashing using Bcrypt.
   - Implemented RBAC middleware (`requireAuth`, `requireRole`) strictly enforcing permissions for `CUSTOMER`, `VENDOR`, and `ADMIN` users.

3. **Multi-Vendor Checkout & Transaction Processing**:
   - Implemented atomic checkout logic using Prisma transactions, solving the concurrency challenge of multi-merchant inventory reservation.
   - Built the automated commission calculation engine (allocating 10% platform revenue and 90% merchant payouts per order item).

4. **Search & Caching Layer**:
   - Implemented full-text search and faceted filtering matching product title, description, category, and brand.
   - Built the shopping cart system with Redis caching and real-time inventory checks.

5. **Vendor & Admin Workflows**:
   - Implemented vendor onboarding with admin approval gates.
   - Built real-time admin analytics calculating Gross Merchandise Volume (GMV), platform fee collections, and active merchant statistics.
   - Integrated dynamic PDF invoice generation using PDFKit.

6. **Comprehensive Automated Testing**:
   - Authored and maintained 8 comprehensive integration test suites with **200 automated tests (100% pass rate)** verifying 17 Customer flows, 10 Vendor flows, and 12 Admin flows.

---

## 2. Key Learnings & Technical Growth

1. **ACID Transactions & Data Integrity**:
   - Learned how to manage distributed state when an order involves multiple independent vendors. Handling inventory decrementing and payment intents within atomic transactions prevented double-spending and overselling bugs.

2. **Designing for Resilience & Fault Tolerance**:
   - Learned that real-world cloud microservices frequently experience network latency and container outages. Building a resilient fallback layer taught me how to design systems that degrade gracefully without crashing.

3. **End-to-End TypeScript Type Safety**:
   - Bridging backend Prisma models, Express request validators (Zod), and frontend React state using strict TypeScript eliminated runtime bugs and accelerated feature delivery.

4. **Security Best Practices**:
   - Gained practical experience implementing cryptographic HMAC-SHA256 signature verification for payment webhooks, securing endpoints against privilege escalation, and safeguarding against SQL injection and XSS.

5. **Test-Driven Rigor**:
   - Building 200 automated tests gave me confidence during refactoring. Verifying edge cases (e.g. unverified buyers attempting to submit reviews, expired coupons, out-of-stock items) ensured production-grade quality.

---

## 3. Challenges Faced & Solutions

- **Challenge 1: Multi-Vendor Commission Splitting**
  - *Problem*: Splitting a single order into different merchant payouts while accommodating promotional coupons and taxes.
  - *Solution*: Modeled an independent `Commission` ledger per `OrderItem`, calculating fees deterministically on the backend rather than trusting client payloads.

- **Challenge 2: Stale Auth Tokens on Client**
  - *Problem*: Browser localStorage retained old tokens after server restarts, leading to 404 errors on session reload.
  - *Solution*: Refactored the `/auth/me` endpoint to throw 401 on missing IDs and configured an Axios response interceptor that automatically purges stale tokens and resets client state.

---

## 4. Conclusion & Next Steps

This project helped me bridge academic computer science concepts with production-style software engineering. Moving forward, I plan to explore container orchestration with Kubernetes, message brokers like Apache Kafka for asynchronous order event streaming, and automated vendor payouts using Stripe Connect.
