export type UserRole = 'owner' | 'manager' | 'viewer';

export interface User {
  id: string;
  agencyId: string;
  name: string;
  email: string;
  passwordHash: string;
  role: UserRole;
  avatarUrl?: string;
  // Bumped on password change, role change or sign-out-everywhere; tokens
  // carrying an older value are rejected.
  tokenVersion?: number;
  createdAt: string;
}

// What the signed token carries. Role, name and email are always re-read from
// the database, so a demotion or removal takes effect on the next request.
export interface TokenClaims {
  sub: string;
  agencyId: string;
  ver: number;
}

export interface AuthPayload {
  userId: string;
  agencyId: string;
  role: UserRole;
  email: string;
  name: string;
}

export type DealStage = 
  | 'Inbound'
  | 'Negotiating'
  | 'Signed'
  | 'In Progress'
  | 'Delivered'
  | 'Paid';

export type PaymentStatusType = 
  | 'Invoice Pending'
  | 'Invoice Sent'
  | 'Payment Processing'
  | 'Paid & Completed'
  | 'Overdue';

export type PlatformType = 
  | 'YouTube' 
  | 'Instagram' 
  | 'X' 
  | 'TikTok' 
  | 'Twitch' 
  | 'LinkedIn';

export type DeliverableType = 
  | 'video' 
  | 'reel' 
  | 'post' 
  | 'story' 
  | 'short' 
  | 'podcast' 
  | 'livestream';

export type DeliverableStatus = 
  | 'Not started' 
  | 'Draft' 
  | 'Submitted' 
  | 'Approved' 
  | 'Live';

export type ContentCategory = 'sponsored' | 'organic';

export type CreatorRepresentationType = 'In-House Exclusive' | 'Non-Exclusive / Other';

export interface Creator {
  id: string;
  agencyId: string;
  name: string;
  photoUrl: string;
  colorCode: string;
  platforms: PlatformType[];
  handles: {
    youtube?: string;
    instagram?: string;
    x?: string;
    tiktok?: string;
    twitch?: string;
    linkedin?: string;
  };
  instaReelRate?: number;
  youtubeLongVideoRate?: number;
  rateNotes: string;
  representationType?: CreatorRepresentationType;
  // Payout details printed on the creator's invoice to the agency.
  billing?: CreatorBilling;
  createdAt: string;
}

export interface CreatorBilling {
  legalName?: string;
  address?: string;
  pan?: string;
  gstin?: string;
  accountHolder?: string;
  bankName?: string;
  bankBranch?: string;
  accountNo?: string;
  ifsc?: string;
}

export interface AgencyBilling {
  legalName?: string;
  address?: string;
  gstin?: string;
}

// One-time code to sign in on another device. Only a hash is stored.
// A one-time password reset link. Only a SHA-256 hash of the token is kept.
export interface PasswordReset {
  tokenHash: string;
  userId: string;
  expiresAt: string;
}

export interface PairingCode {
  codeHash: string;
  userId: string;
  agencyId: string;
  expiresAt: string;
}

export interface ActivityLog {
  id: string;
  date: string;
  author: string;
  text: string;
}

export interface DealNote {
  id: string;
  dealId: string;
  agencyId: string;
  date: string;
  author: string;
  text: string;
  createdAt: string;
}

export interface Deal {
  id: string;
  agencyId: string;
  brandName: string;
  brandContact: string;
  value: number;
  currency: string;
  commissionPct: number;
  unseenHoursCutPct?: number;
  stage: DealStage;
  targetLiveDate?: string;
  invoiceSentDate?: string;
  paymentDueDate?: string;
  paymentStatus?: PaymentStatusType;
  creatorIds: string[];
  notes?: string;
  notesList?: DealNote[];
  activityLog: ActivityLog[];
  createdAt: string;
}

export interface DeliverableMetrics {
  views: number;
  likes: number;
  comments: number;
  lastFetchedAt?: string;
  source: 'manual' | 'api';
}

export interface Deliverable {
  id: string;
  agencyId: string;
  dealId?: string;
  /** First creator on the post; kept for older data and single-creator views. */
  creatorId: string;
  /** Every creator on the post (collaborations). creatorIds[0] === creatorId. */
  creatorIds?: string[];
  category: ContentCategory;
  title: string;
  type: DeliverableType;
  platform: PlatformType;
  dueDate: string;
  targetLiveDate?: string;
  status: DeliverableStatus;
  liveUrl?: string;
  finalMetrics: DeliverableMetrics;
  createdAt: string;
}

export interface Report {
  id: string;
  agencyId: string;
  publicSlug: string;
  dealId: string;
  generatedAt: string;
}

export interface Agency {
  id: string;
  name: string;
  slug: string;
  logoUrl?: string;
  // Secret for the subscribable calendar feed URL. Never returned by the
  // workspace endpoint; rotate it to revoke old feed links.
  calendarKey?: string;
  billing?: AgencyBilling;
  // Last invoice number handed out (INV-0001, INV-0002, …).
  invoiceCounter?: number;
  currency: string;
  createdAt: string;
}

export interface DatabaseSchema {
  agencies: Agency[];
  users: User[];
  creators: Creator[];
  deals: Deal[];
  dealNotes: DealNote[];
  deliverables: Deliverable[];
  reports: Report[];
  pairingCodes: PairingCode[];
  passwordResets: PasswordReset[];
}
