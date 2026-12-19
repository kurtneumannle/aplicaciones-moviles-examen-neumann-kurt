import { TestBed } from '@angular/core/testing';
import { NETWORK_PLUGIN, RedPlugin, RedService } from './red.service';

describe('RedService', () => {
  it('lee el estado inicial y avisa los cambios', async () => {
    let aviso: (s: { connected: boolean }) => void = () => undefined;
    const plugin: RedPlugin = {
      getStatus: async () => ({ connected: false }),
      addListener: async cb => {
        aviso = cb;
      },
    };
    TestBed.configureTestingModule({ providers: [{ provide: NETWORK_PLUGIN, useValue: plugin }] });
    const red = TestBed.inject(RedService);
    const cambios: boolean[] = [];
    red.cambios.subscribe(c => cambios.push(c));
    await vi.waitFor(() => expect(red.online()).toBe(false));
    aviso({ connected: true });
    expect(red.online()).toBe(true);
    expect(cambios).toEqual([true]);
  });

  it('si el plugin falla, asume que hay conexión', async () => {
    const plugin: RedPlugin = { getStatus: async () => Promise.reject(new Error('sin plugin')), addListener: async () => undefined };
    TestBed.configureTestingModule({ providers: [{ provide: NETWORK_PLUGIN, useValue: plugin }] });
    expect(TestBed.inject(RedService).online()).toBe(true);
  });
});
