import { describe, it, expect } from 'vitest';
import { newId } from '@shared/ids';

describe('newId', () => {
  it('产生 UUID v4 格式的字符串', () => {
    const id = newId();
    expect(id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/);
  });
  it('两次调用不同', () => {
    expect(newId()).not.toBe(newId());
  });
});
