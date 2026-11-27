(() => {
  'use strict';
  const { request, packFiles, addLinks, message } = window.StudyQuestHomework;
  const list = document.querySelector('#review-list');
  const notice = document.querySelector('#review-status');
  const pages = document.querySelector('.review-pages');
  const prev = document.querySelector('#review-prev');
  const next = document.querySelector('#review-next');
  let offset = 0;
  let mailMode = 'smtp';

  function showStatus(state) {
    if (state === 'sent') return mailMode === 'local' ? 'Проверено · локальная проверка письма' : 'Проверено · письмо отправлено';
    if (state === 'sending') return 'Проверено · письмо отправляется';
    if (state === 'failed') return 'Проверено · письмо не отправилось';
    return 'Проверено · письмо ждёт отправки';
  }

  function makeWorkCard(work) {
    const card = document.createElement('details');
    card.className = 'review-card';
    card.dataset.workId = work.id;
    card.innerHTML = `<summary><strong></strong><span></span></summary>
      <div class="review-content">
        <p class="review-answer"></p>
        <ul class="homework-files"></ul>
        <div class="review-fields"></div>
      </div>`;
    card.querySelector('strong').textContent = work.lesson + ' · ' + work.nickname;
    card.querySelector('summary span').textContent = work.reviewedAt ? showStatus(work.emailState) : 'На проверке';
    card.querySelector('.review-answer').textContent = work.answer;
    addLinks(card.querySelector('ul'), work.submittedFiles);
    const fields = card.querySelector('.review-fields');
    if (work.reviewedAt) {
      fields.innerHTML = '<p class="review-note"></p><ul class="homework-files"></ul>';
      fields.querySelector('p').textContent = work.note;
      addLinks(fields.querySelector('ul'), work.reviewedFiles);
      if (work.emailState === 'failed' || work.emailState === 'pending') {
        const retry = document.createElement('button');
        retry.className = 'button button-primary';
        retry.type = 'button';
        retry.textContent = 'Повторить отправку письма';
        retry.addEventListener('click', () => save(work, retry, async () => request('review/' + work.id + '/retry', {})));
        fields.append(retry);
      }
    } else {
      fields.innerHTML = `<form class="review-fields">
        <label>Комментарий ученику<textarea name="note" rows="4" maxlength="6000"></textarea></label>
        <label>Проверенные файлы<input type="file" name="files" multiple accept=".pdf,.png,.jpg,.jpeg"></label>
        <p class="field-hint">До четырёх PDF, PNG или JPG. Общий размер до 16 МБ. Файлы получит ученик на свою подтверждённую почту.</p>
        <button class="button button-primary" type="submit">Сохранить и отправить ученику</button>
      </form>`;
      const form = fields.querySelector('form');
      form.addEventListener('submit', event => {
        event.preventDefault();
        save(work, form.querySelector('button'), async () => request('review/' + work.id, {
          note: form.elements.note.value,
          files: await packFiles(form.elements.files.files)
        }));
      });
    }
    const status = document.createElement('p');
    status.className = 'homework-status';
    status.setAttribute('role', 'status');
    fields.append(status);
    return card;
  }

  async function save(work, button, operation) {
    if (button.disabled) return;
    button.disabled = true;
    const status = button.closest('.review-content').querySelector('.homework-status');
    status.textContent = 'Сохраняем проверку…';
    try {
      const result = await operation();
      await load(work.id);
      notice.textContent = showStatus(result.emailState);
    } catch (error) {
      status.textContent = message(error);
    } finally { button.disabled = false; }
  }

  async function load(openId) {
    try {
      list.setAttribute('aria-busy', 'true');
      const result = await request('review?offset=' + offset);
      mailMode = result.mailMode;
      notice.textContent = result.works.length ? '' : 'Работ на этой странице пока нет.';
      list.replaceChildren(...result.works.map(makeWorkCard));
      if (openId) {
        const opened = [...list.children].find(card => card.dataset.workId === openId);
        if (opened) opened.open = true;
      }
      prev.disabled = offset === 0;
      next.disabled = !result.more;
      pages.hidden = !offset && !result.more;
    } catch (error) { notice.textContent = message(error); }
    finally { list.removeAttribute('aria-busy'); }
  }

  prev.onclick = () => { offset = Math.max(0, offset - 30); load(); };
  next.onclick = () => { offset += 30; load(); };
  load();
})();
