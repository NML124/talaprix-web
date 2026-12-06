import { ScrapingWatchStatus } from '../scraping/scraping-watch-status';
import { AdminRecentProducts } from './admin-recent-products';
import {
  ChangeDetectionStrategy,
  Component,
  inject,
  signal,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  LucideChevronRight,
  LucidePackage,
  LucideRefreshCw,
  LucideStore,
  LucideTag,
  LucideUsers,
} from '@lucide/angular';
import { SupabaseFunctions } from '@talaprix/shared/data-access';
import { PageHeader } from '../../ui/page-header';
import { ScrapingReviewApi } from '../scraping/scraping-review-api';
import { AdminRecentSections } from './admin-recent-sections';

interface DashboardStats {
  readonly users: number | null;
  readonly shops: number | null;
  readonly products: number | null;
  readonly offers: number | null;
  readonly categories: number | null;
  readonly advertisements: number | null;
}

interface RecentProduct {
  readonly id: string;
  readonly name: string;
  readonly category: string;
}

interface RecentEntry {
  readonly id: string;
  readonly name: string;
  readonly detail: string;
}

interface UserRoles {
  readonly users: number;
  readonly shops: number;
  readonly admins: number;
}

interface UsageSnapshot {
  readonly total_events: number;
  readonly active_sessions: number;
  readonly zones_available: boolean;
  readonly zones: readonly { label: string; count: number }[];
  readonly daily: readonly { date: string; events: number }[];
}

@Component({
  selector: 'tp-admin-live-overview',
  imports: [
    AdminRecentProducts,
    ScrapingWatchStatus,
    RouterLink,
    PageHeader,
    AdminRecentSections,
    LucideChevronRight,
    LucidePackage,
    LucideRefreshCw,
    LucideStore,
    LucideTag,
    LucideUsers,
  ],
  styles: [
    '.kpi-value-line { display:flex; flex-wrap:wrap; align-items:center; gap:.5rem; }',
  ],
  templateUrl: './admin-live-overview.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AdminLiveOverview {
  readonly #functions = inject(SupabaseFunctions);
  readonly #scraping = inject(ScrapingReviewApi);
  readonly reviewCount = signal<number | null>(null);
  readonly trends = signal<
    Record<string, { label: string; hint: string; direction: number }>
  >({});
  readonly stats = signal<DashboardStats | null>(null);
  readonly recentProducts = signal<readonly RecentProduct[]>([]);
  readonly recentCategories = signal<readonly RecentEntry[]>([]);
  readonly recentShops = signal<readonly RecentEntry[]>([]);
  readonly recentOffers = signal<readonly RecentEntry[]>([]);
  readonly userRoles = signal<UserRoles | null>(null);
  readonly status = signal<'loading' | 'ready' | 'error'>('loading');
  readonly error = signal('');
  readonly usage = signal<UsageSnapshot | null>(null);
  readonly usageError = signal('');

  constructor() {
    void this.load();
  }

  async load(): Promise<void> {
    this.status.set('loading');
    this.error.set('');
    void this.loadReviewCount();
    void this.loadUsage();
    try {
      const response = await this.#functions.get<unknown>(
        'get-dashboard-data',
        { trends: '1' },
      );
      if (!isRecord(response) || !isRecord(response['stats'])) {
        throw new Error('Réponse du tableau de bord invalide.');
      }
      this.trends.set(creationBadges(response['creation_trends']));
      const values = response['stats'];
      this.stats.set({
        users: count(values['users_count']),
        shops: count(values['shops_count']),
        products: count(values['products_count']),
        offers: count(values['offers_count']),
        categories: count(values['categories_count']),
        advertisements: count(values['active_ads_count']),
      });
      this.recentProducts.set(
        Array.isArray(response['products'])
          ? response['products']
              .filter(isRecord)
              .map((item) => ({
                id: string(item['product_id']),
                name: string(item['name']),
                category: string(item['category_name']),
              }))
              .filter((item) => item.id && item.name)
              .slice(0, 5)
          : [],
      );
      this.recentCategories.set(
        recent(response['categories'], 'category_id', 'name'),
      );
      this.recentShops.set(recent(response['shops'], 'shop_id', 'name'));
      this.recentOffers.set(
        Array.isArray(response['offers'])
          ? response['offers']
              .filter(isRecord)
              .map((item) => ({
                id: string(item['offer_id']),
                name: string(item['product_name']) || 'Offre',
                detail: `${string(item['shop_name'])} · ${count(item['price']) ?? '—'} ${string(item['devise_symbol'])}`,
              }))
              .filter((item) => item.id)
              .slice(0, 5)
          : [],
      );
      const roles = response['users_by_role'];
      this.userRoles.set(
        isRecord(roles)
          ? {
              users: count(roles['users']) ?? 0,
              shops: count(roles['shops']) ?? 0,
              admins: count(roles['admins']) ?? 0,
            }
          : null,
      );
      this.status.set('ready');
    } catch (error) {
      this.error.set(
        error instanceof Error
          ? error.message
          : 'Tableau de bord indisponible.',
      );
      this.status.set('error');
    }
  }
  protected usagePoints(): string {
    const rows = (this.usage()?.daily ?? []).slice(-14);
    if (rows.length < 2) return '';
    const max = Math.max(1, ...rows.map((row) => row.events));
    return rows
      .map((row, index) => {
        const x = 8 + (index * 344) / (rows.length - 1);
        const y = 100 - (row.events / max) * 82;
        return `${x},${y}`;
      })
      .join(' ');
  }

  private async loadUsage(): Promise<void> {
    try {
      const result = await this.#functions.get<UsageSnapshot>(
        'admin-usage-report',
        { days: '30' },
      );
      this.usage.set(result);
      this.usageError.set('');
    } catch {
      this.usage.set(null);
      this.usageError.set('Rapport d’activité indisponible.');
    }
  }
  private async loadReviewCount(): Promise<void> {
    try {
      this.reviewCount.set((await this.#scraping.overview()).needs_review);
    } catch {
      this.reviewCount.set(null);
    }
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}
function count(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

function string(value: unknown): string {
  return typeof value === 'string' ? value : '';
}

function recent(value: unknown, idKey: string, nameKey: string): RecentEntry[] {
  return Array.isArray(value)
    ? value
        .filter(isRecord)
        .map((item) => ({
          id: string(item[idKey]),
          name: string(item[nameKey]),
          detail: string(item['created_at']),
        }))
        .filter((item) => item.id && item.name)
        .slice(0, 5)
    : [];
}

function creationBadges(raw: unknown) {
  const badges: Record<
    string,
    { label: string; hint: string; direction: number }
  > = {};
  if (!isRecord(raw)) return badges;
  const format = new Intl.NumberFormat('fr-FR', {
    maximumFractionDigits: 1,
    signDisplay: 'exceptZero',
  });
  for (const [key, value] of Object.entries(raw)) {
    if (!isRecord(value)) continue;
    const current = value['current'],
      previous = value['previous'];
    if (typeof current !== 'number' || typeof previous !== 'number') continue;
    const delta = current - previous;
    const label = previous
      ? format.format((100 * delta) / previous) + ' %'
      : current
        ? 'Nouveau'
        : '0 %';
    badges[key] = {
      label,
      direction: Math.sign(delta),
      hint:
        current +
        ' créations sur les 30 derniers jours, contre ' +
        previous +
        ' sur les 30 jours précédents.',
    };
  }
  return badges;
}
