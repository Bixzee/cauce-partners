(function () {
const ALL = ['Chile', 'Peru', 'Guatemala', 'El Salvador', 'Paraguay', 'Guyana'];
    const CATS = [
      ['all', 'All services'], ['water', 'Drinking water'], ['treat', 'Treatment and desalination'],
      ['test', 'Testing and monitoring'], ['rural', 'Rural filtration'], ['parts', 'Equipment and maintenance'], ['site', 'Safety and site services']
    ];
    const LIST = [
      { cat: 'water', name: 'Purified water delivery operators', desc: 'Five-gallon jug delivery for homes, offices, camps and worksites, on a schedule.', where: ['Chile', 'Peru', 'Guatemala', 'El Salvador'] },
      { cat: 'water', name: 'Refill station equipment', desc: 'Complete purification and jug-filling setups for neighborhood water businesses.', where: ALL },
      { cat: 'treat', name: 'Reverse-osmosis and filtration systems', desc: 'Treatment systems sized for buildings, plants and small communities, with installation.', where: ALL },
      { cat: 'treat', name: 'Seawater desalination engineering', desc: 'Design, construction and operation support for coastal desalination projects.', where: ['Chile', 'Peru'] },
      { cat: 'treat', name: 'Wastewater recycling', desc: 'Systems that treat and reuse process water at mines, plants and farms.', where: ['Chile', 'Peru', 'Paraguay'] },
      { cat: 'test', name: 'Accredited water testing labs', desc: 'Regular sampling and lab analysis with documented results for regulators.', where: ['Chile', 'Peru', 'Guatemala', 'El Salvador'] },
      { cat: 'test', name: 'Online water monitoring', desc: 'Sensors and dashboards that track water quality and flow in real time.', where: ['Chile', 'Peru'] },
      { cat: 'rural', name: 'Household gravity filters', desc: 'Filters that need no electricity, with replacement cartridges and local service.', where: ['Peru', 'Guatemala', 'El Salvador', 'Paraguay', 'Guyana'] },
      { cat: 'parts', name: 'Pumps, membranes and spare parts', desc: 'Replacement parts for water systems, delivered on a schedule or on demand.', where: ALL },
      { cat: 'parts', name: 'Field maintenance technicians', desc: 'Preventive maintenance contracts and emergency repairs for water systems.', where: ['Chile', 'Peru', 'Guatemala'] },
      { cat: 'site', name: 'Safety equipment distributors', desc: 'Helmets, gloves, respirators, boots and other protective equipment in volume.', where: ['Chile', 'Peru', 'Guyana'] },
      { cat: 'site', name: 'Industrial cleaning services', desc: 'Scheduled cleaning for plants, tanks and worksites.', where: ['Chile', 'Peru'] },
      { cat: 'site', name: 'Camp catering and laundry', desc: 'Food, laundry and housekeeping for remote camps and large worksites.', where: ['Chile', 'Peru', 'Guyana'] }
    ];
      var state = { cat: 'all', country: 'all' };
  var catLabel = {}; CATS.forEach(function (c) { catLabel[c[0]] = c[1]; });
  function pill(on) {
    return 'border-radius: 999px; padding: 11px 18px; font-size: 15px; font-weight: 500; min-height: 44px; ' +
      (on ? 'background: #0B5563; color: #FFFFFF; border: 1px solid #0B5563' : 'background: #FFFFFF; color: #12232B; border: 1px solid #C5D1CE');
  }
  function el(tag, attrs, text) { var e = document.createElement(tag); for (var k in attrs) e.setAttribute(k, attrs[k]); if (text != null) e.textContent = text; return e; }
  function buttons(box, items, key) {
    box.innerHTML = '';
    items.forEach(function (it) {
      var on = state[key] === it[0];
      var b = el('button', { type: 'button', 'aria-pressed': String(on), style: pill(on) }, it[1]);
      b.addEventListener('click', function () { state[key] = it[0]; render(); });
      box.appendChild(b);
    });
  }
  function render() {
    buttons(document.getElementById('cat-filters'), CATS, 'cat');
    buttons(document.getElementById('country-filters'), [['all', 'All countries']].concat(ALL.map(function (c) { return [c, c]; })), 'country');
    var shown = LIST.filter(function (s) { return (state.cat === 'all' || s.cat === state.cat) && (state.country === 'all' || s.where.indexOf(state.country) !== -1); });
    var box = document.getElementById('results'); box.innerHTML = '';
    shown.forEach(function (s) {
      var a = el('article', { style: 'flex: 1 1 340px; min-width: 0; background: #FFFFFF; border-radius: 14px; padding: 26px; border-top: 4px solid #0B5563; display: flex; flex-direction: column; gap: 10px' });
      a.appendChild(el('p', { style: 'margin: 0; font-size: 13px; font-weight: 600; letter-spacing: 0.04em; text-transform: uppercase; color: #0B5563' }, catLabel[s.cat]));
      a.appendChild(el('h3', { style: 'margin: 0; font-size: 20px' }, s.name));
      a.appendChild(el('p', { style: 'margin: 0; color: #3D5058' }, s.desc));
      var w = el('p', { style: 'margin: 0; font-size: 14px; color: #3D5058' });
      w.appendChild(el('strong', { style: 'color: #12232B' }, 'Available in: '));
      w.appendChild(document.createTextNode(s.where.length === ALL.length ? 'All our markets' : s.where.join(', ')));
      a.appendChild(w);
      a.appendChild(el('a', { href: 'contact.html', style: 'margin-top: auto; padding-top: 8px; font-weight: 600' }, 'Request introductions \u2192'));
      box.appendChild(a);
    });
    document.getElementById('empty').hidden = shown.length !== 0;
    document.getElementById('count').textContent = shown.length === 1 ? 'Showing 1 supplier type' : 'Showing ' + shown.length + ' supplier types';
  }
  document.getElementById('reset').addEventListener('click', function () { state.cat = 'all'; state.country = 'all'; render(); });
  render();
})();
