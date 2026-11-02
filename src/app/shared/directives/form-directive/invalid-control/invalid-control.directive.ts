import { Directive, Input } from '@angular/core';
import { FormControl, FormGroup } from '@angular/forms';

@Directive({
    selector: '[invalidControl]',
    host: {
        'class': 'transition-opacity duration-200 before:content-invisible',
        '[class]': '(invalidControl.dirty || invalidControl.touched) && invalidControl.invalid ? "opacity-100" : "opacity-0"'
    },
    standalone: true
})
export class InvalidControlDirective {
  @Input() invalidControl!: FormControl | FormGroup;

  constructor() { }
}
