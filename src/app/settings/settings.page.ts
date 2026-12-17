import { Component, inject, signal } from '@angular/core';
import { AccessibilityService } from '../services/accessibility.service';
import { CalendarService } from '../services/calendar.service';
import { NotificationService } from '../services/notification.service';
import { TaskService } from '../services/task.service';

@Component({
  selector: 'app-settings',
  templateUrl: 'settings.page.html',
  styleUrls: ['settings.page.scss'],
  standalone: false,
})
export class SettingsPage {
  notifications = inject(NotificationService);
  calendar = inject(CalendarService);
  a11y = inject(AccessibilityService);
  private tasks = inject(TaskService);

  /** Mensaje de estado; se anuncia a los lectores de pantalla (aria-live). */
  readonly message = signal('');

  async enablePush(): Promise<void> {
    const status = await this.notifications.enable();
    const texts: Record<string, string> = {
      demo: 'Modo demostración: en el navegador no hay Firebase, puedes simular una notificación.',
      activo: 'Notificaciones activadas.',
      denegado: 'Permiso denegado. Actívalo en los ajustes del teléfono.',
      error: 'No se pudieron activar las notificaciones.',
    };
    this.message.set(texts[status] ?? '');
  }

  async importEvents(): Promise<void> {
    try {
      const added = await this.tasks.importFromCalendar();
      this.message.set(added ? `${added} evento(s) importado(s) como tareas.` : 'No hay eventos nuevos para importar.');
    } catch {
      this.message.set('No se pudo leer el calendario. Revisa la conexión y el token.');
    }
  }
}
