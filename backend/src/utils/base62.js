/**
 * Base62 Encoding — the heart of a URL shortener
 *
 * WHY BASE62?
 * We use the 62 URL-safe characters: 0-9, a-z, A-Z
 * No +, /, = that Base64 has — those break URLs.
 *
 * HOW IT WORKS:
 * Treat the auto-increment database ID as a number,
 * convert it to base-62 the same way you convert decimal to hex.
 *
 * Examples:
 *   encode(1)       → "1"
 *   encode(62)      → "10"
 *   encode(125000)  → "ZAo"
 *
 * With 6 characters we get 62^6 = 56 billion unique codes.
 * That's enough for any real-world URL shortener.
 *
 * WHY NOT RANDOM?
 * Using the DB ID → no collision detection loop needed.
 * Uniqueness is guaranteed by the DB's SERIAL sequence.
 */

const CHARS = '0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ';

function encode(num) {
  if (num === 0) return CHARS[0];
  let result = '';
  while (num > 0) {
    result = CHARS[num % 62] + result;
    num = Math.floor(num / 62);
  }
  return result;
}

function decode(str) {
  return str.split('').reduce((acc, char) => acc * 62 + CHARS.indexOf(char), 0);
}

module.exports = { encode, decode };
