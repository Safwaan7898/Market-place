# Nexvia Multi-Vendor Marketplace - Architecture & System Design Documentation

## 1. System Overview

Nexvia is an enterprise-grade multi-vendor e-commerce marketplace platform designed with a modular monolith backend architecture, real-time caching, resilient external service fallbacks, and a high-performance modern React frontend.

```
                           +----------------------------------------+
                           |   React Client (Vite + TS + Tailwind)  |
                           |   - Customer Marketplace UI            |
                           |   - Vendor Control Dashboard           |
                           |   - Admin Governance Console           |
                           +-------------------+--------------------+
                                               |
                                     REST APIs / JSON / JWT
                                               |
                                               v
                           +----------------------------------------+
                           |   Express.js Modular API Server (Node) |
                           |   - RBAC & JWT Authentication          |
                           |   - Multi-Vendor Checkout & Stock Locks|
                           |   - Automated Commission Accounting    |
                           |   - PDFKit Invoice Engine              |
                           |   - Swagger / OpenAPI 3.0 Docs         |
                           +--+--------+--------+---------+-------+-+
                              |        |        |         |       |
              +---------------+        |        |         |       +----------------+
              |                        |        |         |                        |
              v                        v        v         v                        v
    +-------------------+    +-----------+ +--------+ +--------+          +---------------+
    | PostgreSQL 15     |    | Redis 7   | | ES 8   | | S3 /   |          | Razorpay /    |
    | Prisma ORM Rel.   |    | Shopping  | | Search | | Local  |          | Stripe Webhook|
    | Relational DB     |    | Cart & TTL| | Engine | | Storage|          | Test Mode     |
    +-------------------+    +-----------+ +--------+ +--------+          +---------------+
```

---

## 2. Core Flows

### 2.1 Authentication & Role-Based Authorization Flow

```
[ User ] --( Register / Login with Email & Password )--> [ Express Auth Controller ]
                                                                   |
                                              Bcrypt Verify / Hash Password
                                                                   |
                                              Sign JWT Token (Role, UserId, VendorId)
                                                                   |
[ User ] <--( JWT Bearer Token + User Role Profile )---------------+
   |
   +--( API Request with Header: Authorization: Bearer <token> )--> [ requireAuth Middleware ]
                                                                             |
                                                                    Verify JWT Signature
                                                                             |
                                                                  [ requireRole Middleware ]
                                                               (CUSTOMER / VENDOR / ADMIN)
                                                                             |
                                                                  [ Controller Handler ]
```

### 2.2 Product Search & Filtering Flow

```
[ Customer Search Query ] (q, category, brand, minPrice, maxPrice, sort)
             |
             v
[ Product Service ]
       |
       +---> [ Elasticsearch ping check ]
                   |
                   |---> If Online: Execute multi_match fuzziness + bool filters in ES
                   |
                   +---> If Offline / Standby: Fall back to PostgreSQL / In-Memory Index
                               |
                               v
                     Return Paginated Products + Facets
```

### 2.3 Multi-Vendor Checkout, Stock Reservation & Commission Split Flow

```
[ Customer Cart Checkout ]
       |
       +---> Backend Stock Validation: Verify current inventory for each vendor item
       +---> Coupon Validation: Verify code, expiry, minimum cart total on backend
       +---> Calculate Subtotal, Tax (10%), Shipping & Final Payable Total
       |
       v
[ Atomic Transaction ]
       |---> 1. Decrement product stock safely
       |---> 2. Create Order (Status: PLACED)
       |---> 3. Split items by Vendor & Calculate Commission:
       |        - Vendor A Product: ₹10,000 @ 10% rate
       |          -> Platform Commission: ₹1,000
       |          -> Vendor A Payout: ₹9,000
       |---> 4. Create Payment Record (Status: PENDING)
       |---> 5. Clear Redis Shopping Cart
       v
[ Payment Gateway ]
       |---> Customer completes test payment
       |---> HMAC SHA-256 Webhook verification
       |---> Mark Payment: PAID, Order: PACKED, Commission: PAID
       v
[ Instant PDF Invoice Generated & Available for Download ]
```

---

## 3. Database Schema Entity Relationship

- **users**: Primary user identity, role (`CUSTOMER`, `VENDOR`, `ADMIN`), password hash.
- **vendors**: Merchant business profile, approval status (`PENDING`, `APPROVED`, `REJECTED`, `SUSPENDED`), contracted commission rate.
- **categories**: Hierarchical taxonomy for products.
- **products**: Inventory items with foreign keys to vendor and category.
- **product_images**: Multiple URLs and primary flag for each product.
- **carts & cart_items**: User cart cached in Redis with DB synchronization.
- **orders & order_items**: Multi-vendor customer checkout record storing vendor IDs per item.
- **payments**: Payment status, gateway reference ID, and audit details.
- **commissions**: Per-item platform fee and net merchant payout calculation.
- **reviews**: Verified buyer reviews linked to completed orders with rating 1–5.
- **coupons & coupon_usages**: Promotional codes with minimum order limits and expiration dates.
- **invoices**: Order invoice records streaming dynamic PDF receipts.
