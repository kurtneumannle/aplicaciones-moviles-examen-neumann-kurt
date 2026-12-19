import { Component, inject } from '@angular/core';
import { IonicModule } from '@ionic/angular/lazy';
import { ReportesService } from '../services/reportes.service';

/** Contenedor con la barra de pestañas inferior: Reportes, Nuevo y Resumen. */
@Component({
  selector: 'app-tabs',
  imports: [IonicModule],
  template: `
    <ion-tabs>
      <ion-tab-bar slot="bottom">
        <ion-tab-button tab="reportes" aria-label="Reportes">
          <ion-icon aria-hidden="true" name="list-outline"></ion-icon>
          <ion-label>Reportes</ion-label>
          @if (svc.pendientes() > 0) {
            <ion-badge color="warning" aria-label="{{ svc.pendientes() }} por enviar">{{ svc.pendientes() }}</ion-badge>
          }
        </ion-tab-button>
        <ion-tab-button tab="nuevo" aria-label="Nuevo reporte">
          <ion-icon aria-hidden="true" name="add-circle-outline"></ion-icon>
          <ion-label>Nuevo</ion-label>
        </ion-tab-button>
        <ion-tab-button tab="resumen" aria-label="Resumen">
          <ion-icon aria-hidden="true" name="stats-chart-outline"></ion-icon>
          <ion-label>Resumen</ion-label>
        </ion-tab-button>
      </ion-tab-bar>
    </ion-tabs>
  `,
})
export class TabsPage {
  svc = inject(ReportesService);
}
