import { ComponentFixture, TestBed } from '@angular/core/testing';

import { WebSocketSubscriptionComponent } from './web-socket-subscription.component';

describe('WebSocketSubscriptionComponent', () => {
  let component: WebSocketSubscriptionComponent;
  let fixture: ComponentFixture<WebSocketSubscriptionComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [WebSocketSubscriptionComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(WebSocketSubscriptionComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
