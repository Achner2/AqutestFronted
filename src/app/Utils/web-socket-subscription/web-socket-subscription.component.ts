import { Component, OnInit, OnDestroy, Input, OnChanges, SimpleChanges } from '@angular/core';
import { WebsocketService } from '../../Utils/web-socket.service';
import { Subscription } from 'rxjs';

@Component({
  selector: 'app-web-socket-subscription',
  templateUrl: './web-socket-subscription.component.html',
  styleUrl: './web-socket-subscription.component.css'
})
export class WebSocketSubscriptionComponent implements OnInit, OnChanges, OnDestroy {
  @Input() serial: string = '';
  
  showNotification = false;
  notificationMessage = '';
  private connectionSubscription?: Subscription;
  private measurementSubscription?: Subscription;
  private hideTimeout?: any;
  
  constructor(private websocketService: WebsocketService) {}
  
  ngOnInit(): void {
    this.connectionSubscription = this.websocketService.connectionStatus$.subscribe(
      isConnected => {
        if (isConnected) {
          this.showSuccessNotification('Conexión WebSocket establecida');
        } else {
         }
      }
    );
    
    if (this.serial) {
      this.subscribeToSerial();
    }
  }
  
  ngOnChanges(changes: SimpleChanges): void {
    if (changes['serial'] && this.serial) {
      this.unsubscribeFromSerial();
      this.subscribeToSerial();
    }
  }
  
  private subscribeToSerial(): void {
    if (!this.serial) return;
    
    this.websocketService.subscribeToMeasurements(this.serial).subscribe(
      success => {
        if (success) {
          this.showSuccessNotification(`Suscrito al tópico: ${this.serial}`);
          
          this.measurementSubscription = this.websocketService.measurements$.subscribe(
            data => {
              if (data) {
              }
            }
          );
        } else {
         }
      }
    );
  }
  
  private unsubscribeFromSerial(): void {
    if (this.serial) {
      this.websocketService.unsubscribeFromMeasurements(this.serial);
    }
    
    if (this.measurementSubscription) {
      this.measurementSubscription.unsubscribe();
      this.measurementSubscription = undefined;
    }
  }
  
  private showSuccessNotification(message: string): void {
    this.notificationMessage = message;
    this.showNotification = true;
    
    this.hideTimeout = setTimeout(() => {
      this.hideNotification();
    }, 3000);
  }
  
  
  
  hideNotification(): void {
    this.showNotification = false;
    if (this.hideTimeout) {
      clearTimeout(this.hideTimeout);
    }
  }
  
  ngOnDestroy(): void {
    this.unsubscribeFromSerial();
    
    if (this.connectionSubscription) {
      this.connectionSubscription.unsubscribe();
    }
    
    if (this.hideTimeout) {
      clearTimeout(this.hideTimeout);
    }
  }
}