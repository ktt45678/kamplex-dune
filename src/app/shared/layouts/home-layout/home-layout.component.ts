import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRouteSnapshot, NavigationEnd, Router, RouterOutlet } from '@angular/router';
import { filter, map } from 'rxjs';

import { HomeFooterComponent } from '../../components/home-footer';
import { HomeHeaderComponent } from '../../components/home-header';

@Component({
  standalone: true,
  selector: 'app-home-layout',
  templateUrl: './home-layout.component.html',
  styleUrl: './home-layout.component.scss',
  imports: [HomeHeaderComponent, RouterOutlet, HomeFooterComponent],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class HomeLayoutComponent {
  private readonly router = inject(Router);

  readonly navbarSpacing = toSignal(this.router.events.pipe(
    filter(event => event instanceof NavigationEnd),
    map(() => this.readNavbarSpacing())
  ), { initialValue: this.readNavbarSpacing() });

  private readNavbarSpacing(): boolean {
    let route: ActivatedRouteSnapshot | null = this.router.routerState.snapshot.root;
    while (route?.firstChild && !route.data['applyToChildren'])
      route = route.firstChild;
    return route?.data['fixedNavbarSpacing'] ?? true;
  }
}
