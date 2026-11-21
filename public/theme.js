(() => {
  try {
    const saved = localStorage.getItem('heartlink-theme');
    const preference = saved === 'light' || saved === 'dark' ? saved : 'system';
    const theme =
      preference === 'system'
        ? window.matchMedia('(prefers-color-scheme: dark)').matches
          ? 'dark'
          : 'light'
        : preference;
    document.documentElement.dataset.theme = theme;
    document.documentElement.dataset.themePreference = preference;
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute('content', theme === 'dark' ? '#141b18' : '#f7f7f2');
  } catch {}
})();
