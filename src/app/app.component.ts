import { Component, inject } from '@angular/core';
import { AlertController } from '@ionic/angular/lazy';
import { RedService } from './services/red.service';
import { ReportesService } from './services/reportes.service';

@Component({
  selector: 'app-root',
  templateUrl: 'app.component.html',
  standalone: false,
})
export class AppComponent {
  red = inject(RedService);
  reportes = inject(ReportesService);
  private alerts = inject(AlertController);

  async sincronizar(): Promise<void> {
    await this.reportes.sincronizar();
  }

  async acercaDe(): Promise<void> {
    const alerta = await this.alerts.create({
      header: 'GeoReporte',
      message: 'App para reportar incidencias urbanas en terreno: foto, ubicación GPS, dirección y clima. Examen transversal, Desarrollo de aplicaciones móviles, IPSS.',
      buttons: ['Cerrar'],
    });
    await alerta.present();
  }
}
