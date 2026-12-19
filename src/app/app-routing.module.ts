import { NgModule } from '@angular/core';
import { PreloadAllModules, RouterModule, Routes } from '@angular/router';

const routes: Routes = [
  {
    // Pestañas inferiores: Reportes, Nuevo, Resumen
    path: 'tabs',
    loadComponent: () => import('./tabs/tabs.page').then(m => m.TabsPage),
    children: [
      { path: 'reportes', loadComponent: () => import('./reportes/reportes.page').then(m => m.ReportesPage) },
      { path: 'nuevo', loadComponent: () => import('./nuevo/nuevo.page').then(m => m.NuevoPage) },
      { path: 'resumen', loadComponent: () => import('./resumen/resumen.page').then(m => m.ResumenPage) },
      { path: '', redirectTo: 'reportes', pathMatch: 'full' },
    ],
  },
  // Detalle de un reporte, con su id en la ruta
  { path: 'reporte/:id', loadComponent: () => import('./detalle/detalle.page').then(m => m.DetallePage) },
  { path: 'ajustes', loadComponent: () => import('./ajustes/ajustes.page').then(m => m.AjustesPage) },
  { path: '', redirectTo: 'tabs/reportes', pathMatch: 'full' },
];

@NgModule({
  imports: [RouterModule.forRoot(routes, { preloadingStrategy: PreloadAllModules })],
  exports: [RouterModule],
})
export class AppRoutingModule {}
