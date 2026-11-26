import { calculateGeb } from './harrisBenedict.js';

test('calculates the basal energy expenditure for men with the 1984 revised Harris-Benedict formula', () => {
  // 88.362 + (13.397 × 80) + (4.799 × 180) − (5.677 × 30)
  expect(calculateGeb({ sex: 'hombre', weight: 80, height: 180, age: 30 })).toBe(1853.6);
});

test('calculates the basal energy expenditure for women', () => {
  // 447.593 + (9.247 × 60) + (3.098 × 165) − (4.330 × 28)
  expect(calculateGeb({ sex: 'mujer', weight: 60, height: 165, age: 28 })).toBe(1392.3);
});

test('returns null while the data is incomplete or invalid', () => {
  expect(calculateGeb({ sex: '', weight: 70, height: 170, age: 30 })).toBeNull();
  expect(calculateGeb({ sex: 'mujer', weight: '', height: 170, age: 30 })).toBeNull();
  expect(calculateGeb({ sex: 'hombre', weight: 70, height: 0, age: 30 })).toBeNull();
});
