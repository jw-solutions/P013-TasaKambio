/**
 * Shell interactivo de cabecera: menu movil compacto (< 72px) con cajon #rc-mobile-nav[hidden]
 * y conmutador de tema accesible (oscuro por defecto / modo claro opcional AAA).
 */

const THEME_KEY = 'rc.theme';

export function applyTheme(theme) {
  const isLight = theme === 'light';
  if (isLight) {
    document.documentElement.dataset.theme = 'light';
  } else {
    delete document.documentElement.dataset.theme;
  }
  try {
    localStorage.setItem(THEME_KEY, isLight ? 'light' : 'dark');
  } catch {
    /* almacenamiento no disponible */
  }
  const btn = document.getElementById('rc-theme-toggle');
  if (btn) {
    btn.setAttribute('aria-pressed', isLight ? 'true' : 'false');
    btn.textContent = isLight ? '☾' : '☀';
  }
}

export function initThemeToggle() {
  let saved = 'dark';
  try {
    saved = localStorage.getItem(THEME_KEY) === 'light' ? 'light' : 'dark';
  } catch {
    saved = 'dark';
  }
  applyTheme(saved);

  const btn = document.getElementById('rc-theme-toggle');
  if (!btn) return;
  btn.addEventListener('click', () => {
    const next = document.documentElement.dataset.theme === 'light' ? 'dark' : 'light';
    applyTheme(next);
  });
}

export function initMobileNav() {
  const toggleBtn = document.getElementById('rc-menu-toggle');
  const drawer = document.getElementById('rc-mobile-nav');
  if (!toggleBtn || !drawer) return;

  const closeDrawer = (restoreFocus = false) => {
    if (drawer.hidden) return;
    drawer.hidden = true;
    toggleBtn.setAttribute('aria-expanded', 'false');
    if (restoreFocus && typeof toggleBtn.focus === 'function') {
      toggleBtn.focus();
    }
  };

  const openDrawer = () => {
    drawer.hidden = false;
    toggleBtn.setAttribute('aria-expanded', 'true');
  };

  toggleBtn.addEventListener('click', () => {
    if (drawer.hidden) {
      openDrawer();
    } else {
      closeDrawer(false);
    }
  });

  drawer.addEventListener('click', (ev) => {
    if (ev.target && ev.target.closest('a')) {
      closeDrawer(false);
    }
  });

  document.addEventListener('keydown', (ev) => {
    if (ev.key === 'Escape' && !drawer.hidden) {
      ev.preventDefault();
      closeDrawer(true);
    }
  });

  document.addEventListener('click', (ev) => {
    if (drawer.hidden) return;
    const header = toggleBtn.closest('header');
    if (header && !header.contains(ev.target)) {
      closeDrawer(false);
    }
  });

  if (typeof window !== 'undefined' && window.matchMedia) {
    const mq = window.matchMedia('(min-width: 1080px)');
    const onDesktop = (e) => {
      if (e.matches) closeDrawer(false);
    };
    if (typeof mq.addEventListener === 'function') {
      mq.addEventListener('change', onDesktop);
    }
  }
}

export function initUiShell() {
  initThemeToggle();
  initMobileNav();
}
