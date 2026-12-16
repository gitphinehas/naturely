/* Mobile Navigation: schaltet die Bootstrap-Klasse "show" an #site-nav um (Vollbild-Overlay siehe theme.css).
   Es wird nur das CSS von Bootstrap genutzt, kein Bootstrap-JavaScript (Vorgabe aus CONCEPT.md). */
(() => {
  const toggler = document.querySelector('.navbar-toggler');
  const menu = document.getElementById('site-nav');
  if (!toggler || !menu) return;

  const setOpen = (open) => {
    menu.classList.toggle('show', open);
    toggler.setAttribute('aria-expanded', String(open));
    document.documentElement.classList.toggle('nav-open', open); // verhindert Scrollen hinter dem Overlay
  };

  toggler.addEventListener('click', () => setOpen(!menu.classList.contains('show')));

  // Menü schließen nach Klick auf einen Link (wichtig bei #suche auf der Startseite)
  menu.addEventListener('click', (e) => {
    if (e.target.closest('a')) setOpen(false);
  });

  // Escape schließt das Menü und setzt den Fokus zurück
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && menu.classList.contains('show')) {
      setOpen(false);
      toggler.focus();
    }
  });

  // Beim Wechsel zur Desktop-Ansicht (Bootstrap-Breakpoint sm = 576px) zurücksetzen
  window.matchMedia('(min-width: 576px)').addEventListener('change', () => setOpen(false));
})();
