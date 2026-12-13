(function () {
  var C = window.Cauce, el = C.el;
  var root = document.getElementById('account-app');
  var params = new URLSearchParams(location.search);
  var next = /^[\w-]+\.html$/.test(params.get('next') || '') ? params.get('next') : null;

  function go(user) {
    location.href = next || (user.role === 'admin' ? 'admin.html' : 'dashboard.html');
  }

  if (!C.configured()) return C.notConfigured(root);
  var s = C.session();
  if (s && !params.get('code')) return go(s.user);

  var mode = params.get('mode') === 'signup' ? 'signup' : 'login';
  var email = params.get('email') || '';

  function codeStep(addr, auto) {
    root.textContent = '';
    var msg = el('p', { class: 'msg', hidden: true, role: 'alert' });
    var input = el('input', { name: 'code', inputmode: 'numeric', autocomplete: 'one-time-code', maxlength: '6', pattern: '[0-9]{6}', required: true, value: auto || '' });
    var btn = el('button', { type: 'submit', class: 'btn', text: 'Sign in' });
    var form = el('form', { class: 'card', novalidate: true }, [
      el('h2', { text: 'Check your email' }),
      el('p', { text: 'We sent a 6-digit code to ' + addr + '. It works for 15 minutes. Check your spam folder if you don’t see it.' }),
      C.field('Sign-in code', input), msg, btn,
      el('p', { class: 'small' }, [el('button', { type: 'button', class: 'linkbtn', text: 'Use a different email', on: { click: function () { start(); } } })])
    ]);
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      if (!/^\d{6}$/.test(input.value.trim())) return C.msg(msg, 'Enter the 6-digit code from the email.', 'error');
      C.busy(btn, true, 'Signing in…');
      C.api('verifyCode', { email: addr, code: input.value.trim() }).then(function (res) {
        C.saveSession({ token: res.token, user: res.user });
        go(res.user);
      }).catch(function (err) { C.busy(btn, false); C.msg(msg, err.message, 'error'); });
    });
    root.appendChild(form);
    if (auto) form.requestSubmit ? form.requestSubmit() : form.dispatchEvent(new Event('submit', { cancelable: true }));
    else input.focus();
  }

  function start() {
    root.textContent = '';
    var tabs = el('div', { class: 'tabs', role: 'tablist' }, [
      el('button', { type: 'button', role: 'tab', 'aria-selected': String(mode === 'login'), text: 'Sign in', on: { click: function () { mode = 'login'; start(); } } }),
      el('button', { type: 'button', role: 'tab', 'aria-selected': String(mode === 'signup'), text: 'Create account', on: { click: function () { mode = 'signup'; start(); } } })
    ]);
    var msg = el('p', { class: 'msg', hidden: true, role: 'alert' });
    var btn = el('button', { type: 'submit', class: 'btn', text: mode === 'signup' ? 'Create account and email me a code' : 'Email me a sign-in code' });
    var emailIn = el('input', { type: 'email', name: 'email', autocomplete: 'email', required: true, value: email });
    var parts = [];
    if (mode === 'signup') {
      parts.push(el('fieldset', { class: 'roles' }, [
        el('legend', { text: 'I am a…' }),
        el('label', { class: 'role' }, [el('input', { type: 'radio', name: 'role', value: 'buyer', checked: params.get('role') !== 'supplier' }),
          el('span', {}, [el('strong', { text: 'Buyer' }), el('br'), 'I need water, equipment or services for an operation']) ]),
        el('label', { class: 'role' }, [el('input', { type: 'radio', name: 'role', value: 'supplier', checked: params.get('role') === 'supplier' }),
          el('span', {}, [el('strong', { text: 'Supplier' }), el('br'), 'I sell products or services and want buyers in new markets']) ])
      ]));
      parts.push(C.field('Your name', el('input', { name: 'name', autocomplete: 'name', required: true, maxlength: '80' })));
      parts.push(C.field('Company or organization', el('input', { name: 'company', autocomplete: 'organization', required: true, maxlength: '120' })));
      parts.push(C.field('Country', C.select('country', C.COUNTRIES.concat(['Other']), '', 'Choose…')));
    }
    parts.push(C.field('Work email', emailIn, 'We email you a code each time you sign in. No password needed.'));
    if (mode === 'signup') parts.push(el('p', { class: 'small' }, ['By creating an account you agree that we store the details you give us to run introductions. We never share your contact details without your OK.']));
    var form = el('form', { class: 'card', novalidate: true }, parts.concat([msg, btn]));
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var d = C.formData(form);
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(d.email || '')) return C.msg(msg, 'Enter a valid email address.', 'error');
      if (mode === 'signup' && (!d.name || !d.company)) return C.msg(msg, 'Please fill in your name and company.', 'error');
      d.mode = mode; email = d.email;
      C.busy(btn, true, 'Sending code…');
      C.api('requestCode', d).then(function () { codeStep(d.email.trim().toLowerCase()); })
        .catch(function (err) { C.busy(btn, false); C.msg(msg, err.message, 'error'); });
    });
    root.appendChild(tabs); root.appendChild(form);
  }

  if (params.get('email') && params.get('code')) codeStep(params.get('email'), params.get('code'));
  else start();
})();
