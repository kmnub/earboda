// 회귀 시험. 가짜 Speechmatics 로 돌린다. 준비: npm i --no-save playwright
// 실행: node test.mjs [chromium|webkit]   (python3 -m http.server 8731 을 먼저 띄운다)
import assert from 'node:assert';
import * as pw from 'playwright';
const kind = process.argv[2] || 'chromium';
// 크롬은 마이크가 정말 잡혀야 손가락 없이 소리 길을 연다. 가짜 스트림으로는 그 길을 못 본다.
const b = await pw[kind].launch(kind === 'chromium' ? { args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] } : {});
const U = process.env.URL || 'http://127.0.0.1:8731/index.html';
const me = { id: 'p0', name: '나', tone: 't4', on: true, inRoom: true, isMe: true };
const minsu = { id: 'p1', name: '민수', tone: 't1', on: true, inRoom: true };
const PH = '오늘 점심에 뭐 드셨어요 저는 국수 먹었는데 생각보다 괜찮더라고요';
const IOS = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_2 like Mac OS X) AppleWebKit/605.1.15 Version/18.2 Mobile/15E148 Safari/604.1';

async function open(o) {
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, ...(o.ios ? { userAgent: IOS } : {}), ...(kind === 'chromium' ? { permissions: ['microphone'] } : {}) });
  const p = await ctx.newPage(); p.errs = [];
  p.on('pageerror', e => p.errs.push(String(e)));
  await p.addInitScript((O) => {
    if (!sessionStorage.seeded) {
      sessionStorage.seeded = 1;
      const L = { engine: 'sm', smCode: 'XXXXXX', people: JSON.stringify(O.people), ...(O.done ? { setupDone: '1' } : {}), ...(O.ls || {}) };
      for (const k in L) localStorage.setItem(k, L[k]);
    }
    window.loads = sessionStorage.loads = +(sessionStorage.loads || 0) + 1;
    if (O.ios) Object.defineProperty(navigator, 'standalone', { value: true });
    if (O.noSR) for (const k of ['SpeechRecognition', 'webkitSpeechRecognition']) Object.defineProperty(window, k, { value: undefined });
    if (navigator.permissions) navigator.permissions.query = async () => ({ state: O.prompt ? 'prompt' : 'granted' });
    const rf = window.fetch; window.tok = 0;
    window.fetch = async (u, x) => String(u).includes('/api/token')
      ? (tok++, window.badCode ? new Response('{"error":"bad-code"}', { status: 403 }) : new Response('{"key_value":"T"}')) : rf(u, x);
    window.asks = 0;
    const real = O.real && navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
    const gum = async (want) => { asks++; if (O.deny) throw new DOMException('x', 'NotAllowedError'); if (real) return real(want);
      const AC = window.AudioContext || window.webkitAudioContext;
      const c = new AC(), d = c.createMediaStreamDestination(), s = c.createOscillator(); s.connect(d); s.start(); c.resume(); return d.stream; };
    if (!navigator.mediaDevices) Object.defineProperty(navigator, 'mediaDevices', { value: {} });
    (window.MediaDevices ? MediaDevices.prototype : navigator.mediaDevices).getUserMedia = gum;   // WebKit 은 인스턴스에 건 것을 잃는다
    window.S = [];
    window.WebSocket = class { constructor() { S.push(this); this.sent = []; this.n = 0; this.readyState = 0; this.bufferedAmount = 0;
        setTimeout(() => { if (this.readyState) return; if (window.netDown) { this.drop(); return; } this.readyState = 1; this.onopen && this.onopen(); }, 20); }
      send(d) { if (typeof d !== 'string') { this.n++; return; } d = JSON.parse(d); this.sent.push(d);
        if (d.message === 'StartRecognition') setTimeout(() => this.msg({ message: 'RecognitionStarted' }), 20); }
      close() { this.readyState = 3; } drop() { this.readyState = 3; this.onclose && this.onclose({}); }
      msg(o) { this.onmessage && this.onmessage({ data: JSON.stringify(o) }); } };
    window.last = () => S[S.length - 1];
    window.live = () => S.filter(w => w.readyState < 2).length;
    window.say = (sp, t, part, c = .95) => last().msg({ message: part ? 'AddPartialTranscript' : 'AddTranscript', results: t.split(' ').map(w => ({ type: 'word', alternatives: [{ content: w, speaker: sp, confidence: c }] })) });
    window.utts = () => [...document.querySelectorAll('.utt')].map(u => u.querySelector('.nameplate').textContent + ': ' + u.querySelector('.said').textContent);
    window.P = () => JSON.parse(localStorage.people);
  }, { ...o, real: kind === 'chromium' });
  await p.goto(U); await p.waitForTimeout(1500);
  // Playwright WebKit 은 이 맥에서 빈 페이지의 단추도 못 누른다. DOM 으로 누른다.
  if (kind === 'webkit') {
    p.click = s => p.evaluate(s => document.querySelector(s).click(), s);
    const loc = p.locator.bind(p), wrap = l => { const nth = l.nth.bind(l); l.click = () => l.evaluate(e => e.click()); l.nth = i => wrap(nth(i)); l.first = () => l.nth(0); return l; };
    p.locator = s => wrap(loc(s));
  }
  p.ms = t => p.waitForTimeout(t);
  p.btn = () => p.locator('#micBtn').innerText();
  p.js = c => p.evaluate(c => { document.querySelector(c).click(); }, c);
  return p;
}
let n = 0, bad = 0;
async function T(name, o, fn) {
  const skip = kind === 'webkit' && (o.audio ? '진짜 마이크' : o.touch ? '진짜 터치' : '');
  if (skip) { console.log(`  --  ${name} (${skip}를 못 보내 건너뜀)`); return; }
  const p = await open({ people: [me], done: 1, ...o });
  try { await fn(p); assert.deepEqual(p.errs, []); n++; console.log('  ok  ' + name); }
  catch (e) { bad++; console.log('  !!  ' + name + '\n      ' + String(e.message).split('\n').slice(0, 8).join('\n      ')); }
  await p.context().close();
}

await T('켜면 저절로 듣고, 소리가 흐르고, 새로고침하지 않는다', { audio: 1 }, async p => {
  assert.match(await p.btn(), /정지/); await p.ms(1500);
  assert.ok(await p.evaluate(() => last().n > 0)); assert.equal(await p.evaluate(() => loads), 1);
});
await T('끊기면 알리고 스스로 다시 붙는다, 자막은 남는다', {}, async p => {
  await p.evaluate(() => { say('S1', '아버님 식사하셨어요'); last().drop(); });
  assert.match(await p.btn(), /다시 연결/); assert.ok(await p.locator('#blocked').isVisible());
  await p.ms(2500); assert.match(await p.btn(), /정지/); assert.ok(!await p.locator('#blocked').isVisible());
  assert.equal(await p.evaluate(() => live()), 1); assert.equal((await p.evaluate(() => utts())).length, 1);
});
await T('사용량이 바닥나면 되풀이하지 않고 까닭을 남긴다', {}, async p => {
  await p.evaluate(() => last().msg({ message: 'Error', type: 'timelimit_exceeded', reason: 'x' }));
  await p.ms(4000); assert.equal(await p.evaluate(() => live()), 0);
  assert.match(await p.locator('#blocked').innerText(), /사용량을 다/);
});
await T('소리가 도중에 끊긴 것을 알아챈다', { audio: 1 }, async p => {
  await p.evaluate(() => { last().send = () => { throw 0 }; }); await p.ms(11000); p.errs.length = 0;
  assert.ok(await p.evaluate(() => S.length > 1));
});
await T('연결 중 연타해도 하나만 붙는다', {}, async p => {
  await p.js('#micBtn'); await p.evaluate(() => { for (let i = 0; i < 5; i++) document.getElementById('micBtn').click(); });
  await p.ms(900); assert.equal(await p.evaluate(() => live()), 1); assert.match(await p.btn(), /정지/);
});
await T('사람이 멈춘 것은 인터넷이 돌아와도 켜지 않는다', {}, async p => {
  await p.js('#micBtn'); await p.evaluate(() => dispatchEvent(new Event('online'))); await p.ms(700);
  assert.equal(await p.evaluate(() => live()), 0);
});
await T('조각의 화자가 뒤집혀도 같은 말이 두 번 남지 않는다', {}, async p => {
  await p.evaluate(() => { say('S1', '안녕하세요 반갑습니다'); say('S2', '아 배고프다 밥 먹자', 1); say('S1', '아 배고프다 밥 먹자'); });
  assert.deepEqual(await p.evaluate(() => utts()), ['나: 안녕하세요 반갑습니다 아 배고프다 밥 먹자']);
  await p.evaluate(() => { say('S1', '또', 1); say('S1', '또 하나', 1); say('S1', '또 하나'); });
  assert.match((await p.evaluate(() => utts()))[0], /먹자 또 하나$/); await p.evaluate(() => say('S1', '.')); assert.match((await p.evaluate(() => utts()))[0], /또 하나\.$/); assert.equal((await p.evaluate(() => P())).length, 1);
});
await T('끼어든 말은 따로 서고, 끄면 접힌다', { people: [{ ...me, spk: ['M'] }, { ...minsu, spk: ['A'] }] }, async p => {
  assert.deepEqual(await p.evaluate(() => last().sent[0].transcription_config.speaker_diarization_config.speakers.map(s => s.label)), ['나', '민수']);
  await p.evaluate(() => { say('나', '안녕하세요'); say('S1', '아 배고프다 밥'); say('민수', '반갑습니다'); say('UU', '그래요'); });
  assert.deepEqual(await p.evaluate(() => utts()), ['나: 안녕하세요', '사람 1: 아 배고프다 밥', '민수: 반갑습니다 그래요']);
  await p.locator('.chip-eye').nth(2).click(); assert.equal(await p.locator('.folded').count(), 1);
});
await T('대화 중 이름을 지으면 목소리를 기억하고, 옛 이름표로 와도 그 사람이다', { people: [{ ...me, spk: ['M'] }] }, async p => {
  await p.evaluate(() => say('S1', '처음 뵙겠습니다 안녕하세요'));
  await p.locator('.chip-name').nth(1).click(); await p.fill('#sheetName', '손자'); await p.click('#sheetSave');
  assert.ok(await p.evaluate(() => last().sent.some(m => m.message === 'GetSpeakers')));
  await p.evaluate(() => last().msg({ message: 'SpeakersResult', speakers: [{ label: '나', speaker_identifiers: ['Z'] }, { label: 'S1', speaker_identifiers: ['G'] }] }));
  assert.deepEqual((await p.evaluate(() => P())).map(x => [x.name, x.spk]), [['나', ['M']], ['손자', ['G']]]);
  await p.locator('.chip-name').nth(0).click(); await p.fill('#sheetName', '할아버지'); await p.click('#sheetSave');
  await p.evaluate(() => say('나', '나도 반갑다')); assert.equal((await p.evaluate(() => P())).length, 2);
});
const enroll = async (p) => {
  await p.ms(700); await p.evaluate(t => say('S1', t, 1), PH);             // 조각만으로 다 읽음
  assert.ok(await p.evaluate(() => last().sent.some(m => m.message === 'EndOfStream' && m.last_seq_no === last().n)));
  await p.evaluate(t => { say('S2', t); last().msg({ message: 'SpeakersResult', speakers: [{ label: 'S2', speaker_identifiers: ['OK'] }] }); }, PH);  // 확정 때 이름표가 바뀜
};
await T('듣는 중 등록하면 받아쓰기를 멈췄다가 되살린다', {}, async p => {
  await p.locator('.chip-name').first().click(); await p.click('#recBtn'); await p.ms(300);
  assert.equal(await p.evaluate(() => live()), 1); await enroll(p);
  assert.match(await p.locator('#guideCue').innerText(), /기억했습니다/); assert.deepEqual((await p.evaluate(() => P()))[0].spk, ['OK']);
  await p.ms(1200); assert.equal(await p.evaluate(() => live()), 1); assert.match(await p.btn(), /정지/);
  assert.deepEqual(await p.evaluate(() => last().sent[0].transcription_config.speaker_diarization_config.speakers[0].speaker_identifiers), ['OK']);
});
await T('등록 중 끊기면 바로 알린다', {}, async p => {
  await p.locator('.chip-name').first().click(); await p.click('#recBtn'); await p.ms(700);
  await p.evaluate(() => last().drop()); assert.match(await p.locator('#guideCue').innerText(), /끊겼/);
});
await T('첫 설정에서 다른 사람도 문장을 보며 등록한다', { done: 0, people: [me, minsu] }, async p => {
  for (const s of ['#s1 [data-go="2"]', '#s2 [data-go="3"]', '#s3 [data-go="4"]']) { await p.click(s); await p.ms(150); }
  await p.locator('#setupPeople .btn').first().click(); await p.click('#recBtn');
  assert.match(await p.locator('#guideScript').innerText(), /국수/); await enroll(p);
  assert.deepEqual((await p.evaluate(() => P()))[1].spk, ['OK']); await p.click('#sheetClose'); await p.ms(200);
  assert.match(await p.locator('#setupPeople').innerText(), /기억함/);
  await p.click('#s4 [data-go="5"]'); await p.click('#finishSetup'); await p.ms(900); assert.match(await p.btn(), /정지/);
});
await T('모두 지우면 자막도 정말 없다, 연결은 남는다', {}, async p => {
  await p.evaluate(() => say('S1', '지워져야 할 이야기입니다')); await p.evaluate(() => document.getElementById('wipeYes').click()); await p.ms(2500);
  const l = await p.evaluate(() => [localStorage.talk || '', localStorage.smCode, localStorage.setupDone || '']);
  assert.ok(!l[0].includes('이야기')); assert.equal(l[1], 'XXXXXX'); assert.equal(l[2], '');
});
await T('사람 지우기는 한 번 더 묻는다', { people: [me, minsu] }, async p => {
  await p.locator('.chip-name').nth(1).click(); await p.click('#sheetDel'); assert.equal((await p.evaluate(() => P())).length, 2);
  await p.click('#sheetDel'); assert.equal((await p.evaluate(() => P())).length, 1);
});
await T('브라우저 음성 인식이 없어도 화자 구분은 된다', { noSR: 1 }, async p => {
  assert.ok(!await p.locator('#micBtn').isDisabled()); assert.match(await p.btn(), /정지/);
});
await T('마이크가 막히면 되풀이하지 않고 알린다', { deny: 1 }, async p => {
  await p.ms(2500); assert.equal(await p.evaluate(() => asks), 1); assert.match(await p.locator('#blocked').innerText(), /마이크가 막혀/);
});
await T('기기에 남은 긴 키를 지우고, 엉뚱한 #주소가 암호를 덮지 않는다', { ls: { smKey: 'LONGKEY', smAuth: 'key', smUrl: 'https://dead.example' } }, async p => {
  assert.match(await p.btn(), /정지/); await p.evaluate(() => { location.hash = 'somewhere'; }); await p.reload(); await p.ms(1200);
  assert.equal(await p.evaluate(() => localStorage.smKey ?? 'none'), 'none'); assert.equal(await p.evaluate(() => localStorage.smCode), 'XXXXXX');
});
await T('아이폰 설치본은 멈췄다 켜도 마이크를 다시 묻지 않는다', { ios: 1, prompt: 1 }, async p => {
  assert.match(await p.btn(), /눌러서/); await p.click('#micBtn'); await p.ms(700); await p.click('#micBtn'); await p.ms(200);
  await p.click('#micBtn'); await p.ms(700); assert.equal(await p.evaluate(() => asks), 1); assert.match(await p.btn(), /정지/);
});
const only = async p => { await p.click('#pull'); await p.ms(300); await p.click('#only'); await p.click('#pull'); await p.ms(350); };
await T('등록한 사람만: 나머지는 접히고, 이름표도 숨고, 껐다 켜도 남는다', { people: [{ ...me, spk: ['M'] }] }, async p => {
  await p.evaluate(() => { say('나', '저녁 먹자'); say('S1', '오늘의 주요 뉴스입니다'); say('S2', '날씨 전해 드립니다'); });
  assert.equal((await p.evaluate(() => utts())).length, 3); await only(p);
  assert.deepEqual(await p.evaluate(() => utts()), ['나: 저녁 먹자']); assert.equal(await p.locator('.folded').count(), 1);
  assert.deepEqual(await p.locator('.chip-name').allInnerTexts(), ['나']);
  await p.locator('.folded').first().click(); assert.equal((await p.evaluate(() => utts())).length, 3);
  await p.reload(); await p.ms(1200); assert.deepEqual(await p.evaluate(() => utts()), ['나: 저녁 먹자']);
  await only(p); assert.equal((await p.evaluate(() => utts())).length, 3); assert.equal(await p.locator('.chip-name').count(), 3);
});
await T('등록한 사람이 없으면 등록한 사람만은 걸리지 않는다', { ls: { only: '1' } }, async p => {
  assert.ok(await p.locator('#only').isDisabled()); await p.evaluate(() => say('S1', '안녕하세요 반갑습니다'));
  assert.equal((await p.evaluate(() => utts())).length, 1);
});
// 손가락으로 끈다. 크롬은 진짜 터치를 보내 touch-action 까지 본다. WebKit 은 포인터 이벤트로 흉내 낸다.
const swipe = async (p, x, y, dx, dy) => {
  const at = i => [x + dx * i / 8, y + dy * i / 8];
  if (kind === 'chromium') {
    const c = await p.context().newCDPSession(p), send = (type, i) => c.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x: at(i)[0], y: at(i)[1] }] });
    await send('touchStart', 0); for (let i = 1; i <= 8; i++) { await send('touchMove', i); await p.ms(16); } await send('touchEnd');
  } else await p.evaluate(([x, y, dx, dy]) => {
    const el = document.elementFromPoint(x, y), ev = (t, i, b) => el.dispatchEvent(new PointerEvent(t, { bubbles: true, isPrimary: true, pointerId: 1, buttons: b, clientX: x + dx * i / 8, clientY: y + dy * i / 8 }));
    ev('pointerdown', 0, 1); for (let i = 1; i <= 8; i++) ev('pointermove', i, 1); ev('pointerup', 8, 0);
  }, [x, y, dx, dy]);
  await p.ms(350);
};
const shown = p => p.evaluate(() => { const r = document.getElementById('panel').getBoundingClientRect(); return !document.getElementById('panel').hidden && Math.abs(r.top) < 1; });
const many = [...'가나다라마바'].map((n, i) => ({ id: 'q' + i, name: '손님' + n, tone: 't' + (i + 1), on: true, inRoom: true }));
await T('이름 줄을 끌어내리면 설정이 열리고, 밀어 올리면 닫힌다', { people: [me, ...many] }, async p => {
  assert.equal(await p.locator('#only').isVisible(), false);
  await swipe(p, 60, 28, 0, 160); assert.ok(await shown(p)); assert.ok(await p.locator('#veil').isHidden());   // 이름표 위에서 끌어도 이름 창이 안 뜬다
  const h = await p.evaluate(() => document.getElementById('pull').getBoundingClientRect().top + 10);
  await swipe(p, 195, h, 0, -160); assert.ok(await p.locator('#panel').isHidden());
  await swipe(p, 60, 28, 0, 24); assert.ok(await p.locator('#panel').isHidden());                                // 조금 끌다 놓으면 도로 올라간다
  await swipe(p, 195, 70, 0, 160); assert.ok(await shown(p));                                                    // 화살표를 잡아도
  await swipe(p, 195, 780, 0, -120); assert.ok(await p.locator('#panel').isHidden());                            // 바깥을 밀어 올려도
  assert.match(await p.btn(), /정지/);                                                                            // 그동안 받아쓰기는 끊기지 않는다
  assert.equal(await p.evaluate(() => loads), 1);
});
await T('이름 줄이 통째로 손가락을 따라 내려오고, 설정이 그 위에 붙어 있다', { touch: 1 }, async p => {
  const at = () => p.evaluate(() => ({ 줄: document.getElementById('top').getBoundingClientRect().top, 설정밑: document.getElementById('panel').getBoundingClientRect().bottom }));
  const c = await p.context().newCDPSession(p), go = (type, y) => c.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x: 60, y }] });
  await go('touchStart', 28); for (let y = 38; y <= 228; y += 10) await go('touchMove', y); await p.ms(60);
  const a = await at(); assert.ok(Math.abs(a.줄 - 200) < 2 && Math.abs(a.설정밑 - a.줄) < 1, JSON.stringify(a)); await go('touchEnd'); await p.ms(400);
  assert.ok(await shown(p)); assert.ok(await p.locator('.chip-name').first().isVisible());                       // 다 내려와도 이름은 보인다
  assert.ok(await p.evaluate(() => document.getElementById('panel').classList.contains('fit')));
  await swipe(p, 100, 300, 0, -120); assert.ok(await p.locator('#panel').isHidden());                            // 짧으면 설정 어디를 밀어 올려도 닫힌다
  await p.click('#pull'); await p.ms(350); for (let i = 0; i < 5; i++) await p.click('#verLabel'); await p.ms(500);
  assert.ok(await shown(p)); await swipe(p, 100, 500, 0, -200); assert.ok(await shown(p));                       // 길면 넘겨진다
  assert.ok(await p.evaluate(() => document.querySelector('.panel-body').scrollTop > 100));
});
// iOS 26 부터: 위 가운데 4px 아래에 폭 90% 넘는 불투명한 고정 줄이 없으면 시계 밑이 흐려진다
const solidTop = p => p.evaluate(() => { let e = document.elementFromPoint(innerWidth / 2, 4); while (e && !/fixed|sticky/.test(getComputedStyle(e).position)) e = e.parentElement;
  if (!e) return false; const r = e.getBoundingClientRect(), c = getComputedStyle(e); return r.width >= .9 * (innerWidth - 8) && r.height > 10 && /^rgb\(/.test(c.backgroundColor) && c.opacity === '1'; });
await T('아이폰 위쪽이 흐려지지 않을 조건을 갖춘다', {}, async p => { assert.ok(await solidTop(p)); await p.click('#pull'); await p.ms(350); assert.ok(await solidTop(p)); });
await T('첫 설정 화면도 갖춘다', { done: 0 }, async p => assert.ok(await solidTop(p)));
await T('이름 줄은 옆으로 넘어가고, 그때 설정은 열리지 않는다', { people: [me, ...many], touch: 1 }, async p => {
  await swipe(p, 300, 28, -200, 12); assert.ok(await p.locator('#panel').isHidden());
  assert.ok(await p.evaluate(() => document.getElementById('chips').scrollLeft > 50));
});
await T('화살표를 누르거나, 바깥을 누르거나, 뒤로 가도 된다', {}, async p => {
  await p.click('#pull'); await p.ms(300); assert.ok(await shown(p));
  await p.goBack(); await p.ms(350); assert.ok(await p.locator('#panel').isHidden());
  await p.click('#pull'); await p.ms(300); await p.evaluate(() => document.getElementById('panelVeil').click()); await p.ms(350); assert.ok(await p.locator('#panel').isHidden());
  await p.click('#pull'); await p.ms(300); for (let i = 0; i < 5; i++) await p.click('#verLabel');
  assert.ok(await p.locator('#adminOnly').isVisible()); await p.click('#pull'); await p.ms(350);
  await p.click('#pull'); await p.ms(300); assert.ok(await p.locator('#adminOnly').isHidden());
});
await T('마우스로 끌고 놓은 것이 누른 것으로 치이지 않는다', { touch: 1 }, async p => {
  const drag = async (x, y, dy) => { await p.mouse.move(x, y); await p.mouse.down(); await p.mouse.move(x, y + dy, { steps: 8 }); await p.mouse.up(); await p.ms(400); };
  await p.click('#pull'); await p.ms(300); await p.click('#pull'); await p.ms(350);      // 뒤로 갈 데를 하나 만들어 둔다
  await drag(195, 70, 160); assert.ok(await shown(p));
  const y = await p.evaluate(() => document.getElementById('pull').getBoundingClientRect().top + 10);
  await drag(195, y, -30); assert.ok(await shown(p));                                                // 조금 밀다 말면 열린 채로
  await drag(195, y, -160); assert.ok(await p.locator('#panel').isHidden()); assert.equal(await p.evaluate(() => loads), 1);
  assert.match(await p.btn(), /정지/);
});
await T('좁은 폰과 긴 이름에서도 설정이 옆으로 넘치지 않는다', { people: [{ ...me, spk: ['M'] }, { ...minsu, name: '열두글자나되는아주긴이름', spk: ['A'], voiceAt: 1.7e12 }] }, async p => {
  await p.setViewportSize({ width: 320, height: 568 }); await p.click('#pull'); await p.ms(350); for (let i = 0; i < 5; i++) await p.click('#verLabel'); await p.ms(300);
  assert.deepEqual(await p.evaluate(() => { const B = document.querySelector('.panel-body'); return [B.scrollWidth - B.clientWidth, ...[...B.querySelectorAll('button')].filter(e => e.offsetParent && e.scrollWidth > e.clientWidth + 1).map(e => e.textContent)]; }), [0]);
});
const names = p => p.evaluate(() => P().map(x => x.name)), dz = p => p.evaluate(() => last().sent[0].transcription_config.speaker_diarization_config);
const again = async p => { await p.click('#micBtn'); await p.ms(200); await p.click('#micBtn'); await p.ms(700); };
const known = { ...me, spk: ['M'] };
await T('낯선 사람도 다시 연결했을 때 뒤섞이지 않는다', { people: [known] }, async p => {
  assert.equal((await dz(p)).speaker_sensitivity, .8); assert.ok(!(await dz(p)).prefer_current_speaker);
  await p.evaluate(() => { say('S1', '안녕하세요 저는 남자입니다'); say('S2', '안녕하세요 저는 여자입니다'); }); assert.deepEqual(await names(p), ['나', '사람 1', '사람 2']);
  await p.evaluate(() => last().msg({ message: 'SpeakersResult', speakers: [{ label: 'S1', speaker_identifiers: ['남'] }, { label: 'S2', speaker_identifiers: ['여'] }] }));
  await again(p); assert.deepEqual((await dz(p)).speakers.map(s => s.label + s.speaker_identifiers), ['나M', '사람 1남', '사람 2여']);
  await p.evaluate(() => { say('사람 2', '저 아까 그 여자예요'); say('S1', '저는 새로 온 사람이에요'); });
  assert.deepEqual((await p.evaluate(() => utts())).slice(-2), ['사람 2: 저 아까 그 여자예요', '사람 3: 저는 새로 온 사람이에요']);
  assert.ok(await p.evaluate(() => P().every(x => x.isMe || !(x.spk || []).length)));                                      // 등록한 것으로 치지는 않는다
  await p.locator('.chip-name').nth(1).click(); await p.fill('#sheetName', '민수'); await p.click('#sheetSave');
  assert.deepEqual((await p.evaluate(() => P()))[1].spk, ['남']);                                                   // 이름을 지으면 그때 등록된다
});
await T('식별자를 못 받고 끊겨도 남의 자리에 앉히지 않는다', { people: [known] }, async p => {
  await p.evaluate(() => say('S1', '안녕하세요 저는 남자입니다')); await again(p); await p.evaluate(() => say('S1', '안녕하세요 저는 여자입니다'));
  assert.deepEqual(await p.evaluate(() => utts()), ['사람 1: 안녕하세요 저는 남자입니다', '사람 2: 안녕하세요 저는 여자입니다']);
});
await T('말이 쌓이면 5초마다 식별자를 묻는다', { people: [known], audio: 1 }, async p => {
  const asked = () => p.evaluate(() => last().sent.filter(m => m.message === 'GetSpeakers').length);
  await p.ms(5000); assert.equal(await asked(), 0); await p.evaluate(() => say('S1', '안녕하세요 반갑습니다')); await p.ms(5500); assert.equal(await asked(), 1); await p.ms(5000); assert.equal(await asked(), 1);
});
await T('여러 번 껐다 켜도 자리가 차서 한데 몰리지 않는다', { people: [known] }, async p => {
  for (let i = 0; i < 9; i++) { await p.evaluate(i => say('S1', i + '번째로 온 사람입니다'), i); await again(p); }
  assert.ok(!(await names(p)).includes('다른 목소리')); assert.equal(new Set((await p.evaluate(() => utts())).map(u => u.split(':')[0])).size, 9);
  assert.ok(await p.locator('.chip-name').count() <= 7);
});
const ago = h => Date.now() - h * 3600000, str = (n, h, x) => ({ id: 'x' + n, name: '사람 ' + n, tone: 't' + n, on: true, inRoom: true, heard: ['H' + n], heardAt: ago(h), ...x });
await T('반나절 지난 낯선 사람은 비켜나고, 한 말과 이름 있는 사람은 남는다', { people: [known, str(1, 20), str(2, 20), str(3, 1), minsu], ls: { talk: JSON.stringify({ e: [{ key: 'a', pid: 'x2', text: '어제 한 말', conf: 1, startedAt: ago(20) }] }) } }, async p => {
  assert.deepEqual(await p.locator('.chip-name').allInnerTexts(), ['나', '사람 3', '민수']); assert.deepEqual(await p.evaluate(() => utts()), ['사람 2: 어제 한 말']);
  assert.deepEqual((await p.evaluate(() => P())).map(x => x.name + (x.heard || '')), ['나', '사람 2', '사람 3H3', '민수']);
});
console.log(`${kind}: ${n} 통과, ${bad} 실패`); await b.close(); process.exit(bad ? 1 : 0);
