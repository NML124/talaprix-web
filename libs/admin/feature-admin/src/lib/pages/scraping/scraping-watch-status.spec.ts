import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ScrapingReviewApi } from './scraping-review-api';
import { ScrapingWatchStatus } from './scraping-watch-status';
import { watchSnapshot } from './scraping-watch.models';

const snapshot = {
  budget: { enabled: true, cap_usd: 1, accounted_usd: 0.4, remaining_usd: 0.6 },
  progress: {
    date: '2026-12-06',
    timezone: 'Europe/Paris',
    price_checked: 1292,
    price_total: 4881,
    channels_completed: 4,
    channels_total: 10,
  },
  apify: {
    state: 'available',
    limit_usd: 19,
    used_usd: 0.23,
    remaining_usd: 18.77,
    checked_at: '2026-12-06T10:00:00Z',
  },
  active_sources: 10,
  activity: {
    running_collections: 0,
    queued_collections: 0,
    running_price_checks: 0,
    watched_offers: 4881,
    last_price_check_at: '2026-12-06T10:00:00Z',
    last_collection_at: '2026-12-06T06:00:00Z',
    next_collection_at: '2026-12-06T12:00:00Z',
  },
};
const api = { automation: vi.fn() };
beforeEach(() => {
  vi.resetAllMocks();
  api.automation.mockResolvedValue(structuredClone(snapshot));
  TestBed.configureTestingModule({
    providers: [
      provideRouter([]),
      { provide: ScrapingReviewApi, useValue: api },
    ],
  });
});
afterEach(() => {
  TestBed.resetTestingModule();
  vi.useRealTimers();
});
async function render() {
  const fixture = TestBed.createComponent(ScrapingWatchStatus);
  fixture.detectChanges();
  await fixture.whenStable();
  fixture.detectChanges();
  return fixture;
}

describe('read-only watch status', () => {
  it('distinguishes configured automation from work actually in progress', async () => {
    const fixture = await render();
    expect(fixture.nativeElement.textContent).toContain(
      'Veille automatique activée',
    );
    expect(fixture.componentInstance.pricePercent()).toBe(26);
    expect(
      fixture.nativeElement
        .querySelector('[aria-valuenow]')
        ?.getAttribute('aria-valuenow'),
    ).toBe('26');
    expect(fixture.nativeElement.textContent).toContain('10 canaux programmés');
    const budget = fixture.nativeElement.querySelector(
      '[aria-label="Budget engagé et restant"]',
    );
    expect(budget.textContent).toContain('0,40');
    expect(budget.textContent).toContain('0,60');
    expect(fixture.nativeElement.textContent).toContain('Engagés / Restants');
    expect(fixture.nativeElement.textContent).not.toContain(
      'encore disponibles',
    );
    expect(fixture.nativeElement.textContent).toContain(
      'Réservations incluses',
    );
    api.automation.mockResolvedValue({
      ...snapshot,
      activity: {
        ...snapshot.activity,
        running_price_checks: 1,
        running_collections: 2,
      },
    });
    await fixture.componentInstance.load();
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Veille en cours');
    expect(fixture.nativeElement.textContent).toContain(
      '2 collecte(s) · 1 contrôle(s)',
    );
  });
  it('never leaves a stale success visible after a failed refresh and supports retry', async () => {
    const fixture = await render();
    api.automation.mockRejectedValueOnce(new Error('Service down'));
    await fixture.componentInstance.load();
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain(
      'État de la veille indisponible',
    );
    expect(fixture.nativeElement.textContent).not.toContain(
      'Veille automatique activée',
    );
    fixture.nativeElement.querySelector('button').click();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain(
      'Veille automatique activée',
    );
  });
  it('separates paused collection from existing price monitoring and explains the daily cap', async () => {
    api.automation.mockResolvedValue({
      ...snapshot,
      active_sources: 0,
      budget: { ...snapshot.budget, enabled: false },
    });
    const fixture = await render();
    expect(fixture.nativeElement.textContent).toContain(
      'Veille des prix configurée',
    );
    expect(fixture.nativeElement.textContent).toContain(
      'Collectes des fournisseurs suspendues',
    );
    api.automation.mockResolvedValue({
      ...snapshot,
      budget: { ...snapshot.budget, remaining_usd: 0 },
    });
    await fixture.componentInstance.load();
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain(
      'Plafond quotidien atteint',
    );
  });
  it('does not invent running state when the activity migration is missing', async () => {
    api.automation.mockResolvedValue({
      budget: snapshot.budget,
      active_sources: 10,
    });
    const fixture = await render();
    expect(fixture.nativeElement.textContent).toContain(
      'progression sera affichée dès réception des compteurs',
    );
    expect(fixture.nativeElement.textContent).not.toContain('Veille en cours');
  });
  it('distinguishes Apify exhaustion from the daily budget and never invents a balance', async () => {
    api.automation.mockResolvedValue({
      ...snapshot,
      apify: {
        ...snapshot.apify,
        state: 'exhausted',
        remaining_usd: 0,
        used_usd: 19,
      },
    });
    const fixture = await render();
    expect(fixture.nativeElement.textContent).toContain(
      'Crédit ou limite Apify épuisé',
    );
    expect(fixture.nativeElement.textContent).not.toContain(
      'Plafond quotidien atteint',
    );
    api.automation.mockResolvedValue({
      ...snapshot,
      apify: { state: 'unavailable' },
    });
    await fixture.componentInstance.load();
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).not.toContain('Compte Apify');
    expect(fixture.nativeElement.textContent).not.toContain(
      'Disponibilité Apify inconnue',
    );
    expect(
      fixture.nativeElement.querySelector(
        'a[href="https://console.apify.com/billing"]',
      ),
    ).toBeNull();
    expect(
      fixture.nativeElement.querySelector('[aria-label="Disponibilité Apify"]'),
    ).toBeNull();
  });
  it('uses the shared refresh icon and remains busy until the actual refresh finishes', async () => {
    const fixture = await render();
    let finish!: (value: unknown) => void;
    api.automation.mockReturnValueOnce(
      new Promise((resolve) => (finish = resolve)),
    );
    const button = fixture.nativeElement.querySelector(
      'button',
    ) as HTMLButtonElement;
    expect(button.classList.contains('workbook-refresh')).toBe(true);
    expect(button.textContent?.trim()).toBe('');
    expect(button.getAttribute('aria-label')).toBe(
      'Actualiser le suivi de la veille',
    );
    button.click();
    fixture.detectChanges();
    expect(button.disabled).toBe(true);
    expect(button.getAttribute('aria-busy')).toBe('true');
    await fixture.componentInstance.load();
    expect(api.automation).toHaveBeenCalledTimes(2);
    finish(snapshot);
    await fixture.whenStable();
    fixture.detectChanges();
    expect(button.disabled).toBe(false);
    expect(button.getAttribute('aria-busy')).toBe('false');
  });
  it('does not show 100 percent until every distinct registered offer was checked', async () => {
    api.automation.mockResolvedValue({
      ...snapshot,
      progress: { ...snapshot.progress, price_checked: 4880 },
    });
    const fixture = await render();
    expect(fixture.componentInstance.pricePercent()).toBe(99);
    api.automation.mockResolvedValue({
      ...snapshot,
      progress: { ...snapshot.progress, price_checked: 4881 },
    });
    await fixture.componentInstance.load();
    expect(fixture.componentInstance.pricePercent()).toBe(100);
    api.automation.mockResolvedValue({
      ...snapshot,
      progress: { ...snapshot.progress, price_checked: 0, price_total: 0 },
    });
    await fixture.componentInstance.load();
    expect(fixture.componentInstance.pricePercent()).toBeNull();
  });
  it('polls every 30 seconds and cancels its request and timer on navigation', async () => {
    vi.useFakeTimers();
    vi.spyOn(document, 'hidden', 'get').mockReturnValue(false);
    const fixture = TestBed.createComponent(ScrapingWatchStatus);
    fixture.detectChanges();
    await Promise.resolve();
    await Promise.resolve();
    expect(api.automation).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(30_000);
    expect(api.automation).toHaveBeenCalledTimes(2);
    const signal = api.automation.mock.calls[0][0] as AbortSignal;
    fixture.destroy();
    expect(signal.aborted).toBe(true);
    await vi.advanceTimersByTimeAsync(60_000);
    expect(api.automation).toHaveBeenCalledTimes(2);
    vi.restoreAllMocks();
  });
  it('rejects invalid counts, dates and budget instead of reporting an idle successful watch', () => {
    expect(() => watchSnapshot({})).toThrow();
    expect(() =>
      watchSnapshot({
        ...snapshot,
        activity: { ...snapshot.activity, running_price_checks: -1 },
      }),
    ).toThrow();
    expect(() =>
      watchSnapshot({
        ...snapshot,
        activity: { ...snapshot.activity, next_collection_at: 'bad-date' },
      }),
    ).toThrow();
    expect(() =>
      watchSnapshot({
        ...snapshot,
        budget: { ...snapshot.budget, remaining_usd: NaN },
      }),
    ).toThrow();
  });
});
