(() => {
  'use strict';
  const key = 'studyquest-guest-offer';
  let actions = new Set();
  let shown = false;
  try {
    const previous = JSON.parse(sessionStorage.getItem(key));
    actions = new Set(previous?.actions || []);
    shown = previous?.shown === true;
  } catch {}

  function remember() {
    try { sessionStorage.setItem(key, JSON.stringify({ actions: [...actions], shown })); } catch {}
  }

  document.addEventListener('studyquest:guest-action', ({ detail }) => {
    const account = window.StudyQuestAccount;
    if (account.account || shown) return;
    if (actions.size < 3) {
      actions.add(detail.action);
      remember();
    }
    if (actions.size < 3 || !detail.anchor?.isConnected) return;

    shown = true;
    remember();
    const offer = document.createElement('aside');
    offer.className = 'guest-signup';
    offer.setAttribute('aria-label', 'Регистрация в StudyQuest');
    offer.innerHTML = `<h3>Хочешь сохранить своё путешествие?</h3>
      <p>Создай аккаунт, чтобы сохранять результаты следующих уроков.</p>
      <div class="account-actions">
        <button type="button" class="button button-primary" data-offer="register">Создать аккаунт</button>
        <button type="button" class="account-link" data-offer="login">Уже есть аккаунт? Войти</button>
        <button type="button" class="account-link" data-offer="skip">Продолжить гостем</button>
      </div>`;
    offer.addEventListener('click', event => {
      const control = event.target.closest('[data-offer]');
      if (!control) return;
      if (control.dataset.offer === 'skip') offer.remove();
      else account.open(control.dataset.offer, control);
    });
    detail.anchor.after(offer);
  });
})();
