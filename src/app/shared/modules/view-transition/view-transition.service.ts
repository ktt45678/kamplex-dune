import { afterNextRender, DOCUMENT, inject, Injectable, Injector } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationCancel, NavigationEnd, NavigationError, NavigationSkipped, Router, RouterStateSnapshot } from '@angular/router';
import { filter, fromEvent, take } from 'rxjs';

@Injectable({ providedIn: 'root' })
export class ViewTransitionService {
  private readonly document = inject(DOCUMENT);
  private readonly router = inject(Router);
  private readonly injector = inject(Injector);
  private lastNavigationId: number | null = null;
  private browserAnimatedHistory = false;

  constructor() {
    fromEvent<PopStateEvent>(window, 'popstate').pipe(takeUntilDestroyed()).subscribe(event => {
      this.browserAnimatedHistory = !!(event as PopStateEvent & { hasUAVisualTransition?: boolean }).hasUAVisualTransition;
    });
  }

  /**
  * Runs in a route guard for routes with `data: { viewTransition: true }`. The returned promise settles
  * once the browser has captured the old page, and the router swaps the page afterwards.
  * Keep these routes free of resolvers and loadComponent: the old page stays frozen until the route is ready
  */
  start(state: RouterStateSnapshot): Promise<boolean> | boolean {
    const navigation = this.router.currentNavigation();
    if (!navigation || navigation.id === this.lastNavigationId)
      return true;
    this.lastNavigationId = navigation.id;
    if (!this.document.startViewTransition || !this.router.navigated)
      return true;
    if (navigation.trigger === 'popstate' && this.browserAnimatedHistory)
      return true;
    if (!this.targetData(state)['viewTransition'])
      return true;
    // Listen before the browser runs the callback, a replaced navigation can end before that
    const settled = this.navigationSettled(navigation.id);
    return new Promise<boolean>(resolve => {
      const transition = this.document.startViewTransition(() => {
        resolve(true);
        return settled;
      });
      // A transition replaced by a newer one is skipped and rejects these promises
      transition.ready.catch(() => { });
      transition.finished.catch(() => { });
    });
  }

  private navigationSettled(navigationId: number): Promise<void> {
    return new Promise(resolve => {
      this.router.events.pipe(
        filter(event => (event instanceof NavigationEnd || event instanceof NavigationCancel
          || event instanceof NavigationError || event instanceof NavigationSkipped) && event.id === navigationId),
        take(1)
      ).subscribe(() => afterNextRender({ read: () => setTimeout(resolve) }, { injector: this.injector }));
    });
  }

  private targetData(state: RouterStateSnapshot): Record<string, unknown> {
    let route = state.root;
    while (route.firstChild) route = route.firstChild;
    return route.data;
  }
}
