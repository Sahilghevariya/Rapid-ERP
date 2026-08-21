import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import HomePage from './pages/home/HomePage';
import LoginPage from './pages/auth/LoginPage';
import AcceptInvitePage from './pages/auth/AcceptInvitePage';
import SignupPage from './pages/auth/SignupPage';

import AuthGuard from './components/auth/AuthGuard';
import RoleGuard from './components/auth/RoleGuard';
import DashboardLayout from './components/layout/DashboardLayout';

import OverviewPage from './pages/dashboard/OverviewPage';
import CustomersListPage from './pages/dashboard/customers/CustomersListPage';
import CustomerDetailPage from './pages/dashboard/customers/CustomerDetailPage';

import ProductsListPage from './pages/dashboard/products/ProductsListPage';
import ProductDetailPage from './pages/dashboard/products/ProductDetailPage';
import InventoryOverviewPage from './pages/dashboard/inventory/InventoryOverviewPage';

import ChallansListPage from './pages/dashboard/challans/ChallansListPage';
import ChallanFormPage from './pages/dashboard/challans/ChallanFormPage';
import ChallanDetailPage from './pages/dashboard/challans/ChallanDetailPage';

import UsersPage from './pages/dashboard/UsersPage';
import AuditLogPage from './pages/dashboard/AuditLogPage';
import WorkOrdersPage from './pages/dashboard/WorkOrdersPage';
import TransfersPage from './pages/dashboard/TransfersPage';
import CustomerOrdersPage from './pages/dashboard/CustomerOrdersPage';

function App() {
  return (
    <Router>
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/accept-invite" element={<AcceptInvitePage />} />
        <Route path="/signup" element={<SignupPage />} />

        {/* Nested Protected Dashboard Shell Routes */}
        <Route
          path="/dashboard"
          element={
            <AuthGuard>
              <DashboardLayout />
            </AuthGuard>
          }
        >
          <Route index element={<OverviewPage />} />

          {/* Customer CRM Routes */}
          <Route
            path="customers"
            element={
              <RoleGuard path="/dashboard/customers">
                <CustomersListPage />
              </RoleGuard>
            }
          />
          <Route
            path="customers/:id"
            element={
              <RoleGuard path="/dashboard/customers">
                <CustomerDetailPage />
              </RoleGuard>
            }
          />

          {/* Product Catalog & Inventory Routes */}
          <Route
            path="products"
            element={
              <RoleGuard path="/dashboard/products">
                <ProductsListPage />
              </RoleGuard>
            }
          />
          <Route
            path="products/:id"
            element={
              <RoleGuard path="/dashboard/products">
                <ProductDetailPage />
              </RoleGuard>
            }
          />
          <Route
            path="inventory"
            element={
              <RoleGuard path="/dashboard/inventory">
                <InventoryOverviewPage />
              </RoleGuard>
            }
          />
          <Route
            path="work-orders"
            element={
              <RoleGuard path="/dashboard/work-orders">
                <WorkOrdersPage />
              </RoleGuard>
            }
          />
          <Route
            path="transfers"
            element={
              <RoleGuard path="/dashboard/transfers">
                <TransfersPage />
              </RoleGuard>
            }
          />
          <Route
            path="customer-orders"
            element={
              <RoleGuard path="/dashboard/customer-orders">
                <CustomerOrdersPage />
              </RoleGuard>
            }
          />

          {/* Sales Challan Routes */}
          <Route
            path="challans"
            element={
              <RoleGuard path="/dashboard/challans">
                <ChallansListPage />
              </RoleGuard>
            }
          />
          <Route
            path="challans/new"
            element={
              <RoleGuard path="/dashboard/challans">
                <ChallanFormPage />
              </RoleGuard>
            }
          />
          <Route
            path="challans/:id"
            element={
              <RoleGuard path="/dashboard/challans">
                <ChallanDetailPage />
              </RoleGuard>
            }
          />
          <Route
            path="challans/:id/edit"
            element={
              <RoleGuard path="/dashboard/challans">
                <ChallanFormPage />
              </RoleGuard>
            }
          />

          <Route
            path="users"
            element={
              <RoleGuard path="/dashboard/users">
                <UsersPage />
              </RoleGuard>
            }
          />
          <Route
            path="audit-log"
            element={
              <RoleGuard path="/dashboard/audit-log">
                <AuditLogPage />
              </RoleGuard>
            }
          />
        </Route>

        {/* Alias legacy role routes if navigated directly */}
        <Route path="/sales" element={<Navigate to="/dashboard" replace />} />
        <Route path="/warehouse" element={<Navigate to="/dashboard" replace />} />
        <Route path="/accounts" element={<Navigate to="/dashboard" replace />} />

        {/* Fallback */}
        <Route path="*" element={<HomePage />} />
      </Routes>
    </Router>
  );
}

export default App;
