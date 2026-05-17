import { describe, it, expect } from 'vitest';
import { findActiveWordIndex, formatTime, buildSkipRanges } from './useVideoSync';

const words = [
  { start: 0.0, end: 0.3 },
  { start: 0.4, end: 0.7 },
  { start: 0.8, end: 1.1 },
  { start: 1.2, end: 1.4 },
  { start: 1.5, end: 1.8 },
  { start: 1.9, end: 2.2 },
];

describe('findActiveWordIndex', () => {
  it('returns correct index when time falls within a word', () => {
    expect(findActiveWordIndex(words, 0.1)).toBe(0);
    expect(findActiveWordIndex(words, 0.5)).toBe(1);
    expect(findActiveWordIndex(words, 1.0)).toBe(2);
    expect(findActiveWordIndex(words, 2.0)).toBe(5);
  });

  it('returns -1 when time is before all words', () => {
    expect(findActiveWordIndex(words, -1)).toBe(-1);
  });

  it('returns -1 when time is after all words', () => {
    expect(findActiveWordIndex(words, 5.0)).toBe(-1);
  });

  it('returns -1 when time falls in a gap between words', () => {
    // Gap between word 0 (end 0.3) and word 1 (start 0.4)
    expect(findActiveWordIndex(words, 0.35)).toBe(-1);
  });

  it('returns the word at exact start boundary', () => {
    expect(findActiveWordIndex(words, 0.4)).toBe(1);
  });

  it('returns -1 at exact end boundary (end is exclusive)', () => {
    // time === end means the word is finished
    expect(findActiveWordIndex(words, 0.3)).toBe(-1);
  });

  it('handles single-word array', () => {
    expect(findActiveWordIndex([{ start: 1.0, end: 2.0 }], 1.5)).toBe(0);
    expect(findActiveWordIndex([{ start: 1.0, end: 2.0 }], 0.5)).toBe(-1);
  });

  it('handles empty array', () => {
    expect(findActiveWordIndex([], 1.0)).toBe(-1);
  });
});

describe('formatTime', () => {
  it('formats zero seconds', () => {
    expect(formatTime(0)).toBe('00:00');
  });

  it('formats seconds only', () => {
    expect(formatTime(5)).toBe('00:05');
    expect(formatTime(30)).toBe('00:30');
    expect(formatTime(59)).toBe('00:59');
  });

  it('formats minutes and seconds', () => {
    expect(formatTime(60)).toBe('01:00');
    expect(formatTime(90)).toBe('01:30');
    expect(formatTime(125)).toBe('02:05');
  });

  it('truncates fractional seconds (floor)', () => {
    expect(formatTime(5.9)).toBe('00:05');
    expect(formatTime(61.7)).toBe('01:01');
  });

  it('handles large values', () => {
    expect(formatTime(3600)).toBe('60:00');
    expect(formatTime(3661)).toBe('61:01');
  });
});

describe('buildSkipRanges', () => {
  const real = [
    { start: 0.0, end: 0.3 }, // 0
    { start: 0.4, end: 0.7 }, // 1
    { start: 0.8, end: 1.1 }, // 2
    { start: 1.2, end: 1.4 }, // 3
    { start: 1.5, end: 1.8 }, // 4
  ];
  const ident = [0, 1, 2, 3, 4];

  it('returns empty when nothing is skipped', () => {
    expect(buildSkipRanges(real, ident, new Set())).toEqual([]);
  });

  it('single skipped word: start = word start, seekTo = next word start', () => {
    const ranges = buildSkipRanges(real, ident, new Set([2]));
    expect(ranges).toEqual([{ start: 0.8, seekTo: 1.2 }]);
  });

  it('merges contiguous skipped words', () => {
    const ranges = buildSkipRanges(real, ident, new Set([1, 2, 3]));
    expect(ranges).toEqual([{ start: 0.4, seekTo: 1.5 }]);
  });

  it('skip from start of transcript', () => {
    const ranges = buildSkipRanges(real, ident, new Set([0, 1]));
    expect(ranges).toEqual([{ start: 0.0, seekTo: 0.8 }]);
  });

  it('skip to end of transcript gives seekTo: null', () => {
    const ranges = buildSkipRanges(real, ident, new Set([3, 4]));
    expect(ranges).toEqual([{ start: 1.2, seekTo: null }]);
  });

  it('multiple disjoint skip ranges', () => {
    const ranges = buildSkipRanges(real, ident, new Set([1, 3]));
    expect(ranges).toEqual([
      { start: 0.4, seekTo: 0.8 },
      { start: 1.2, seekTo: 1.5 },
    ]);
  });

  it('skip all words gives single range with seekTo: null', () => {
    const ranges = buildSkipRanges(real, ident, new Set([0, 1, 2, 3, 4]));
    expect(ranges).toEqual([{ start: 0.0, seekTo: null }]);
  });
});
