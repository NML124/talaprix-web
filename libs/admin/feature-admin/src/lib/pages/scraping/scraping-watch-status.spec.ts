import { TestBed } from '@angular/core/testing';
import { ReadableStream } from 'node:stream/web';
import { provideRouter } from '@angular/router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ScrapingReviewApi } from './scraping-review-api';
import { ScrapingWatchStatus } from './scraping-watch-status';
import { watchSnapshot } from './scraping-watch.models';

const snapshot = {
  budget: {
    enabled: true,
    cap_usd: null,
    accounted_usd: 1.6,
    remaining_usd: null,
  },
  progress: {
    date: '2026-12-06',
    timezone: 'Europe/Paris',
    price_checked: 1292,
    price_total: 4881,
    channels_completed: 4,
    channels_total: 10,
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

function eventResponse(value: unknown, signal: AbortSignal): Response {
  const encoder = new TextEncoder();
  const body = new ReadableStream<Uint8Array>({
    start(controller) {
      controller.enqueue(
        encoder.encode(`event: status\ndata: ${JSON.stringify(value)}\n\n`),
      );
      signal.addEventListener('abort', () => controller.close(), {
        once: true,
      });
    },
  });
  return { body } as Response;
}

const api = { automationEvents: vi.fn() };
beforeEach(() => {
  vi.resetAllMocks();
  api.automationEvents.mockImplementation((signal: AbortSignal) =>
    Promise.resolve(eventResponse(structuredClone(snapshot), signal)),
  );
  TestBed.configureTestingModule({
    providers: [
      provideRouter([]),
      { provide: ScrapingReviewApi, useValue: api },
    ],
  });
});
afterEach(() => TestBed.resetTestingModule());

async function render() {
  const fixture = TestBed.createComponent(ScrapingWatchStatus);
  fixture.detectChanges();
  await Promise.resolve();
  await Promise.resolve();
  fixture.detectChanges();
  return fixture;
}

describe('read-only watch status', () => {
  it('shows progress and uncapped accounted spend from the authenticated SSE stream', async () => {
    const fixture = await render();
    await vi.waitFor(() =>
      expect(fixture.componentInstance.status()).not.toBeNull(),
    );
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain(
      'Veille automatique activée',
    );
    expect(fixture.componentInstance.pricePercent()).toBe(26);
    expect(fixture.nativeElement.textContent).toContain('10 canaux programmés');
    expect(fixture.nativeElement.textContent).toContain('1,60');
    expect(fixture.nativeElement.textContent).toContain('Engagés aujourd’hui');
    expect(fixture.nativeElement.textContent).toContain(
      'Activité mise à jour en direct',
    );
    expect(fixture.nativeElement.textContent).not.toContain('1,00');
    expect(fixture.nativeElement.textContent).not.toContain('max.');
    expect(fixture.nativeElement.textContent).not.toContain(
      'Dernier contrôle de prix',
    );
    expect(api.automationEvents).toHaveBeenCalledTimes(1);
    fixture.destroy();
  });

  it('reconnects from the refresh control and updates current activity', async () => {
    const fixture = await render();
    api.automationEvents.mockImplementationOnce((signal: AbortSignal) => {
      const live = structuredClone(snapshot);
      live.activity.running_price_checks = 1;
      return Promise.resolve(eventResponse(live, signal));
    });
    fixture.nativeElement.querySelector('button').click();
    await vi.waitFor(() =>
      expect(fixture.nativeElement.textContent).toContain('Veille en cours'),
    );
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Veille en cours');
    expect(api.automationEvents).toHaveBeenCalledTimes(2);
    fixture.destroy();
  });

  it('validates nullable daily cap fields and rejects malformed snapshots', () => {
    expect(watchSnapshot(snapshot).budget.cap_usd).toBeNull();
    expect(() =>
      watchSnapshot({
        ...snapshot,
        budget: { ...snapshot.budget, accounted_usd: -1 },
      }),
    ).toThrow();
    expect(() =>
      watchSnapshot({
        ...snapshot,
        budget: { ...snapshot.budget, cap_usd: 'none' },
      }),
    ).toThrow();
  });
});
