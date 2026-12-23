/** The top of a chart: the next round number up, so the middle line is round too (£0, £50k, £100k). */
export function niceTop(max: number): number {
  if (!(max > 0)) return 1000;
  const unit = 10 ** Math.floor(Math.log10(max));
  return [1, 2, 4, 5, 6, 8, 10].find((m) => m * unit >= max)! * unit;
}
