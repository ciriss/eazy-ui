import { describe, expect, it } from 'vitest';
import { iterateRules } from '../scripts/checks/cascade.mjs';

describe('cascade iterateRules', () => {
  it('reads a bare surface rule that immediately follows a @media block', () => {
    const css = `
@media (prefers-reduced-motion: reduce) {
  .tactile-press { transform: none; }
}
.lattice-wash { display: block; }
`;
    const rules = iterateRules(css);
    const lattice = rules.find((rule) => rule.selector === '.lattice-wash');
    expect(lattice).toBeTruthy();
    expect(lattice?.body).toMatch(/display:\s*block/);
    expect(rules.some((rule) => rule.selector.includes('@media'))).toBe(false);
  });

  it('walks nested @supports and @layer blocks without dropping the following rule', () => {
    const css = `
@supports (display: grid) {
  @layer utilities {
    .grain-dot { color: inherit; }
  }
}
.grain-dot { display: inline-block; }
`;
    const rules = iterateRules(css);
    expect(rules.map((rule) => rule.selector)).toEqual(['.grain-dot', '.grain-dot']);
    expect(rules[1]?.body).toMatch(/display:\s*inline-block/);
  });
});
