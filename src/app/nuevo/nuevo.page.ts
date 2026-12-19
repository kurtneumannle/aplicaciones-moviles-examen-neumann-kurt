import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { IonicModule, ToastController } from '@ionic/angular/lazy';
import { Subject, forkJoin, switchMap } from 'rxjs';
import { CATEGORIAS, Clima, GeoPoint, PRIORIDADES } from '../models/reporte.model';
import { CameraService } from '../services/camera.service';
import { EnriquecimientoService } from '../services/enriquecimiento.service';
import { HapticsService } from '../services/haptics.service';
import { LocationService } from '../services/location.service';
import { DuplicadoError, ReportesService } from '../services/reportes.service';

/** Formulario de nuevo reporte: datos, foto (cámara), ubicación (GPS) y enriquecimiento automático. */
@Component({
  selector: 'app-nuevo',
  imports: [IonicModule, ReactiveFormsModule],
  templateUrl: 'nuevo.page.html',
})
export class NuevoPage {
  private fb = inject(FormBuilder);
  private svc = inject(ReportesService);
  private camara = inject(CameraService);
  private gps = inject(LocationService);
  private enriquecimiento = inject(EnriquecimientoService);
  private haptics = inject(HapticsService);
  private toasts = inject(ToastController);
  private router = inject(Router);

  readonly categorias = CATEGORIAS;
  readonly prioridades = PRIORIDADES;

  readonly form = this.fb.nonNullable.group({
    titulo: ['', [Validators.required, Validators.minLength(5), Validators.maxLength(60)]],
    descripcion: ['', [Validators.required, Validators.minLength(10), Validators.maxLength(300)]],
    categoria: ['bache' as (typeof CATEGORIAS)[number]['valor'], Validators.required],
    prioridad: ['media' as (typeof PRIORIDADES)[number]['valor'], Validators.required],
  });

  readonly foto = signal<string | null>(null);
  readonly ubicacion = signal<GeoPoint | null>(null);
  readonly direccion = signal<string | null>(null);
  readonly clima = signal<Clima | null>(null);
  readonly buscandoDatos = signal(false);
  readonly guardando = signal(false);
  readonly mensaje = signal('');

  private readonly ubicacion$ = new Subject<GeoPoint>();

  constructor() {
    // switchMap: si la persona vuelve a pedir su ubicación, se cancela la consulta anterior y solo cuenta la última
    this.ubicacion$
      .pipe(switchMap(p => forkJoin({ direccion: this.enriquecimiento.direccion(p), clima: this.enriquecimiento.clima(p) })))
      .subscribe(({ direccion, clima }) => {
        this.direccion.set(direccion);
        this.clima.set(clima);
        this.buscandoDatos.set(false);
      });
  }

  campoInvalido(nombre: 'titulo' | 'descripcion'): boolean {
    const c = this.form.controls[nombre];
    return c.invalid && (c.dirty || c.touched);
  }

  async tomarFoto(): Promise<void> {
    const r = await this.camara.takePhoto();
    if (r.ok) {
      this.foto.set(r.dataUrl);
      this.mensaje.set('Foto agregada.');
    } else if (r.reason !== 'cancelled') {
      this.mensaje.set(r.message);
    }
  }

  quitarFoto(): void {
    this.foto.set(null);
  }

  async usarUbicacion(): Promise<void> {
    this.mensaje.set('Buscando tu ubicación...');
    const r = await this.gps.getCurrentLocation();
    if (!r.ok) {
      this.mensaje.set(r.message);
      return;
    }
    this.ubicacion.set(r.point);
    this.direccion.set(null);
    this.clima.set(null);
    this.buscandoDatos.set(true);
    this.mensaje.set('Ubicación obtenida. Buscando dirección y clima...');
    this.ubicacion$.next(r.point);
  }

  coordenadas(): string {
    const u = this.ubicacion();
    return u ? LocationService.format(u) : '';
  }

  async guardar(): Promise<void> {
    if (this.guardando()) {
      return; // evita enviar dos veces por doble toque
    }
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.mensaje.set('Revisa los campos marcados.');
      return;
    }
    this.guardando.set(true);
    try {
      const v = this.form.getRawValue();
      await this.svc.crear({
        titulo: v.titulo.trim(),
        descripcion: v.descripcion.trim(),
        categoria: v.categoria,
        prioridad: v.prioridad,
        foto: this.foto() ?? undefined,
        ubicacion: this.ubicacion() ?? undefined,
        direccion: this.direccion() ?? undefined,
        clima: this.clima() ?? undefined,
      });
      await this.haptics.exito();
      await this.aviso('Reporte guardado', 'success');
      this.limpiar();
      await this.router.navigateByUrl('/tabs/reportes');
    } catch (e) {
      await this.haptics.error();
      if (e instanceof DuplicadoError) {
        this.mensaje.set('Ya enviaste un reporte igual en este lugar. Revisa la lista antes de crear otro.');
        await this.aviso('Ese reporte ya existe', 'warning');
      } else {
        this.mensaje.set('No se pudo guardar el reporte.');
      }
    } finally {
      this.guardando.set(false);
    }
  }

  private limpiar(): void {
    this.form.reset({ titulo: '', descripcion: '', categoria: 'bache', prioridad: 'media' });
    this.foto.set(null);
    this.ubicacion.set(null);
    this.direccion.set(null);
    this.clima.set(null);
    this.mensaje.set('');
  }

  private async aviso(message: string, color: string): Promise<void> {
    // Sin await: si el archivo del aviso no se pudo cargar (sin red en el navegador), el flujo no debe quedar esperándolo
    this.toasts.create({ message, color, duration: 2200, position: 'top' }).then(t => t.present()).catch(() => undefined);
  }
}
