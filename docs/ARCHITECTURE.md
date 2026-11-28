# Nexvia Multi-Vendor Marketplace — Architecture & System Design Documentation

## 1. System Overview

Nexvia is an enterprise-grade multi-vendor e-commerce marketplace platform designed with a modular monolith backend architecture, real-time caching, resilient external service fallbacks, and a high-performance modern React frontend.

```mermaid
flowchart TD
    Client["React 18 Client (Vite + TypeScript + Tailwind CSS)\n- Customer Marketplace UI\n- Vendor Control Dashboard\n- Admin Governance Console"]
    
    API["Express.js Modular API Server (Node.js + TypeScript)\n- JWT & RBAC Middleware\n- Multi-Vendor Atomic Checkout\n- Automated Commission Split Engine\n- Dynamic PDFKit Invoice Streamer\n- Swagger / OpenAPI 3.0 Documentation"]

    subgraph Storage & Infrastructure
        DB[("PostgreSQL 15 (Prisma ORM)\nRelational Data Store")]
        Redis[("Redis 7\nCart & Caching Layer")]
        ES[("Elasticsearch 8.11\nFull-Text Search Engine")]
        S3[("AWS S3 / Local Storage\nProduct Image Store")]
        PaymentGateways["Razorpay / Stripe / Mock Sandbox\nHMAC-SHA256 Webhooks"]
    end

    subgraph High-Performance Resilience Layer
        MemStore[("In-Memory Store Fallback\nZero-Downtime Offline Mode")]
    end

    Client -->|REST APIs / JSON / JWT| API
    API -->|Relational Queries| DB
    API -->|Session & Cart TTL| Redis
    API -->|Search & Facets| ES
    API -->|File Uploads| S3
    API -->|Transaction Verification| PaymentGateways
    API -.->|Offline Auto-Fallback| MemStore
```

---

## 2. Core Architectural Workflows

### 2.1 Authentication & Role-Based Authorization Flow

```mermaid
sequenceDiagram
    autonumber
    actor User as User (Customer / Vendor / Admin)
    participant Client as React Client
    participant Auth as Auth Controller
    participant JWT as JWT & Bcrypt Service
    participant Guard as RBAC Middleware (requireRole)

    User->>Client: Enter Email & Password
    Client->>Auth: POST /api/auth/login
    Auth->>JWT: Verify Bcrypt Hash
    JWT-->>Auth: Password Validated
    Auth->>JWT: Sign Token (userId, role, vendorId)
    Auth-->>Client: Return JWT Bearer Token + User Profile
    Client->>Client: Store in localStorage & Memory
    
    Note over Client,Guard: Authenticated Requests
    Client->>Guard: GET /api/vendor/orders (Bearer Token)
    Guard->>Guard: Verify JWT Signature & Check Role (VENDOR)
    alt Role matches
        Guard->>API: Allow request to controller
    else Role mismatch
        Guard-->>Client: 403 Forbidden
    end
```

### 2.2 Resilient Multi-Field Search & Faceted Filtering

```mermaid
flowchart LR
    Query["Search Query\n(keyword, category, price, brand, sort)"] --> Ping{"Elasticsearch\nAvailable?"}
    Ping -->|Yes| ES["Execute Multi-Match Search\nFuzziness & Filter Queries"]
    Ping -->|No / Standby| Fallback["Execute SQL ILIKE / In-Memory\nFull-Text Search Engine"]
    ES --> Results["Paginated Results + Facet Counts"]
    Fallback --> Results
```

### 2.3 Multi-Vendor Atomic Checkout, Stock Locks & Commission Split

```mermaid
sequenceDiagram
    autonumber
    actor Customer
    participant OrderService
    participant Prisma as DB Transaction (Prisma)
    participant Payment as Payment Gateway
    
    Customer->>OrderService: POST /api/orders/checkout (Shipping, Coupon)
    OrderService->>OrderService: Validate Inventory & Coupon Discount
    
    rect rgb(240, 248, 255)
    Note over OrderService,Prisma: Atomic ACID Database Transaction
    OrderService->>Prisma: Decrement Product Stock safely
    OrderService->>Prisma: Create Master Order (Status: PLACED)
    OrderService->>Prisma: Split Items by Vendor & Calculate Commission
    OrderService->>Prisma: Create Payment Record (Status: PENDING)
    OrderService->>Prisma: Clear Shopping Cart
    end
    
    OrderService-->>Customer: Return Order Summary & Payment Intent
    Customer->>Payment: Pay via Razorpay / Stripe / Mock Sandbox
    Payment-->>OrderService: Webhook Event (HMAC SHA-256 Verified)
    OrderService->>Prisma: Mark Payment: PAID, Order: PACKED, Commission: SETTLED
    Customer->>OrderService: GET /api/orders/:id/invoice (Download PDF)
```

---

## 3. Database Entity-Relationship (ER) Schema

```mermaid
erDiagram
    USER ||--o{ VENDOR : owns
    USER ||--o{ ORDER : places
    USER ||--o{ REVIEW : writes
    VENDOR ||--o{ PRODUCT : publishes
    VENDOR ||--o{ COMMISSION : receives
    CATEGORY ||--o{ PRODUCT : classifies
    PRODUCT ||--o{ PRODUCT_IMAGE : contains
    PRODUCT ||--o{ ORDER_ITEM : includes
    PRODUCT ||--o{ REVIEW : receives
    ORDER ||--|{ ORDER_ITEM : contains
    ORDER ||--|| PAYMENT : has
    ORDER ||--o{ INVOICE : generates
    COUPON ||--o{ COUPON_USAGE : applies

    USER {
        string id PK
        string email UK
        string passwordHash
        string name
        enum role "CUSTOMER | VENDOR | ADMIN"
        boolean isActive
        datetime createdAt
    }

    VENDOR {
        string id PK
        string userId FK
        string storeName
        string businessEmail
        enum status "PENDING | APPROVED | REJECTED | SUSPENDED"
        float commissionRate
        string phone
        string address
    }

    CATEGORY {
        string id PK
        string name
        string slug UK
        string description
    }

    PRODUCT {
        string id PK
        string vendorId FK
        string categoryId FK
        string name
        string slug UK
        string description
        float price
        int stock
        float rating
        int numReviews
        boolean isActive
    }

    ORDER {
        string id PK
        string customerId FK
        string orderNumber UK
        enum status "PENDING | PLACED | PACKED | SHIPPED | DELIVERED | CANCELLED"
        float subtotal
        float tax
        float shipping
        float discount
        float total
        json shippingAddress
        datetime createdAt
    }

    ORDER_ITEM {
        string id PK
        string orderId FK
        string productId FK
        string vendorId FK
        int quantity
        float unitPrice
        float totalPrice
    }

    PAYMENT {
        string id PK
        string orderId FK
        enum status "PENDING | PAID | FAILED | REFUNDED"
        enum gateway "RAZORPAY | STRIPE | MOCK_TEST"
        string gatewayOrderId
        string gatewayPaymentId
        float amount
    }

    COMMISSION {
        string id PK
        string orderItemId FK
        string vendorId FK
        float grossAmount
        float commissionRate
        float platformFee
        float vendorPayout
        enum status "PENDING | SETTLED"
    }

    REVIEW {
        string id PK
        string productId FK
        string customerId FK
        int rating "1 to 5"
        string comment
        boolean verifiedPurchase
        datetime createdAt
    }

    COUPON {
        string id PK
        string code UK
        enum discountType "PERCENTAGE | FIXED"
        float discountValue
        float minOrderValue
        datetime expiresAt
        boolean isActive
    }
```

---

## 4. API Endpoint Reference Directory

### Authentication & User Management (`/api/auth`)
| Method | Route | Access | Description |
|---|---|---|---|
| `POST` | `/api/auth/register` | Public | Register new Customer or Vendor |
| `POST` | `/api/auth/login` | Public | Authenticate user & return JWT token |
| `GET` | `/api/auth/me` | Authenticated | Retrieve current session profile |
| `POST` | `/api/auth/logout` | Authenticated | Invalidate session |

### Vendor Management (`/api/vendors`)
| Method | Route | Access | Description |
|---|---|---|---|
| `POST` | `/api/vendors/onboarding` | Authenticated (Vendor) | Submit merchant onboarding profile |
| `GET` | `/api/vendors/profile` | Authenticated (Vendor) | View merchant business details |
| `PUT` | `/api/vendors/profile` | Authenticated (Vendor) | Update business information |
| `GET` | `/api/vendors/dashboard` | Approved Vendor | View gross sales, commissions, and orders |
| `GET` | `/api/vendors/orders` | Approved Vendor | View incoming orders for this vendor's items |
| `PUT` | `/api/vendors/orders/:id/status` | Approved Vendor | Update fulfillment stage (`PACKED`, `SHIPPED`) |

### Products & Search (`/api/products`)
| Method | Route | Access | Description |
|---|---|---|---|
| `GET` | `/api/products` | Public | Paginated product listing |
| `GET` | `/api/products/search` | Public | Full-text search with faceted filtering & sorting |
| `GET` | `/api/products/:id` | Public | Single product details by ID or slug |
| `POST` | `/api/products` | Approved Vendor | Create new product |
| `PUT` | `/api/products/:id` | Vendor (Owner) / Admin | Update product details & inventory |
| `DELETE` | `/api/products/:id` | Vendor (Owner) / Admin | Delete product |
| `POST` | `/api/upload` | Vendor / Admin | Upload product images (S3 / Local Storage) |

### Shopping Cart (`/api/cart`)
| Method | Route | Access | Description |
|---|---|---|---|
| `GET` | `/api/cart` | Authenticated | Fetch active user cart |
| `POST` | `/api/cart/items` | Authenticated | Add item to cart with stock validation |
| `PUT` | `/api/cart/items/:id` | Authenticated | Update quantity of cart item |
| `DELETE` | `/api/cart/items/:id` | Authenticated | Remove item from cart |
| `DELETE` | `/api/cart` | Authenticated | Clear cart |

### Orders & Checkout (`/api/orders`)
| Method | Route | Access | Description |
|---|---|---|---|
| `POST` | `/api/orders/checkout` | Customer | Atomic checkout, inventory locks, commission split |
| `GET` | `/api/orders` | Customer | Customer order history |
| `GET` | `/api/orders/:id` | Customer (Owner) / Admin | Order status and tracking breakdown |
| `GET` | `/api/orders/:id/invoice` | Customer (Owner) / Admin | Dynamic PDF tax invoice generation & download |

### Payments & Webhooks (`/api/payments`)
| Method | Route | Access | Description |
|---|---|---|---|
| `POST` | `/api/payments/intent` | Customer | Initialize payment intent (Razorpay/Stripe/Mock) |
| `POST` | `/api/payments/confirm` | Customer | Confirm test transaction completion |
| `POST` | `/api/payments/webhook/razorpay` | Public (HMAC Verified) | Razorpay webhook event processor |
| `POST` | `/api/payments/webhook/stripe` | Public (HMAC Verified) | Stripe webhook event processor |

### Reviews & Coupons (`/api/reviews`, `/api/coupons`)
| Method | Route | Access | Description |
|---|---|---|---|
| `GET` | `/api/products/:id/reviews` | Public | Retrieve verified reviews for a product |
| `POST` | `/api/products/:id/reviews` | Verified Customer | Submit review (requires verified purchase) |
| `DELETE` | `/api/reviews/:id` | Review Author / Admin | Moderate review |
| `POST` | `/api/coupons/validate` | Customer | Validate coupon code & check min spend |
| `POST` | `/api/coupons` | Admin | Create promotional discount coupon |

### Administrator Governance (`/api/admin`)
| Method | Route | Access | Description |
|---|---|---|---|
| `GET` | `/api/admin/analytics` | Admin | Platform GMV, orders, revenue & commissions |
| `GET` | `/api/admin/vendors` | Admin | View all vendor onboarding applications |
| `PUT` | `/api/admin/vendors/:id/status` | Admin | Approve (`APPROVED`) or Reject vendor |
| `GET` | `/api/admin/users` | Admin | Monitor and toggle customer/vendor accounts |
| `POST` | `/api/admin/search/reindex` | Admin | Trigger Elasticsearch full reindexing |
| `GET` | `/api/docs` | Public | Interactive Swagger / OpenAPI 3.0 UI |
