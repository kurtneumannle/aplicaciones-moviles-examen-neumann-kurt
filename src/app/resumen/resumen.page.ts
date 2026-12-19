import { Component, computed, inject } from '@angular/core';
import { IonicModule } from '@ionic/angular/lazy';
import { CATEGORIAS, PRIORIDADES } from '../models/reporte.model';
import { ReportesService } from '../services/reportes.service';

/** Resumen numérico de los reportes y lista de los que tienen ubicación (con enlace al mapa de OpenStreetMap). */
@Component({
  selector: 'app-resumen',
  imports: [IonicModule],
  templateUrl: 'resumen.page.html',
})
export class ResumenPage {
  svc = inject(ReportesService);

  readonly total = computed(() => this.svc.reportes().length);
  readonly porCategoria = computed(() =>
    CATEGORIAS.map(c => ({ ...c, cantidad: this.svc.reportes().filter(r => r.categoria === c.valor).length }))
  );
  readonly porPrioridad = computed(() =>
    PRIORIDADES.map(p => ({ ...p, cantidad: this.svc.reportes().filter(r => r.prioridad === p.valor).length }))
  );
  readonly conUbicacion = computed(() => this.svc.reportes().filter(r => r.ubicacion));
  readonly maximo = computed(() => Math.max(1, ...this.porCategoria().map(c => c.cantidad)));

  async ionViewWillEnter(): Promise<void> {
    await this.svc.cargar();
  }

  porcentaje(cantidad: number): number {
    return Math.round((cantidad / this.maximo()) * 100);
  }

  enlaceMapa(lat: number, lng: number): string {
    return `https://www.openstreetmap.org/?mlat=${lat}&mlon=${lng}#map=17/${lat}/${lng}`;
  }
}
