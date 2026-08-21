import React, { useState, useEffect, useCallback } from 'react';
import { Search, Plus, ShoppingCart, User, CheckCircle2, History, MapPin } from 'lucide-react';
import { fetchCustomerOrders, createCustomerOrder } from '../../api/operations.api';
import { fetchProducts } from '../../api/product.api';
import { fetchCustomers } from '../../api/customer.api';
import { useAuthStore } from '../../store/authStore';
import './products/products.css';

const CustomerOrdersPage = () => {
  const { user } = useAuthStore();
  const userRole = user?.role?.toLowerCase() || '';
  const canCreate = userRole === 'admin' || userRole === 'sales';

  const [orders, setOrders] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [limit] = useState(10);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Modal & Form State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [formData, setFormData] = useState({
    customer_id: '',
    product_id: '',
    location: 'Main Warehouse',
    batch: 'B001',
    quantity: '',
  });
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Selector data
  const [productsList, setProductsList] = useState([]);
  const [customersList, setCustomersList] = useState([]);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetchCustomerOrders({ page, limit, search: search.trim() });
      setOrders(res.data || []);
      setTotal(res.total || 0);
    } catch (err) {
      setError(err.message || 'Failed to load customer orders.');
    } finally {
      setLoading(false);
    }
  }, [page, limit, search]);

  const loadSelectors = useCallback(async () => {
    try {
      const prodRes = await fetchProducts({ limit: 100 });
      setProductsList(prodRes.data || []);

      const custRes = await fetchCustomers({ limit: 100 });
      setCustomersList(custRes.data || []);
    } catch (err) {
      console.error('Failed to load customer order selectors:', err);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    if (isModalOpen) {
      loadSelectors();
    }
  }, [isModalOpen, loadSelectors]);

  const handleCreateOrder = async (e) => {
    e.preventDefault();
    setFormError('');
    setSubmitting(true);

    try {
      await createCustomerOrder(formData);
      setIsModalOpen(false);
      setFormData({ customer_id: '', product_id: '', location: 'Main Warehouse', batch: 'B001', quantity: '' });
      loadData();
    } catch (err) {
      setFormError(err.message || 'Failed to create customer order.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="prod-container">
      {/* Header Card */}
      <div className="prod-header-card">
        <div>
          <h1 className="prod-header-title">Customer Orders & Stock Reservation</h1>
          <p className="prod-header-subtitle">
            Place customer orders and reserve inventory atomically with backend database concurrency safety.
          </p>
        </div>

        {canCreate && (
          <button type="button" className="crm-btn-primary" onClick={() => setIsModalOpen(true)}>
            <Plus size={18} />
            <span>Create Reservation Order</span>
          </button>
        )}
      </div>

      {/* Table Card */}
      <div className="crm-table-card" style={{ marginTop: '20px' }}>
        <div className="crm-table-container">
          <table className="crm-table">
            <thead>
              <tr>
                <th>Order ID</th>
                <th>Customer</th>
                <th>Reserved Item</th>
                <th>Location</th>
                <th>Batch</th>
                <th>Quantity</th>
                <th>Status</th>
                <th>Reserved By</th>
                <th>Created At</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                Array.from({ length: 3 }).map((_, idx) => (
                  <tr key={idx}>
                    <td><div className="skeleton-box" style={{ height: '16px', width: '120px' }} /></td>
                    <td><div className="skeleton-box" style={{ height: '16px', width: '120px' }} /></td>
                    <td><div className="skeleton-box" style={{ height: '16px', width: '140px' }} /></td>
                    <td><div className="skeleton-box" style={{ height: '16px', width: '100px' }} /></td>
                    <td><div className="skeleton-box" style={{ height: '16px', width: '60px' }} /></td>
                    <td><div className="skeleton-box" style={{ height: '16px', width: '60px' }} /></td>
                    <td><div className="skeleton-box" style={{ height: '20px', width: '80px' }} /></td>
                    <td><div className="skeleton-box" style={{ height: '16px', width: '100px' }} /></td>
                    <td><div className="skeleton-box" style={{ height: '16px', width: '120px' }} /></td>
                  </tr>
                ))
              ) : orders.length === 0 ? (
                <tr>
                  <td colSpan={9} style={{ padding: '48px', textAlign: 'center' }}>
                    <p style={{ fontWeight: 700, margin: 0, color: '#1E293B' }}>No customer orders found.</p>
                  </td>
                </tr>
              ) : (
                orders.map((o) => (
                  <tr key={o.id}>
                    <td style={{ fontSize: '13px', fontFamily: 'monospace' }}>{o.id.substring(0, 8)}...</td>
                    <td style={{ fontWeight: 600 }}>{o.customer_name}</td>
                    <td>
                      <span style={{ fontWeight: 600 }}>{o.product_name}</span>
                      <span className="sku-tag" style={{ marginLeft: '6px' }}>{o.product_sku}</span>
                    </td>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <MapPin size={14} style={{ color: '#64748B' }} />
                        <span>{o.location}</span>
                      </div>
                    </td>
                    <td><span className="sku-tag">{o.batch}</span></td>
                    <td style={{ fontWeight: 700 }}>{o.quantity} units</td>
                    <td>
                      <span className="status-badge" style={{ backgroundColor: '#EEF2F6', color: '#1E293B', border: '1px solid #CBD5E1' }}>
                        {o.status}
                      </span>
                    </td>
                    <td>{o.created_by_name}</td>
                    <td style={{ fontSize: '13px', color: '#64748B' }}>
                      {new Date(o.created_at).toLocaleDateString()}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Creation Modal */}
      {isModalOpen && (
        <div className="crm-modal-backdrop">
          <div className="crm-modal" style={{ maxWidth: '480px' }}>
            <h2 className="crm-modal-title">Create Reservation Order</h2>
            <form onSubmit={handleCreateOrder} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              {formError && <p style={{ color: '#DC2626', fontSize: '13px', margin: 0 }}>{formError}</p>}
              
              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                <label style={{ fontSize: '13px', fontWeight: 600, color: '#334155' }}>Select Customer</label>
                <select
                  required
                  className="crm-input"
                  value={formData.customer_id}
                  onChange={(e) => setFormData({ ...formData, customer_id: e.target.value })}
                >
                  <option value="">-- Choose Customer --</option>
                  {customersList.map((c) => (
                    <option key={c.id} value={c.id}>{c.name} ({c.business_name || 'Individual'})</option>
                  ))}
                </select>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                <label style={{ fontSize: '13px', fontWeight: 600, color: '#334155' }}>Select Item (Product)</label>
                <select
                  required
                  className="crm-input"
                  value={formData.product_id}
                  onChange={(e) => setFormData({ ...formData, product_id: e.target.value })}
                >
                  <option value="">-- Choose Product --</option>
                  {productsList.map((p) => (
                    <option key={p.id} value={p.id}>{p.name} ({p.sku})</option>
                  ))}
                </select>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                <label style={{ fontSize: '13px', fontWeight: 600, color: '#334155' }}>Stock Location</label>
                <input
                  required
                  type="text"
                  placeholder="e.g. Main Warehouse"
                  className="crm-input"
                  value={formData.location}
                  onChange={(e) => setFormData({ ...formData, location: e.target.value })}
                />
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                <label style={{ fontSize: '13px', fontWeight: 600, color: '#334155' }}>Batch Number</label>
                <input
                  required
                  type="text"
                  placeholder="e.g. B001"
                  className="crm-input"
                  value={formData.batch}
                  onChange={(e) => setFormData({ ...formData, batch: e.target.value })}
                />
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                <label style={{ fontSize: '13px', fontWeight: 600, color: '#334155' }}>Quantity to Reserve</label>
                <input
                  required
                  type="number"
                  placeholder="e.g. 50"
                  className="crm-input"
                  value={formData.quantity}
                  onChange={(e) => setFormData({ ...formData, quantity: e.target.value })}
                />
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px', marginTop: '8px' }}>
                <button type="button" className="crm-btn-secondary" onClick={() => setIsModalOpen(false)}>
                  Cancel
                </button>
                <button type="submit" className="crm-btn-primary" disabled={submitting}>
                  {submitting ? 'Reserving...' : 'Place & Reserve'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default CustomerOrdersPage;
