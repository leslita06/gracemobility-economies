(function () {
  'use strict';
  var K = '#111111', G = '#00B386', G3 = '#008F6B', MUT = '#6B7280', LINE = '#EEEEEE', GL = '#7FD9C2', KL = '#9CA3AF';
  var REF = { super: 905, gasoil: 725, domicile: 86.92, depot: 123.23, borne: 250 };
  var PROFILS = {
    vtc:         { nb: 1, jours: 26, km: 200, carbu: 'super', conso: 8,   recharge: 'domicile', consoE: 14, entE: 9,  entV: 3 },
    particulier: { nb: 1, jours: 30, km: 45,  carbu: 'super', conso: 7,   recharge: 'domicile', consoE: 14, entE: 9,  entV: 3 },
    flotte:      { nb: 8, jours: 26, km: 140, carbu: 'super', conso: 7.5, recharge: 'domicile', consoE: 14, entE: 10, entV: 3 }
  };
  var FIN = { prix: 14900000, apport: 20, duree: 36, taux: 12 };
  var CAS = {
    kouadio: { profil: 'vtc', nom: 'M. Serge Kouadio', lieu: 'chauffeur VTC à Yopougon', creneau: 0 },
    lagune:  { profil: 'flotte', nom: 'Lagune Express Livraison', lieu: 'livraison, Marcory', creneau: 3 },
    perso:   { profil: 'particulier', nom: 'Votre situation', lieu: '', creneau: 1 }
  };
  var CRENEAUX = ['Samedi 12 décembre 2026 · 10 h', 'Samedi 12 décembre 2026 · 14 h', 'Lundi 14 décembre 2026 · 10 h',
    'Mardi 15 décembre 2026 · 10 h', 'Mercredi 16 décembre 2026 · 15 h', 'Samedi 19 décembre 2026 · 10 h'];

  var $ = function (id) { return document.getElementById(id); };
  var S = {}, cas = 'kouadio', charts = {};

  function r100(n) { return Math.round(n / 100) * 100; }
  var nf = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 });
  var nf1 = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 2 });
  function f(n) { return nf.format(r100(n)) + '\u00a0FCFA'; }
  function fs(n) { return nf.format(r100(n)); }
  function ft(n) { return nf.format(r100(n)) + '<span class="u">\u00a0FCFA</span>'; }
  function fk(n) { return nf.format(r100(n)) + '<small>FCFA</small>'; }
  function ax(v) {
    var a = Math.abs(v);
    if (a >= 1e6) return nf1.format(Math.round(v / 1e5) / 10) + '\u00a0M';
    if (a >= 1e3) return nf.format(Math.round(v / 1e3)) + '\u00a0k';
    return nf.format(v);
  }
  function tarifRef() {
    if (S.recharge === 'borne') return REF.borne;
    return S.profil === 'flotte' ? REF.depot : REF.domicile;
  }
  function pmt(capital, tauxAn, n) {
    var i = tauxAn / 100 / 12;
    if (!i) return capital / n;
    return capital * i / (1 - Math.pow(1 + i, -n));
  }

  function load(c) {
    cas = c;
    var p = CAS[c].profil;
    S = Object.assign({ profil: p }, PROFILS[p], FIN);
    S.litre = REF[S.carbu];
    S.kwh = tarifRef();
    toForm();
    document.querySelectorAll('.case').forEach(function (b) { b.classList.toggle('on', b.dataset.cas === c); });
    try { history.replaceState(null, '', c === 'kouadio' ? location.pathname : '?cas=' + c); } catch (e) { /* rien */ }
    compute();
  }

  function setSeg(id, v) {
    document.querySelectorAll('#' + id + ' button').forEach(function (b) { b.classList.toggle('on', b.dataset.v === v); });
  }
  function toForm() {
    setSeg('profil', S.profil); setSeg('carbu', S.carbu); setSeg('recharge', S.recharge);
    ['nb', 'jours', 'km', 'litre', 'conso', 'kwh', 'consoE', 'entE', 'entV', 'prix', 'apport', 'duree', 'taux'].forEach(function (k) { $(k).value = S[k]; });
    $('recharge').querySelector('[data-v=domicile]').textContent = S.profil === 'flotte' ? 'Au dépôt' : 'À domicile';
  }
  function num(id, min, max) {
    var v = parseFloat(String($(id).value).replace(',', '.'));
    if (!isFinite(v)) return S[id];
    return Math.min(max, Math.max(min, v));
  }
  function fromForm() {
    S.nb = Math.round(num('nb', 1, 500)); S.jours = Math.round(num('jours', 1, 31)); S.km = num('km', 0, 1000);
    S.litre = num('litre', 0, 5000); S.conso = num('conso', 0, 40); S.kwh = num('kwh', 0, 2000); S.consoE = num('consoE', 0, 40);
    S.entE = num('entE', 0, 200); S.entV = num('entV', 0, 200);
    S.prix = num('prix', 0, 1e9); S.apport = num('apport', 0, 100); S.duree = Math.round(num('duree', 1, 120)); S.taux = num('taux', 0, 50);
  }

  function calc(km, litre) {
    var kmM = km * S.jours;
    var carb = kmM * S.conso / 100 * litre, elec = kmM * S.consoE / 100 * S.kwh;
    var eE = kmM * S.entE, eV = kmM * S.entV;
    return { kmM: kmM, carb: carb, elec: elec, eE: eE, eV: eV, ess: carb + eE, el: elec + eV, eco: carb + eE - elec - eV };
  }

  function compute() {
    var n = S.nb, u = calc(S.km, S.litre);
    var mensU = pmt(S.prix * (1 - S.apport / 100), S.taux, S.duree), mens = mensU * n;
    var eco = u.eco * n, couv = mens > 0 ? eco / mens : 0;

    $('kmOut').textContent = nf.format(S.km) + ' km';
    $('km').style.setProperty('--p', ((S.km - 10) / 390 * 100) + '%');
    $('litreHint').innerHTML = (S.litre === REF[S.carbu] ? '<span class="st st-o">Officiel</span>' : '<span class="st st-h">Saisi</span>') +
      'Prix maximal décembre 2026 : ' + (S.carbu === 'super' ? 'Super 905' : 'Gasoil 725') + ' FCFA/L.';
    var ref = tarifRef(), lib = S.recharge === 'borne' ? 'borne publique' : (S.profil === 'flotte' ? 'professionnel général CIE' : 'domestique général CIE');
    $('kwhHint').innerHTML = (Math.abs(S.kwh - ref) < 0.005 ? (S.recharge === 'borne' ? '<span class="st st-h">Hypothèse</span>' : '<span class="st st-o">Officiel</span>') : '<span class="st st-h">Saisi</span>') +
      'Référence ' + lib + ' : ' + nf1.format(ref) + ' FCFA/kWh. Bingo Plus : 14 kWh/100 km (hypothèse).';

    var c = CAS[cas];
    var who = '<b>' + c.nom + '</b>' + (c.lieu ? ' · ' + c.lieu : '') + ' · ' + nf.format(u.kmM) + ' km par mois' + (n > 1 ? ' et par véhicule · ' + n + ' véhicules' : '');
    $('who').innerHTML = who;

    $('kMois').innerHTML = fk(eco);
    $('kMoisS').textContent = n > 1 ? 'soit ' + f(u.eco) + ' par véhicule' : 'carburant et entretien compris';
    $('kAn').innerHTML = fk(eco * 12);
    $('kAnS').textContent = nf.format(u.kmM * 12 * n) + ' km par an';
    $('k36').innerHTML = fk(eco * 36);
    $('kCouv').innerHTML = nf.format(Math.round(couv * 100)) + '<small>%</small>';
    $('kCouvS').textContent = 'de ' + f(mens) + ' par mois';

    $('tagMois').textContent = n > 1 ? n + ' véhicules' : nf.format(u.kmM) + ' km';
    var rows = [
      ['Énergie', S.carbu === 'super' ? 'Super ' + nf1.format(S.conso) + ' L/100 km' : 'Gasoil ' + nf1.format(S.conso) + ' L/100 km', u.carb, u.elec, nf1.format(S.consoE) + ' kWh/100 km'],
      ['Entretien', nf1.format(S.entE) + ' contre ' + nf1.format(S.entV) + ' FCFA/km', u.eE, u.eV]
    ];
    var h = rows.map(function (r) {
      return '<tr><td>' + r[0] + '<small>' + r[1] + '</small></td><td>' + ft(r[2] * n) + '</td><td>' + ft(r[3] * n) + '</td><td class="g">−' + ft((r[2] - r[3]) * n) + '</td></tr>';
    }).join('');
    h += '<tr><td>Coût au kilomètre</td><td>' + nf.format(Math.round(u.ess / Math.max(u.kmM, 1))) + '<span class="u">\u00a0FCFA</span></td><td>' + nf.format(Math.round(u.el / Math.max(u.kmM, 1))) + '<span class="u">\u00a0FCFA</span></td><td class="g">−' + nf.format(Math.round(u.eco / Math.max(u.kmM, 1))) + '<span class="u">\u00a0FCFA</span></td></tr>';
    h += '<tr class="tot"><td>Total du mois</td><td>' + ft(u.ess * n) + '</td><td>' + ft(u.el * n) + '</td><td class="g">−' + ft(eco) + '</td></tr>';
    $('tCmp').innerHTML = h;

    var flot = n > 1 ? ' pour vos ' + n + ' véhicules' : '';
    if (couv >= 1) {
      $('mensPhrase').innerHTML = 'Les économies de carburant et d\'entretien paient entièrement la mensualité' + flot + ', et il reste <b>' + f(eco - mens) + '</b> par mois.';
      $('mResteL').textContent = 'Il vous reste';
      $('mReste').textContent = '+' + f(eco - mens);
      $('mReste').style.color = G3;
    } else {
      $('mensPhrase').innerHTML = 'Les économies couvrent <b>' + nf.format(Math.round(couv * 100)) + '&nbsp;%</b> de la mensualité' + flot + ' : le passage à l\'électrique vous demande <b>' + f(mens - eco) + '</b> de plus par mois, sans compter ce que vous coûte déjà votre véhicule actuel.';
      $('mResteL').textContent = 'Effort net par mois';
      $('mReste').textContent = f(mens - eco);
      $('mReste').style.color = K;
    }
    $('mMens').textContent = f(mens) + (n > 1 ? '' : '');
    $('mEco').textContent = f(eco);
    var mx = Math.max(eco, mens) || 1;
    $('mensBar').style.width = Math.min(100, eco / mx * 100) + '%';
    $('mensMark').style.left = 'calc(' + Math.min(100, mens / mx * 100) + '% - 1px)';

    draw(u, n, mensU);
    recap();
  }

  function base() {
    Chart.defaults.font.family = 'Poppins, system-ui, sans-serif';
    Chart.defaults.font.size = 12;
    Chart.defaults.color = MUT;
    Chart.defaults.animation.duration = 350;
    Chart.defaults.plugins.legend.labels.boxWidth = 10;
    Chart.defaults.plugins.legend.labels.boxHeight = 10;
    Chart.defaults.plugins.legend.labels.useBorderRadius = true;
    Chart.defaults.plugins.legend.labels.borderRadius = 3;
    Chart.defaults.plugins.tooltip.backgroundColor = K;
    Chart.defaults.plugins.tooltip.padding = 10;
    Chart.defaults.plugins.tooltip.cornerRadius = 8;
    Chart.defaults.maintainAspectRatio = false;
  }
  var yF = { grid: { color: LINE }, border: { display: false }, ticks: { callback: function (v) { return ax(v); } } };
  var xF = { grid: { display: false }, border: { color: '#E5E5E5' } };
  function tip(ctx) { return ' ' + ctx.dataset.label + ' : ' + f(ctx.parsed.y != null && ctx.chart.options.indexAxis !== 'y' ? ctx.parsed.y : ctx.parsed.x); }

  function leg(items) {
    return { position: 'bottom', labels: { generateLabels: function () {
      return items.map(function (it) { return { text: it[0], fillStyle: it[1], strokeStyle: it[2] || it[1], lineWidth: it[2] ? 1 : 0, borderRadius: 3, lineDash: it[3] || [] }; });
    } } };
  }
  function mk(id, cfg) {
    if (charts[id]) { charts[id].data = cfg.data; charts[id].options = cfg.options; charts[id].update(); return; }
    charts[id] = new Chart($(id), cfg);
  }

  function draw(u, n, mensU) {
    var mobile = window.innerWidth < 720;
    // 1. coût mensuel empilé
    mk('c1', {
      type: 'bar',
      data: { labels: ['Essence', 'Bingo Plus'], datasets: [
        { label: 'Énergie', data: [u.carb * n, u.elec * n], backgroundColor: [K, G], borderRadius: 6, maxBarThickness: 90 },
        { label: 'Entretien', data: [u.eE * n, u.eV * n], backgroundColor: [KL, GL], borderRadius: 6, maxBarThickness: 90 }
      ] },
      options: { scales: { x: Object.assign({ stacked: true }, xF), y: Object.assign({ stacked: true, beginAtZero: true }, yF) },
        plugins: { legend: { position: 'bottom', labels: { generateLabels: function () { return [
          { text: 'Énergie', fillStyle: K, strokeStyle: K, lineWidth: 0, borderRadius: 3 }, { text: 'Entretien', fillStyle: KL, strokeStyle: KL, lineWidth: 0, borderRadius: 3 }]; } } },
          tooltip: { callbacks: { label: tip, footer: function (it) { var t = 0; it[0].chart.data.datasets.forEach(function (d) { t += d.data[it[0].dataIndex]; }); return 'Total : ' + f(t); } } } } }
    });
    // 2. cumul 36 mois
    var L = [], ce = [], cv = [];
    for (var m = 0; m <= 36; m++) { L.push(m === 0 ? '0' : String(m)); ce.push(u.ess * n * m); cv.push(u.el * n * m); }
    mk('c2', {
      type: 'line',
      data: { labels: L, datasets: [
        { label: 'Essence', data: ce, borderColor: K, backgroundColor: 'rgba(17,17,17,.05)', fill: '+1', pointRadius: 0, borderWidth: 2.5, tension: 0 },
        { label: 'Bingo Plus', data: cv, borderColor: G, backgroundColor: 'rgba(0,179,134,.08)', fill: 'origin', pointRadius: 0, borderWidth: 2.5, tension: 0 }
      ] },
      options: { interaction: { mode: 'index', intersect: false },
        scales: { x: Object.assign({ title: { display: true, text: 'mois' }, ticks: { maxTicksLimit: mobile ? 7 : 13, autoSkip: true, maxRotation: 0 } }, xF), y: Object.assign({ beginAtZero: true }, yF) },
        plugins: { legend: leg([['Essence', K], ['Bingo Plus', G]]), tooltip: { callbacks: { title: function (it) { return 'Mois ' + it[0].label; }, label: tip,
          footer: function (it) { var i = it[0].dataIndex; return 'Économie cumulée : ' + f(ce[i] - cv[i]); } } } } }
    });
    // 3. selon km/jour
    var kms = [], e3 = [], m3 = [];
    for (var k = 50; k <= 350; k += 25) { kms.push(k + ' km'); e3.push(calc(k, S.litre).eco); m3.push(mensU); }
    var perKm = calc(1, S.litre).eco;
    mk('c3', {
      type: 'bar',
      data: { labels: kms, datasets: [
        { type: 'line', label: 'Mensualité', data: m3, borderColor: K, borderDash: [6, 5], borderWidth: 2, pointRadius: 0, order: 0 },
        { label: 'Économie par mois', data: e3, backgroundColor: kms.map(function (l) { return parseInt(l, 10) === Math.round(S.km / 25) * 25 ? G : '#BDEBDD'; }), borderRadius: 6, order: 1 }
      ] },
      options: { scales: { x: Object.assign({ title: { display: true, text: 'kilomètres par jour' }, ticks: { maxRotation: 0, autoSkip: true, maxTicksLimit: mobile ? 5 : 13, callback: function (v, i) { return kms[i].replace(' km', ''); } } }, xF), y: Object.assign({ beginAtZero: true }, yF) },
        plugins: { legend: leg([['Économie par mois', G], ['Mensualité', '#fff', K]]), tooltip: { callbacks: { label: tip } } } }
    });
    var seuil = perKm > 0 ? Math.ceil(mensU / perKm) : null;
    $('c3n').textContent = seuil ? 'À ' + S.jours + ' jours par mois, l\'économie égale la mensualité à partir de ' + nf.format(seuil) + ' km par jour.' : '';
    // 4. selon prix du litre
    var px = [], e4 = [];
    for (var p = 705; p <= 1105; p += 50) { px.push(p); e4.push(calc(S.km, p).eco); }
    mk('c4', {
      type: 'line',
      data: { labels: px.map(function (v) { return nf.format(v); }), datasets: [
        { label: 'Économie par mois', data: e4, borderColor: G, backgroundColor: 'rgba(0,179,134,.1)', fill: 'origin', borderWidth: 2.5, tension: 0,
          pointRadius: px.map(function (v) { return v === S.litre ? 6 : 3; }), pointBackgroundColor: px.map(function (v) { return v === S.litre ? K : G; }), pointBorderWidth: 0 },
        { label: 'Mensualité', data: px.map(function () { return mensU; }), borderColor: K, borderDash: [6, 5], borderWidth: 2, pointRadius: 0 }
      ] },
      options: { interaction: { mode: 'index', intersect: false },
        scales: { x: Object.assign({ title: { display: true, text: 'prix du litre (FCFA)' }, ticks: { maxRotation: 0, autoSkip: true, maxTicksLimit: mobile ? 5 : 9 } }, xF), y: Object.assign({ beginAtZero: true }, yF) },
        plugins: { legend: leg([['Économie par mois', G], ['Mensualité', '#fff', K]]), tooltip: { callbacks: { title: function (it) { return 'Litre à ' + it[0].label + ' FCFA'; }, label: tip } } } }
    });
    var d50 = calc(S.km, S.litre + 50).eco - u.eco;
    $('c4n').textContent = 'Chaque hausse de 50 FCFA du litre ajoute ' + f(d50) + ' d\'économie par mois et par véhicule.';
    // 5. où part l'argent sur 36 mois
    var nm = 36;
    mk('c5', {
      type: 'bar',
      data: { labels: ['Essence', 'Bingo Plus'], datasets: [
        { label: 'Énergie', data: [u.carb * n * nm, u.elec * n * nm], backgroundColor: [K, G], borderRadius: 4 },
        { label: 'Entretien', data: [u.eE * n * nm, u.eV * n * nm], backgroundColor: [KL, GL], borderRadius: 4 },
        { label: 'Mensualités', data: [0, mensU * n * Math.min(nm, S.duree)], backgroundColor: ['#E5E5E5', '#D1FAE9'], borderColor: ['#E5E5E5', G], borderWidth: { top: 0, bottom: 0, left: 0, right: 0 }, borderRadius: 4 }
      ] },
      options: { indexAxis: 'y', scales: { x: Object.assign({ stacked: true, beginAtZero: true }, yF, { grid: { color: LINE } }), y: Object.assign({ stacked: true }, xF) },
        plugins: { legend: { position: 'bottom', labels: { generateLabels: function () { return [
          { text: 'Énergie', fillStyle: K, strokeStyle: K, lineWidth: 0, borderRadius: 3 }, { text: 'Entretien', fillStyle: KL, strokeStyle: KL, lineWidth: 0, borderRadius: 3 },
          { text: 'Mensualités (hors apport)', fillStyle: '#D1FAE9', strokeStyle: G, lineWidth: 1, borderRadius: 3 }]; } } },
          tooltip: { filter: function (it) { return it.parsed.x > 0; }, callbacks: { label: tip, footer: function (it) { var t = 0; it[0].chart.data.datasets.forEach(function (d) { t += d.data[it[0].dataIndex]; }); return 'Total 36 mois : ' + f(t); } } } } }
    });
  }

  // Réservation d'essai
  function recap() {
    var u = calc(S.km, S.litre);
    $('eRecap').innerHTML = 'Votre estimation : <b>' + f(u.eco * S.nb) + '</b> d\'économie par mois' + (S.nb > 1 ? ' pour ' + S.nb + ' véhicules' : '') + ', soit <b>' + f(u.eco * S.nb * 36) + '</b> sur 36 mois.';
  }
  function openModal() {
    $('mForm').hidden = false; $('mDone').hidden = true;
    var c = CAS[cas];
    $('eNom').value = cas === 'perso' ? '' : c.nom;
    $('eCreneau').value = String(c.creneau);
    recap();
    $('modal').hidden = false;
    setTimeout(function () { (cas === 'perso' ? $('eNom') : $('eTel')).focus(); }, 30);
  }
  function closeModal() { $('modal').hidden = true; }

  function init() {
    base();
    $('eCreneau').innerHTML = CRENEAUX.map(function (t, i) { return '<option value="' + i + '">' + t + '</option>'; }).join('');
    document.querySelectorAll('.case').forEach(function (b) { b.addEventListener('click', function () { load(b.dataset.cas); }); });
    document.querySelectorAll('#profil button').forEach(function (b) {
      b.addEventListener('click', function () {
        var p = b.dataset.v; cas = p === 'vtc' ? 'kouadio' : p === 'flotte' ? 'lagune' : 'perso';
        if (CAS[cas].profil !== p) cas = 'perso';
        load(cas);
      });
    });
    document.querySelectorAll('#carbu button').forEach(function (b) {
      b.addEventListener('click', function () { fromForm(); S.carbu = b.dataset.v; S.litre = REF[S.carbu]; toForm(); compute(); });
    });
    document.querySelectorAll('#recharge button').forEach(function (b) {
      b.addEventListener('click', function () { fromForm(); S.recharge = b.dataset.v; S.kwh = tarifRef(); toForm(); compute(); });
    });
    document.querySelectorAll('#saisie input').forEach(function (i) {
      i.addEventListener('input', function () { fromForm(); compute(); });
      i.addEventListener('change', function () { fromForm(); toForm(); compute(); });
    });
    $('reset').addEventListener('click', function () { load(cas); });
    document.querySelectorAll('[data-essai]').forEach(function (b) { b.addEventListener('click', openModal); });
    document.querySelectorAll('[data-close]').forEach(function (b) { b.addEventListener('click', closeModal); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeModal(); });
    $('eOk').addEventListener('click', function () {
      var nom = $('eNom').value.trim();
      if (!nom) { $('eNom').focus(); $('eNom').style.borderColor = '#DC2626'; return; }
      $('eNom').style.borderColor = '';
      var tel = $('eTel').value.trim();
      $('eDone').innerHTML = '<b>' + nom.replace(/</g, '&lt;') + '</b>' + (tel ? ' · ' + tel.replace(/</g, '&lt;') : '') + '<br>' + CRENEAUX[+$('eCreneau').value] + ', showroom de Cocody ENA.<br><br>' +
        $('eRecap').innerHTML + '<br>Présentez ce récapitulatif à l\'accueil du showroom : votre conseiller reprendra votre calcul avec vous pendant l\'essai.';
      $('mForm').hidden = true; $('mDone').hidden = false;
    });
    var q = new URLSearchParams(location.search).get('cas');
    load(CAS[q] ? q : 'kouadio');
    var t; window.addEventListener('resize', function () { clearTimeout(t); t = setTimeout(compute, 200); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
