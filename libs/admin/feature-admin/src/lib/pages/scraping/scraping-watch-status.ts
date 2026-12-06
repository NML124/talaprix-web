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
  readonly connected = signal(false);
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
  #abort = new AbortController();

  constructor() {
    const destroy = inject(DestroyRef);
    if (!isPlatformBrowser(inject(PLATFORM_ID))) return;
    void this.load();
    destroy.onDestroy(() => {
      this.#abort.abort();
    });
  }

  async load(): Promise<void> {
    this.#abort.abort();
    this.#abort = new AbortController();
    const signal = this.#abort.signal;
    this.loading.set(true);
    let retry = 1000;
    while (!signal.aborted) {
      try {
        const response = await this.#api.automationEvents(signal);
        this.connected.set(true);
        this.error.set(false);
        this.loading.set(false);
        retry = 1000;
        await this.readEvents(response, signal);
        if (!signal.aborted) throw new Error('Flux interrompu');
      } catch {
        if (signal.aborted) break;
        this.connected.set(false);
        this.error.set(!this.status());
        await new Promise<void>((resolve) => {
          const timer = setTimeout(resolve, retry);
          signal.addEventListener(
            'abort',
            () => {
              clearTimeout(timer);
              resolve();
            },
            { once: true },
          );
        });
        retry = Math.min(retry * 2, 15_000);
      } finally {
        if (!signal.aborted) this.loading.set(false);
      }
    }
    this.connected.set(false);
    this.loading.set(false);
  }

  async readEvents(response: Response, signal: AbortSignal): Promise<void> {
    const reader = response.body?.getReader();
    if (!reader) throw new Error('Flux SSE vide');
    const decoder = new TextDecoder();
    let buffer = '';
    while (!signal.aborted) {
      const { value, done } = await reader.read();
      if (done) return;
      buffer += decoder.decode(value, { stream: true }).replace(/\r\n/g, '\n');
      let boundary = buffer.indexOf('\n\n');
      while (boundary >= 0) {
        const frame = buffer.slice(0, boundary);
        buffer = buffer.slice(boundary + 2);
        const data = frame
          .split('\n')
          .filter((line) => line.startsWith('data:'))
          .map((line) => line.slice(5).trimStart())
          .join('\n');
        if (data) {
          const value = watchSnapshot(JSON.parse(data));
          this.status.set(value);
          this.error.set(false);
          this.connected.set(true);
        }
        boundary = buffer.indexOf('\n\n');
      }
    }
    await reader.cancel();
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
}
