const express = require('express');
const { randomUUID } = require('node:crypto');
const { transaction } = require('../database/accounts.cjs');
const { lessons } = require('../../courses.js');

const MiB = 1024 * 1024;
const allowedTypes = {
  '.pdf': ['application/pdf', Buffer.from('%PDF-')],
  '.png': ['image/png', Buffer.from('89504e470d0a1a0a', 'hex')],
  '.jpg': ['image/jpeg', Buffer.from('ffd8ff', 'hex')],
  '.jpeg': ['image/jpeg', Buffer.from('ffd8ff', 'hex')]
};
const lessonTitles = new Map(lessons.map(lesson => [lesson.id, lesson.title]));

function badRequest(status, message) {
  throw Object.assign(new Error(message), { status });
}

function readFiles(files) {
  if (!Array.isArray(files) || files.length > 4) badRequest(400, 'Можно приложить до четырёх файлов.');
  let total = 0;
  return files.map(file => {
    const name = typeof file?.name === 'string' ? file.name.normalize('NFC').trim() : '';
    if (!name || name.length > 160 || /[\\/\x00-\x1f\x7f]/.test(name) || /[\u202a-\u202e\u2066-\u2069]/u.test(name)) {
      badRequest(400, 'Имя файла должно быть короче 161 символа и без специальных знаков пути.');
    }
    const extension = name.match(/\.[^.]+$/)?.[0].toLowerCase();
    const type = allowedTypes[extension];
    const encoded = file.base64;
    if (!type || typeof encoded !== 'string' || encoded.length > Math.ceil(10 * MiB / 3) * 4) {
      badRequest(400, 'Принимаются PDF, JPG и PNG до 10 МБ каждый.');
    }
    const content = Buffer.from(encoded, 'base64');
    if (content.length > 10 * MiB || !content.subarray(0, type[1].length).equals(type[1]) ||
        content.toString('base64') !== encoded) {
      badRequest(400, 'Файл не соответствует своему формату или превышает 10 МБ.');
    }
    total += content.length;
    if (total > 16 * MiB) badRequest(400, 'Общий размер вложений должен быть не больше 16 МБ.');
    return { name, type: type[0], content };
  });
}

function readText(value) {
  if (typeof value !== 'string' || value.length > 6000) badRequest(400, 'Допустимо до 6000 символов текста.');
  return value.trim();
}

function createHomework({ db, accountFor, canReview, sendReview, mailMode }) {
  const router = express.Router();
  const ownWork = db.prepare('SELECT * FROM homework WHERE account_id = ? AND lesson_id = ?');
  const byId = db.prepare(`
    SELECT h.*, a.email, a.nickname FROM homework h JOIN accounts a ON a.id = h.account_id WHERE h.id = ?
  `);
  const fileInfo = db.prepare('SELECT id, name, kind FROM homework_files WHERE homework_id = ? ORDER BY rowid');
  const saveFile = db.prepare('INSERT INTO homework_files VALUES (?, ?, ?, ?, ?, ?)');
  const readReviewFiles = db.prepare(`
    SELECT name, media_type, content FROM homework_files WHERE homework_id = ? AND kind = 'review' ORDER BY rowid
  `);
  const setMailState = db.prepare('UPDATE homework SET email_state = ? WHERE id = ?');

  function workView(row) {
    const files = fileInfo.all(row.id);
    return {
      id: row.id, lesson: lessonTitles.get(row.lesson_id),
      submittedAt: row.submitted_at, reviewedAt: row.reviewed_at,
      note: row.review_note, emailState: row.email_state,
      submittedFiles: files.filter(file => file.kind === 'submission'),
      reviewedFiles: files.filter(file => file.kind === 'review')
    };
  }

  function saveFiles(id, kind, files) {
    for (const file of files) saveFile.run(randomUUID(), id, kind, file.name, file.type, file.content);
  }

  function requireReviewer(req, res, next) {
    if (!canReview(req.account.email)) badRequest(403, 'Проверка работ доступна преподавателю.');
    next();
  }

  router.use((req, res, next) => {
    req.account = accountFor(req);
    if (!req.account) badRequest(401, 'Войди в аккаунт StudyQuest.');
    next();
  });

  const json = express.json({ limit: '23mb', inflate: false });
  const validateBody = (req, res, next) => {
    if (!req.body || Array.isArray(req.body)) badRequest(400, 'Не удалось прочитать данные работы.');
    next();
  };
  const lessonId = req => {
    if (!lessonTitles.has(req.params.lessonId)) badRequest(404, 'Урок не найден.');
    return req.params.lessonId;
  };

  router.get('/lessons/:lessonId', (req, res) => {
    const work = ownWork.get(req.account.id, lessonId(req));
    res.json({ work: work ? workView(work) : null });
  });

  router.post('/lessons/:lessonId', json, validateBody, (req, res) => {
    const lesson = lessonId(req);
    const existing = ownWork.get(req.account.id, lesson);
    if (existing) return res.json({ work: workView(existing) });
    const answer = readText(req.body.answer);
    const files = readFiles(req.body.files);
    if (!answer && !files.length) badRequest(400, 'Добавь решение или прикрепи файл.');
    const id = randomUUID();
    transaction(db, () => {
      db.prepare('INSERT INTO homework(id, account_id, lesson_id, answer, submitted_at) VALUES (?, ?, ?, ?, ?)')
        .run(id, req.account.id, lesson, answer, Date.now());
      saveFiles(id, 'submission', files);
    });
    res.status(201).json({ work: workView(byId.get(id)) });
  });

  router.get('/files/:id', (req, res) => {
    const file = db.prepare(`
      SELECT f.name, f.media_type, f.content FROM homework_files f JOIN homework h ON h.id = f.homework_id
      WHERE f.id = ? AND (h.account_id = ? OR ? = 1)
    `).get(req.params.id, req.account.id, canReview(req.account.email) ? 1 : 0);
    if (!file) badRequest(404, 'Файл не найден.');
    res.attachment(file.name).type(file.media_type).send(Buffer.from(file.content));
  });

  router.get('/review', requireReviewer, (req, res) => {
    const offset = Number(req.query.offset || 0);
    if (!Number.isSafeInteger(offset) || offset < 0) badRequest(400, 'Неверная страница.');
    const rows = db.prepare(`
      SELECT h.*, a.nickname FROM homework h JOIN accounts a ON a.id = h.account_id
      ORDER BY (h.reviewed_at IS NULL OR h.email_state IN ('failed', 'pending')) DESC, h.submitted_at DESC
      LIMIT 31 OFFSET ?
    `).all(offset);
    res.json({ mailMode, more: rows.length > 30, works: rows.slice(0, 30).map(row => ({
      ...workView(row), nickname: row.nickname, answer: row.answer
    })) });
  });

  async function deliver(id) {
    const row = byId.get(id);
    const claimed = db.prepare(`
      UPDATE homework SET email_state = 'sending'
      WHERE id = ? AND reviewed_at IS NOT NULL AND email_state IN ('pending', 'failed')
    `).run(id);
    if (!claimed.changes) return row.email_state;
    const attachments = readReviewFiles.all(id).map(file => ({
      filename: file.name, contentType: file.media_type, content: Buffer.from(file.content)
    }));
    try {
      await sendReview({
        email: row.email, title: lessonTitles.get(row.lesson_id), note: row.review_note, attachments,
        messageId: '<homework-' + row.id + '@studyquest.local>'
      });
    } catch {
      setMailState.run('failed', id);
      return 'failed';
    }
    setMailState.run('sent', id);
    return 'sent';
  }

  router.post('/review/:id', requireReviewer, json, validateBody, async (req, res) => {
    const id = req.params.id;
    const row = byId.get(id);
    if (!row) badRequest(404, 'Работа не найдена.');
    if (row.reviewed_at) return res.json({ emailState: row.email_state });
    const note = readText(req.body.note);
    const files = readFiles(req.body.files);
    if (!note && !files.length) badRequest(400, 'Приложи проверенные файлы или добавь комментарий.');
    transaction(db, () => {
      const saved = db.prepare(`
        UPDATE homework SET review_note = ?, reviewed_at = ?, reviewed_by = ? WHERE id = ? AND reviewed_at IS NULL
      `).run(note, Date.now(), req.account.id, id);
      if (!saved.changes) badRequest(409, 'Работа уже проверена. Обнови список.');
      saveFiles(id, 'review', files);
    });
    res.json({ emailState: await deliver(id) });
  });

  router.post('/review/:id/retry', requireReviewer, async (req, res) => {
    const row = byId.get(req.params.id);
    if (!row?.reviewed_at) badRequest(404, 'Проверенная работа не найдена.');
    res.json({ emailState: await deliver(row.id) });
  });

  return router;
}

module.exports = { createHomework };
