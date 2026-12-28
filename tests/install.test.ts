import { describe, expect, it } from 'vitest';
import { isAppleMobile } from '../src/install';

describe('install instructions', () => {
  it.each([
    { name: 'iPhone', userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)', platform: 'iPhone', maxTouchPoints: 5, expected: true },
    { name: 'iPad', userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', platform: 'MacIntel', maxTouchPoints: 5, expected: true },
    { name: 'Mac', userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', platform: 'MacIntel', maxTouchPoints: 0, expected: false },
    { name: 'Android', userAgent: 'Mozilla/5.0 (Linux; Android 15; Pixel 8)', platform: 'Linux armv8l', maxTouchPoints: 5, expected: false },
  ])('are shown on the right devices: $name', ({ expected, ...device }) => {
    expect(isAppleMobile(device)).toBe(expected);
  });
});
