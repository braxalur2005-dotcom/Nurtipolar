import { getPasswordPolicyError } from './passwordPolicy.js';

test('accepts a strong 12 to 16 character password without sequential digits', () => {
  expect(getPasswordPolicyError('MiClave#58Abc')).toBe('');
});

test.each([
  ['Corta#1Aa', 'caracteres'],
  ['larguisimaClave#1234', 'caracteres'],
  ['miclave#58abc', 'mayúscula'],
  ['MICLAVE#58ABC', 'minúscula'],
  ['MiClave!Abcde', 'número'],
  ['MiClave158Abc', 'especial'],
  ['MiClave#12Abc', 'consecutivos'],
  ['MiClave#21Abc', 'consecutivos'],
])('rejects invalid password requirements: %s', (password, reason) => {
  expect(getPasswordPolicyError(password).toLowerCase()).toContain(reason);
});
