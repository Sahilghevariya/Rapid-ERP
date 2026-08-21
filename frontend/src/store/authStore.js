import { useState, useEffect } from 'react';
import { fetchMe, logout as apiLogout } from '../api/auth.api';
import { clearAuthTokens, onUnauthorized } from '../api/config';

let globalState = {
  user: null,
  loading: false,
  initialized: false,
  checking: false,
};

const listeners = new Set();

const updateState = (newState) => {
  globalState = { ...globalState, ...newState };
  listeners.forEach((listener) => listener(globalState));
};

export const clearAuthStore = () => {
  clearAuthTokens();
  updateState({ user: null, loading: false, initialized: true, checking: false });
};

// Register listener to clear the auth store on unauthorized (401) API responses
onUnauthorized(clearAuthStore);

// Define actions statically outside the hook to maintain stable references
export const storeActions = {
  setAuth: (user) => {
    updateState({ user, loading: false, initialized: true });
  },
  logout: async () => {
    try {
      await apiLogout();
    } catch (err) {
      console.error('Logout error:', err);
    } finally {
      updateState({ user: null, loading: false, initialized: true, checking: false });
    }
  },
  checkAuth: async () => {
    // Prevent concurrent duplicate fetch requests
    if (globalState.checking) {
      return globalState.user;
    }
    updateState({ loading: true, checking: true });
    try {
      const data = await fetchMe();
      updateState({ user: data.user, loading: false, initialized: true, checking: false });
      return data.user;
    } catch (err) {
      updateState({ user: null, loading: false, initialized: true, checking: false });
      return null;
    }
  },
};

export const useAuthStore = (selector) => {
  const [state, setState] = useState(globalState);

  useEffect(() => {
    listeners.add(setState);
    return () => listeners.delete(setState);
  }, []);

  const currentState = { ...globalState, ...storeActions };
  return selector ? selector(currentState) : currentState;
};

useAuthStore.getState = () => globalState;
