import { Component, OnInit, AfterViewInit } from '@angular/core';

import { trigger, state, style, animate, transition } from '@angular/animations';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import Swal from 'sweetalert2';
import { AuthServiceService } from '../../Services/auth-service.service';
import { ParticlesBackgroundComponent } from '../particles-background/particles-background.component';
import { CommonModule } from '@angular/common';

@Component({
  selector: 'app-login',
  templateUrl: './login.component.html',
  standalone: true,
  styleUrl: './login.component.css',
  imports: [FormsModule, ParticlesBackgroundComponent, CommonModule],
  animations: [
    trigger('fadeInOut', [
      state('void', style({ opacity: 0 })),
      transition('void <=> *', animate('300ms ease-in-out')),
    ]),
    trigger('slideInFromLeft', [
      transition(':enter', [
        style({ transform: 'translateX(-100%)', opacity: 0 }),
        animate('500ms ease-out', style({ transform: 'translateX(0)', opacity: 1 }))
      ]),
    ]),
    trigger('slideInFromRight', [
      transition(':enter', [
        style({ transform: 'translateX(100%)', opacity: 0 }),
        animate('500ms ease-out', style({ transform: 'translateX(0)', opacity: 1 }))
      ]),
    ]),
    trigger('zoomIn', [
      transition(':enter', [
        style({ transform: 'scale(0.5)', opacity: 0 }),
        animate('500ms ease-out', style({ transform: 'scale(1)', opacity: 1 }))
      ]),
    ]),
    trigger('pulseAnimation', [
      transition(':enter', [
        style({ transform: 'scale(1)' }),
        animate('300ms ease-in-out', style({ transform: 'scale(1.05)' })),
        animate('300ms ease-in-out', style({ transform: 'scale(1)' }))
      ]),
    ]),
    trigger('loadingAnimation', [
      transition(':enter', [
        style({ opacity: 0 }),
        animate('200ms ease-in', style({ opacity: 1 }))
      ]),
      transition(':leave', [
        animate('200ms ease-out', style({ opacity: 0 }))
      ])
    ])
  ]
})

export class LoginComponent implements OnInit, AfterViewInit {
  user: string = '';
  password: string = '';
  isLoading: boolean = false;
  videoPath: string = '../../../assets/videos/mar3.mp4';
  videoLoaded: boolean = false;

  constructor(
    private readonly router: Router,
    private readonly authService: AuthServiceService
  ) {}

  ngOnInit(): void {
    // Inicialización básica
  }
  
  ngAfterViewInit(): void {
    // Manejo avanzado de reproducción de video
    this.setupBackgroundVideo();
  }
  
  /**
   * Configura el video de fondo con múltiples estrategias para asegurar que se reproduzca
   */
  setupBackgroundVideo(): void {
    const videoElement = document.getElementById('myVideo') as HTMLVideoElement;
    
    if (!videoElement) return;
    
    // Asegurar que está silenciado (crítico para autoplay)
    videoElement.muted = true;    
    // Configurar evento para intentar reproducir cuando el video esté listo
    videoElement.addEventListener('loadeddata', () => {
      this.videoLoaded = true;
      this.attemptAutoplay(videoElement);
    });
    
    // Estrategia alternativa: intentar reproducir después de un breve retraso
    setTimeout(() => {
      if (!this.videoLoaded) {
        this.attemptAutoplay(videoElement);
      }
    }, 500);
    
    // Estrategia de respaldo: reproducir en cualquier interacción con la página
    document.addEventListener('click', () => {
      if (videoElement && videoElement.paused) {
        videoElement.play().catch(err => console.log('Interacción de usuario requerida para reproducir video'));
      }
    }, { once: true });
  }
  
  /**
   * Intenta reproducir el video con manejo de errores
   */
  attemptAutoplay(videoElement: HTMLVideoElement): void {
    // "play" devuelve una promesa
    videoElement.play()
      .then(() => {
        console.log('Video reproducido automáticamente');
      })
      .catch(error => {
        console.warn('No se pudo reproducir el video automáticamente:', error);
        
        // Si falla, configuramos una imagen de fondo estática como respaldo
        document.querySelector('.background-video')?.classList.add('fallback-bg');
      });
  }

  onLogin(): void {
    if (!this.user || !this.password) {
      Swal.fire({
        title: "Error",
        text: "Por favor, ingresa tu correo y contraseña",
        icon: "error"
      });
      return;
    }
    
    // Activar el spinner de carga
    this.isLoading = true;
    
    this.authService.login({ user: this.user, password: this.password }).subscribe({
      next: (response) => {
        // Desactivar el spinner de carga
        this.isLoading = false;
        
        Swal.fire({
          title: "Inicio de sesión exitoso",
          icon: "success",
          timer: 2000
        });
        
        setTimeout(() => {
          this.router.navigate(['/dashboard']);
        }, 1000);
      },
      error: () => {
        // Desactivar el spinner de carga incluso en caso de error
        this.isLoading = false;
        
        Swal.fire({
          title: "Error",
          text: "Correo o contraseña incorrectos",
          icon: "error"
        });
      }
    });
  }
}