const nodemailer = require('nodemailer');

const gmailSendScope = 'https://www.googleapis.com/auth/gmail.send';
const googleTokenUrl = 'https://oauth2.googleapis.com/token';
const googleUserInfoUrl = 'https://openidconnect.googleapis.com/v1/userinfo';
const gmailSendUrl = 'https://gmail.googleapis.com/upload/gmail/v1/users/me/messages/send?uploadType=media';

async function requestGoogleJson(url, options, label, timeout = 15000) {
  let response;
  try {
    response = await fetch(url, {
      ...options, redirect: 'error', signal: AbortSignal.timeout(timeout)
    });
  } catch {
    throw new Error(label + ': нет соединения с Google по HTTPS.');
  }
  if (!response.ok) {
    await response.body?.cancel().catch(() => {});
    throw new Error(label + ': Google вернул HTTP ' + response.status + '.');
  }
  try { return await response.json(); }
  catch { throw new Error(label + ': Google вернул неожиданный ответ.'); }
}

function requestGoogleToken(fields) {
  return requestGoogleJson(googleTokenUrl, {
    method: 'POST', body: new URLSearchParams(fields)
  }, 'Вход в Google');
}

async function verifyGoogleSender(accessToken, expectedEmail) {
  const profile = await requestGoogleJson(googleUserInfoUrl, {
    headers: { Authorization: 'Bearer ' + accessToken }
  }, 'Проверка отправителя');
  if (profile.email_verified !== true || String(profile.email).toLowerCase() !== expectedEmail.toLowerCase()) {
    throw new Error('Выбран другой Google-аккаунт. Подключи адрес из MAIL_FROM.');
  }
}

function createGmailTransport({ credentials, from }) {
  const { clientId, clientSecret, refreshToken } = credentials;
  if (![clientId, clientSecret, refreshToken].every(value => typeof value === 'string' && value.length)) {
    throw new Error('Локальный файл авторизации Gmail неполный. Подключи Gmail заново.');
  }
  const mime = nodemailer.createTransport({
    streamTransport: true, buffer: true, newline: 'windows',
    disableFileAccess: true, disableUrlAccess: true
  });
  let token;
  let expiresAt = 0;
  let refreshing;

  async function refresh() {
    const result = await requestGoogleToken({
      grant_type: 'refresh_token', refresh_token: refreshToken,
      client_id: clientId, client_secret: clientSecret
    });
    if (typeof result.access_token !== 'string' || !result.access_token || !Number.isFinite(result.expires_in)) {
      throw new Error('Google не вернул временный ключ отправки.');
    }
    token = result.access_token;
    expiresAt = Date.now() + result.expires_in * 1000;
    return token;
  }

  function getToken() {
    if (Date.now() < expiresAt - 60000) return token;
    refreshing ??= refresh().finally(() => { refreshing = undefined; });
    return refreshing;
  }

  return {
    async verify() {
      await verifyGoogleSender(await getToken(), from);
    },
    async sendMail(message) {
      const { message: body, envelope } = await mime.sendMail(message);
      const sent = await requestGoogleJson(gmailSendUrl, {
        method: 'POST',
        headers: { Authorization: 'Bearer ' + await getToken(), 'Content-Type': 'message/rfc822' },
        body
      }, 'Отправка через Gmail', 60000);
      if (typeof sent.id !== 'string' || !sent.id) throw new Error('Gmail не подтвердил отправку.');
      return { accepted: envelope.to };
    }
  };
}

module.exports = { createGmailTransport, gmailSendScope, requestGoogleToken, verifyGoogleSender };
