import { ChangeDetectionStrategy, Component } from '@angular/core';

@Component({
  selector: 'tp-admin-user-search-empty',
  templateUrl: './admin-user-search-empty.html',
  host: { class: 'block w-full' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AdminUserSearchEmpty {}
