import { Injectable } from '@angular/core';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Observable, throwError } from 'rxjs';
import { catchError, retry, map } from 'rxjs/operators';
import { Measurement, ApiResponse } from '../../interfaces/measurement';
import { environment } from '../../../Environment/environment';

@Injectable({
  providedIn: 'root'
})
export class MeasurementService {
  private readonly API_URL = environment.apiMeasurements

  constructor(private http: HttpClient) {}

  getLatestMeasurement(serialNumber: string): Observable<ApiResponse> {
    return this.http.get<ApiResponse>(`${this.API_URL}/GetLatestByEquipment`, {
      params: { serial: serialNumber }
    }).pipe(
      retry(3),
      map(response => ({
        ...response,
        data: response.data.map(measurement => this.transformMeasurement(measurement))
      })),
      catchError(this.handleError)
    );
  }

  getMeasurementHistory(serialNumber: string, startDate: string, endDate: string): Observable<ApiResponse> {
    return this.http.get<ApiResponse>(`${this.API_URL}/history`, {
      params: {
        serial: serialNumber,
        startDate,
        endDate
      }
    }).pipe(
      retry(3),
      map(response => ({
        ...response,
        data: response.data.map(measurement => this.transformMeasurement(measurement))
      })),
      catchError(this.handleError)
    );
  }

  private transformMeasurement(measurement: Measurement): Measurement {
    return {
      ...measurement,
      variableValueMax: Number(measurement.variableValueMax) || 0, 
      variableValueMin: Number(measurement.variableValueMin) || 0,    };
  }

  private handleError(error: HttpErrorResponse) {
    let errorMessage = 'An error occurred';
    if (error.error instanceof ErrorEvent) {
      errorMessage = `Error: ${error.error.message}`;
    } else {
      errorMessage = `Error Code: ${error.status}\nMessage: ${error.message}`;
    }
    return throwError(() => new Error(errorMessage));
  }
}
