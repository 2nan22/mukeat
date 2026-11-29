import { redirect, RedirectType } from "next/navigation";
import { Suspense } from "react";

// 코스 수정은 약속 화면 코스 카드 안에서 (111) — 예전 링크 · 알림으로 들어와도 약속 화면으로
export default function MeetCoursePage({ params }: PageProps<"/meet/[meetupId]/course">) {
  return (
    <Suspense>
      <ToMeetup params={params} />
    </Suspense>
  );
}

async function ToMeetup({ params }: { params: Promise<{ meetupId: string }> }) {
  const { meetupId } = await params;
  redirect(`/meet/${meetupId}`, RedirectType.replace);
  return null;
}
