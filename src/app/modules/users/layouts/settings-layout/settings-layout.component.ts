import { ChangeDetectionStrategy, ChangeDetectorRef, Component, OnInit } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { TabLink, TabNav } from 'ashen-ui/tab-nav';
import { BreakpointObserver } from '@angular/cdk/layout';
import { TranslocoDirective } from '@jsverse/transloco';
import { takeUntil } from 'rxjs';

import { DestroyService } from '../../../../core/services';
import { MenuItemDirective } from '../../../../shared/directives/cdk-menu-custom/menu-item/menu-item.directive';
import { MenuDirective } from '../../../../shared/directives/cdk-menu-custom/menu/menu.directive';

@Component({
  standalone: true,
  selector: 'app-settings-layout',
  templateUrl: './settings-layout.component.html',
  styleUrls: ['./settings-layout.component.scss'],
  imports: [TranslocoDirective, RouterLink, RouterLinkActive, RouterOutlet, TabNav, TabLink, MenuDirective, MenuItemDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [DestroyService]
})
export class SettingsLayoutComponent implements OnInit {
  mobileMenu: boolean = false;

  constructor(private ref: ChangeDetectorRef,
    private breakpointObserver: BreakpointObserver, private destroyService: DestroyService) { }

  ngOnInit(): void {
    this.breakpointObserver.observe('(min-width: 768px)').pipe(takeUntil(this.destroyService)).subscribe(state => {
      this.mobileMenu = !state.matches;
      this.ref.markForCheck();
    });
  }
}
