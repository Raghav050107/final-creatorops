import type { Deal } from '../types/creatorops';

/**
 * The agency's cut of a deal, in percent. A deal has one cut: the form saves the same
 * number to `commissionPct` and to the older `unseenHoursCutPct`, so the two must never
 * be added together.
 */
export const agencyCutPct = (deal: Deal): number => deal.commissionPct ?? deal.unseenHoursCutPct ?? 0;

export const agencyCutOf = (deal: Deal): number => (deal.value * agencyCutPct(deal)) / 100;

export const creatorShareOf = (deal: Deal): number => deal.value - agencyCutOf(deal);
