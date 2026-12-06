import { ChangeDetectionStrategy, Component, output } from '@angular/core';
import { AdminDialog } from '../../ui/admin-dialog';

@Component({
  selector: 'tp-scraping-workbook-help',
  imports: [AdminDialog],
  templateUrl: './scraping-workbook-help.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ScrapingWorkbookHelp {
  readonly closed = output<void>();
}
