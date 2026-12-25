export function formatTime(totalSec: number): string {
  const whole = Math.floor(totalSec);
  const minutes = Math.floor(whole / 60);
  const seconds = whole % 60;
  return `${minutes}:${String(seconds).padStart(2, "0")}`;
}
