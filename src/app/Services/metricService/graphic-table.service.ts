import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { MeasurementResponse } from '../../interfaces/table-graphic';
import { environment } from '../../../Environment/environment';

@Injectable({
  providedIn: 'root'
})
export class GraphicTableService {
  private baseUrl = environment.apiMeasurements;

  constructor(private http: HttpClient) {}

  getTableHistoryBySerialAndComponent(
    serial: string,
    direction: number,
    channel: number,
    page: number = 0,
    pageSize: number = 10
  ): Observable<MeasurementResponse> {
    const params = new HttpParams()
      .set('serial', serial)
      .set('direction', direction.toString())
      .set('channel', channel.toString())
      .set('page', page.toString())
      .set('pageSize', pageSize.toString());

    return this.http.get<MeasurementResponse>(`${this.baseUrl}/GetTableHistoryByEquipmentComponent`, { params });
  }

  getSensorData(sensorType: string): Observable<any[]> {
    const params = new HttpParams().set('sensorType', sensorType);
    return this.http.get<any[]>(`${this.baseUrl}/SensorData`, { params });
  }
}