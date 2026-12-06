export interface AutomationActivity {
  running_collections: number;
  queued_collections: number;
  running_price_checks: number;
  watched_offers: number;
  last_price_check_at: string | null;
  last_collection_at: string | null;
  next_collection_at: string | null;
}
export interface WatchProgress {
  date: string;
  timezone: string;
  price_checked: number;
  price_total: number;
  channels_completed: number;
  channels_total: number;
}
export interface ApifyAccount {
  state: 'available' | 'exhausted' | 'unavailable';
  limit_usd?: number | null;
  used_usd?: number | null;
  remaining_usd?: number | null;
  period_end_at?: string | null;
  checked_at?: string | null;
}
export interface AutomationStatus {
  budget: {
    enabled: boolean;
    cap_usd: number | null;
    accounted_usd: number;
    remaining_usd: number | null;
  };
  active_sources: number;
  activity?: AutomationActivity;
  progress?: WatchProgress;
  apify?: ApifyAccount;
  apify_blocked_at?: string | null;
}

export function watchSnapshot(value: unknown): AutomationStatus {
  const record = (v: unknown): v is Record<string, unknown> =>
    !!v && typeof v === 'object' && !Array.isArray(v);
  const count = (v: unknown) => Number.isSafeInteger(v) && Number(v) >= 0;
  const amount = (v: unknown) =>
    typeof v === 'number' && Number.isFinite(v) && v >= 0;
  const date = (v: unknown) =>
    v === null || (typeof v === 'string' && Number.isFinite(Date.parse(v)));
  if (
    !record(value) ||
    !record(value['budget']) ||
    !count(value['active_sources'])
  )
    throw new Error('Invalid automation status');
  const b = value['budget'];
  if (
    typeof b['enabled'] !== 'boolean' ||
    !amount(b['accounted_usd']) ||
    !(b['cap_usd'] === null || amount(b['cap_usd'])) ||
    !(b['remaining_usd'] === null || amount(b['remaining_usd']))
  )
    throw new Error('Invalid automation budget');
  const a = value['activity'];
  if (
    a !== undefined &&
    (!record(a) ||
      ![
        'running_collections',
        'queued_collections',
        'running_price_checks',
        'watched_offers',
      ].every((key) => count(a[key])) ||
      ![
        'last_price_check_at',
        'last_collection_at',
        'next_collection_at',
      ].every((key) => date(a[key])))
  )
    throw new Error('Invalid automation activity');
  const p = value['progress'];
  if (
    p !== undefined &&
    (!record(p) ||
      ![
        'price_checked',
        'price_total',
        'channels_completed',
        'channels_total',
      ].every((key) => count(p[key])) ||
      Number(p['price_checked']) > Number(p['price_total']) ||
      Number(p['channels_completed']) > Number(p['channels_total']) ||
      typeof p['date'] !== 'string' ||
      !/^\d{4}-\d{2}-\d{2}$/.test(p['date']) ||
      typeof p['timezone'] !== 'string')
  )
    throw new Error('Invalid watch progress');
  const apify = value['apify'];
  if (
    apify !== undefined &&
    (!record(apify) ||
      !['available', 'exhausted', 'unavailable'].includes(
        String(apify['state']),
      ) ||
      (apify['state'] !== 'unavailable' &&
        !['limit_usd', 'used_usd', 'remaining_usd'].every((key) =>
          amount(apify[key]),
        )) ||
      (apify['checked_at'] !== undefined && !date(apify['checked_at'])) ||
      (apify['period_end_at'] !== undefined && !date(apify['period_end_at'])))
  )
    throw new Error('Invalid Apify account status');
  if (
    value['apify_blocked_at'] !== undefined &&
    !date(value['apify_blocked_at'])
  )
    throw new Error('Invalid Apify blocking date');
  return value as unknown as AutomationStatus;
}
