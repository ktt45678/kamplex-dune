import { ChangeDetectionStrategy, Component, inject, input, output, viewChild } from '@angular/core';
import { DOCUMENT, NgStyle } from '@angular/common';
import { TranslocoTranslateFn } from '@jsverse/transloco';
import { ColorPicker, ColorPickerModule } from 'primeng/colorpicker';

import { ColorPickerData } from '../../../../../core/interfaces/options';
import { SlideMenuItemButton } from '../../../slide-menu/slide-menu-item-button/slide-menu-item-button';

@Component({
  selector: 'app-subtitle-option-color-menu',
  standalone: true,
  templateUrl: './subtitle-option-color-menu.component.html',
  styleUrl: './subtitle-option-color-menu.component.scss',
  imports: [ColorPickerModule, NgStyle, SlideMenuItemButton],
  host: {
    class: 'tw-contents'
  },
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class SubtitleOptionColorMenuComponent {
  t = input.required<TranslocoTranslateFn>();
  value = input<string | null>(null);
  colors = input<ColorPickerData[]>([]);
  valueChange = output<string | null>();
  // private customColorPicker = viewChild<ColorPicker>('customColorPicker');
  // private document = inject(DOCUMENT);

  setColor(value: string | null): void {
    this.valueChange.emit(value);
  }

  // prepareCustomColorPicker(): void {
  //   const colorPicker = this.customColorPicker();
  //   if (!colorPicker) return;
  //   colorPicker.bindScrollListener = () => undefined;
  // }

  // colorPickerAppendTo(): HTMLElement | 'body' {
  //   return this.document.fullscreenElement as HTMLElement || 'body';
  // }

  // setCustomColor(value: string | object): void {
  //   if (typeof value === 'object') return;
  //   this.valueChange.emit(value);
  // }
}
