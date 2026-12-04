import { describe, expect, it } from "vitest";
import { CHARACTERS } from "./Character";
import { avatarFit, CHARACTER_BOX_KEYS, characterBoxKey } from "./characterFit";

describe("avatarFit", () => {
  it("모든 캐릭터 · 단계 · 갈래의 그림에 잰 영역이 있다 — 빠지면 옛 고정 배율로 떨어진다", () => {
    const want = CHARACTERS.flatMap((id) => [1, 2, 3, 4, 5].map((s) => characterBoxKey(id, s, null)).concat(["soup", "bread"].map((b) => characterBoxKey(id, 5, b as "soup" | "bread"))));
    expect([...want].sort()).toEqual([...CHARACTER_BOX_KEYS].sort());
  });
  it("작은 1단계는 상한(3배)까지 키우고 몸 가운데를 원 가운데로", () => {
    // 두두 1단계 몸 [22, 39, 42, 51.5] — 가운데 (32, 45.25)
    expect(avatarFit("dudu", 1, null)).toBe("scale(3.000) translate(0.00%, -20.70%)");
  });
  it("네모에 가까운 그림은 대각선이 지름의 115% 까지", () => {
    // 상구 5단계 몸 50 × 45.8 › 대각선 67.8 › 1.15 × 64 / 67.8
    expect(avatarFit("sangu", 5, null)).toBe("scale(1.085) translate(0.00%, -4.53%)");
  });
  it("납작한 밥공기는 가로를 원 지름 가까이 — 긴 변 80% 보다 크게", () => {
    // 소복이 2단계 몸 30 × 22 › 대각선 37.2 › 1.15 × 64 / 37.2 (예전 긴 변 80% 는 1.707)
    expect(avatarFit("sobok", 2, null)).toBe("scale(1.978) translate(0.00%, -17.19%)");
  });
});
