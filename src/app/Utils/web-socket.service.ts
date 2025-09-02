import { Injectable } from '@angular/core';
import { BehaviorSubject, Observable, Subject, from, of } from 'rxjs';
import { environment } from '../../Environment/environment';
import * as Stomp from '@stomp/stompjs';
import { Client } from '@stomp/stompjs';
import { catchError, filter, first, switchMap, tap } from 'rxjs/operators';

@Injectable({
  providedIn: 'root'
})
export class WebsocketService {
  private stompClient: Client | null = null;
  private isConnected = false;
  private subscriptions = new Map<string, Stomp.StompSubscription>();
  private pendingSubscriptions = new Set<string>();
  
  private measurementSubject = new BehaviorSubject<any>(null);
  public measurements$ = this.measurementSubject.asObservable();

  private notificationsSubject = new BehaviorSubject<any>(null);
  public notifications$ = this.notificationsSubject.asObservable();

  private connectionStatusSubject = new BehaviorSubject<boolean>(false);
  public connectionStatus$ = this.connectionStatusSubject.asObservable();

  private connectionReadySubject = new Subject<boolean>();
  private connectionReady$ = this.connectionReadySubject.asObservable().pipe(
    filter(ready => ready === true),
    first()
  );

  constructor() {}
  connect(): Observable<boolean> {
    if (this.isConnected && this.stompClient?.connected) {
      return of(true);
    }

    if (this.stompClient && !this.stompClient.connected) {
      return this.connectionReady$;
    }

    
    this.stompClient = new Stomp.Client({
      brokerURL: `ws://${environment.apiUrl.replace(/^https?:\/\//, '')}/dataHubWebSocket`,
      connectHeaders: {},
    });
    
    this.stompClient.onConnect = (frame) => {
      this.isConnected = true;
      this.connectionStatusSubject.next(true);
      this.connectionReadySubject.next(true);
      
      this.processPendingSubscriptions();
      
      this.subscribeToNotifications();
    };

    this.stompClient.onStompError = (frame) => {
      this.isConnected = false;
      this.connectionStatusSubject.next(false);
      this.connectionReadySubject.next(false);
    };
    
    this.stompClient.onWebSocketClose = () => {
      if (this.isConnected) {
        this.isConnected = false;
        this.connectionStatusSubject.next(false);
      }
    };

    try {
      this.stompClient.activate();
    } catch (error) {
      this.connectionReadySubject.next(false);
      return of(false);
    }

    return this.connectionReady$;
  }

  private processPendingSubscriptions(): void {
    if (!this.stompClient || !this.isConnected) {
      return;
    }

    this.pendingSubscriptions.forEach(serial => {
      const topic = `/topic/measurementAlert/${serial}`;
      this.createSubscription(topic, this.measurementSubject);
      this.pendingSubscriptions.delete(serial);
    });
  }

  private subscribeToNotifications(): void {
    if (!this.stompClient || !this.isConnected) {
      return;
    }

    const topic = '/topic/measurementAlert/notifications';
    this.createSubscription(topic, this.notificationsSubject);
  }

  private createSubscription(topic: string, subject: BehaviorSubject<any>): void {
    if (this.subscriptions.has(topic)) {
      return;
    }
  
    try {
      const subscription = this.stompClient!.subscribe(topic, (message) => {
        if (message.body) {
          try {
            console.log('Mensaje recibido:', message.body);
            const parsedMessage = JSON.parse(message.body);
            console.log('Datos parseados:', parsedMessage);
  
            if (parsedMessage.data) {
              try {
                const parsedData = JSON.parse(parsedMessage.data);
                console.log('Datos dentro de "data":', parsedData);
                parsedMessage.data = parsedData;
              } catch (error) {
                console.error('Error al parsear el campo "data":', error);
              }
            }
  
            subject.next(parsedMessage);
          } catch (error) {
            console.error('Error al parsear JSON:', error);
          }
        }
      });
  
      this.subscriptions.set(topic, subscription);
    } catch (error) {
      console.error('Error al crear la suscripción:', error); 
    }
  }
  
  

  
  subscribeToMeasurements(serial: string): Observable<boolean> {
    if (!serial) {
      return of(false);
    }

    const topic = `/topic/measurementAlert/${serial}`;
    
    if (this.subscriptions.has(topic)) {
      return of(true);
    }
    
    this.pendingSubscriptions.add(serial);
    
    return this.connect().pipe(
      switchMap(connected => {
        if (connected) {
          try {
            this.createSubscription(topic, this.measurementSubject);
            return of(true);
          } catch (error) {
            return of(false);
          }
        } else {
          return of(false);
        }
      }),
      catchError(error => {
        return of(false);
      })
    );
  }
  

  unsubscribeFromMeasurements(serial: string): void {
    const topic = `/topic/measurementAlert/${serial}`;
    
    this.pendingSubscriptions.delete(serial);
    
    const subscription = this.subscriptions.get(topic);
    if (subscription) {
      try {
        subscription.unsubscribe();
        this.subscriptions.delete(topic);
      } catch (error) {
      }
    }
  }
  
  disconnect(): void {
    if (this.stompClient) {
      this.subscriptions.forEach((subscription, topic) => {
        try {
          subscription.unsubscribe();
        } catch (error) {
        }
      });
      this.subscriptions.clear();
      this.pendingSubscriptions.clear();
      
      try {
        this.stompClient.deactivate();
        this.isConnected = false;
        this.connectionStatusSubject.next(false);
      } catch (error) {
      }
    }
  }

  sendMessage(destination: string, message: any): Observable<boolean> {
    return this.connect().pipe(
      switchMap(connected => {
        if (connected && this.stompClient) {
          try {
            this.stompClient.publish({
              destination: destination,
              body: JSON.stringify(message)
            });
            return of(true);
          } catch (error) {
            return of(false);
          }
        } else {
          return of(false);
        }
      })
    );
  }

  isWebSocketConnected(): boolean {
    return this.isConnected && (this.stompClient?.connected || false);
  }
}