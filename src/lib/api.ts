import type { Agency, AgencyBilling, Creator, Deal, Deliverable, DealNote, Report, ActivityLog } from '../types/creatorops';

// The API is the only place data is stored. In development Vite proxies /api
// to the local server (vite.config.ts); in production the same server serves
// both, or VITE_API_URL points at a separately hosted API.
const API_BASE = (import.meta.env.VITE_API_URL || '/api').replace(/\/$/, '');
const TOKEN_KEY = 'creatorops_auth_token';

/** An error response from the API. */
export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

/** The request never got an answer (offline, server down, or too slow). */
export class NetworkError extends Error {
  constructor(message = "Can't reach the server. Check your connection and try again.") {
    super(message);
  }
}

// No request waits forever: a stalled server shows an error instead of a spinner.
const REQUEST_TIMEOUT_MS = 20_000;

export interface AuthResult {
  token: string;
  user: any;
  agency: any;
}

class ApiClient {
  private token: string | null = localStorage.getItem(TOKEN_KEY);
  private onSignedOut: (() => void) | null = null;

  setToken(token: string | null) {
    this.token = token;
    if (token) localStorage.setItem(TOKEN_KEY, token);
    else localStorage.removeItem(TOKEN_KEY);
  }

  getToken() {
    return this.token;
  }

  /** Called when the server says the session is no longer valid. */
  setSignedOutHandler(fn: (() => void) | null) {
    this.onSignedOut = fn;
  }

  private async request<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
    const headers: Record<string, string> = { 'Content-Type': 'application/json', ...((options.headers as Record<string, string>) || {}) };
    if (this.token) headers.Authorization = `Bearer ${this.token}`;

    let response: Response;
    try {
      response = await fetch(`${API_BASE}${endpoint}`, { ...options, headers, signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) });
    } catch (err) {
      if ((err as Error)?.name === 'TimeoutError') throw new NetworkError('The server took too long to answer. Try again.');
      throw new NetworkError();
    }

    const body = await response.json().catch(() => null);
    // A proxy or host answering for a server that is down or restarting.
    if ([502, 503, 504].includes(response.status) && !body?.error) throw new NetworkError();
    if (!response.ok) {
      if (response.status === 401 && this.token && !endpoint.startsWith('/auth/login')) {
        this.setToken(null);
        this.onSignedOut?.();
      }
      throw new ApiError(response.status, body?.error || `Request failed (${response.status})`);
    }
    return body as T;
  }

  private send<T>(method: string, endpoint: string, data?: unknown) {
    return this.request<T>(endpoint, { method, body: data === undefined ? undefined : JSON.stringify(data) });
  }

  // --- Auth ---

  async login(email: string, password: string) {
    const data = await this.send<AuthResult>('POST', '/auth/login', { email, password });
    this.setToken(data.token);
    return data;
  }

  async register(agencyName: string, name: string, email: string, password: string) {
    const data = await this.send<AuthResult>('POST', '/auth/register', { agencyName, name, email, password });
    this.setToken(data.token);
    return data;
  }

  getMe() {
    return this.request<{ user: any; agency: any; teamMembers: any[] }>('/auth/me');
  }

  async updateProfile(profile: { name: string; email: string; currentPassword?: string }) {
    const data = await this.send<{ message: string; token: string; user: any }>('PUT', '/auth/profile', profile);
    if (data.token) this.setToken(data.token);
    return data;
  }

  async changePassword(passwords: { currentPassword: string; newPassword: string }) {
    const data = await this.send<{ message: string; token?: string }>('PUT', '/auth/password', passwords);
    if (data.token) this.setToken(data.token);
    return data;
  }

  logoutEverywhere() {
    return this.send<{ message: string }>('POST', '/auth/logout-all');
  }

  /** Makes a one-time code that signs another device into this account. */
  createPairingCode() {
    return this.send<{ code: string; expiresAt: string }>('POST', '/auth/pairing-codes');
  }

  // --- Forgot password ---
  requestPasswordReset(email: string) {
    return this.send<{ message: string }>('POST', '/auth/forgot-password', { email });
  }

  checkResetToken(token: string) {
    return this.send<{ ok: true }>('POST', '/auth/reset-password/check', { token });
  }

  async resetPassword(token: string, password: string) {
    const data = await this.send<AuthResult>('POST', '/auth/reset-password', { token, password });
    this.setToken(data.token);
    return data;
  }

  async redeemPairingCode(code: string) {
    const data = await this.send<AuthResult>('POST', '/auth/pairing-codes/redeem', { code });
    this.setToken(data.token);
    return data;
  }

  // --- Agency and team ---

  getAgencyWorkspace() {
    return this.request<Agency>('/agency');
  }

  updateAgency(data: { name?: string; billing?: AgencyBilling }) {
    return this.send<{ message: string; agency: any }>('PUT', '/agency', data);
  }

  updateManager(managerId: string, data: { name: string; email: string; role?: string }) {
    return this.send<{ message: string; user: any }>('PUT', `/agency/managers/${encodeURIComponent(managerId)}`, data);
  }

  addManager(data: { name: string; email: string; password: string; role: string }) {
    return this.send<{ message: string; user: any }>('POST', '/agency/managers', data);
  }

  inviteUser(data: { name: string; email: string; password: string; role: string }) {
    return this.addManager(data);
  }

  deleteManager(managerId: string) {
    return this.send<{ message: string }>('DELETE', `/agency/managers/${encodeURIComponent(managerId)}`);
  }

  deleteWorkspace(currentPassword: string) {
    return this.send<{ message: string }>('DELETE', '/agency', { currentPassword });
  }

  nextInvoiceNumber() {
    return this.send<{ invoiceNo: string }>('POST', '/agency/invoice-number');
  }

  /** Live YouTube views for a video, looked up by the server with its own API key. */
  getYouTubeStats(url: string) {
    return this.request<{ views: number; likes: number; comments: number; fetchedAt: string }>(
      `/youtube/video-stats?url=${encodeURIComponent(url)}`
    );
  }

  /** Private subscribe link for the release calendar. Anyone with it can read the calendar. */
  async getCalendarFeedUrl(): Promise<string> {
    const { path } = await this.request<{ path: string }>('/agency/calendar-feed');
    const origin = API_BASE.startsWith('http') ? new URL(API_BASE).origin : window.location.origin;
    return `${origin}${path}`;
  }

  // --- Creators ---

  createCreator(data: Partial<Creator>) {
    return this.send<Creator>('POST', '/creators', data);
  }

  updateCreator(id: string, updates: Partial<Creator>) {
    return this.send<Creator>('PUT', `/creators/${encodeURIComponent(id)}`, updates);
  }

  deleteCreator(id: string) {
    return this.send<{ message: string }>('DELETE', `/creators/${encodeURIComponent(id)}`);
  }

  // --- Deals ---

  createDeal(data: Partial<Deal> & { initialNote?: string }) {
    return this.send<Deal>('POST', '/deals', data);
  }

  updateDeal(id: string, updates: Partial<Deal>) {
    return this.send<Deal>('PUT', `/deals/${encodeURIComponent(id)}`, updates);
  }

  deleteDeal(id: string) {
    return this.send<{ message: string }>('DELETE', `/deals/${encodeURIComponent(id)}`);
  }

  addDealActivity(dealId: string, text: string) {
    return this.send<ActivityLog>('POST', `/deals/${encodeURIComponent(dealId)}/activity`, { text });
  }

  getDealNotes(dealId: string) {
    return this.request<DealNote[]>(`/deals/${encodeURIComponent(dealId)}/notes`);
  }

  addDealNote(dealId: string, text: string) {
    return this.send<DealNote>('POST', `/deals/${encodeURIComponent(dealId)}/notes`, { text });
  }

  deleteDealNote(dealId: string, noteId: string) {
    return this.send<{ message: string }>('DELETE', `/deals/${encodeURIComponent(dealId)}/notes/${encodeURIComponent(noteId)}`);
  }

  // --- Deliverables ---

  createDeliverable(data: Partial<Deliverable>) {
    return this.send<Deliverable>('POST', '/deliverables', data);
  }

  updateDeliverable(id: string, updates: Partial<Deliverable>) {
    return this.send<Deliverable>('PUT', `/deliverables/${encodeURIComponent(id)}`, updates);
  }

  deleteDeliverable(id: string) {
    return this.send<{ message: string }>('DELETE', `/deliverables/${encodeURIComponent(id)}`);
  }

  // --- Reports ---

  createReport(dealId: string) {
    return this.send<Report>('POST', '/reports', { dealId });
  }
}

export const api = new ApiClient();
