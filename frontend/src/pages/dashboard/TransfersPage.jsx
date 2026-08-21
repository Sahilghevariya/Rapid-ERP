import React, { useState, useEffect, useCallback } from 'react';
import { Search, Plus, ArrowLeftRight, CheckCircle2, History, AlertTriangle, MapPin } from 'lucide-react';
import { fetchTransfers, createTransfer, dispatchTransfer, receiveTransfer } from '../../api/operations.api';
import { fetchProducts } from '../../api/product.api';
import { useAuthStore } from '../../store/authStore';
import './products/products.css';

const TransfersPage = () => {
  const { user } = useAuthStore();
  const userRole = user?.role?.toLowerCase() || '';
  const canManage = userRole === 'admin' || userRole === 'warehouse';

  const [transfers, setTransfers] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [limit] = useState(10);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Modal & Form State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [formData, setFormData] = useState({
    source_location: '',
    destination_location: '',
    product_id: '',
    batch: 'B001',
    quantity: '',
  });
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Products Selector
  const [productsList, setProductsList] = useState([]);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetchTransfers({ page, limit, search: search.trim() });
      setTransfers(res.data || []);
      setTotal(res.total || 0);
    } catch (err) {
      setError(err.message || 'Failed to load stock transfers.');
    } finally {
      setLoading(false);
    }
  }, [page, limit, search]);

  const loadSelectors = useCallback(async () => {
    try {
      const prodRes = await fetchProducts({ limit: 100 });
      setProductsList(prodRes.data || []);
    } catch (err) {
      console.error('Failed to load transfers selectors:', err);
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

  const handleDispatch = async (id) => {
    try {
      await dispatchTransfer(id);
      loadData();
    } catch (err) {
      alert(err.message || 'Failed to dispatch transfer.');
    }
  };

  const handleReceive = async (id) => {
    try {
      await receiveTransfer(id);
      loadData();
    } catch (err) {
      alert(err.message || 'Failed to receive transfer.');
    }
  };

  const handleCreateTransfer = async (e) => {
    e.preventDefault();
    setFormError('');
    setSubmitting(true);

    try {
      await createTransfer(formData);
      setIsModalOpen(false);
      setFormData({ source_location: '', destination_location: '', product_id: '', batch: 'B001', quantity: '' });
      loadData();
    } catch (err) {
      setFormError(err.message || 'Failed to create transfer.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="prod-container">
      {/* Header Card */}
      <div className="prod-header-card">
        <div>
          <h1 className="prod-header-title">Internal Stock Transfers</h1>
          <p className="prod-header-subtitle">
            Transfer materials between storage locations with transaction-safe dispatch and receipt logging.
          </p>
        </div>

        {canManage && (
          <button type="button" className="crm-btn-primary" onClick={() => setIsModalOpen(true)}>
            <Plus size={18} />
            <span>Request Stock Transfer</span>
          </button>
        )}
      </div>

      {/* Table Card */}
      <div className="crm-table-card" style={{ marginTop: '20px' }}>
        <div className="crm-table-container">
          <table className="crm-table">
            <thead>
              <tr>
                <th>Transfer ID</th>
                <th>Source Location</th>
                <th>Destination Location</th>
                <th>Item Details</th>
                <th>Batch</th>
                <th>Quantity</th>
                <th>Status</th>
                {canManage && <th style={{ textAlign: 'right' }}>Actions</th>}
              </tr>
            </thead>
            <tbody>
              {loading ? (
                Array.from({ length: 3 }).map((_, idx) => (
                  <tr key={idx}>
                    <td><div className="skeleton-box" style={{ height: '16px', width: '120px' }} /></td>
                    <td><div className="skeleton-box" style={{ height: '16px', width: '100px' }} /></td>
                    <td><div className="skeleton-box" style={{ height: '16px', width: '100px' }} /></td>
                    <td><div className="skeleton-box" style={{ height: '16px', width: '140px' }} /></td>
                    <td><div className="skeleton-box" style={{ height: '16px', width: '60px' }} /></td>
                    <td><div className="skeleton-box" style={{ height: '16px', width: '60px' }} /></td>
                    <td><div className="skeleton-box" style={{ height: '20px', width: '80px' }} /></td>
                    {canManage && <td><div className="skeleton-box" style={{ height: '28px', width: '120px', marginLeft: 'auto' }} /></td>}
                  </tr>
                ))
              ) : transfers.length === 0 ? (
                <tr>
                  <td colSpan={canManage ? 8 : 7} style={{ padding: '48px', textAlign: 'center' }}>
                    <p style={{ fontWeight: 700, margin: 0, color: '#1E293B' }}>No transfers found.</p>
                  </td>
                </tr>
              ) : (
                transfers.map((t) => (
                  <tr key={t.id}>
                    <td style={{ fontSize: '13px', fontFamily: 'monospace' }}>{t.id.substring(0, 8)}...</td>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <MapPin size={14} style={{ color: '#64748B' }} />
                        <span>{t.source_location}</span>
                      </div>
                    </td>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <MapPin size={14} style={{ color: '#64748B' }} />
                        <span>{t.destination_location}</span>
                      </div>
                    </td>
                    <td>
                      <span style={{ fontWeight: 600 }}>{t.product_name}</span>
                      <span className="sku-tag" style={{ marginLeft: '6px' }}>{t.product_sku}</span>
                    </td>
                    <td><span className="sku-tag">{t.batch}</span></td>
                    <td style={{ fontWeight: 600 }}>{t.quantity} units</td>
                    <td>
                      <span className={`status-badge ${t.status.toLowerCase()}`}>
                        {t.status}
                      </span>
                    </td>
                    {canManage && (
                      <td style={{ textAlign: 'right' }}>
                        {t.status === 'Requested' && (
                          <button
                            type="button"
                            className="crm-btn-primary"
                            style={{ padding: '4px 10px', fontSize: '12px' }}
                            onClick={() => handleDispatch(t.id)}
                          >
                            Dispatch
                          </button>
                        )}
                        {t.status === 'Dispatched' && (
                          <button
                            type="button"
                            className="crm-btn-primary"
                            style={{ padding: '4px 10px', fontSize: '12px', backgroundColor: '#059669', borderColor: '#059669' }}
                            onClick={() => handleReceive(t.id)}
                          >
                            Receive
                          </button>
                        )}
                        {t.status === 'Received' && (
                          <span style={{ color: '#64748B', fontSize: '12px', fontWeight: 600 }}>Complete</span>
                        )}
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
            <h2 className="crm-modal-title">Request Stock Transfer</h2>
            <form onSubmit={handleCreateTransfer} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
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
                <label style={{ fontSize: '13px', fontWeight: 600, color: '#334155' }}>Source Location</label>
                <input
                  required
                  type="text"
                  placeholder="e.g. Main Warehouse"
                  className="crm-input"
                  value={formData.source_location}
                  onChange={(e) => setFormData({ ...formData, source_location: e.target.value })}
                />
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                <label style={{ fontSize: '13px', fontWeight: 600, color: '#334155' }}>Destination Location</label>
                <input
                  required
                  type="text"
                  placeholder="e.g. Rack A-12"
                  className="crm-input"
                  value={formData.destination_location}
                  onChange={(e) => setFormData({ ...formData, destination_location: e.target.value })}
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
                <label style={{ fontSize: '13px', fontWeight: 600, color: '#334155' }}>Transfer Quantity</label>
                <input
                  required
                  type="number"
                  placeholder="e.g. 20"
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
                  {submitting ? 'Creating...' : 'Submit Request'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default TransfersPage;
