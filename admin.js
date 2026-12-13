(function () {
  var C = window.Cauce, el = C.el;
  var root = document.getElementById('admin-app');
  if (!C.configured()) return C.notConfigured(root);
  if (!C.session()) { location.href = 'account.html?next=admin.html'; return; }
  var data, view = 'profiles';

  function load() {
    C.api('adminData').then(function (res) { data = res; render(); }).catch(function (err) {
      root.textContent = '';
      if (!C.session()) { location.href = 'account.html?next=admin.html'; return; }
      root.appendChild(el('p', { class: 'msg msg-error', text: err.message }));
    });
  }

  function setStatus(kind, id, status, btn) {
    if (btn) C.busy(btn, true, '…');
    return C.api('adminSetStatus', { kind: kind, id: id, status: status }).then(load).catch(function (err) { if (btn) C.busy(btn, false); alertBox(err.message); });
  }
  function alertBox(t) { var m = document.getElementById('admin-msg'); C.msg(m, t, 'error'); }

  function statusSelect(kind, id, value, options) {
    var s = C.select('status', options.map(function (o) { return [o, o[0].toUpperCase() + o.slice(1)]; }), value);
    s.setAttribute('aria-label', 'Status');
    s.addEventListener('change', function () { s.disabled = true; setStatus(kind, id, s.value); });
    return s;
  }

  var byId = function (list, key) { var m = {}; list.forEach(function (x) { m[x[key]] = x; }); return m; };

  function contact(u) {
    if (!u) return el('span', { class: 'small', text: 'Unknown account' });
    return el('span', {}, [el('strong', { text: u.company }), ' — ' + u.name + ' · ', el('a', { href: 'mailto:' + u.email, text: u.email }), u.phone ? ' · ' + u.phone : '', u.country ? ' · ' + u.country : '']);
  }

  var VIEWS = {
    profiles: function () {
      var users = byId(data.users, 'id');
      var list = data.profiles.slice().sort(function (a, b) { return (a.status === 'pending' ? 0 : 1) - (b.status === 'pending' ? 0 : 1); });
      if (!list.length) return [el('p', { class: 'small', text: 'No supplier profiles yet.' })];
      return list.map(function (p) {
        return el('article', { class: 'card' }, [
          el('div', { class: 'item-head' }, [el('h3', { text: p.company + '  (Supplier ' + p.publicId + ')' }), statusSelect('profile', p.publicId, p.status, ['pending', 'approved', 'hidden'])]),
          el('p', {}, [contact(users[p.userId])]),
          el('p', { class: 'small', text: String(p.services).split(',').map(C.serviceLabel).join(', ') + ' · ' + String(p.countries).split(',').join(', ') }),
          el('p', { text: p.description }),
          p.certifications ? el('p', { class: 'small', text: 'Certifications: ' + p.certifications }) : null,
          p.website ? el('p', { class: 'small' }, ['Website: ', el('a', { href: /^https?:\/\//.test(p.website) ? p.website : 'https://' + p.website, rel: 'noopener', target: '_blank', text: p.website })]) : null,
          p.status === 'pending' ? el('button', { type: 'button', class: 'btn', text: 'Approve and publish', on: { click: function (e) { setStatus('profile', p.publicId, 'approved', e.target); } } }) : null
        ]);
      });
    },
    requests: function () {
      var users = byId(data.users, 'id');
      if (!data.requests.length) return [el('p', { class: 'small', text: 'No buyer requests yet.' })];
      return data.requests.slice().reverse().map(function (r) {
        return el('article', { class: 'card' }, [
          el('div', { class: 'item-head' }, [el('h3', { text: (C.serviceLabel(r.service) || 'Request') + ' · ' + [r.location, r.country].filter(String).join(', ') }), statusSelect('request', r.id, r.status, ['open', 'sourcing', 'introduced', 'closed'])]),
          el('p', {}, [contact(users[r.userId])]),
          el('p', { text: r.need }),
          el('p', { class: 'small', text: [['Quantity', r.quantity], ['Timeline', r.timeline], ['Budget', r.budget], ['Standards', r.standards]].filter(function (x) { return x[1]; }).map(function (x) { return x[0] + ': ' + x[1]; }).join(' · ') + (r.created ? ' · ' + C.date(r.created) : '') })
        ]);
      });
    },
    intros: function () {
      var users = byId(data.users, 'id'), profiles = byId(data.profiles, 'publicId'), reqs = byId(data.requests, 'id');
      if (!data.intros.length) return [el('p', { class: 'small', text: 'No introduction requests yet.' })];
      return data.intros.slice().reverse().map(function (i) {
        var p = profiles[i.supplierPublicId], sup = p && users[p.userId], r = reqs[i.requestId];
        return el('article', { class: 'card' }, [
          el('div', { class: 'item-head' }, [el('h3', { text: 'Introduction ' + C.date(i.created) }), statusSelect('intro', i.id, i.status, ['new', 'in progress', 'introduced', 'declined'])]),
          el('p', {}, ['Buyer: ', contact(users[i.buyerId])]),
          el('p', {}, ['Supplier ' + i.supplierPublicId + ': ', contact(sup)]),
          i.message ? el('p', { text: '“' + i.message + '”' }) : null,
          r ? el('p', { class: 'small', text: 'For request: ' + r.need }) : null
        ]);
      });
    },
    users: function () {
      if (!data.users.length) return [el('p', { class: 'small', text: 'No accounts yet.' })];
      return [el('div', { class: 'card table-wrap' }, [el('table', {}, [
        el('thead', {}, [el('tr', {}, ['Company', 'Name', 'Email', 'Type', 'Country', 'Joined', 'Status'].map(function (h) { return el('th', { text: h }); }))]),
        el('tbody', {}, data.users.slice().reverse().map(function (u) {
          return el('tr', {}, [el('td', { text: u.company }), el('td', { text: u.name }), el('td', {}, [el('a', { href: 'mailto:' + u.email, text: u.email })]),
            el('td', { text: u.role }), el('td', { text: u.country }), el('td', { text: C.date(u.created) }),
            el('td', {}, [u.role === 'admin' ? el('span', { text: 'admin' }) : statusSelect('user', u.id, u.status, ['active', 'blocked'])])]);
        }))
      ])])];
    }
  };

  function render() {
    root.textContent = '';
    var pending = data.profiles.filter(function (p) { return p.status === 'pending'; }).length;
    var open = data.requests.filter(function (r) { return r.status === 'open'; }).length;
    var fresh = data.intros.filter(function (i) { return i.status === 'new'; }).length;
    root.appendChild(el('div', { class: 'dash-top' }, [el('h1', { text: 'Admin' }), el('div', { class: 'actions' }, [
      el('a', { href: 'dashboard.html', class: 'btn btn-secondary', text: 'My details' }),
      el('button', { type: 'button', class: 'btn btn-secondary', text: 'Refresh', on: { click: load } })
    ])]));
    root.appendChild(el('p', { id: 'admin-msg', class: 'msg', hidden: true, role: 'alert' }));
    var tabs = [['profiles', 'Supplier profiles', pending], ['requests', 'Buyer requests', open], ['intros', 'Introductions', fresh], ['users', 'Accounts', 0]];
    root.appendChild(el('div', { class: 'tabs', role: 'tablist' }, tabs.map(function (t) {
      return el('button', { type: 'button', role: 'tab', 'aria-selected': String(view === t[0]), on: { click: function () { view = t[0]; render(); } } },
        [t[1], t[2] ? el('span', { class: 'count', text: String(t[2]) }) : null]);
    })));
    var box = el('div', { class: 'stack' }, VIEWS[view]());
    root.appendChild(box);
  }

  load();
})();
