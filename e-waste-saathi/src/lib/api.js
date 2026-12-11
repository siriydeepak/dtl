const TOKEN_KEY = 'saathi_token';

export function getToken() {
  try {
    return localStorage.getItem(TOKEN_KEY) || '';
  } catch {
    return '';
  }
}

export function setToken(token) {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    else localStorage.removeItem(TOKEN_KEY);
  } catch {}
}

async function request(path, options = {}) {
  const token = getToken();
  const headers = {
    'Content-Type': 'application/json',
    ...(options.headers || {}),
  };
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(`/api${path}`, {
    ...options,
    headers,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data;
}

export const api = {
  health: () => request('/health'),
  demoLogin: (role = 'user') =>
    request('/auth/demo', { method: 'POST', body: JSON.stringify({ role }) }),
  login: (payload) => request('/auth/login', { method: 'POST', body: JSON.stringify(payload) }),
  register: (payload) => request('/auth/register', { method: 'POST', body: JSON.stringify(payload) }),
  logout: () => request('/auth/logout', { method: 'POST' }),
  me: () => request('/auth/me'),
  updateProfile: (payload) => request('/auth/profile', { method: 'PATCH', body: JSON.stringify(payload) }),
  deleteAccount: () => request('/auth/account', { method: 'DELETE' }),

  aiChat: (payload) => request('/ai/chat', { method: 'POST', body: JSON.stringify(payload) }),

  getPrivacyRecords: () => request('/privacy/records'),
  createPrivacyRecord: (payload) =>
    request('/privacy/records', { method: 'POST', body: JSON.stringify(payload) }),
  getPrivacyControl: () => request('/privacy/control'),
  updatePrivacyControl: (payload) =>
    request('/privacy/control', { method: 'PATCH', body: JSON.stringify(payload) }),

  getProviders: (params = {}) => {
    const q = new URLSearchParams();
    if (params.route) q.set('route', params.route);
    if (params.locality) q.set('locality', params.locality);
    if (params.search) q.set('search', params.search);
    if (params.deviceType) q.set('deviceType', params.deviceType);
    if (params.verifiedOnly) q.set('verifiedOnly', '1');
    return request(`/providers?${q.toString()}`);
  },
  getProviderReviews: (id) => request(`/providers/${id}/reviews`),
  addProviderReview: (id, payload) =>
    request(`/providers/${id}/reviews`, { method: 'POST', body: JSON.stringify(payload) }),

  estimateDevice: (payload) => request('/estimate', { method: 'POST', body: JSON.stringify(payload) }),

  getDevices: () => request('/devices'),
  addDevice: (payload) => request('/devices', { method: 'POST', body: JSON.stringify(payload) }),
  deleteDevice: (id) => request(`/devices/${id}`, { method: 'DELETE' }),

  trackById: (trackingId) => request(`/track/${encodeURIComponent(trackingId)}`),
  getHandovers: () => request('/handovers'),
  createHandover: (payload) => request('/handovers', { method: 'POST', body: JSON.stringify(payload) }),
  advanceHandoverStatus: (id, status) =>
    request(`/handovers/${id}/status`, { method: 'PATCH', body: JSON.stringify(status ? { status } : {}) }),

  getPartnerHandovers: () => request('/partner/handovers'),
  partnerConfirmReceipt: (id, note) =>
    request(`/partner/handovers/${id}/confirm-receipt`, {
      method: 'PATCH',
      body: JSON.stringify({ note }),
    }),
  partnerVerifyErasure: (id) =>
    request(`/partner/handovers/${id}/verify-erasure`, { method: 'PATCH' }),
  partnerSetStage: (id, status) =>
    request(`/partner/handovers/${id}/stage`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    }),

  getSwaps: () => request('/swaps'),
  createSwap: (payload) => request('/swaps', { method: 'POST', body: JSON.stringify(payload) }),
  claimSwap: (id) => request(`/swaps/${id}/claim`, { method: 'PATCH' }),

  getRewards: () => request('/rewards'),
  redeemVoucher: (voucher_id) =>
    request('/rewards/redeem', { method: 'POST', body: JSON.stringify({ voucher_id }) }),
};
