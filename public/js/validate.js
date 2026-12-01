/*
  Name:       Noah [last name]
  Course:     CSC351 Database Management
  Date:       2026-12-01
  Assignment: Semester project
  Purpose:    Client-side form validation. Checks any form marked
              data-validate before it is sent, using the inputs' HTML rules
              (required, pattern, minlength, min/max, type="email") plus
              data-match and data-msg-* attributes for custom messages.
*/
(function () {
  'use strict';

  // Text of the field's <label>, without a trailing "(optional)".
  function labelFor(input) {
    const label = input.form.querySelector(`label[for="${input.id}"]`);
    const text = label ? label.textContent.replace(/\(optional\)/i, '').trim() : 'This field';
    return text;
  }

  // Returns an error message for one input, or '' when it's fine.
  function check(input) {
    if (input.disabled || input.type === 'hidden' || input.type === 'submit') return '';
    if (input.type === 'checkbox') {
      return input.required && !input.checked ? (input.dataset.msgRequired || 'Please tick this box.') : '';
    }
    const value = input.type === 'password' ? input.value : input.value.trim();
    const d = input.dataset;
    const label = labelFor(input);

    if (input.required && value === '') {
      return d.msgRequired || `${label} is required.`;
    }
    if (value === '') return '';   // optional and empty: nothing else to check

    const min = input.getAttribute('minlength');
    const max = input.getAttribute('maxlength');
    if ((min && value.length < Number(min)) || (max && value.length > Number(max))) {
      if (d.msgLength) return d.msgLength;
      if (min && max) return `${label} must be ${min} to ${max} characters.`;
      if (min) return `${label} must be at least ${min} characters.`;
      return `${label} can be up to ${max} characters.`;
    }

    if (input.type === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value)) {
      return d.msgEmail || 'Enter a valid email address, like name@example.com.';
    }

    const pattern = input.getAttribute('pattern');
    if (pattern && !new RegExp(`^(?:${pattern})$`, 'u').test(value)) {
      return d.msgPattern || `${label} is not in the right format.`;
    }

    if (input.type === 'number') {
      const n = Number(value);
      const lo = input.getAttribute('min');
      const hi = input.getAttribute('max');
      if (!Number.isInteger(n)) return d.msgRange || `${label} must be a whole number.`;
      if ((lo !== null && n < Number(lo)) || (hi !== null && n > Number(hi))) {
        return d.msgRange || `${label} must be between ${lo} and ${hi}.`;
      }
    }

    if (d.match) {
      const other = document.getElementById(d.match);
      if (other && other.value !== input.value) return d.msgMatch || 'The two values do not match.';
    }
    return '';
  }

  function showError(input, msg) {
    const field = input.closest('.field');
    if (!field) return;
    let p = field.querySelector('.field-error');
    if (msg) {
      if (!p) {
        p = document.createElement('p');
        p.className = 'field-error';
        p.id = `${input.id}-error`;
        field.appendChild(p);
      }
      p.textContent = msg;
      field.classList.add('field--error');
      input.setAttribute('aria-invalid', 'true');
    } else {
      if (p) p.remove();
      field.classList.remove('field--error');
      input.removeAttribute('aria-invalid');
    }
  }

  function showSummary(form, hasErrors) {
    let box = form.querySelector('.alert--error');
    if (hasErrors && !box) {
      box = document.createElement('div');
      box.className = 'alert alert--error';
      box.style.flexBasis = '100%';   // full width inside a flex filter bar
      box.setAttribute('role', 'alert');
      box.textContent = 'Please fix the highlighted fields below.';
      form.prepend(box);
    } else if (!hasErrors && box) {
      box.remove();
    }
  }

  // Copy pattern, message and label from the selected option onto an input.
  function syncPattern(input) {
    const select = document.getElementById(input.dataset.patternFrom);
    if (!select) return;
    const opt = select.options[select.selectedIndex];
    if (opt && opt.dataset.pattern) {
      input.setAttribute('pattern', opt.dataset.pattern);
      input.dataset.msgPattern = opt.dataset.msg || '';
    } else {
      input.removeAttribute('pattern');
    }
    const label = input.form.querySelector(`label[for="${input.id}"]`);
    if (label && opt && opt.dataset.label) label.textContent = opt.dataset.label;
    if (opt && opt.dataset.placeholder) input.placeholder = opt.dataset.placeholder;
  }

  function setup(form) {
    const inputs = () => Array.from(form.querySelectorAll('input, select, textarea'));

    form.querySelectorAll('[data-pattern-from]').forEach((input) => {
      const select = document.getElementById(input.dataset.patternFrom);
      if (select) select.addEventListener('change', () => { syncPattern(input); showError(input, ''); });
      syncPattern(input);
    });

    form.addEventListener('submit', (e) => {
      let first = null;
      for (const input of inputs()) {
        const msg = check(input);
        showError(input, msg);
        if (msg && !first) first = input;
      }
      showSummary(form, !!first);
      if (first) {
        e.preventDefault();
        first.focus();
      }
    });

    // Clear a field's error as soon as the user fixes it.
    for (const input of inputs()) {
      const evt = input.tagName === 'SELECT' || input.type === 'checkbox' ? 'change' : 'input';
      input.addEventListener(evt, () => {
        if (input.closest('.field--error') && !check(input)) showError(input, '');
      });
    }
  }

  document.addEventListener('DOMContentLoaded', () => {
    document.querySelectorAll('form[data-validate]').forEach(setup);
  });
}());
