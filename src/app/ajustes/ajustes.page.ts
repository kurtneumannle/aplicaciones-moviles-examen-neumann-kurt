import { Component, inject, signal } from '@angular/core';
import { AlertController, IonicModule } from '@ionic/angular/lazy';
import { environment } from '../../environments/environment';
import { AccessibilityService } from '../services/accessibility.service';
import { ReportesService } from '../services/reportes.service';

/** Ajustes: accesibilidad, datos del servidor y borrado de lo guardado en el teléfono. */
@Component({
  selector: 'app-ajustes',
  imports: [IonicModule],
  templateUrl: 'ajustes.page.html',
})
export class AjustesPage {
  a11y = inject(AccessibilityService);
  private svc = inject(ReportesService);
  private alerts = inject(AlertController);

  readonly servidor = environment.apiUrl;
  readonly mensaje = signal('');

  async sincronizar(): Promise<void> {
    const r = await this.svc.sincronizar();
    this.mensaje.set(r.enviados || r.fallidos ? `Enviados: ${r.enviados}. Con error: ${r.fallidos}.` : 'No hay nada pendiente de enviar.');
  }

  async borrarLocal(): Promise<void> {
    const alerta = await this.alerts.create({
      header: 'Borrar datos del teléfono',
      message: 'Se eliminarán los reportes guardados aquí, incluso los que aún no se enviaron.',
      buttons: [
        { text: 'Cancelar', role: 'cancel' },
        {
          text: 'Borrar',
          role: 'destructive',
          handler: async () => {
            await this.svc.limpiarLocal();
            this.mensaje.set('Datos locales eliminados.');
          },
        },
      ],
    });
    await alerta.present();
  }
}
