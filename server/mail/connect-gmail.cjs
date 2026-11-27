const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { createHash, randomBytes } = require('node:crypto');
const { gmailSendScope, requestGoogleToken, verifyGoogleSender } = require('./gmail-api.cjs');

const root = path.resolve(__dirname, '..', '..');

async function connect() {
  process.loadEnvFile(path.join(root, '.env'));
  const from = process.env.MAIL_FROM;
  if (!from) throw new Error('Укажи адрес отправителя в MAIL_FROM.');
  if (!process.argv[2]) throw new Error('Укажи путь к JSON-файлу настольного клиента из Google Cloud.');
  let client;
  try { client = JSON.parse(fs.readFileSync(process.argv[2], 'utf8')).installed; }
  catch { throw new Error('Не удалось прочитать JSON-файл, скачанный из Google Cloud.'); }
  if (!(typeof client?.client_id === 'string' && client.client_id.endsWith('.apps.googleusercontent.com')
    && typeof client.client_secret === 'string' && client.client_secret)) {
    throw new Error('Нужен JSON для клиента с типом «Приложение для ПК».');
  }

  const verifier = randomBytes(48).toString('base64url');
  const state = randomBytes(32).toString('base64url');
  const challenge = createHash('sha256').update(verifier).digest('base64url');
  const directory = path.join(root, '.studyquest-data');
  let busy = false;
  const server = http.createServer(async (req, res) => {
    const host = '127.0.0.1:' + server.address().port;
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    let url;
    try { url = new URL(req.url, 'http://' + host); }
    catch { res.writeHead(400).end(); return; }
    if (req.method !== 'GET' || req.headers.host !== host || url.host !== host || url.pathname !== '/oauth2/callback') {
      res.writeHead(404).end();
      return;
    }
    if (url.searchParams.get('state') !== state || busy) {
      res.writeHead(400).end('Открой исходную ссылку подключения Gmail.');
      return;
    }
    busy = true;
    try {
      const code = url.searchParams.get('code');
      if (!code) throw new Error('В Google не было подтверждено разрешение на отправку.');
      const tokens = await requestGoogleToken({
        grant_type: 'authorization_code', code, client_id: client.client_id,
        client_secret: client.client_secret, code_verifier: verifier,
        redirect_uri: 'http://' + host + '/oauth2/callback'
      });
      if (!tokens.access_token || !tokens.refresh_token || !tokens.scope?.split(' ').includes(gmailSendScope)) {
        throw new Error('Google не предоставил постоянный доступ к отправке писем.');
      }
      await verifyGoogleSender(tokens.access_token, from);
      fs.mkdirSync(directory, { recursive: true, mode: 0o700 });
      const file = path.join(directory, 'gmail-oauth.json');
      const temporary = file + '.' + randomBytes(8).toString('hex');
      try {
        fs.writeFileSync(temporary, JSON.stringify({
          clientId: client.client_id, clientSecret: client.client_secret, refreshToken: tokens.refresh_token
        }), { flag: 'wx', mode: 0o600 });
        fs.renameSync(temporary, file);
      } finally { if (fs.existsSync(temporary)) fs.unlinkSync(temporary); }
      res.end('StudyQuest получил разрешение отправлять письма. Можно закрыть вкладку.');
      console.log('Авторизация Gmail сохранена. Запусти npm.cmd run check:mail.');
    } catch (error) {
      res.writeHead(400).end(error.message);
      console.error(error.message);
      process.exitCode = 1;
    } finally { server.close(); }
  });
  server.on('error', () => {
    console.error('Не удалось открыть локальное окно подключения Gmail.');
    process.exitCode = 1;
  });
  server.listen(0, '127.0.0.1', () => {
    const redirect = 'http://127.0.0.1:' + server.address().port + '/oauth2/callback';
    const params = new URLSearchParams({
      client_id: client.client_id, response_type: 'code', redirect_uri: redirect,
      scope: 'openid email ' + gmailSendScope, state,
      code_challenge: challenge, code_challenge_method: 'S256',
      access_type: 'offline', prompt: 'consent', login_hint: from
    });
    console.log('Открой ссылку Google для подключения Gmail\nhttps://accounts.google.com/o/oauth2/v2/auth?' + params);
  });
  const timer = setTimeout(() => {
    console.error('Истекло время подключения Gmail. Запусти команду заново.');
    server.close();
    process.exitCode = 1;
  }, 15 * 60 * 1000);
  timer.unref();
  server.on('close', () => clearTimeout(timer));
}

connect().catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
