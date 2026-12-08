import type { DealStage } from '../types/creatorops';

export const STAGES: DealStage[] = ['Inbound', 'Negotiating', 'Signed', 'In Progress', 'Delivered', 'Paid'];

// One tonal ramp: stages are a sequence, so colour deepens as a deal moves right.
export const STAGE_TONE: Record<DealStage, string> = {
  Inbound: '#B4BBBF',
  Negotiating: '#8DB6A1',
  Signed: '#5C9179',
  'In Progress': '#2B5B49',
  Delivered: '#A8834A',
  Paid: '#123027',
};
