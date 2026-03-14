import { ChangeDetectionStrategy, ChangeDetectorRef, Component, ElementRef, Input, OnChanges, OnInit, SimpleChanges } from '@angular/core';
import { NgClass, NgFor, NgIf, NgTemplateOutlet } from '@angular/common';
import { Directionality } from '@angular/cdk/bidi';
import { CdkStepper } from '@angular/cdk/stepper';

@Component({
  selector: 'app-stepper',
  templateUrl: './stepper.component.html',
  styleUrls: ['./stepper.component.scss'],
  imports: [NgClass, NgFor, NgIf, NgTemplateOutlet],
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [{ provide: CdkStepper, useExisting: StepperComponent }],
  standalone: true
})
export class StepperComponent extends CdkStepper implements OnInit {
  @Input() activeClass = 'tw-bg-black tw-text-white';
  @Input() headerStyleClass = 'tw-mb-2';

  constructor(private dir: Directionality, private ref: ChangeDetectorRef, private elementRef: ElementRef<HTMLElement>) {
    super(dir, ref, elementRef);
  }

  ngOnInit(): void {
  }

  selectTab(index: number) {
    if (this.selected && !this.selected.completed && !this.selected.optional && this.linear) return;
    this.selectedIndex = index;
  }

}
