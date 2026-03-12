(function () {
  var STORAGE_KEY = 'krd_lang';
  var currentLang = localStorage.getItem(STORAGE_KEY) || 'en';
  var t = {};

  function loadLocale(lang, callback) {
    var xhr = new XMLHttpRequest();
    xhr.open('GET', '/locales/' + lang + '.json', true);
    xhr.onreadystatechange = function () {
      if (xhr.readyState === 4) {
        if (xhr.status === 200) {
          try {
            t = JSON.parse(xhr.responseText);
            if (callback) callback();
          } catch (e) {
            if (callback) callback();
          }
        } else if (callback) {
          callback();
        }
      }
    };
    xhr.send();
  }

  function apply() {
    document.documentElement.lang = currentLang === 'ku' ? 'ku' : 'en';
    var nodes = document.querySelectorAll('[data-i18n]');
    nodes.forEach(function (node) {
      var key = node.getAttribute('data-i18n');
      var value = t[key];
      if (value !== undefined && value !== null) {
        if (node.getAttribute('data-i18n-placeholder') !== null) {
          node.placeholder = value;
        } else if (node.tagName === 'INPUT' && (node.type === 'submit' || node.type === 'button')) {
          node.value = value;
        } else {
          node.textContent = value;
        }
      }
    });
    var placeholders = document.querySelectorAll('[data-i18n-attr]');
    placeholders.forEach(function (node) {
      var spec = node.getAttribute('data-i18n-attr');
      var parts = spec.split(':');
      var key = parts[0];
      var attr = parts[1] || 'title';
      var value = t[key];
      if (value !== undefined && value !== null) node.setAttribute(attr, value);
    });
    renderSwitcher();
  }

  function renderSwitcher() {
    var wrap = document.getElementById('lang-switcher');
    if (!wrap) return;
    wrap.setAttribute('data-lang', currentLang);
    wrap.innerHTML = '';
    var track = document.createElement('span');
    track.className = 'lang-switcher__track';
    var slider = document.createElement('span');
    slider.className = 'lang-switcher__slider';
    track.appendChild(slider);
    var enBtn = document.createElement('button');
    enBtn.type = 'button';
    enBtn.className = 'lang-switcher__btn' + (currentLang === 'en' ? ' lang-switcher__btn--active' : '');
    enBtn.setAttribute('aria-label', 'English');
    enBtn.textContent = 'EN';
    enBtn.dataset.lang = 'en';
    var kuBtn = document.createElement('button');
    kuBtn.type = 'button';
    kuBtn.className = 'lang-switcher__btn' + (currentLang === 'ku' ? ' lang-switcher__btn--active' : '');
    kuBtn.setAttribute('aria-label', 'Kurdish');
    kuBtn.textContent = 'KU';
    kuBtn.dataset.lang = 'ku';
    track.appendChild(enBtn);
    track.appendChild(kuBtn);
    wrap.appendChild(track);
    wrap.querySelectorAll('.lang-switcher__btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var lang = btn.dataset.lang;
        if (lang === currentLang) return;
        currentLang = lang;
        wrap.setAttribute('data-lang', lang);
        localStorage.setItem(STORAGE_KEY, lang);
        wrap.querySelector('.lang-switcher__btn--active').classList.remove('lang-switcher__btn--active');
        btn.classList.add('lang-switcher__btn--active');
        loadLocale(lang, apply);
      });
    });
  }

  function setActiveNavLink() {
    var path = window.location.pathname || '/';
    if (path.length > 1 && path.endsWith('/')) path = path.slice(0, -1);
    if (!path) path = '/';
    document.querySelectorAll('.nav__link').forEach(function (link) {
      var href = link.getAttribute('href');
      if (href === path) link.classList.add('nav__link--active');
      else link.classList.remove('nav__link--active');
    });
  }

  function init() {
    loadLocale(currentLang, function () {
      apply();
      setActiveNavLink();
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

  window.applyKrdI18n = apply;
  window.getKrdLang = function () { return currentLang; };
  window.setKrdLang = function (lang) {
    if (lang !== 'en' && lang !== 'ku') return;
    currentLang = lang;
    localStorage.setItem(STORAGE_KEY, lang);
    loadLocale(lang, apply);
  };
  window.applyKrdI18n = apply;
  window.setActiveNavLink = setActiveNavLink;
})();
