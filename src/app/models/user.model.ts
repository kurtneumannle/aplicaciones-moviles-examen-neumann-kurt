/**
 * Usuario registrado en el dispositivo. Nunca se guarda la clave, solo su hash con sal.
 * Sin `algo` es un usuario antiguo (SHA-256 con sal, Unidad 2): se acepta y se actualiza a PBKDF2 al ingresar.
 */
export interface StoredUser {
  username: string;
  salt: string;
  hash: string;
  algo?: 'pbkdf2-sha256';
  iterations?: number;
}
