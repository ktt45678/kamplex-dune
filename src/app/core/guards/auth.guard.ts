import { Injectable } from '@angular/core';
import { ActivatedRouteSnapshot, Router, RouterStateSnapshot, UrlTree } from '@angular/router';
import { Observable } from 'rxjs';

import { AuthService } from '../services';
import { UserPermission } from '../enums';
import { hasGrantedPermission } from '../utils';

@Injectable()
export class AuthGuard {
  constructor(private router: Router, private authService: AuthService) { }

  canActivate(
    route: ActivatedRouteSnapshot,
    state: RouterStateSnapshot): Observable<boolean | UrlTree> | Promise<boolean | UrlTree> | boolean | UrlTree {
    const user = this.authService.currentUser;
    // Not logged in so redirect to login page with the return url
    if (!user) {
      this.router.navigate(['/sign-in'], { queryParams: { continue: state.url } });
      return false;
    }
    if (route.data['ownerOnly']) return !!user.owner;
    const allowedPerms = <UserPermission[] | undefined>route.data['withPermissions'];
    if (!allowedPerms?.length) return true;
    return hasGrantedPermission(user, ...allowedPerms);
  }

}
