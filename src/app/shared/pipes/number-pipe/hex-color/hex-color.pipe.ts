import { Pipe, PipeTransform } from '@angular/core';

import { toHexColor } from '../../../../core/utils';

@Pipe({
    name: 'hexColor',
    standalone: true
})
export class HexColorPipe implements PipeTransform {

  transform(value: number): string | null {
    return toHexColor(value);
  }

}
