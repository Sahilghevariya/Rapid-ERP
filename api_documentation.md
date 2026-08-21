# Rapid ERP REST API Documentation

This document describes the REST API endpoints, request bodies, query parameters, response structures, and role authorizations.

---

## 🔒 Authentication & Session Management

### 1. User Login
Authenticate credentials and issue JWT session cookies.
- **Endpoint**: `POST /api/auth/login`
- **Headers**: `Content-Type: application/json`
- **Request Body**:
  ```json
  {
    "email": "admin@example.com",
    "password": "Admin@123"
  }
  ```
- **Response (200 OK)**:
  ```json
  {
    "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
    "user": {
      "id": "e4587db3-61a7-47b1-9b16-cd34c7a52e98",
      "email": "admin@example.com",
      "name": "Sahil Ghevariya",
      "role": "admin"
    }
  }
  ```

---

## 📦 Multi-Location Inventory

### 1. List Inventory Records
Retrieve location-specific inventory levels.
- **Endpoint**: `GET /api/inventory`
- **Authorization**: `admin` or `warehouse` (Operations User)
- **Query Parameters**:
  - `page` (optional): Page number (default: 1)
  - `limit` (optional): Items per page (default: 15)
  - `search` (optional): Search string for product/SKU/batch/location
  - `location` (optional): Exact location name
- **Response (200 OK)**:
  ```json
  {
    "data": [
      {
        "id": "b3f3cb11-1a3b-48cf-9488-51829e71cc32",
        "product_id": "ac2b5761-7eaa-44ee-8e39-73207c864804",
        "location": "Main Warehouse",
        "batch": "B001",
        "physical_quantity": 100,
        "reserved_quantity": 20,
        "available_quantity": 80,
        "product_name": "Car",
        "product_sku": "RAG-ST-500",
        "product_category": "Toys",
        "product_unit_price": 500
      }
    ],
    "total": 1,
    "page": 1,
    "limit": 15
  }
  ```

---

## 🛠️ Work Orders

### 1. List Work Orders
Retrieve manufacturing assembly orders.
- **Endpoint**: `GET /api/work-orders`
- **Authorization**: `admin`, `warehouse`, or `sales`
- **Response (200 OK)**:
  ```json
  {
    "data": [
      {
        "id": "76cd7d2b-1033-4f90-a548-c923be91ab91",
        "location": "Main Warehouse",
        "product_id": "ac2b5761-7eaa-44ee-8e39-73207c864804",
        "required_quantity": 100,
        "assigned_user_id": "e4587db3-61a7-47b1-9b16-cd34c7a52e98",
        "status": "Assigned",
        "created_at": "2026-08-21T11:00:00.000Z",
        "product_name": "Car",
        "product_sku": "RAG-ST-500",
        "assigned_user_name": "Sahil Ghevariya",
        "available_quantity": 70,
        "shortage": 30
      }
    ],
    "total": 1,
    "page": 1,
    "limit": 10
  }
  ```

### 2. Create Work Order
Create a new work order.
- **Endpoint**: `POST /api/work-orders`
- **Authorization**: `admin` only
- **Request Body**:
  ```json
  {
    "location": "Main Warehouse",
    "product_id": "ac2b5761-7eaa-44ee-8e39-73207c864804",
    "required_quantity": 100,
    "assigned_user_id": "e4587db3-61a7-47b1-9b16-cd34c7a52e98"
  }
  ```
- **Response (201 Created)**:
  ```json
  {
    "id": "76cd7d2b-1033-4f90-a548-c923be91ab91",
    "location": "Main Warehouse",
    "product_id": "ac2b5761-7eaa-44ee-8e39-73207c864804",
    "required_quantity": 100,
    "assigned_user_id": "e4587db3-61a7-47b1-9b16-cd34c7a52e98",
    "status": "Assigned",
    "created_at": "2026-08-21T11:00:00.000Z"
  }
  ```

### 3. Update Work Order Status
- **Endpoint**: `PATCH /api/work-orders/:id`
- **Authorization**: `admin` or `warehouse`
- **Request Body**:
  ```json
  {
    "status": "In Progress"
  }
  ```

---

## 🔄 Internal Transfers

### 1. Request Transfer
Request stock transfer between locations.
- **Endpoint**: `POST /api/transfers`
- **Authorization**: `admin` or `warehouse`
- **Request Body**:
  ```json
  {
    "source_location": "Main Warehouse",
    "destination_location": "Rack A-12",
    "product_id": "ac2b5761-7eaa-44ee-8e39-73207c864804",
    "batch": "B001",
    "quantity": 20
  }
  ```

### 2. Dispatch Transfer
Approve and dispatch the transfer request. Deducts stock from source location.
- **Endpoint**: `POST /api/transfers/:id/dispatch`
- **Authorization**: `admin` or `warehouse`
- **Response (200 OK)**:
  ```json
  {
    "message": "Stock successfully dispatched."
  }
  ```

### 3. Receive Transfer
Approve receipt at destination. Increases stock at destination.
- **Endpoint**: `POST /api/transfers/:id/receive`
- **Authorization**: `admin` or `warehouse`

---

## 🛒 Customer Orders & Reservations

### 1. Create Reservation
Reserve inventory stock atomically.
- **Endpoint**: `POST /api/customer-orders`
- **Authorization**: `admin` or `sales`
- **Request Body**:
  ```json
  {
    "customer_id": "eef908c0-3abd-40d4-81ee-b09af844cb69",
    "product_id": "ac2b5761-7eaa-44ee-8e39-73207c864804",
    "location": "Main Warehouse",
    "batch": "B001",
    "quantity": 50
  }
  ```
- **Response (201 Created)**:
  ```json
  {
    "id": "c1f728be-00b8-4c3e-8f92-563b7829d110",
    "customer_id": "eef908c0-3abd-40d4-81ee-b09af844cb69",
    "product_id": "ac2b5761-7eaa-44ee-8e39-73207c864804",
    "location": "Main Warehouse",
    "batch": "B001",
    "quantity": 50,
    "status": "Reserved",
    "created_by": "e4587db3-61a7-47b1-9b16-cd34c7a52e98",
    "created_at": "2026-08-21T11:05:00.000Z"
  }
  ```
