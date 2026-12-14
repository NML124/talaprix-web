import { DatePipe } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  inject,
  input,
  output,
} from '@angular/core';
import {
  AdminNotificationStore,
  type AdminNotification,
} from '../../services/admin-notification-store';
import { AdminDialog } from '../../ui/admin-dialog';

@Component({
  selector: 'tp-admin-notice-detail',
  imports: [DatePipe, AdminDialog],
  templateUrl: './admin-notice-detail.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AdminNoticeDetail {
  readonly notification = input.required<AdminNotification>();
  protected readonly inbox = inject(AdminNotificationStore);
  readonly closed = output<void>();
  protected async toggleRead(notice: AdminNotification): Promise<void> {
    try {
      await this.inbox.updateState(
        notice.notification_id,
        notice.is_read ? 'unread' : 'read',
      );
      this.closed.emit();
    } catch {
      /* The store displays the action error. */
    }
  }
  protected detailRows(
    notice: AdminNotification,
  ): readonly { key: string; value: string }[] {
    return Object.entries(notice.data ?? {}).map(([key, value]) => ({
      key,
      value:
        value === null || value === undefined
          ? '—'
          : typeof value === 'object'
            ? JSON.stringify(value)
            : String(value),
    }));
  }
}
