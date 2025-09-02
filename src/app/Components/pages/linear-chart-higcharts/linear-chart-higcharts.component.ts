import {
  Component,
  AfterViewInit,
  ElementRef,
  ViewChild,
  Input,
  OnChanges,
  SimpleChanges,
  OnInit,
  OnDestroy
} from '@angular/core';

import * as Highcharts from 'highcharts/highstock';
import { GraphicTableService } from '../../../Services/metricService/graphic-table.service';
import { Measurement } from '../../../interfaces/table-graphic';
import { WebsocketService } from '../../../Utils/web-socket.service';
import { Subscription } from 'rxjs';

@Component({
  selector: 'app-linear-chart-higcharts',
  templateUrl: './linear-chart-higcharts.component.html',
  styleUrls: ['./linear-chart-higcharts.component.css']
})
export class LinearChartHigchartsComponent implements AfterViewInit, OnChanges, OnInit, OnDestroy {
  @ViewChild('chartContainer', { static: true }) chartContainer!: ElementRef;

  @Input() deviceSerial!: string;
  @Input() componentAddress!: number;
  @Input() componentChannel!: number;
  @Input() componentsNumber!: number; 
  private contadorMeasurements: number = 0;


  
  localData: [number, number][] = [];
  private websocketSubscription: Subscription | null = null;

  chart!: Highcharts.StockChart;
  customColor = '#66BB6A';

  constructor(
    private graphicTableService: GraphicTableService,
    private websocketService: WebsocketService
  ) {}

  ngOnInit(): void {
    // Conectar al WebSocket si no está conectado ya
    if (!this.websocketService.isWebSocketConnected()) {
      this.websocketService.connect();
    }
    
    // Suscribirse a las actualizaciones de mediciones
    this.websocketSubscription = this.websocketService.measurements$.subscribe(data => {
      if (data != null) {
        this.contadorMeasurements++;
        if(this.contadorMeasurements == this.componentsNumber){
          this.loadRealData();
         this.contadorMeasurements = 0;
        }

      }
    });
  }

  ngAfterViewInit(): void {
    this.initChart();
    if (this.deviceSerial && this.componentAddress != null && this.componentChannel != null) {
      this.loadRealData();
    }
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (
      (changes['deviceSerial'] || changes['componentAddress'] || changes['componentChannel']) &&
      this.chart
    ) {
      this.loadRealData();
    }
  }
  
  ngOnDestroy(): void {
    // Cancelar la suscripción para evitar memory leaks
    if (this.websocketSubscription) {
      this.websocketSubscription.unsubscribe();
    }
  }
  
  // Agrega un nuevo punto de datos al gráfico
  private addNewDataPoint(data: any): void {
    if (!this.chart || !this.chart.series || !this.chart.series[0]) {
      console.warn('El gráfico no está inicializado para agregar datos');
      return;
    }

    const timestamp = new Date(data.timestamp).getTime();
    const value = data.measurementValue;
    
    // Agregar el punto al array de datos local
    this.localData.push([timestamp, value]);
    
    // Mantener el array ordenado por tiempo
    this.localData.sort((a, b) => a[0] - b[0]);
    
    // Actualizar la serie del gráfico con el nuevo punto
    this.chart.series[0].addPoint([timestamp, value], true, this.localData.length > 100);
  }

  initChart(): void {
    this.chart = Highcharts.stockChart(this.chartContainer.nativeElement, {
      navigator: { enabled: true },
      credits: { enabled: false },
      scrollbar: { enabled: true },
      xAxis: { overscroll: 40 },
      series: [
        {
          name: 'Custom Data',
          data: [],
          type: 'areaspline',
          threshold: null,
          tooltip: { valueDecimals: 2 },
          fillColor: {
            linearGradient: { x1: 0, y1: 0, x2: 0, y2: 1 },
            stops: [
              [0, this.customColor],
              [
                1,
                (Highcharts as any)
                  .color(this.customColor)
                  .setOpacity(0)
                  .get('rgba')
              ]
            ]
          },
          color: this.customColor,
          lastPrice: {
            enabled: true,
            color: 'transparent',
            label: {
              enabled: true,
              backgroundColor: '#ffffff',
              borderColor: '#bee78d',
              borderWidth: 1,
              style: { color: '#000000' }
            }
          }
        }
      ]
    });
  }

  loadRealData(): void {
    if (!this.deviceSerial || this.componentAddress == null || this.componentChannel == null) return;
  
    this.graphicTableService
      .getTableHistoryBySerialAndComponent(this.deviceSerial, this.componentAddress, this.componentChannel)
      .subscribe({
        next: (response) => {
          const measurements = response.data.content;
          console.log('Mediciones recibidas:', measurements);
  
          this.localData = measurements.map((m: Measurement) => {
            const date = new Date(m.dateMeasurementComponent);
            const timestamp = Date.UTC(
              date.getUTCFullYear(),
              date.getUTCMonth(),
              date.getUTCDate(),
              date.getUTCHours(),
              date.getUTCMinutes(),
              date.getUTCSeconds()
            );            
            return [timestamp, m.measurementValue];
          });
  
          this.localData.sort((a, b) => a[0] - b[0]);
  
          this.chart.series[0].setData(this.localData, true, false, false);
        },
        error: (err) => {
          console.error('❌ Error al cargar los datos del backend:', err);
        }
      });
  }
  

  updateColor(newColor: string): void {
    this.customColor = newColor;
    this.chart.series[0].update(
      {
        type: 'areaspline',
        color: this.customColor,
        fillColor: {
          linearGradient: { x1: 0, y1: 0, x2: 0, y2: 1 },
          stops: [
            [0, this.customColor],
            [
              1,
              (Highcharts as any)
                .color(this.customColor)
                .setOpacity(0)
                .get('rgba')
            ]
          ]
        }
      },
      true
    );
  }
}