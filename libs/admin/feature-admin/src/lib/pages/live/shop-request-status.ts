import { computed, inject, Service, signal } from '@angular/core';
import { SupabaseFunctions } from '@talaprix/shared/data-access';
import type { AdminNotification } from '../../services/admin-notification-store';

type State = 'checking' | 'pending' | 'approved' | 'rejected' | 'unavailable';
@Service({ autoProvided: false })
export class ShopRequestStatus {
  readonly #functions = inject(SupabaseFunctions);
  readonly state = signal<State>('checking');
  readonly locked = computed(() => this.state() !== 'pending');
  readonly message = computed(
    () =>
      ({
        checking: 'Vérification des accès boutique…',
        pending: '',
        approved:
          'Boutique déjà validée. Ce compte possède les accès boutique.',
        rejected: 'Cette demande a déjà été refusée.',
        unavailable:
          'Impossible de vérifier les accès boutique. Rouvrez la demande pour réessayer.',
      })[this.state()],
  );
  readonly #decisions = new Map<string, 'approved' | 'rejected'>();
  #generation = 0;

  complete(notice: AdminNotification, decision: 'approved' | 'rejected'): void {
    this.#decisions.set(notice.notification_id, decision);
    this.state.set(decision);
  }

  async check(notice: AdminNotification): Promise<boolean> {
    const generation = ++this.#generation;
    const decision = this.#decisions.get(notice.notification_id);
    if (decision) {
      this.state.set(decision);
      return false;
    }
    this.state.set('checking');
    try {
      const response = await this.#functions.post<{
        privacy_version: number;
        user: {
          uid: string;
          has_shop: boolean;
          role: { title: string } | null;
        };
      }>('admin-users', {
        action: 'search',
        user_id: notice.data?.['user_id'],
      });
      if (generation !== this.#generation) return false;
      if (
        response.privacy_version !== 1 ||
        response.user?.uid !== notice.data?.['user_id']
      )
        throw new Error('Profil indisponible');
      const approved =
        response.user.role?.title === 'shop' || response.user.has_shop;
      if (approved) this.complete(notice, 'approved');
      else this.state.set('pending');
      return !approved;
    } catch {
      if (generation === this.#generation) this.state.set('unavailable');
      return false;
    }
  }
}
