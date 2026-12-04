import { describe, expect, it } from 'vitest';
import { toWebLink } from './toWebLink';

describe('toWebLink', () => {
  it.each([
    ['https://pay.example.com/login', 'https://pay.example.com/login'],
    ['  example.com/pay ', 'https://example.com/pay'],
    ['http://example.com', 'http://example.com/'],
    ['www.xfinity.com', 'https://www.xfinity.com/'],
  ])('turns "%s" into %s', (text, expected) => {
    expect(toWebLink(text)).toBe(expected);
  });

  it.each([
    ['', 'nothing typed'],
    ['   ', 'only spaces'],
    ['javascript:alert(1)', 'a script'],
    ['mailto:bills@example.com', 'an email link'],
    ['ftp://example.com', 'not a web page'],
    ['my password 123', 'not an address'],
    ['localhost', 'no dot in the name'],
  ])('refuses "%s" (%s)', (text) => {
    expect(toWebLink(text)).toBeNull();
  });
});
