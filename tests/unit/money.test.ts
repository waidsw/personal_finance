import { describe, it, expect } from 'vitest';
import { formatCents, parseAmount, yuanToCents } from '@shared/money';

describe('formatCents', () => {
  it('整数元加千分位与小数位', () => {
    expect(formatCents(123456)).toBe('¥1,234.56');
  });
  it('整数元无小数补 00', () => {
    expect(formatCents(100000)).toBe('¥1,000.00');
  });
  it('零是 ¥0.00', () => {
    expect(formatCents(0)).toBe('¥0.00');
  });
  it('负数前置负号', () => {
    expect(formatCents(-12345)).toBe('-¥123.45');
  });
  it('巨大数值', () => {
    expect(formatCents(100000000)).toBe('¥1,000,000.00');
  });
  it('最小正数 1 分 → ¥0.01', () => {
    expect(formatCents(1)).toBe('¥0.01');
  });
  it('最小负数 -1 分 → -¥0.01', () => {
    expect(formatCents(-1)).toBe('-¥0.01');
  });
});

describe('parseAmount', () => {
  it('解析普通数字串', () => {
    expect(parseAmount('1234.56')).toBe(123456);
  });
  it('剥离千分位与货币符号', () => {
    expect(parseAmount('¥1,234.56')).toBe(123456);
  });
  it('一位小数补零', () => {
    expect(parseAmount('1.2')).toBe(120);
  });
  it('零小数', () => {
    expect(parseAmount('100')).toBe(10000);
  });
  it('空白与 null 输入', () => {
    expect(parseAmount('')).toBeNull();
    expect(parseAmount('   ')).toBeNull();
  });
  it('非法输入返回 null', () => {
    expect(parseAmount('abc')).toBeNull();
  });
  it('3 位小数拒识', () => {
    expect(parseAmount('1.234')).toBeNull();
  });
  it('负数解析', () => {
    expect(parseAmount('-1.23')).toBe(-123);
  });
  it('中间空格剥离（Excel 复制场景）', () => {
    expect(parseAmount('1 234.56')).toBe(123456);
  });
});

describe('yuanToCents', () => {
  it('1.23 → 123', () => {
    expect(yuanToCents(1.23)).toBe(123);
  });
  it('1.234（多余位）四舍五入', () => {
    expect(yuanToCents(1.235)).toBe(124);
  });
  it('负数', () => {
    expect(yuanToCents(-1.23)).toBe(-123);
  });
  it('零', () => {
    expect(yuanToCents(0)).toBe(0);
  });
});
