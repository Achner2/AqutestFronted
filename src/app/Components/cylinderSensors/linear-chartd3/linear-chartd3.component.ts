import { Component, Input, OnChanges, SimpleChanges, ElementRef, AfterViewInit, HostListener, ChangeDetectorRef } from '@angular/core';
import * as d3 from 'd3';
import { MeasurementService } from '../../../Services/metricService/measurement.service';
import { WebsocketService } from '../../../Utils/web-socket.service';
import { Subscription } from 'rxjs';

@Component({
  selector: 'app-linear-chartd3',
  templateUrl: './linear-chartd3.component.html',
  styleUrls: ['./linear-chartd3.component.css']
})
export class LinearChartd3Component implements OnChanges, AfterViewInit {
  @Input() sensorType: string = 'ph';
  @Input() serialNumber: string = '';
  @Input() componentAddres!: number;
  @Input() componentChanne!: number;
  @Input() sensorTyp!: string;
  @Input() componentsNumber!: number;


  isModalOpen = false;

  private svg: any;
  private width: number = 500;
  private height: number = 100;
  private barHeight: number = 50;
  private contadorMeasurements: number = 0;

  public currentValue: number = 0;
  public valorTexto: string = 'Cargando...';
  public lastUpdate: string = this.formatDateLocal(new Date().toISOString());
  public sensorName: string = 'PH'; // Valor por defecto
  public currentStatus: string = '';
  public statusColor: string = '';
  public unit: string = '';
  private websocketSubscription: Subscription | null = null;
  
  // Variables para la notificación
  public showNotification: boolean = false;
  private notificationTimeout: any;

  public data: { measurementValue: number; dateMeasurementComponent: string }[] = [];

  // Valores mínimos y máximos para la escala
  private minValue: number = 0;
  private maxValue: number = 14;

  // Rangos para cada tipo de sensor
  private sensorRanges: { [key: string]: Array<{ minValue: number, maxValue: number, label: string, code: string }> } = {
    'ph': [
      { minValue: 1, maxValue: 5.7, label: 'Muy bajo', code: '#C8E6C9' },
      { minValue: 5.7, maxValue: 6.0, label: 'Bajo', code: '#A5D6A7' },
      { minValue: 6.0, maxValue: 8.5, label: 'Normal', code: '#81C784' },
      { minValue: 8.5, maxValue: 9.0, label: 'Alto', code: '#66BB6A' },
      { minValue: 9.0, maxValue: 14, label: 'Muy Alto', code: '#388E3C' }
    ],
    'turbidez': [
      { minValue: -1, maxValue: 0, label: 'Muy Bajo', code: '#C8E6C9' },
      { minValue: 0, maxValue: 0.1, label: 'Bajo', code: '#A5D6A7' },
      { minValue: 0.1, maxValue: 1.3, label: 'Normal', code: '#81C784' },
      { minValue: 1.3, maxValue: 1.79, label: 'Alto', code: '#66BB6A' },
      { minValue: 1.79, maxValue: 2.00, label: 'Muy Alto', code: '#388E3C' }
    ],
    'temperatura': [
      { minValue: 0, maxValue: 10, label: 'Muy Frío', code: '#C8E6C9' },
      { minValue: 10, maxValue: 20, label: 'Frío', code: '#A5D6A7' },
      { minValue: 20, maxValue: 25, label: 'Normal', code: '#81C784' },
      { minValue: 25, maxValue: 35, label: 'Caliente', code: '#66BB6A' },
      { minValue: 35, maxValue: 100, label: 'Muy Caliente', code: '#388E3C' }
    ],
    'nivel': [
      { minValue: 0, maxValue: 5, label: 'Muy Bajo', code: '#C8E6C9' },
      { minValue: 5, maxValue: 10, label: 'Bajo', code: '#A5D6A7' },
      { minValue: 10, maxValue: 20, label: 'Normal', code: '#81C784' },
      { minValue: 20, maxValue: 25, label: 'Alto', code: '#66BB6A' },
      { minValue: 25, maxValue: 30, label: 'Muy Alto', code: '#388E3C' }
    ],
    'flujo': [
      { minValue: 0, maxValue: 0.5, label: 'Sin Flujo', code: '#C8E6C9' },
      { minValue: 0.5, maxValue: 1, label: 'Con Flujo', code: '#388E3C' }
    ],
    'color': [
      { minValue: -1, maxValue: 0, label: 'M-', code: '#C8E6C9' },
      { minValue: 0, maxValue: 1, label: 'Bajo', code: '#A5D6A7' },
      { minValue: 1, maxValue: 15, label: 'Normal', code: '#81C784' },
      { minValue: 15, maxValue: 18, label: 'Alto', code: '#66BB6A' },
      { minValue: 18, maxValue: 20, label: 'M+', code: '#388E3C' }
    ],
    'cloro': [
      { minValue: 0, maxValue: 0.2, label: 'M-', code: '#C8E6C9' },
      { minValue: 0.2, maxValue: 0.3, label: 'B', code: '#A5D6A7' },
      { minValue: 0.3, maxValue: 2.8, label: 'Normal', code: '#81C784' },
      { minValue: 2.8, maxValue: 3.0, label: 'Alto', code: '#66BB6A' },
      { minValue: 3.0, maxValue: 5, label: 'Muy Alto', code: '#388E3C' }
    ],
    'caudal': [
      { minValue: 0.1, maxValue: 10, label: 'Bajo', code: '#C8E6C9' },
      { minValue: 10, maxValue: 20, label: 'Medio', code: '#81C784' },
      { minValue: 20, maxValue: 30, label: 'Alto', code: '#388E3C' }
    ]
  };


  //Modal funcion
  prepareDataForModal(): void {
  }
  
  
  // Unidades de medida por tipo de sensor
  private sensorUnitMap: { [key: string]: string } = {
    'ph': '',
    'turbidez': 'NTU',
    'temperatura': '°C',
    'nivel': 'cm',
    'flujo': 'L/min',
    'color': 'UPC',
    'cloro': 'mg/L',
    'caudal': 'L/s'
  };

  // Mapeo de tipos de sensores a nombres de variables en la respuesta de la API
  private sensorToVariableMap: { [key: string]: string } = {
    'ph': 'PH',
    'cloro': 'Cloro',
    'temperatura': 'Temperatura',
    'turbidez': 'Turbidez',
    'color': 'Color',
    'flujo': 'Flujo',
    'nivel': 'Nivel',
    'caudal': 'Caudal'
  };

  constructor(
    private el: ElementRef,
    private cdr: ChangeDetectorRef,
    private measurementService: MeasurementService,
    private websocketService: WebsocketService
  ) {}

  ngOnInit() {
    if (!this.websocketService.isWebSocketConnected()) {
      this.websocketService.connect();
    } else {
      console.log('WebSocket ya está conectado');
      this.websocketService.subscribeToMeasurements(this.serialNumber);
    }
  
    this.websocketService.connectionStatus$.subscribe((connected) => {
      if (connected) {
        this.websocketService.subscribeToMeasurements(this.serialNumber);
      }
    });
  
    this.websocketSubscription = this.websocketService.measurements$.subscribe(data => {
      if(data != null){
        this.updateWithWebSocketData(data);
      }
    });
  
    if (this.serialNumber) {
      this.configureSensorDefaults();
      this.loadLatestMeasurement();
    }
  }

  //MODAL 
  openModal() {
    this.isModalOpen = true;
  }
  
  closeModal() {
    this.isModalOpen = false;
  }



  private updateWithWebSocketData(data: any): void {
    this.contadorMeasurements++;
    
    // Activar la notificación
    this.showNotificationBadge();
    
    if(this.contadorMeasurements == this.componentsNumber){
      this.loadLatestMeasurement();
      this.contadorMeasurements = 0;
    }
    console.log('Contador de mediciones:', this.contadorMeasurements);
  }

  // Método para mostrar la notificación
  private showNotificationBadge(): void {
    // Limpiar timeout existente si hay uno
    if (this.notificationTimeout) {
      clearTimeout(this.notificationTimeout);
    }
    
    // Mostrar la notificación
    this.showNotification = true;
    this.cdr.detectChanges();
    
    // Configurar un timeout para ocultar la notificación después de 5 segundos
    this.notificationTimeout = setTimeout(() => {
      this.showNotification = false;
      this.cdr.detectChanges();
    }, 5000);
  }

  ngAfterViewInit() {
    this.configureSensorDefaults();
    this.createGauge();
    this.resize();
  }

  ngOnChanges(changes: SimpleChanges): void {
    // Maneja cambios en serialNumber o sensorType
    if (changes['serialNumber'] || changes['sensorType']) {
      if (this.serialNumber) {
        this.configureSensorDefaults();
        this.loadLatestMeasurement();
      }
    }

    // Maneja cambios en data
    if (changes['data'] && this.data && this.data.length > 0) {
      const validData = this.data.filter(d => d && d.measurementValue !== undefined && d.measurementValue !== null && !isNaN(d.measurementValue));
      
      if (validData.length > 0) {
        const latestMeasurement = validData[0]; 
  
        this.currentValue = latestMeasurement.measurementValue;
        this.lastUpdate = this.formatDateLocal(latestMeasurement.dateMeasurementComponent);
        this.updateStatus();
        this.updateGauge();
      } else {
        console.warn('No se encontraron mediciones válidas.');
      }
      
      this.cdr.detectChanges();
    }
  }

  ngOnDestroy(): void {
    // Cancelar la suscripción para evitar memory leaks
    if (this.websocketSubscription) {
      this.websocketSubscription.unsubscribe();
    }
    
    // Limpiar el timeout de notificación si existe
    if (this.notificationTimeout) {
      clearTimeout(this.notificationTimeout);
    }
  }
  
  private configureSensorDefaults() {
    this.sensorName = this.sensorToVariableMap[this.sensorType] || 'PH';
    this.unit = this.sensorUnitMap[this.sensorType] || '';
    
    // Configurar los valores mínimos y máximos según el tipo de sensor
    if (this.sensorRanges[this.sensorType]) {
      const ranges = this.sensorRanges[this.sensorType];
      // Encuentra el valor mínimo y máximo de todos los rangos
      this.minValue = Math.min(...ranges.map(r => r.minValue));
      this.maxValue = Math.max(...ranges.map(r => r.maxValue));
    } else {
      this.minValue = 0;
      this.maxValue = 100;
    }
  }

  private loadLatestMeasurement() {
    if (!this.serialNumber) {
      console.warn('No se puede cargar medición: número de serie no proporcionado');
      return;
    }
        
    this.measurementService.getLatestMeasurement(this.serialNumber).subscribe({
      next: (response) => {
        if (response.success && response.data && response.data.length > 0) {
          const variableName = this.sensorToVariableMap[this.sensorType];
          const sensorData = response.data.filter(
            measurement => measurement.variableName === variableName
          );
  
          if (sensorData.length > 0) {
            this.data = sensorData.map(measurement => ({
              measurementValue: measurement.measurementValue,
              dateMeasurementComponent: new Date(measurement.dateMeasurementComponent).toISOString()
            }));
  
            this.ngOnChanges({
              data: { currentValue: this.data, previousValue: [], firstChange: true, isFirstChange: () => true }
            });
          } else {
            console.warn(`No se encontraron mediciones para el sensor de ${this.sensorName}.`);
            this.valorTexto = 'Sin datos';
          }
        } else {
          console.warn('No se encontraron mediciones o la respuesta no fue exitosa.');
          this.valorTexto = 'Sin datos';
        }
      },
      error: (error) => {
        console.error('Error al obtener la medición:', error);
        this.valorTexto = 'Error';
      }
    });
  }
  
  // Determina el estado actual basado en el valor de medición
  private updateStatus() {
    const ranges = this.sensorRanges[this.sensorType];
    
    if (ranges) {
      for (const range of ranges) {
        if (this.currentValue >= range.minValue && this.currentValue < range.maxValue) {
          this.currentStatus = range.label;
          this.statusColor = range.code; // Cambiado para usar el color del rango
          return;
        }
      }
    }
    
    // Si no cae en ningún rango específico
    this.currentStatus = 'Fuera de rango';
    this.statusColor = '#cccccc';
  }

  @HostListener('window:resize', ['$event'])
  onResize() {
    this.resize();
  }

  private createGauge() {
    const container = d3.select(this.el.nativeElement).select('#linear-gauge');
    container.selectAll('svg').remove();

    const containerNode = container.node() as HTMLElement | null;
    if (!containerNode) {
      console.error('No se encontró el contenedor para el gauge');
      return;
    }

    this.width = containerNode.getBoundingClientRect().width;

    if (this.width <= 0) {
      console.warn('El ancho del contenedor es 0, posiblemente no está visible.');
      this.width = 300; 
    }

    // Aumentar la altura para acomodar las etiquetas debajo del gráfico
    this.height = 120;

    const scale = d3.scaleLinear()
      .domain([this.minValue, this.maxValue])
      .range([0, this.width]);

    this.svg = container.append('svg')
      .attr('width', this.width)
      .attr('height', this.height);

    const ranges = this.sensorRanges[this.sensorType];
    
    if (ranges) {
      // Dibujamos barras de colores para cada rango
      ranges.forEach(range => {
        const startX = scale(range.minValue);
        const endX = scale(range.maxValue);
        const width = endX - startX;
        
        this.svg.append('rect')
          .attr('x', startX)
          .attr('y', 29)
          .attr('width', width)
          .attr('height', this.barHeight)
          .attr('fill', range.code)
          .attr('stroke', 'white')
          .attr('stroke-width', 0.5);
      });

      // Primero, agregamos el valor mínimo global
      this.svg.append('line')
        .attr('x1', scale(this.minValue))
        .attr('y1', 29)
        .attr('x2', scale(this.minValue))
        .attr('y2', 29 + this.barHeight)
        .attr('stroke', 'white')
        .attr('stroke-width', 1);
    
      // Agregamos los valores máximos de cada rango y las etiquetas abajo
      ranges.forEach((range) => {
        const tickPosition = scale(range.maxValue);
        
        // Dibujar línea de marca en el máximo
        this.svg.append('line')
          .attr('x1', tickPosition)
          .attr('y1', 29)
          .attr('x2', tickPosition)
          .attr('y2', 29 + this.barHeight)
          .attr('stroke', 'white')
          .attr('stroke-width', 1);
    
        // Calcular la posición central de cada rango para colocar la etiqueta
        const rangeCenter = scale(range.minValue) + (scale(range.maxValue) - scale(range.minValue)) / 2;
        
        // Agregar etiqueta de texto debajo del gráfico
        this.svg.append('text')
          .attr('x', rangeCenter)
          .attr('y', 110)
          .attr('text-anchor', 'middle')
          .attr('fill', '#333')
          .attr('font-size', '12px')
          .text(range.label);
      });
      
    } else {
      // Para sensores sin rangos definidos, usamos una barra simple
      this.svg.append('rect')
        .attr('x', 0)
        .attr('y', 29)
        .attr('width', this.width)
        .attr('height', this.barHeight)
        .attr('fill', '#AED6F1')
        .attr('stroke', 'white');
      
      // Determinar número de marcas según el rango
      const range = this.maxValue - this.minValue;
      let tickCount = 3; // valor por defecto
      
      // Ajustar número de marcas basado en el rango
      if (range <= 1) tickCount = 5;
      else if (range <= 5) tickCount = 6;
      else if (range <= 10) tickCount = 6;
      else if (range <= 20) tickCount = 5;
      else if (range > 50) tickCount = 6;
      
      const tickStep = range / (tickCount - 1);
      
      // Agregar marcas de escala pero sin los valores de texto en la parte inferior
      for (let i = 0; i < tickCount; i++) {
        const tickValue = this.minValue + (tickStep * i);
        const tickPosition = scale(tickValue);
        
        // Dibujar línea de marca
        this.svg.append('line')
          .attr('x1', tickPosition)
          .attr('y1', 29)
          .attr('x2', tickPosition)
          .attr('y2', 29 + this.barHeight)
          .attr('stroke', 'white')
          .attr('stroke-width', 1);
      }
    }

    this.drawMarker();
  }

  private formatTickValue(value: number): string | number {
    const range = this.maxValue - this.minValue;
    
    // Si el rango es pequeño, muestra decimales
    if (range <= 5) {
      return parseFloat(value.toFixed(1));
    } else {
      return parseFloat(value.toFixed(0));
    }
  }

  private drawMarker() {
    if (!this.svg) {
      console.error('El SVG no está inicializado para dibujar el marcador');
      return;
    }

    if (isNaN(this.currentValue)) {
      console.error(`Valor actual inválido: ${this.currentValue}`);
      this.currentValue = this.minValue;
    }

    const scale = d3.scaleLinear()
      .domain([this.minValue, this.maxValue])
      .range([0, this.width])
      .clamp(true); 

    const clampedValue = Math.max(this.minValue, Math.min(this.maxValue, this.currentValue));
    const resultPos = scale(clampedValue);

    this.svg.selectAll('.marker').remove();
    this.svg.selectAll('.marker-label').remove();

    this.svg.append('circle')
      .attr('class', 'marker')
      .attr('cx', resultPos)
      .attr('cy', 20)
      .attr('r', 5)
      .attr('fill', 'black')
      .transition()
      .duration(1000)
      .attr('cx', resultPos);

    // Formato de visualización según el tipo de sensor
    let displayValue = this.currentValue;
    const range = this.maxValue - this.minValue;
    
    if (range <= 5 || ['ph', 'cloro', 'turbidez'].includes(this.sensorType)) {
      displayValue = parseFloat(this.currentValue.toFixed(2));
    } else {
      displayValue = parseFloat(this.currentValue.toFixed(1));
    }

    this.svg.append('text')
      .attr('class', 'marker-label')
      .attr('x', resultPos)
      .attr('y', 10)
      .attr('text-anchor', 'middle')
      .attr('font-size', '13px')
      .attr('fill', 'black')
      .text(displayValue)
      .transition()
      .duration(1000)
      .attr('x', resultPos);

    this.valorTexto = displayValue.toString();
    this.updateStatus();
  }

  private updateGauge() {
    if (this.svg) {
      this.drawMarker();
    } else {
      console.warn('No se puede actualizar el gauge porque el SVG no está inicializado');
      this.createGauge();
    }
  }

  private resize() {
    const container = d3.select(this.el.nativeElement).select('#linear-gauge');
    const containerNode = container.node() as HTMLElement | null;
    
    if (!containerNode) {
      console.warn('No se puede redimensionar: contenedor no encontrado');
      return;
    }
    
    const newWidth = containerNode.getBoundingClientRect().width;
    
    if (newWidth <= 0) {
      console.warn('El contenedor tiene ancho 0, posiblemente no está visible');
      return;
    }
    
    if (Math.abs(this.width - newWidth) < 5) {
      return;
    }
    
    this.width = newWidth;
    
    if (this.svg) {
      this.svg.selectAll('*').remove();
      this.createGauge();
    }
  }

  isAlertState(): boolean {
    const alertStates = ['Muy bajo', 'Muy Alto', 'Alto', 'Bajo', 'Fuera de rango', 'Muy Frío', 'Muy Caliente'];
    return alertStates.includes(this.currentStatus);

  }

  formatDateLocal(dateString: string): string {
    const [year, month, day, hour, minute, second] = dateString
      .split(/[-T:.Z]/)
      .map(Number);
  
    const date = new Date(year, month - 1, day, hour, minute, second);
    return date.toLocaleString('es-CO');
  }
}