'use strict'
function gcd(a, b) {
  return b ? gcd(b, a % b) : a
}
if (typeof module !== 'undefined') module.exports = { gcd }
