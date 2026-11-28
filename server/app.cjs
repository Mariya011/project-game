const fs = require('node:fs');
const path = require('node:path');
const { randomBytes } = require('node:crypto');
const express = require('express');
const session = require('express-session');
const { openAccounts, SqliteSessions } = require('./database/accounts.cjs');
const { createAuth, accountFromSession } = require('./auth/routes.cjs');
const { createMailSender } = require('./mail/auth-mail.cjs');
const { createHomework } = require('./homework/routes.cjs');
const { createHomeworkWorker } = require('./homework/worker.cjs');
const { createLocalReviewer } = require('./homework/local-review.cjs');

const root = path.resolve(__dirname, '..');
const publicFiles = [
  'style.css', 'main.js', 'animations.js', 'game.js', 'courses.js', 'challenges.js',
  'assets/fonts/fonts.css', 'assets/fonts/OFL.txt',
  ...[1, 2, 3, 4, 5].map(number => 'assets/fonts/nunito-sans-' + number + '.ttf'),
  'assets/images/archipelago-cs.png', 'assets/vendor/gsap.min.js', 'assets/vendor/ScrollTrigger.min.js',
  'client/account/account.css', 'client/account/account.js', 'client/guest/prompt.js',
  'client/homework/homework.css', 'client/homework/homework.js', 'client/homework/review.js'
];

function createApp({ db, sendCode, secret, publicOrigin, localMail = false, sendReview, reviewerEmails = [], autoReview = false }) {
  const origin = new URL(publicOrigin);
  const secure = origin.protocol === 'https:';
  const devTunnel = origin.hostname.endsWith('.devtunnels.ms');
  if (origin.href !== origin.origin + '/' || (!secure && origin.origin !== 'http://' + origin.host)) {
    throw new Error('PUBLIC_ORIGIN должен содержать только адрес сайта (HTTP или HTTPS).');
  }
  if (!secure && origin.hostname !== '127.0.0.1') {
    throw new Error('Для внешнего адреса укажи HTTPS в PUBLIC_ORIGIN.');
  }
  const app = express();
  const cookieName = secure ? '__Host-studyquest' : 'studyquest.local';
  const cookieOptions = { httpOnly: true, secure, sameSite: 'lax', path: '/' };
  app.disable('x-powered-by');
  if (secure) app.set('trust proxy', 'loopback');
  app.use((req, res, next) => {
    // The tunnel passes the public host through the trusted loopback proxy.
    if (req.host !== origin.host || (secure && !req.secure)) {
      return res.status(421).send('Открой StudyQuest по адресу ' + origin.origin + '.');
    }
    res.set('X-Content-Type-Options', 'nosniff');
    res.set('Referrer-Policy', 'same-origin');
    next();
  });

  const accountFor = accountFromSession(db);
  const canReview = email => typeof sendReview === 'function' && reviewerEmails.includes(email);
  const sessionMiddleware = session({
    name: cookieName, secret, store: new SqliteSessions(db),
    resave: false, saveUninitialized: false,
    cookie: { ...cookieOptions, maxAge: 7 * 24 * 60 * 60_000 }
  });
  function fromPublicPage(req) {
    const source = req.get('origin');
    if (source === origin.origin) return true;
    const localHost = 'localhost:' + req.socket.localPort;
    if (!devTunnel || req.get('host') !== localHost || source !== 'http://' + localHost) return false;
    // Dev Tunnels rewrites a matching Origin and preserves the browser's public Referer.
    const fetchSite = req.get('sec-fetch-site');
    if (fetchSite && fetchSite !== 'same-origin') return false;
    try { return new URL(req.get('referer')).origin === origin.origin; }
    catch { return false; }
  }
  function apiGuard(req, res, next) {
    res.set('Cache-Control', 'no-store');
    if (req.method === 'POST' && !fromPublicPage(req)) {
      return res.status(403).json({ error: 'Обнови страницу и повтори действие.' });
    }
    if (req.method === 'POST' && !req.is('application/json')) {
      return res.status(415).json({ error: 'Не удалось прочитать форму.' });
    }
    next();
  }
  app.use('/api/auth', apiGuard, express.json({ limit: '8kb' }), sessionMiddleware, (req, res, next) => {
    if (req.method === 'POST' && (!req.body || Array.isArray(req.body))) {
      return res.status(400).json({ error: 'Не удалось прочитать форму.' });
    }
    next();
  }, createAuth({ db, sendCode, secret, cookieName, cookieOptions, canReview }));

  if (sendReview) {
    const mailMode = localMail ? 'local' : 'smtp';
    app.use('/api/homework', apiGuard, sessionMiddleware, createHomework({ db, accountFor, canReview, sendReview, mailMode, autoReview }));
    app.get('/homework/review', sessionMiddleware, (req, res) => {
      if (!canReview(accountFor(req)?.email)) return res.status(403).type('text').send('Войди в аккаунт преподавателя StudyQuest.');
      res.set('Cache-Control', 'no-store').sendFile(path.join(root, 'client/homework/review.html'));
    });
  }

  app.get(['/', '/index.html'], (req, res) => {
    const page = fs.readFileSync(path.join(root, 'index.html'), 'utf8')
      .replace('</head>', () =>
        '  <link rel="stylesheet" href="/client/account/account.css">\n' +
        (sendReview ? '  <link rel="stylesheet" href="/client/homework/homework.css">\n' : '') + '</head>')
      .replace('  <script src="main.js" defer></script>', () =>
        '  <script src="/client/account/account.js" defer' + (localMail ? ' data-local-mail' : '') + '></script>\n' +
        '  <script src="/client/guest/prompt.js" defer></script>\n' +
        (sendReview ? '  <script src="/client/homework/homework.js" defer></script>\n' : '') +
        '  <script src="main.js" defer></script>');
    res.set('Cache-Control', 'no-store').type('html').send(page);
  });
  for (const filename of publicFiles) {
    app.get('/' + filename, (req, res) => res.sendFile(path.join(root, filename)));
  }
  app.use((req, res) => res.status(404).json({ error: 'Страница не найдена.' }));
  app.use((error, req, res, next) => {
    if (res.headersSent) return next(error);
    const status = error.status >= 400 && error.status < 600 ? error.status : 500;
    if (status === 500) console.error(error.name, error.code || 'unexpected error');
    const message = error.type === 'entity.parse.failed' ? 'Не удалось прочитать форму.'
      : status === 500 ? 'Что-то пошло не так. Попробуй ещё раз.' : error.message;
    res.status(status).json({ error: message });
  });
  return app;
}

async function start() {
  const envFile = path.join(root, '.env');
  if (fs.existsSync(envFile)) process.loadEnvFile(envFile);
  const localMail = process.argv.includes('--local-mail');
  const port = Number(process.env.PORT || 8766);
  const localOrigin = 'http://127.0.0.1:' + port;
  const publicOrigin = localMail ? localOrigin : process.env.PUBLIC_ORIGIN || localOrigin;
  if (process.env.NODE_ENV === 'production' && (localMail || !publicOrigin.startsWith('https:'))) {
    throw new Error('Для опубликованной версии нужны HTTPS и настоящая почта.');
  }
  const secret = process.env.SESSION_SECRET || (localMail ? randomBytes(32).toString('hex') : '');
  if (secret.length < 32) throw new Error('Задай SESSION_SECRET длиной не менее 32 символов.');
  const dataDirectory = path.join(root, '.studyquest-data');
  const oauthFile = path.join(dataDirectory, 'gmail-oauth.json');
  let gmailCredentials;
  if (!localMail && process.env.MAIL_TRANSPORT !== 'smtp' && fs.existsSync(oauthFile)) {
    try { gmailCredentials = JSON.parse(fs.readFileSync(oauthFile, 'utf8')); }
    catch { throw new Error('Не удалось прочитать авторизацию Gmail. Подключи Gmail заново.'); }
    if (!gmailCredentials || typeof gmailCredentials !== 'object') throw new Error('Подключи Gmail заново.');
  }
  const sendCode = createMailSender({
    smtpUrl: process.env.SMTP_URL, smtpHost: process.env.SMTP_HOST, smtpPort: process.env.SMTP_PORT,
    smtpUser: process.env.SMTP_USER, smtpPassword: process.env.SMTP_PASSWORD,
    from: process.env.MAIL_FROM, localMail, gmailCredentials
  });
  if (!localMail) {
    await sendCode.verify();
    console.log((gmailCredentials ? 'Gmail API' : 'SMTP') + ': подключение и вход подтверждены.');
  }
  if (process.argv.includes('--check-mail')) return;
  const db = openAccounts(path.join(dataDirectory, localMail ? 'accounts-dev.sqlite' : 'accounts.sqlite'));
  let defaultReviewer = '';
  if (gmailCredentials) defaultReviewer = process.env.MAIL_FROM;
  else if (!localMail && ['smtp.gmail.com', 'smtp.mail.ru'].includes(process.env.SMTP_HOST)) {
    defaultReviewer = process.env.SMTP_USER || '';
  }
  const reviewerEmails = (process.env.HOMEWORK_REVIEWER_EMAILS || defaultReviewer)
    .split(',').map(email => email.trim().toLowerCase()).filter(Boolean);
  const check = !localMail && process.env.HOMEWORK_AI_MODEL ? createLocalReviewer({
    model: process.env.HOMEWORK_AI_MODEL, pdfTool: process.env.HOMEWORK_PDF_TOOL
  }) : null;
  const app = createApp({
    db, sendCode, secret, publicOrigin, localMail, sendReview: sendCode.review, reviewerEmails, autoReview: Boolean(check)
  });
  app.listen(port, '127.0.0.1', () => {
    db.prepare("UPDATE homework SET email_state = 'failed' WHERE email_state = 'sending'").run();
    console.log('StudyQuest: ' + publicOrigin + '/');
    if (localMail) console.log('Локальная почта: коды появятся в этом терминале.');
    if (check) {
      const runOne = createHomeworkWorker({ db, check, sendReview: sendCode.review });
      const tick = () => runOne().catch(() => console.error('Не удалось обработать очередь проверки.'));
      setInterval(tick, 2500).unref();
      console.log('Автоматическая проверка домашних работ включена.');
      void tick();
    }
  });
}

if (require.main === module) {
  start().catch(error => {
    console.error(error.message);
    process.exitCode = 1;
  });
}

module.exports = { createApp };
