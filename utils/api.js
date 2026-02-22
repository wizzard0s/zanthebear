// All API calls point to the PHP backend at /api/
const BASE = '/api';

async function request(path, options = {}, token = null) {
  const headers = { 'Content-Type': 'application/json', ...options.headers };
  if (token) headers['Authorization'] = `Bearer ${token}`;

  const res = await fetch(`${BASE}${path}`, { ...options, headers });
  const data = await res.json().catch(() => ({}));

  if (!res.ok) throw new Error(data.message || `HTTP ${res.status}`);
  return data;
}

// ── Auth ─────────────────────────────────────────────────────────────────────
export const apiLogin = (username, password) =>
  request('/login.php', { method: 'POST', body: JSON.stringify({ username, password }) });

export const apiLogout = (token) =>
  request('/logout.php', { method: 'POST' }, token);

export const apiVerify2FA = (tmpToken, code) =>
  request('/2fa.php?action=verify', { method: 'POST', body: JSON.stringify({ code }) }, tmpToken);

export const apiAdmin2FAGenerate = (token, userId) =>
  request(`/2fa.php?action=admin_generate&userId=${userId}`, {}, token);

// ── Users ─────────────────────────────────────────────────────────────────────
export const apiGetUsers = (token) => request('/users.php', {}, token);
export const apiCreateUser = (token, body) =>
  request('/users.php', { method: 'POST', body: JSON.stringify(body) }, token);
export const apiUpdateUser = (token, id, body) =>
  request(`/users.php?action=update&id=${id}`, { method: 'POST', body: JSON.stringify(body) }, token);
export const apiDeleteUser = (token, id) =>
  request(`/users.php?action=delete&id=${id}`, { method: 'POST' }, token);

// ── Trainers ──────────────────────────────────────────────────────────────────
export const apiGetTrainers = (token) => request('/trainers.php', {}, token);

// ── Packages ──────────────────────────────────────────────────────────────────
export const apiGetPackages = (token) => request('/packages.php', {}, token);
export const apiCreatePackage = (token, body) =>
  request('/packages.php', { method: 'POST', body: JSON.stringify(body) }, token);
export const apiUpdatePackage = (token, id, body) =>
  request(`/packages.php?action=update&id=${id}`, { method: 'POST', body: JSON.stringify(body) }, token);
export const apiDeletePackage = (token, id) =>
  request(`/packages.php?action=delete&id=${id}`, { method: 'POST' }, token);

// ── Trainer package assignments ────────────────────────────────────────────────
export const apiGetTrainerAssignments = (token) =>
  request(`/packages.php?action=assignments&_t=${Date.now()}`, {}, token);
export const apiAssignPackage = (token, body) =>
  request('/packages.php?action=assign', { method: 'POST', body: JSON.stringify(body) }, token);
export const apiUpdateAssignment = (token, id, body) =>
  request(`/packages.php?action=toggle_assignment&id=${id}`, { method: 'POST', body: JSON.stringify(body) }, token);

// ── Trainer available packages (affiliate view) ────────────────────────────────
export const apiGetTrainerAvailablePackages = (token, trainerId) =>
  request(`/packages.php?action=trainer_packages&trainer_id=${trainerId}&_t=${Date.now()}`, {}, token);

// ── Sales ──────────────────────────────────────────────────────────────────────
export const apiCreateSale = (token, body) =>
  request('/sales.php', { method: 'POST', body: JSON.stringify(body) }, token);export const apiEditSale = (token, saleId, payload) =>
  request(`/sales.php?action=edit_sale&id=${saleId}`, { method: 'POST', body: JSON.stringify(payload) }, token);export const apiGetMySales = (token) =>
  request('/sales.php?action=my', {}, token);
export const apiGetTrainerSales = (token) =>
  request('/sales.php?action=trainer', {}, token);
export const apiUpdateSaleStatus = (token, saleId, status) =>
  request(`/sales.php?action=update_status&id=${saleId}`, { method: 'POST', body: JSON.stringify({ status }) }, token);
export const apiGetPaymentPanel = (token) =>
  request('/sales.php?action=payment_panel', {}, token);
export const apiBulkPay = (token, ids) =>
  request('/sales.php?action=bulk_pay', { method: 'POST', body: JSON.stringify({ ids }) }, token);
export const apiGetTrainerStats = (token, from, to) =>
  request('/sales.php?action=stats' + (from ? `&from=${from}&to=${to}` : ''), {}, token);
export const apiGetAffiliateStats = (token, from, to) =>
  request('/sales.php?action=affiliate_stats' + (from ? `&from=${from}&to=${to}` : ''), {}, token);

// ── Commissions (admin/manager) ───────────────────────────────────────────────
export const apiGetPendingCommissions = (token) =>
  request('/commissions.php?action=pending', {}, token);
export const apiMarkCommissionPaid = (token, affiliateId) =>
  request(`/commissions.php?action=mark_paid&affiliate_id=${affiliateId}`, { method: 'POST' }, token);
export const apiGetCommissionHistory = (token) =>
  request('/commissions.php?action=history', {}, token);

// ── Affiliate–Trainer assignments ─────────────────────────────────────────────
export const apiGetMyTrainers = (token) =>
  request('/affiliates.php?action=my_trainers', {}, token);
export const apiGetAffiliates = (token) =>
  request('/affiliates.php?action=affiliates', {}, token);
export const apiGetAffiliateAssignments = (token) =>
  request(`/affiliates.php?action=list&_t=${Date.now()}`, {}, token);
export const apiAssignAffiliate = (token, body) =>
  request('/affiliates.php?action=assign', { method: 'POST', body: JSON.stringify(body) }, token);
export const apiToggleAffiliateAssignment = (token, id, body) =>
  request(`/affiliates.php?action=toggle&id=${id}`, { method: 'POST', body: JSON.stringify(body) }, token);

// ── Trainer: affiliate package permissions ───────────────────────────────────
export const apiGetMyAffiliates = (token) =>
  request('/affiliates.php?action=my_affiliates', {}, token);
export const apiGetMyPackages = (token) =>
  request('/packages.php?action=my_packages', {}, token);
export const apiGetAffiliatePackagePermissions = (token) =>
  request('/packages.php?action=affiliate_pkg_permissions', {}, token);
export const apiToggleAffiliatePackage = (token, body) =>
  request('/packages.php?action=toggle_affiliate_pkg', { method: 'POST', body: JSON.stringify(body) }, token);
// ── Trainer: availability management ────────────────────────────────────────
export const apiGetSchedule = (token) =>
  request('/availability.php?action=schedule', {}, token);
export const apiSaveDay = (token, body) =>
  request('/availability.php?action=save_day', { method: 'POST', body: JSON.stringify(body) }, token);
export const apiToggleDay = (token, id, body) =>
  request(`/availability.php?action=toggle_day&id=${id}`, { method: 'POST', body: JSON.stringify(body) }, token);
export const apiDeleteDay = (token, id) =>
  request(`/availability.php?action=delete_day&id=${id}`, { method: 'POST', body: '{}' }, token);
export const apiGetSpecialDays = (token) =>
  request('/availability.php?action=special_days', {}, token);
export const apiSaveSpecialDay = (token, body) =>
  request('/availability.php?action=save_special', { method: 'POST', body: JSON.stringify(body) }, token);
export const apiDeleteSpecialDay = (token, id) =>
  request(`/availability.php?action=delete_special&id=${id}`, { method: 'POST', body: '{}' }, token);
// ── Helpers ───────────────────────────────────────────────────────────────────
export const formatPrice = (v) => {
  const n = parseFloat(v) || 0;
  return `R ${n.toLocaleString('en-ZA', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
};
