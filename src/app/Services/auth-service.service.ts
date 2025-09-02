import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { tap } from 'rxjs/operators';
import { environment } from '../../Environment/environment';

@Injectable({
  providedIn: 'root'
})
export class AuthServiceService {
  private readonly apiUrl = environment.apiUrlLogin;
  private tokenTimeout: any;

  constructor(private readonly http: HttpClient) {
    this.initTokenTimeout();
  }

  login(credentials: { user: string, password: string }): Observable<any> {
    return this.http.post(this.apiUrl, credentials).pipe(
      tap((response: any) => {
        if (response?.token) {
          const expirationTime = new Date().getTime() + 30 * 60 * 1000;
          localStorage.setItem('authToken', response.token);
          localStorage.setItem('authToken_expiration', expirationTime.toString());
          this.scheduleTokenRemoval(30 * 60 * 1000);
        }
      })
    );
  }

  isAuthenticated(): boolean {
    const token = localStorage.getItem('authToken');
    const expiration = localStorage.getItem('authToken_expiration');

    if (!token || !expiration) return false;

    const now = new Date().getTime();
    if (now > parseInt(expiration, 10)) {
      this.logout();
      return false;
    }

    return true;
  }

  logout(): void {
    localStorage.removeItem('authToken');
    localStorage.removeItem('authToken_expiration');
    if (this.tokenTimeout) {
      clearTimeout(this.tokenTimeout);
    }
  }

  private scheduleTokenRemoval(delay: number): void {
    if (this.tokenTimeout) {
      clearTimeout(this.tokenTimeout);
    }

    this.tokenTimeout = setTimeout(() => {
      this.logout();
      console.log('Token eliminado automáticamente después de 1 minuto');
    }, delay);
  }

  private initTokenTimeout(): void {
    const expiration = localStorage.getItem('authToken_expiration');
    if (!expiration) return;

    const now = new Date().getTime();
    const remaining = parseInt(expiration, 10) - now;

    if (remaining > 0) {
      this.scheduleTokenRemoval(remaining);
    } else {
      this.logout();
    }
  }
}
