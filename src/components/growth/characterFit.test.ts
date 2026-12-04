import { describe, expect, it } from "vitest";
import { CHARACTERS } from "./Character";
import { avatarFit, CHARACTER_BOX_KEYS, characterBoxKey } from "./characterFit";

describe("avatarFit", () => {
  it("모든 캐릭터 · 단계 · 갈래의 그림에 잰 영역이 있다 — 빠지면 옛 고정 배율로 떨어진다", () => {
    const want = CHARACTERS.flatMap((id) => [1, 2, 3, 4, 5].map((s) => characterBoxKey(id, s, null)).concat(["soup", "bread"].map((b) => characterBoxKey(id, 5, b as "soup" | "bread"))));
    expect([...want].sort()).toEqual([...CHARACTER_BOX_KEYS].sort());
  });
  it("작은 1단계는 크게 키우고 몸 가운데를 원 가운데로", () => {
    // 두두 1단계 몸 [22, 39, 42, 51.5] — 가로 20 이 긴 변, 가운데 (32, 45.25)
    expect(avatarFit("dudu", 1, null)).toBe("scale(2.400) translate(0.00%, -20.70%)");
  });
  it("큰 5단계는 지름의 80% 로", () => {
    // 상구 5단계 몸 [7, 12, 57, 57.8] — 긴 변 50 › 51.2 / 50
    expect(avatarFit("sangu", 5, null)).toBe("scale(1.024) translate(0.00%, -4.53%)");
  });
});
