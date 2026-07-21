import { describe, it, expect } from 'vitest';

describe('vitest setup', () => {
  it('runs with jsdom and jest-dom', () => {
    expect(document.body).toBeInTheDocument();
  });
});
