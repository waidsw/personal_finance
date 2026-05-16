/** 分（cents） → "¥1,234.56" 形式的人民币字符串。 */
export function formatCents(cents: number): string {
  const negative = cents < 0;
  const abs = Math.abs(cents);
  const yuan = Math.floor(abs / 100);
  const fen = abs % 100;
  const yuanStr = yuan.toLocaleString('en-US');
  const fenStr = fen.toString().padStart(2, '0');
  return `${negative ? '-' : ''}¥${yuanStr}.${fenStr}`;
}

/** 用户输入（"¥1,234.56" / "1234.56" / "1,234"）→ 分；非法或空返回 null。 */
export function parseAmount(input: string): number | null {
  if (input == null) return null;
  const trimmed = input.trim();
  if (trimmed === '') return null;
  const cleaned = trimmed.replace(/[¥,\s]/g, '');
  if (!/^-?\d+(\.\d{1,2})?$/.test(cleaned)) return null;
  const yuan = Number(cleaned);
  return Math.round(yuan * 100);
}

/** number 元 → 分（四舍五入）。 */
export function yuanToCents(yuan: number): number {
  return Math.round(yuan * 100);
}
