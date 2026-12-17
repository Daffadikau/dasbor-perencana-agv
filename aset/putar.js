/* Dasbor T3 — pemutar ulang episode (cicilan 2). Menggambar ulang pose robot dan agen dari data/episode/*.js
   (dibangkitkan alat/mk_data_episode.py). Tanpa pustaka luar, tanpa fetch: data episode dimuat dengan tag <script>.
   Tidak menampilkan angka metrik apa pun; satu-satunya angka yang ditulis ke halaman adalah waktu simulasi.
   Kanvas tidak memuat teks (pemeriksa mekanis memastikan tidak ada pemanggilan teks kanvas). */
(function () {
  'use strict';
  var PETA = window.PETA_GUDANG, INDEKS = window.EPISODE_INDEKS;
  var de = document.documentElement;
  function galat(pesan) {
    de.setAttribute('data-putar-galat', pesan);
    var k = document.getElementById('keterangan-ep');
    if (k) { k.textContent = pesan; k.className = 'keterangan-ep galat-muat'; }
  }
  if (!PETA || !INDEKS) { galat('Data peta/indeks tidak termuat: jalankan alat/mk_data_episode.py.'); return; }

  var LENGAN = ['v5min-holo', 'v6-holo'];
  var JUDUL = { 'v5min-holo': 'Rancangan awal (v5-minimal)', 'v6-holo': 'Rancangan akhir (v6)' };
  var KET = {
    'uji_kering': 'Episode uji kering: kerumunan replay dari dataset uji kering, episode penuh. Hanya gerakan yang diperlihatkan; arah dan besar selisih antar-rancangan berbeda dari seed ke seed, jadi satu episode tidak mewakili efek apa pun.',
    'uji_kering_video': 'Episode uji kering yang juga dipakai video ilustrasi (dipilih dengan skor simetris yang dicap sebelum metrik dibaca). Hanya gerakan yang diperlihatkan; satu episode tidak mewakili efek apa pun.',
    'demo_A': 'Skenario buatan: pekerja menyeberang tegak lurus di persimpangan. Rancangan akhir praktis tidak menghindar menyamping; ia berhenti aman oleh penyaring ICS lalu melanjutkan rute. Rancangan awal, yang lintasannya berbeda, sempat bergerak menyamping beberapa langkah.',
    'demo_B': 'Skenario buatan: forklift datang berlawanan arah. Rancangan akhir berhenti aman; forklift yang tidak bereaksi kemudian menembus robot yang sudah diam (kontak pasif, artefak replay). Rancangan awal tertahan di simpul dan tidak sampai ke persimpangan, jadi kedua panel tidak menghadapi situasi yang setara.',
    'demo_C': 'Skenario buatan: pekerja berpapasan dengan robot di lorong sempit. Kedua rancangan berhenti aman; pekerja yang tidak bereaksi menembus robot yang sudah diam (kontak pasif).',
    'demo_nominal': 'Jalan nominal: semua agen diparkir di luar gudang, robot menjalani rute yang sama tanpa agen (penentu waktu skenario demo). Perhatikan bahwa rancangan akhir juga berhenti di sini tanpa agen sama sekali (kunci putar kotak di simpul).'
  };
  var SEED_VIDEO = 's9004';

  // ---------- daftar episode dari indeks ----------
  var EPS = [], EP_LENGAN = {};
  INDEKS.episode.forEach(function (e) {
    var ep = e.kunci.replace(/_(v5min-holo|v6-holo)$/, '');
    if (!EP_LENGAN[ep]) { EP_LENGAN[ep] = {}; EPS.push({ ep: ep, grup: e.grup, label: e.label_ep }); }
    EP_LENGAN[ep][e.lengan] = e;
  });

  var el = {
    pilih: document.getElementById('pilih-episode'), lengan: document.getElementById('pilih-lengan'),
    dua: document.getElementById('dua-panel'), kec: document.getElementById('pilih-kec'),
    putar: document.getElementById('putar'), geser: document.getElementById('geser-waktu'),
    waktu: document.getElementById('waktu'), ket: document.getElementById('keterangan-ep'),
    panggung: document.getElementById('panggung'), meta: document.getElementById('meta-episode'),
    awal: document.getElementById('ke-awal'), mundur: document.getElementById('mundur'), maju: document.getElementById('maju')
  };
  var PANEL = Array.prototype.map.call(document.querySelectorAll('.panel-peta'), function (f) {
    return { fig: f, judul: f.querySelector('.judul-panel'), kanvas: f.querySelector('canvas'),
             gerak: f.querySelector('.lencana.gerak'), ics: f.querySelector('.lencana.ics'), status: '' };
  });

  var og1 = document.createElement('optgroup'); og1.label = 'Episode uji kering (ilustrasi)';
  var og2 = document.createElement('optgroup'); og2.label = 'Skenario demonstrasi buatan';
  EPS.forEach(function (x) {
    var o = document.createElement('option');
    o.value = x.ep;
    o.textContent = x.grup === 'uji_kering' ? x.label + (x.ep === SEED_VIDEO ? ' (uji kering; video)' : ' (uji kering)') : x.label;
    (x.grup === 'uji_kering' ? og1 : og2).appendChild(o);
  });
  el.pilih.appendChild(og1); el.pilih.appendChild(og2);

  // ---------- keadaan ----------
  var q = new URLSearchParams(location.search);
  var sempit = window.matchMedia('(max-width: 700px)');
  var S = {
    ep: EP_LENGAN[q.get('ep')] ? q.get('ep') : SEED_VIDEO,
    lengan: q.get('lengan') === 'v5' ? 'v5min-holo' : 'v6-holo',
    dua: q.has('dua') ? q.get('dua') === '1' : true,
    kec: [0.5, 1, 2, 4].indexOf(parseFloat(q.get('kec'))) >= 0 ? parseFloat(q.get('kec')) : 1,
    t: 0, main: false, data: {}, n: 0, dt: 0.1
  };
  var t_awal = parseFloat(q.get('t'));

  function aktif() {   // lengan yang tampil, urut panel
    return (S.dua && !sempit.matches) ? LENGAN.slice() : [S.lengan];
  }

  function koma(v) { return v.toFixed(1).replace('.', ','); }

  // ---------- muat data episode (tag script, jalan di file://) ----------
  function muat(kunci, cb) {
    window.EPISODE_DATA = window.EPISODE_DATA || {};
    if (window.EPISODE_DATA[kunci]) { cb(window.EPISODE_DATA[kunci]); return; }
    var ent = null;
    INDEKS.episode.forEach(function (e) { if (e.kunci === kunci) ent = e; });
    if (!ent) { galat('Episode ' + kunci + ' tidak ada di indeks.'); return; }
    var s = document.createElement('script');
    s.src = ent.berkas;
    s.onload = function () {
      if (window.EPISODE_DATA[kunci]) cb(window.EPISODE_DATA[kunci]);
      else galat('Berkas ' + ent.berkas + ' termuat tetapi tidak berisi episode ' + kunci + '.');
    };
    s.onerror = function () { galat('Berkas ' + ent.berkas + ' tidak dapat dimuat: jalankan alat/mk_data_episode.py.'); };
    document.body.appendChild(s);
  }

  function pasangEpisode(pertahankanWaktu) {
    var lg = aktif(), sisa = lg.length, hasil = {};
    var tLama = S.t;
    lg.forEach(function (l) {
      var ent = EP_LENGAN[S.ep][l];
      if (!ent) { galat('Episode ' + S.ep + ' tidak punya lengan ' + l + '.'); return; }
      muat(ent.kunci, function (d) {
        hasil[l] = d;
        if (--sisa === 0) {
          S.data = hasil;
          S.n = Math.min.apply(null, lg.map(function (x) { return hasil[x].n; }));
          S.dt = hasil[lg[0]].dt;
          el.geser.max = String(S.n - 1);
          var tMin = S.dt, tMax = S.n * S.dt;
          S.t = pertahankanWaktu ? Math.min(Math.max(tLama, tMin), tMax) : tMin;
          if (!isNaN(t_awal)) { S.t = Math.min(Math.max(t_awal, tMin), tMax); t_awal = NaN; }
          tataPanel();
          gambarSemua(true);
          var m = lg.map(function (x) { return 'data/episode/' + hasil[x].kunci + '.js (md5 sumber ' + hasil[x].sumber.md5.slice(0, 10) + ')'; });
          el.meta.textContent = 'Data: ' + m.join('; ') + '.';
          de.setAttribute('data-episode-dimuat', lg.map(function (x) { return hasil[x].kunci; }).join(','));
          if (S.tunggu) { S.tunggu = false; setelMain(true); }
        }
      });
    });
    var x = null;
    EPS.forEach(function (e) { if (e.ep === S.ep) x = e; });
    var kk = x.grup === 'uji_kering' ? (S.ep === SEED_VIDEO ? 'uji_kering_video' : 'uji_kering') : S.ep;
    el.ket.className = 'keterangan-ep redup';
    el.ket.textContent = KET[kk] || '';
  }

  function tataPanel() {
    var lg = aktif();
    el.panggung.classList.toggle('dua', lg.length === 2);
    PANEL.forEach(function (p, i) {
      p.fig.hidden = i >= lg.length;
      if (i < lg.length) {
        p.lengan = lg[i];
        p.judul.textContent = JUDUL[lg[i]];
        p.kanvas.setAttribute('aria-label', 'Peta gudang dan gerak ' + JUDUL[lg[i]]);
      }
    });
    Array.prototype.forEach.call(el.lengan.querySelectorAll('button'), function (b) {
      b.setAttribute('aria-pressed', b.getAttribute('data-lengan') === S.lengan ? 'true' : 'false');
      b.disabled = lg.length === 2;
    });
    el.dua.checked = S.dua;
    ukurKanvas();
  }

  // ---------- warna dari token CSS (ikut tema terang/gelap) ----------
  var W = {};
  function bacaWarna() {
    var cs = getComputedStyle(de);
    ['peta-latar', 'peta-rak', 'peta-rak-tepi', 'peta-rute', 'peta-simpul', 'peta-stasiun', 'robot', 'robot-tepi', 'pekerja',
     'pekerja-tepi', 'forklift', 'forklift-tepi', 'ics', 'panah'].forEach(function (k) { W[k] = cs.getPropertyValue('--' + k).trim(); });
  }

  // ---------- kanvas ----------
  var B = PETA.batas;   // [x0, x1, y0, y1] meter
  function ukurKanvas() {
    var dpr = window.devicePixelRatio || 1;
    PANEL.forEach(function (p) {
      if (p.fig.hidden) return;
      var w = p.kanvas.clientWidth || 600, h = Math.round(w * (B[3] - B[2]) / (B[1] - B[0]));
      p.kanvas.width = Math.round(w * dpr); p.kanvas.height = Math.round(h * dpr);
      p.skala = w / (B[1] - B[0]) * dpr;
    });
  }

  function interp(a, i0, i1, f, stride, k) { return a[i0 * stride + k] + (a[i1 * stride + k] - a[i0 * stride + k]) * f; }
  function interpSudut(a, b, f) { var d = Math.atan2(Math.sin(b - a), Math.cos(b - a)); return a + d * f; }

  function kotak(c, x, y, th, hl, hw) {
    var co = Math.cos(th), si = Math.sin(th);
    c.beginPath();
    [[-hl, -hw], [hl, -hw], [hl, hw], [-hl, hw]].forEach(function (p, i) {
      var px = x + p[0] * co - p[1] * si, py = y + p[0] * si + p[1] * co;
      if (i) c.lineTo(px, py); else c.moveTo(px, py);
    });
    c.closePath();
  }
  function segitiga(c, x, y, th, r) {
    c.beginPath();
    c.moveTo(x + r * Math.cos(th), y + r * Math.sin(th));
    c.lineTo(x + r * Math.cos(th + 2.45), y + r * Math.sin(th + 2.45));
    c.lineTo(x + r * Math.cos(th - 2.45), y + r * Math.sin(th - 2.45));
    c.closePath();
  }

  function gambarPanel(p, d, fr) {
    var c = p.kanvas.getContext('2d'), s = p.skala, px = 1 / s;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.fillStyle = W['peta-latar']; c.fillRect(0, 0, p.kanvas.width, p.kanvas.height);
    // dunia: x ke kanan, y ke atas
    c.setTransform(s, 0, 0, -s, -B[0] * s, B[3] * s);
    c.lineJoin = 'round';
    // graf rute
    c.strokeStyle = W['peta-rute']; c.lineWidth = 1.3 * px; c.setLineDash([5 * px, 4 * px]);
    c.beginPath();
    PETA.sisi.forEach(function (e) { var u = PETA.simpul[e[0]], v = PETA.simpul[e[1]]; c.moveTo(u[0], u[1]); c.lineTo(v[0], v[1]); });
    c.stroke(); c.setLineDash([]);
    // rak
    c.fillStyle = W['peta-rak']; c.strokeStyle = W['peta-rak-tepi']; c.lineWidth = 1 * px;
    PETA.rak.forEach(function (r) { c.fillRect(r[0] - r[2] / 2, r[1] - r[3] / 2, r[2], r[3]); c.strokeRect(r[0] - r[2] / 2, r[1] - r[3] / 2, r[2], r[3]); });
    // simpul dan stasiun
    Object.keys(PETA.simpul).forEach(function (k) {
      var v = PETA.simpul[k], st = PETA.stasiun.indexOf(k) >= 0;
      c.fillStyle = st ? W['peta-stasiun'] : W['peta-simpul'];
      if (st) c.fillRect(v[0] - 4 * px, v[1] - 4 * px, 8 * px, 8 * px);
      else { c.beginPath(); c.arc(v[0], v[1], 2.5 * px, 0, 2 * Math.PI); c.fill(); }
    });

    var n = d.n, i0 = Math.max(0, Math.min(n - 1, Math.floor(fr))), i1 = Math.min(n - 1, i0 + 1), f = Math.max(0, Math.min(1, fr - i0));
    var R = d.robot, C = 0.01;
    // region conformal (sampel terdekat sebelumnya; dibuat pada siklus langkah itu)
    var kf = d.konformal, ks = kf.d[Math.min(kf.d.length - 1, Math.floor(i0 / kf.tiap))] || [];
    for (var j = 0; j < ks.length; j += 4) {
      var w = d.agen[ks[j]].jenis === 'forklift' ? W.forklift : W.pekerja;
      c.beginPath(); c.arc(ks[j + 1] * C, ks[j + 2] * C, ks[j + 3] * C, 0, 2 * Math.PI);
      c.globalAlpha = 0.06; c.fillStyle = w; c.fill();
      c.globalAlpha = 0.45; c.strokeStyle = w; c.lineWidth = 0.8 * px; c.stroke();
      c.globalAlpha = 0.7; c.beginPath(); c.arc(ks[j + 1] * C, ks[j + 2] * C, 1.6 * px, 0, 2 * Math.PI); c.fillStyle = w; c.fill();
    }
    c.globalAlpha = 1;
    // posisi robot (interpolasi)
    var x = interp(R, i0, i1, f, 3, 0) * C, y = interp(R, i0, i1, f, 3, 1) * C, th = interpSudut(R[i0 * 3 + 2] * C, R[i1 * 3 + 2] * C, f);
    // lintasan
    c.strokeStyle = W.robot; c.lineWidth = 1.6 * px; c.globalAlpha = 0.55;
    c.beginPath(); c.moveTo(R[0] * C, R[1] * C);
    for (var k = 1; k <= i0; k++) c.lineTo(R[k * 3] * C, R[k * 3 + 1] * C);
    c.lineTo(x, y); c.stroke();
    // langkah rem ICS pada lintasan
    c.globalAlpha = 0.7; c.fillStyle = W.ics; c.beginPath();
    for (k = 0; k <= i0; k++) {
      if (d.ics.charCodeAt(k) === 49) { c.moveTo(R[k * 3] * C + 2.3 * px, R[k * 3 + 1] * C); c.arc(R[k * 3] * C, R[k * 3 + 1] * C, 2.3 * px, 0, 2 * Math.PI); }
    }
    c.fill(); c.globalAlpha = 1;
    // agen
    var tampak = 0;
    d.agen.forEach(function (a) {
      var fk = a.jenis === 'forklift', st = fk ? 3 : 2, A = a.xy;
      var ax0 = A[i0 * st], ay0 = A[i0 * st + 1];
      if (Math.abs(ax0) > 800 || Math.abs(ay0) > 800) return;   // diparkir di luar gudang / tak berhingga
      var ax = interp(A, i0, i1, f, st, 0) * C, ay = interp(A, i0, i1, f, st, 1) * C;
      tampak++;
      if (fk) {
        var yw = interpSudut(A[i0 * st + 2] * C, A[i1 * st + 2] * C, f), o = PETA.forklift;
        var fx = ax + o.off * Math.cos(yw), fy = ay + o.off * Math.sin(yw);
        kotak(c, fx, fy, yw, o.hl, o.hw);
        c.globalAlpha = 0.93; c.fillStyle = W.forklift; c.fill(); c.globalAlpha = 1;
        c.strokeStyle = W['forklift-tepi']; c.lineWidth = 1.2 * px; c.stroke();
        segitiga(c, fx + 0.3 * Math.cos(yw), fy + 0.3 * Math.sin(yw), yw, 0.14); c.fillStyle = '#ffffff'; c.fill();
      } else {
        c.beginPath(); c.arc(ax, ay, PETA.pekerja_r, 0, 2 * Math.PI);
        c.globalAlpha = 0.93; c.fillStyle = W.pekerja; c.fill(); c.globalAlpha = 1;
        c.strokeStyle = W['pekerja-tepi']; c.lineWidth = 1.2 * px; c.stroke();
      }
    });
    // robot
    var ics = d.ics.charCodeAt(i0) === 49, f7 = d.f7.charCodeAt(i0) === 49, gerak = d.gerak.charCodeAt(i0) === 49;
    kotak(c, x, y, th, PETA.robot.hl, PETA.robot.hw);
    c.fillStyle = W.robot; c.fill();
    c.strokeStyle = ics ? W.ics : W['robot-tepi']; c.lineWidth = (ics ? 3 : 1.3) * px; c.stroke();
    segitiga(c, x + 0.5 * Math.cos(th), y + 0.5 * Math.sin(th), th, 0.16); c.fillStyle = '#ffffff'; c.fill();
    // arah gerak (dari perpindahan langkah ini, panjang = 2,2 s gerak seperti video)
    var ip = Math.max(0, i0 - 1);
    var vx = (R[i0 * 3] - R[ip * 3]) * C / d.dt, vy = (R[i0 * 3 + 1] - R[ip * 3 + 1]) * C / d.dt;
    if (i0 > 0 && Math.hypot(vx, vy) > 0.03) {
      var ex = x + 2.2 * vx, ey = y + 2.2 * vy, ang = Math.atan2(vy, vx);
      c.strokeStyle = W.panah; c.lineWidth = 2 * px; c.beginPath(); c.moveTo(x, y); c.lineTo(ex, ey); c.stroke();
      segitiga(c, ex, ey, ang, 9 * px); c.fillStyle = W.panah; c.fill();
    }
    // status (DOM, tanpa angka)
    var st = (gerak ? 'g' : 's') + (ics ? 'i' : '') + (f7 ? 'f' : '');
    if (st !== p.status) {
      p.status = st;
      p.gerak.textContent = gerak ? 'bergerak' : 'berhenti';
      p.ics.className = 'lencana ics' + (ics ? '' : ' kosong');
      p.ics.textContent = ics ? ((gerak ? 'penyaring ICS: rem lurus' : 'berhenti aman (penyaring ICS)') + (f7 ? ' · putaran dibatalkan' : '')) : '-';
    }
    return tampak;
  }

  var tLabelLama = '';
  function gambarSemua(paksaGeser) {
    if (!S.n) return;
    var fr = S.t / S.dt - 1;   // frame i = akhir langkah i = waktu (i+1)*dt
    var lg = aktif(), info = [];
    PANEL.forEach(function (p, i) {
      if (i < lg.length && S.data[lg[i]]) info.push(lg[i] + ':' + gambarPanel(p, S.data[lg[i]], fr));
    });
    var i0 = Math.max(0, Math.min(S.n - 1, Math.floor(fr + 1e-9)));
    if (paksaGeser || !S.menggeser) el.geser.value = String(i0);
    var lab = 't = ' + koma((i0 + 1) * S.dt) + ' s / ' + koma(S.n * S.dt) + ' s';
    if (lab !== tLabelLama) { el.waktu.textContent = lab; tLabelLama = lab; }
    if (UKUR) { de.setAttribute('data-frame', String(i0)); de.setAttribute('data-agen-tampak', info.join(' ')); }
  }

  // ---------- putar ----------
  var UKUR = /[?&]ukur=1/.test(location.search);
  // Detak: requestAnimationFrame; bila tidak pernah berdetak (mis. Chrome headless dengan waktu virtual atau tab
  // yang tidak digambar), beralih ke setTimeout. Satu generasi detak aktif saja (gen), supaya tidak ada dua putaran.
  var tPrev = null, gen = 0, pakaiTimer = false, detakAkhir = 0;
  function jadwal(g) {
    var f = function () { langkah(g, performance.now()); };
    if (pakaiTimer) setTimeout(f, 33); else requestAnimationFrame(f);
  }
  function setelMain(on) {
    if (on && !S.n) { S.tunggu = true; return; }   // data belum termuat: putar sesudah termuat
    S.main = on;
    el.putar.setAttribute('aria-pressed', on ? 'true' : 'false');
    el.putar.textContent = on ? '❚❚ Jeda' : '▶ Putar';
    tPrev = null;
    var g = ++gen;
    if (on) {
      if (S.t >= S.n * S.dt - 1e-9) S.t = S.dt;
      detakAkhir = performance.now();
      jadwal(g);
      if (!pakaiTimer) awasi();
    }
  }
  function awasi() {   // bila detak macet > 250 ms selama diputar, pindah ke setTimeout (sekali, permanen)
    setTimeout(function () {
      if (!S.main || pakaiTimer) return;
      if (performance.now() - detakAkhir > 250) { pakaiTimer = true; tPrev = null; jadwal(++gen); return; }
      awasi();
    }, 300);
  }
  function langkah(g, ts) {
    if (!S.main || g !== gen) return;
    detakAkhir = performance.now();
    if (tPrev != null) {
      S.t += Math.min(0.25, (ts - tPrev) / 1000) * S.kec;
      if (S.t >= S.n * S.dt) { S.t = S.n * S.dt; gambarSemua(); setelMain(false); return; }
    }
    tPrev = ts;
    gambarSemua();
    jadwal(g);
  }
  function lompat(i) {
    i = Math.max(0, Math.min(S.n - 1, i));
    S.t = (i + 1) * S.dt; gambarSemua(true);
  }

  el.putar.addEventListener('click', function () { setelMain(!S.main); });
  el.awal.addEventListener('click', function () { setelMain(false); lompat(0); });
  el.mundur.addEventListener('click', function () { setelMain(false); lompat(Math.round(S.t / S.dt - 1) - 1); });
  el.maju.addEventListener('click', function () { setelMain(false); lompat(Math.round(S.t / S.dt - 1) + 1); });
  el.geser.addEventListener('input', function () { S.menggeser = true; lompat(parseInt(el.geser.value, 10)); S.menggeser = false; });
  el.pilih.addEventListener('change', function () { S.ep = el.pilih.value; pasangEpisode(false); });
  el.dua.addEventListener('change', function () { S.dua = el.dua.checked; pasangEpisode(true); });
  el.lengan.addEventListener('click', function (ev) {
    var b = ev.target.closest('button[data-lengan]');
    if (!b || b.disabled) return;
    S.lengan = b.getAttribute('data-lengan'); pasangEpisode(true);
  });
  el.kec.addEventListener('click', function (ev) {
    var b = ev.target.closest('button[data-kec]');
    if (!b) return;
    S.kec = parseFloat(b.getAttribute('data-kec')); setelKec();
  });
  function setelKec() {
    Array.prototype.forEach.call(el.kec.querySelectorAll('button'), function (b) {
      b.setAttribute('aria-pressed', parseFloat(b.getAttribute('data-kec')) === S.kec ? 'true' : 'false');
    });
  }
  document.addEventListener('keydown', function (ev) {
    var tg = ev.target.tagName;
    if (tg === 'SELECT' || tg === 'INPUT' || tg === 'TEXTAREA') return;
    if (ev.key === ' ') { ev.preventDefault(); setelMain(!S.main); }
    else if (ev.key === 'ArrowRight') { setelMain(false); lompat(Math.round(S.t / S.dt - 1) + 1); }
    else if (ev.key === 'ArrowLeft') { setelMain(false); lompat(Math.round(S.t / S.dt - 1) - 1); }
  });
  var tunda = null;
  window.addEventListener('resize', function () {
    clearTimeout(tunda);
    tunda = setTimeout(function () { ukurKanvas(); gambarSemua(true); }, 80);
  });
  sempit.addEventListener('change', function () { pasangEpisode(true); });
  window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', function () { bacaWarna(); gambarSemua(true); });

  bacaWarna();
  setelKec();
  el.pilih.value = S.ep;
  pasangEpisode(false);
  if (q.get('putar') === '1') setelMain(true);
})();
