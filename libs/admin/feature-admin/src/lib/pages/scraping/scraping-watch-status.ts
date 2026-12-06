import { isPlatformBrowser, DatePipe } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  inject,
  PLATFORM_ID,
  signal,
} from '@angular/core';
import { ScrapingReviewApi } from './scraping-review-api';
import { watchSnapshot, type AutomationStatus } from './scraping-watch.models';

@Component({
  selector: 'tp-scraping-watch-status',
  host: { class: 'block min-w-0' },
  imports: [DatePipe],
  templateUrl: './scraping-watch-status.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ScrapingWatchStatus {
  readonly #api = inject(ScrapingReviewApi);
  readonly status = signal<AutomationStatus | null>(null);
  readonly loading = signal(false);
  readonly error = signal(false);
  readonly updatedAt = signal<Date | null>(null);
  readonly running = computed(() => {
    const a = this.status()?.activity;
    return a ? a.running_collections + a.running_price_checks : 0;
  });
  readonly title = computed(() => {
    const s = this.status();
    if (!s) return 'Chargement de la veille…';
    if (this.running()) return 'Veille en cours';
    if (s.budget.enabled && s.active_sources)
      return 'Veille automatique activée';
    if (s.activity?.watched_offers) return 'Veille des prix configurée';
    return 'Veille désactivée';
  });
  readonly pricePercent = computed(() => {
    const p = this.status()?.progress;
    return p && p.price_total > 0
      ? Math.floor((p.price_checked / p.price_total) * 100)
      : null;
  });
  readonly budgetPercent = computed(() => {
    const b = this.status()?.budget;
    return b && b.cap_usd > 0
      ? Math.min(100, Math.round((b.accounted_usd / b.cap_usd) * 100))
      : 0;
  });
  readonly #abort = new AbortController();

  constructor() {
    const destroy = inject(DestroyRef);
    if (!isPlatformBrowser(inject(PLATFORM_ID))) return;
    void this.load();
    const refresh = () => {
      if (!document.hidden) void this.load();
    };
    const timer = setInterval(refresh, 30_000);
    document.addEventListener('visibilitychange', refresh);
    window.addEventListener('focus', refresh);
    destroy.onDestroy(() => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', refresh);
      window.removeEventListener('focus', refresh);
      this.#abort.abort();
    });
  }

  async load(): Promise<void> {
    if (this.loading() || this.#abort.signal.aborted) return;
    this.loading.set(true);
    try {
      const value = watchSnapshot(
        await this.#api.automation(this.#abort.signal),
      );
      if (this.#abort.signal.aborted) return;
      this.status.set(value);
      this.updatedAt.set(new Date());
      this.error.set(false);
    } catch {
      if (!this.#abort.signal.aborted) this.error.set(true);
    } finally {
      if (!this.#abort.signal.aborted) this.loading.set(false);
    }
  }

  number(value: number): string {
    return new Intl.NumberFormat('fr-FR').format(value);
  }

  budgetAmount(value: number): string {
    return new Intl.NumberFormat('fr-FR', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(value);
  }

  usd(value: number): string {
    return new Intl.NumberFormat('fr-FR', {
      style: 'currency',
      currency: 'USD',
      currencyDisplay: 'code',
      maximumFractionDigits: 2,
    }).format(value);
  }
}
