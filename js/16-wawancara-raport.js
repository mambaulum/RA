    // ============================================================
    // WAWANCARA RAPOTAN (RA) - wawancara singkat wali kelas dengan orang tua saat pengambilan raport.
    // Diisi WALI KELAS/GURU lewat klik 3 pilihan (Belum / Kadang / Sering), per anak, per semester.
    // Hasil otomatis: nilai 1-3, rata-rata per bidang, label Perlu Dibiasakan (<1,7), Berkembang (1,7 s.d. <2,4), Baik (>=2,4).
    // Data disimpan di settings/wawancara_raport/{TA}_S{semester}/{idSiswa}
    // (memakai node 'settings' yang sudah ada di Rules, jadi TIDAK perlu mengubah Rules).
    // Daftar butir ada di WR_BIDANG di bawah: boleh disunting kalimatnya, tetapi id butir (a1, a2, ...) jangan diubah
    // arti/urutannya setelah ada jawaban tersimpan; untuk butir baru pakai id baru (mis. a5).
    // ============================================================
    const WR_NODE = 'settings/wawancara_raport';
    const WR_SKALA = [{ v: 1, l: 'Belum' }, { v: 2, l: 'Kadang' }, { v: 3, l: 'Sering' }];
    const WR_BIDANG = [
      { id: 'a', ikon: '🕌', nama: 'Nilai Agama dan Budi Pekerti', butir: [
        'Anak mau berdoa sebelum dan sesudah makan, tidur, serta bepergian tanpa disuruh.',
        'Anak hafal dan mau mengamalkan doa harian, surat pendek, dan bacaan sholat yang diajarkan di RA.',
        'Anak mau ikut sholat atau meniru gerakan sholat bersama keluarga.',
        'Anak mengucap salam, "tolong", "maaf", dan "terima kasih" dengan sendirinya.'
      ] },
      { id: 'b', ikon: '🧼', nama: 'Kemandirian dan Kebiasaan Sehari-hari', butir: [
        'Anak makan sendiri dan merapikan tempat makannya.',
        'Anak buang air kecil/besar sendiri dan mencuci tangan sesudahnya.',
        'Anak memakai dan melepas pakaian atau sepatu sendiri.',
        'Anak mau merapikan mainan dan perlengkapan sekolahnya.'
      ] },
      { id: 'c', ikon: '🤝', nama: 'Sosial dan Emosi', butir: [
        'Anak berani berangkat dan berpisah dari orang tua tanpa menangis berkepanjangan.',
        'Anak mau bermain bersama, berbagi, dan bergantian dengan teman atau saudara.',
        'Anak bisa menenangkan diri dan mengungkapkan perasaan dengan kata-kata, bukan hanya menangis atau marah.',
        'Anak patuh pada aturan sederhana di rumah.'
      ] },
      { id: 'd', ikon: '💬', nama: 'Bahasa dan Literasi Awal', butir: [
        'Anak aktif bercerita tentang kegiatannya di sekolah.',
        'Anak suka dibacakan buku atau mendengarkan cerita.',
        'Anak mengenali huruf, angka, atau namanya sendiri.',
        'Anak mau mencoret, menggambar, atau menulis di rumah.'
      ] },
      { id: 'e', ikon: '🎨', nama: 'Kognitif dan Kreativitas', butir: [
        'Anak banyak bertanya dan ingin tahu.',
        'Anak suka bermain menyusun, membangun, atau menghitung benda.',
        'Anak senang menggambar, mewarnai, bernyanyi, atau berkreasi.'
      ] },
      { id: 'f', ikon: '🏃', nama: 'Fisik dan Kesehatan', butir: [
        'Anak aktif bergerak dan bermain di luar ruangan.',
        'Anak makan dengan cukup dan tidur teratur.',
        'Anak jarang sakit sehingga tidak banyak absen.'
      ] },
      { id: 'g', ikon: '🏠', nama: 'Dukungan di Rumah', butir: [
        'Orang tua mendampingi anak belajar atau membacakan cerita di rumah.',
        'Orang tua rutin mengikuti informasi dari guru dan grup kelas.',
        'Orang tua membatasi penggunaan gawai anak.'
      ] }
    ];
    // Daftar butir datar: [{id:'a1', bid:'a', t:'...'}, ...]
    const WR_BUTIR = WR_BIDANG.flatMap(b => b.butir.map((t, i) => ({ id: b.id + (i + 1), bid: b.id, t })));
    const WR_AMBANG_BERKEMBANG = 1.7;
    const WR_AMBANG_BAIK = 2.4;

    let wrSiswa = {};          // {id: {nama, kelas, ...}}
    let wrData = {};           // {idSiswa: rekaman} untuk periode terpilih
    let wrTab = 'isi';
    let wrAktifId = null;      // anak yang sedang diisi
    let wrIsian = { j: {} };   // isian yang sedang diedit
    let wrTA = '';
    let wrSemAktif = '1';
    let wrSudahPasangEvent = false;
    let wrHasilRekap = null;

    function wrKelasTersedia(myKelas) { return (myKelas && myKelas.length) ? myKelas : (typeof KELAS_LIST !== 'undefined' ? KELAS_LIST : []); }

    function wrSemester() { return document.getElementById('wrSemester')?.value || wrSemAktif || '1'; }
    function wrTahun() {
      const dariSelect = document.getElementById('tahunAjaranSelect')?.value;
      return (dariSelect && /^\d{4}\/\d{4}$/.test(dariSelect)) ? dariSelect : (wrTA || '');
    }
    function wrKunciPeriode() { return `${String(wrTahun() || 'x').replace('/', '-')}_S${wrSemester()}`; }
    function wrLabelPeriode() { return `Semester ${wrSemester() === '2' ? '2 (Genap)' : '1 (Ganjil)'} ${wrTahun()}`.trim(); }

    async function loadWawancaraRaport() {
      showLoading(true, 'Memuat Wawancara Rapotan...');
      try {
        const myKelas = await getMyKelasDiampu();
        const [sSnap, taSnap] = await Promise.all([db.ref('students').once('value'), db.ref('tahun_ajaran').once('value')]);
        let siswa = sSnap.val() || {};
        if (myKelas) siswa = Object.fromEntries(Object.entries(siswa).filter(([, s]) => myKelas.includes(s.kelas)));
        wrSiswa = siswa;
        const ta = taSnap.val() || {};
        wrTA = ta.tahun_ajaran || '';
        wrSemAktif = String(ta.semester === 2 ? 2 : 1);
        const selSem = document.getElementById('wrSemester');
        if (selSem && !selSem.dataset.diisi) { selSem.value = wrSemAktif; selSem.dataset.diisi = '1'; }
        const selKelas = document.getElementById('wrKelas');
        if (selKelas) {
          const lama = selKelas.value;
          selKelas.innerHTML = (myKelas ? '' : '<option value="">Semua Kelas</option>') +
            wrKelasTersedia(myKelas).map(k => `<option value="${escapeHtml(k)}">${escapeHtml(k)}</option>`).join('');
          if (lama) selKelas.value = lama;
        }
        wrPasangEvent();
        await wrMuatData();
        wrGantiTab(wrTab);
      } catch (e) {
        console.error('Error memuat wawancara rapotan:', e);
        showToast('❌ Gagal memuat data Wawancara Rapotan', 'error');
      }
      showLoading(false);
    }

    async function wrMuatData() {
      const snap = await db.ref(`${WR_NODE}/${wrKunciPeriode()}`).once('value');
      wrData = snap.val() || {};
    }

    async function wrGantiPeriode() {
      wrTutupForm();
      showLoading(true, 'Memuat data periode...');
      try { await wrMuatData(); } catch (e) { console.error(e); showToast('❌ Gagal memuat data periode', 'error'); }
      showLoading(false);
      wrRender();
    }

    function wrPasangEvent() {
      if (wrSudahPasangEvent) return;
      wrSudahPasangEvent = true;
      document.getElementById('wrFormWrap')?.addEventListener('click', e => {
        const b = e.target.closest('.wr-pilih');
        if (b) { wrPilih(b.dataset.id, parseInt(b.dataset.v, 10)); return; }
        const semua = e.target.closest('[data-semua]');
        if (semua) wrPilihSemuaBidang(semua.dataset.semua, parseInt(semua.dataset.v, 10));
      });
    }

    function wrGantiTab(tab) {
      wrTab = tab;
      document.getElementById('wrPanelIsi').style.display = tab === 'isi' ? 'block' : 'none';
      document.getElementById('wrPanelRekap').style.display = tab === 'rekap' ? 'block' : 'none';
      document.getElementById('wrTabIsi').classList.toggle('btn-primary', tab === 'isi');
      document.getElementById('wrTabIsi').classList.toggle('btn-soft', tab !== 'isi');
      document.getElementById('wrTabRekap').classList.toggle('btn-primary', tab === 'rekap');
      document.getElementById('wrTabRekap').classList.toggle('btn-soft', tab !== 'rekap');
      wrRender();
    }

    function wrRender() {
      if (wrTab === 'rekap') wrRenderRekap(); else if (!wrAktifId) wrRenderDaftar();
    }

    // ---------------- PERHITUNGAN ----------------
    function wrFmt(x) { return (x === null || x === undefined) ? '-' : x.toFixed(2).replace('.', ','); }
    function wrLabel(avg) {
      if (avg === null || avg === undefined) return { teks: '-', kelas: '' };
      if (avg < WR_AMBANG_BERKEMBANG) return { teks: 'Perlu Dibiasakan', kelas: 'wr-merah' };
      if (avg < WR_AMBANG_BAIK) return { teks: 'Berkembang', kelas: 'wr-kuning' };
      return { teks: 'Baik', kelas: 'wr-hijau' };
    }
    // j = {a1: 1..3, ...}. Hanya butir yang sudah dijawab dihitung.
    function wrHitung(j) {
      j = j || {};
      const perBidang = {}; let jml = 0, tot = 0, terjawab = 0;
      WR_BIDANG.forEach(b => {
        let n = 0, s = 0;
        b.butir.forEach((_, i) => { const v = j[b.id + (i + 1)]; if (v >= 1 && v <= 3) { n++; s += v; } });
        perBidang[b.id] = n ? s / n : null;
        jml += s; terjawab += n;
      });
      tot = WR_BUTIR.length;
      return { perBidang, rata: terjawab ? jml / terjawab : null, terjawab, total: tot, lengkap: terjawab === tot };
    }

    function wrDaftarSiswa(kelas, cari) {
      const q = (cari || '').trim().toLowerCase();
      return Object.entries(wrSiswa)
        .filter(([, s]) => !kelas || s.kelas === kelas)
        .filter(([, s]) => !q || (s.nama || '').toLowerCase().includes(q))
        .sort((a, b) => (a[1].nama || '').localeCompare(b[1].nama || '', 'id'));
    }

    // ---------------- TAB ISI: DAFTAR ANAK ----------------
    function wrRenderDaftar() {
      const wadah = document.getElementById('wrDaftar'); if (!wadah) return;
      document.getElementById('wrFormWrap').style.display = 'none';
      wadah.style.display = 'block';
      const kelas = document.getElementById('wrKelas')?.value || '';
      const cari = document.getElementById('wrCari')?.value || '';
      const daftar = wrDaftarSiswa(kelas, cari);
      const semuaKelas = wrDaftarSiswa(kelas, '');
      const selesai = semuaKelas.filter(([sid]) => wrData[sid] && wrHitung(wrData[sid].j).lengkap).length;
      const sebagian = semuaKelas.filter(([sid]) => wrData[sid] && !wrHitung(wrData[sid].j).lengkap).length;
      document.getElementById('wrRingkas').innerHTML =
        `📊 ${escapeHtml(wrLabelPeriode())}${kelas ? ' • Kelas ' + escapeHtml(kelas) : ''}: <b>${selesai}</b> selesai, <b>${sebagian}</b> sebagian, <b>${semuaKelas.length - selesai - sebagian}</b> belum dari ${semuaKelas.length} anak`;
      if (daftar.length === 0) { wadah.innerHTML = '<div style="text-align:center;padding:24px;color:#6b7280;">Tidak ada siswa.</div>'; return; }
      wadah.innerHTML = daftar.map(([sid, s]) => {
        const rec = wrData[sid];
        const h = rec ? wrHitung(rec.j) : null;
        const lb = h ? wrLabel(h.rata) : null;
        const status = !rec ? '<span class="wr-status belum">Belum</span>'
          : (h.lengkap ? '<span class="wr-status selesai">✔ Selesai</span>' : `<span class="wr-status sebagian">${h.terjawab}/${h.total}</span>`);
        return `<div class="wr-baris ${rec && h.lengkap ? 'selesai' : ''}">
          <div class="wr-baris-nama"><strong>${escapeHtml(s.nama || '-')}</strong><span>${escapeHtml(s.kelas || '')}${rec && lb && lb.teks !== '-' ? ' • rata-rata ' + wrFmt(h.rata) + ' (' + lb.teks + ')' : ''}</span></div>
          <div class="wr-baris-aksi">${status}
            <button type="button" class="btn btn-primary wr-btn-kecil" onclick="wrBuka('${escapeJs(sid)}')">${rec ? '✏️ Ubah' : '📝 Isi'}</button>
            ${rec ? `<button type="button" class="btn btn-soft wr-btn-kecil" title="Cetak hasil wawancara anak ini" onclick="wrCetakAnak('${escapeJs(sid)}')">🖨️</button>` : ''}
          </div></div>`;
      }).join('');
    }

    // ---------------- FORM WAWANCARA ----------------
    function wrBuka(sid) {
      const s = wrSiswa[sid]; if (!s) return;
      wrAktifId = sid;
      const rec = wrData[sid] || {};
      wrIsian = { j: { ...(rec.j || {}) } };
      document.getElementById('wrDaftar').style.display = 'none';
      const wrap = document.getElementById('wrFormWrap');
      wrap.style.display = 'block';
      wrap.innerHTML = `
        <div class="wr-kepala-form">
          <button type="button" class="btn btn-soft wr-btn-kecil" onclick="wrTutupForm()">← Kembali</button>
          <div><strong>${escapeHtml(s.nama || '-')}</strong><div style="font-size:12px;color:#6b7280;">Kelas ${escapeHtml(s.kelas || '-')} • ${escapeHtml(wrLabelPeriode())}</div></div>
        </div>
        <div class="wr-petunjuk">Tanyakan kepada orang tua kebiasaan anak di rumah. Pilih <b>Belum</b> (jarang/belum terlihat), <b>Kadang</b>, atau <b>Sering</b> (sudah biasa).</div>
        <div style="margin-bottom:10px;"><label class="label">Orang tua/wali yang hadir (opsional)</label><input type="text" class="field" id="wrHadir" maxlength="80" placeholder="Contoh: Ibu Siti (ibu kandung)"></div>
        ${WR_BIDANG.map(b => `
          <div class="wr-bidang" data-bidang="${b.id}">
            <div class="wr-bidang-judul"><span>${b.ikon} ${escapeHtml(b.nama)}</span><span class="wr-bidang-hasil" id="wrHasil_${b.id}"></span></div>
            ${b.butir.map((t, i) => {
              const id = b.id + (i + 1);
              return `<div class="wr-butir" id="wrButir_${id}"><div class="wr-butir-teks">${i + 1}. ${escapeHtml(t)}</div>
                <div class="wr-pilihan">${WR_SKALA.map(o => `<button type="button" class="wr-pilih p${o.v}" data-id="${id}" data-v="${o.v}" aria-pressed="false">${o.l}</button>`).join('')}</div></div>`;
            }).join('')}
            <div class="wr-semua"><button type="button" class="btn btn-soft wr-btn-kecil" data-semua="${b.id}" data-v="3">Isi semua "Sering"</button></div>
          </div>`).join('')}
        <div class="wr-bidang">
          <div class="wr-bidang-judul"><span>📝 Isian Tambahan (opsional)</span></div>
          <label class="label">Kondisi khusus anak yang perlu diketahui guru</label>
          <textarea class="field" id="wrKondisi" rows="2" maxlength="500" placeholder="Contoh: alergi makanan, kebiasaan tertentu, kondisi keluarga..."></textarea>
          <label class="label" style="margin-top:8px;">Harapan orang tua untuk semester berikutnya</label>
          <textarea class="field" id="wrHarapan" rows="2" maxlength="500"></textarea>
          <label class="label" style="margin-top:8px;">Catatan wali kelas</label>
          <textarea class="field" id="wrCatatan" rows="2" maxlength="500"></textarea>
        </div>
        <div class="wr-ringkas-hasil" id="wrRingkasHasil"></div>
        <div style="display:flex;gap:8px;margin-top:12px;">
          <button type="button" class="btn btn-primary" style="flex:1;" onclick="guardedCall(this, wrSimpan)">💾 Simpan</button>
          <button type="button" class="btn btn-soft" onclick="wrTutupForm()">Batal</button>
        </div>`;
      // isi nilai teks lewat JS (aman dari tanda kutip), lalu tandai pilihan yang sudah ada
      document.getElementById('wrHadir').value = rec.hadir || '';
      document.getElementById('wrKondisi').value = rec.kondisi || '';
      document.getElementById('wrHarapan').value = rec.harapan || '';
      document.getElementById('wrCatatan').value = rec.catatan || '';
      WR_BUTIR.forEach(b => wrTandai(b.id));
      wrUpdateRingkas();
      wrap.scrollIntoView({ block: 'start' });
    }

    function wrTutupForm() {
      wrAktifId = null;
      const wrap = document.getElementById('wrFormWrap');
      if (wrap) { wrap.style.display = 'none'; wrap.innerHTML = ''; }
      if (wrTab === 'isi') wrRenderDaftar();
    }

    function wrTandai(id) {
      const baris = document.getElementById('wrButir_' + id); if (!baris) return;
      const v = wrIsian.j[id];
      baris.classList.toggle('terjawab', v >= 1 && v <= 3);
      baris.querySelectorAll('.wr-pilih').forEach(btn => {
        const on = parseInt(btn.dataset.v, 10) === v;
        btn.classList.toggle('on', on);
        btn.setAttribute('aria-pressed', on ? 'true' : 'false');
      });
    }

    function wrPilih(id, v) {
      if (!WR_BUTIR.some(b => b.id === id)) return;
      if (wrIsian.j[id] === v) delete wrIsian.j[id]; else wrIsian.j[id] = v;   // klik ulang = batal pilih
      wrTandai(id);
      wrUpdateRingkas();
    }

    function wrPilihSemuaBidang(bid, v) {
      WR_BUTIR.filter(b => b.bid === bid).forEach(b => { wrIsian.j[b.id] = v; wrTandai(b.id); });
      wrUpdateRingkas();
    }

    function wrUpdateRingkas() {
      const h = wrHitung(wrIsian.j);
      WR_BIDANG.forEach(b => {
        const el = document.getElementById('wrHasil_' + b.id); if (!el) return;
        const lb = wrLabel(h.perBidang[b.id]);
        el.innerHTML = h.perBidang[b.id] === null ? '' : `<span class="wr-lencana ${lb.kelas}">${wrFmt(h.perBidang[b.id])} • ${lb.teks}</span>`;
      });
      const lbAll = wrLabel(h.rata);
      const ring = document.getElementById('wrRingkasHasil');
      if (ring) ring.innerHTML = `Terjawab <b>${h.terjawab}/${h.total}</b> butir` + (h.rata === null ? '' : ` • Rata-rata keseluruhan <b>${wrFmt(h.rata)}</b> <span class="wr-lencana ${lbAll.kelas}">${lbAll.teks}</span>`);
    }

    async function wrSimpan() {
      const sid = wrAktifId; const s = wrSiswa[sid];
      if (!sid || !s) return;
      const h = wrHitung(wrIsian.j);
      if (h.terjawab === 0) { showToast('⚠️ Pilih minimal satu jawaban dulu', 'warning'); return; }
      const rec = {
        nama: sanitizeInput(s.nama || '').slice(0, 100), kelas: sanitizeInput(s.kelas || '').slice(0, 30),
        j: { ...wrIsian.j },
        hadir: sanitizeInput(document.getElementById('wrHadir')?.value || '').slice(0, 80),
        kondisi: sanitizeInput(document.getElementById('wrKondisi')?.value || '').slice(0, 500),
        harapan: sanitizeInput(document.getElementById('wrHarapan')?.value || '').slice(0, 500),
        catatan: sanitizeInput(document.getElementById('wrCatatan')?.value || '').slice(0, 500),
        oleh: sanitizeInput((currentUser && (currentUser.nama || currentUser.username)) || '').slice(0, 100),
        at: firebase.database.ServerValue.TIMESTAMP
      };
      try {
        await db.ref(`${WR_NODE}/${wrKunciPeriode()}/${sid}`).set(rec);
        wrData[sid] = { ...rec, at: Date.now() };
        showToast(h.lengkap ? '✅ Wawancara tersimpan' : `✅ Tersimpan (${h.terjawab}/${h.total} butir terjawab)`, 'success');
        wrTutupForm();
      } catch (e) {
        console.error('Gagal simpan wawancara rapotan:', e);
        showToast('❌ Gagal menyimpan. Periksa koneksi internet.', 'error');
      }
    }

    // ---------------- TAB REKAP ----------------
    function wrRenderRekap() {
      const el = document.getElementById('wrRekapHasil'); if (!el) return;
      const kelas = document.getElementById('wrKelas')?.value || '';
      const daftar = wrDaftarSiswa(kelas, '');
      const baris = daftar.map(([sid, s]) => {
        const rec = wrData[sid];
        const h = rec ? wrHitung(rec.j) : null;
        return { sid, nama: s.nama || '-', kelas: s.kelas || '', ada: !!rec, h };
      });
      wrHasilRekap = { baris, kelas, label: wrLabelPeriode() };
      if (baris.length === 0) { el.innerHTML = '<div style="text-align:center;padding:24px;color:#6b7280;">Tidak ada siswa.</div>'; return; }
      const terisi = baris.filter(r => r.ada);
      const hit = { 'Perlu Dibiasakan': 0, 'Berkembang': 0, 'Baik': 0 };
      const lengkap = terisi.filter(r => r.h.lengkap);
      lengkap.forEach(r => { const t = wrLabel(r.h.rata).teks; if (hit[t] !== undefined) hit[t]++; });
      el.innerHTML = `<div class="wr-ringkas-hasil" style="margin-bottom:10px;">${escapeHtml(wrLabelPeriode())}${kelas ? ' • Kelas ' + escapeHtml(kelas) : ''}: <b>${terisi.length}</b> dari ${baris.length} anak sudah diwawancarai (${lengkap.length} lengkap, ${terisi.length - lengkap.length} sebagian) • Label keseluruhan, hanya yang lengkap:
        <span class="wr-lencana wr-hijau">Baik ${hit['Baik']}</span> <span class="wr-lencana wr-kuning">Berkembang ${hit['Berkembang']}</span> <span class="wr-lencana wr-merah">Perlu Dibiasakan ${hit['Perlu Dibiasakan']}</span></div>
        <div style="overflow-x:auto;"><table class="wr-tabel"><thead><tr><th style="text-align:left;">Nama</th>${WR_BIDANG.map(b => `<th title="${escapeHtml(b.nama)}">${b.ikon}</th>`).join('')}<th>Rata-rata</th><th>Label</th></tr></thead><tbody>
        ${baris.map(r => {
          if (!r.ada) return `<tr><td style="text-align:left;">${escapeHtml(r.nama)}</td>${WR_BIDANG.map(() => '<td>-</td>').join('')}<td>-</td><td class="wr-belum-isi">Belum</td></tr>`;
          const lb = wrLabel(r.h.rata);
          return `<tr><td style="text-align:left;">${escapeHtml(r.nama)}${r.h.lengkap ? '' : ' <small>(sebagian)</small>'}</td>${WR_BIDANG.map(b => {
            const v = r.h.perBidang[b.id]; return `<td class="${v === null ? '' : wrLabel(v).kelas}">${wrFmt(v)}</td>`;
          }).join('')}<td><strong>${wrFmt(r.h.rata)}</strong></td><td class="${lb.kelas}">${lb.teks}</td></tr>`;
        }).join('')}
        </tbody></table></div>
        <div style="font-size:11px;color:#6b7280;margin-top:8px;">Ikon bidang: ${WR_BIDANG.map(b => b.ikon + ' ' + escapeHtml(b.nama)).join(' • ')}. Nilai 1 = Belum, 2 = Kadang, 3 = Sering. Label: Perlu Dibiasakan (di bawah 1,7), Berkembang (1,7 sampai kurang dari 2,4), Baik (2,4 ke atas).</div>`;
    }

    // ---------------- CETAK PDF ----------------
    function wrTglIndo() { return new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' }); }
    function wrKopPDF(doc, judul, subjudul) {
      const pw = doc.internal.pageSize.getWidth();
      const namaSekolah = window.__profilSekolah?.nama || 'RA Mambaul Ulum';
      doc.setFont(undefined, 'bold'); doc.setFontSize(14); doc.text(namaSekolah.toUpperCase(), pw / 2, 14, { align: 'center' });
      doc.setFontSize(11); doc.text(judul, pw / 2, 20, { align: 'center' });
      doc.setFont(undefined, 'normal'); doc.setFontSize(10);
      if (subjudul) doc.text(subjudul, pw / 2, 25, { align: 'center' });
      doc.setLineWidth(0.4); doc.line(12, 28, pw - 12, 28);
    }
    function wrTandaTanganPDF(doc, y, kiri, kanan) {
      const pw = doc.internal.pageSize.getWidth(), ph = doc.internal.pageSize.getHeight(), mx = 12;
      if (y + 40 > ph - 6) { doc.addPage(); y = 20; }
      const kolR = pw - mx - 62;
      doc.setFontSize(10); doc.setTextColor(0, 0, 0);
      doc.text(`Tanggal: ${wrTglIndo()}`, kolR, y); y += 4.5;
      doc.text(kiri[0], mx + 8, y); doc.text(kanan[0], kolR, y); y += 4;
      doc.text(kiri[1], mx + 8, y); doc.text(kanan[1], kolR, y); y += 17;
      doc.text('( ______________________ )', mx + 8, y); doc.text('( ______________________ )', kolR, y);
    }
    function wrNamaBerkas(s) { return String(s || '').replace(/[^A-Za-z0-9]+/g, '_'); }

    function wrCetakAnak(sid) {
      const s = wrSiswa[sid], rec = wrData[sid];
      if (!s || !rec) { showToast('⚠️ Belum ada data wawancara untuk anak ini', 'warning'); return; }
      try {
        const { jsPDF } = window.jspdf;
        const doc = new jsPDF({ unit: 'mm', format: 'a4' });
        const mx = 12;
        wrKopPDF(doc, 'HASIL WAWANCARA ORANG TUA SAAT PENGAMBILAN RAPORT', wrLabelPeriode());
        const h = wrHitung(rec.j);
        doc.setFontSize(10);
        doc.text(`Nama Anak : ${s.nama || '-'}`, mx, 35);
        doc.text(`Kelas : ${s.kelas || '-'}`, mx + 105, 35);
        doc.text(`Orang tua/wali yang hadir : ${rec.hadir || '-'}`, mx, 40);
        const body = [];
        const barisBidang = [];
        WR_BIDANG.forEach(b => {
          const lb = wrLabel(h.perBidang[b.id]);
          barisBidang.push(body.length);
          body.push([{ content: `${b.nama}  -  rata-rata ${wrFmt(h.perBidang[b.id])} (${lb.teks})`, colSpan: 2, styles: { fontStyle: 'bold', fillColor: [226, 240, 233], halign: 'left' } }]);
          b.butir.forEach((t, i) => {
            const v = rec.j?.[b.id + (i + 1)];
            const o = WR_SKALA.find(x => x.v === v);
            body.push([`${i + 1}. ${t}`, o ? o.l : '-']);
          });
        });
        doc.autoTable({
          startY: 44, margin: { left: mx, right: mx }, head: [['Hal yang ditanyakan', 'Jawaban']], body, theme: 'grid',
          styles: { fontSize: 8.5, cellPadding: 1.6, valign: 'middle', lineColor: [120, 120, 120], lineWidth: 0.2 },
          headStyles: { fillColor: [15, 59, 44], textColor: 255 },
          columnStyles: { 0: { cellWidth: 150 }, 1: { cellWidth: 32, halign: 'center' } },
          didParseCell: d => {
            if (d.section === 'body' && d.column.index === 1 && !barisBidang.includes(d.row.index)) {
              if (d.cell.raw === 'Sering') d.cell.styles.fillColor = [220, 252, 231];
              else if (d.cell.raw === 'Kadang') d.cell.styles.fillColor = [254, 243, 199];
              else if (d.cell.raw === 'Belum') d.cell.styles.fillColor = [254, 226, 226];
            }
          }
        });
        let y = doc.lastAutoTable.finalY + 5;
        const lbAll = wrLabel(h.rata);
        const ph = doc.internal.pageSize.getHeight(), pw = doc.internal.pageSize.getWidth();
        const tulis = (judul, isi) => {
          const baris = doc.splitTextToSize(`${judul}: ${isi || '-'}`, pw - 2 * mx);
          if (y + baris.length * 4.5 > ph - 50) { doc.addPage(); y = 20; }
          doc.text(baris, mx, y); y += baris.length * 4.5 + 1.5;
        };
        doc.setFontSize(10); doc.setFont(undefined, 'bold');
        doc.text(`Rata-rata keseluruhan: ${wrFmt(h.rata)} (${lbAll.teks})${h.lengkap ? '' : '  -  belum lengkap, terjawab ' + h.terjawab + ' dari ' + h.total + ' butir'}`, mx, y); y += 6;
        doc.setFont(undefined, 'normal');
        tulis('Kondisi khusus anak', rec.kondisi);
        tulis('Harapan orang tua', rec.harapan);
        tulis('Catatan wali kelas', rec.catatan);
        y += 2;
        doc.setFontSize(8); doc.setTextColor(90, 90, 90);
        doc.text('Keterangan nilai: 1 = Belum, 2 = Kadang, 3 = Sering. Label: Perlu Dibiasakan (di bawah 1,7), Berkembang (1,7 sampai kurang dari 2,4), Baik (2,4 ke atas).', mx, y);
        wrTandaTanganPDF(doc, y + 8, ['Orang Tua/Wali,', ''], ['Wali Kelas,', '']);
        doc.save(`Wawancara_Rapotan_${wrNamaBerkas(s.nama)}_${wrNamaBerkas(wrLabelPeriode())}.pdf`);
        showToast('✅ Hasil wawancara berhasil dicetak', 'success');
      } catch (e) {
        console.error('Error cetak wawancara anak:', e);
        showToast('❌ Gagal membuat PDF: ' + e.message, 'error');
      }
    }

    function wrCetakRekap() {
      if (!wrHasilRekap || wrHasilRekap.baris.length === 0) { showToast('⚠️ Tidak ada data untuk dicetak', 'warning'); return; }
      try {
        const { baris, kelas, label } = wrHasilRekap;
        const { jsPDF } = window.jspdf;
        const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
        const mx = 12;
        wrKopPDF(doc, 'REKAP WAWANCARA ORANG TUA SAAT PENGAMBILAN RAPORT', `${label}${kelas ? '  |  Kelas ' + kelas : ''}`);
        const head = [['No', 'Nama', ...WR_BIDANG.map(b => b.nama), 'Rata-rata', 'Label']];
        const body = baris.map((r, i) => r.ada
          ? [i + 1, r.nama + (r.h.lengkap ? '' : ' (sebagian)'), ...WR_BIDANG.map(b => wrFmt(r.h.perBidang[b.id])), wrFmt(r.h.rata), wrLabel(r.h.rata).teks]
          : [i + 1, r.nama, ...WR_BIDANG.map(() => '-'), '-', 'Belum diwawancarai']);
        doc.autoTable({
          startY: 32, margin: { left: mx, right: mx }, head, body, theme: 'grid',
          styles: { fontSize: 8, cellPadding: 1.8, valign: 'middle', halign: 'center', lineColor: [120, 120, 120], lineWidth: 0.2 },
          headStyles: { fillColor: [15, 59, 44], textColor: 255, fontSize: 7 },
          columnStyles: { 0: { cellWidth: 8 }, 1: { halign: 'left', cellWidth: 46 } },
          didParseCell: d => {
            if (d.section !== 'body') return;
            const r = baris[d.row.index]; if (!r.ada) return;
            const ci = d.column.index;
            let nilai = null;
            if (ci >= 2 && ci < 2 + WR_BIDANG.length) nilai = r.h.perBidang[WR_BIDANG[ci - 2].id];
            else if (ci === 2 + WR_BIDANG.length + 1) nilai = r.h.rata;
            if (nilai === null) return;
            const k = wrLabel(nilai).kelas;
            d.cell.styles.fillColor = k === 'wr-hijau' ? [220, 252, 231] : (k === 'wr-kuning' ? [254, 243, 199] : [254, 226, 226]);
          }
        });
        let y = doc.lastAutoTable.finalY + 5;
        doc.setFontSize(8); doc.setTextColor(90, 90, 90);
        doc.text('Keterangan: nilai 1 = Belum, 2 = Kadang, 3 = Sering. Label: Perlu Dibiasakan (di bawah 1,7), Berkembang (1,7 sampai kurang dari 2,4), Baik (2,4 ke atas).', mx, y);
        wrTandaTanganPDF(doc, y + 8, ['Mengetahui,', 'Kepala Madrasah'], ['Wali Kelas,', '']);
        doc.save(`Rekap_Wawancara_Rapotan_${wrNamaBerkas(label)}${kelas ? '_' + wrNamaBerkas(kelas) : ''}.pdf`);
        showToast('✅ Rekap wawancara berhasil dibuat!', 'success');
      } catch (e) {
        console.error('Error cetak rekap wawancara:', e);
        showToast('❌ Gagal membuat PDF: ' + e.message, 'error');
      }
    }

    // ---------------- PORTAL ORANG TUA ----------------
    // Dipanggil dari tampilkanDataPortal() (js/01-auth.js). Membaca HANYA node anak ini
    // (settings/wawancara_raport/{periode}/{idSiswa}), tidak mengunduh data anak lain.
    // Mengembalikan '' bila belum ada hasil wawancara, sehingga kartunya tidak tampil.
    async function wrPortalHtml(studentId, dataTahunAjaran) {
      const ta = dataTahunAjaran?.tahun_ajaran;
      if (!studentId || !ta) return '';
      const semAktif = dataTahunAjaran.semester === 2 ? 2 : 1;
      const kunci = s => `${String(ta).replace('/', '-')}_S${s}`;
      let sem = semAktif;
      let rec = (await db.ref(`${WR_NODE}/${kunci(sem)}/${studentId}`).once('value')).val();
      if (!rec && semAktif === 2) { sem = 1; rec = (await db.ref(`${WR_NODE}/${kunci(sem)}/${studentId}`).once('value')).val(); }
      if (!rec || !rec.j) return '';
      const h = wrHitung(rec.j);
      if (h.terjawab === 0) return '';
      const lbAll = wrLabel(h.rata);
      const baris = WR_BIDANG.map(b => {
        const v = h.perBidang[b.id]; if (v === null) return '';
        const lb = wrLabel(v);
        return `<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;padding:6px 0;border-bottom:1px solid #f3f4f6;">
          <span style="font-size:13px;">${b.ikon} ${escapeHtml(b.nama)}</span>
          <span class="wr-lencana ${lb.kelas}">${lb.teks}</span></div>`;
      }).join('');
      const catatan = rec.catatan ? `<div style="margin-top:8px;font-size:12px;color:#374151;background:#f9fafb;border-radius:8px;padding:8px 10px;"><b>Catatan wali kelas:</b> ${escapeHtml(rec.catatan)}</div>` : '';
      return `<div id="portalSecWawancara" style="margin-bottom:14px;">
        <p style="font-size:13px;font-weight:700;color:#374151;margin-bottom:2px;">💬 Hasil Wawancara Rapotan (Semester ${sem})</p>
        <p style="font-size:11px;color:#6b7280;margin-bottom:6px;">Gambaran kebiasaan ananda di rumah, dari wawancara wali kelas dengan orang tua saat pengambilan raport. ${h.lengkap ? 'Keseluruhan: <span class="wr-lencana ' + lbAll.kelas + '">' + lbAll.teks + '</span>' : ''}</p>
        ${baris}${catatan}
      </div>`;
    }
