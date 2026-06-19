import { ComponentFixture, TestBed } from '@angular/core/testing';

import { SubtitleOptionColorMenuComponent } from './subtitle-option-color-menu.component';

describe('SubtitleOptionColorMenuComponent', () => {
  let component: SubtitleOptionColorMenuComponent;
  let fixture: ComponentFixture<SubtitleOptionColorMenuComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [SubtitleOptionColorMenuComponent]
    }).compileComponents();

    fixture = TestBed.createComponent(SubtitleOptionColorMenuComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
