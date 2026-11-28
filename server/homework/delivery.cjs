const { lessons } = require('../../courses.js');

const lessonTitles = new Map(lessons.map(lesson => [lesson.id, lesson.title]));

function createReviewDelivery({ db, sendReview }) {
  const claim = db.prepare(`
    UPDATE homework SET email_state = 'sending'
    WHERE id = ? AND reviewed_at IS NOT NULL AND email_state IN ('pending', 'failed')
  `);
  const reviewedWork = db.prepare(`
    SELECT h.lesson_id, h.reviewed_by, h.review_note, h.email_state, a.email
    FROM homework h JOIN accounts a ON a.id = h.account_id WHERE h.id = ?
  `);
  const reviewFiles = db.prepare(`
    SELECT name, media_type, content FROM homework_files WHERE homework_id = ? AND kind = 'review' ORDER BY rowid
  `);
  const setState = db.prepare(`
    UPDATE homework SET email_state = ? WHERE id = ? AND email_state = 'sending'
  `);

  return async function deliver(id) {
    if (!claim.run(id).changes) return reviewedWork.get(id)?.email_state;
    try {
      const work = reviewedWork.get(id);
      const attachments = reviewFiles.all(id).map(file => ({
        filename: file.name, contentType: file.media_type, content: Buffer.from(file.content)
      }));
      await sendReview({
        email: work.email, title: lessonTitles.get(work.lesson_id), note: work.review_note, attachments,
        source: work.reviewed_by ? 'teacher' : 'automatic',
        messageId: '<homework-' + id + '@studyquest.local>'
      });
    } catch {
      setState.run('failed', id);
      return 'failed';
    }
    setState.run('sent', id);
    return 'sent';
  };
}

module.exports = { createReviewDelivery };
