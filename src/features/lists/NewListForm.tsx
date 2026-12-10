"use client";

import { useActionState, useEffect, useState } from "react";
import { LIST_MIN_PLACES } from "@/domain/growth";
import { markGrowthCheck } from "@/features/growth/growthClient";
import { useLeave } from "@/lib/nav/useLeave";
import { createListWithPlaces, type ListFormState } from "./actions";
import { LIST_NAME_MAX } from "./listConst";
import { PlacePicker } from "./PlacePicker";
import type { PickablePlace } from "./pickablePlaces";
import { LIST_COLORS, type ListColor } from "@/domain/listColor";
import { PIN_ICONS, type PinIcon } from "@/domain/pinIcon";
import { PinPickSheet, pinPreview } from "@/features/map/PinPickSheet";

export function NewListForm({
  pinColor,
  places,
  initialOrigin,
  initialName,
  addPlaceId,
}: {
  pinColor: ListColor;
  places: PickablePlace[];
  initialOrigin?: string;
  initialName?: string;
  addPlaceId?: string;
}) {
  const [state, action, pending] = useActionState<ListFormState, FormData>(createListWithPlaces, {});
  // 지도 핀 — 기본은 안 쓴 색 · 모양 없음, 바꾸면 그 값으로 만든다 (181-2 Q6)
  const [pin, setPin] = useState<{ color: ListColor; icon: PinIcon | null; picked: boolean }>({ color: pinColor, icon: null, picked: false });
  const [pinOpen, setPinOpen] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(new Set(addPlaceId ? [addPlaceId] : []));
  // 장소에서 만들었으면 그 장소로 돌아간다
  const leave = useLeave(addPlaceId ? `/p/${addPlaceId}` : "/lists");
  useEffect(() => {
    if (state.created) leave();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 만든 순간 한 번만
  }, [state]);

  // 점수가 붙는 리스트면 만든 뒤 화면에서 경험치 줄 (173)
  return (
    <form action={action} onSubmit={() => selected.size >= LIST_MIN_PLACES && markGrowthCheck()} className="flex min-h-0 flex-1 flex-col">
      <div className="flex flex-col gap-2 px-5 pb-3">
        <label htmlFor="name" className="text-meta font-bold">
          리스트 이름
        </label>
        <input
          id="name"
          name="name"
          defaultValue={initialName}
          maxLength={LIST_NAME_MAX}
          required
          placeholder="예: 을지로 점심, 비 오는 날"
          className="h-12 rounded-btn-m border border-line-strong px-3.5 text-body outline-none focus:border-ink"
        />
        <input type="hidden" name="description" value="" />
        <input type="hidden" name="color" value={pin.color} />
        {pin.icon && <input type="hidden" name="icon" value={pin.icon} />}
        <button type="button" onClick={() => setPinOpen(true)} aria-haspopup="dialog" className="mt-1 flex min-h-14 items-center gap-3 rounded-btn-m border border-line-strong px-3.5 text-left">
          <span aria-hidden="true" className="flex w-6 justify-center" dangerouslySetInnerHTML={{ __html: pinPreview("list", pin.color, pin.icon) }} />
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="text-meta font-bold">지도 핀</span>
            <span className="truncate text-meta text-ink-2">
              {LIST_COLORS[pin.color].label}, {pin.icon ? `${PIN_ICONS[pin.icon].label} 모양` : "모양 없음"}
            </span>
            {!pin.picked && <span className="text-caption text-muted">안 쓴 색으로 골랐어요</span>}
          </span>
          <span className="shrink-0 text-meta text-ink-2">바꾸기</span>
        </button>
        {addPlaceId && <input type="hidden" name="stay" value="1" />}
      </div>
      {[...selected].map((id) => (
        <input key={id} type="hidden" name="placeId" value={id} />
      ))}
      <PlacePicker places={places} selected={selected} onChange={setSelected} initialLabels={initialOrigin ? [initialOrigin] : []} />
      {pinOpen && (
        <PinPickSheet kind="list" title="지도 핀" color={pin.color} icon={pin.icon} footNote="고르면 바로 바뀌어요. 만든 뒤에도 리스트에서 바꿀 수 있어요" onPick={(n) => setPin({ color: n.color ?? pin.color, icon: n.icon, picked: true })} onClose={() => setPinOpen(false)} />
      )}
      <div className="flex flex-col gap-2 border-t border-line px-5 pt-3 pb-[calc(1.25rem+env(safe-area-inset-bottom))]">
        {state.error && (
          <p role="alert" className="text-meta text-danger">
            {state.error}
          </p>
        )}
        <button type="submit" disabled={pending} className="h-btn-l rounded-btn-l bg-brand text-[16px] font-bold text-white disabled:opacity-60 raised-brand">
          {pending ? "만드는 중" : selected.size > 0 ? `${selected.size}곳으로 만들기` : "리스트 만들기"}
        </button>
      </div>
    </form>
  );
}
