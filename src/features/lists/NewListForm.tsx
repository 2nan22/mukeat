"use client";

import { useActionState, useEffect, useState } from "react";
import { LIST_MIN_PLACES } from "@/domain/growth";
import { markGrowthCheck } from "@/features/growth/growthClient";
import { useLeave } from "@/lib/nav/useLeave";
import { createListWithPlaces, type ListFormState } from "./actions";
import { LIST_NAME_MAX } from "./listConst";
import { PlacePicker } from "./PlacePicker";
import type { PickablePlace } from "./pickablePlaces";

export function NewListForm({ places, initialOrigin, initialName, addPlaceId }: { places: PickablePlace[]; initialOrigin?: string; initialName?: string; addPlaceId?: string }) {
  const [state, action, pending] = useActionState<ListFormState, FormData>(createListWithPlaces, {});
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
        {addPlaceId && <input type="hidden" name="stay" value="1" />}
      </div>
      {[...selected].map((id) => (
        <input key={id} type="hidden" name="placeId" value={id} />
      ))}
      <PlacePicker places={places} selected={selected} onChange={setSelected} initialLabels={initialOrigin ? [initialOrigin] : []} />
      <div className="flex flex-col gap-2 border-t border-line px-5 pt-3 pb-5">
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
