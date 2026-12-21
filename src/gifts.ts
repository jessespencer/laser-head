import { rememberPosition } from "./motion";

export type GiftKind = "gold" | "freeze" | "spread" | "heart";
export interface Gift {
  kind: GiftKind;
  x: number;
  y: number;
  life: number;
}

export const FREEZE_TICKS = 4 * 60;
export const RESERVE_TICKS = 15 * 60;

export function dropGift(gifts: Gift[], kind: GiftKind, x: number, y: number, w: number, h: number) {
  gifts.push({
    kind,
    x: Math.max(60, Math.min(w - 32, x)),
    y: Math.max(128, Math.min(h - 70, y)),
    life: 540,
  });
}

export function collectGifts(gifts: Gift[], player: { x: number; y: number }, width: number) {
  const collected: GiftKind[] = [];
  for (let i = gifts.length - 1; i >= 0; i--) {
    const gift = gifts[i];
    rememberPosition(gift);
    gift.x = Math.max(45, gift.x - Math.max(1.4, width / 480));
    gift.y += Math.sin(gift.life * 0.075) * 0.4;
    if (Math.hypot(gift.x - player.x, gift.y - player.y) <= 62) {
      collected.push(gift.kind);
      gifts.splice(i, 1);
    } else if (--gift.life <= 0) gifts.splice(i, 1);
  }
  return collected;
}
