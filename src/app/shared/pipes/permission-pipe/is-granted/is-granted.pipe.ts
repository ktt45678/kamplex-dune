import { Pipe, PipeTransform } from '@angular/core';

import { PermissionPipeService } from '../permission-pipe.service';
import { UserDetails } from '../../../../core/models';
import { UserPermission } from '../../../../core/enums';

@Pipe({
  name: 'isGranted',
  standalone: true
})
export class IsGrantedPipe implements PipeTransform {
  constructor(private permissionPipeService: PermissionPipeService) { }

  transform(user: UserDetails, ...permissions: UserPermission[]): boolean {
    return this.permissionPipeService.isGranted(user, ...permissions);
  }

}
