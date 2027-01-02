export function clockThankSrc(kind: string) {
  if (kind === "vao") return "/clock-audio/vao-ca.m4a";
  if (kind === "tan") return "/clock-audio/tan-ca.m4a";
  return null;
}

type AudioHold = { current: HTMLAudioElement | null };

export function armClockAudio(hold: AudioHold) {
  if (typeof Audio === "undefined") return;
  if (!hold.current) hold.current = new Audio();
  const audio = hold.current;
  audio.muted = true;
  audio.src = "/clock-audio/vao-ca.m4a";
  void audio.play().catch(() => undefined);
}

export function playClockThanks(kind: string, hold?: AudioHold) {
  const src = clockThankSrc(kind);
  if (!src || typeof Audio === "undefined") return;
  const audio = hold?.current || new Audio();
  if (hold && !hold.current) hold.current = audio;
  audio.muted = false;
  audio.src = src;
  void audio.play().catch(() => undefined);
}
