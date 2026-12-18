import { parseCorsOrigins } from './cors-origin';

describe('parseCorsOrigins', () => {
  it('normalizes whitespace and trailing slashes', () => {
    expect(
      parseCorsOrigins(
        ' http://localhost:4200, https://flowdesk.example.com/ ',
      ),
    ).toEqual(['http://localhost:4200', 'https://flowdesk.example.com']);
  });
});
