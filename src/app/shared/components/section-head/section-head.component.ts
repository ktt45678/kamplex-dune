import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Params } from '@angular/router';

@Component({
  standalone: true,
  selector: 'app-section-head',
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'flex items-end gap-4 mb-4' },
  templateUrl: './section-head.component.html',
  styleUrl: './section-head.component.scss'
})
export class SectionHeadComponent {
  readonly heading = input.required<string>();
  readonly headingId = input<string>();
  readonly eyebrow = input<string>();
  readonly subtitle = input<string>();
  readonly link = input<string | unknown[]>();
  readonly linkParams = input<Params>();
  readonly linkLabel = input<string>('');
  readonly compact = input(false);
}
