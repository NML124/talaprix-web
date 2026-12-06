export interface AutomationActivity {
  running_collections: number;
  queued_collections: number;
  running_price_checks: number;
  watched_offers: number;
  last_price_check_at: string | null;
  last_collection_at: string | null;
  next_collection_at: string | null;
}
export interface AutomationStatus {
  budget: {
    enabled: boolean;
    cap_usd: number;
    accounted_usd: number;
    remaining_usd: number;
  };
  active_sources: number;
  activity?: AutomationActivity;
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
    !['cap_usd', 'accounted_usd', 'remaining_usd'].every((key) =>
      amount(b[key]),
    )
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
  return value as unknown as AutomationStatus;
}
