/* Live supplier listings on the Find suppliers page. */
(function () {
  var C = window.Cauce, el = C.el;
  var root = document.getElementById('live-listings');
  if (!root || !C.configured()) return;
  var cat = 'all', country = 'all', suppliers = [], requests = [];
  var s = C.session(), isBuyer = s && s.user && s.user.role === 'buyer';

  function introForm(p, card) {
    var msg = el('p', { class: 'msg', hidden: true, role: 'status' });
    var btn = el('button', { type: 'submit', class: 'btn', text: 'Send request' });
    var parts = [el('h4', { text: 'Ask us to introduce you to Supplier ' + p.publicId })];
    if (requests.length) parts.push(C.field('Which of your requests is this for?', C.select('requestId', requests.map(function (r) { return [r.id, r.need.slice(0, 70)]; }), '', 'None / general')));
    parts.push(C.field('Message to us (optional)', el('textarea', { name: 'message', rows: '3', maxlength: '1000' })));
    parts.push(msg, btn);
    var form = el('form', { class: 'intro-form', novalidate: true }, parts);
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var d = C.formData(form); d.publicId = p.publicId;
      C.busy(btn, true, 'Sending…');
      C.api('requestIntro', d).then(function () {
        form.replaceWith(el('p', { class: 'msg msg-ok', text: 'Sent. We’ll check the fit and email you. You can follow it on your account page.' }));
      }).catch(function (err) { C.busy(btn, false); C.msg(msg, err.message, 'error'); });
    });
    return form;
  }

  function card(p) {
    var a = el('article', { class: 'listing' }, [
      el('p', { class: 'eyebrow', text: p.services.map(C.serviceLabel).join(' · ') }),
      el('h3', { text: 'Supplier ' + p.publicId }),
      el('p', { text: p.description }),
      p.certifications ? el('p', { class: 'small' }, [el('strong', { text: 'Certifications: ' }), p.certifications]) : null,
      el('p', { class: 'small' }, [el('strong', { text: 'Delivers in: ' }), p.countries.join(', ')])
    ]);
    var action;
    if (isBuyer) action = el('button', { type: 'button', class: 'btn', text: 'Request an introduction', on: { click: function () { action.replaceWith(introForm(p, a)); } } });
    else if (s) action = el('p', { class: 'small', text: 'Introductions are for buyer accounts.' });
    else action = el('a', { class: 'btn', href: 'account.html?mode=signup&role=buyer&next=find-suppliers.html', text: 'Sign up to request an introduction' });
    a.appendChild(action);
    return a;
  }

  function pills(box, items, current, set) {
    box.textContent = '';
    items.forEach(function (it) {
      box.appendChild(el('button', { type: 'button', class: 'pill', 'aria-pressed': String(current === it[0]), text: it[1], on: { click: function () { set(it[0]); render(); } } }));
    });
  }

  var catBox = el('div', { class: 'pills', role: 'group', 'aria-label': 'Filter listed suppliers by service' });
  var cBox = el('div', { class: 'pills', role: 'group', 'aria-label': 'Filter listed suppliers by country' });
  var count = el('p', { class: 'small', 'aria-live': 'polite' });
  var grid = el('div', { class: 'listings' });

  function render() {
    pills(catBox, [['all', 'All services']].concat(C.SERVICES), cat, function (v) { cat = v; });
    pills(cBox, [['all', 'All countries']].concat(C.COUNTRIES.map(function (c) { return [c, c]; })), country, function (v) { country = v; });
    var shown = suppliers.filter(function (p) { return (cat === 'all' || p.services.indexOf(cat) !== -1) && (country === 'all' || p.countries.indexOf(country) !== -1); });
    count.textContent = shown.length === 1 ? '1 listed supplier' : shown.length + ' listed suppliers';
    grid.textContent = '';
    shown.forEach(function (p) { grid.appendChild(card(p)); });
    if (!shown.length) grid.appendChild(el('p', { class: 'card', text: suppliers.length ? 'No listed supplier matches that yet. Post a request and we’ll source one for you.' : 'Supplier profiles appear here once they’re approved.' }));
  }

  root.hidden = false;
  root.appendChild(el('div', { class: 'wrap' }, [
    el('h2', { text: 'Listed suppliers' }),
    el('p', { class: 'lead', text: 'Real suppliers who have joined and been reviewed by us. Names stay private until we introduce you.' }),
    catBox, cBox, count, grid
  ]));
  grid.appendChild(el('p', { class: 'small', text: 'Loading listed suppliers…' }));
  C.api('listSuppliers').then(function (res) {
    suppliers = res.suppliers;
    if (isBuyer) return C.api('me').then(function (m) { requests = m.requests || []; }).catch(function () { isBuyer = false; s = C.session(); });
  }).then(render).catch(function (err) { grid.textContent = ''; grid.appendChild(el('p', { class: 'msg msg-error', text: err.message })); });
})();
