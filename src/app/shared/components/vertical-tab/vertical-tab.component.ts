import { Component, ChangeDetectionStrategy, ContentChildren, QueryList, AfterContentInit, Input, Output, EventEmitter } from '@angular/core';
import { NgClass, NgTemplateOutlet } from '@angular/common';
import { TabLink, TabNav } from 'ashen-ui/tab-nav';
import { animate, style, transition, trigger } from '@angular/animations';

import { VerticalTabChange } from '../../../core/interfaces/events';
import { PanelToastDirective } from './panel-toast.directive';
import { TabPanelDirective } from './tab-panel.directive';

@Component({
  standalone: true,
  selector: 'app-vertical-tab',
  templateUrl: './vertical-tab.component.html',
  imports: [NgClass, NgTemplateOutlet, TabNav, TabLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  animations: [
    trigger('tabPanelToast', [
      transition(':enter', [
        style({ transform: 'translateY(100%)', opacity: 0 }),
        animate('200ms ease-in-out', style({ transform: 'translateY(0)', opacity: 1 }))
      ]),
      transition(':leave', [
        style({ transform: 'translateY(0)', opacity: 1 }),
        animate('200ms ease-in-out', style({ transform: 'translateY(100%)', opacity: 0 }))
      ])
    ])
  ]
})
export class VerticalTabComponent implements AfterContentInit {
  @Input() contentStyleClass: string = '';
  @Input() panelStyleClass: string = '';
  @Input() width: string = '100vw';
  @Input() height: string = '100vh';
  @Input() menuWidth: string = '15rem';
  @Input() menuSpacingX: string = '4rem';
  @Input() menuSpacingY: string = '2rem';
  @Input() fullContentWidth: boolean = false;
  @Output() tabChange = new EventEmitter<VerticalTabChange>();
  @ContentChildren(TabPanelDirective) tabs!: QueryList<TabPanelDirective>;
  @ContentChildren(PanelToastDirective) toasts!: QueryList<PanelToastDirective>;

  selectedTabId?: number | string;
  selectedTabIndex?: number;

  ngAfterContentInit(): void {
    this.initTabs();
  }

  initTabs(): void {
    this.tabs.forEach((tab, index) => {
      if (!tab.id) tab.id = `idx-${index}`;
    });
    if (this.tabs.first) {
      this.selectTab(0, this.tabs.first.id);
    }
  }
  selectTab(index: number, id?: number | string): void {
    if (id) this.tabChange.emit({ previous: this.selectedTabId, current: id });

    this.selectedTabIndex = index;
    this.selectedTabId = id;
  }
  selectTabIndex(index: number): void {
    const tab = this.tabs.get(index);
    if (tab) this.selectTab(index, tab.id);

  }
}
