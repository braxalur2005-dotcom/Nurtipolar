// Fórmula de Harris-Benedict revisada en 1984 (gasto energético basal, GEB).
// Peso en kg, altura en cm y edad en años.
//   Hombres: GEB = 88.362 + (13.397 × peso) + (4.799 × altura) − (5.677 × edad)
//   Mujeres: GEB = 447.593 + (9.247 × peso) + (3.098 × altura) − (4.330 × edad)
export function calculateGeb({ sex, weight, height, age }) {
  const w = Number(weight);
  const h = Number(height);
  const a = Number(age);
  if (!['hombre', 'mujer'].includes(sex) || !(w > 0) || !(h > 0) || !(a > 0)) return null;
  const geb = sex === 'hombre'
    ? 88.362 + 13.397 * w + 4.799 * h - 5.677 * a
    : 447.593 + 9.247 * w + 3.098 * h - 4.33 * a;
  return Math.round(geb * 10) / 10;
}
