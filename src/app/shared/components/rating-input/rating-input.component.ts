import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';
import { TranslocoDirective } from '@jsverse/transloco';

@Component({
  standalone: true,
  selector: 'app-rating-input',
  templateUrl: './rating-input.component.html',
  imports: [TranslocoDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'inline-flex' }
})
export class RatingInputComponent {
  private readonly maxScore = 10;

  readonly stars = [1, 2, 3, 4, 5];
  readonly score = input<number | null>(null);
  readonly disabled = input(false);
  readonly scoreChange = output<number>();

  readonly preview = signal<number | null>(null);
  readonly shown = computed(() => this.preview() ?? this.score() ?? 0);
  readonly starRows = computed(() => this.stars.map(star => {
    const shown = this.shown();
    return { star, icon: shown >= star * 2 ? 'full' : shown === star * 2 - 1 ? 'half' : 'empty' };
  }));

  onPointerMove(event: PointerEvent, star: number): void {
    if (this.disabled()) return;
    const rect = (event.currentTarget as HTMLElement).getBoundingClientRect();
    const leftHalf = event.clientX - rect.left < rect.width / 2;
    this.preview.set(star * 2 - (leftHalf ? 1 : 0));
  }

  onClick(): void {
    this.commit();
  }

  onKeydown(event: KeyboardEvent): void {
    if (this.disabled()) return;
    const current = this.preview() ?? this.score() ?? 0;
    const next: Record<string, number> = {
      ArrowRight: current + 1,
      ArrowUp: current + 1,
      ArrowLeft: current - 1,
      ArrowDown: current - 1,
      Home: 1,
      End: this.maxScore
    };
    if (event.key in next) {
      event.preventDefault();
      this.preview.set(Math.min(this.maxScore, Math.max(1, next[event.key])));
    } else if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      this.commit();
    }
  }

  private commit(): void {
    const value = this.preview();
    if (this.disabled() || value === null || value === this.score())
      return;
    this.scoreChange.emit(value);
  }
}
