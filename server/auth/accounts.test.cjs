const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const { createApp } = require('../app.cjs');
const { openAccounts } = require('../database/accounts.cjs');

test('register, verify ownership, switch sessions and reset password', async t => {
  const db = openAccounts(':memory:');
  const inbox = [];
  const reviewMail = [];
  let deliverReview = false;
  const server = http.createServer();
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  t.after(async () => {
    await new Promise(resolve => server.close(resolve));
    db.close();
  });
  const origin = 'http://127.0.0.1:' + server.address().port;
  server.on('request', createApp({
    db, secret: 'example secret for isolated integration testing only',
    publicOrigin: origin,
    sendCode: async message => { inbox.push(message); },
    reviewerEmails: ['player2@studyquest.example'],
    sendReview: async message => {
      reviewMail.push(message);
      if (!deliverReview) throw new Error('Simulated SMTP failure');
    }
  }));

  function browser() {
    let cookie = '';
    async function call(route, fields, source = origin) {
      const headers = { Cookie: cookie };
      const options = { headers };
      if (fields !== undefined) {
        headers.Origin = source;
        headers['Content-Type'] = 'application/json';
        Object.assign(options, { method: 'POST', body: JSON.stringify(fields) });
      }
      const response = await fetch(origin + (route.startsWith('/') ? route : '/api/auth/' + route), options);
      const setCookie = response.headers.get('set-cookie');
      if (setCookie) {
        assert.match(setCookie, /HttpOnly/i);
        cookie = setCookie.split(';')[0];
      }
      const json = response.headers.get('content-type')?.includes('application/json');
      return { status: response.status, data: json ? await response.json() : Buffer.from(await response.arrayBuffer()) };
    }
    return { call };
  }

  const first = browser(), second = browser();
  const password = 'A long password #1', newPassword = 'A different password #2';
  const alice = { nickname: 'Luna', email: 'Luna@studyquest.example', password };
  const bob = { nickname: 'luna', email: 'player2@studyquest.example', password };
  assert.equal((await first.call('register', alice, 'https://different.example')).status, 403);
  assert.equal((await first.call('register', { ...alice, email: 'luna@example.com,other@example.com' })).status, 400);
  assert.equal(inbox.length, 0);
  assert.deepEqual((await first.call('session')).data, { account: null });

  const start = await first.call('register', alice);
  assert.equal(start.status, 200);
  assert.deepEqual(Object.keys(start.data), ['challengeId']);
  const { challengeId } = start.data;
  const { code } = inbox.at(-1);
  assert.match(code, /^\d{6}$/);
  assert.equal(inbox.at(-1).email, alice.email.toLowerCase());
  assert.equal((await first.call('login', alice)).status, 401);
  assert.equal((await second.call('register/confirm', { challengeId, code })).status, 400);
  assert.equal((await first.call('register/confirm', { challengeId, code: code === '000000' ? '000001' : '000000' })).status, 400);
  assert.equal((await first.call('resend', { challengeId, purpose: 'register' })).status, 429);

  const verified = await first.call('register/confirm', { challengeId, code });
  assert.equal(verified.status, 201);
  assert.equal(verified.data.account.nickname, 'Luna');
  assert.equal((await first.call('register/confirm', { challengeId, code })).status, 400);
  assert.equal((await first.call('session')).data.account.id, verified.data.account.id);
  const stored = db.prepare('SELECT password_hash FROM accounts WHERE id = ?').get(verified.data.account.id);
  assert.match(stored.password_hash, /^[a-f0-9]{32}:[a-f0-9]{64}$/);

  const next = await second.call('register', bob);
  const secondVerified = await second.call('register/confirm', { challengeId: next.data.challengeId, code: inbox.at(-1).code });
  assert.equal(secondVerified.status, 201);
  assert.equal(secondVerified.data.account.nickname, 'luna');
  assert.notEqual(secondVerified.data.account.id, verified.data.account.id);

  await t.test('private homework files and reliable review delivery', async () => {
    const lesson = '/api/homework/lessons/math-1';
    const queue = '/api/homework/review';
    const validFile = (name, content) => ({ name, base64: content.toString('base64') });
    const pdf = Buffer.from('%PDF-1.7\nExample result\n%%EOF\n');
    const png = Buffer.from('89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000d49444154789c636000020000050001a5f645400000000049454e44ae426082', 'hex');
    assert.equal(verified.data.account.canReviewHomework, false);
    assert.equal(secondVerified.data.account.canReviewHomework, true);
    assert.equal((await browser().call(lesson)).status, 401);
    assert.equal((await first.call(queue)).status, 403);
    assert.equal((await first.call('/homework/review')).status, 403);
    assert.equal((await second.call('/homework/review')).status, 200);

    const studentFile = validFile('Решение.pdf', pdf);
    assert.equal((await first.call(lesson, { answer: '', files: [{ ...studentFile, name: '../Решение.pdf' }] })).status, 400);
    assert.equal((await first.call(lesson, { answer: '', files: [{ ...studentFile, name: 'Ошибка.png' }] })).status, 400);
    const submitted = await first.call(lesson, { answer: 'Решение задачи', files: [studentFile] });
    assert.equal(submitted.status, 201);
    const reviewUrl = queue + '/' + submitted.data.work.id;
    const fileUrl = '/api/homework/files/' + submitted.data.work.submittedFiles[0].id;
    assert.deepEqual((await second.call(fileUrl)).data, pdf);
    assert.equal((await browser().call(fileUrl)).status, 401);
    assert.equal((await first.call(reviewUrl, { note: 'Моя оценка', files: [] })).status, 403);
    assert.equal((await first.call(lesson, { answer: 'Повторная попытка', files: [] })).data.work.id, submitted.data.work.id);

    const review = { note: 'Хорошая работа', files: [validFile('Разбор.pdf', pdf), validFile('Пометки.png', png)], email: 'wrong@example.com' };
    assert.equal((await second.call(reviewUrl, review)).data.emailState, 'failed');
    assert.equal(reviewMail.length, 1);
    const failedWork = (await first.call(lesson)).data.work;
    assert.equal(failedWork.note, review.note);
    assert.equal(failedWork.reviewedFiles.length, 2);
    assert.equal(reviewMail[0].email, alice.email.toLowerCase());
    assert.deepEqual(reviewMail[0].attachments.map(file => file.content), [pdf, png]);

    deliverReview = true;
    assert.equal((await second.call(reviewUrl + '/retry', {})).data.emailState, 'sent');
    assert.equal((await second.call(reviewUrl + '/retry', {})).data.emailState, 'sent');
    assert.equal(reviewMail.length, 2);
    assert.equal(reviewMail[0].messageId, reviewMail[1].messageId);
    assert.equal((await first.call(lesson)).data.work.emailState, 'sent');
  });

  const switched = await first.call('login', bob);
  assert.equal(switched.data.account.id, secondVerified.data.account.id);
  assert.equal((await first.call('logout', {})).status, 200);
  assert.deepEqual((await first.call('session')).data, { account: null });
  assert.equal((await second.call('session')).data.account.id, secondVerified.data.account.id);

  await first.call('login', bob);
  db.prepare('DELETE FROM auth_limits WHERE key LIKE ?').run('resend:%');
  const reset = await second.call('password/request', { email: bob.email });
  const resetFields = { challengeId: reset.data.challengeId, code: inbox.at(-1).code, password: newPassword };
  assert.equal((await second.call('password/confirm', resetFields)).status, 200);
  assert.deepEqual((await first.call('session')).data, { account: null });
  assert.deepEqual((await second.call('session')).data, { account: null });
  assert.equal((await first.call('password/confirm', resetFields)).status, 400);
  assert.equal((await first.call('login', bob)).status, 401);
  assert.equal((await first.call('login', { ...bob, password: newPassword })).status, 200);

  assert.equal((await fetch(origin + '/server/auth/routes.cjs')).status, 404);
  assert.equal((await fetch(origin + '/.env')).status, 404);
});
