import React, { useState, useEffect, useCallback } from 'react';
import { Search, Plus, CheckCircle2, History, AlertTriangle, User, MapPin } from 'lucide-react';
import { fetchWorkOrders, createWorkOrder, updateWorkOrderStatus } from '../../api/operations.api';
import { fetchProducts } from '../../api/product.api';
import { fetchUsers } from '../../api/user.api';
import { useAuthStore } from '../../store/authStore';
import './overview.css';
import './products/products.css';

const WorkOrdersPage = () => {
  const { user } = useAuthStore();
  const userRole = user?.role?.toLowerCase() || '';
  const isAdmin = userRole === 'admin';

  const [workOrders, setWorkOrders] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [limit] = useState(10);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Modal & Form State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [formData, setFormData] = useState({
    location: '',
    product_id: '',
    required_quantity: '',
    assigned_user_id: '',
  });
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Selector data
  const [productsList, setProductsList] = useState([]);
  const [usersList, setUsersList] = useState([]);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetchWorkOrders({ page, limit, search: search.trim() });
      setWorkOrders(res.data || []);
      setTotal(res.total || 0);
    } catch (err) {
      setError(err.message || 'Failed to load work orders.');
    } finally {
      setLoading(false);
    }
  }, [page, limit, search]);

  const loadSelectors = useCallback(async () => {
    try {
      const prodRes = await fetchProducts({ limit: 100 });
      setProductsList(prodRes.data || []);

      const userRes = await fetchUsers();
      setUsersList(userRes.users || []);
    } catch (err) {
      console.error('Failed to load work order selectors:', err);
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

  const handleStatusChange = async (id, newStatus) => {
    try {
      await updateWorkOrderStatus(id, newStatus);
      loadData();
    } catch (err) {
      alert(err.message || 'Failed to update work order status.');
    }
  };

  const handleCreateOrder = async (e) => {
    e.preventDefault();
    setFormError('');
    setSubmitting(true);

    try {
      await createWorkOrder(formData);
      setIsModalOpen(false);
      setFormData({ location: '', product_id: '', required_quantity: '', assigned_user_id: '' });
      loadData();
    } catch (err) {
      setFormError(err.message || 'Failed to create work order.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="prod-container">
      {/* Header Card */}
      <div className="prod-header-card">
        <div>
          <h1 className="prod-header-title">Work Orders & Material Stock Check</h1>
          <p className="prod-header-subtitle">
            Create assembly work orders and track material shortage relative to location availability.
          </p>
        </div>

        {isAdmin && (
          <button type="button" className="crm-btn-primary" onClick={() => setIsModalOpen(true)}>
            <Plus size={18} />
            <span>Create Work Order</span>
          </button>
        )}
      </div>

      {/* Table Card */}
      <div className="crm-table-card" style={{ marginTop: '20px' }}>
        <div className="crm-table-container">
          <table className="crm-table">
            <thead>
              <tr>
                <th>Work Order ID</th>
                <th>Location</th>
                <th>Item Details</th>
                <th>Assigned To</th>
                <th>Required Qty</th>
                <th>Available Qty</th>
                <th>Shortage</th>
                <th>Status</th>
                {isAdmin && <th style={{ textAlign: 'right' }}>Actions</th>}
              </tr>
            </thead>
            <tbody>
              {loading ? (
                Array.from({ length: 3 }).map((_, idx) => (
                  <tr key={idx}>
                    <td><div className="skeleton-box" style={{ height: '16px', width: '120px' }} /></td>
                    <td><div className="skeleton-box" style={{ height: '16px', width: '100px' }} /></td>
                    <td><div className="skeleton-box" style={{ height: '16px', width: '140px' }} /></td>
                    <td><div className="skeleton-box" style={{ height: '16px', width: '100px' }} /></td>
                    <td><div className="skeleton-box" style={{ height: '16px', width: '60px' }} /></td>
                    <td><div className="skeleton-box" style={{ height: '16px', width: '60px' }} /></td>
                    <td><div className="skeleton-box" style={{ height: '16px', width: '60px' }} /></td>
                    <td><div className="skeleton-box" style={{ height: '20px', width: '80px' }} /></td>
                    {isAdmin && <td><div className="skeleton-box" style={{ height: '28px', width: '80px', marginLeft: 'auto' }} /></td>}
                  </tr>
                ))
              ) : workOrders.length === 0 ? (
                <tr>
                  <td colSpan={isAdmin ? 9 : 8} style={{ padding: '48px', textAlign: 'center' }}>
                    <p style={{ fontWeight: 700, margin: 0, color: '#1E293B' }}>No work orders found.</p>
                  </td>
                </tr>
              ) : (
                workOrders.map((wo) => (
                  <tr key={wo.id}>
                    <td style={{ fontSize: '13px', fontFamily: 'monospace' }}>{wo.id.substring(0, 8)}...</td>
                    <td style={{ display: 'flex', alignItems: 'center', gap: '6px', height: '48px' }}>
                      <MapPin size={14} style={{ color: '#64748B' }} />
                      <span>{wo.location}</span>
                    </td>
                    <td>
                      <span style={{ fontWeight: 600 }}>{wo.product_name}</span>
                      <span className="sku-tag" style={{ marginLeft: '6px' }}>{wo.product_sku}</span>
                    </td>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <User size={14} style={{ color: '#64748B' }} />
                        <span>{wo.assigned_user_name}</span>
                      </div>
                    </td>
                    <td style={{ fontWeight: 600 }}>{wo.required_quantity} units</td>
                    <td>{wo.available_quantity} units</td>
                    <td>
                      {wo.shortage > 0 ? (
                        <span style={{ color: '#DC2626', fontWeight: 700 }}>
                          {wo.shortage} units
                        </span>
                      ) : (
                        <span style={{ color: '#059669', fontWeight: 600 }}>0 shortage</span>
                      )}
                    </td>
                    <td>
                      <span className={`status-badge ${wo.status.toLowerCase().replace(' ', '-')}`}>
                        {wo.status}
                      </span>
                    </td>
                    {isAdmin && (
                      <td style={{ textAlign: 'right' }}>
                        <select
                          className="crm-select-filter"
                          style={{ padding: '4px 8px', fontSize: '12px' }}
                          value={wo.status}
                          onChange={(e) => handleStatusChange(wo.id, e.target.value)}
                        >
                          <option value="Assigned">Assigned</option>
                          <option value="In Progress">In Progress</option>
                          <option value="Completed">Completed</option>
                        </select>
                      </td>
                    )}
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
            <h2 className="crm-modal-title">Create Work Order</h2>
            <form onSubmit={handleCreateOrder} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              {formError && <p style={{ color: '#DC2626', fontSize: '13px', margin: 0 }}>{formError}</p>}
              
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
                <label style={{ fontSize: '13px', fontWeight: 600, color: '#334155' }}>Manufacturing Location</label>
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
                <label style={{ fontSize: '13px', fontWeight: 600, color: '#334155' }}>Required Quantity</label>
                <input
                  required
                  type="number"
                  placeholder="e.g. 100"
                  className="crm-input"
                  value={formData.required_quantity}
                  onChange={(e) => setFormData({ ...formData, required_quantity: e.target.value })}
                />
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                <label style={{ fontSize: '13px', fontWeight: 600, color: '#334155' }}>Assignee (User)</label>
                <select
                  required
                  className="crm-input"
                  value={formData.assigned_user_id}
                  onChange={(e) => setFormData({ ...formData, assigned_user_id: e.target.value })}
                >
                  <option value="">-- Choose User --</option>
                  {usersList.map((u) => (
                    <option key={u.id} value={u.id}>{u.name} ({u.role})</option>
                  ))}
                </select>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px', marginTop: '8px' }}>
                <button type="button" className="crm-btn-secondary" onClick={() => setIsModalOpen(false)}>
                  Cancel
                </button>
                <button type="submit" className="crm-btn-primary" disabled={submitting}>
                  {submitting ? 'Creating...' : 'Create Order'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default WorkOrdersPage;
