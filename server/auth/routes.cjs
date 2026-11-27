const express = require('express');
const { createHmac, randomInt, randomUUID, timingSafeEqual } = require('node:crypto');
const { transaction } = require('../database/accounts.cjs');
const { hashPassword, matchesPassword } = require('./passwords.cjs');

const CODE_LIFETIME = 10 * 60_000;
const EMAIL = /^[a-z0-9_+%-]+(?:\.[a-z0-9_+%-]+)*@[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)+$/i;
const NICK = /^[\p{L}\p{N}_-]{2,24}$/u;
const emailOf = value => typeof value === 'string' ? value.trim().toLowerCase() : '';
const validEmail = value => value.length <= 254 && value.indexOf('@') <= 64 && EMAIL.test(value);
const validPassword = value => typeof value === 'string' && value.length >= 12 && value.length <= 128;

function fail(status, message) {
  throw Object.assign(new Error(message), { status });
}

function limit(db, key, max, period) {
  const now = Date.now();
  const row = db.prepare(`
    INSERT INTO auth_limits VALUES (?, 1, ?)
    ON CONFLICT(key) DO UPDATE SET
      hits = CASE WHEN expires <= ? THEN 1 ELSE hits + 1 END,
      expires = CASE WHEN expires <= ? THEN excluded.expires ELSE expires END
    RETURNING hits
  `).get(key, now + period, now, now);
  if (row.hits > max) fail(429, 'Слишком много попыток. Попробуй немного позже.');
}

function sessionCall(session, method) {
  return new Promise((resolve, reject) => session[method](error => error ? reject(error) : resolve()));
}

function accountFromSession(db) {
  const lookup = db.prepare('SELECT id, nickname, email, revision FROM accounts WHERE id = ?');
  return req => {
    if (!req.session?.accountId) return null;
    const row = lookup.get(req.session.accountId);
    return row?.revision === req.session.revision ? row : null;
  };
}

function createAuth({ db, sendCode, secret, cookieName, cookieOptions, canReview }) {
  const router = express.Router();
  const dummyPassword = hashPassword(randomUUID());
  const lookupEmail = db.prepare('SELECT * FROM accounts WHERE email = ?');
  const lookupId = db.prepare('SELECT * FROM accounts WHERE id = ?');
  const lookupCode = db.prepare('SELECT * FROM email_codes WHERE id = ? AND owner = ?');
  const deleteCode = db.prepare('DELETE FROM email_codes WHERE id = ?');

  const codeDigest = (id, code) => createHmac('sha256', secret).update(id + ':' + code).digest();
  const account = accountFromSession(db);
  const profileOf = ({ id, nickname, email }) => ({ id, nickname, email, canReviewHomework: Boolean(canReview?.(email)) });

  async function login(req, row) {
    await sessionCall(req.session, 'regenerate');
    req.session.accountId = row.id;
    req.session.revision = row.revision;
    await sessionCall(req.session, 'save');
    return profileOf(row);
  }

  function requestLimit(req, category, email, max, period) {
    limit(db, category + ':ip:' + req.ip, max * 5, period);
    if (email) limit(db, category + ':email:' + email, max, period);
  }

  function cleanExpired() {
    const now = Date.now();
    db.prepare('DELETE FROM email_codes WHERE expires <= ?').run(now);
    db.prepare('DELETE FROM auth_limits WHERE expires <= ?').run(now);
    db.prepare('DELETE FROM sessions WHERE expires <= ?').run(now);
  }

  async function issue(req, { purpose, email, nickname = null, passwordHash = null, revision = null, deliver = true }) {
    requestLimit(req, 'mail', email, 6, 15 * 60_000);
    limit(db, 'resend:' + email, 1, 60_000);
    const id = randomUUID();
    if (!req.session.flowOwner) {
      req.session.flowOwner = randomUUID();
      await sessionCall(req.session, 'save');
    }
    if (!deliver) return { challengeId: id };
    const code = String(randomInt(0, 1_000_000)).padStart(6, '0');
    db.prepare(`
      INSERT INTO email_codes(id,purpose,email,owner,nickname,password_hash,digest,expires,expected_revision)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(id, purpose, email, req.session.flowOwner, nickname, passwordHash,
      codeDigest(id, code).toString('hex'), Date.now() + CODE_LIFETIME, revision);
    try {
      await sendCode({ purpose, email, code });
    } catch {
      deleteCode.run(id);
      db.prepare('DELETE FROM auth_limits WHERE key = ?').run('resend:' + email);
      fail(503, 'Почта временно недоступна. Попробуй отправить код ещё раз.');
    }
    return { challengeId: id };
  }

  function challenge(req, id, purpose) {
    if (typeof id !== 'string' || !req.session.flowOwner) return null;
    const row = lookupCode.get(id, req.session.flowOwner);
    return row?.purpose === purpose && row.expires > Date.now() ? row : null;
  }

  function checkCode(req, purpose) {
    requestLimit(req, 'code', null, 8, 15 * 60_000);
    const { challengeId, code } = req.body;
    const row = challenge(req, challengeId, purpose);
    if (!row || row.attempts >= 5 || typeof code !== 'string' || !/^\d{6}$/.test(code)) {
      fail(400, 'Код неверен или истёк. Проверь письмо или запроси новый код.');
    }
    if (!timingSafeEqual(codeDigest(row.id, code), Buffer.from(row.digest, 'hex'))) {
      db.prepare('UPDATE email_codes SET attempts = attempts + 1 WHERE id = ?').run(row.id);
      fail(400, 'Код неверен или истёк. Проверь письмо или запроси новый код.');
    }
    return row;
  }

  router.get('/session', (req, res) => {
    const current = account(req);
    res.json({ account: current ? profileOf(current) : null });
  });

  router.post('/register', async (req, res) => {
    const { password } = req.body;
    const email = emailOf(req.body.email);
    const nickname = typeof req.body.nickname === 'string' ? req.body.nickname.trim().normalize('NFC') : '';
    if (!validEmail(email) || !validPassword(password) || !NICK.test(nickname)) {
      fail(400, 'Проверь почту, ник и пароль. Для ника подойдут 2–24 буквы, цифры, дефис или подчёркивание. Для пароля нужно от 12 до 128 символов.');
    }
    cleanExpired();
    requestLimit(req, 'register', email, 8, 15 * 60_000);
    if (db.prepare('SELECT 1 FROM accounts WHERE nickname = ?').get(nickname)) {
      fail(409, 'Этот ник уже занят. Выбери другой.');
    }
    const passwordHash = await hashPassword(password);
    const deliver = !lookupEmail.get(email);
    res.json(await issue(req, { purpose: 'register', email, nickname, passwordHash, deliver }));
  });

  router.post('/register/confirm', async (req, res) => {
    const row = checkCode(req, 'register');
    const created = transaction(db, () => {
      if (!challenge(req, row.id, 'register')) fail(400, 'Запроси новый код.');
      if (lookupEmail.get(row.email) || db.prepare('SELECT 1 FROM accounts WHERE nickname = ?').get(row.nickname)) {
        fail(409, 'Почта или ник уже используются. Войди или начни регистрацию заново.');
      }
      const id = randomUUID();
      db.prepare('INSERT INTO accounts(id,nickname,email,password_hash) VALUES (?, ?, ?, ?)')
        .run(id, row.nickname, row.email, row.password_hash);
      db.prepare("DELETE FROM email_codes WHERE email = ? AND purpose = 'register'").run(row.email);
      return lookupId.get(id);
    });
    res.status(201).json({ account: await login(req, created) });
  });

  router.post('/login', async (req, res) => {
    const email = emailOf(req.body.email);
    const { password } = req.body;
    if (!validEmail(email) || typeof password !== 'string' || !password.length || password.length > 128) {
      fail(400, 'Введи почту и пароль.');
    }
    cleanExpired();
    requestLimit(req, 'login', email, 10, 15 * 60_000);
    const row = lookupEmail.get(email);
    const matches = await matchesPassword(password, row?.password_hash ?? await dummyPassword);
    if (!matches || !row || lookupId.get(row.id)?.revision !== row.revision) {
      fail(401, 'Почта или пароль неверны.');
    }
    res.json({ account: await login(req, row) });
  });

  router.post('/logout', async (req, res) => {
    await sessionCall(req.session, 'destroy');
    res.clearCookie(cookieName, cookieOptions).json({ account: null });
  });

  router.post('/password/request', async (req, res) => {
    const email = emailOf(req.body.email);
    if (!validEmail(email)) fail(400, 'Проверь адрес электронной почты.');
    cleanExpired();
    requestLimit(req, 'password', email, 8, 15 * 60_000);
    const row = lookupEmail.get(email);
    res.json(await issue(req, { purpose: 'reset', email, revision: row?.revision, deliver: Boolean(row) }));
  });

  router.post('/password/confirm', async (req, res) => {
    if (!validPassword(req.body.password)) fail(400, 'Новый пароль должен содержать от 12 до 128 символов.');
    const row = checkCode(req, 'reset');
    const newHash = await hashPassword(req.body.password);
    transaction(db, () => {
      if (!challenge(req, row.id, 'reset')) fail(400, 'Запроси новый код.');
      const result = db.prepare('UPDATE accounts SET password_hash = ?, revision = revision + 1 WHERE email = ? AND revision = ?')
        .run(newHash, row.email, row.expected_revision);
      if (!result.changes) fail(400, 'Запроси новый код.');
      db.prepare("DELETE FROM email_codes WHERE email = ? AND purpose = 'reset'").run(row.email);
    });
    if (req.session.accountId && !account(req)) {
      await sessionCall(req.session, 'destroy');
      res.clearCookie(cookieName, cookieOptions);
    }
    const current = account(req);
    res.json({ account: current ? profileOf(current) : null });
  });

  router.post('/resend', async (req, res) => {
    const { challengeId, purpose } = req.body;
    if (!['register', 'reset'].includes(purpose)) fail(400, 'Открой форму заново и запроси новый код.');
    const row = challenge(req, challengeId, purpose);
    if (!row) fail(400, 'Открой предыдущий шаг и запроси новый код.');
    if (row.expires - Date.now() > CODE_LIFETIME - 60_000) fail(429, 'Новый код можно запросить через минуту.');
    const next = await issue(req, {
      purpose, email: row.email, nickname: row.nickname,
      passwordHash: row.password_hash, revision: row.expected_revision
    });
    deleteCode.run(row.id);
    res.json(next);
  });

  return router;
}

module.exports = { createAuth, accountFromSession };
