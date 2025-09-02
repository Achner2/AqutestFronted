import { Component, OnInit, OnDestroy } from '@angular/core';
import { TableResponseService } from '../../../Services/tableResponse/table-response.service';
import { Router } from '@angular/router';
import { MeasurementResponse, Measurement, MeasurementFilter } from '../../../interfaces/MeasurementResponse';
import { Subscription, switchMap, filter } from 'rxjs';
import { WebsocketService } from '../../../Utils/web-socket.service';
@Component({
  selector: 'app-notification',
  templateUrl: './notification.component.html',
  styleUrls: ['./notification.component.css']
})
export class NotificationComponent implements OnInit, OnDestroy {
  isPopoverOpen = false;
  alertCount = 0; 
  lastAlertTime: string = '';
  notifications: { icon: string; message: string; time: string, color: string }[] = [];
  private subscription!: Subscription;

  constructor(
    private tableService: TableResponseService,
    private router: Router,
    private websocketService: WebsocketService
  ) {}

  ngOnInit(): void {
    const defaultFilters: MeasurementFilter = {
      serialEquipment: null,
      dateMeasurementComponentStart: null,
      dateMeasurementComponentEnd: null,
      alertCode: null,
      measurementValueStart: null,
      measurementValueEnd: null,
      directionComponent: null,
      channelComponent: null,
      includeAllAlerts: true,
      excludeAlertCode00: true 
    };

    this.websocketService.connect();

    this.subscription = this.websocketService.notifications$.pipe(
      filter(data => !!data),
      switchMap(() => this.tableService.getTableHistoryByFilters(0, 10, defaultFilters))
    ).subscribe(response => {
      if (response.success && response.data?.content) {
        this.processAlerts(response.data.content);
      }
    });
  }

  processAlerts(measurements: Measurement[]): void {
    const alerts = measurements.filter(m => m.alertName && m.alertName !== 'Normal');
    this.alertCount = alerts.length;
    
    if (alerts.length > 0) {
      const sortedAlerts = [...alerts].sort((a, b) => 
        new Date(b.dateReception).getTime() - new Date(a.dateReception).getTime()
      );
      this.lastAlertTime = new Date(sortedAlerts[0].dateReception).toLocaleTimeString();
    }
    
    this.notifications = alerts.map(m => ({
      icon: m.alertIcon || '⏰',
      message: `Alerta: ${m.variableName} - ${m.alertName} (${m.measurementValue} ${m.variableUnits})`,
      time: new Date(m.dateReception).toLocaleTimeString(),
      color: m.alertColorHex || '#FF0000'
    }));
  }

  togglePopover(): void {
    this.isPopoverOpen = !this.isPopoverOpen;
  }

  clearNotification(index: number): void {
    this.notifications.splice(index, 1);
    this.alertCount = this.notifications.length;
  }

  clearAllNotifications(): void {
    this.notifications = [];
    this.alertCount = 0;
  }

  navigateToAlertsPage(): void {
    this.router.navigate(['/alerts']);
    this.isPopoverOpen = false;
  }

  ngOnDestroy(): void {
    if (this.subscription) {
      this.subscription.unsubscribe();
    }
  }
}
