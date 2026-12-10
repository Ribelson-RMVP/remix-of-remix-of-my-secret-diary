interface Subscription { id: string; label: string; per: string; months: number; cents: number; best?: boolean }
export const pricing: {
  SUBSCRIPTIONS: Subscription[];
  STORAGE_PACKS: { gb: number; cents: number }[];
  storagePack(gb: number): { gb: number; cents: number } | null;
  EXTRA_CENTS: number; FREE_DIARIES: number; PRO_DIARIES: number; MAX_EXTRA: number;
  euro(cents: number): string;
  clampExtra(n: number): number;
  extraCents(n: number): number;
  extraSavingCents(n: number): number;
  monthlyCents(s: Subscription): number;
  subscriptionSavingCents(s: Subscription): number;
  diaryLimit(plan: string, extra: number): number;
  limitNotice(state: {plan: string; extra: number}, owned: number): null | {plan: string; limit: number; title: string; text: string; cta: string};
};