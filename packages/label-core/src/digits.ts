/** The zero of each script we read. The other nine digits follow it in Unicode. */
const ZEROS = [0x30, 0x966, 0x9e6, 0xa66, 0xae6, 0xb66, 0xbe6, 0xc66, 0xce6, 0xd66];

/** Rewrites Indian digits as 0 to 9. Gives null if one number mixes scripts, which means a misread. */
export function asciiDigits(text: string): string | null {
  let out = '';
  let numberZero: number | null = null;
  for (const char of text) {
    const code = char.charCodeAt(0);
    const zero = ZEROS.find((z) => code >= z && code <= z + 9);
    if (zero === undefined) {
      if (char !== '.' && char !== ',' && char !== ' ') numberZero = null;
      out += char;
      continue;
    }
    if (numberZero !== null && numberZero !== zero) return null;
    numberZero = zero;
    out += String(code - zero);
  }
  return out;
}
