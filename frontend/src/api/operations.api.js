import { request } from './config';

// --------------------------------------------------
// Inventory APIs
// --------------------------------------------------
export const fetchInventory = async (params = {}) => {
  const query = new URLSearchParams();
  if (params.page) query.append('page', params.page);
  if (params.limit) query.append('limit', params.limit);
  if (params.search) query.append('search', params.search);
  if (params.location) query.append('location', params.location);

  const queryString = query.toString();
  const endpoint = `/inventory${queryString ? `?${queryString}` : ''}`;
  return request(endpoint, { method: 'GET' });
};

// --------------------------------------------------
// Work Orders APIs
// --------------------------------------------------
export const fetchWorkOrders = async (params = {}) => {
  const query = new URLSearchParams();
  if (params.page) query.append('page', params.page);
  if (params.limit) query.append('limit', params.limit);
  if (params.search) query.append('search', params.search);

  const queryString = query.toString();
  const endpoint = `/work-orders${queryString ? `?${queryString}` : ''}`;
  return request(endpoint, { method: 'GET' });
};

export const createWorkOrder = async (workOrderData) => {
  return request('/work-orders', {
    method: 'POST',
    body: workOrderData,
  });
};

export const updateWorkOrderStatus = async (id, status) => {
  return request(`/work-orders/${id}`, {
    method: 'PATCH',
    body: { status },
  });
};

// --------------------------------------------------
// Internal Transfers APIs
// --------------------------------------------------
export const fetchTransfers = async (params = {}) => {
  const query = new URLSearchParams();
  if (params.page) query.append('page', params.page);
  if (params.limit) query.append('limit', params.limit);
  if (params.search) query.append('search', params.search);

  const queryString = query.toString();
  const endpoint = `/transfers${queryString ? `?${queryString}` : ''}`;
  return request(endpoint, { method: 'GET' });
};

export const createTransfer = async (transferData) => {
  return request('/transfers', {
    method: 'POST',
    body: transferData,
  });
};

export const dispatchTransfer = async (id) => {
  return request(`/transfers/${id}/dispatch`, {
    method: 'POST',
  });
};

export const receiveTransfer = async (id) => {
  return request(`/transfers/${id}/receive`, {
    method: 'POST',
  });
};

// --------------------------------------------------
// Customer Orders APIs
// --------------------------------------------------
export const fetchCustomerOrders = async (params = {}) => {
  const query = new URLSearchParams();
  if (params.page) query.append('page', params.page);
  if (params.limit) query.append('limit', params.limit);
  if (params.search) query.append('search', params.search);

  const queryString = query.toString();
  const endpoint = `/customer-orders${queryString ? `?${queryString}` : ''}`;
  return request(endpoint, { method: 'GET' });
};

export const createCustomerOrder = async (orderData) => {
  return request('/customer-orders', {
    method: 'POST',
    body: orderData,
  });
};
