(function () {
  var C = window.Cauce, el = C.el;
  var root = document.getElementById('dash-app');
  if (!C.configured()) return C.notConfigured(root);
  if (!C.session()) { location.href = 'account.html?next=dashboard.html'; return; }

  var STATUS = {
    pending: 'Waiting for review', approved: 'Live in the directory', hidden: 'Hidden',
    open: 'Received', sourcing: 'We’re sourcing', introduced: 'Introduced', closed: 'Closed',
    'new': 'Received', 'in progress': 'In progress', declined: 'Not possible'
  };
  function badge(s) { return el('span', { class: 'badge badge-' + String(s).replace(/\s/g, '-'), text: STATUS[s] || s }); }

  function load() {
    root.textContent = '';
    root.appendChild(el('p', { text: 'Loading your account…' }));
    C.api('me').then(render).catch(function (err) {
      root.textContent = '';
      if (!C.session()) { location.href = 'account.html?next=dashboard.html'; return; }
      root.appendChild(el('p', { class: 'msg msg-error', text: err.message }));
    });
  }

  function accountCard(u) {
    var msg = el('p', { class: 'msg', hidden: true, role: 'status' });
    var btn = el('button', { type: 'submit', class: 'btn btn-secondary', text: 'Save details' });
    var form = el('form', { class: 'card', novalidate: true }, [
      el('h2', { text: 'Your details' }),
      el('p', { class: 'small', text: 'Signed in as ' + u.email + ' · ' + (u.role === 'admin' ? 'Admin' : u.role === 'supplier' ? 'Supplier account' : 'Buyer account') }),
      C.field('Your name', el('input', { name: 'name', value: u.name, required: true, maxlength: '80' })),
      C.field('Company or organization', el('input', { name: 'company', value: u.company, required: true, maxlength: '120' })),
      C.field('Country', C.select('country', C.COUNTRIES.concat(['Other']), u.country, 'Choose…')),
      C.field('Phone / WhatsApp (optional)', el('input', { name: 'phone', value: u.phone, maxlength: '40', autocomplete: 'tel' }), 'Only we see this.'),
      msg, btn
    ]);
    form.addEventListener('submit', function (e) {
      e.preventDefault(); C.busy(btn, true, 'Saving…');
      C.api('updateAccount', C.formData(form)).then(function () { C.busy(btn, false); C.msg(msg, 'Saved.', 'ok'); })
        .catch(function (err) { C.busy(btn, false); C.msg(msg, err.message, 'error'); });
    });
    return form;
  }

  function supplierCard(p, u) {
    p = p || {};
    var msg = el('p', { class: 'msg', hidden: true, role: 'status' });
    var btn = el('button', { type: 'submit', class: 'btn', text: p.publicId ? 'Save and send for review' : 'Create my profile' });
    var head = [el('h2', { text: 'Your supplier profile' })];
    if (p.publicId) head.push(el('p', {}, ['Status: ', badge(p.status), ' · Shown to buyers as ', el('strong', { text: 'Supplier ' + p.publicId })]));
    head.push(el('p', { class: 'small', text: 'Buyers see your services, countries, description and certifications, but never your company name or contact details. Emails, phone numbers and links in the description are removed automatically. Every change is reviewed before it goes live.' }));
    var form = el('form', { class: 'card', novalidate: true }, head.concat([
      C.field('Company name (private)', el('input', { name: 'company', value: p.company || u.company, required: true, maxlength: '120' })),
      C.checkboxGroup('services', C.SERVICES, String(p.services || '').split(','), 'Services you provide'),
      C.checkboxGroup('countries', C.COUNTRIES.map(function (c) { return [c, c]; }), String(p.countries || '').split(','), 'Countries you can deliver in'),
      C.field('What you offer', el('textarea', { name: 'description', rows: '5', maxlength: '1200', required: true, text: p.description || '' }), 'Products, capacity, typical projects. Up to 1,200 characters.'),
      C.field('Certifications (optional)', el('input', { name: 'certifications', value: p.certifications || '', maxlength: '400' }), 'For example ISO 9001, NSF/ANSI 61, local health registrations.'),
      C.field('Website (private, optional)', el('input', { name: 'website', type: 'url', value: p.website || '', maxlength: '200' })),
      msg, btn
    ]));
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var d = C.formData(form);
      if (!d.services.length || !d.countries.length) return C.msg(msg, 'Pick at least one service and one country.', 'error');
      if (!d.description.trim()) return C.msg(msg, 'Describe what you offer.', 'error');
      C.busy(btn, true, 'Saving…');
      C.api('saveProfile', d).then(function () { load(); window.scrollTo(0, 0); })
        .catch(function (err) { C.busy(btn, false); C.msg(msg, err.message, 'error'); });
    });
    return form;
  }

  function requestForm() {
    var msg = el('p', { class: 'msg', hidden: true, role: 'status' });
    var btn = el('button', { type: 'submit', class: 'btn', text: 'Send request' });
    var form = el('form', { class: 'card', novalidate: true }, [
      el('h2', { text: 'Tell us what you need' }),
      C.field('What do you need?', el('textarea', { name: 'need', rows: '4', maxlength: '1500', required: true }), 'A sentence or two is enough to start.'),
      C.field('Type of service', C.select('service', C.SERVICES, '', 'Not sure / other')),
      el('div', { class: 'row' }, [
        C.field('Country', C.select('country', C.COUNTRIES.concat(['Other']), '', 'Choose…')),
        C.field('Site or city', el('input', { name: 'location', required: true, maxlength: '200' }))
      ]),
      el('div', { class: 'row' }, [
        C.field('Quantity or site size (optional)', el('input', { name: 'quantity', maxlength: '200' })),
        C.field('Timeline (optional)', el('input', { name: 'timeline', maxlength: '200' }))
      ]),
      el('div', { class: 'row' }, [
        C.field('Budget range (optional)', el('input', { name: 'budget', maxlength: '200' })),
        C.field('Standards or permits (optional)', el('input', { name: 'standards', maxlength: '500' }))
      ]),
      msg, btn
    ]);
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var d = C.formData(form);
      if (!d.need.trim() || !d.location.trim()) return C.msg(msg, 'Fill in what you need and where.', 'error');
      C.busy(btn, true, 'Sending…');
      C.api('createRequest', d).then(function () { load(); })
        .catch(function (err) { C.busy(btn, false); C.msg(msg, err.message, 'error'); });
    });
    return form;
  }

  function list(title, items, empty, row) {
    return el('section', { class: 'card' }, [el('h2', { text: title })].concat(items.length ? [el('ul', { class: 'items' }, items.map(row))] : [el('p', { class: 'small', text: empty })]));
  }

  function render(res) {
    var u = res.user, s = C.session();
    if (s) { s.user = u; C.saveSession(s); }
    root.textContent = '';
    var top = el('div', { class: 'dash-top' }, [
      el('h1', { text: 'Hi ' + (u.name || '').split(' ')[0] }),
      el('div', { class: 'actions' }, [
        u.role === 'admin' ? el('a', { href: 'admin.html', class: 'btn', text: 'Open admin page' }) : null,
        el('button', { type: 'button', class: 'btn btn-secondary', text: 'Sign out', on: { click: function () {
          C.api('signOut').catch(function () {}).then(function () { C.clearSession(); location.href = 'index.html'; });
        } } })
      ])
    ]);
    root.appendChild(top);
    var grid = el('div', { class: 'dash-grid' });
    var main = el('div', { class: 'dash-main' }), side = el('div', { class: 'dash-side' });
    if (u.role === 'supplier') {
      main.appendChild(supplierCard(res.profile, u));
    } else if (u.role === 'buyer') {
      main.appendChild(requestForm());
      main.appendChild(list('Your requests', res.requests, 'No requests yet. Send your first one above.', function (r) {
        return el('li', {}, [el('div', { class: 'item-head' }, [el('strong', { text: C.serviceLabel(r.service) || 'Request' }), badge(r.status)]),
          el('p', { text: r.need }), el('p', { class: 'small', text: [r.location, r.country, C.date(r.created)].filter(String).join(' · ') })]);
      }));
      main.appendChild(list('Introductions you asked for', res.intros, 'None yet. Browse listed suppliers on the Find suppliers page.', function (i) {
        return el('li', {}, [el('div', { class: 'item-head' }, [el('strong', { text: 'Supplier ' + i.supplierPublicId }), badge(i.status)]),
          i.message ? el('p', { text: i.message }) : null, el('p', { class: 'small', text: C.date(i.created) })]);
      }));
      side.appendChild(el('div', { class: 'card tint' }, [el('h2', { text: 'Find a supplier' }), el('p', { text: 'Browse vetted suppliers by service and country, then ask us to introduce you.' }), el('a', { href: 'find-suppliers.html', class: 'btn', text: 'Find suppliers' })]));
    } else {
      main.appendChild(el('div', { class: 'card' }, [el('h2', { text: 'You’re the admin' }), el('p', { text: 'Review supplier profiles, buyer requests and introductions on the admin page.' }), el('a', { href: 'admin.html', class: 'btn', text: 'Open admin page' })]));
    }
    side.insertBefore(accountCard(u), side.firstChild);
    grid.appendChild(main); grid.appendChild(side);
    root.appendChild(grid);
  }

  load();
})();
