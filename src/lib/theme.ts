export const C = {
  bg: '#fbf3fa',
  card: '#ffffff',
  ink: '#2a0f2e',
  soft: '#7d5a80',
  line: '#efd6ec',
  magenta: '#d6188f',
  purple: '#8a1fb0',
  gold: '#f0b429',
  danger: '#d02a4a',
  // squares for people without a photo/video
  womanFace: ['#ffd23f', '#d7263d'] as const,
  manFace: ['#a3a3ad', '#3b3b44'] as const,
  womanDance: ['#e2369f', '#7b1fa8'] as const,
  manDance: ['#4fa3ff', '#1d4fd8'] as const,
};

export const TAGLINE = 'Where couples get cruised.';
export const TAGLINE2 = 'Honeymoon cruising, or just practicing.';

// A couple is a "cruise" once 3+ people vote and 60%+ choose Happiness
export const isCruise = (yes: number, total: number) => total >= 3 && yes / total >= 0.6;
