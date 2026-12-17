import { TestBed } from '@angular/core/testing';
import { AccessibilityService } from './accessibility.service';

describe('AccessibilityService', () => {
  beforeEach(() => localStorage.removeItem('a11y'));

  it('aplica las clases y recuerda las preferencias', () => {
    const service = TestBed.inject(AccessibilityService);
    service.setLargeText(true);
    service.setHighContrast(true);
    expect(document.documentElement.classList.contains('large-text')).toBe(true);
    expect(document.documentElement.classList.contains('high-contrast')).toBe(true);
    expect(JSON.parse(localStorage.getItem('a11y')!)).toEqual({ largeText: true, highContrast: true });
    service.setLargeText(false);
    expect(document.documentElement.classList.contains('large-text')).toBe(false);
  });

  it('un valor dañado en el almacenamiento no rompe la app', () => {
    localStorage.setItem('a11y', '{mal');
    expect(TestBed.inject(AccessibilityService).largeText()).toBe(false);
  });
});
