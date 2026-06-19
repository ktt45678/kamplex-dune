import { ChangeDetectionStrategy, Component, OnInit, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { SliderAltModule } from 'primeng/slideralt';

import { SlideMenuItemButton } from '../../../slide-menu/slide-menu-item-button/slide-menu-item-button';

@Component({
  selector: 'app-subtitle-option-range-menu',
  standalone: true,
  templateUrl: './subtitle-option-range-menu.component.html',
  styleUrl: './subtitle-option-range-menu.component.scss',
  imports: [FormsModule, SliderAltModule, SlideMenuItemButton],
  host: {
    class: 'tw-contents'
  },
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class SubtitleOptionRangeMenuComponent implements OnInit {
  value = input<number>(100);
  presets = input<number[]>([]);
  min = input<number>(0);
  max = input<number>(100);
  step = input<number>(5);
  valueChange = output<number>();
  customValue = signal(100);
  selectedPresetValue = signal<number | null>(null);

  ngOnInit(): void {
    const value = this.value();
    this.customValue.set(value);
    this.selectedPresetValue.set(this.presets().includes(value) ? value : null);
  }

  setPresetValue(value: number): void {
    this.selectedPresetValue.set(value);
    this.valueChange.emit(value);
  }

  setCustomValue(value: number | string | null): void {
    if (value === null) return;
    const nextValue = Number(value);
    this.customValue.set(nextValue);
    this.selectedPresetValue.set(null);
    this.valueChange.emit(nextValue);
  }
}
