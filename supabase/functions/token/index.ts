// Speechmatics 임시키 발급소.
//
// 긴 키는 여기(서버)에만 둔다. 가족 기기는 이 주소와 암호만 알면 되고,
// 받아가는 것은 몇 분짜리 임시키다. 키를 바꿔야 하면 관리자가 여기만 고친다.
//
// Edge Function 은 최대 150초(무료)라 중계기로는 못 쓴다. 발급만 한다 —
// HTTP 한 번이라 제한에 걸리지 않는다.
//
// 배포
//   supabase secrets set SPEECHMATICS_KEY=...  ACCESS_CODE=...
//   supabase functions deploy token --no-verify-jwt
//
// 확인
//   curl -X POST "<함수주소>" -H "content-type: application/json" \
//        -d '{"code":"<암호>"}'

const CORS = {
  "access-control-allow-origin": "*",
  "access-control-allow-headers": "content-type",
  "access-control-allow-methods": "POST, OPTIONS",
};

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS, "content-type": "application/json" },
  });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: CORS });
  if (req.method !== "POST") return json({ error: "POST only" }, 405);

  const KEY = Deno.env.get("SPEECHMATICS_KEY");
  const CODE = Deno.env.get("ACCESS_CODE");
  if (!KEY) return json({ error: "server-not-configured" }, 500);

  // 주소를 아는 것만으로는 못 받아가게 한다. 아무나 크레딧을 쓰면 곤란하다.
  if (CODE) {
    let given = "";
    try { given = (await req.json())?.code ?? ""; } catch { /* 본문이 없을 수 있다 */ }
    if (given !== CODE) return json({ error: "bad-code" }, 403);
  }

  // ttl 은 60~86400. 한 끼 식사를 덮을 만큼만 준다.
  const r = await fetch("https://mp.speechmatics.com/v1/jwts?type=rt", {
    method: "POST",
    headers: { "content-type": "application/json", authorization: `Bearer ${KEY}` },
    body: JSON.stringify({ ttl: 3600 }),
  });

  const text = await r.text();
  if (!r.ok) return json({ error: "speechmatics", status: r.status, detail: text.slice(0, 300) }, 502);

  let data: { key_value?: string };
  try { data = JSON.parse(text); } catch { return json({ error: "bad-response" }, 502); }
  if (!data.key_value) return json({ error: "no-key-value" }, 502);

  return json({ key_value: data.key_value });
});
