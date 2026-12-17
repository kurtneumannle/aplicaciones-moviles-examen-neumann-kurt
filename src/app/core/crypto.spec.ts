import { DataCrypto } from './crypto';

describe('DataCrypto (AES-GCM)', () => {
  it('cifra y descifra el mismo texto', async () => {
    const c = new DataCrypto();
    const cifrado = await c.encrypt('{"titulo":"Estudiar Ionic"}');
    expect(c.isEncrypted(cifrado)).toBe(true);
    expect(cifrado).not.toContain('Estudiar');
    expect(await c.decrypt(cifrado)).toBe('{"titulo":"Estudiar Ionic"}');
  });

  it('el mismo texto produce cifrados distintos (IV aleatorio)', async () => {
    const c = new DataCrypto();
    expect(await c.encrypt('igual')).not.toBe(await c.encrypt('igual'));
  });

  it('detecta un texto cifrado alterado', async () => {
    const c = new DataCrypto();
    const cifrado = await c.encrypt('dato sensible');
    const partes = cifrado.split(':');
    const bytes = atob(partes[2]);
    const alterado = String.fromCharCode(bytes.charCodeAt(0) ^ 1) + bytes.slice(1);
    partes[2] = btoa(alterado);
    await expect(c.decrypt(partes.join(':'))).rejects.toBeDefined();
  });

  it('no descifra con otra clave', async () => {
    const cifrado = await new DataCrypto().encrypt('secreto');
    await expect(new DataCrypto().decrypt(cifrado)).rejects.toBeDefined();
  });

  it('rechaza un formato inválido', async () => {
    await expect(new DataCrypto().decrypt('enc1:solo-una-parte')).rejects.toThrow();
  });
});
