const nodemailer = require('nodemailer');
const { createGmailTransport } = require('./gmail-api.cjs');

function smtpOptions({ smtpUrl, smtpHost, smtpPort, smtpUser, smtpPassword }) {
  if (smtpUrl) {
    let url;
    try { url = new URL(smtpUrl); }
    catch { throw new Error('Проверь формат SMTP_URL в файле .env.'); }
    if (!['smtp:', 'smtps:'].includes(url.protocol) || !url.hostname) {
      throw new Error('SMTP_URL должен использовать smtp или smtps.');
    }
    try {
      return {
        host: url.hostname,
        port: Number(url.port || (url.protocol === 'smtps:' ? 465 : 587)),
        secure: url.protocol === 'smtps:',
        auth: { user: decodeURIComponent(url.username), pass: decodeURIComponent(url.password) }
      };
    } catch { throw new Error('Проверь кодирование логина и пароля в SMTP_URL.'); }
  }
  if (!smtpHost || !smtpUser || !smtpPassword) {
    throw new Error('Заполни SMTP_HOST, SMTP_USER и SMTP_PASSWORD в файле .env.');
  }
  const port = Number(smtpPort || 465);
  if (!Number.isInteger(port) || port <= 0 || port > 65535) {
    throw new Error('SMTP_PORT должен быть номером порта.');
  }
  return { host: smtpHost, port, secure: port === 465, auth: { user: smtpUser, pass: smtpPassword } };
}

function createSmtpTransport(configuration) {
  const options = smtpOptions(configuration);
  const transport = nodemailer.createTransport({
    ...options,
    requireTLS: !options.secure,
    connectionTimeout: 10000, greetingTimeout: 10000, socketTimeout: 15000,
    disableFileAccess: true, disableUrlAccess: true
  });
  return {
    sendMail: message => transport.sendMail(message),
    async verify() {
      try { await transport.verify(); }
      catch (error) {
        const reason = /^[A-Z0-9_]{2,20}$/.test(error.code) ? ' (' + error.code + ')' : '';
        throw new Error('SMTP не ответил или отклонил вход' + reason + '. Проверь адрес сервера, логин и пароль приложения.');
      }
    }
  };
}

function createMailSender({ from, localMail, gmailCredentials, ...configuration }) {
  if (localMail) {
    const send = async ({ purpose, email, code }) => {
      console.info('[Локальная почта] %s | %s | Код %s', purpose, email, code);
    };
    send.review = async ({ attachments }) => {
      console.info('[Локальная почта] Проверенная работа, вложений: %d. Письмо не отправлялось.', attachments.length);
    };
    return send;
  }
  if (!from) throw new Error('Укажи адрес отправителя в MAIL_FROM.');
  const transport = gmailCredentials
    ? createGmailTransport({ credentials: gmailCredentials, from })
    : createSmtpTransport(configuration);
  const sender = { name: 'Study Quest', address: from };
  const automatic = { 'Auto-Submitted': 'auto-generated' };
  const noReply = 'Это автоматическое письмо. Ответы на него не обрабатываются.';
  const send = async ({ purpose, email, code }) => {
    const action = purpose === 'register' ? 'Подтверждение регистрации' : 'Смена пароля';
    await transport.sendMail({
      from: sender, to: { address: email, name: '' }, subject: 'Study Quest — ' + action,
      text: action + '. Твой код Study Quest: ' + code + '. Он действует 10 минут.\n\n' + noReply,
      headers: automatic
    });
  };
  send.review = async ({ email, title, note, attachments, messageId, source }) => {
    const text = [
      'Домашняя работа по уроку «' + title + '» проверена.',
      note ? (source === 'automatic' ? 'Автоматический разбор Study Quest:\n' : 'Комментарий преподавателя:\n') + note : '',
      attachments.length ? 'Проверенные файлы приложены к письму.' : '',
      noReply
    ].filter(Boolean).join('\n\n');
    const result = await transport.sendMail({
      from: sender, to: { address: email, name: '' }, subject: 'Study Quest — проверена домашняя работа', text,
      attachments, messageId, headers: automatic
    });
    if (!result.accepted?.length) throw new Error('Почтовый сервис не принял получателя.');
  };
  send.verify = () => transport.verify();
  return send;
}

module.exports = { createMailSender };
