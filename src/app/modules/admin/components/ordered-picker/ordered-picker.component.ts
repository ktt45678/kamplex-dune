import { ChangeDetectionStrategy, Component, computed, forwardRef, input, signal } from '@angular/core';
import { ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';
import { CdkDrag, CdkDragDrop, CdkDragHandle, CdkDropList, moveItemInArray } from '@angular/cdk/drag-drop';
import { TranslocoDirective } from '@jsverse/transloco';
import { Button } from 'ashen-ui/button';
import { ListOption } from 'ashen-ui/listbox';
import { Select } from 'ashen-ui/select';
import { Tooltip } from 'ashen-ui/tooltip';

export interface OrderedPickerOption {
  value: string;
  label: string;
  detail?: string;
}

@Component({
  standalone: true,
  selector: 'app-ordered-picker',
  templateUrl: './ordered-picker.component.html',
  styleUrl: './ordered-picker.component.scss',
  imports: [TranslocoDirective, CdkDropList, CdkDrag, CdkDragHandle, Button, Select, ListOption, Tooltip],
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [{ provide: NG_VALUE_ACCESSOR, useExisting: forwardRef(() => OrderedPickerComponent), multi: true }]
})
export class OrderedPickerComponent implements ControlValueAccessor {
  readonly options = input.required<OrderedPickerOption[]>();
  readonly addLabel = input.required<string>();
  readonly emptyText = input.required<string>();
  readonly ariaLabel = input.required<string>();

  readonly value = signal<string[]>([]);
  readonly disabled = signal(false);
  readonly picked = computed(() => {
    const byValue = new Map(this.options().map(option => [option.value, option]));
    // Show the raw id when no option matches it
    return this.value().map(value => byValue.get(value) ?? { value, label: value });
  });
  readonly available = computed(() => {
    const picked = new Set(this.value());
    return this.options()
      .filter(option => !picked.has(option.value))
      .map(option => ({ value: option.value, text: option.detail ? `${option.label} · ${option.detail}` : option.label }));
  });

  private onChange: (value: string[]) => void = () => { };
  private onTouched: () => void = () => { };

  add(value: unknown): void {
    if (typeof value !== 'string' || this.value().includes(value)) return;
    this.set([...this.value(), value]);
  }

  remove(index: number): void {
    this.set(this.value().filter((_, i) => i !== index));
  }

  move(index: number, offset: number): void {
    const list = [...this.value()];
    const target = index + offset;
    if (target < 0 || target >= list.length) return;
    moveItemInArray(list, index, target);
    this.set(list);
  }

  drop(event: CdkDragDrop<unknown>): void {
    if (event.previousIndex === event.currentIndex) return;
    const list = [...this.value()];
    moveItemInArray(list, event.previousIndex, event.currentIndex);
    this.set(list);
  }

  writeValue(value: string[] | null): void {
    this.value.set(value ?? []);
  }

  registerOnChange(fn: (value: string[]) => void): void {
    this.onChange = fn;
  }

  registerOnTouched(fn: () => void): void {
    this.onTouched = fn;
  }

  setDisabledState(disabled: boolean): void {
    this.disabled.set(disabled);
  }

  private set(list: string[]): void {
    this.value.set(list);
    this.onChange(list);
    this.onTouched();
  }
}
