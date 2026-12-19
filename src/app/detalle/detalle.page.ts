import { DatePipe } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { AlertController, IonicModule, ToastController } from '@ionic/angular/lazy';
import { CATEGORIAS, PRIORIDADES, Reporte, colorPrioridad, etiquetaCategoria } from '../models/reporte.model';
import { HapticsService } from '../services/haptics.service';
import { ReportesService } from '../services/reportes.service';

/** Detalle de un reporte (ruta /reporte/:id): ver, editar y eliminar con confirmación. */
@Component({
  selector: 'app-detalle',
  imports: [IonicModule, ReactiveFormsModule, DatePipe, RouterLink],
  templateUrl: 'detalle.page.html',
})
export class DetallePage {
  private svc = inject(ReportesService);
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private alerts = inject(AlertController);
  private toasts = inject(ToastController);
  private haptics = inject(HapticsService);
  private fb = inject(FormBuilder);

  readonly reporte = signal<Reporte | null>(null);
  readonly editando = signal(false);
  readonly categorias = CATEGORIAS;
  readonly prioridades = PRIORIDADES;
  readonly form = this.fb.nonNullable.group({
    titulo: ['', [Validators.required, Validators.minLength(5), Validators.maxLength(60)]],
    descripcion: ['', [Validators.required, Validators.minLength(10), Validators.maxLength(300)]],
    categoria: ['bache' as Reporte['categoria'], Validators.required],
    prioridad: ['media' as Reporte['prioridad'], Validators.required],
  });

  etiqueta = etiquetaCategoria;
  color = colorPrioridad;

  async ionViewWillEnter(): Promise<void> {
    await this.svc.cargar();
    this.reporte.set(this.svc.obtener(this.route.snapshot.paramMap.get('id') ?? '') ?? null);
    this.editando.set(false);
  }

  editar(): void {
    const r = this.reporte();
    if (r) {
      this.form.reset({ titulo: r.titulo, descripcion: r.descripcion, categoria: r.categoria, prioridad: r.prioridad });
      this.editando.set(true);
    }
  }

  async guardarCambios(): Promise<void> {
    const r = this.reporte();
    if (!r || this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    await this.svc.actualizar(r.id, this.form.getRawValue());
    this.reporte.set(this.svc.obtener(r.id) ?? null);
    this.editando.set(false);
    await this.haptics.exito();
    await this.aviso('Cambios guardados');
  }

  async confirmarEliminar(): Promise<void> {
    const r = this.reporte();
    if (!r) {
      return;
    }
    const alerta = await this.alerts.create({
      header: 'Eliminar reporte',
      message: `¿Eliminar «${r.titulo}»? Esta acción no se puede deshacer.`,
      buttons: [
        { text: 'Cancelar', role: 'cancel' },
        {
          text: 'Eliminar',
          role: 'destructive',
          handler: async () => {
            await this.svc.eliminar(r.id);
            await this.haptics.exito();
            await this.aviso('Reporte eliminado');
            await this.router.navigateByUrl('/tabs/reportes');
          },
        },
      ],
    });
    await alerta.present();
  }

  private async aviso(message: string): Promise<void> {
    // Sin await: si el archivo del aviso no se pudo cargar (sin red en el navegador), el flujo no debe quedar esperándolo
    this.toasts.create({ message, color: 'success', duration: 2000, position: 'top' }).then(t => t.present()).catch(() => undefined);
  }
}
