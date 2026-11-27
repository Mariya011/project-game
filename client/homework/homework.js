(() => {
  'use strict';
  const MiB = 1024 * 1024;

  async function request(route, body) {
    const options = { signal: AbortSignal.timeout(60000) };
    if (body !== undefined) {
      options.method = 'POST';
      options.headers = { 'Content-Type': 'application/json' };
      options.body = JSON.stringify(body);
    }
    const response = await fetch('/api/homework/' + route, options);
    const result = await response.json();
    if (!response.ok) throw new Error(result.error);
    return result;
  }

  function message(error) {
    return error.name === 'TimeoutError' || error instanceof TypeError
      ? 'Связь с сайтом прервалась. Попробуй ещё раз.'
      : error.message;
  }

  async function packFiles(fileList) {
    const files = Array.from(fileList);
    if (files.length > 4 || files.some(file => file.size > 10 * MiB) ||
        files.reduce((total, file) => total + file.size, 0) > 16 * MiB) {
      throw new Error('До четырёх файлов по 10 МБ. Общий размер — до 16 МБ.');
    }
    return Promise.all(files.map(file => new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve({ name: file.name, base64: String(reader.result).split(',')[1] });
      reader.onerror = () => reject(new Error('Не удалось открыть файл «' + file.name + '».'));
      reader.readAsDataURL(file);
    })));
  }

  function addLinks(container, files) {
    for (const file of files) {
      const item = document.createElement('li');
      const link = document.createElement('a');
      link.href = '/api/homework/files/' + encodeURIComponent(file.id);
      link.textContent = file.name;
      item.append(link);
      container.append(item);
    }
  }

  function showWork(panel, work) {
    if (!work.reviewedAt) {
      panel.innerHTML = '<h4>Работа отправлена</h4><p>Преподаватель ещё не проверил её.</p><ul class="homework-files"></ul>';
      addLinks(panel.querySelector('ul'), work.submittedFiles);
      return;
    }
    panel.innerHTML = '<h4>Работа проверена</h4><p class="review-note"></p><ul class="homework-files"></ul>';
    panel.querySelector('p').textContent = work.note;
    addLinks(panel.querySelector('ul'), work.reviewedFiles);
  }

  async function mount(lessonId, parent, completed) {
    if (!parent) return;
    const panel = document.createElement('div');
    panel.className = 'homework-delivery';
    if (!window.StudyQuestAccount?.account) {
      if (!completed) return;
      panel.innerHTML = '<h4>Отправка преподавателю</h4><button type="button" class="account-link">Войти для отправки работы</button>';
      const button = panel.querySelector('button');
      button.addEventListener('click', () => window.StudyQuestAccount.open('login', button));
      parent.append(panel);
      return;
    }
    panel.setAttribute('aria-busy', 'true');
    panel.textContent = 'Загружаем статус работы…';
    parent.append(panel);
    const route = 'lessons/' + encodeURIComponent(lessonId);
    try {
      const { work } = await request(route);
      if (!panel.isConnected) return;
      if (work) showWork(panel, work);
      else if (completed) showForm(panel, parent, route);
      else panel.remove();
    } catch (error) {
      panel.replaceChildren();
      const status = document.createElement('p');
      status.textContent = message(error);
      const retry = document.createElement('button');
      retry.type = 'button';
      retry.className = 'account-link';
      retry.textContent = 'Попробовать ещё раз';
      retry.onclick = () => { panel.remove(); mount(lessonId, parent, completed); };
      panel.append(status, retry);
    } finally { panel.removeAttribute('aria-busy'); }
  }

  function showForm(panel, parent, route) {
    panel.innerHTML = `<h4>Отправка преподавателю</h4>
      <form class="review-fields">
        <label>Приложить файл или фото
          <input type="file" name="files" multiple accept=".pdf,.png,.jpg,.jpeg">
        </label>
        <p class="field-hint">До четырёх PDF, PNG или JPG по 10 МБ, всего до 16 МБ. Если отправляешь фото, пиши разборчиво и сними страницу целиком.</p>
        <p>Можно приложить файлы, отправить текст из поля «Твоё решение» или добавить и то и другое.</p>
        <button class="button button-primary" type="submit">Отправить на проверку</button>
        <p class="homework-status" role="status"></p>
      </form>`;
    const form = panel.querySelector('form');
    form.addEventListener('submit', async event => {
      event.preventDefault();
      const button = form.querySelector('button');
      if (button.disabled) return;
      const status = form.querySelector('.homework-status');
      button.disabled = true;
      status.textContent = 'Отправляем работу…';
      try {
        const files = await packFiles(form.elements.files.files);
        const answer = parent.querySelector('#homework-answer')?.value || '';
        const { work } = await request(route, { answer, files });
        if (panel.isConnected) showWork(panel, work);
      } catch (error) {
        status.textContent = message(error);
      } finally { button.disabled = false; }
    });
  }

  window.StudyQuestHomework = { mount, request, message, packFiles, addLinks };
})();
