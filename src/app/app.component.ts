import { ChangeDetectionStrategy, Component, inject, OnInit } from '@angular/core';
import { DOCUMENT, ViewportScroller } from '@angular/common';
import { ActivatedRoute, Event, NavigationEnd, Router, RouterOutlet, Scroll } from '@angular/router';
import { Toast } from 'ashen-ui/toast';
import { TranslocoService } from '@jsverse/transloco';
import { EMPTY, filter, first, map, pairwise, switchMap } from 'rxjs';

import { RouterLoaderComponent } from './shared/components/router-loader';
import { SeoService } from './core/services';

@Component({
  standalone: true,
  selector: 'app-root',
  templateUrl: './app.component.html',
  styleUrls: ['./app.component.scss'],
  imports: [RouterOutlet, Toast, RouterLoaderComponent],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class AppComponent implements OnInit {
  private readonly restoreTimeoutMs = 3000;

  private readonly document = inject(DOCUMENT);

  constructor(private router: Router, private seoService: SeoService, private viewportScroller: ViewportScroller,
    private translocoService: TranslocoService) { }

  ngOnInit(): void {
    // Disable automatic scroll restoration to avoid race conditions
    this.viewportScroller.setHistoryScrollRestoration('manual');
    this.handleScrollOnNavigation();
    this.handlePageSeo();
  }

  private handleScrollOnNavigation(): void {
    type ScrollNavigationEnd = Scroll & { routerEvent: NavigationEnd };
    this.router.events.pipe(
      filter((e: Event): e is ScrollNavigationEnd => e instanceof Scroll && e.routerEvent instanceof NavigationEnd),
      pairwise()
    ).subscribe((e: ScrollNavigationEnd[]) => {
      const previous = e[0];
      const current = e[1];
      if (current.position) {
        // Backward navigation
        this.restorePosition(current.position);
      } else if (current.anchor) {
        // Anchor navigation
        this.viewportScroller.scrollToAnchor(current.anchor);
      } else {
        let route: ActivatedRoute = this.router.routerState.root;
        while (route.firstChild && !route.snapshot.data['applyToChildren'])
          route = route.firstChild;
        if (route.snapshot.data['keepScrollPosition'] === true)
          return;
        // Check if routes match, or if it is only a query param change
        if (this.getBaseRoute(previous.routerEvent.urlAfterRedirects) !== this.getBaseRoute(current.routerEvent.urlAfterRedirects)) {
          // Routes don't match, this is actual forward navigation
          // Default behavior: scroll to top
          this.viewportScroller.scrollToPosition([0, 0]);
        }
      }
    });
  }

  private restorePosition(position: [number, number]): void {
    // Wait until the page with data loading is fully loaded
    const view = this.document.defaultView;
    const reached = () => Math.abs((view?.scrollY ?? 0) - position[1]) < 2;
    this.viewportScroller.scrollToPosition(position);
    if (!view || reached()) return;
    const userInput = ['wheel', 'touchstart', 'keydown', 'mousedown'];
    const observer = new ResizeObserver(() => {
      this.viewportScroller.scrollToPosition(position);
      reached() && stop();
    });
    const timer = setTimeout(() => stop(), this.restoreTimeoutMs);
    const stop = () => {
      observer.disconnect();
      clearTimeout(timer);
      userInput.forEach(type => view.removeEventListener(type, stop));
    };
    userInput.forEach(type => view.addEventListener(type, stop, { passive: true }));
    observer.observe(this.document.body);
  }

  private handlePageSeo(): void {
    this.router.events.pipe(
      filter((e: Event): e is NavigationEnd => e instanceof NavigationEnd),
      map(e => {
        let route: ActivatedRoute = this.router.routerState.root;
        while (route.firstChild && !route.snapshot.data['applyToChildren'])
          route = route.firstChild;
        const noindex = route.snapshot.pathFromRoot.some(r => r.data['noindex']);
        return { url: e.urlAfterRedirects, data: route.snapshot.data, noindex };
      }),
      switchMap(({ url, data, noindex }) => {
        if (this.seoService.restore(url))
          return EMPTY;
        if (data['disableTitleStrategy']) {
          this.seoService.clear();
          return EMPTY;
        }
        const keys = [`seo.${data['description'] || 'description'}`];
        if (data['title'] && !data['siteTitle'])
          keys.push(`pageTitles.${data['title']}`);
        return this.translocoService.selectTranslate<string[]>(keys).pipe(
          first(),
          map(([description, title]) => ({ title, description, noindex }))
        );
      })
    ).subscribe(seo => this.seoService.set(seo));
  }

  private getBaseRoute(url: string): string {
    // return url without query params
    return url.split('?')[0];
  }
}
