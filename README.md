# EARBODA

귀로 듣지 못하는 말을 **보고**, 끊긴 말을 **이어서** 봅니다.

**이어** = ear(귀) + 잇다. 로마자는 `ieo` 가 아니라 **`ear`**,
`보다` 는 `boda` (모음 사이 ㄱ·ㄷ 은 g·d).

여러 사람이 섞여 말할 때 받아쓰기가 한 줄로 엉키는 문제를 푼다.
사람마다 말 덩어리를 따로 세우고, 보고 싶지 않은 사람은 끌 수 있다.

## 주소

https://earboda.vercel.app — 홈 화면에 추가하면 주소창 없이 열린다.

## 구조

```
index.html              앱 전체 (화면·로직·스타일 한 파일)
sw.js                   오프라인·원격 업데이트. VERSION 은 APP_VERSION 과 같아야 한다
api/token.js            Speechmatics 임시키 발급소 (Vercel Function)
manifest.webmanifest    홈 화면 설치
check-key.sh            키 점검 — ~/.earboda-key 를 읽고 화면에 찍지 않는다
```

## 고칠 때

`index.html` 의 `APP_VERSION` 과 `sw.js` 의 `VERSION` 을 **둘 다** 올린다.
안 올리면 이미 설치된 기기에 새 판이 내려가지 않는다.
`test.mjs` 를 돌려 보고 올린다 (쓰는 법은 파일 첫머리에).

```sh
vercel deploy --prod
```

## 키

긴 Speechmatics 키는 **Vercel 환경변수에만** 둔다 (`SPEECHMATICS_KEY`).
기기에 내려가는 것은 한 시간짜리 임시키뿐이다.
`ACCESS_CODE` 를 아는 기기만 발급받을 수 있다.
정적 파일이나 저장소에는 어떤 키도 넣지 않는다.
