export const PASSWORD_CHANGE_PATH = '/cambiar-contrasena';
export const PASSWORD_CHANGE_REQUIRED = 'PASSWORD_CHANGE_REQUIRED';

export function passwordChangeError(current: unknown, next: unknown, confirmation: unknown) {
  if (typeof current !== 'string' || !current.length || current.length > 128) {
    return 'Introduce tu contraseña actual.';
  }
  if (typeof next !== 'string' || next.length < 12 || next.length > 128) {
    return 'La nueva contraseña debe tener entre 12 y 128 caracteres.';
  }
  if (next !== confirmation) return 'La nueva contraseña y su confirmación deben coincidir.';
  if (next === current) return 'Elige una contraseña distinta de la actual.';
}
