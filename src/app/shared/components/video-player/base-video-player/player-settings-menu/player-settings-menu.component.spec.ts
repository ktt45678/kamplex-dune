import { ComponentFixture, TestBed } from '@angular/core/testing';

import { PlayerSettingsMenuComponent } from './player-settings-menu.component';

describe('PlayerSettingsMenuComponent', () => {
  let component: PlayerSettingsMenuComponent;
  let fixture: ComponentFixture<PlayerSettingsMenuComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [PlayerSettingsMenuComponent]
    }).compileComponents();

    fixture = TestBed.createComponent(PlayerSettingsMenuComponent);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('t', (key: string) => key);
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
