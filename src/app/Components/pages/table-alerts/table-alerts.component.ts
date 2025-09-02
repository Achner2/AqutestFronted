import { Component, ViewChild, OnInit, HostListener, ElementRef, AfterViewInit } from '@angular/core';
import { TableResponseService } from '../../../Services/tableResponse/table-response.service';
import { AlertTableItem, MeasurementFilter, Measurement } from '../../../interfaces/MeasurementResponse';
import * as XLSX from 'xlsx';
import { jsPDF } from 'jspdf';
import 'jspdf-autotable';
import { Equipment } from '../../../interfaces/Equipment';
import { EquipmentService } from '../../../Services/equipmentService/equipment.service';
import 'datatables.net-responsive';
import 'datatables.net-responsive-dt';


@Component({
  selector: 'app-table-alerts',
  templateUrl: './table-alerts.component.html',
  styleUrls: ['./table-alerts.component.css']
})
export class TableAlertsComponent implements OnInit, AfterViewInit {
  isSidebarOpen: boolean = false;
  isLoading: boolean = false;
  showFilters: boolean = false;
  isSidebarExpanded = false;
  loadAllData: boolean = false; 
  loadingProgress: number = 0; 
  
  searchTerm: string = '';
  filteredEquipments: string[] = [];
  showDropdown: boolean = false;
  serverSide: boolean = true;
  availableComponents: string[] = [];
  equipments: Equipment[] = [];
  equipmentSerials: string[] = [];
  isLoadingEquipments: boolean = false;
  
  dataTable: any;
  alertas: AlertTableItem[] = [];
  
  availableColumns = [
    { value: 'Serial', name: 'Serial' },
    { value: 'Valor', name: 'Valor' },
    { value: 'Componente', name: 'Componente' },
    { value: 'Variable', name: 'Variable' },
    { value: 'Unidades', name: 'Unidades' },
    { value: 'FechaRecepcion', name: 'Fecha Recepción' },
    { value: 'Fechaemedicion', name: 'Fecha Medición' },
    { value: 'Estado', name: 'Estado' },
    { value: 'TipoMedicion', name: 'Tipo Medición' },
    { value: 'Icono', name: 'Icono' }
  ];
  
  toggleSidebarExpanded(): void {
    this.isSidebarExpanded = !this.isSidebarExpanded;
    localStorage.setItem('sidebarExpanded', this.isSidebarExpanded.toString());
  }
  
  @HostListener('window:resize', ['$event'])
  onResize(event: any) {
    this.checkScreenSize();
  }
  
  checkScreenSize(): void {
    const width = window.innerWidth;
    
    if (width < 768) {
      this.isSidebarOpen = false;
      this.isSidebarExpanded = false;
      localStorage.setItem('sidebarExpanded', 'false');
    } else {
      this.isSidebarOpen = true;
      
      const savedExpandedState = localStorage.getItem('sidebarExpanded');
      if (savedExpandedState) {
        this.isSidebarExpanded = savedExpandedState === 'true';
      } else {
        this.isSidebarExpanded = false;
      }
    }
  }
  
  toggleSidebar(): void {
    this.isSidebarOpen = !this.isSidebarOpen;
  }
  
  columnas: string[] = [
    'Serial', 'Componente', 'Valor', 'Unidades', 'FechaRecepcion',
    'Fechaemedicion', 'Estado', 'TipoMedicion', 'Icono'
  ];
  
  totalItems: number = 0;
  pageSize: number = 10;
  currentPage: number = 0;
  
  filters: MeasurementFilter = {
    serialEquipment: null,
    dateMeasurementComponentStart: null,
    dateMeasurementComponentEnd: null,
    alertCode: null,
    measurementValueStart: null,
    measurementValueEnd: null,
    directionComponent: null,
    channelComponent: null,
    includeAllAlerts: false,
    excludeAlertCode00: true,
    componentName: null
  };
  
  @ViewChild('dataTableElement') dataTableElement!: ElementRef;
  
  constructor(
    private readonly measurementService: TableResponseService,
    private readonly equipmentService: EquipmentService
  ) {}
  
  ngOnInit(): void {
    this.loadEquipments();
    this.checkScreenSize();
  }
  
  ngAfterViewInit() {
    setTimeout(() => {
      this.initializeDataTable();
    }, 0);
  }
  
  initializeDataTable(): void {
    if (this.dataTable) {
      this.dataTable.destroy();
    }
    
    const columns = this.columnas.map(col => {
      const colInfo = this.availableColumns.find(c => c.value === col);
      return {
        title: colInfo ? colInfo.name : col,
        data: col,
        name: col,
        visible: true,
        render: (data: any, type: string, row: any) => {
          if (col === 'Estado') {
            let className = '';
            if (data === 'Bajo-Bajo' || data === 'Alto-Alto') {
              className = 'bg-red-50 text-red-700 ring-1 ring-red-600/10';
            } else if (data === 'Bajo' || data === 'Alto') {
              className = 'bg-yellow-50 text-yellow-700 ring-1 ring-yellow-600/10';
            } else if (data === 'Normal') {
              className = 'bg-green-50 text-green-700 ring-1 ring-green-600/10';
            } else if (data === 'Resuelta') {
              className = 'bg-blue-50 text-blue-700 ring-1 ring-blue-600/10';
            }
            return `<span class="${className} px-2.5 py-0.5 text-xs font-medium rounded-full">${data}</span>`;
          } else if (col === 'Icono') {
            return `<i class="fas ${row.alertIcon}" style="color: ${row.alertColorHex}; font-size: 1.125rem;"></i>`;
          }
          return data;
        }
      };
    });
    
    if (this.serverSide) {
      this.dataTable = $(this.dataTableElement.nativeElement).DataTable({
        columns: columns,
        processing: true,
        serverSide: true,
        pageLength: this.pageSize,
        lengthMenu: [7, 10, 20, 50, 100],
        searching: false,
        ordering: true,
        info: true,
        responsive: true,
        language: {
          url: '//cdn.datatables.net/plug-ins/1.10.25/i18n/Spanish.json',
          processing: '<div class="spinner-border text-primary" role="status"><span class="sr-only">Cargando...</span></div>'
        },
        ajax: (params: any, callback: Function) => {
          this.currentPage = params.start / params.length;
          this.pageSize = params.length;
          this.isLoading = true;
          this.measurementService.getTableHistoryByFilters(this.currentPage, this.pageSize, this.filters)
            .subscribe({
              next: (response) => {
                const mappedData = this.mapMeasurementsToTableItems(response.data.content);
                this.alertas = mappedData;
                this.totalItems = response.data.totalElements;
                
                callback({
                  draw: params.draw,
                  recordsTotal: response.data.totalElements,
                  recordsFiltered: response.data.totalElements,
                  data: mappedData
                });
                
                this.isLoading = false;
              },
              error: (error) => {
                console.error('Error al cargar los datos:', error);
                callback({
                  draw: params.draw,
                  recordsTotal: 0,
                  recordsFiltered: 0,
                  data: []
                });
                this.isLoading = false;
              }
            });
        }
      });
    } else {
      this.dataTable = $(this.dataTableElement.nativeElement).DataTable({
        data: this.alertas,
        columns: columns,
        pageLength: this.pageSize,
        lengthMenu: [7, 10, 20, 50, 100],
        searching: false,
        ordering: true,
        info: true,
        responsive: true,
        language: {
          url: '//cdn.datatables.net/plug-ins/1.10.25/i18n/Spanish.json'
        }
      });
      
      if (!this.serverSide) {
        this.loadAllHistoricalData();
      }
    }
  }
  
  loadEquipments(): void {
    this.isLoadingEquipments = true;
    this.equipmentService.getAllEquipments().subscribe({
      next: (data) => {
        this.equipments = data;
        this.equipmentSerials = data.map(eq => eq.serial);
        this.filteredEquipments = [...this.equipmentSerials];
        this.isLoadingEquipments = false;
      },
      error: (error) => {
        console.error('Error loading equipments:', error);
        this.isLoadingEquipments = false;
      }
    });
  }
  
  filterEquipments(): void {
    if (!this.searchTerm) {
      this.filteredEquipments = [...this.equipmentSerials];
    } else {
      this.filteredEquipments = this.equipmentSerials.filter(
        serial => serial.toLowerCase().includes(this.searchTerm.toLowerCase())
      );
    }
  }
  
  selectEquipment(serial: string | null): void {
    this.filters.serialEquipment = serial;
    this.searchTerm = serial || '';
    this.showDropdown = false;
    
    if (this.dataTable) {
      this.dataTable.ajax.reload();
    }
  }
    @HostListener('document:click', ['$event'])
  onDocumentClick(event: MouseEvent): void {
    const target = event.target as HTMLElement;
    if (!target.closest('.relative')) {
      this.showDropdown = false;
    }
  }
  
  onSerialSelected(event: Event): void {
    const select = event.target as HTMLSelectElement;
    this.filters.serialEquipment = select.value || null;
    
    if (this.dataTable) {
      this.dataTable.ajax.reload();
    }
  }
  
  toggleFilters(): void {
    this.showFilters = !this.showFilters;
  }
  
  isColumnVisible(column: string): boolean {
    return this.columnas.includes(column);
  }
  
  toggleColumn(column: string): void {
    if (this.isColumnVisible(column)) {
      this.columnas = this.columnas.filter(col => col !== column);
    } else {
      const allColumns = this.availableColumns.map(c => c.value);
      const index = allColumns.indexOf(column);
      
      let inserted = false;
      for (let i = 0; i < this.columnas.length; i++) {
        const currentIndex = allColumns.indexOf(this.columnas[i]);
        if (currentIndex > index) {
          this.columnas.splice(i, 0, column);
          inserted = true;
          break;
        }
      }
      
      if (!inserted) {
        this.columnas.push(column);
      }
    }
    
    if (this.dataTable) {
      const columnIndex = this.dataTable.column(`${column}:name`).index();
      if (columnIndex !== undefined) {
        this.dataTable.column(columnIndex).visible(this.isColumnVisible(column));
        this.dataTable.columns.adjust().draw();
      }
    }
  }
  
  toggleLoadAllData(): void {
    this.loadAllData = !this.loadAllData;
    this.serverSide = !this.loadAllData;
    this.initializeDataTable();
  }
  
  loadAllHistoricalData(): void {
    this.isLoading = true;
    this.loadingProgress = 0;
    const allRecords: Measurement[] = [];
    const pageSize = 1000;
    let currentPage = 0;
    
    const fetchNextPage = () => {
      this.measurementService.getTableHistoryByFilters(currentPage, pageSize, this.filters)
        .subscribe({
          next: (response) => {
            const pageData = response.data.content;
            allRecords.push(...pageData);
            
            const totalCount = response.data.totalElements;
            this.loadingProgress = Math.min(100, Math.round((allRecords.length / totalCount) * 100));
            
            if (pageData.length === pageSize && currentPage * pageSize + pageData.length < totalCount) {
              currentPage++;
              setTimeout(() => fetchNextPage(), 100);
            } else {
              this.alertas = this.mapMeasurementsToTableItems(allRecords);
              this.totalItems = totalCount;
              this.isLoading = false;
              
              if (this.dataTable) {
                this.dataTable.clear();
                this.dataTable.rows.add(this.alertas);
                this.dataTable.draw();
              }
            }
          },
          error: (error) => {
            console.error('Error al cargar datos históricos:', error);
            this.isLoading = false;
          }
        });
    };
    
    fetchNextPage();
  }
  
  mapMeasurementsToTableItems(measurements: Measurement[]): AlertTableItem[] {
    return measurements.map(item => ({
      Serial: item.serialEquipment,
      Componente: item.componentName,
      Variable: item.variableName,
      Unidades: item.variableUnits,
      FechaRecepcion: new Date(item.dateReception).toLocaleString(),
      Fechaemedicion: new Date(item.dateMeasurementComponent).toLocaleString(),
      Valor: item.measurementValue,
      Estado: item.alertName,
      TipoMedicion: item.measurementTypeName,
      TipoAlerta: item.alertName,
      alertIcon: item.alertIcon,
      alertColorHex: item.alertColorHex
    }));
  }
  
  exportarExcel(): void {
    if (this.serverSide) {
      this.isLoading = true;
      this.measurementService.getTableHistoryByFilters(0, this.totalItems, this.filters)
        .subscribe({
          next: (response) => {
            const allData = this.mapMeasurementsToTableItems(response.data.content);
            this.doExportExcel(allData);
            this.isLoading = false;
          },
          error: (error) => {
            console.error('Error al cargar datos para exportar:', error);
            this.isLoading = false;
          }
        });
    } else {
      this.doExportExcel(this.alertas);
    }
  }
  
  doExportExcel(data: AlertTableItem[]): void {
    const visibleData = data.map(item => {
      const exportItem: any = {};
      this.columnas.forEach(col => {
        if (col !== 'Icono') {
          exportItem[col] = item[col as keyof AlertTableItem];
        }
      });
      return exportItem;
    });
    
    const ws: XLSX.WorkSheet = XLSX.utils.json_to_sheet(visibleData);
    const wb: XLSX.WorkBook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Alertas');
    XLSX.writeFile(wb, 'alertas.xlsx');
  }
  
  exportarPDF(): void {
    if (this.serverSide) {
      this.isLoading = true;
      this.measurementService.getTableHistoryByFilters(0, this.totalItems, this.filters)
        .subscribe({
          next: (response) => {
            const allData = this.mapMeasurementsToTableItems(response.data.content);
            this.doExportPDF(allData);
            this.isLoading = false;
          },
          error: (error) => {
            console.error('Error al cargar datos para exportar:', error);
            this.isLoading = false;
          }
        });
    } else {
      this.doExportPDF(this.alertas);
    }
  }
  
  doExportPDF(data: AlertTableItem[]): void {
    const doc = new jsPDF();
    
    const visibleColumns = this.columnas.filter(col => col !== 'Icono');
    const headers = [visibleColumns.map(col => {
      const colInfo = this.availableColumns.find(c => c.value === col);
      return colInfo ? colInfo.name : col;
    })];
    
    const rows = data.map(item => {
      return visibleColumns.map(col => {
        return item[col as keyof AlertTableItem]?.toString() || '';
      });
    });
    
    (doc as any).autoTable({
      head: headers,
      body: rows,
      theme: 'striped',
    });
    
    doc.save('alertas.pdf');
  }
  
  imprimir(): void {
    window.print();
  }
  
  resolverAlerta(alerta: AlertTableItem): void {
    alerta.Estado = 'Resuelta';
    
    if (this.dataTable) {
      const index = this.alertas.findIndex(a => 
        a.Serial === alerta.Serial &&
        a.Componente === alerta.Componente &&
        a.Fechaemedicion === alerta.Fechaemedicion
      );
      
      if (index !== -1) {
        this.dataTable.row(index).data(alerta).draw(false);
      }
    }
  }

  aplicarFiltros(): void {
    if (this.dataTable) {
      this.dataTable.ajax.reload();
    }
  }
  
  limpiarFiltros(): void {
    this.filters = {
      serialEquipment: null,
      dateMeasurementComponentStart: null,
      dateMeasurementComponentEnd: null,
      alertCode: null,
      measurementValueStart: null,
      measurementValueEnd: null,
      directionComponent: null,
      channelComponent: null,
      includeAllAlerts: false,
      excludeAlertCode00: true,
      componentName: null
    };
    this.searchTerm = '';
    
    if (this.dataTable) {
      this.dataTable.ajax.reload();
    }
  }
}