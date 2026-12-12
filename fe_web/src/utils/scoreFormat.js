/**
 * Tiện ích định dạng và tính toán điểm trên thang điểm 10 (tối đa 2 chữ số thập phân).
 */

export function roundScore2(val) {
  const n = Number(val);
  if (!Number.isFinite(n)) return 0;
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

export function formatScore10(val, fallback = '0') {
  if (val === null || val === undefined || val === '') return fallback;
  const n = Number(val);
  if (!Number.isFinite(n)) return fallback;
  const rounded = roundScore2(n);
  return Number.isInteger(rounded) ? String(rounded) : String(rounded);
}

/**
 * Chia đều một tổng điểm cho N phần tử sao cho tổng các phần tử khớp chính xác tổng ban đầu
 * (phần dư làm tròn nhỏ nhất được cộng/trừ vào phần tử cuối cùng).
 */
export function distributeScoreEvenly(total, count) {
  if (!count || count <= 0) return [];
  const target = roundScore2(total);
  const base = Math.floor((target / count) * 100) / 100;
  const result = Array(count).fill(base);
  const currentSum = roundScore2(base * count);
  const diff = roundScore2(target - currentSum);
  result[count - 1] = roundScore2(result[count - 1] + diff);
  return result;
}
