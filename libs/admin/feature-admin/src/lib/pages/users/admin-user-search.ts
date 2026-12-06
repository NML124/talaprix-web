import {
  ChangeDetectionStrategy,
  Component,
  inject,
  OnDestroy,
  signal,
} from '@angular/core';
import { DatePipe } from '@angular/common';
import { ActivatedRoute } from '@angular/router';
import {
  SupabaseFunctions,
  SupabaseFunctionError,
} from '@talaprix/shared/data-access';
import { AdminUserSearchEmpty } from './admin-user-search-empty';
import { AdminLiveActions } from '../live/admin-live-actions';
import {
  AdminLiveConfirm,
  type AdminAction,
  type PendingAdminAction,
} from '../live/admin-live-confirm';
import { AdminLiveDelete } from '../live/admin-live-delete';
import { AdminLiveUser } from '../live/admin-live-user';
import { applyAdminLifecycle } from '../live/admin-live-lifecycle';
import { isRecord, mapRow, type Row } from '../live/admin-live-row';

interface UserResult {
  readonly row: Row;
  readonly phone: string;
}
interface SearchResult {
  readonly total: number;
  readonly matched: number;
  readonly hasMore: boolean;
  readonly users: readonly UserResult[];
}

export function privateUserResults(value: unknown): SearchResult {
  if (
    !isRecord(value) ||
    value['privacy_version'] !== 1 ||
    !Array.isArray(value['users']) ||
    !Number.isSafeInteger(value['total']) ||
    Number(value['total']) < 0 ||
    !Number.isSafeInteger(value['matched'])
  )
    throw new Error(
      'La recherche protégée est indisponible. Réessayez plus tard.',
    );
  return {
    total: Number(value['total']),
    matched: Number(value['matched']),
    hasMore: value['has_more'] === true,
    users: value['users'].flatMap((item: unknown) => {
      if (!isRecord(item)) return [];
      const email =
        typeof item['email_masked'] === 'string' &&
        item['email_masked'].includes('•••@')
          ? item['email_masked']
          : '';
      const phone =
        typeof item['phone_masked'] === 'string' &&
        item['phone_masked'].includes('•••')
          ? item['phone_masked']
          : '';
      const row = mapRow({ ...item, email }, 'users');
      return row?.id
        ? [
            {
              row: {
                ...row,
                detail:
                  (
                    {
                      user: 'Client',
                      shop: 'Boutique',
                      interviewer: 'Enquêteur',
                      admin: 'Administrateur',
                    } as Record<string, string>
                  )[row.detail] ?? row.detail,
              },
              phone,
            },
          ]
        : [];
    }),
  };
}

@Component({
  selector: 'tp-admin-user-search',
  imports: [
    DatePipe,
    AdminUserSearchEmpty,
    AdminLiveActions,
    AdminLiveConfirm,
    AdminLiveDelete,
    AdminLiveUser,
  ],
  templateUrl: './admin-user-search.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AdminUserSearch implements OnDestroy {
  readonly #api = inject(SupabaseFunctions);
  readonly teamOnly =
    inject(ActivatedRoute).snapshot.data['roleFilter'] === 'admin';
  readonly total = signal<number | null>(null);
  readonly users = signal<readonly UserResult[]>([]);
  readonly matched = signal(0);
  readonly hasMore = signal(false);
  readonly loading = signal(false);
  readonly searched = signal(false);
  readonly error = signal('');
  readonly notice = signal('');
  readonly retrying = signal(false);
  readonly query = signal('');
  readonly busy = signal(false);
  readonly actionError = signal('');
  readonly pending = signal<PendingAdminAction | null>(null);
  readonly editing = signal<Row | null>(null);
  readonly deleting = signal<Row | null>(null);
  #generation = 0;
  #abort: AbortController | null = null;

  constructor() {
    void this.count();
  }
  ngOnDestroy(): void {
    ++this.#generation;
    this.#abort?.abort();
  }

  input(value: string): void {
    ++this.#generation;
    this.#abort?.abort();
    this.loading.set(false);
    this.query.set(value);
    this.users.set([]);
    this.searched.set(false);
    this.error.set('');
    this.notice.set('');
  }
  async count(): Promise<void> {
    try {
      const result = privateUserResults(
        await this.#api.post<unknown>('admin-users', {
          action: 'search',
          search: '',
          ...(this.teamOnly ? { role: 'admin' } : {}),
        }),
      );
      this.total.set(result.total);
    } catch {
      // Keep the initial screen quiet; a search can still return the total.
    }
  }
  async search(): Promise<void> {
    const search = this.query().trim();
    if (search.length < 3) {
      this.error.set(
        'Saisissez au moins 3 caractères ou les 3 derniers chiffres du téléphone.',
      );
      return;
    }
    const generation = ++this.#generation;
    this.#abort?.abort();
    const abort = new AbortController();
    this.#abort = abort;
    this.loading.set(true);
    this.error.set('');
    this.users.set([]);
    this.searched.set(false);
    try {
      const result = privateUserResults(
        await this.#api.post<unknown>(
          'admin-users',
          {
            action: 'search',
            search,
            ...(this.teamOnly ? { role: 'admin' } : {}),
          },
          abort.signal,
        ),
      );
      if (generation !== this.#generation) return;
      this.total.set(result.total);
      this.matched.set(result.matched);
      this.hasMore.set(result.hasMore);
      this.users.set(result.users);
      this.searched.set(true);
    } catch (error) {
      if (generation === this.#generation)
        this.error.set(this.message(error, 'Recherche indisponible.'));
    } finally {
      if (generation === this.#generation) this.loading.set(false);
    }
  }
  initials(name: string): string {
    return (
      (name.match(/\p{L}[\p{L}\p{M}]*/gu) ?? [])
        .slice(0, 2)
        .map((part) => Array.from(part)[0] ?? '')
        .join('')
        .toLocaleUpperCase('fr') || '?'
    );
  }

  async retry(): Promise<void> {
    if (this.retrying() || this.loading()) return;
    this.retrying.set(true);
    try {
      await this.search();
    } finally {
      this.retrying.set(false);
    }
  }

  private message(error: unknown, fallback: string): string {
    if (error instanceof SupabaseFunctionError && error.status === 405)
      return 'La recherche protégée n’est pas encore disponible. Réessayez plus tard.';
    return error instanceof Error ? error.message : fallback;
  }

  confirm(row: Row, action: AdminAction): void {
    this.actionError.set('');
    this.pending.set({ row, action });
  }
  async applyAction(): Promise<void> {
    const pending = this.pending();
    if (!pending || this.busy()) return;
    this.busy.set(true);
    this.actionError.set('');
    try {
      const message = await applyAdminLifecycle(this.#api, 'users', pending);
      this.pending.set(null);
      await this.reload(message);
    } catch (error) {
      this.actionError.set(
        error instanceof Error ? error.message : 'Action impossible.',
      );
    } finally {
      this.busy.set(false);
    }
  }
  async reload(message: string): Promise<void> {
    this.editing.set(null);
    this.deleting.set(null);
    await this.search();
    this.notice.set(message);
  }
}
