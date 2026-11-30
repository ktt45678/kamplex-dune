import { ChangeDetectionStrategy, Component } from '@angular/core';
import { TranslocoDirective } from '@jsverse/transloco';

@Component({
  standalone: true,
  selector: 'app-loading-more',
  templateUrl: './loading-more.component.html',
  styleUrls: ['./loading-more.component.scss'],
  imports: [TranslocoDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'grid place-items-center py-6', role: 'status' }
})
export class LoadingMoreComponent { }
