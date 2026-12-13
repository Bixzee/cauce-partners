/** @OnlyCurrentDoc */
/**
 * Cauce Partners accounts backend (Google Apps Script + Google Sheets).
 *
 * Paste this whole file into Extensions > Apps Script of a blank Google Sheet,
 * then Deploy > New deployment > Web app (Execute as: Me, Who has access: Anyone).
 * The sheet itself stays private: visitors only ever talk to this script.
 *
 * Sign-in is passwordless: people get a 6-digit code by email. No passwords are stored.
 * Only four tabs are kept (Users, Profiles, Requests, Intros), with short IDs and dates.
 * The Google account that owns this script is the admin automatically.
 */

var CONFIG = {
  SITE_URL: 'https://bixzee.github.io/cauce-partners/',
  CODE_MINUTES: 15,
  SESSION_DAYS: 30,
  MAX_CODE_ATTEMPTS: 5,
  MAX_CODES_PER_HOUR: 5
};

var TABS = {
  Users: ['id', 'email', 'role', 'name', 'company', 'country', 'phone', 'created', 'status', 'ver'],
  Profiles: ['userId', 'publicId', 'company', 'services', 'countries', 'description', 'certifications', 'website', 'status', 'updated'],
  Requests: ['id', 'userId', 'need', 'service', 'country', 'location', 'quantity', 'timeline', 'budget', 'standards', 'status', 'created'],
  Intros: ['id', 'buyerId', 'supplierPublicId', 'requestId', 'message', 'status', 'created']
};
// Kept small on purpose: sign-in codes live in the script cache (they expire on their own) and
// sessions are signed tokens, so neither takes a row in the sheet.

var SERVICES = ['water', 'treat', 'test', 'rural', 'parts', 'site'];
var COUNTRIES = ['Chile', 'Peru', 'Guatemala', 'El Salvador', 'Paraguay', 'Guyana'];
var PROFILE_STATUSES = ['pending', 'approved', 'hidden'];
var REQUEST_STATUSES = ['open', 'sourcing', 'introduced', 'closed'];
var INTRO_STATUSES = ['new', 'in progress', 'introduced', 'declined'];

/* ---------- entry points ---------- */

function doGet() {
  return json_({ ok: true, service: 'Cauce Partners accounts' });
}

function doPost(e) {
  var body;
  try {
    body = JSON.parse((e && e.postData && e.postData.contents) || '{}');
  } catch (err) {
    return json_({ ok: false, error: 'Bad request.' });
  }
  try {
    var fn = ACTIONS[body.action];
    if (!fn) throw new UserError('Unknown action.');
    return json_(fn(body));
  } catch (err) {
    if (err instanceof UserError) return json_({ ok: false, error: err.message });
    console.error(err && err.stack || err);
    return json_({ ok: false, error: 'Something went wrong. Please try again.' });
  }
}

/** Run once from the editor (optional): creates the tabs and asks for permissions. */
function setup() {
  Object.keys(TABS).forEach(function (t) { sheet_(t); });
}

/* ---------- actions ---------- */

var ACTIONS = {
  requestCode: function (b) {
    var email = cleanEmail_(b.email);
    var cache = CacheService.getScriptCache();
    var key = 'codes:' + email;
    var sent = Number(cache.get(key) || 0);
    if (sent >= CONFIG.MAX_CODES_PER_HOUR) throw new UserError('Too many codes requested. Try again in an hour.');

    return withLock_(function () {
      var user = findRow_('Users', 'email', email);
      if (!user) {
        if (b.mode !== 'signup') throw new UserError('No account uses that email yet. Choose "Create account" instead.');
        var role = b.role === 'supplier' ? 'supplier' : b.role === 'buyer' ? 'buyer' : null;
        if (!role) throw new UserError('Choose whether you are a buyer or a supplier.');
        var name = text_(b.name, 80, true, 'your name');
        var company = text_(b.company, 120, true, 'your company');
        user = {
          id: id_('U'), email: email, role: isOwner_(email) ? 'admin' : role, name: name, company: company,
          country: oneOf_(b.country, COUNTRIES.concat(['Other']), ''), phone: text_(b.phone, 40), created: now_(), status: 'active', ver: 1
        };
        append_('Users', user);
        notifyAdmin_('New ' + role + ' sign-up: ' + company, name + ' (' + email + ') created a ' + role + ' account for ' + company + '.');
      }
      if (user.status === 'blocked') throw new UserError('This account is disabled. Contact us.');

      var code = String(Math.floor(100000 + secureRandom_() * 900000));
      cache.put('code:' + email, JSON.stringify({ h: hash_(email + ':' + code), a: 0 }), CONFIG.CODE_MINUTES * 60);
      cache.put(key, String(sent + 1), 3600);

      var link = CONFIG.SITE_URL + 'account.html?email=' + encodeURIComponent(email) + '&code=' + code;
      MailApp.sendEmail({
        to: email,
        subject: 'Your Cauce Partners sign-in code: ' + code,
        body: 'Your sign-in code is ' + code + '\n\nIt works for ' + CONFIG.CODE_MINUTES + ' minutes. You can also open this link:\n' + link +
          '\n\nIf you did not ask for this, you can ignore this email.\n\nCauce Partners',
        name: 'Cauce Partners'
      });
      return { ok: true };
    });
  },

  verifyCode: function (b) {
    var email = cleanEmail_(b.email);
    var code = String(b.code || '').replace(/\D/g, '');
    var cache = CacheService.getScriptCache();
    return withLock_(function () {
      var raw = cache.get('code:' + email);
      var row = raw ? JSON.parse(raw) : null;
      if (!row) throw new UserError('That code has expired. Request a new one.');
      if (row.a >= CONFIG.MAX_CODE_ATTEMPTS) throw new UserError('Too many wrong tries. Request a new code.');
      if (hash_(email + ':' + code) !== row.h) {
        row.a++;
        cache.put('code:' + email, JSON.stringify(row), CONFIG.CODE_MINUTES * 60);
        throw new UserError('That code is not right. Check the email and try again.');
      }
      cache.remove('code:' + email);
      var user = findRow_('Users', 'email', email);
      if (isOwner_(email) && user.role !== 'admin') { updateRow_('Users', 'id', user.id, { role: 'admin' }); user.role = 'admin'; }
      return { ok: true, token: makeToken_(user), user: publicUser_(user) };
    });
  },

  /** Signs the account out on every device by bumping its token version. */
  signOut: function (b) {
    var user = auth_(b);
    withLock_(function () { updateRow_('Users', 'id', user.id, { ver: (Number(user.ver) || 1) + 1 }); });
    return { ok: true };
  },

  me: function (b) {
    var user = auth_(b);
    var out = { ok: true, user: publicUser_(user) };
    if (user.role === 'supplier') out.profile = findRow_('Profiles', 'userId', user.id) || null;
    if (user.role === 'buyer') {
      out.requests = rows_('Requests').filter(function (r) { return r.userId === user.id; }).reverse();
      out.intros = rows_('Intros').filter(function (r) { return r.buyerId === user.id; }).reverse();
    }
    return out;
  },

  updateAccount: function (b) {
    var user = auth_(b);
    return withLock_(function () {
      var patch = {
        name: text_(b.name, 80, true, 'your name'),
        company: text_(b.company, 120, true, 'your company'),
        country: oneOf_(b.country, COUNTRIES.concat(['Other']), ''),
        phone: text_(b.phone, 40)
      };
      updateRow_('Users', 'id', user.id, patch);
      return { ok: true };
    });
  },

  saveProfile: function (b) {
    var user = auth_(b);
    if (user.role !== 'supplier') throw new UserError('Only supplier accounts have a supplier profile.');
    var services = list_(b.services, SERVICES);
    var countries = list_(b.countries, COUNTRIES);
    if (!services.length) throw new UserError('Pick at least one service.');
    if (!countries.length) throw new UserError('Pick at least one country.');
    var p = {
      company: text_(b.company, 120, true, 'your company name'),
      services: services.join(','),
      countries: countries.join(','),
      description: scrub_(text_(b.description, 1200, true, 'a description')),
      certifications: scrub_(text_(b.certifications, 400)),
      website: text_(b.website, 200),
      updated: now_()
    };
    return withLock_(function () {
      var existing = findRow_('Profiles', 'userId', user.id);
      if (existing) {
        // A changed profile goes back to review so nothing unchecked is shown publicly.
        p.status = existing.status === 'hidden' ? 'hidden' : 'pending';
        updateRow_('Profiles', 'userId', user.id, p);
      } else {
        p.userId = user.id; p.publicId = publicId_(); p.status = 'pending';
        append_('Profiles', p);
      }
      notifyAdmin_('Supplier profile to review: ' + p.company, p.company + ' saved its profile. Approve it on the admin page:\n' + CONFIG.SITE_URL + 'admin.html');
      return { ok: true, profile: findRow_('Profiles', 'userId', user.id) };
    });
  },

  createRequest: function (b) {
    var user = auth_(b);
    if (user.role !== 'buyer') throw new UserError('Only buyer accounts can post requests.');
    var r = {
      id: id_('R'), userId: user.id,
      need: text_(b.need, 1500, true, 'what you need'),
      service: oneOf_(b.service, SERVICES, ''),
      country: oneOf_(b.country, COUNTRIES.concat(['Other']), ''),
      location: text_(b.location, 200, true, 'where it is needed'),
      quantity: text_(b.quantity, 200), timeline: text_(b.timeline, 200), budget: text_(b.budget, 200),
      standards: text_(b.standards, 500), status: 'open', created: now_()
    };
    withLock_(function () { append_('Requests', r); });
    notifyAdmin_('New buyer request from ' + user.company, user.company + ' (' + user.email + ') needs:\n\n' + r.need + '\n\nWhere: ' + r.location + ', ' + r.country);
    return { ok: true, request: r };
  },

  listSuppliers: function () {
    var list = rows_('Profiles').filter(function (p) { return p.status === 'approved'; }).map(function (p) {
      return { publicId: p.publicId, services: split_(p.services), countries: split_(p.countries), description: p.description, certifications: p.certifications };
    });
    return { ok: true, suppliers: list };
  },

  requestIntro: function (b) {
    var user = auth_(b);
    if (user.role !== 'buyer') throw new UserError('Only buyer accounts can request introductions.');
    var p = findRow_('Profiles', 'publicId', String(b.publicId || ''));
    if (!p || p.status !== 'approved') throw new UserError('That supplier is not available.');
    var reqId = String(b.requestId || '');
    if (reqId) {
      var r = findRow_('Requests', 'id', reqId);
      if (!r || r.userId !== user.id) reqId = '';
    }
    var intro = { id: id_('I'), buyerId: user.id, supplierPublicId: p.publicId, requestId: reqId, message: text_(b.message, 1000), status: 'new', created: now_() };
    withLock_(function () { append_('Intros', intro); });
    notifyAdmin_('Introduction requested: ' + user.company + ' -> ' + p.company,
      user.company + ' (' + user.email + ') wants an introduction to ' + p.company + ' (Supplier ' + p.publicId + ').\n\n' + intro.message);
    return { ok: true, intro: intro };
  },

  /* ----- admin ----- */

  adminData: function (b) {
    admin_(b);
    return { ok: true, users: rows_('Users'), profiles: rows_('Profiles'), requests: rows_('Requests'), intros: rows_('Intros') };
  },

  adminSetStatus: function (b) {
    admin_(b);
    var map = {
      profile: ['Profiles', 'publicId', PROFILE_STATUSES],
      request: ['Requests', 'id', REQUEST_STATUSES],
      intro: ['Intros', 'id', INTRO_STATUSES],
      user: ['Users', 'id', ['active', 'blocked']]
    }[b.kind];
    if (!map) throw new UserError('Unknown item.');
    var status = oneOf_(b.status, map[2], null);
    if (!status) throw new UserError('Unknown status.');
    return withLock_(function () {
      if (!findRow_(map[0], map[1], String(b.id))) throw new UserError('Item not found.');
      updateRow_(map[0], map[1], String(b.id), { status: status });
      if (b.kind === 'user' && status === 'blocked') {
        var u = findRow_('Users', 'id', String(b.id));
        updateRow_('Users', 'id', String(b.id), { ver: (Number(u.ver) || 1) + 1 });
      }
      return { ok: true };
    });
  }
};

/* ---------- auth helpers ---------- */

/* Session token = userId.version.expiry.signature  (signed with a secret only this script knows) */
function makeToken_(user) {
  var body = user.id + '.' + (Number(user.ver) || 1) + '.' + Math.floor(Date.now() / 1000 + CONFIG.SESSION_DAYS * 86400).toString(36);
  return body + '.' + sign_(body);
}

function auth_(b) {
  var parts = String(b.token || '').split('.');
  if (parts.length !== 4) throw new UserError('Please sign in.');
  var body = parts.slice(0, 3).join('.');
  if (sign_(body) !== parts[3]) throw new UserError('Please sign in.');
  if (parseInt(parts[2], 36) * 1000 < Date.now()) throw new UserError('Your session has ended. Please sign in again.');
  var user = findRow_('Users', 'id', parts[0]);
  if (!user || user.status === 'blocked' || String(Number(user.ver) || 1) !== parts[1]) throw new UserError('Please sign in again.');
  return user;
}

function sign_(s) {
  var bytes = Utilities.computeHmacSha256Signature(s, secret_('SECRET'));
  return Utilities.base64EncodeWebSafe(bytes).replace(/=+$/, '').slice(0, 32);
}

function secret_(name) {
  var p = PropertiesService.getScriptProperties();
  var v = p.getProperty(name);
  if (!v) { v = Utilities.getUuid() + Utilities.getUuid(); p.setProperty(name, v); }
  return v;
}

function admin_(b) {
  var user = auth_(b);
  if (user.role !== 'admin' || !isOwner_(user.email)) throw new UserError('Admins only.');
  return user;
}

function isOwner_(email) {
  var owner = String(Session.getEffectiveUser().getEmail() || '').toLowerCase();
  return !!owner && owner === String(email).toLowerCase();
}

function publicUser_(u) {
  return { id: u.id, email: u.email, role: u.role, name: u.name, company: u.company, country: u.country, phone: u.phone };
}

function notifyAdmin_(subject, body) {
  var owner = Session.getEffectiveUser().getEmail();
  if (!owner) return;
  try {
    MailApp.sendEmail({ to: owner, subject: '[Cauce] ' + subject, body: body + '\n\nAdmin page: ' + CONFIG.SITE_URL + 'admin.html', name: 'Cauce Partners site' });
  } catch (err) { console.warn('notify failed', err); }
}

/* ---------- validation ---------- */

function UserError(message) { this.message = message; }
UserError.prototype = Object.create(Error.prototype);

function cleanEmail_(v) {
  var e = String(v || '').trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e) || e.length > 200) throw new UserError('Enter a valid email address.');
  return e;
}

function text_(v, max, required, label) {
  var s = String(v == null ? '' : v).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').trim();
  if (/^[=+\-@]/.test(s)) s = "'" + s; // stop spreadsheet formulas
  if (required && !s) throw new UserError('Please enter ' + label + '.');
  if (s.length > max) throw new UserError('That text is too long (' + max + ' characters max).');
  return s;
}

function oneOf_(v, allowed, fallback) {
  return allowed.indexOf(v) !== -1 ? v : fallback;
}

function list_(v, allowed) {
  var arr = Array.isArray(v) ? v : String(v || '').split(',');
  return allowed.filter(function (a) { return arr.indexOf(a) !== -1; });
}

function split_(s) { return String(s || '').split(',').filter(String); }

/** Removes emails, phone numbers and links so buyers can't bypass the introduction. */
function scrub_(s) {
  return s
    .replace(/[^\s@]+@[^\s@]+\.[^\s@]+/g, '[removed]')
    .replace(/\b(?:https?:\/\/|www\.)\S+/gi, '[removed]')
    .replace(/\b[\w-]+\.(?:com|net|org|io|co|cl|pe|gt|sv|py|gy|lat|info|biz)(?:\/\S*)?\b/gi, '[removed]')
    .replace(/\+?\d[\d\s().-]{7,}\d/g, '[removed]');
}

/* ---------- sheet helpers ---------- */

function sheet_(name) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sh = ss.getSheetByName(name);
  if (!sh) {
    sh = ss.insertSheet(name);
    sh.getRange(1, 1, 1, TABS[name].length).setValues([TABS[name]]).setFontWeight('bold');
    sh.setFrozenRows(1);
  }
  return sh;
}

function rows_(name) {
  var sh = sheet_(name);
  var n = sh.getLastRow();
  if (n < 2) return [];
  var cols = TABS[name];
  return sh.getRange(2, 1, n - 1, cols.length).getValues().map(function (r) {
    var o = {};
    cols.forEach(function (c, i) { o[c] = r[i] instanceof Date ? r[i].toISOString() : String(r[i]); });
    return o;
  });
}

function findRow_(name, col, value) {
  var all = rows_(name);
  for (var i = 0; i < all.length; i++) if (all[i][col] === String(value)) return all[i];
  return null;
}

function append_(name, obj) {
  sheet_(name).appendRow(TABS[name].map(function (c) { return obj[c] == null ? '' : obj[c]; }));
}

function updateRow_(name, col, value, patch) {
  var sh = sheet_(name);
  var cols = TABS[name];
  var all = rows_(name);
  for (var i = 0; i < all.length; i++) {
    if (all[i][col] === String(value)) {
      Object.keys(patch).forEach(function (k) {
        var c = cols.indexOf(k);
        if (c !== -1) sh.getRange(i + 2, c + 1).setValue(patch[k]);
      });
      return true;
    }
  }
  return false;
}

function withLock_(fn) {
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try { return fn(); } finally { lock.releaseLock(); }
}

/* ---------- small utilities ---------- */

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

function hash_(s) {
  var salt = secret_('SALT');
  var bytes = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, salt + '|' + s, Utilities.Charset.UTF_8);
  return bytes.map(function (x) { return ('0' + (x & 255).toString(16)).slice(-2); }).join('');
}

function secureRandom_() {
  var hex = Utilities.getUuid().replace(/-/g, '').slice(0, 12);
  return parseInt(hex, 16) / Math.pow(16, 12);
}

function id_(prefix) { return prefix + Utilities.getUuid().replace(/-/g, '').slice(0, 7).toUpperCase(); }

function publicId_() {
  var letters = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  var used = rows_('Profiles').map(function (p) { return p.publicId; });
  for (var i = 0; i < 200; i++) {
    var idv = letters[Math.floor(secureRandom_() * letters.length)] + (10 + Math.floor(secureRandom_() * 90));
    if (used.indexOf(idv) === -1) return idv;
  }
  return id_('S');
}

/** Short but readable timestamp, e.g. 2026-12-13 16:40 (UTC). */
function now_() { return new Date().toISOString().slice(0, 16).replace('T', ' '); }
