# 3차 QA 고치기(152 ~ 156) 운영 배포 순서

1. 운영 DB 에서 D6 대상 수 세기(읽기 전용)

```sql
select
  count(*) filter (where p.nickname_set_at < timestamptz '2026-11-26 06:00:13+09') as before_1127,
  count(*) filter (where p.nickname_set_at >= timestamptz '2026-11-26 06:00:13+09') as from_1127_to_1202,
  count(*) as total
from public.profiles p
where p.terms_version = '2026-12-04'
  and p.nickname_set_at < timestamptz '2026-12-02 22:26:04+09';
```

2. main push **바로 앞에** 그 계정만 버전 되돌리기 — 새 다시 동의 화면이 밀린 개정을 모두 보여 줌. 배포 뒤에 돌리면 그사이 확인 쿠키(30일)를 받은 계정은 다시 묻지 않음

```sql
begin;
update public.profiles p
set terms_version = case when p.nickname_set_at < timestamptz '2026-11-26 06:00:13+09' then '2026-11-26' else '2026-11-27' end
where p.terms_version = '2026-12-04'
  and p.nickname_set_at < timestamptz '2026-12-02 22:26:04+09';
commit;
```

- 12-02 ~ 12-04 사이에 이미 12-02 에 동의한 사람도 구별할 수 없어 같이 다시 물음(개정 내용을 한 번 더 봄)

3. dev › main 머지 · push → Vercel 성공 확인
4. `echo y | npx supabase db push --linked` — `20270103100000_avatar_privacy_153`(권한 거두기라 코드 뒤, 57 규칙). 반대 순서면 사진 올리기와 이미지 고르기가 모두 실패
5. `node scripts/hide-kept-avatars.mjs --dry --prod` 로 수 확인 뒤 `--prod` — 감춰 둔 사진 이름 바꾸기 · 남은 파일 정리(여러 번 돌려도 됨)
6. 1번 수 세기를 다시 돌려 0 확인
