export function getPasswordPolicyError(password) {
  if (password.length < 12 || password.length > 16) {
    return 'La contraseña debe tener entre 12 y 16 caracteres.';
  }
  if (!/[A-Z]/.test(password) || !/[a-z]/.test(password)) {
    return 'Incluye al menos una letra mayúscula y una minúscula.';
  }
  if (!/[0-9]/.test(password)) {
    return 'Incluye al menos un número.';
  }
  if (!/[^A-Za-z0-9]/.test(password)) {
    return 'Incluye al menos un carácter especial.';
  }
  for (let index = 1; index < password.length; index += 1) {
    const previous = password[index - 1];
    const current = password[index];
    if (
      /^[0-9]$/.test(previous)
      && /^[0-9]$/.test(current)
      && Math.abs(Number(current) - Number(previous)) === 1
    ) {
      return 'No incluyas números consecutivos (por ejemplo, 12 o 21).';
    }
  }
  return '';
}
