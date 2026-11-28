const { randomUUID } = require('node:crypto');
const { transaction } = require('../database/accounts.cjs');
const { createReviewDelivery } = require('./delivery.cjs');
const { lessons } = require('../../courses.js');

const lessonById = new Map(lessons.map(lesson => [lesson.id, lesson]));
const retryAfter = [60000, 300000, 1200000];
const leaseDuration = 10 * 60 * 1000;

function createHomeworkWorker({ db, check, sendReview }) {
  const claim = db.prepare(`
    UPDATE homework_checks SET lease_id = ?, lease_until = ?
    WHERE homework_id = (
      SELECT homework_id FROM homework_checks
      WHERE phase IN ('review', 'deliver') AND run_after <= ? AND lease_until <= ?
      ORDER BY CASE phase WHEN 'deliver' THEN 0 ELSE 1 END, run_after, rowid LIMIT 1
    )
    RETURNING homework_id, phase, attempts, lease_id
  `);
  const advance = db.prepare(`
    UPDATE homework_checks SET phase = ?, attempts = ?, run_after = ?, lease_id = NULL, lease_until = 0
    WHERE homework_id = ? AND lease_id = ?
  `);
  const submission = db.prepare('SELECT lesson_id, answer, reviewed_at FROM homework WHERE id = ?');
  const files = db.prepare(`
    SELECT media_type, content FROM homework_files WHERE homework_id = ? AND kind = 'submission' ORDER BY rowid
  `);
  const saveReview = db.prepare(`
    UPDATE homework SET reviewed_at = ?, review_note = ?
    WHERE id = ? AND reviewed_at IS NULL
      AND EXISTS (SELECT 1 FROM homework_checks WHERE homework_id = ? AND lease_id = ?)
  `);
  const saveReport = db.prepare('INSERT INTO homework_files VALUES (?, ?, ?, ?, ?, ?)');
  const deliver = createReviewDelivery({ db, sendReview });
  let running = false;

  function retry(job) {
    const delay = retryAfter[job.attempts];
    advance.run(delay ? job.phase : 'manual', job.attempts + 1, delay ? Date.now() + delay : 0,
      job.homework_id, job.lease_id);
  }

  return async function runOne() {
    if (running) return;
    const now = Date.now();
    const job = claim.get(randomUUID(), now + leaseDuration, now, now);
    if (!job) return;
    running = true;
    const id = job.homework_id;
    try {
      if (job.phase === 'deliver') {
        const sent = await deliver(id);
        if (sent === 'sent') advance.run('finished', 0, 0, id, job.lease_id);
        else retry(job);
        return;
      }
      const work = submission.get(id);
      const lesson = lessonById.get(work.lesson_id);
      if (work.reviewed_at || !lesson) {
        advance.run('manual', 0, 0, id, job.lease_id);
        return;
      }
      const note = await check({ lesson, answer: work.answer, files: files.all(id) });
      if (!note) {
        advance.run('manual', 0, 0, id, job.lease_id);
        return;
      }
      transaction(db, () => {
        if (!saveReview.run(Date.now(), note, id, id, job.lease_id).changes) return;
        const report = Buffer.from('\ufeffStudyQuest\r\n' + lesson.title + '\r\n\r\n' + note.replace(/\r?\n/g, '\r\n'));
        saveReport.run(randomUUID(), id, 'review', 'razbor-studyquest.txt', 'text/plain', report);
        advance.run('deliver', 0, 0, id, job.lease_id);
      });
    } catch {
      retry(job);
    } finally {
      running = false;
    }
  };
}

module.exports = { createHomeworkWorker };
