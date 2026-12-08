export function formatINR(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0
  }).format(amount);
}

/** Months (YYYY-MM) that have at least one deal, newest first, with display labels. */
export function dealMonths(deals: { targetLiveDate?: string; createdAt: string }[]): { value: string; label: string }[] {
  const keys = Array.from(new Set(deals.map((d) => (d.targetLiveDate || d.createdAt).slice(0, 7)))).filter(Boolean);
  return keys
    .sort((a, b) => b.localeCompare(a))
    .map((value) => ({
      value,
      label: new Date(`${value}-01T00:00:00`).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' }),
    }));
}
