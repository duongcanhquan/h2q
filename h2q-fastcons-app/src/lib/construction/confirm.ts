export function confirmTone(message: string): "ask" | "danger" {
  return /xóa|bỏ |hủy|đè |kết luận/i.test(message) ? "danger" : "ask";
}

export function swapPending<T extends { resolve: (ok: boolean) => void }>(current: T | null, next: T | null): T | null {
  if (current && current !== next) current.resolve(false);
  return next;
}
