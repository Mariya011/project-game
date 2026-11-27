(() => {
  'use strict';
  const localMail = document.currentScript.hasAttribute('data-local-mail');
  const signalKey = 'studyquest-session-changed';
  const rememberedKey = 'studyquest-remembered-accounts';
  const noticeKey = 'studyquest-account-notice';
  let active = null;
  let opener;
  let pending = false;
  let screen = 'login';
  let challenge = null;
  let switchNick = '';
  const guestKey = 'studyquest-game-v1';

  async function api(route, data) {
    const response = await fetch('/api/auth/' + route, data === undefined
      ? { signal: AbortSignal.timeout(25000) }
      : {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(data), signal: AbortSignal.timeout(25000)
        });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || 'Попробуй ещё раз.');
    return result;
  }

  const ready = api('session').then(result => { active = result.account; }).catch(() => {});
  window.StudyQuestAccount = {
    ready,
    get account() { return active; },
    get progressKey() { return active ? guestKey + ':account:' + active.id : guestKey; },
    open: show
  };

  const dialog = document.createElement('dialog');
  dialog.className = 'account-dialog';
  dialog.setAttribute('aria-labelledby', 'account-title');
  dialog.innerHTML = `
    <div class="account-dialog-inner">
      <button type="button" class="account-close" aria-label="Закрыть" data-account-action="close">×</button>
      <h2 id="account-title" tabindex="-1"></h2>
      <p class="account-intro"></p>
      <div class="account-body"></div>
      <p class="account-status" role="status" aria-live="polite"></p>
    </div>`;
  document.body.append(dialog);
  const title = dialog.querySelector('h2');
  const intro = dialog.querySelector('.account-intro');
  const body = dialog.querySelector('.account-body');
  const status = dialog.querySelector('.account-status');

  const emailInput = '<label>Почта<input name="email" type="email" maxlength="254" autocomplete="username" required></label>';
  const newPassword = '<label>Пароль<input name="password" type="password" minlength="12" maxlength="128" autocomplete="new-password" required><small>От 12 символов</small></label>';
  const codeInput = '<label>Код из письма<input name="code" inputmode="numeric" autocomplete="one-time-code" maxlength="6" pattern="[0-9]{6}" required><small>Шесть цифр</small></label>';
  const remember = '<label class="account-check"><input type="checkbox" name="remember"> Запомнить ник на этом устройстве</label>';
  const button = (label, action) => '<button type="button" class="account-link" data-account-action="' + action + '">' + label + '</button>';
  const submit = label => '<button class="button button-primary account-submit" type="submit">' + label + '</button>';

  function remembered() {
    try {
      const list = JSON.parse(localStorage.getItem(rememberedKey));
      return Array.isArray(list) ? list.filter(item => typeof item?.id === 'string' && typeof item.nickname === 'string').slice(0, 8) : [];
    } catch { return []; }
  }

  function saveRemembered(list) {
    try { localStorage.setItem(rememberedKey, JSON.stringify(list.slice(0, 8))); } catch {}
  }

  function refreshSession(account, keep, message = '') {
    if (account && keep) {
      const { id, nickname } = account;
      saveRemembered([{ id, nickname }, ...remembered().filter(item => item.id !== id)]);
    }
    try { sessionStorage.setItem(noticeKey, message); } catch {}
    try { localStorage.setItem(signalKey, crypto.randomUUID()); } catch {}
    window.location.reload();
  }

  function show(next, source) {
    if (pending) return;
    if (!dialog.open) opener = source || document.activeElement;
    screen = next;
    status.classList.remove('account-error');
    status.textContent = '';
    render();
    if (!dialog.open) dialog.showModal();
    title.focus();
  }

  function paint(heading, description, content) {
    title.textContent = heading;
    intro.textContent = description;
    body.innerHTML = content;
  }

  function render() {
    if (screen === 'register') {
      paint('Создать аккаунт', 'Придумай ник и укажи почту, к которой у тебя есть доступ.',
        '<form><label>Игровой ник<input name="nickname" type="text" minlength="2" maxlength="24" required><small>Буквы, цифры, дефис или подчёркивание</small></label>' +
        emailInput + newPassword + remember + submit('Получить код') + '</form>' + button('Уже есть аккаунт? Войти', 'login'));
    } else if (screen === 'verify') {
      paint('Подтвердить почту', 'Введи код из письма на ' + challenge.email + '. Если адрес уже зарегистрирован, войди в аккаунт.',
        '<form>' + codeInput + submit('Подтвердить и войти') + '</form><div class="account-actions">' +
        button('Отправить код ещё раз', 'resend') + button('Изменить почту', 'register') + '</div>');
    } else if (screen === 'reset') {
      paint(active ? 'Сменить пароль' : 'Восстановить доступ', 'Отправим код на почту, указанную в аккаунте.',
        '<form>' + emailInput + submit('Получить код') + '</form>' + button('Назад', active ? 'profile' : 'login'));
      if (active) body.querySelector('input').value = active.email;
    } else if (screen === 'new-password') {
      paint('Новый пароль', 'Введи код с почты ' + challenge.email + ' и придумай новый пароль.',
        '<form>' + codeInput + newPassword + submit('Сохранить пароль') + '</form><div class="account-actions">' +
        button('Отправить код ещё раз', 'resend') + button('Изменить почту', 'reset') + '</div>');
    } else if (screen === 'profile' && active) {
      let state;
      try { state = window.StudyQuestGame.normalize(JSON.parse(localStorage.getItem(window.StudyQuestAccount.progressKey))); }
      catch { state = window.StudyQuestGame.create(); }
      const info = window.StudyQuestGame.levelInfo(window.StudyQuestGame.totalXp(state));
      paint('Личный кабинет', active.nickname + ' · ' + active.email,
        '<dl class="account-stats"><div><dt>Уровень</dt><dd>' + info.level +
        '</dd></div><div><dt>Пройдено уроков</dt><dd>' + Object.keys(state.completed).length +
        ' / 20</dd></div><div><dt>Звёзды</dt><dd>' + state.stars + '</dd></div></dl>' +
        '<p class="account-note">Прогресс сохраняется в этом браузере отдельно для каждого аккаунта.</p>' +
        '<div class="account-actions">' +
        (active.canReviewHomework ? '<a class="account-link review-account-link" href="/homework/review">Проверить домашние работы</a>' : '') +
        button('Сменить пароль', 'reset') +
        button('Сменить аккаунт', 'switch') + button('Выйти', 'logout') + '</div>');
    } else if (screen === 'switch') {
      renderSwitch();
    } else if (screen === 'add') {
      paint('Добавить аккаунт', 'Выбери, как открыть другой профиль.',
        '<div class="account-actions">' + button('Войти в существующий', 'login') + button('Создать аккаунт', 'register') + button('Назад', 'switch') + '</div>');
    } else {
      screen = 'login';
      paint('Войти в StudyQuest', switchNick ? 'Введи почту и пароль для профиля ' + switchNick + '.' : 'Введи почту и пароль своего аккаунта.',
        '<form>' + emailInput + '<label>Пароль<input name="password" type="password" maxlength="128" autocomplete="current-password" required></label>' +
        remember + submit('Войти') + '</form><div class="account-actions">' + button('Забыли пароль?', 'reset') +
        button('Создать аккаунт', 'register') + (active ? button('Назад', 'switch') : '') + '</div>');
    }
    if (screen === 'verify' || screen === 'new-password') {
      if (localMail) intro.textContent = 'Локальная проверка. Код появится в терминале, где запущена игра.';
    } else if (screen === 'register') {
      const hint = document.createElement('p');
      hint.className = 'account-note';
      hint.textContent = localMail ? 'Для проверки можно использовать вымышленный адрес. Код появится в терминале.' : 'На эту почту придёт код подтверждения.';
      const email = body.querySelector('input[type="email"]');
      hint.id = 'account-email-note';
      email.setAttribute('aria-describedby', hint.id);
      email.closest('label').after(hint);
    }
  }

  function renderSwitch() {
    const list = remembered();
    paint('Сменить аккаунт', 'Для входа понадобятся почта и пароль выбранного аккаунта.',
      '<ul class="account-saved"></ul><div class="account-actions">' +
      button('Добавить аккаунт', 'add') + button('Назад', active ? 'profile' : 'login') + '</div>');
    if (!list.length) intro.textContent = 'На этом устройстве пока нет сохранённых ников. Можно добавить аккаунт.';
    for (const item of list) {
      const row = document.createElement('li');
      const choose = document.createElement('button');
      choose.type = 'button';
      choose.className = 'account-link';
      choose.textContent = item.nickname + (item.id === active?.id ? ' · текущий' : '');
      choose.addEventListener('click', () => {
        switchNick = item.nickname;
        show(item.id === active?.id ? 'profile' : 'login');
      });
      const forget = document.createElement('button');
      forget.type = 'button';
      forget.className = 'account-link';
      forget.textContent = 'Забыть';
      forget.setAttribute('aria-label', 'Забыть профиль ' + item.nickname);
      forget.addEventListener('click', () => {
        if (pending) return;
        saveRemembered(remembered().filter(profile => profile.id !== item.id));
        show('switch');
      });
      row.append(choose, forget);
      body.querySelector('ul').append(row);
    }
  }

  async function act(operation, initiatingControl) {
    if (pending) return;
    pending = true;
    const controls = [...body.querySelectorAll('button:not(:disabled)')];
    controls.forEach(control => { control.disabled = true; });
    status.classList.remove('account-error');
    status.textContent = 'Подожди немного…';
    try { await operation(); }
    catch (error) {
      status.classList.add('account-error');
      status.textContent = error instanceof TypeError || error.name === 'TimeoutError' || error.name === 'SyntaxError'
        ? 'Сервер не ответил. Проверь подключение и попробуй снова.' : error.message;
    } finally {
      pending = false;
      controls.forEach(control => { control.disabled = false; });
      if (initiatingControl?.isConnected && status.classList.contains('account-error')) initiatingControl.focus();
    }
  }

  function move(next, message = '') {
    screen = next;
    render();
    status.textContent = message;
    title.focus();
  }

  dialog.addEventListener('submit', event => {
    event.preventDefault();
    if (pending) return;
    const fields = Object.fromEntries(new FormData(event.target).entries());
    const { nickname, email, password, code } = fields;
    act(async () => {
      if (screen === 'register') {
        const result = await api('register', { nickname, email, password });
        challenge = { id: result.challengeId, email, purpose: 'register', remember: Boolean(fields.remember) };
        move('verify');
      } else if (screen === 'verify') {
        const result = await api('register/confirm', { challengeId: challenge.id, code });
        refreshSession(result.account, challenge.remember, 'Аккаунт создан. Можно начинать игру.');
      } else if (screen === 'reset') {
        const result = await api('password/request', { email });
        challenge = { id: result.challengeId, email, purpose: 'reset' };
        move('new-password');
      } else if (screen === 'new-password') {
        const result = await api('password/confirm', { challengeId: challenge.id, code, password });
        if (active && !result.account) refreshSession(null, false, 'Пароль обновлён. Войди с новым паролем.');
        else move('login', 'Пароль обновлён. Войди с новым паролем.');
      } else if (screen === 'login') {
        const result = await api('login', { email, password });
        refreshSession(result.account, Boolean(fields.remember));
      }
    }, event.submitter);
  });

  dialog.addEventListener('click', event => {
    const control = event.target.closest('[data-account-action]');
    if (!control || pending) return;
    const action = control.dataset.accountAction;
    if (action === 'close') dialog.close();
    else if (action === 'logout') act(async () => {
      await api('logout', {});
      refreshSession(null, false);
    }, control);
    else if (action === 'resend') act(async () => {
      const result = await api('resend', { challengeId: challenge.id, purpose: challenge.purpose });
      challenge.id = result.challengeId;
      status.textContent = 'Новый код отправлен.';
    }, control);
    else {
      if (action === 'login') switchNick = '';
      show(action);
    }
  });
  dialog.addEventListener('cancel', event => { if (pending) event.preventDefault(); });
  dialog.addEventListener('close', () => {
    challenge = null;
    switchNick = '';
    body.replaceChildren();
    if (opener?.isConnected) opener.focus();
  });

  ready.then(() => {
    const existing = document.querySelector('.player-link');
    if (!existing) return;
    const trigger = document.createElement('button');
    trigger.type = 'button';
    trigger.className = 'player-link account-trigger';
    const label = document.createElement('span');
    label.textContent = active?.nickname || 'Войти';
    trigger.append(existing.querySelector('.avatar'), label);
    trigger.setAttribute('aria-label', active ? 'Личный кабинет: ' + active.nickname : 'Войти в StudyQuest');
    trigger.addEventListener('click', () => show(active ? 'profile' : 'login', trigger));
    existing.replaceWith(trigger);
    let notice;
    try {
      notice = sessionStorage.getItem(noticeKey);
      sessionStorage.removeItem(noticeKey);
    } catch {}
    if (notice) {
      show(active ? 'profile' : 'login', trigger);
      status.textContent = notice;
    }
  });

  addEventListener('storage', event => {
    if (event.key === signalKey) window.location.reload();
  });
  addEventListener('pageshow', event => {
    if (event.persisted) window.location.reload();
  });
})();
