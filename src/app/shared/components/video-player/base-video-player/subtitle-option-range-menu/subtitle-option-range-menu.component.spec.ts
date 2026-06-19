import { ComponentFixture, TestBed } from '@angular/core/testing';

import { SubtitleOptionRangeMenuComponent } from './subtitle-option-range-menu.component';

describe('SubtitleOptionRangeMenuComponent', () => {
  let component: SubtitleOptionRangeMenuComponent;
  let fixture: ComponentFixture<SubtitleOptionRangeMenuComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [SubtitleOptionRangeMenuComponent]
    }).compileComponents();

    fixture = TestBed.createComponent(SubtitleOptionRangeMenuComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
