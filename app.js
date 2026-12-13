/* Shared helpers for the account pages. Everything is rendered with textContent (no innerHTML of user data). */
(function () {
  var KEY = 'cauce_session';
  var C = window.Cauce = {};

  C.SERVICES = [['water', 'Drinking water'], ['treat', 'Treatment and desalination'], ['test', 'Testing and monitoring'],
    ['rural', 'Rural filtration'], ['parts', 'Equipment and maintenance'], ['site', 'Safety and site services']];
  C.COUNTRIES = ['Chile', 'Peru', 'Guatemala', 'El Salvador', 'Paraguay', 'Guyana'];
  C.serviceLabel = function (id) { for (var i = 0; i < C.SERVICES.length; i++) if (C.SERVICES[i][0] === id) return C.SERVICES[i][1]; return id || ''; };

  C.configured = function () { return !!window.CAUCE_API; };

  C.session = function () { try { return JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { return null; } };
  C.saveSession = function (s) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) {} };
  C.clearSession = function () { try { localStorage.removeItem(KEY); } catch (e) {} };

  C.api = function (action, data) {
    if (!C.configured()) return Promise.reject(new Error('Accounts are not switched on yet.'));
    var body = Object.assign({ action: action }, data || {});
    var s = C.session(); if (s && !body.token) body.token = s.token;
    return fetch(window.CAUCE_API, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(body) })
      .then(function (r) { return r.json(); })
      .catch(function () { throw new Error('Could not reach the server. Check your connection and try again.'); })
      .then(function (res) {
        if (!res.ok) {
          if (/sign in/i.test(res.error || '')) C.clearSession();
          throw new Error(res.error || 'Something went wrong.');
        }
        return res;
      });
  };

  C.el = function (tag, attrs, children) {
    var e = document.createElement(tag);
    if (attrs) Object.keys(attrs).forEach(function (k) {
      if (k === 'text') e.textContent = attrs[k];
      else if (k === 'on') Object.keys(attrs.on).forEach(function (ev) { e.addEventListener(ev, attrs.on[ev]); });
      else if (attrs[k] !== false && attrs[k] != null) e.setAttribute(k, attrs[k] === true ? '' : attrs[k]);
    });
    (children || []).forEach(function (c) { if (c != null) e.appendChild(typeof c === 'string' ? document.createTextNode(c) : c); });
    return e;
  };

  C.msg = function (box, text, kind) {
    box.textContent = text || '';
    box.className = 'msg' + (kind ? ' msg-' + kind : '');
    box.hidden = !text;
  };

  C.formData = function (form) {
    var out = {};
    Array.prototype.forEach.call(form.elements, function (f) {
      if (!f.name || f.disabled) return;
      if (f.type === 'checkbox') { (out[f.name] = out[f.name] || []); if (f.checked) out[f.name].push(f.value); }
      else if (f.type === 'radio') { if (f.checked) out[f.name] = f.value; }
      else out[f.name] = f.value;
    });
    return out;
  };

  C.busy = function (btn, on, label) {
    if (on) { btn.dataset.label = btn.textContent; btn.textContent = label || 'Working…'; btn.disabled = true; }
    else { btn.textContent = btn.dataset.label || btn.textContent; btn.disabled = false; }
  };

  C.date = function (iso) { var d = new Date(/^\d{4}-\d\d-\d\d \d\d:\d\d$/.test(iso) ? iso.replace(' ', 'T') + ':00Z' : iso); return isNaN(d) ? '' : d.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' }); };

  // Header link: "Log in" vs "My account"
  document.addEventListener('DOMContentLoaded', function () {
    var link = document.getElementById('account-link');
    var s = C.session();
    if (link && s) { link.textContent = 'My account'; link.href = s.user && s.user.role === 'admin' ? 'admin.html' : 'dashboard.html'; }
  });

  // Shared bits for building forms
  C.checkboxGroup = function (name, items, selected, legend) {
    selected = selected || [];
    return C.el('fieldset', { class: 'checks' }, [C.el('legend', { text: legend })].concat(items.map(function (it) {
      var id = name + '-' + String(it[0]).replace(/\W/g, '');
      return C.el('label', { for: id, class: 'check' }, [C.el('input', { type: 'checkbox', id: id, name: name, value: it[0], checked: selected.indexOf(it[0]) !== -1 }), ' ' + it[1]]);
    })));
  };
  C.field = function (label, input, hint) {
    var id = input.id || (input.id = 'f-' + Math.random().toString(36).slice(2, 8));
    return C.el('div', { class: 'field' }, [C.el('label', { for: id, text: label }), hint ? C.el('p', { class: 'hint', text: hint }) : null, input]);
  };
  C.select = function (name, options, value, blank) {
    var s = C.el('select', { name: name });
    if (blank) s.appendChild(C.el('option', { value: '', text: blank }));
    options.forEach(function (o) { var v = Array.isArray(o) ? o[0] : o, l = Array.isArray(o) ? o[1] : o; s.appendChild(C.el('option', { value: v, text: l, selected: v === value })); });
    return s;
  };
  C.notConfigured = function (box) {
    box.textContent = '';
    box.appendChild(C.el('div', { class: 'card' }, [
      C.el('h2', { text: 'Accounts are coming soon' }),
      C.el('p', { text: 'Sign-up isn’t switched on yet. In the meantime, contact us and we’ll set you up directly.' }),
      C.el('a', { href: 'contact.html', class: 'btn', text: 'Contact us' })
    ]));
  };
})();
