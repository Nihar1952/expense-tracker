// Up to 9 whole digits, optional decimal point with 1 or 2 decimals.
// Rejects negatives, exponents ("1e3"), and anything with 3+ decimals.
const AMOUNT_PATTERN = /^\d{1,9}(\.\d{1,2})?$/;

/**
 * Convert a client-supplied amount (250.5, "250.50") into integer minor units (25050).
 * Uses string parsing, never floating-point multiplication.
 * Throws if the amount is invalid.
 */
const toMinorUnits = (amount) => {
  if (typeof amount !== 'number' && typeof amount !== 'string') {
    throw new Error('Amount must be a number or numeric string');
  }

  const text = String(amount).trim();

  if (!AMOUNT_PATTERN.test(text)) {
    throw new Error('Amount must be a positive number with at most 2 decimal places');
  }

  const [whole, fraction = ''] = text.split('.');
  const minor = Number(whole) * 100 + Number(fraction.padEnd(2, '0'));

  if (minor <= 0) {
    throw new Error('Amount must be greater than zero');
  }

  return minor;
};

/** Convert integer minor units back to a display string: 25050 → "250.50" */
const fromMinorUnits = (minor) =>
  `${Math.floor(minor / 100)}.${String(minor % 100).padStart(2, '0')}`;

module.exports = { toMinorUnits, fromMinorUnits };