import bcrypt from 'bcryptjs';
import { IS_PROD } from './config';
import { createStore, type Store } from './store';
import { HttpError } from './validate';
import type { DatabaseSchema, Agency, User, Creator, Deal, Deliverable, Report } from './types';


// Demo data (sample agency, deals and the admin123 test accounts) is only for
// local development. A fresh production database starts empty: the agency
// owner signs up with "Create an agency", so no test account or default
// password ever exists on the live site.
const DEMO_PASSWORD = 'admin123';

const SEED_DATA: DatabaseSchema = {
  agencies: [
    {
      id: 'agency_unseen_hours_1',
      name: 'Unseen Hours',
      slug: 'unseen-hours',
      currency: 'INR',
      createdAt: '2026-01-01T00:00:00Z'
    }
  ],
  users: [
    {
      id: 'user_admin_1',
      agencyId: 'agency_unseen_hours_1',
      name: 'Jordan Miller',
      email: 'admin@unseenhours.com',
      passwordHash: '',
      role: 'owner',
      avatarUrl: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=250&q=80',
      createdAt: '2026-01-01T00:00:00Z'
    },
    {
      id: 'user_manager_1',
      agencyId: 'agency_unseen_hours_1',
      name: 'Sam Chen',
      email: 'sam@unseenhours.com',
      passwordHash: '',
      role: 'manager',
      avatarUrl: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=250&q=80',
      createdAt: '2026-01-05T00:00:00Z'
    }
  ],
  creators: [
    {
      id: 'c_markaroni',
      agencyId: 'agency_unseen_hours_1',
      name: 'Markaroni',
      photoUrl: 'https://images.unsplash.com/photo-1539571696357-5a69c17a67c6?auto=format&fit=crop&w=250&q=80',
      colorCode: '#6366F1',
      platforms: ['YouTube', 'Instagram', 'TikTok'],
      handles: {
        youtube: '@Markaroni',
        instagram: '@markaroni_official',
        tiktok: '@markaroni_tok'
      },
      rateNotes: 'YouTube Dedicated: ₹80,000 | 60s Integration: ₹35,000 | Instagram Reel: ₹25,000',
      representationType: 'In-House Exclusive',
      createdAt: '2026-01-15T09:00:00Z'
    },
    {
      id: 'c_onemufc',
      agencyId: 'agency_unseen_hours_1',
      name: 'OneMUFC',
      photoUrl: 'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?auto=format&fit=crop&w=250&q=80',
      colorCode: '#EF4444',
      platforms: ['YouTube', 'X', 'Twitch'],
      handles: {
        youtube: '@OneMUFC',
        x: '@OneMUFC_News',
        twitch: 'onemufc_live'
      },
      rateNotes: 'Football Matchday Vlog: ₹60,000 | Live Stream Sponsor: ₹30,000 | X Post Thread: ₹12,000',
      representationType: 'In-House Exclusive',
      createdAt: '2026-01-20T11:00:00Z'
    },
    {
      id: 'c_divyanshcr7',
      agencyId: 'agency_unseen_hours_1',
      name: 'DivyanshCR7',
      photoUrl: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=250&q=80',
      colorCode: '#10B981',
      platforms: ['YouTube', 'Instagram', 'X'],
      handles: {
        youtube: '@DivyanshCR7',
        instagram: '@divyansh_cr7',
        x: '@divyanshCR7'
      },
      rateNotes: 'Gaming/Sports Dedicated: ₹50,000 | Reel/Short: ₹22,000 | Brand Post: ₹10,000',
      representationType: 'Non-Exclusive / Other',
      createdAt: '2026-02-10T14:30:00Z'
    }
  ],
  deals: [
    {
      id: 'deal_101',
      agencyId: 'agency_unseen_hours_1',
      brandName: 'NordVPN',
      brandContact: 'clara@nordvpn.com',
      value: 145000,
      currency: 'INR',
      commissionPct: 15,
      unseenHoursCutPct: 15,
      stage: 'In Progress',
      targetLiveDate: '2026-07-28',
      invoiceSentDate: '2026-07-25',
      paymentDueDate: '2026-08-10',
      paymentStatus: 'Invoice Sent',
      creatorIds: ['c_markaroni', 'c_divyanshcr7'],
      activityLog: [
        { id: 'act_1', date: '2026-07-20', author: 'Jordan Miller', text: 'Campaign contract signed across Markaroni & DivyanshCR7.' }
      ],
      createdAt: '2026-07-15T10:00:00Z'
    },
    {
      id: 'deal_102',
      agencyId: 'agency_unseen_hours_1',
      brandName: 'EA Sports FC 25',
      brandContact: 'creators@ea.com',
      value: 180000,
      currency: 'INR',
      commissionPct: 18,
      unseenHoursCutPct: 18,
      stage: 'Signed',
      targetLiveDate: '2026-08-02',
      invoiceSentDate: '2026-07-27',
      paymentDueDate: '2026-08-15',
      paymentStatus: 'Invoice Pending',
      creatorIds: ['c_onemufc', 'c_divyanshcr7'],
      activityLog: [
        { id: 'act_3', date: '2026-07-24', author: 'Jordan Miller', text: 'Launch campaign locked for FC25 Ultimate Team gameplay integrations.' }
      ],
      createdAt: '2026-07-22T11:20:00Z'
    },
    {
      id: 'deal_103',
      agencyId: 'agency_unseen_hours_1',
      brandName: 'Raycast Pro',
      brandContact: 'partnerships@raycast.com',
      value: 65000,
      currency: 'INR',
      commissionPct: 15,
      unseenHoursCutPct: 15,
      stage: 'Delivered',
      targetLiveDate: '2026-07-15',
      invoiceSentDate: '2026-07-16',
      paymentDueDate: '2026-07-30',
      paymentStatus: 'Payment Processing',
      creatorIds: ['c_markaroni'],
      activityLog: [
        { id: 'act_4', date: '2026-07-16', author: 'Sam Chen', text: 'Deliverable completed and metrics syncing enabled.' }
      ],
      createdAt: '2026-07-01T15:45:00Z'
    }
  ],
  dealNotes: [
    {
      id: 'n_101_1',
      dealId: 'deal_101',
      agencyId: 'agency_unseen_hours_1',
      date: 'Jul 22, 2026, 11:30 AM',
      author: 'Jordan Miller',
      text: 'Campaign contract signed across Markaroni & DivyanshCR7. Brand brief & custom promo code UNSEEN15 delivered to creators.',
      createdAt: '2026-07-22T11:30:00Z'
    },
    {
      id: 'n_101_2',
      dealId: 'deal_101',
      agencyId: 'agency_unseen_hours_1',
      date: 'Jul 24, 2026, 04:15 PM',
      author: 'Sam Chen',
      text: 'Draft video received from Markaroni. Audio call integration approved by NordVPN brand lead.',
      createdAt: '2026-07-24T16:15:00Z'
    },
    {
      id: 'n_102_1',
      dealId: 'deal_102',
      agencyId: 'agency_unseen_hours_1',
      date: 'Jul 24, 2026, 02:00 PM',
      author: 'Jordan Miller',
      text: 'Launch campaign locked for FC25 Ultimate Team gameplay integrations. High priority release scheduled for launch weekend.',
      createdAt: '2026-07-24T14:00:00Z'
    },
    {
      id: 'n_103_1',
      dealId: 'deal_103',
      agencyId: 'agency_unseen_hours_1',
      date: 'Jul 16, 2026, 09:45 AM',
      author: 'Sam Chen',
      text: 'YouTube integration went live on schedule. Invoice sent to Raycast finance team.',
      createdAt: '2026-07-16T09:45:00Z'
    }
  ],
  deliverables: [
    {
      id: 'deliv_1',
      agencyId: 'agency_unseen_hours_1',
      dealId: 'deal_101',
      creatorId: 'c_markaroni',
      category: 'sponsored',
      title: 'NordVPN Ultimate Security Setup & Speed Test',
      type: 'video',
      platform: 'YouTube',
      dueDate: '2026-07-25',
      targetLiveDate: '2026-07-28',
      status: 'Submitted',
      liveUrl: 'https://youtube.com/watch?v=mockNord1',
      finalMetrics: {
        views: 124500,
        likes: 8900,
        comments: 640,
        source: 'manual'
      },
      createdAt: '2026-07-16T12:00:00Z'
    },
    {
      id: 'deliv_2',
      agencyId: 'agency_unseen_hours_1',
      dealId: 'deal_101',
      creatorId: 'c_divyanshcr7',
      category: 'sponsored',
      title: 'How I Protect My Gaming Ping - NordVPN 60s Integration',
      type: 'short',
      platform: 'YouTube',
      dueDate: '2026-07-26',
      targetLiveDate: '2026-07-28',
      status: 'Approved',
      liveUrl: 'https://youtube.com/shorts/mockNord2',
      finalMetrics: {
        views: 85200,
        likes: 6200,
        comments: 310,
        source: 'manual'
      },
      createdAt: '2026-07-17T14:00:00Z'
    },
    {
      id: 'deliv_3',
      agencyId: 'agency_unseen_hours_1',
      dealId: 'deal_102',
      creatorId: 'c_onemufc',
      category: 'sponsored',
      title: 'EA Sports FC 25 Career Mode First Look & Gameplay',
      type: 'video',
      platform: 'YouTube',
      dueDate: '2026-07-31',
      targetLiveDate: '2026-08-02',
      status: 'Draft',
      finalMetrics: {
        views: 0,
        likes: 0,
        comments: 0,
        source: 'manual'
      },
      createdAt: '2026-07-23T10:00:00Z'
    },
    {
      id: 'deliv_4',
      agencyId: 'agency_unseen_hours_1',
      dealId: 'deal_103',
      creatorId: 'c_markaroni',
      category: 'sponsored',
      title: 'Raycast Pro Mac Productivity Workflow',
      type: 'video',
      platform: 'YouTube',
      dueDate: '2026-07-14',
      targetLiveDate: '2026-07-15',
      status: 'Live',
      liveUrl: 'https://youtube.com/watch?v=mockRaycast',
      finalMetrics: {
        views: 94000,
        likes: 7100,
        comments: 520,
        source: 'manual'
      },
      createdAt: '2026-07-02T16:00:00Z'
    }
  ],
  pairingCodes: [],
  passwordResets: [],
  reports: [
    {
      id: 'rep_1',
      agencyId: 'agency_unseen_hours_1',
      publicSlug: 'nordvpn-q3-campaign-8812',
      dealId: 'deal_101',
      generatedAt: '2026-07-29T10:00:00Z'
    }
  ]
};

class Database {
  private data!: DatabaseSchema;
  private version: number | null = null;
  private store: Store = createStore();
  private queue: Promise<unknown> = Promise.resolve();
  private initPromise: Promise<void> | null = null;

  /** Loads the workspace (seeding it the first time). Safe to call on every request. */
  init(): Promise<void> {
    this.initPromise ??= this.load().catch(err => {
      this.initPromise = null;
      throw err;
    });
    return this.initPromise;
  }

  private async load(): Promise<void> {
    const loaded = await this.store.load();
    if (loaded && Array.isArray(loaded.doc.agencies) && Array.isArray(loaded.doc.users)) {
      this.data = migrate(loaded.doc);
      this.version = loaded.version;
      console.log(`Database: ${this.store.description} (${this.data.agencies.length} agencies, ${this.data.users.length} users)`);
      return;
    }
    let seed: DatabaseSchema;
    if (IS_PROD) {
      seed = migrate({ agencies: [], users: [] } as unknown as DatabaseSchema);
    } else {
      seed = migrate(JSON.parse(JSON.stringify(SEED_DATA)));
      const hash = bcrypt.hashSync(DEMO_PASSWORD, 12);
      for (const u of seed.users) u.passwordHash = hash;
    }
    const version = await this.store.save(seed, loaded ? loaded.version : null);
    if (version === null) {
      // Another instance seeded at the same moment: use its data.
      const again = await this.store.load();
      if (!again) throw new Error('Database was seeded elsewhere but could not be read');
      this.data = migrate(again.doc);
      this.version = again.version;
      return;
    }
    this.data = seed;
    this.version = version;
    console.log(
      IS_PROD
        ? `Database: ${this.store.description} (new and empty; create the agency from the sign-in page)`
        : `Database: ${this.store.description} (new, seeded with the demo agency; demo password admin123)`
    );
  }

  /** Picks up changes saved by other server instances. Cheap when nothing changed. */
  async refresh(): Promise<void> {
    await this.init();
    if (!this.store.shared || this.version === null) return;
    const newer = await this.store.loadIfNewer(this.version);
    if (newer) {
      this.data = migrate(newer.doc);
      this.version = newer.version;
    }
  }

  /** The shared rate-limit counter, when the store has one (Postgres). */
  get sharedCounter(): NonNullable<Store['hit']> | null {
    return this.store.hit ? this.store.hit.bind(this.store) : null;
  }

  get storeDescription() {
    return this.store.description;
  }

  public getRaw(): DatabaseSchema {
    return this.data;
  }

  /**
   * Applies a change and resolves once it is saved. fn works on a copy of the
   * latest data: if it throws or the save fails, nothing changes. When another
   * instance saved in between, the change is re-applied to its data, so
   * neither write is lost.
   */
  public mutate<T = void>(fn: (db: DatabaseSchema) => T): Promise<T> {
    const run = async () => {
      await this.init();
      for (let attempt = 0; attempt < 10; attempt++) {
        if (attempt > 0) {
          // Another instance saved first: wait a moment (randomised so racing instances spread out), then retry on its data.
          await new Promise(r => setTimeout(r, 20 + Math.random() * 40 * attempt));
        }
        if (attempt > 0 || this.store.shared) await this.refresh();
        const draft: DatabaseSchema = structuredClone(this.data);
        const result = fn(draft);
        const version = await this.store.save(draft, this.version);
        if (version !== null) {
          this.data = draft;
          this.version = version;
          return result;
        }
      }
      throw new HttpError(503, 'The workspace is busy. Try again.');
    };
    const next = this.queue.then(run, run);
    this.queue = next.catch(() => undefined);
    return next;
  }

  // --- Multi-tenant query helpers ---

  /** A reset link that hasn't expired, looked up by the hash of its token. */
  public hasLiveReset(tokenHash: string): boolean {
    return this.data.passwordResets.some(r => r.tokenHash === tokenHash && Date.parse(r.expiresAt) > Date.now());
  }

  public findUserByEmail(email: string): User | undefined {
    return this.data.users.find(u => u.email.toLowerCase() === email.toLowerCase());
  }

  public findUserById(id: string): User | undefined {
    return this.data.users.find(u => u.id === id);
  }

  public findAgencyById(agencyId: string): Agency | undefined {
    return this.data.agencies.find(a => a.id === agencyId);
  }

  public getAgencyCreators(agencyId: string): Creator[] {
    return this.data.creators.filter(c => c.agencyId === agencyId);
  }

  public getAgencyDeals(agencyId: string): Deal[] {
    return this.data.deals
      .filter(d => d.agencyId === agencyId)
      .map(deal => ({
        ...deal,
        notesList: this.data.dealNotes
          .filter(n => n.dealId === deal.id && n.agencyId === agencyId)
          .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()),
      }));
  }

  public getAgencyDeliverables(agencyId: string): Deliverable[] {
    return this.data.deliverables.filter(d => d.agencyId === agencyId);
  }

  public getAgencyReports(agencyId: string): Report[] {
    return this.data.reports.filter(r => r.agencyId === agencyId);
  }

  public getAgencyUsers(agencyId: string): Omit<User, 'passwordHash'>[] {
    return this.data.users.filter(u => u.agencyId === agencyId).map(({ passwordHash: _passwordHash, ...user }) => user);
  }
}

// Brings older saved data up to the current shape.
function migrate(doc: DatabaseSchema): DatabaseSchema {
  for (const key of ['creators', 'deals', 'dealNotes', 'deliverables', 'reports', 'pairingCodes', 'passwordResets'] as const) {
    if (!Array.isArray(doc[key])) (doc as any)[key] = [];
  }
  // The invoice "To" block used to be hard-coded with Unseen Hours' address.
  // Keep it for that agency; other agencies fill in their own.
  const uh = doc.agencies.find(a => a.id === 'agency_unseen_hours_1');
  if (uh && !uh.billing) {
    uh.billing = {
      legalName: 'UNSEEN HOURS',
      address: 'Shop No. 5, First Floor\nNA-248, Old No NA-52, Vishnu Garden\nNew Delhi Delhi 110018\nIndia',
      gstin: '07AAIFU9605R1ZA',
    };
  }
  return doc;
}

export const db = new Database();
