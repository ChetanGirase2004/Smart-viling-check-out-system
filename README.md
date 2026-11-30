# 🛒 QuickCart — Smart Self-Checkout Billing System

> **ADBMS Course Project** — A full-stack smart billing system that enables self-checkout in retail stores with real-time dashboard monitoring, inventory management, guard exit-verification, and an integrated SQL console.

---

## ✨ Features

| Module | Description |
|---|---|
| **Dashboard Overview** | Real-time KPIs — total revenue, session counts, bills, pending payments, and payment-mode split charts |
| **Store Management** | Register stores, view per-store analytics (revenue, top products, 7-day revenue sparkline, low-stock alerts) |
| **Product Catalog** | Add products with barcode, price, category, and stock — filter by store or category |
| **Inventory Management** | Adjust stock levels in-app, low-stock/critical-stock filters, full history via `Inventory_History` table |
| **Customer Records** | Customer profiles with loyalty points, lifetime spend, and total visits |
| **Guard & Exit Verification** | Assign guards to stores and shifts; log and review exit verifications (approved / flagged) |
| **Bills & Payments** | Browse all bills, filter by status (paid / pending / failed / refunded) or store |
| **Live Activity Feed** | Active shopping sessions and today's exit-verification log in real time |
| **SQL Console** | Run arbitrary SQL against the `quickcart` database — includes 12 pre-built quick queries and a reference table of stored procedures, functions & triggers |
| **Schema Viewer** | Visual overview of every table with PK / FK annotations |

---

## 🏗️ Architecture

```
┌─────────────────────────┐       REST / JSON        ┌────────────────────┐
│   Frontend (HTML/CSS/JS)│  ◄──────────────────────► │  Backend (Express) │
│   quickcart_dashboard   │       port 3001           │    server.js       │
└─────────────────────────┘                           └────────┬───────────┘
                                                               │
                                                               │ mysql2
                                                               ▼
                                                      ┌────────────────────┐
                                                      │  MySQL Database    │
                                                      │  `quickcart`       │
                                                      └────────────────────┘
```

| Layer | Tech |
|---|---|
| **Frontend** | Single-file HTML dashboard — vanilla JS, CSS custom properties, DM Sans / DM Mono fonts |
| **Backend** | Node.js + Express 5, `mysql2/promise` connection pool, CORS enabled |
| **Database** | MySQL (port `3307` by default) — relational schema with stored procedures, functions, triggers, and views |

---

## 📂 Project Structure

```
QuickCart-Smart-Self-Checkout-Billing-System/
├── backend/
│   ├── server.js              # Express API server (all routes)
│   ├── package.json           # Node dependencies
│   └── package-lock.json
├── frontend/
│   └── quickcart_dashboard.html   # Admin dashboard (single-page app)
├── QuickCart_ADBMS_Report.docx    # ADBMS project report
└── README.md
```

---

## 🚀 Getting Started

### Prerequisites

| Tool | Version |
|---|---|
| **Node.js** | v18+ recommended |
| **MySQL** | 8.x (running on port `3307`, or change in `server.js`) |

### 1. Clone the repository

```bash
git clone https://github.com/Vaibhav917afk/QuickCart-Smart-Self-Checkout-Billing-System.git
cd QuickCart-Smart-Self-Checkout-Billing-System
```

### 2. Set up the MySQL database

Create the `quickcart` database and all required tables, stored procedures, functions, triggers, and views as described in the ADBMS report. The schema includes:

- **Tables:** `Store`, `Category`, `Product`, `Customer`, `Session`, `Bill`, `Bill_Items`, `Payment`, `Guard`, `Exit_Verification`, `Inventory_History`, `Audit_Log`
- **Stored Procedures:** `restock_product(product_id, quantity)`
- **Functions:** `get_cart_total(session_id)`, `get_category_summary(cat_id)`
- **Triggers:** auto-stock decrement on bill insert, audit logging
- **Views:** `daily_revenue_view`

### 3. Configure database credentials

Open [`backend/server.js`](backend/server.js) and update the connection pool settings:

```js
const pool = mysql.createPool({
  host:     '127.0.0.1',
  user:     'root',               // ← your MySQL username
  password: 'YOUR_PASSWORD',      // ← your MySQL password
  database: 'quickcart',
  port:     3307,                 // ← your MySQL port
});
```

### 4. Install dependencies & start the backend

```bash
cd backend
npm install
node server.js
```

You should see:

```
  QuickCart API server running!
  URL: http://localhost:3001
  Test: http://localhost:3001/api/stats
```

### 5. Open the dashboard

Open `frontend/quickcart_dashboard.html` in your browser. The dashboard connects to the API at `http://localhost:3001` automatically.

> **Tip:** The green status dot in the top bar turns green when the API is reachable.

---

## 📡 API Endpoints

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/stats` | Dashboard summary stats |
| `GET` | `/api/stores` | List all stores with product/guard counts and MTD revenue |
| `POST` | `/api/stores` | Register a new store |
| `GET` | `/api/stores/:id/analytics` | Per-store analytics (revenue, top products, low stock, 7-day chart) |
| `GET` | `/api/products` | List products (optional `?store_id=` / `?category_id=` filters) |
| `POST` | `/api/products` | Add a product |
| `PATCH` | `/api/products/:id` | Update product name, price, or active status |
| `PATCH` | `/api/products/:id/stock` | Adjust stock (logs to `Inventory_History`) |
| `POST` | `/api/restock` | Restock via stored procedure |
| `GET` | `/api/customers` | List customers with loyalty & spend stats |
| `POST` | `/api/customers` | Add a customer |
| `GET` | `/api/guards` | List guards with verification counts |
| `POST` | `/api/guards` | Add a guard |
| `GET` | `/api/bills` | List bills (optional `?status=` / `?store_id=` filters) |
| `GET` | `/api/categories` | List product categories |
| `GET` | `/api/activity` | Active sessions + today's exit verifications |
| `POST` | `/api/query` | Execute arbitrary SQL (SQL console) |

---

## 🗄️ Database Schema (ER Overview)

```
Store ──┬── Product ──── Category
        │       │
        │       └── Bill_Items ── Bill ── Payment
        │                          │
        ├── Guard ── Exit_Verification
        │                          │
        └── Session ───────────────┘
                │
            Customer
                │
          Inventory_History
```

Key relationships:
- Each **Store** has many **Products**, **Guards**, and **Sessions**
- Each **Session** belongs to a **Customer** and a **Store**
- Each **Bill** is generated from a **Session** and contains multiple **Bill_Items**
- **Exit_Verification** links a **Guard** to a **Bill** for security approval
- **Inventory_History** tracks every stock change per product

---

## 🛠️ Tech Stack

- **Frontend:** HTML5, CSS3 (custom properties, grid, flexbox), Vanilla JavaScript
- **Backend:** Node.js, Express 5, mysql2/promise
- **Database:** MySQL 8 (stored procedures, functions, triggers, views)
- **Fonts:** Google Fonts — DM Sans, DM Mono

---

## 📸 Dashboard Sections

| Section | Highlights |
|---|---|
| **Overview** | Revenue, sessions, bills, pending count — payment-mode bar chart — live activity feed — recent bills table |
| **Live Activity** | Active shopping sessions — exit verification log with approval status |
| **Stores** | Store list with slide-out analytics panel (top products, low stock, daily revenue sparkline) |
| **Products** | Full catalog with store/category filters — inline add |
| **Inventory** | Stock adjustment buttons — critical/low stock filters — restock via stored procedure |
| **Customers** | Loyalty points, visit count, lifetime spend |
| **Guards** | Badge numbers, shift assignments, verification counts |
| **Billing** | Filterable bill list with payment mode and status pills |
| **SQL Console** | 12 quick queries + free-form editor with Ctrl+Enter execution |
| **Schema** | Visual table cards with PK (🔑) and FK (🔗) annotations |

---

## 📄 License

ISC

---

## 👥 Authors

Built as an **Advanced Database Management Systems (ADBMS)** course project.
