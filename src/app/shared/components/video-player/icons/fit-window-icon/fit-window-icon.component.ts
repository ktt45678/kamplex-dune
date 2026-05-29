import { ChangeDetectionStrategy, Component, Input } from '@angular/core';

@Component({
    selector: 'player-fit-window-icon',
    standalone: true,
    templateUrl: './fit-window-icon.component.html',
    styles: [],
    imports: [],
    changeDetection: ChangeDetectionStrategy.OnPush
})
export class FitWindowIconComponent {
  @Input() active: boolean = false;
}
