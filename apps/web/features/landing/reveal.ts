/** Stagger for the nth item of a group revealed by ScrollMotion. */
export function revealDelay(index: number, stepMs = 90): { transitionDelay: string } {
  return { transitionDelay: `${index * stepMs}ms` };
}
