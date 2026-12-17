import { TestBed } from '@angular/core/testing';
import { Preferences } from '@capacitor/preferences';
import { StorageService } from './storage.service';

describe('StorageService (cifrado en reposo)', () => {
  let storage: StorageService;

  beforeEach(async () => {
    await Preferences.clear();
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    TestBed.configureTestingModule({});
    storage = TestBed.inject(StorageService);
  });

  it('guarda cifrado: el valor crudo no contiene el texto original', async () => {
    await storage.set('tasks:kurt', [{ title: 'Comprar pan', photo: 'data:image/png;base64,AAAA' }]);
    const { value } = await Preferences.get({ key: 'tasks:kurt' });
    expect(value).toMatch(/^enc1:/);
    expect(value).not.toContain('Comprar pan');
    expect(value).not.toContain('data:image');
  });

  it('devuelve lo guardado', async () => {
    await storage.set('k', { a: 1 });
    expect(await storage.get('k', null)).toEqual({ a: 1 });
  });

  it('lee datos antiguos sin cifrar (Unidad 2)', async () => {
    await Preferences.set({ key: 'viejo', value: JSON.stringify(['x']) });
    expect(await storage.get('viejo', [])).toEqual(['x']);
  });

  it('un dato alterado se descarta sin romper la app', async () => {
    await storage.set('k', { a: 1 });
    const { value } = await Preferences.get({ key: 'k' });
    await Preferences.set({ key: 'k', value: (value as string).slice(0, -4) + 'AAAA' });
    expect(await storage.get('k', 'respaldo')).toBe('respaldo');
  });
});
