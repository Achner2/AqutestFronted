import { Component, OnInit, AfterViewInit, ElementRef, ViewChild, Input, Output, EventEmitter } from '@angular/core';
import { Measurement } from '../../../interfaces/table-graphic';
import { GraphicTableService } from '../../../Services/metricService/graphic-table.service';

declare var $: any; // Declaración para jQuery

@Component({
  selector: 'app-data-table',
  templateUrl: './data-table.component.html',
  styleUrl: './data-table.component.css'
})
export class DataTableComponent implements OnInit, AfterViewInit {
  @ViewChild('dataTable') table!: ElementRef;

  @Input() isOpen: boolean = false;
  @Output() close = new EventEmitter<void>();
  
  measurements: Measurement[] = [];
  
  @Input() serial: string = '';
  @Input() direction: number = 0;
  @Input() channel: number = 0;
  
  isLoading = false;
  dataTable: any = null;
  
  constructor(private graphicTableService: GraphicTableService) { }
  
  ngOnInit(): void {
    // Cargar datos para tenerlos disponibles
    this.loadData();
  }

  onClose(): void {
    this.close.emit();
  }

  ngOnChanges(): void {
    if (this.serial && this.direction >= 0 && this.channel >= 0) {
      this.updateFilters();
    }
  }
  
  ngAfterViewInit(): void {
    setTimeout(() => {
      if (typeof $ === 'undefined') {
        console.error('jQuery no está disponible');
        return;
      }
      this.initializeDataTable();
    }, 100);
  }
  
  loadData(): void {
    this.isLoading = true;
    
    this.graphicTableService.getTableHistoryBySerialAndComponent(
      this.serial,
      this.direction,
      this.channel,
      0,
      100
    ).subscribe({
      next: (response) => {
        if (response.success && response.data && response.data.content) {
          this.measurements = response.data.content;
          console.log('Datos recibidos:', this.measurements);
          
          // Si la tabla ya está inicializada, actualizamos los datos
          if (this.dataTable) {
            this.updateTableData();
          }
          // Si no está inicializada, los datos quedarán en this.measurements 
          // y serán usados cuando se inicialice la tabla
        } else {
          console.warn('La respuesta no contiene datos válidos:', response);
        }
        this.isLoading = false;
      },
      error: (error) => {
        console.error('Error al cargar las mediciones:', error);
        this.isLoading = false;
      }
    });
  }
  
  initializeDataTable(): void {
    try {
      console.log('Inicializando DataTable...');
      
      // Verificar que el elemento exista
      if (!this.table || !this.table.nativeElement) {
        console.error('El elemento de tabla no está disponible en el DOM');
        return;
      }
      
      // Destruir instancia previa si existe
      if (this.dataTable) {
        this.dataTable.destroy();
      }
      
      // Inicializar con los datos que ya tenemos y configuración responsive
      this.dataTable = $(this.table.nativeElement).DataTable({
        data: this.measurements,  // Usar los datos ya cargados
        columns: [
          { title: 'Equipo', data: 'serialEquipment' },
          { title: 'Valor', data: 'measurementValue' },
          { title: 'Componente', data: 'componentName' },
          { title: 'Fecha Recepción', data: 'dateReception' },
          { title: 'Fecha Medición', data: 'dateMeasurementComponent' },
          { title: 'Alerta', data: 'alertName' },
        ],
        processing: true,
        responsive: true, // Habilitar responsive
        scrollX: true,    // Permitir scroll horizontal en pantallas pequeñas
        autoWidth: false, // Desactivar autoWidth para mejor control responsive
        language: {
          processing: "Procesando...",
          search: "Buscar:",
          lengthMenu: "Mostrar _MENU_ registros",
          info: "Mostrando _START_ a _END_ de _TOTAL_ registros",
          infoEmpty: "Mostrando 0 a 0 de 0 registros",
          infoFiltered: "(filtrado de _MAX_ registros totales)",
          emptyTable: "No hay datos disponibles",
          paginate: {
            first: "Primero",
            previous: "Anterior",
            next: "Siguiente",
            last: "Último"
          }
        }
      });
      
      console.log('DataTable inicializado correctamente con datos');
      
      // Ajustar la tabla cuando la ventana cambie de tamaño
      $(window).on('resize', () => {
        if (this.dataTable) {
          this.dataTable.columns.adjust().draw();
        }
      });
      
    } catch (error) {
      console.error('Error al inicializar DataTable:', error);
    }
  }
  
  updateTableData(): void {
    if (!this.dataTable) {
      console.warn('No se puede actualizar: DataTable no está inicializado');
      return;
    }
    
    try {
      this.dataTable.clear();
      this.dataTable.rows.add(this.measurements).draw();
      // Ajustar columnas después de actualizar los datos
      this.dataTable.columns.adjust().draw();
      console.log('Tabla actualizada con nuevos datos');
    } catch (error) {
      console.error('Error al actualizar la tabla:', error);
    }
  }
  
  // Método para actualizar los filtros y recargar la tabla
  updateFilters(): void {
    if (this.dataTable) {
      this.loadData();
    } else {
      console.warn('DataTable no inicializado, intentando inicializar...');
      this.loadData();
      setTimeout(() => this.initializeDataTable(), 100);
    }
  }
  
  // Método para limpiar los filtros
  clearFilters(): void {
    this.serial = '';
    this.direction = 0;
    this.channel = 0;
    this.updateFilters();
  }
  
  // Método para destruir la tabla cuando el componente se destruye
  ngOnDestroy(): void {
    if (this.dataTable) {
      this.dataTable.destroy();
      this.dataTable = null;
    }
    // Eliminar el evento de resize cuando el componente se destruye
    $(window).off('resize');
  }
}