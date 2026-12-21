// Speechmatics 임시키 발급소.
//
// 긴 키는 Vercel 환경변수에만 둔다. 가족 기기는 암호만 알면 되고,
// 받아가는 것은 한 시간짜리 임시키다. 키를 바꿔야 하면 여기만 고친다.
//
// 긴 키를 브라우저가 직접 쓸 수는 없다 — Speechmatics 는 ?jwt= 자리에
// 임시키만 받고, 관리 API(mp.speechmatics.com)는 CORS 로 막혀 있다.
//
// 환경변수
//   SPEECHMATICS_KEY   긴 API 키
//   ACCESS_CODE        가족끼리 쓸 암호. 없으면 누구나 받아갈 수 있다.

export const config = { runtime: "nodejs" };

export default async function handler(req, res) {
  // 앱과 같은 도메인에 있으니 보통은 CORS 가 필요 없다.
  // 다른 데서 열어 쓰는 경우를 위해 열어 둔다 — 암호가 진짜 문지기다.
  res.setHeader("access-control-allow-origin", "*");
  res.setHeader("access-control-allow-headers", "content-type");
  res.setHeader("access-control-allow-methods", "POST, OPTIONS");
  res.setHeader("cache-control", "no-store");

  if (req.method === "OPTIONS") return res.status(204).end();
  if (req.method !== "POST") return res.status(405).json({ error: "POST only" });

  const KEY = process.env.SPEECHMATICS_KEY;
  const CODE = process.env.ACCESS_CODE;
  if (!KEY) return res.status(500).json({ error: "server-not-configured" });

  // 다른 사이트의 스크립트가 불러가는 것은 막는다. 위조할 수는 있으니
  // 이것만으로 안전하지는 않다 — 진짜 문지기는 암호다.
  const origin = req.headers.origin;
  if (origin && !/^https:\/\/(earboda[\w-]*\.vercel\.app|localhost(:\d+)?)$/.test(origin) &&
      !/^http:\/\/localhost(:\d+)?$/.test(origin)) {
    return res.status(403).json({ error: "bad-origin" });
  }

  if (CODE) {
    const body = typeof req.body === "string" ? safeParse(req.body) : req.body || {};
    if (body.code !== CODE) return res.status(403).json({ error: "bad-code" });
  }

  try {
    // ttl 은 60~86400. 한 끼 식사를 덮을 만큼만 준다.
    const r = await fetch("https://mp.speechmatics.com/v1/jwts?type=rt", {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${KEY}` },
      body: JSON.stringify({ ttl: 3600 }),
    });
    const text = await r.text();
    if (!r.ok) {
      return res.status(502).json({ error: "speechmatics", status: r.status, detail: text.slice(0, 300) });
    }
    const data = safeParse(text);
    if (!data || !data.key_value) return res.status(502).json({ error: "no-key-value" });
    return res.status(200).json({ key_value: data.key_value });
  } catch (e) {
    return res.status(502).json({ error: "fetch-failed", detail: String(e).slice(0, 200) });
  }
}

function safeParse(s) {
  try { return JSON.parse(s); } catch { return null; }
}
