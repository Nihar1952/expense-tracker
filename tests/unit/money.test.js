const { toMinorUnits, fromMinorUnits } = require('../../src/utils/money');

describe('toMinorUnits', () => {
  test.each([
    [250.5, 25050],
    ['250.50', 25050],
    [19.99, 1999], // 19.99 * 100 === 1998.9999999999998 in JS floats
    ['0.01', 1],
    [100, 10000],
  ])('converts %p to %p', (input, expected) => {
    expect(toMinorUnits(input)).toBe(expected);
  });

  test.each([
    [-5],
    [0],
    ['0.00'],
    [10.999],
    [1.005],
    ['1e3'],
    ['abc'],
    [''],
    [1234567890], // exceeds the 9-digit cap
    [{}],
    [[]],
    [null],
    [undefined],
  ])('rejects %p', (input) => {
    expect(() => toMinorUnits(input)).toThrow();
  });
});

describe('fromMinorUnits', () => {
  test.each([
    [25050, '250.50'],
    [5, '0.05'],
    [100, '1.00'],
  ])('formats %p as %p', (minor, expected) => {
    expect(fromMinorUnits(minor)).toBe(expected);
  });
});
