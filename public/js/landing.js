(function () {
  // Load real stats from API (Users, KRD Earned)
  function formatNumber(n) {
    return n >= 1000 ? n.toLocaleString() : String(n);
  }
  var usersEl = document.getElementById('stat-users');
  var krdEl = document.getElementById('stat-krd');
  if (usersEl || krdEl) {
    fetch('/api/stats', { credentials: 'include' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (data) {
        if (!data) return;
        if (usersEl) usersEl.textContent = formatNumber(data.totalUsers || 0);
        if (krdEl) krdEl.textContent = formatNumber(data.totalKrdEarned || 0);
      })
      .catch(function () {});
  }

  // Mobile nav toggle
  document.querySelector('.nav__toggle')?.addEventListener('click', function () {
    const nav = document.querySelector('.nav__links');
    const expanded = this.getAttribute('aria-expanded') === 'true';
    this.setAttribute('aria-expanded', !expanded);
    nav?.classList.toggle('nav__links--open');
  });

  // Scroll reveal – fade in sections
  const reveal = document.querySelectorAll('.reveal');
  const observer = new IntersectionObserver(
    function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add('reveal--visible');
        }
      });
    },
    { threshold: 0.1, rootMargin: '0px 0px -40px 0px' }
  );
  reveal.forEach(function (el) {
    observer.observe(el);
  });
})();
