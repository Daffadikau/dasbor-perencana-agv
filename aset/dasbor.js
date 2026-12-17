/* Dasbor demonstrasi T3 — isi penanda token dari window.DATA_HASIL (data/hasil.js, dibangkitkan generator).
   Tidak ada angka di berkas ini. */
(function () {
  'use strict';
  var data = window.DATA_HASIL || null;
  var tok = (data && data.token) || {};

  function el(tag, cls, teks) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (teks != null) e.textContent = teks;
    return e;
  }

  // <span data-tok="kunci"> -> nilai cetak + tooltip sumber + label sumber kecil (tampil lewat tombol)
  var hilang = [];
  Array.prototype.forEach.call(document.querySelectorAll('[data-tok]'), function (n) {
    var k = n.getAttribute('data-tok');
    var t = tok[k];
    n.textContent = '';
    if (!t) {
      n.className += ' tok-hilang';
      n.textContent = '[token hilang: ' + k + ']';
      hilang.push(k);
      return;
    }
    n.classList.add('tok');
    var teks = t.t;
    // data-bagian="i": ambil bagian ke-i dari nilai yang dipisah " | " (dipakai untuk baris RINGKAS), awalan "RINGKAS: " dibuang
    if (n.hasAttribute('data-bagian')) {
      var bag = teks.split(' | ');
      var i = parseInt(n.getAttribute('data-bagian'), 10);
      teks = (bag[i] == null) ? '[bagian ' + i + ' tidak ada]' : bag[i].replace(/^RINGKAS: /, '');
    }
    n.appendChild(document.createTextNode(teks));
    n.title = 'Sumber: ' + t.s + (t.mk === 'apa_adanya' ? ' (dicetak apa adanya)' : ' (desimal koma oleh generator)') + '\nToken: ' + k;
    if (!n.hasAttribute('data-tanpa-src')) n.appendChild(el('span', 'src', t.s));
  });

  // <span data-srctok="kunci"> -> rujukan berkas:baris token itu (untuk kolom/baris "Sumber")
  Array.prototype.forEach.call(document.querySelectorAll('[data-srctok]'), function (n) {
    var k = n.getAttribute('data-srctok');
    var t = tok[k];
    n.classList.add('srcref');
    n.textContent = t ? t.s : '[token hilang: ' + k + ']';
    if (!t) { n.classList.add('tok-hilang'); hilang.push(k); }
  });

  // tombol tampil/sembunyi label sumber
  var KUNCI = 'dasbor_t3_tampil_sumber';
  var tombol = document.querySelector('.tombol-sumber');
  // halaman tanpa token (mis. video) tidak perlu tombol sumber
  if (tombol && !document.querySelector('[data-tok], [data-srctok]')) { tombol.hidden = true; }
  function setel(on) {
    document.body.classList.toggle('tampil-sumber', on);
    if (tombol) {
      tombol.setAttribute('aria-pressed', on ? 'true' : 'false');
      tombol.textContent = on ? 'Sembunyikan sumber' : 'Tampilkan sumber';
    }
  }
  var awal = false;
  try { awal = window.localStorage.getItem(KUNCI) === '1'; } catch (e) { /* file:// atau mode privat */ }
  if (/[?&]sumber=1/.test(location.search)) awal = true;
  setel(awal);
  if (tombol) {
    tombol.addEventListener('click', function () {
      var on = !document.body.classList.contains('tampil-sumber');
      setel(on);
      try { window.localStorage.setItem(KUNCI, on ? '1' : '0'); } catch (e) { /* abaikan */ }
    });
  }

  // kaki halaman: jejak data
  var kaki = document.querySelector('footer.kaki [data-meta]');
  if (kaki) {
    if (data) {
      kaki.textContent = 'Data: data/hasil.js dari PETA_TOKEN.tsv (md5 ' + data.meta.peta_md5.slice(0, 10) +
        '), ' + data.meta.token_dipakai + ' token dipakai dari ' + data.meta.token_peta + '.';
    } else {
      kaki.textContent = 'data/hasil.js tidak termuat: jalankan alat/mk_data_hasil.py.';
      kaki.className += ' tok-hilang';
    }
  }
  if (hilang.length) {
    document.body.setAttribute('data-token-hilang', hilang.join(','));
  }

  // mode uji (?ukur=1): catat tinggi halaman, lebar gulir, dan status video ke atribut <html> untuk --dump-dom
  if (/[?&]ukur=1/.test(location.search)) {
    var catat = function () {
      var de = document.documentElement;
      de.setAttribute('data-tinggi', String(de.scrollHeight));
      de.setAttribute('data-lebar-gulir', String(de.scrollWidth) + '/' + String(de.clientWidth));
      var vs = document.querySelectorAll('video');
      var st = [];
      Array.prototype.forEach.call(vs, function (v) {
        st.push((v.currentSrc || '').split('/').pop() + ':' + v.readyState + (v.error ? ':galat' + v.error.code : '') +
          ':' + v.videoWidth + 'x' + v.videoHeight);
      });
      de.setAttribute('data-video', st.join(' '));
    };
    catat();
    window.addEventListener('load', catat);
    Array.prototype.forEach.call(document.querySelectorAll('video'), function (v) {
      v.addEventListener('loadedmetadata', catat);
      v.addEventListener('error', catat, true);
    });
  }
})();
