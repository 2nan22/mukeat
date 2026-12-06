import { describe, expect, it } from "vitest";
import { CHARACTERS } from "./Character";
import { avatarFit, CHARACTER_BOX_KEYS, characterBoxKey } from "./characterFit";

describe("avatarFit", () => {
  it("모든 캐릭터 · 단계 · 갈래의 그림에 잰 영역이 있다 — 빠지면 옛 고정 배율로 떨어진다", () => {
    const want = CHARACTERS.flatMap((id) => [1, 2, 3, 4, 5].map((s) => characterBoxKey(id, s, null)).concat(["soup", "bread"].map((b) => characterBoxKey(id, 5, b as "soup" | "bread"))));
    expect([...want].sort()).toEqual([...CHARACTER_BOX_KEYS].sort());
  });
  it("작은 1단계는 상한(2.6배)까지 키우고 몸 가운데를 원 가운데로", () => {
    // 두두 1단계 몸 [22, 39, 42, 51.5] — 가운데 (32, 45.25)
    expect(avatarFit("dudu", 1, null)).toBe("scale(2.600) translate(0.00%, -20.70%)");
  });
  it("네모에 가까운 그림은 대각선이 지름의 106% 까지", () => {
    // 두두 5단계 몸 50 × 36 › 대각선 61.6 › 1.06 × 64 / 61.6
    expect(avatarFit("dudu", 5, null)).toBe("scale(1.101) translate(0.00%, -6.25%)");
  });
  it("가로로 넓은 상구 그림은 대각선 100% 까지 — 상판 · 다리 귀퉁이가 원에 잘리지 않게 (154, T23)", () => {
    // 상구 2단계(Lv.7 ~ 12) 몸 32 × 30.7 › 대각선 44.35 › 64 / 44.35 (예전 106% 는 1.530)
    expect(avatarFit("sangu", 2, null)).toBe("scale(1.443) translate(0.00%, -13.98%)");
    // 상구 5단계 50 × 45.8 › 예전 1.001
    expect(avatarFit("sangu", 5, null)).toBe("scale(0.944) translate(0.00%, -4.53%)");
  });
  it("세로가 더 긴 상구 그림 · 다른 캐릭터는 그대로", () => {
    expect(avatarFit("sangu", 1, null)).toBe("scale(1.791) translate(0.00%, -16.25%)");
  });
  it("납작한 밥공기는 긴 변 80% 보다 크게 — 여백은 남김", () => {
    // 소복이 2단계 몸 30 × 22 › 대각선 37.2 › 1.06 × 64 / 37.2 (예전 긴 변 80% 는 1.707)
    expect(avatarFit("sobok", 2, null)).toBe("scale(1.824) translate(0.00%, -17.19%)");
  });
});
