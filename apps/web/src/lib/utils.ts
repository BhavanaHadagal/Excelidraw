/**
 * Generates a random hex color string from a palette of distinct colors.
 */
const PALETTE = [
  '#ef4444', '#f97316', '#eab308', '#22c55e',
  '#14b8a6', '#3b82f6', '#8b5cf6', '#ec4899',
];

export function randomUserColor(): string {
  return PALETTE[Math.floor(Math.random() * PALETTE.length)] ?? '#8b5cf6';
}

export function randomUserName(): string {
  const adjectives = ['Swift', 'Bold', 'Calm', 'Brave', 'Wise', 'Kind'];
  const nouns = ['Panda', 'Tiger', 'Eagle', 'Otter', 'Fox', 'Lynx'];
  const adj = adjectives[Math.floor(Math.random() * adjectives.length)] ?? 'Cool';
  const noun = nouns[Math.floor(Math.random() * nouns.length)] ?? 'User';
  return `${adj} ${noun}`;
}

export function clsx(...classes: (string | boolean | undefined | null)[]): string {
  return classes.filter(Boolean).join(' ');
}
