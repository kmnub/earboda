#!/bin/sh
# Speechmatics 키 점검.
#   1) 키 자체가 살아 있는가       (asr.api → 작업 목록)
#   2) 이 계정이 임시키를 내주는가 (mp.api → /v1/jwts)
# 키는 ~/.earboda-key 에서 읽고 화면에 찍지 않는다.

F="$HOME/.earboda-key"
[ -f "$F" ] || { echo "키 파일이 없습니다: $F"; exit 1; }

K=$(tr -d ' \t\r\n' < "$F" | sed 's/^export//; s/^SPEECHMATICS_API_KEY=//' | tr -d '"')
[ -n "$K" ] || { echo "키 파일이 비어 있습니다"; exit 1; }

case "$K" in
  *pbpaste*|*nano*|*earboda*|*curl*)
    echo "키가 아니라 명령어가 들어 있습니다. 키를 복사한 뒤 다시 넣어주세요."; exit 1 ;;
esac

echo "키 길이: ${#K}자"
[ ${#K} -lt 20 ] && echo "  (너무 짧습니다 — 잘려 들어갔을 수 있습니다)"

echo
echo "1) 키가 살아 있는가"
C1=$(curl -s -o /tmp/sm1.$$ -w "%{http_code}" \
  "https://asr.api.speechmatics.com/v2/jobs?limit=1" \
  -H "Authorization: Bearer $K")
echo "   상태: $C1"
case "$C1" in
  200) echo "   -> 키 정상" ;;
  401|403) echo "   -> 키가 틀렸거나 만료됐습니다. 여기서 멈추세요."
           rm -f /tmp/sm1.$$; exit 1 ;;
  *) echo "   -> 응답: $(head -c 200 /tmp/sm1.$$)" ;;
esac

echo
echo "2) 임시키를 내주는가"
C2=$(curl -s -o /tmp/sm2.$$ -w "%{http_code}" -X POST \
  "https://mp.speechmatics.com/v1/jwts?type=rt" \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $K" \
  -d '{"ttl":300}')
echo "   상태: $C2"
if grep -q key_value /tmp/sm2.$$ 2>/dev/null; then
  echo "   -> 임시키 나옴. Speechmatics 로 갑니다 (무료 크레딧 사용)"
else
  echo "   -> 안 나옴: $(head -c 200 /tmp/sm2.$$)"
  echo "   -> Soniox 로 갈아타는 편이 낫습니다"
fi
rm -f /tmp/sm1.$$ /tmp/sm2.$$
