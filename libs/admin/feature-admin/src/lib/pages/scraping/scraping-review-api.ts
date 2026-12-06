import { inject, Service } from '@angular/core';
import {
  SupabaseClientService,
  SupabaseConfig,
  SupabaseFunctions,
} from '@talaprix/shared/data-access';
import type {
  CandidateDetail,
  CatalogMatches,
  CandidatePage,
  CreateOfferPlanInput,
  DecisionResult,
  OfferPlanRow,
  ReviewState,
  SignedMediaUrl,
  WorkbookJob,
  WorkbookMedia,
  WorkbookObservation,
  WorkbookObservationDetail,
  WorkbookOverview,
  WorkbookPage,
  WorkbookReviewEvent,
  WorkbookRun,
} from './scraping-review.models';

@Service()
export class ScrapingReviewApi {
  readonly #functions = inject(SupabaseFunctions);
  readonly #config = inject(SupabaseConfig);
  readonly #supabase = inject(SupabaseClientService);

  previewSellerWorkbook(
    file: File,
    since: string,
  ): Promise<Record<string, unknown>> {
    const form = new FormData();
    form.set('resource', 'seller_workbook_preview');
    form.set('file', file);
    form.set('since', since);
    return this.#functions.post<Record<string, unknown>>(
      'admin-scraping-review',
      form,
    );
  }

  stageSellerWorkbook(
    file: File,
    since: string,
  ): Promise<{ intake_id: string }> {
    const form = new FormData();
    form.set('resource', 'seller_workbook_stage');
    form.set('file', file);
    form.set('since', since);
    return this.#functions.post('admin-scraping-review', form);
  }

  startSellerCampaign(
    input: CampaignLimits & {
      intake_id: string;
      campaign_id: string;
      available_apify_credit_usd: number;
      max_text_calls: number;
    },
  ): Promise<{ campaign_id: string }> {
    return this.#functions.post('admin-scraping-review', {
      resource: 'seller_campaign_start',
      ...input,
      paid_model_budget_confirmed: true,
    });
  }

  automation(signal?: AbortSignal): Promise<unknown> {
    return this.#functions.get(
      'admin-scraping-review',
      { resource: 'automation' },
      signal,
    );
  }

  async automationEvents(signal: AbortSignal): Promise<Response> {
    const config = this.#config.value;
    if (!config) throw new Error('Supabase n’est pas configuré.');
    const url = new URL(
      '/functions/v1/admin-scraping-review',
      config.supabaseUrl,
    );
    url.searchParams.set('resource', 'automation_events');
    const session = (await this.#supabase.client?.auth.getSession())?.data
      .session;
    const response = await fetch(url, {
      method: 'GET',
      signal,
      headers: {
        Accept: 'text/event-stream',
        apikey: config.supabaseAnonKey,
        Authorization: `Bearer ${session?.access_token ?? config.supabaseAnonKey}`,
      },
    });
    if (!response.ok || !response.body)
      throw new Error('Le flux de suivi est indisponible.');
    return response;
  }

  overview(): Promise<WorkbookOverview> {
    return this.#functions.get<WorkbookOverview>('admin-scraping-review', {
      resource: 'overview',
    });
  }

  runs(limit = 25, offset = 0): Promise<WorkbookPage<WorkbookRun>> {
    return this.#functions.get<WorkbookPage<WorkbookRun>>(
      'admin-scraping-review',
      { resource: 'runs', limit: String(limit), offset: String(offset) },
    );
  }

  observations(
    runId: string | null,
    limit = 25,
    offset = 0,
  ): Promise<WorkbookPage<WorkbookObservation>> {
    return this.#functions.get<WorkbookPage<WorkbookObservation>>(
      'admin-scraping-review',
      {
        resource: 'observations',
        ...(runId ? { run_id: runId } : {}),
        limit: String(limit),
        offset: String(offset),
      },
    );
  }

  observation(
    runId: string,
    itemIndex: number,
  ): Promise<WorkbookObservationDetail> {
    return this.#functions.get<WorkbookObservationDetail>(
      'admin-scraping-review',
      {
        resource: 'observation',
        run_id: runId,
        item_index: String(itemIndex),
      },
    );
  }

  jobs(limit = 25, offset = 0): Promise<WorkbookPage<WorkbookJob>> {
    return this.#functions.get<WorkbookPage<WorkbookJob>>(
      'admin-scraping-review',
      { resource: 'jobs', limit: String(limit), offset: String(offset) },
    );
  }

  media(limit = 12, offset = 0): Promise<WorkbookPage<WorkbookMedia>> {
    return this.#functions.get<WorkbookPage<WorkbookMedia>>(
      'admin-scraping-review',
      { resource: 'media', limit: String(limit), offset: String(offset) },
    );
  }

  events(limit = 25, offset = 0): Promise<WorkbookPage<WorkbookReviewEvent>> {
    return this.#functions.get<WorkbookPage<WorkbookReviewEvent>>(
      'admin-scraping-review',
      { resource: 'events', limit: String(limit), offset: String(offset) },
    );
  }

  list(state: ReviewState, limit = 25, offset = 0): Promise<CandidatePage> {
    return this.#functions.get<CandidatePage>('admin-scraping-review', {
      resource: 'list',
      state,
      limit: String(limit),
      offset: String(offset),
    });
  }

  detail(candidateId: string): Promise<CandidateDetail> {
    return this.#functions.get<CandidateDetail>('admin-scraping-review', {
      resource: 'detail',
      candidate_id: candidateId,
    });
  }

  mediaUrl(candidateId: string, mediaId: string): Promise<SignedMediaUrl> {
    return this.#functions.get<SignedMediaUrl>('admin-scraping-review', {
      resource: 'media_url',
      candidate_id: candidateId,
      media_id: mediaId,
    });
  }

  decide(input: {
    candidate_id: string;
    expected_version: number;
    decision: 'approved' | 'rejected';
    reason?: string;
  }): Promise<DecisionResult> {
    return this.#functions.post<DecisionResult>('admin-scraping-review', {
      resource: 'decision',
      ...input,
    });
  }

  previewCampaign(input: CampaignLimits): Promise<Record<string, unknown>> {
    return this.#functions.post<Record<string, unknown>>(
      'admin-scraping-review',
      {
        resource: 'campaign_preview',
        ...input,
      },
    );
  }

  startCampaign(
    input: CampaignLimits & {
      campaign_id: string;
      available_apify_credit_usd: number;
      max_text_calls: number;
    },
  ): Promise<{ campaign_id: string }> {
    return this.#functions.post<{ campaign_id: string }>(
      'admin-scraping-review',
      {
        resource: 'campaign_start',
        ...input,
        paid_model_budget_confirmed: true,
      },
    );
  }

  campaignStatus(campaignId: string): Promise<Record<string, unknown>> {
    return this.#functions.get<Record<string, unknown>>(
      'admin-scraping-review',
      {
        resource: 'campaign_status',
        campaign_id: campaignId,
      },
    );
  }

  stopCampaign(campaignId: string): Promise<{ stopped: boolean }> {
    return this.#functions.post<{ stopped: boolean }>('admin-scraping-review', {
      resource: 'campaign_stop',
      campaign_id: campaignId,
    });
  }

  catalogCheck(lookup: Record<string, unknown>): Promise<CatalogMatches> {
    return this.#functions.post<CatalogMatches>('admin-scraping-review', {
      resource: 'catalog_check',
      lookup,
    });
  }

  offerPlans(limit = 25, offset = 0): Promise<WorkbookPage<OfferPlanRow>> {
    return this.#functions.get<WorkbookPage<OfferPlanRow>>(
      'admin-scraping-review',
      {
        resource: 'offer_plans',
        limit: String(limit),
        offset: String(offset),
      },
    );
  }

  createOfferPlan(input: CreateOfferPlanInput): Promise<{
    plan_id: string;
    plan_sha256: string;
    state: OfferPlanRow['state'];
  }> {
    return this.#functions.post('admin-scraping-review', {
      resource: 'offer_plan_create',
      ...input,
    });
  }

  approveOfferPlan(plan: OfferPlanRow): Promise<void> {
    return this.#functions.post('admin-scraping-review', {
      resource: 'offer_plan_approve',
      plan_id: plan.plan_id,
      plan_sha256: plan.plan_sha256,
    });
  }

  publishOfferPlan(plan: OfferPlanRow): Promise<{
    offer_id: string;
    action: string;
    public_writes: number;
  }> {
    return this.#functions.post('admin-scraping-review', {
      resource: 'offer_plan_publish',
      plan_id: plan.plan_id,
      plan_sha256: plan.plan_sha256,
    });
  }
}

export interface CampaignLimits {
  readonly posts_per_channel: number;
  readonly lookback_days: number;
  readonly max_charge_per_run_usd: '0.08' | '0.10' | '0.20' | '0.50';
}
