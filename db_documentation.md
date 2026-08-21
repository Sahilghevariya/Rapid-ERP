# Rapid ERP Relational Database Schema Documentation

This document describes the relational database structure, table definitions, columns, primary/foreign keys, check constraints, and relationships.

## 📊 Entity Relationship (ER) Diagram

```mermaid
erDiagram
    users {
        varchar(36) id PK
        varchar(255) email UK
        varchar(255) password_hash
        varchar(100) name
        varchar(20) role "admin, sales, warehouse, accounts"
        boolean is_active
        timestamp created_at
    }
    products {
        varchar(36) id PK
        varchar(50) sku UK
        varchar(255) name
        varchar(100) category
        numeric price
        varchar(100) location "Deprecated (moved to inventory)"
        integer current_stock "Deprecated (moved to inventory)"
    }
    inventory {
        varchar(36) id PK
        varchar(36) product_id FK
        varchar(100) location
        varchar(100) batch
        integer physical_quantity
        integer reserved_quantity
        timestamp created_at
        timestamp updated_at
    }
    customers {
        varchar(36) id PK
        varchar(255) name
        varchar(255) email
        varchar(100) business_name
    }
    work_orders {
        varchar(36) id PK
        varchar(100) location
        varchar(36) product_id FK
        integer required_quantity
        varchar(36) assigned_user_id FK
        varchar(20) status "Assigned, In Progress, Completed"
        timestamp created_at
    }
    internal_transfers {
        varchar(36) id PK
        varchar(100) source_location
        varchar(100) destination_location
        varchar(36) product_id FK
        varchar(100) batch
        integer quantity
        varchar(20) status "Requested, Dispatched, Received"
        timestamp created_at
    }
    customer_orders {
        varchar(36) id PK
        varchar(36) customer_id FK
        varchar(36) product_id FK
        varchar(100) location
        varchar(100) batch
        integer quantity
        varchar(20) status "Reserved, Completed"
        varchar(36) created_by FK
        timestamp created_at
    }

    products ||--o{ inventory : "tracks stock in"
    users ||--o{ work_orders : "assigned to"
    products ||--o{ work_orders : "manufactures"
    products ||--o{ internal_transfers : "transfers"
    customers ||--o{ customer_orders : "orders from"
    products ||--o{ customer_orders : "orders item"
    users ||--o{ customer_orders : "registered by"
```

---

## 🔑 Table Specifications

### 1. `users`
Tracks system accounts and roles.
- **Constraints**:
  - `role` must be: `admin`, `sales`, `warehouse`, `accounts`, `operations`.

### 2. `products`
Master catalog for products and items.
- **Constraints**:
  - `sku` is unique.

### 3. `inventory`
Tracks physical and reserved stock levels of products across multiple locations and batches.
- **Constraints**:
  - Unique composite index: `(product_id, location, batch)`
  - `physical_quantity >= 0`
  - `reserved_quantity >= 0`
  - `physical_quantity >= reserved_quantity` (prevents over-reserving).

### 4. `work_orders`
Tracks assembly work orders created by Admin.
- **Constraints**:
  - `status` must be: `Assigned`, `In Progress`, `Completed`.
  - `required_quantity > 0`.

### 5. `internal_transfers`
Tracks stock movements between locations.
- **Constraints**:
  - `status` must be: `Requested`, `Dispatched`, `Received`.
  - `quantity > 0`.

### 6. `customer_orders`
Tracks customer order stock reservations.
- **Constraints**:
  - `status` must be: `Reserved`, `Completed`.
  - `quantity > 0`.
