# Nexvia — Multi-Vendor E-Commerce Marketplace Platform

[![Build Status](https://img.shields.io/badge/build-passing-brightgreen)](https://github.com)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.7-blue)](https://www.typescriptlang.org/)
[![React](https://img.shields.io/badge/React-18-cyan)](https://react.dev/)
[![Express](https://img.shields.io/badge/Express-4.21-lightgrey)](https://expressjs.com/)
[![Prisma](https://img.shields.io/badge/Prisma-5.22-teal)](https://www.prisma.io/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind-3.4-38bdf8)](https://tailwindcss.com/)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)

An enterprise-grade, modern, production-style **Multi-Vendor E-Commerce Marketplace** inspired by Amazon, where multiple vendors can sell products, customers can browse and purchase products across multiple vendors in a single checkout, and the platform earns an automated commission on every item sold.

---

## 🌟 Key Features

### 👤 Customer Features
- **User Authentication**: Secure registration, login with JWT bearer tokens, profile management.
- **Product Discovery**: Full-text keyword search powered by Elasticsearch with instant DB fallback.
- **Faceted Filters & Sorting**: Filter by category, brand, price slider, minimum customer rating, availability; sort by newest, price (low-to-high, high-to-low), rating, and popularity.
- **Product Details & Gallery**: High-resolution image gallery, merchant verification badge, real-time stock status, verified customer reviews.
- **Shopping Cart**: High-speed Redis-backed shopping cart cache with automatic stock validation.
- **Multi-Vendor Checkout**: Combine products from multiple different vendors into a single order with unified tax and shipping calculation.
- **Coupons**: Live coupon code validation (`WELCOME10`, `SAVE500`, `MEGA20`) with percentage and fixed amount discounts.
- **Test Payments**: Razorpay test mode, Stripe test mode, and simulated sandbox test gateway with HMAC SHA-256 webhook verification.
- **Order Tracker & Invoices**: Visual fulfillment lifecycle progress tracker (`PLACED` ➔ `PACKED` ➔ `SHIPPED` ➔ `DELIVERED`) and on-demand PDF invoice downloads.
- **Verified Reviews**: Only customers who actually purchased and received an item can post reviews (1–5 stars with comment).

### 🏪 Vendor Features
- **Merchant Onboarding**: Multi-vendor registration with business profile details entering `PENDING` approval.
- **Approval Gate**: Non-approved vendors cannot publish products or process sales until reviewed by an administrator.
- **Vendor Dashboard**: Overview of gross sales, marketplace commission deductions, and net payouts.
- **Product Management**: Add new products with image upload, update selling prices, adjust inventory stock, and delete listings.
- **Order Fulfillment**: View incoming order items specifically sold by this vendor; advance fulfillment stages (`PACKED`, `SHIPPED`, `DELIVERED`).
- **Commission Breakdown**: Transparent accounting audit trail showing gross item sale, platform commission percentage, and net merchant payout.

### 🛡️ Administrator Features
- **Platform Analytics**: Real-time Gross Merchandise Volume (GMV), platform commission revenue, total orders, customers, and active merchants.
- **Vendor Governance**: Approve, reject, or suspend vendor applications with immediate permission updates.
- **User Management**: Monitor all customer and vendor accounts, with one-click active/inactive toggle.
- **Commission Accounting**: Global platform ledger reviewing total fees collected across all merchant orders.
- **Interactive API Documentation**: Live Swagger/OpenAPI documentation at `/api/docs`.

---

## 🛠️ Tech Stack

| Domain | Technology |
|---|---|
| **Frontend** | React 18, TypeScript, Tailwind CSS, React Router v6, Axios, Lucide Icons, Vite |
| **Backend** | Node.js, Express, TypeScript, REST API, Zod Validation |
| **Authentication** | JWT (JSON Web Tokens), Bcrypt Password Hashing, RBAC Middleware |
| **Database & ORM** | PostgreSQL 15, Prisma ORM |
| **Caching & Queue** | Redis 7, In-Memory Resilient Cache Fallback |
| **Search Engine** | Elasticsearch 8.11, Multi-match Full-Text Search with DB Fallback |
| **File Storage** | Amazon S3 SDK / S3-compatible storage with local storage fallback |
| **Invoicing** | PDFKit dynamic PDF tax invoice generator |
| **Payments** | Razorpay Test Mode, Stripe Test Mode, HMAC Webhook Verifier |
| **Testing** | Jest, Supertest, TS-Jest (200 automated tests across 8 suites, 100% pass rate) |
| **Containerization** | Docker, Docker Compose |

---

## 📁 Project Structure

```text
marketplace/
│
├── client/                      # React TypeScript Frontend
│   ├── src/
│   │   ├── components/          # Reusable UI components (Navbar, Footer, ProductCard, ProtectedRoute)
│   │   ├── pages/               # Customer, Vendor, and Admin pages
│   │   ├── context/             # AuthContext, CartContext, ToastContext
│   │   ├── services/            # Axios API client and route modules
│   │   ├── types/               # TypeScript interfaces & types
│   │   ├── App.tsx              # Application router setup
│   │   └── main.tsx             # Entrypoint
│   ├── package.json
│   ├── tailwind.config.js
│   └── vite.config.ts
│
├── server/                      # Node.js + Express + TypeScript Backend
│   ├── prisma/
│   │   ├── schema.prisma        # PostgreSQL Prisma relational schema
│   │   └── seed.ts              # Database seeder script
│   ├── src/
│   │   ├── config/              # DB, Redis, Elasticsearch, S3, Swagger configs
│   │   ├── controllers/         # Express route controllers
│   │   ├── middleware/          # JWT auth, RBAC guard, Error handler
│   │   ├── routes/              # Express API route modules
│   │   ├── services/            # Core business logic services
│   │   ├── validators/          # Zod request payload schemas
│   │   ├── utils/               # MockStore, SeedData, JWT utilities
│   │   ├── types/               # Backend TypeScript definitions
│   │   ├── app.ts               # Express application configuration
│   │   └── server.ts            # Server bootstrap
│   ├── package.json
│   └── tsconfig.json
│
├── docs/                        # Architecture diagrams and system flow documentation
│   └── ARCHITECTURE.md
├── docker-compose.yml           # PostgreSQL, Redis, Elasticsearch containers
├── .env.example                 # Environment configuration template
├── .gitignore
├── README.md
└── package.json                 # Monorepo root scripts
```

---

## 🚀 Getting Started

### 1. Prerequisites
- **Node.js** (v18 or higher recommended, tested on v25)
- **npm** (v9 or higher)
- **Docker & Docker Compose** (Optional for running PostgreSQL, Redis, Elasticsearch containers)

### 2. Environment Setup
Copy the example environment configuration into `server/.env`:
```bash
cp .env.example server/.env
```

### 3. Install Dependencies
```bash
# In the server directory:
cd server
npm install

# In the client directory:
cd ../client
npm install
```

### 4. Database Setup & Prisma
If using Docker, start the database and infrastructure services:
```bash
docker compose up -d
```

Generate the Prisma Client:
```bash
cd server
npm run prisma:generate
```

Push schema to PostgreSQL and seed sample data:
```bash
npm run prisma:push
npm run seed
```

> **Note on Resilient Architecture:** If PostgreSQL, Redis, or Elasticsearch are not running locally, the server automatically activates high-performance, in-memory repository fallbacks preloaded with realistic demo data, ensuring the application remains 100% interactive for evaluations!

### 5. Running the Application
Open two terminal windows:

**Terminal 1 — Backend API Server:**
```bash
cd server
npm run dev
# Server running at http://localhost:5000
# Live Swagger API Documentation: http://localhost:5000/api/docs
```

**Terminal 2 — Frontend Application:**
```bash
cd client
npm run dev
# Frontend running at http://localhost:5173
```

---

## 🔑 Safe Demo Credentials

For quick testing, pre-configured accounts are seeded with realistic demo data:

| Role | Email | Password | Details |
|---|---|---|---|
| **Super Admin** | `admin@marketplace.com` | `Admin@123456` | Full platform governance, approvals, analytics |
| **Approved Vendor** | `vendor1@marketplace.com` | `Vendor@123456` | TechHub Electronics (Approved, 10% commission) |
| **Approved Vendor** | `vendor2@marketplace.com` | `Vendor@123456` | Urban Threads & Style (Approved, 12% commission) |
| **Pending Vendor** | `vendor3@marketplace.com` | `Vendor@123456` | HomeComforts Co. (Pending Admin review) |
| **Customer** | `customer@marketplace.com` | `Customer@123456` | Verified buyer with order history |

> **Pro Tip:** On the `/login` page, click any of the **Quick Demo Login** buttons to sign in instantly without typing credentials!

---

## 🧪 Automated Testing

Nexvia includes an extensive test suite verifying:
- Customer and Vendor Registration
- Login & JWT Token issuance
- Role-based Access Control (RBAC)
- Product CRUD, filtering, and search
- Redis shopping cart caching and stock limits
- Coupon code calculations
- Multi-vendor checkout and inventory decrementing
- Payment verification and webhook signatures
- Platform and vendor commission calculations
- Verified-buyer review enforcement
- PDF tax invoice streaming

Run the test suite:
```bash
cd server
npm test
```

**Test Results (Comprehensive Coverage across 8 Suites):**
```text
Test Suites: 8 passed, 8 total
Tests:       200 passed, 200 total (100% Pass Rate)
Snapshots:   0 total
Time:        41.7 s
Ran all test suites.

✓ e2e.complete.test.ts (51/51 tests passed)
✓ marketplace.test.ts (31/31 tests passed)
✓ milestone3.test.ts (29/29 tests passed)
✓ auth.milestone2.test.ts (29/29 tests passed)
✓ milestone4.test.ts (19/19 tests passed)
✓ milestone5.test.ts (16/16 tests passed)
✓ milestone7.test.ts (14/14 tests passed)
✓ milestone6.test.ts (11/11 tests passed)
```

See [docs/TEST_RESULTS.md](file:///c:/Users/mmoha/nexvia-interntship%20-project-1/docs/TEST_RESULTS.md) for the detailed test report and [docs/ARCHITECTURE.md](file:///c:/Users/mmoha/nexvia-interntship%20-project-1/docs/ARCHITECTURE.md) for full system flow diagrams.

---

## 💳 Payment & Commission Math Example

When a customer checks out with items from multiple merchants:

```text
Customer Order Total: ₹5,000

Item 1 (Vendor A - TechHub): ₹3,000 @ 10% commission
  - Platform Commission: ₹300
  - Vendor A Payout:     ₹2,700

Item 2 (Vendor B - StyleStudio): ₹2,000 @ 10% commission
  - Platform Commission: ₹200
  - Vendor B Payout:     ₹1,800

Summary:
  - Total Platform Revenue: ₹500
  - Total Vendor Payouts:   ₹4,500
```
All calculations are performed strictly on the backend, secured against client-side tampering, and stored for auditability.

---

## 📄 License
This project is licensed under the MIT License.
