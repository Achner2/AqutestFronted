import { Component, OnInit, AfterViewInit, OnDestroy, ChangeDetectorRef } from '@angular/core';
import { MeasurementResponse } from '../../../interfaces/table-graphic';
import $ from 'jquery';
import 'datatables.net';
import 'datatables.net-bs5';
import 'datatables.net-buttons';
import 'datatables.net-buttons-bs5';
import 'datatables.net-buttons/js/buttons.html5.min.js';
import 'datatables.net-buttons/js/buttons.print.min.js';
import 'jszip';
import 'pdfmake/build/pdfmake';
import 'pdfmake/build/vfs_fonts';
import * as XLSX from 'xlsx';
import * as am5 from '@amcharts/amcharts5';
import * as am5xy from '@amcharts/amcharts5/xy';
import am5themes_Animated from '@amcharts/amcharts5/themes/Animated';

import 'datatables.net-dt';
import 'datatables.net-responsive';
import 'datatables.net-responsive-dt';

import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { GraphicTableService } from '../../../Services/metricService/graphic-table.service';
import { Equipment } from '../../../interfaces/Equipment';
import { EquipmentService } from '../../../Services/equipmentService/equipment.service';
import { GraphicService } from '../../../Services/metricService/graphic.service';
import { ComponentRange, MeasurementGraphic } from '../../../interfaces/graphic';
import * as Highcharts from 'highcharts';
import Exporting from 'highcharts/modules/exporting.js';
import ExportData from 'highcharts/modules/export-data.js';
import FullScreen from 'highcharts/modules/full-screen.js';
import Accessibility from 'highcharts/modules/accessibility.js';
import ExportAnnotations from 'highcharts/modules/annotations.js';
import OfflineExporting from 'highcharts/modules/offline-exporting.js';
import { Chart } from 'chart.js/auto';
import annotationPlugin from 'chartjs-plugin-annotation';
Chart.register(annotationPlugin);
import 'chartjs-adapter-date-fns';

interface SensorChart {
  destroy?: () => void;
  [key: string]: any;
}


@Component({
  selector: 'app-informes',
  templateUrl: './informes.component.html',
  styleUrls: ['./informes.component.css']
})
export class InformesComponent implements OnInit, AfterViewInit, OnDestroy {
  private originalSensorData: Record<string, MeasurementGraphic[]> = {};
  Highcharts: typeof Highcharts = Highcharts;
  sensorChartOptions: { [sensorId: string]: Highcharts.Options } = {};
  selectedMonth: Date = new Date();
  dateRange: 'month' | 'year' = 'month';
  startDate: Date = new Date();
  endDate: Date = new Date();

  selectedDateTime: Date = new Date();
  private root: am5.Root | null = null;
  private chart: any;
  datosOriginales: any[] = [];
  datosFiltrados: any[] = [];
  selectedDay: string = '';
  isSidebarOpen = false;
  selectedSensor: string = '';
  isLoading = false;
  selectedEquipment: Equipment | null = null;

  // Equipos
  allEquipments: Equipment[] = [];
  filteredEquipments: Equipment[] = [];
  selectedSerial = '';

  // Componentes del equipo seleccionado
  equipmentComponents: any[] = [];

  // Control de gráficos
  showAlternateGraphs = false;
  isModalOpen = false;
  isTransitioning = false;

  // Sensores disponibles
  availableComponents: string[] = [];
  selectedComponents: { [key: string]: boolean } = {};
  maxSelectedComponents = 5;

  // Datos de sensores
  phMeasurements: any[] = [];
  temperaturaMeasurements: any[] = [];
  cloroMeasurements: any[] = [];
  turbidezMeasurements: any[] = [];
  colorMeasurements: any[] = [];
  flujoMeasurements: any[] = [];

  // Guardar datos de la gráfica
  graphicData = new Map<any, MeasurementGraphic[]>();
  rangesData = new Map<any, ComponentRange[]>();

  sensorCharts: { [key: string]: SensorChart } = {};

  


  // Property for multiple metric selection
  selectedMetrics: string[] = [];
  // Property to control visible sensors
  visibleSensors: { name: string, id: string, componentId: number, paramId: number }[] = [];
  // Property to control whether to show the graph
  showGraph: boolean = true;
  // Property to track dashboard visibility for each sensor
  sensorDashboards: { [key: string]: boolean } = {};
  // Property to store dashboard roots for each sensor
  private dashboardRoots: { [key: string]: am5.Root } = {};


  sensors: { name: string, id: string, componentId: number, paramId: number }[] = [
    { name: 'PH', id: 'measurementTablePH', componentId: 6, paramId: 1 },
    { name: 'Cloro', id: 'measurementTableCloro', componentId: 6, paramId: 0 },
    { name: 'Temperatura', id: 'measurementTableTemperatura', componentId: 6, paramId: 2 },
    { name: 'Nivel', id: 'measurementTableNivel', componentId: 1, paramId: 0 },
    { name: 'Flujo', id: 'measurementTableFlujo', componentId: 3, paramId: 0 },
    { name: 'Caudal', id: 'measurementTableCaudal', componentId: 2, paramId: 0 },
    { name: 'Color', id: 'measurementTableColor', componentId: 4, paramId: 0 },
    { name: 'Turbidez', id: 'measurementTableTurbidez', componentId: 8, paramId: 1 }
  ];

  private dataTables: { [key: string]: any } = {};
  private serialEquipment = '';

  constructor(private measurementService: GraphicTableService, private equipmentService: EquipmentService, private cdRef: ChangeDetectorRef,
    private graphicService: GraphicService
  ) {
    // Initialize dashboard visibility status for all sensors
    this.sensors.forEach(sensor => {
      this.sensorDashboards[sensor.id] = false;
    });
  }

  filtersApplied: boolean = false;

  ngOnInit(): void {
    // Initialize with all metrics selected
    this.loadEquipments();
    this.selectedMetrics = this.sensors.map(sensor => sensor.name);
    // Start with no visible sensors until filters are applied
    this.visibleSensors = [];
    this.showGraph = false;

    Exporting(Highcharts);
    ExportData(Highcharts);
    FullScreen(Highcharts);
    Accessibility(Highcharts);
    ExportAnnotations(Highcharts);
    OfflineExporting(Highcharts);


    // Initialize all tables with a delay to allow DOM to be ready
    setTimeout(() => {
      this.loadAllData();
    }, 500);

    // Default PH for graph
    this.selectedSensor = 'PH';

   
  }
  loadEquipments(): void {
    this.isLoading = true;
    this.equipmentService.getAllEquipments().subscribe({
      next: (equipments: Equipment[]) => {
        this.allEquipments = equipments;
        this.filteredEquipments = equipments;
        this.isLoading = false;
      },
      error: (error: any) => {
        console.error('Error cargando equipos:', error);
        this.isLoading = false;
      }
    });
  }

  toggleSidebar(): void {
    this.isSidebarOpen = !this.isSidebarOpen;
  }

  onEquipmentChange(): void {
    if (this.selectedSerial) {
      this.loadEquipmentData(this.selectedSerial);
      // Set the serialEquipment value when equipment changes
      this.serialEquipment = this.selectedSerial;

      this.filtersApplied = false;
      this.visibleSensors = [];
      this.showGraph = false;
    } else {
      this.resetSelections();
      this.filtersApplied = false;
      this.visibleSensors = [];
      this.showGraph = false;
    }
  }
  dropdownOpen = false;

  toggleDropdown() {
    this.dropdownOpen = !this.dropdownOpen;
  }


  resetSelections(): void {
    this.selectedComponents = {};
    this.equipmentComponents = [];
    this.clearMeasurements();
    this.filtersApplied = false;
    this.visibleSensors = [];
    this.showGraph = false;
  }


  applyDateFilter(sensorId: string): void {
    // Obtener los inputs de fecha
    const startDateInput = document.getElementById(`date-start-${sensorId}`) as HTMLInputElement;
    const endDateInput = document.getElementById(`date-end-${sensorId}`) as HTMLInputElement;
    
    // Debug
    console.log(`Filtrando datos para sensor ${sensorId}`);
    console.log(`Fecha inicio: ${startDateInput?.value}, Fecha fin: ${endDateInput?.value}`);
    
    // Acceder a los datos originales almacenados
    if (!this.originalSensorData[sensorId]) {
      // Si no existen datos originales guardados, guardarlos primero
      const originalData = this.graphicData.get(sensorId) || [];
      this.originalSensorData[sensorId] = [...originalData];
      console.log(`Guardados ${this.originalSensorData[sensorId].length} datos originales para el sensor ${sensorId}`);
    }
    
    // Siempre usar los datos originales como base para el filtrado
    let filteredData = [...this.originalSensorData[sensorId]];
    console.log(`Datos antes de filtrar: ${filteredData.length}`);
    
    // Aplicar filtros de fecha si están presentes
    if (startDateInput?.value) {
      const startDate = new Date(startDateInput.value);
      startDate.setHours(0, 0, 0, 0);
      filteredData = filteredData.filter(item => {
        const itemDate = new Date(item.dateMeasurementComponent);
        return itemDate >= startDate;
      });
      console.log(`Después de filtrar por fecha inicio: ${filteredData.length}`);
    }
    
    if (endDateInput?.value) {
      const endDate = new Date(endDateInput.value);
      endDate.setHours(23, 59, 59, 999);
      filteredData = filteredData.filter(item => {
        const itemDate = new Date(item.dateMeasurementComponent);
        return itemDate <= endDate;
      });
      console.log(`Después de filtrar por fecha fin: ${filteredData.length}`);
    }
    
    // Obtener los rangos
    const ranges = this.rangesData.get(sensorId) || [];
    
    // Actualizar los datos filtrados en graphicData para que otros métodos puedan usarlos
    this.graphicData.set(sensorId, filteredData);
    
    // Renderizar la gráfica con los datos ya filtrados
    this.renderSensorDashboard(sensorId, filteredData, ranges);
  }

  loadEquipmentData(serial: string): void {
    this.isLoading = true;

    this.equipmentService.getEquipmentBySerial(serial).subscribe({
      next: (equipment: Equipment | undefined) => {
        this.isLoading = false;
        if (equipment) {
          this.selectedEquipment = equipment;
          this.equipmentComponents = equipment.components || [];
          this.processComponentData(equipment);
        }
      }
      ,
      error: (error: any) => {
        console.error(`Error cargando datos para el equipo ${serial}:`, error);
        this.isLoading = false;
      }
    });
  }

  processComponentData(equipment: Equipment): void {
    this.availableComponents = [];
    this.selectedComponents = {};

    if (!equipment.components || equipment.components.length === 0) return;

    equipment.components.forEach((component: { name: string; status: boolean }) => {
      if (!component.status) return;

      const componentKey: string | null = this.mapComponentName(component.name.toLowerCase());
      if (componentKey) {
        this.availableComponents.push(componentKey);
        this.selectedComponents[componentKey] = false; // Inicializa todos como no seleccionados
      }
    });

    this.clearMeasurements();
  }

  clearMeasurements(): void {
    this.phMeasurements = [];
    this.temperaturaMeasurements = [];
    this.cloroMeasurements = [];
    this.turbidezMeasurements = [];
    this.colorMeasurements = [];
    this.flujoMeasurements = [];
  }

  toggleComponentSelection(component: string): void {
    if (!component) return;

    this.selectedComponents[component] = !this.selectedComponents[component];

    if (!this.selectedComponents[component]) {
      this.clearComponentMeasurement(component);
    } else {
      const currentSelectedCount = Object.values(this.selectedComponents).filter(Boolean).length;
      if (currentSelectedCount > this.maxSelectedComponents) {
        this.selectedComponents[component] = false;
        console.log(`Máximo de ${this.maxSelectedComponents} componentes permitidos`);
        return;
      }
    }

    const hasSelectedComponents = Object.values(this.selectedComponents).some(Boolean);

    if (hasSelectedComponents) {
      this.updateVisibleSensors();
      this.updateSelectedComponentsData();
      this.filtersApplied = true;
    } else {
      // No components selected, hide all tables
      this.visibleSensors = [];
      this.showGraph = false;
      this.filtersApplied = false;
    }

    this.cdRef.detectChanges();
  }

  

  updateVisibleSensors(): void {
    // Map component names to sensor names
    const componentToSensor = {
      'ph': 'PH',
      'cloro': 'Cloro',
      'temperatura': 'Temperatura',
      'turbidez': 'Turbidez',
      'flujo': 'Flujo',
      'color': 'Color'
    };

    this.selectedMetrics = Object.keys(this.selectedComponents)
      .filter(component => this.selectedComponents[component])
      .map(component => componentToSensor[component as keyof typeof componentToSensor])
      .filter(sensor => sensor);

    this.visibleSensors = this.sensors.filter(sensor =>
      this.selectedMetrics.includes(sensor.name)
    );

    this.showGraph = this.visibleSensors.length > 0;

    if (this.visibleSensors.length > 0 &&
      (!this.selectedSensor || !this.selectedMetrics.includes(this.selectedSensor))) {
      this.selectedSensor = this.visibleSensors[0].name;
    }

    if (this.visibleSensors.length > 0) {
      setTimeout(() => {
        this.serialEquipment = this.selectedSerial;

        this.visibleSensors.forEach(sensor => {
          this.initializeDataTable(sensor.id, this.serialEquipment, sensor.componentId, sensor.paramId);
        });

        if (this.showGraph) {
          this.filtrarDatos();
        }
      }, 300);
    }
  }


  clearComponentMeasurement(component: string): void {
    switch (component) {
      case 'ph': this.phMeasurements = []; break;
      case 'temperatura': this.temperaturaMeasurements = []; break;
      case 'cloro': this.cloroMeasurements = []; break;
      case 'turbidez': this.turbidezMeasurements = []; break;
      case 'color': this.colorMeasurements = []; break;
      case 'flujo': this.flujoMeasurements = []; break;
    }
  }

  updateSelectedComponentsData(): void {
    this.clearMeasurements();

    if (this.selectedSerial && this.selectedEquipment) {
      Object.keys(this.selectedComponents).forEach(componentKey => {
        if (this.selectedComponents[componentKey]) {
          const component = this.selectedEquipment?.components?.find(comp =>
            this.mapComponentName(comp.name.toLowerCase()) === componentKey
          );

          if (component) {
            this.assignMeasurementData(componentKey, component);
          }
        }
      });
    }
  }

  assignMeasurementData(key: string, component: any): void {
    const data = component.measurementRanges?.map((range: any) => ({
      min: range.valueMin,
      max: range.valueMax,
      color: range.colorHex,
      alertLevel: range.idAlertLevel
    })) || [];

    switch (key) {
      case 'ph': this.phMeasurements = data; break;
      case 'temperatura': this.temperaturaMeasurements = data; break;
      case 'cloro': this.cloroMeasurements = data; break;
      case 'turbidez': this.turbidezMeasurements = data; break;
      case 'color': this.colorMeasurements = data; break;
      case 'flujo': this.flujoMeasurements = data; break;
    }
  }

  mapComponentName(name: string): string | null {
    const mapping: { [key: string]: string } = {
      'sensor ph': 'ph',
      'sensor cloro': 'cloro',
      'sensor temperatura': 'temperatura',
      'sensor turbidez': 'turbidez',
      'sensor flujo aqutest': 'flujo',
      'sensor color': 'color'
    };

    return mapping[name] || null;
  }

  getSelectedComponentsCount(): number {
    return Object.values(this.selectedComponents).filter(Boolean).length;
  }

  ngAfterViewInit(): void {
    setTimeout(() => {
      if (document.getElementById('chartdiv')) {
        this.filtrarDatos();
      } else {
        console.error('Chart container "chartdiv" not found');
      }
    }, 1000);
  }

  ngOnDestroy(): void {
    Object.keys(this.dataTables).forEach(key => {
      if (this.dataTables[key]) {
        this.dataTables[key].destroy(true);
      }
    });

    if (this.root) {
      this.root.dispose();
    }

    Object.keys(this.dashboardRoots).forEach(key => {
      if (this.dashboardRoots[key]) {
        this.dashboardRoots[key].dispose();
      }
    });
  }

  getSensorNameByTableId(tableId: string): string {
    const sensor = this.sensors.find(sensor => sensor.id === tableId);
    return sensor ? sensor.name : 'Desconocido';
  }

  toggleDashboard(sensorId: string): void {
    // Alterna el estado del dashboard para el sensor seleccionado
    this.sensorDashboards[sensorId] = !this.sensorDashboards[sensorId];
    
    // Si el dashboard está ahora visible
    if (this.sensorDashboards[sensorId]) {
      // Obtiene los datos y rangos para el sensor
      const data = this.graphicData.get(sensorId) || [];
      const ranges = this.rangesData.get(sensorId) || [];
      
      // Guarda una copia de los datos originales
      this.originalSensorData[sensorId] = [...data];
      
      // Espera a que el DOM se actualice antes de renderizar el gráfico
      setTimeout(() => {
        this.renderSensorDashboard(sensorId, data, ranges);
      }, 100);
    } else {
      // Si el dashboard está oculto, destruye el gráfico para liberar recursos
      if (this.sensorCharts[sensorId]) {
        this.sensorCharts[sensorId].destroy?.(); // Usa el operador ?. para evitar errores
        delete this.sensorCharts[sensorId];
      }
    }
  }
  
//_________________________________________________________________________________________________________________________________________________________________
renderSensorDashboard(sensorId: string, data: MeasurementGraphic[], ranges: ComponentRange[]): void {
  if (!data || data.length === 0) {
    console.warn(`No hay datos disponibles para el sensor ${sensorId} con los filtros aplicados`);
    if (this.sensorCharts[sensorId]) {
      this.sensorCharts[sensorId].destroy?.();
      delete this.sensorCharts[sensorId];
    }
    return;
  }
  
  const chartData = data.map(item => ({
    x: new Date(item.dateMeasurementComponent).getTime(),
    y: parseFloat(item.measurementValue.toString())
  })).sort((a, b) => a.x - b.x); 
  
  if (chartData.length === 0) {
    console.warn(`No hay datos válidos para el sensor ${sensorId} después de la conversión`);
    return;
  }

  // Agrupar datos por día
  const groupedByDay: { [key: string]: { sum: number, count: number, date: number } } = {};
  
  chartData.forEach(point => {
    const date = new Date(point.x);
    const dayStart = new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
    const dayKey = dayStart.toString();
    
    if (!groupedByDay[dayKey]) {
      groupedByDay[dayKey] = {
        sum: 0,
        count: 0,
        date: dayStart
      };
    }
    
    groupedByDay[dayKey].sum += point.y;
    groupedByDay[dayKey].count++;
  });
  
  const dailyChartData = Object.values(groupedByDay).map(item => ({
    x: item.date,
    y: item.sum / item.count
  })).sort((a, b) => a.x - b.x); 
  
  if (dailyChartData.length === 0) {
    console.warn(`No hay datos diarios agrupados para el sensor ${sensorId}`);
    return;
  }
  
  // Para debug
  console.log(`Datos originales: ${chartData.length}, Datos agrupados: ${dailyChartData.length}`);
  console.log('Primer punto diario:', dailyChartData[0]);
  console.log('Último punto diario:', dailyChartData[dailyChartData.length - 1]);

  // Determinar el rango basado en los rangos definidos
  let minRange = Number.MAX_VALUE;
  let maxRange = Number.MIN_VALUE;
  
  if (ranges && ranges.length > 0) {
    // Encontrar el valor mínimo y máximo de los rangos
    ranges.forEach(range => {
      minRange = Math.min(minRange, range.valueMin);
      maxRange = Math.max(maxRange, range.valueMax);
    });
  } else {
    // Si no hay rangos, usar los valores de los datos
    const allValues = dailyChartData.map(point => point.y);
    minRange = Math.min(...allValues);
    maxRange = Math.max(...allValues);
  }
  
  // Añadir 5 puntos adicionales arriba y abajo
  const minY = Math.max(0, minRange - 5);
  const maxY = maxRange + 5;

  // Crear plotBands para áreas rojas (fuera de rango) y conservar los rangos existentes
  const plotBands = [];
  
  // Ordenar rangos por valueMin para procesarlos en orden
  const sortedRanges = [...ranges].sort((a, b) => a.valueMin - b.valueMin);
  
  // Siempre agregar una banda roja en la parte inferior
  plotBands.push({
    from: minY,
    to: sortedRanges.length > 0 ? sortedRanges[0].valueMin : maxY,
    color: '#fff6f6', // Rojo semi-transparente
    borderColor: 'rgba(255, 0, 0, 0.4)',
    borderWidth: 1,
    borderDashStyle: 'dot',
    label: {
      align: 'left',
      x: 10,
      y: 5,
      style: {
        color: '#ffb2b2',
        fontWeight: 'bold',
        fontSize: '12px',
        fontFamily: "'Poppins', sans-serif"
      }
    }
  });



  plotBands.push({
    from: maxY,
    to: sortedRanges.length > 0 ? sortedRanges[0].valueMin : minY,
    color: '#fff6f6', // Rojo semi-transparente
    borderColor: 'rgba(255, 0, 0, 0.4)',
    borderWidth: 1,
    borderDashStyle: 'dot',
    label: {
      align: 'left',
      x: 10,
      y: 5,
      style: {
        color: '#ffb2b2',
        fontWeight: 'bold',
        fontSize: '12px',
        fontFamily: "'Poppins', sans-serif"
      }
    }
  });

  // Agregar los rangos normales y detectar espacios entre ellos
  for (let i = 0; i < sortedRanges.length; i++) {
    const range = sortedRanges[i];
    
    // Agregar el rango normal
    plotBands.push({
      from: range.valueMin,
      to: range.valueMax,
      color: `${range.colorHex}33` || 'rgba(200, 200, 200, 0.05)',
      borderColor: `${range.colorHex}66` || 'rgba(200, 200, 200, 0.1)',
      borderWidth: 1,
      borderDashStyle: 'dot',
      label: {
        align: 'left',
        x: 10,
        y: 5,
        style: {
          color: range.colorHex || '#1b0c0c',
          fontWeight: 'bold',
          fontSize: '12px',
          fontFamily: "'Poppins', sans-serif"
        }
      }
    });
    
    // Si hay un espacio entre este rango y el siguiente, agregar una banda roja
    if (i < sortedRanges.length - 1 && range.valueMax < sortedRanges[i + 1].valueMin) {
      plotBands.push({
        from: range.valueMax,
        to: sortedRanges[i + 1].valueMin,
        color: 'rgba(255, 0, 0, 0.2)', // Rojo semi-transparente
        borderColor: 'rgba(255, 0, 0, 0.4)',
        borderWidth: 1,
        borderDashStyle: 'dot',
        label: {
          align: 'left',
          x: 10,
          y: 5,
          style: {
            color: '#ffb2b2',
            fontWeight: 'bold',
            fontSize: '12px',
            fontFamily: "'Poppins', sans-serif"
          }
        }
      });
    }
  }

  // Corrección: Usar el ID correcto del contenedor
  const containerId = `chart-container-${sensorId}`;
  const container = document.getElementById(containerId);
  if (!container) {
    console.error(`No se encontró el elemento para el gráfico #${containerId}`);
    return;
  }
  
  // Eliminar gráfico anterior si existe
  if (this.sensorCharts[sensorId]) {
    this.sensorCharts[sensorId].destroy?.();
  }

  // Crear las opciones para el gráfico de Highcharts
  const chartOptions: Highcharts.Options = {
    chart: {
      type: 'line',
      spacingTop: 20,
      spacingRight: 20,
      spacingBottom: 20,
      spacingLeft: 20,
      style: {
        fontFamily: "'Poppins', sans-serif"
      }
    },
    title: {
      text: this.getSensorNameByTableId(sensorId),
      style: {
        fontSize: '16px',
        fontWeight: 'bold'
      }
    },
    xAxis: {
      type: 'datetime',
      labels: {
        format: '{value:%d %b}',
        style: {
          fontSize: '12px',
          color: '#666666'
        }
      },
      gridLineWidth: 0,
      lineWidth: 0,
      tickWidth: 0
    },
    yAxis: {
      title: {
        text: null
      },
      gridLineColor: 'rgba(0, 0, 0, 0.03)',
      labels: {
        style: {
          fontSize: '12px',
          color: '#666666'
        },
        padding: 8
      },
      plotBands: plotBands.map(band => ({
        ...band,
        label: {
          ...band.label,
          align: 'center',
        }
      })),
      min: minY,
      max: maxY,
      lineWidth: 0
    },
    legend: {
      enabled: false
    },
    tooltip: {
      backgroundColor: 'rgba(255, 255, 255, 0.98)',
      borderColor: 'rgba(56, 128, 255, 0.2)',
      borderWidth: 2,
      borderRadius: 8,
      headerFormat: '<span style="font-size: 14px; color: #3880ff; font-weight: bold;">{point.x:%d de %B, %Y}</span><br/>',
      pointFormatter: function() {
        // Función para determinar el estado basado en el valor actual
        const value = this.y;
        const range = ranges.find(r => 
          value !== undefined && 
          r.valueMin !== undefined && 
          r.valueMax !== undefined && 
          value >= r.valueMin && 
          value <= r.valueMax
        );
        const alertLevelName = range ? range.alertLevelName : 'Advertencia';
        const alertColor = range ? range.colorHex : '#FF0000';
        
        return `<span style="font-size: 13px; color: #464646;">${this.series.name}: <b>${value !== undefined ? value.toFixed(2) : 'N/A'}</b></span><br/>` +
               `<span style="font-size: 13px; color: ${alertColor};">Estado: ${alertLevelName}</span>`;
      },
      useHTML: true,
      shadow: true
    },
    plotOptions: {
      line: {
        marker: {
          enabled: true,
          radius: 4,
          lineWidth: 2,
          lineColor: '#303235',
          fillColor: '#ffffff'
        },
        lineWidth: 2.5,
        states: {
          hover: {
            lineWidth: 3
          }
        }
      },
      series: {
        animation: {
          duration: 1000
        }
      }
    },
    series: [{
      type: 'area', // Especifica el tipo de gráfico como área
      name: this.getSensorNameByTableId(sensorId),
      data: dailyChartData,
      color: '#303235',
      fillColor: {
        linearGradient: {
          x1: 0,
          y1: 0,
          x2: 0,
          y2: 1
        },
        stops: [
        
        ]
      }
    }],
    credits: {
      enabled: false
    },
    responsive: {
      rules: [{
        condition: {
          maxWidth: 500
        },
        chartOptions: {
          chart: {
            spacingLeft: 10,
            spacingRight: 10
          },
          yAxis: {
            labels: {
              align: 'left'
            }
          }
        }
      }]
    }
  };
  this.sensorCharts[sensorId] = Highcharts.chart(container, chartOptions);
}
//_________________________________________________________________________________________________________________________________________________________________

  applyMetricFilter(): void {
    if (this.selectedMetrics.length === 0) {
      alert('Por favor, seleccione al menos una métrica');
      return;
    }

    this.visibleSensors = this.sensors.filter(sensor =>
      this.selectedMetrics.includes(sensor.name)
    );

    if (!this.selectedMetrics.includes(this.selectedSensor) && this.visibleSensors.length > 0) {
      this.selectedSensor = this.visibleSensors[0].name;
      setTimeout(() => {
        this.filtrarDatos();
      }, 300);
    } else if (this.visibleSensors.length > 0) {
      setTimeout(() => {
        this.filtrarDatos();
      }, 300);
    }

    this.showGraph = this.visibleSensors.length > 0;

    setTimeout(() => {
      this.visibleSensors.forEach(sensor => {
        this.initializeDataTable(sensor.id, this.serialEquipment, sensor.componentId, sensor.paramId);
      });
    }, 300);

    Object.keys(this.sensorDashboards).forEach(sensorId => {
      if (this.sensorDashboards[sensorId] && !this.visibleSensors.some(s => s.id === sensorId)) {
        this.sensorDashboards[sensorId] = false;
        if (this.dashboardRoots[sensorId]) {
          this.dashboardRoots[sensorId].dispose();
          delete this.dashboardRoots[sensorId];
        }
      }
    });

    console.log('Filtro aplicado. Métricas visibles:', this.visibleSensors.map(s => s.name));
  }

  resetMetricFilter(): void {
    this.selectedMetrics = this.sensors.map(sensor => sensor.name);
    this.visibleSensors = [...this.sensors];
    this.showGraph = true;
    this.selectedSensor = 'PH';

    Object.keys(this.sensorDashboards).forEach(sensorId => {
      this.sensorDashboards[sensorId] = false;
      if (this.dashboardRoots[sensorId]) {
        this.dashboardRoots[sensorId].dispose();
        delete this.dashboardRoots[sensorId];
      }
    });

    setTimeout(() => {
      this.loadAllData();
      this.filtrarDatos();
    }, 300);

    console.log('Filtro reseteado. Mostrando todas las métricas.');
  }

  loadAllData(): void {
    this.sensors.forEach(sensor => {
      this.initializeDataTable(sensor.id, this.serialEquipment, sensor.componentId, sensor.paramId);
    });
  }

  filtrarDatos(): void {
    const tableId = this.sensors.find(s => s.name === this.selectedSensor)?.id;
    if (!tableId) {
      console.error('No se encontró tabla para el sensor:', this.selectedSensor);
      return;
    }
    if ($.fn.dataTable.isDataTable(`#${tableId}`)) {
      const tableData = $(`#${tableId}`).DataTable().data().toArray();
      if (tableData.length > 0) {
        console.log('Datos de la tabla:', tableData);
      } else {
        console.warn(`No hay datos para el sensor ${this.selectedSensor}`);
      }
    } else {
      console.warn(`La tabla ${tableId} no está inicializada`);
    }
  }

  private createRangeBasedSeries(data: Array<{ x: number, y: number }>, ranges: any[]): Highcharts.SeriesOptionsType[] {
    if (data.length === 0) return [];

    data.sort((a, b) => a.x - b.x);

    const seriesData: Highcharts.SeriesOptionsType[] = [];

    let currentSeries: { name: string, data: any[], color: string, type: string }[] = [];

    for (let i = 0; i < data.length; i++) {
      const point = data[i];

      const range = ranges.find(r => {
        const minCondition = r.operatorMin === '>=' ? point.y >= r.valueMin : point.y > r.valueMin;
        const maxCondition = r.operatorMax === '<=' ? point.y <= r.valueMax : point.y < r.valueMax;
        return minCondition && maxCondition;
      });

      const rangeColor = range?.colorHex || '#000000';
      const rangeName = range?.componentName || 'Sin rango definido';

      let serie = currentSeries.find(s => s.name === rangeName);

      if (!serie) {
        serie = {
          name: rangeName,
          data: [],
          color: rangeColor,
          type: 'line'
        };
        currentSeries.push(serie);
      }

      serie.data.push(point);

      if (i < data.length - 1) {
        const nextPoint = data[i + 1];
        const nextRange = ranges.find(r => {
          const minCondition = r.operatorMin === '>=' ? nextPoint.y >= r.valueMin : nextPoint.y > r.valueMin;
          const maxCondition = r.operatorMax === '<=' ? nextPoint.y <= r.valueMax : nextPoint.y < r.valueMax;
          return minCondition && maxCondition;
        });

        if (nextRange && nextRange !== range) {
          serie.data.push({
            x: nextPoint.x,
            y: nextPoint.y,
            marker: { enabled: false } 
          });

          let nextSerie = currentSeries.find(s => s.name === nextRange.componentName);
          if (!nextSerie) {
            nextSerie = {
              name: nextRange.componentName || 'Sin rango definido',
              data: [],
              color: nextRange.colorHex || '#000000',
              type: 'line'
            };
            currentSeries.push(nextSerie);
          }

          nextSerie.data.push({
            x: point.x,
            y: point.y,
            marker: { enabled: false }
          });
        }
      }
    }

    currentSeries.forEach(serie => {
      seriesData.push({
        name: serie.name,
        data: serie.data,
        color: serie.color,
        type: 'line',
        lineWidth: 2,
        marker: {
          enabled: true,
          radius: 3
        },
        states: {
          hover: {
            lineWidth: 3
          }
        }
      } as Highcharts.SeriesLineOptions);
    });
    return seriesData;
  }
  



  getRangesForSensor(sensorName: string): ComponentRange[] {
    const tableId = this.sensors.find(s => s.name === sensorName)?.id;
    return this.rangesData.get(tableId || '') || [];
  }

  initializeDataTable(tableId: string, serial: string, componentType: number, parameter: number): void {
    if ($.fn.dataTable.isDataTable(`#${tableId}`)) {
      $(`#${tableId}`).DataTable().clear().destroy();
    }
  
    console.log(`Initializing table ${tableId} with serial: ${serial}, component: ${componentType}, param: ${parameter}`);
  
    this.dataTables[tableId] = $(`#${tableId}`).DataTable({
      paging: true,
      pageLength: 10,
      searching: true,
      ordering: true,
      serverSide: true,
      processing: true,
      responsive: true,
      ajax: (dataTablesParameters: any, callback) => {
        const page = dataTablesParameters.start / dataTablesParameters.length;
        const size = dataTablesParameters.length;
        const searchTerm = dataTablesParameters.search.value;
  
        if (serial) {
          this.graphicService.getMeasurementHistory(serial, componentType, parameter, page, size)
            .subscribe({
              next: (response: any) => {
                console.log(`Datos para ${tableId}:`, response);
  
                callback({
                  recordsTotal: response.data.measurementHistoryTable.totalElements,
                  recordsFiltered: response.data.measurementHistoryTable.totalElements,
                  data: response.data.measurementHistoryTable.content
                });
  
                // Guardar datos para gráficas y filtrado
                this.graphicData.set(tableId, response.data.measurementHistoryGraphic);
                this.originalSensorData[tableId] = [...response.data.measurementHistoryGraphic];
                this.rangesData.set(tableId, response.data.componentRange);
  
                // Filtrar si el sensor seleccionado coincide
                if (this.getSensorNameByTableId(tableId) === this.selectedSensor) {
                  setTimeout(() => this.filtrarDatos(), 300);
                }
  
                // Renderizar el dashboard si está definido
                if (this.sensorDashboards[tableId]) {
                  setTimeout(() => {
                    this.renderSensorDashboard(
                      tableId,
                      response.data.measurementHistoryGraphic,
                      response.data.componentRange
                    );
                  }, 300);
                }
  
                // Estilo para encabezados
                setTimeout(() => {
                  $(`#${tableId} thead th`).css('color', '#0275d8');
                }, 0);
              },
              error: (error) => {
                console.error(`Error loading data for ${tableId}:`, error);
                callback({
                  recordsTotal: 0,
                  recordsFiltered: 0,
                  data: []
                });
              }
            });
        } else {
          callback({
            recordsTotal: 0,
            recordsFiltered: 0,
            data: []
          });
        }
      },
      language: {
        paginate: {
          next: 'Siguiente',
          previous: 'Anterior',
        },
        search: 'Buscar:',
        emptyTable: 'No hay datos disponibles en la tabla',
        info: 'Mostrando _START_ a _END_ de _TOTAL_ registros',
        infoEmpty: 'Mostrando 0 a 0 de 0 registros',
        infoFiltered: '(filtrado de _MAX_ registros totales)',
        lengthMenu: 'Mostrar _MENU_ registros',
        loadingRecords: 'Cargando...',
        processing: 'Procesando...',
        zeroRecords: 'No se encontraron registros coincidentes'
      },
      columns: this.getColumnsForTable(tableId),
      buttons: [
        {
          extend: 'excel',
          text: '<i class="fas fa-file-excel"></i>',
          titleAttr: 'Exportar a Excel',
          className: 'btn btn-success btn-sm',
          exportOptions: {
            columns: ':visible'
          }
        },
        {
          extend: 'pdf',
          text: '<i class="fas fa-file-pdf"></i>',
          titleAttr: 'Exportar a PDF',
          className: 'btn btn-danger btn-sm',
          exportOptions: {
            columns: ':visible'
          }
        },
        {
          extend: 'print',
          text: '<i class="fas fa-print"></i>',
          titleAttr: 'Imprimir',
          className: 'btn btn-dark btn-sm',
          exportOptions: {
            columns: ':visible'
          }
        }
      ]
    });
  }
  

  getColumnsForTable(tableId: string): any[] {
    const baseColumns: any[] = [
      { data: 'serialEquipment', title: 'Serial' },
      { data: 'measurementValue', title: 'Valor' },
      { data: 'alertName', title: 'Estado' }
    ];

    // Para Cloro y PH, agregamos la columna 'Componente'
    if (tableId === 'measurementTableCloro' || tableId === 'measurementTablePH') {
      baseColumns.push({ data: 'componentName', title: 'Componente' });
    }

    // Para todos menos PH, agregamos la columna 'Variable'
    if (tableId !== 'measurementTablePH') {
      baseColumns.push({ data: 'variableName', title: 'Variable' });
    }

    // Todas las tablas tienen estas dos columnas finales
    baseColumns.push(
      {
        data: 'dateMeasurementComponent',
        title: 'Fecha Medición',
        render: (data: string): string => {
          return new Date(data).toLocaleString();
        }
      },
      {
        data: 'dateReception',
        title: 'Fecha Recepción',
        render: (data: string): string => {
          return new Date(data).toLocaleString();
        }
      }
    );

    return baseColumns;
  }


  // Export methods
  exportarExcel(tableId: string): void {
    const tableElement = document.getElementById(tableId);
    if (!tableElement) {
      console.error(`La tabla con ID ${tableId} no existe`);
      return;
    }

    const worksheet = XLSX.utils.table_to_sheet(tableElement);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Datos');
    XLSX.writeFile(workbook, `Datos_${this.getSensorNameByTableId(tableId)}.xlsx`);
  }

  exportarPDF(tableId: string): void {
    const table = document.getElementById(tableId);
    if (!table) {
      console.error(`La tabla con ID ${tableId} no existe`);
      return;
    }

    const doc = new jsPDF();
    const sensorName = this.getSensorNameByTableId(tableId);

    // Add title to PDF
    doc.setFontSize(16);
    doc.text(`Informe de ${sensorName}`, 105, 15, { align: 'center' });

    autoTable(doc, {
      html: `#${tableId}`,
      theme: 'grid',
      headStyles: { fillColor: [22, 160, 133] },
      margin: { top: 25 }
    });

    doc.save(`Informe_${sensorName}.pdf`);
  }

  imprimirTabla(tableId: string): void {
    const table = document.getElementById(tableId);
    if (!table) {
      console.error(`La tabla con ID ${tableId} no existe`);
      return;
    }

    const newWindow = window.open('', '_blank');
    if (newWindow) {
      const sensorName = this.getSensorNameByTableId(tableId);
      const styles = `
        <style>
          body {
            font-family: Arial, sans-serif;
            margin: 20px;
          }
          h1 {
            text-align: center;
            font-size: 24px;
            margin-bottom: 20px;
          }
          table {
            width: 100%;
            border-collapse: collapse;
            margin: 20px 0;
          }
          th, td {
            border: 1px solid #ddd;
            padding: 12px;
            text-align: left;
          }
          th {
            background-color: #f2f2f2;
            font-weight: bold;
          }
          tr:nth-child(even) {
            background-color: #f9f9f9;
          }
          @media print {
            body {
              font-size: 12pt;
            }
            table {
              page-break-inside: avoid;
            }
            th {
              background-color: #ddd !important;
              -webkit-print-color-adjust: exact;
            }
            .no-print {
              display: none;
            }
          }
          .print-header {
            display: flex;
            justify-content: space-between;
            align-items: center;
            margin-bottom: 20px;
          }
          .print-date {
            font-size: 14px;
            color: #666;
          }
          .print-button {
            background-color: #4CAF50;
            color: white;
            padding: 10px 15px;
            border: none;
            border-radius: 4px;
            cursor: pointer;
            font-size: 16px;
          }
        </style>
      `;

      newWindow.document.write(`
        <html>
          <head>
            <title>Informe de ${sensorName}</title>
            ${styles}
          </head>
          <body>
            <div class="print-header">
              <div class="print-date">Fecha: ${new Date().toLocaleDateString()}</div>
              <button class="print-button no-print" onclick="window.print()">Imprimir</button>
            </div>
            <h1>Informe de ${sensorName}</h1>
            ${table.outerHTML}
            <div class="print-date">Generado el: ${new Date().toLocaleString()}</div>
          </body>
        </html>
      `);

      newWindow.document.close();
      newWindow.focus();
    }
  }
}