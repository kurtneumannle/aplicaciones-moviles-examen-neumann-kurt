import { Component, computed, inject, signal, OnDestroy, OnInit } from '@angular/core';
import { RouterLink } from '@angular/router';
import { IonicModule } from '@ionic/angular/lazy';
import { Subject, Subscription, debounceTime, distinctUntilChanged } from 'rxjs';
import { CATEGORIAS, Categoria, Reporte, colorPrioridad, etiquetaCategoria, iconoCategoria } from '../models/reporte.model';
import { RedService } from '../services/red.service';
import { ReportesService } from '../services/reportes.service';

const POR_PAGINA = 10;

/** Lista de reportes: búsqueda con espera, filtro por categoría, paginación infinita y pull-to-refresh. */
@Component({
  selector: 'app-reportes',
  imports: [IonicModule, RouterLink],
  templateUrl: 'reportes.page.html',
})
export class ReportesPage implements OnInit, OnDestroy {
  svc = inject(ReportesService);
  red = inject(RedService);

  readonly categorias = CATEGORIAS;
  readonly texto = signal('');
  readonly categoria = signal<Categoria | null>(null);
  private readonly pagina = signal(1);

  readonly filtrados = computed(() => ReportesService.filtrar(this.svc.reportes(), this.texto(), this.categoria()));
  readonly visibles = computed(() => this.filtrados().slice(0, this.pagina() * POR_PAGINA));
  readonly hayMas = computed(() => this.visibles().length < this.filtrados().length);

  private readonly escrito$ = new Subject<string>();
  private suscripcion?: Subscription;

  ngOnInit(): void {
    // Espera 300 ms tras la última tecla antes de filtrar: evita recalcular la lista en cada letra
    this.suscripcion = this.escrito$.pipe(debounceTime(300), distinctUntilChanged()).subscribe(t => {
      this.texto.set(t);
      this.pagina.set(1);
    });
  }

  ngOnDestroy(): void {
    this.suscripcion?.unsubscribe();
  }

  async ionViewWillEnter(): Promise<void> {
    await this.svc.cargar();
  }

  alEscribir(ev: Event): void {
    this.escrito$.next((ev as CustomEvent<{ value?: string | null }>).detail.value ?? '');
  }

  elegirCategoria(c: Categoria): void {
    this.categoria.update(actual => (actual === c ? null : c));
    this.pagina.set(1);
  }

  limpiarFiltros(): void {
    this.texto.set('');
    this.categoria.set(null);
    this.pagina.set(1);
  }

  async refrescar(ev: Event): Promise<void> {
    await this.svc.sincronizar();
    await this.svc.cargar(true);
    (ev.target as HTMLIonRefresherElement).complete();
  }

  masResultados(ev: Event): void {
    this.pagina.update(p => p + 1);
    (ev.target as HTMLIonInfiniteScrollElement).complete();
  }

  reintentar(): Promise<void> {
    return this.svc.cargar(true);
  }

  etiqueta = etiquetaCategoria;
  icono = iconoCategoria;
  color = colorPrioridad;
  identificar(_: number, r: Reporte): string {
    return r.id;
  }
}
