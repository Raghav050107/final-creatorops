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

export interface Manager {
  id: string;
  agencyId: string;
  name: string;
  email: string;
  avatarUrl: string;
  role: string;
  accessRole?: 'owner' | 'manager' | 'viewer';
}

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

export interface ActivityLog {
  id: string;
  date: string;
  author: string;
  text: string;
}

export interface DealNote {
  id: string;
  date: string;
  author: string;
  text: string;
  createdAt?: string;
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

export type FinalMetrics = DeliverableMetrics;

export interface Deliverable {
  id: string;
  dealId?: string;
  /** First creator on the post; kept for older data. */
  creatorId: string;
  /** Every creator on the post (collaborations), first creator first. */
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
  agencyId?: string;
  publicSlug: string;
  dealId: string;
  generatedAt: string;
}

export interface Agency {
  id: string;
  name: string;
  billing?: AgencyBilling;
  managers: Manager[];
  creators: Creator[];
  deals: Deal[];
  deliverables: Deliverable[];
  reports: Report[];
}
