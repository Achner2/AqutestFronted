import { Component, HostListener, OnInit } from '@angular/core';
import * as Highcharts from 'highcharts';
import { EquipmentService } from '../../Services/equipmentService/equipment.service';
import { Equipment } from '../../interfaces/Equipment';
import { ChangeDetectorRef } from '@angular/core';
import { WebsocketService } from '../../Utils/web-socket.service';
import { AuthServiceService } from '../../Services/auth-service.service';
import { Router } from '@angular/router';


@Component({
  selector: 'app-dashboard',
  templateUrl: './dashboard.component.html',
  styleUrls: ['./dashboard.component.css']
})
export class DashboardComponent implements OnInit {
  Highcharts: typeof Highcharts = Highcharts;
  isSidebarOpen = false;
  isSidebarExpanded = false;
  isRotating = false;


  isLoading = false;
  selectedEquipment: Equipment | null = null;
  componentMetaData: { [key: string]: { address: number; channel: number } } = {};
  serialKey = 0;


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
  maxSelectedComponents = 6; 

  // Datos de sensores
  phMeasurements: any[] = [];
  temperaturaMeasurements: any[] = [];
  cloroMeasurements: any[] = [];
  turbidezMeasurements: any[] = [];
  colorMeasurements: any[] = [];
  flujoMeasurements: any[] = [];


  constructor(private readonly equipmentService: EquipmentService, private cdRef: ChangeDetectorRef,
    private websocketService: WebsocketService,
     private readonly authService: AuthServiceService,
     private router: Router

  ) {}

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
      
      // Solo recupera el estado expandido en pantallas grandes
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

  
  toggleSidebarExpanded(): void {
    this.isSidebarExpanded = !this.isSidebarExpanded;
    
    localStorage.setItem('sidebarExpanded', this.isSidebarExpanded.toString());
  }

  
  



  ngOnInit(): void {
    this.loadEquipments();
    this.websocketService.connect();
    this.checkScreenSize();


  }

  logout() {
    this.authService.logout();
    console.log('Cerrando sesión...'); 
    this.router.navigate(['/login']); 
  }
  
  

  loadEquipments(): void {
    this.isLoading = true;
    this.equipmentService.getAllEquipments().subscribe({
      next: (equipments) => {
        this.allEquipments = equipments;
        this.filteredEquipments = equipments;
        this.isLoading = false;

        if(this.filteredEquipments.length > 0){
          this.selectedSerial = this.filteredEquipments[0].serial;
          this.onEquipmentChange();
        }
      },
      error: (error) => {
        console.error('Error cargando equipos:', error);
        this.isLoading = false;
      }
    });
  }

  onEquipmentChange(): void {
    if (this.selectedSerial ) {
      this.serialKey++;
      this.loadEquipmentData(this.selectedSerial);
      this.websocketService.connectionStatus$.subscribe((status) => {
        if(status){
          this.websocketService.subscribeToMeasurements(this.selectedSerial); // Esperas tener el serial aquí
        }
      });
    }else {
      this.resetSelections();
    }
  }

  dropdownOpen = false;

toggleDropdown() {
  this.dropdownOpen = !this.dropdownOpen;
}

ngOnDestroy() {
  // Desconectar WebSocket al cerrar la aplicación
  this.websocketService.disconnect();
}


  resetSelections(): void {
    this.selectedComponents = {};
    this.equipmentComponents = [];
    this.clearMeasurements();
  }

  loadEquipmentData(serial: string): void {
    this.isLoading = true;

    this.equipmentService.getEquipmentBySerial(serial).subscribe({
      next: (equipment) => {
        this.isLoading = false;
        if (equipment) {
          this.selectedEquipment = equipment;
          this.equipmentComponents = equipment.components || [];
          this.processComponentData(equipment);
        }
      },
      error: (error) => {
        this.isLoading = false;
      }
    });
  }

  processComponentData(equipment: Equipment): void {
    this.availableComponents = [];
    this.selectedComponents = {};
    
    if (!equipment.components || equipment.components.length === 0) return;

    equipment.components.forEach(component => {
      if (!component.status) return;

      const componentKey = this.mapComponentName(component.name.toLowerCase());
      if (componentKey) {
        this.availableComponents.push(componentKey);
        this.selectedComponents[componentKey] = false; 
      }
    });

    this.autoSelectComponents(3)
    this.clearMeasurements();
    this.updateSelectedComponentsData();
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
  
    this.updateSelectedComponentsData();
    this.cdRef.detectChanges(); 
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
  
    this.componentMetaData[key] = {
      address: component.address,
      channel: component.channel
    };
  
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


  //Metodo para seleccionar automaticamente los componentes
  autoSelectComponents(count: number): void {
    let selectedCount = 0;
    
    for(const componentKey of this.availableComponents)
    {
     if(selectedCount < count){
        this.selectedComponents[componentKey] = true;
        selectedCount++;
     }  else {
      break;
      }
    }
  }
}