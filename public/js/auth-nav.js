(function () {
  const navAuth = document.getElementById('nav-auth');
  if (!navAuth) return;

  fetch('/api/auth/me', { credentials: 'include' })
    .then((r) => (r.ok ? r.json() : null))
    .then((data) => {
      if (data && data.user) {
        const user = data.user;
        const balance = formatKrd(user.balance);
        navAuth.innerHTML = `
          <span class="nav-user">
            <span class="nav-balance" title="Your KRD balance">
              <span class="nav-balance__icon" aria-hidden="true">◆</span>
              <span class="nav-balance__value" id="nav-balance-value">${escapeHtml(balance)}</span>
              <span class="nav-balance__label">KRD</span>
            </span>
            <span class="nav-user__name">${escapeHtml(user.username || user.email)}</span>
            <a href="/profile" data-i18n="nav.profile">Profile</a>
            ${user.role === 'admin' || user.role === 'creator' ? '<a href="/news" data-i18n="nav.news">News</a><a href="/marketplace" data-i18n="nav.marketplace">Marketplace</a><a href="/admin/cards" data-i18n="nav.manageCards">Manage cards</a>' : ''}
            <button type="button" class="btn-logout" onclick="logout()" data-i18n="nav.logout">Logout</button>
          </span>
        `;
        if (window.applyKrdI18n) window.applyKrdI18n();
        if (window.setActiveNavLink) window.setActiveNavLink();
      }
    })
    .catch(() => {});

  window.updateNavBalance = function (balance) {
    const el = document.getElementById('nav-balance-value');
    if (el && typeof balance === 'number') el.textContent = formatKrd(balance);
  };

  window.logout = function () {
    fetch('/api/auth/logout', { method: 'POST', credentials: 'include' })
      .then(() => { window.location.href = '/'; });
  };
})();

function formatKrd(n) {
  if (n == null || typeof n !== 'number') return '0';
  const num = Number(n);
  return num.toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 3 });
}
function escapeHtml(s) {
  const div = document.createElement('div');
  div.textContent = s;
  return div.innerHTML;
}
