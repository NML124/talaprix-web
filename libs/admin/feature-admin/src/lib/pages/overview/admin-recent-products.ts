import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TableView } from '../../ui/table-view';

@Component({
  selector: 'tp-admin-recent-products',
  host: { class: 'block min-w-0' },
  imports: [TableView, RouterLink],
  templateUrl: './admin-recent-products.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AdminRecentProducts {
  readonly rows =
    input.required<readonly { id: string; name: string; category: string }[]>();
  readonly status = input.required<'loading' | 'ready' | 'error'>();
}
