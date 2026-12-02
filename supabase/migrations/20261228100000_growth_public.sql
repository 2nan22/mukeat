-- 프로필 캐릭터 · 레벨 공개 (134, 사용자 '레벨 읽어도 되지 않냐 · 열심히 한 사람이란 것도 보일 수 있고')
-- 레벨은 서버만 계산해 여기 쓴다(서비스 키) — 사용자가 고쳐 올릴 수 없게 insert · update 정책 없음
-- shown: 본인이 '프로필에 캐릭터 보이기'를 끄면 false (프로필 이미지 · 레벨 모두 숨김)
create table public.growth_public (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  character text not null check (character in ('sangu', 'sobok', 'dudu')),
  stage smallint not null check (stage between 1 and 5),
  branch text check (branch in ('soup', 'bread')),
  level smallint not null check (level between 1 and 30),
  shown boolean not null default true,
  updated_at timestamptz not null default now()
);
alter table public.growth_public enable row level security;
-- 보이기로 둔 것만 누구나(로그인 전 프로필 · 공유 링크 포함) 읽음
create policy "보이기로 둔 캐릭터는 누구나" on public.growth_public for select to anon, authenticated using (shown);
-- 내 것은 숨겨도 내가 읽음 (설정 화면)
create policy "내 캐릭터는 내가" on public.growth_public for select to authenticated using (user_id = (select auth.uid()));
grant select on public.growth_public to anon, authenticated;
