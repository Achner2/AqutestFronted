import { Component, HostListener} from '@angular/core';
import * as Highcharts from 'highcharts';

@Component({
  selector: 'app-ds',
  templateUrl: './ds.component.html',
  styleUrl: './ds.component.css'
})
export class DsComponent {
 Highcharts: typeof Highcharts = Highcharts;
  isSidebarOpen: boolean = false;
  isSidebarExpanded = false;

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
    this.checkScreenSize();
  }


}
