/* Clientseitige Formularvalidierung (Login, Registrierung, Kontakt).
   Grundlage sind die HTML5-Attribute (required, type, minlength, pattern …) und die Constraint Validation API.
   Dieses Skript ergänzt: deutsche Fehlertexte, Live-Rückmeldung, Bootstrap-Statusklassen, Passwortregeln. */

// Fehlertexte: Schlüssel "<formular-id>:<feldname>" hat Vorrang vor "<feldname>".
// Werte sind Texte oder Funktionen (field) => Text. Reihenfolge der Prüfung: siehe REASONS.
const MESSAGES = {
  email: {
    valueMissing: 'Bitte gib deine E-Mail-Adresse ein.',
    typeMismatch: 'Das ist keine gültige E-Mail-Adresse. Bitte nutze das Format name@beispiel.de.',
    patternMismatch: 'Das ist keine gültige E-Mail-Adresse. Bitte nutze das Format name@beispiel.de.',
  },
  displayName: {
    valueMissing: 'Bitte wähle einen Anzeigenamen.',
    tooShort: (f) => `Der Anzeigename braucht mindestens ${f.minLength} Zeichen (aktuell ${f.value.length}).`,
    patternMismatch: 'Erlaubt sind nur Buchstaben, Zahlen, Unterstrich (_) und Bindestrich (-), ohne Leerzeichen.',
  },
  location: { patternMismatch: 'Bitte gib einen Ortsnamen ein, z. B. „Berlin“.' },
  'register-form:password': {
    valueMissing: 'Bitte lege ein Passwort fest.',
    tooShort: (f) => `Das Passwort braucht mindestens ${f.minLength} Zeichen (aktuell ${f.value.length}).`,
    patternMismatch: (f) =>
      f.value.length < f.minLength
        ? `Das Passwort braucht mindestens ${f.minLength} Zeichen (aktuell ${f.value.length}).`
        : !/\p{L}/u.test(f.value)
          ? 'Das Passwort braucht mindestens einen Buchstaben.'
          : 'Das Passwort braucht mindestens eine Zahl.',
  },
  'login-form:password': { valueMissing: 'Bitte gib dein Passwort ein.' },
  passwordConfirm: {
    valueMissing: 'Bitte wiederhole dein Passwort.',
    customError: 'Die Passwörter stimmen nicht überein.',
  },
  photoLicense: { valueMissing: 'Bitte wähle eine Standard-Lizenz für deine Fotos.' },
  privacy: { valueMissing: 'Bitte bestätige, dass du die Datenschutzerklärung zur Kenntnis genommen hast.' },
  'contact-form:name': {
    valueMissing: 'Bitte nenne uns deinen Namen.',
    tooShort: (f) => `Bitte gib mindestens ${f.minLength} Zeichen ein.`,
  },
  message: {
    valueMissing: 'Bitte schreibe uns eine Nachricht.',
    tooShort: (f) => `Deine Nachricht ist zu kurz: mindestens ${f.minLength} Zeichen (aktuell ${f.value.length}).`,
  },
};
const FALLBACK = {
  valueMissing: 'Bitte fülle dieses Feld aus.',
  typeMismatch: 'Bitte prüfe das Format deiner Eingabe.',
  patternMismatch: 'Bitte prüfe das Format deiner Eingabe.',
  tooShort: 'Deine Eingabe ist zu kurz.',
  tooLong: 'Deine Eingabe ist zu lang.',
};
const REASONS = ['valueMissing', 'typeMismatch', 'tooShort', 'tooLong', 'patternMismatch', 'customError'];

const isCheckable = (f) => f.type === 'radio' || f.type === 'checkbox';

function messageFor(form, field) {
  const entry = MESSAGES[`${form.id}:${field.name}`] ?? MESSAGES[field.name] ?? {};
  const reason = REASONS.find((r) => field.validity[r]);
  const msg = entry[reason] ?? FALLBACK[reason] ?? 'Bitte prüfe deine Eingabe.';
  return typeof msg === 'function' ? msg(field) : msg;
}

/** Alle zu validierenden Felder (eines pro Radiogruppe); nur Felder in einem [data-field]-Container. */
function fieldsOf(form) {
  const seen = new Set();
  return [...form.elements].filter((f) => {
    if (!f.name || !f.closest('[data-field]') || seen.has(f.name)) return false;
    seen.add(f.name);
    return true;
  });
}

const groupOf = (form, field) =>
  field.type === 'radio' ? [...form.querySelectorAll(`input[type="radio"][name="${CSS.escape(field.name)}"]`)] : [field];

const hasValue = (form, field) => (isCheckable(field) ? groupOf(form, field).some((g) => g.checked) : field.value !== '');

/** Passwort-Bestätigung: stimmt nur, wenn beide Felder gleich sind (eigene Validierungsregel). */
function syncConfirm(form) {
  const pw = form.elements.password;
  const confirm = form.elements.passwordConfirm;
  if (pw && confirm) confirm.setCustomValidity(confirm.value && pw.value !== confirm.value ? 'mismatch' : '');
}

function updateRules(form) {
  const pw = form.elements.password;
  const rules = {
    length: (v) => v.length >= (pw?.minLength || 8),
    letter: (v) => /\p{L}/u.test(v),
    digit: (v) => /\d/.test(v),
  };
  form.querySelectorAll('[data-rule]').forEach((li) => li.classList.toggle('is-met', rules[li.dataset.rule](pw.value)));
}

function validateField(form, field) {
  const valid = field.validity.valid;
  const group = groupOf(form, field);
  const feedback = field.closest('[data-field]').querySelector('.invalid-feedback');
  group.forEach((g) => {
    g.classList.toggle('is-invalid', !valid);
    g.classList.toggle('is-valid', valid && hasValue(form, field));
    g.setAttribute('aria-invalid', String(!valid));
  });
  if (feedback) feedback.textContent = valid ? '' : messageFor(form, field);
  return valid;
}

function showStatus(form, type, text) {
  const box = form.querySelector('.form-status');
  const alert = document.createElement('div');
  alert.className = `alert alert-${type} anim-rise`;
  alert.setAttribute('role', type === 'danger' ? 'alert' : 'status');
  alert.textContent = text;
  box.replaceChildren(alert);
}

function initForm(form) {
  const touched = new WeakSet();

  // Passwort anzeigen/verbergen (Button ist ohne JS ausgeblendet)
  form.querySelectorAll('[data-toggle-password]').forEach((btn) => {
    const input = document.getElementById(btn.dataset.togglePassword);
    btn.hidden = false;
    btn.addEventListener('click', () => {
      const show = input.type === 'password';
      input.type = show ? 'text' : 'password';
      btn.textContent = show ? 'Verbergen' : 'Anzeigen';
      btn.setAttribute('aria-pressed', String(show));
    });
  });

  // Rückmeldung beim Verlassen eines Feldes ("belohne früh, bestrafe spät")
  form.addEventListener('focusout', (e) => {
    const f = e.target;
    if (!f.closest?.('[data-field]') || f.type === 'radio') return;
    touched.add(f);
    syncConfirm(form);
    validateField(form, f);
  });

  // Live-Update: Fehler verschwinden, sobald die Eingabe passt
  form.addEventListener('input', (e) => {
    const f = e.target;
    syncConfirm(form);
    if (f.name === 'password') updateRules(form);
    if (!f.closest?.('[data-field]')) return;
    if (isCheckable(f)) touched.add(f);
    if (touched.has(f)) validateField(form, f);
    const confirm = form.elements.passwordConfirm;
    if (f.name === 'password' && confirm && touched.has(confirm)) validateField(form, confirm);
  });

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    syncConfirm(form);
    const invalid = fieldsOf(form).filter((f) => !validateField(form, f));
    if (invalid.length) {
      const n = invalid.length;
      showStatus(form, 'danger', `Bitte prüfe deine Eingaben: ${n} ${n === 1 ? 'Feld ist' : 'Felder sind'} noch nicht korrekt.`);
      invalid[0].focus();
      return;
    }
    showStatus(form, 'success', form.dataset.success || 'Alle Eingaben sind gültig.');
  });

  if (form.elements.password) updateRules(form);
}

document.querySelectorAll('form[novalidate][data-validate]').forEach(initForm);
