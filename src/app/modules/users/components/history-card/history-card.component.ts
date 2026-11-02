import { ChangeDetectionStrategy, ChangeDetectorRef, Component, EventEmitter, Input, OnInit, Output } from '@angular/core';
import { NgClass } from '@angular/common';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { Button } from 'ashen-ui/button';
import { ProgressBar } from 'ashen-ui/progress-bar';
import { LazyLoadImageModule } from 'ng-lazyload-image';
import { TranslocoDirective } from '@jsverse/transloco';
import { takeUntil } from 'rxjs';

import { HistoryGroupable, Media, UserDetails } from '../../../../core/models';
import { AuthService, DestroyService } from '../../../../core/services';
import { isHistoryYearGroup } from '../../../../core/utils';
import { ThumbhashUrlPipe } from '../../../../shared/pipes/placeholder-pipe/thumbhash-url/thumbhash-url.pipe';
import { MenuItemDirective } from '../../../../shared/directives/cdk-menu-custom/menu-item/menu-item.directive';
import { MenuDirective } from '../../../../shared/directives/cdk-menu-custom/menu/menu.directive';
import { MenuTriggerDirective } from '../../../../shared/directives/cdk-menu-custom/menu-trigger/menu-trigger.directive';
import { ContextMenuTriggerDirective } from '../../../../shared/directives/cdk-menu-custom/context-menu-trigger/context-menu-trigger.directive';

@Component({
  standalone: true,
  selector: 'app-history-card [history]',
  templateUrl: './history-card.component.html',
  styleUrls: ['./history-card.component.scss'],
  imports: [TranslocoDirective, ContextMenuTriggerDirective, RouterLink, LazyLoadImageModule, ProgressBar, Button, MenuTriggerDirective, MenuDirective, MenuItemDirective, NgClass, ThumbhashUrlPipe],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class HistoryCardComponent implements OnInit {
  @Input() history!: HistoryGroupable;
  @Output() onAddToPlaylist = new EventEmitter<Media>();
  @Output() onPauseAndUnpause = new EventEmitter<{ history: HistoryGroupable, originalEvent: MouseEvent }>();
  @Output() onDelete = new EventEmitter<HistoryGroupable>();
  @Output() onDeleteDay = new EventEmitter<HistoryGroupable>();
  userId: string | null = null;
  currentUser!: UserDetails | null;
  menuOpen = false;
  isYearGroup = isHistoryYearGroup;

  constructor(public ref: ChangeDetectorRef, private route: ActivatedRoute,
    private authService: AuthService, private destroyService: DestroyService) { }

  ngOnInit(): void {
    this.route.parent?.paramMap.pipe(takeUntil(this.destroyService)).subscribe(params => {
      this.userId = params.get('id');
      this.ref.markForCheck();
    });
    this.authService.currentUser$.pipe(takeUntil(this.destroyService)).subscribe(user => {
      this.currentUser = user;
      this.ref.markForCheck();
    });
  }
}
