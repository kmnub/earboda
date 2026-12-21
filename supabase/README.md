# 토큰 발급소

Speechmatics 긴 키를 서버에만 두고, 기기에는 몇 분짜리 임시키만 내준다.

## 왜

정적 호스팅이라 앱에 키를 넣으면 누구나 읽는다. 기기마다 키를 넣어두면
기기를 잃었을 때 키가 같이 샌다. 키를 바꾸려면 기기를 다 다시 손봐야 한다.
발급소를 두면 관리자가 한 곳만 고치면 된다.

## 올리기

```sh
npm i -g supabase
supabase login
supabase link --project-ref <프로젝트>
supabase secrets set SPEECHMATICS_KEY=<긴 키> ACCESS_CODE=<가족끼리 쓸 암호>
supabase functions deploy token --no-verify-jwt
```

`--no-verify-jwt` 는 Supabase 로그인 없이 부를 수 있게 한다. 대신 ACCESS_CODE 로 막는다.

## 확인

```sh
curl -X POST "https://<프로젝트>.supabase.co/functions/v1/token" \
     -H "content-type: application/json" -d '{"code":"<암호>"}'
```

`{"key_value":"..."}` 가 오면 된 것이다.

## 앱에 넣기

설정 → 받아쓰기 방식 → 화자 구분 → **토큰 서버** 를 고르고 주소와 암호를 넣는다.
`다른 기기에 보낼 링크 만들기` 로 가족 기기에 한 번에 퍼뜨린다.
링크에는 **긴 키가 아니라 주소와 암호만** 실린다.

## 제한

- Edge Function 은 무료 150초 / Pro 400초. 발급은 HTTP 한 번이라 무관하다.
  **중계기로 쓰면 안 된다** — 대화 중에 끊긴다.
- 임시키가 자가가입(Free) 계정에서 열리는지는 확인 필요. 문서는 엔터프라이즈
  문의를 안내한다. 401/403 이 오면 Soniox 로 옮기는 편이 빠를 수 있다.
