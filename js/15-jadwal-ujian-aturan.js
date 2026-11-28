    // ============================================================
    // JADWAL ASESMEN & ATURAN (RA)
    // Dua tab: (1) Jadwal Asesmen/Penilaian, (2) Aturan & Tata Tertib (selain asesmen).
    // Semua role boleh MELIHAT; hanya Admin/Kepsek yang boleh menambah/menghapus.
    // Data disimpan di node 'settings' yang sudah ada di Rules, jadi TIDAK perlu mengubah Rules:
    //   settings/jadwal_ujian/{id}   = { nama, tanggal, tanggal_akhir, jam, kelas, keterangan }
    //   settings/aturan_madrasah/{id} = { kategori, judul, isi, urutan }
    // ============================================================
    const JU_NODE = 'settings/jadwal_ujian';
    const AT_NODE = 'settings/aturan_madrasah';
    const AT_KATEGORI = {
      umum: '📌 Umum',
      kehadiran: '🕗 Kehadiran & Disiplin',
      seragam: '👕 Seragam & Kerapian',
      penjemputan: '🚸 Antar-Jemput & Keamanan',
      kesehatan: '🧼 Kesehatan & Kebersihan',
      ortu: '👨‍👩‍👧 Tata Tertib Orang Tua/Wali',
      guru: '👩‍🏫 Aturan Guru',
      ujian: '📝 Aturan Asesmen/Penilaian'
    };
    let juData = [];
    let atData = [];
    let juTab = 'jadwal';
    let juEditId = null;   // id jadwal yang sedang diedit (null = tambah baru)
    let atEditId = null;   // id aturan yang sedang diedit

    function juIsEditor() { return currentRole === 'admin' || currentRole === 'kepsek'; }

    async function loadJadwalUjian() {
      const editor = juIsEditor();
      ['juFormJadwal', 'juFormAturan'].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.style.display = editor ? 'block' : 'none';
      });
      const tgl = document.getElementById('juTanggal');
      if (tgl && !tgl.value) tgl.value = getToday();
      showLoading(true, 'Memuat jadwal asesmen & aturan...');
      try {
        const [jSnap, aSnap] = await Promise.all([db.ref(JU_NODE).once('value'), db.ref(AT_NODE).once('value')]);
        juData = Object.entries(jSnap.val() || {}).map(([id, v]) => ({ id, ...v }))
          .sort((a, b) => (a.tanggal || '').localeCompare(b.tanggal || ''));
        atData = Object.entries(aSnap.val() || {}).map(([id, v]) => ({ id, ...v }))
          .sort((a, b) => (a.urutan || 0) - (b.urutan || 0));
        juGantiTab(juTab);
      } catch (e) {
        console.error('Error memuat jadwal asesmen & aturan:', e);
        showToast('❌ Gagal memuat jadwal asesmen & aturan', 'error');
      }
      showLoading(false);
    }

    function juGantiTab(tab) {
      juTab = tab;
      const j = document.getElementById('juPanelJadwal');
      const a = document.getElementById('juPanelAturan');
      if (j) j.style.display = tab === 'jadwal' ? 'block' : 'none';
      if (a) a.style.display = tab === 'aturan' ? 'block' : 'none';
      const bj = document.getElementById('juTabJadwal');
      const ba = document.getElementById('juTabAturan');
      if (bj) bj.className = tab === 'jadwal' ? 'btn btn-primary' : 'btn btn-soft';
      if (ba) ba.className = tab === 'aturan' ? 'btn btn-primary' : 'btn btn-soft';
      if (tab === 'jadwal') juRenderJadwal(); else juRenderAturan();
    }

    function juRentangTanggal(j) {
      const awal = formatDate(j.tanggal);
      return j.tanggal_akhir && j.tanggal_akhir !== j.tanggal ? `${awal} s.d. ${formatDate(j.tanggal_akhir)}` : awal;
    }

    function juRenderJadwal() {
      const box = document.getElementById('juJadwalList');
      if (!box) return;
      const editor = juIsEditor();
      const filter = document.getElementById('juFilterWaktu')?.value || 'mendatang';
      const hariIni = getToday();
      let data = juData;
      if (filter === 'mendatang') data = data.filter(j => (j.tanggal_akhir || j.tanggal) >= hariIni);
      if (filter === 'lalu') data = data.filter(j => (j.tanggal_akhir || j.tanggal) < hariIni);
      if (!data.length) {
        box.innerHTML = '<div style="text-align:center;padding:20px;color:#6b7280;">Belum ada jadwal asesmen</div>';
        return;
      }
      box.innerHTML = data.map(j => {
        const selesai = (j.tanggal_akhir || j.tanggal) < hariIni;
        const berlangsung = j.tanggal <= hariIni && (j.tanggal_akhir || j.tanggal) >= hariIni;
        const warna = berlangsung ? '#d97706' : (selesai ? '#9ca3af' : '#2563eb');
        const status = berlangsung ? '🟠 Sedang berlangsung' : (selesai ? '⚪ Selesai' : '🔵 Akan datang');
        return `<div style="border-left:4px solid ${warna};background:#f8fafc;border-radius:8px;padding:10px 14px;margin-bottom:8px;display:flex;gap:10px;align-items:flex-start;">
          <div style="flex:1;">
            <div style="font-size:11px;color:${warna};font-weight:600;">${status}</div>
            <div style="font-weight:600;font-size:14px;">${escapeHtml(j.nama || '-')}</div>
            <div style="font-size:12px;color:#374151;">📅 ${escapeHtml(juRentangTanggal(j))}${j.jam ? ` · 🕘 ${escapeHtml(j.jam)}` : ''} · 🏫 ${escapeHtml(j.kelas || 'Semua Kelas')}</div>
            ${j.keterangan ? `<div style="font-size:12px;color:#6b7280;margin-top:2px;">${escapeHtml(j.keterangan)}</div>` : ''}
          </div>
          ${editor ? `<div style="display:flex;gap:4px;"><button class="btn btn-soft" style="padding:2px 8px;font-size:11px;" onclick="juEditJadwal('${escapeJs(j.id)}')">✏️</button><button class="btn btn-danger" style="padding:2px 8px;font-size:11px;" onclick="juHapus('${escapeJs(JU_NODE)}','${escapeJs(j.id)}')">🗑️</button></div>` : ''}
        </div>`;
      }).join('');
    }

    function juRenderAturan() {
      const box = document.getElementById('juAturanList');
      if (!box) return;
      const editor = juIsEditor();
      const filter = document.getElementById('juFilterKategori')?.value || '';
      const data = filter ? atData.filter(a => a.kategori === filter) : atData;
      if (!data.length) {
        box.innerHTML = '<div style="text-align:center;padding:20px;color:#6b7280;">Belum ada aturan</div>';
        return;
      }
      box.innerHTML = data.map(a => `<div style="border-left:4px solid #059669;background:#f8fafc;border-radius:8px;padding:10px 14px;margin-bottom:8px;display:flex;gap:10px;align-items:flex-start;">
          <div style="flex:1;">
            <div style="font-size:11px;color:#059669;font-weight:600;">${escapeHtml(AT_KATEGORI[a.kategori] || a.kategori || 'Umum')}</div>
            <div style="font-weight:600;font-size:14px;">${escapeHtml(a.judul || '-')}</div>
            <div style="font-size:13px;color:#374151;white-space:pre-line;">${escapeHtml(a.isi || '')}</div>
          </div>
          ${editor ? `<div style="display:flex;gap:4px;"><button class="btn btn-soft" style="padding:2px 8px;font-size:11px;" onclick="juEditAturan('${escapeJs(a.id)}')">✏️</button><button class="btn btn-danger" style="padding:2px 8px;font-size:11px;" onclick="juHapus('${escapeJs(AT_NODE)}','${escapeJs(a.id)}')">🗑️</button></div>` : ''}
        </div>`).join('');
    }

    async function juSimpanJadwal() {
      if (!juIsEditor()) { showToast('⛔ Hanya Admin/Kepsek yang bisa mengubah jadwal asesmen', 'error'); return; }
      const nama = document.getElementById('juNama')?.value.trim();
      const tanggal = document.getElementById('juTanggal')?.value;
      const tanggalAkhir = document.getElementById('juTanggalAkhir')?.value;
      const jam = document.getElementById('juJam')?.value.trim();
      const kelas = document.getElementById('juKelas')?.value.trim();
      const ket = document.getElementById('juKeterangan')?.value.trim();
      if (!nama || !tanggal) { showToast('Nama kegiatan asesmen dan tanggal wajib diisi!', 'warning'); return; }
      if (tanggalAkhir && tanggalAkhir < tanggal) { showToast('Tanggal selesai tidak boleh sebelum tanggal mulai!', 'warning'); return; }
      const data = {
        nama: sanitizeInput(nama), tanggal, tanggal_akhir: tanggalAkhir || '', jam: sanitizeInput(jam || ''),
        kelas: sanitizeInput(kelas || 'Semua Kelas'), keterangan: sanitizeInput(ket || '')
      };
      try {
        if (juEditId) {
          await db.ref(`${JU_NODE}/${juEditId}`).update({ ...data, updated_by: currentUser?.nama || 'Sistem', updated_at: firebase.database.ServerValue.TIMESTAMP });
          logActivity(`Mengubah jadwal asesmen: ${nama} (${formatDate(tanggal)})`);
          showToast('✅ Jadwal asesmen diperbarui!', 'success');
        } else {
          await db.ref(JU_NODE).push({ ...data, created_by: currentUser?.nama || 'Sistem', created_at: firebase.database.ServerValue.TIMESTAMP });
          logActivity(`Menambah jadwal asesmen: ${nama} (${formatDate(tanggal)})`);
          showToast('✅ Jadwal asesmen disimpan!', 'success');
        }
        juBatalEdit();
        loadJadwalUjian();
      } catch (e) { console.error('Error simpan jadwal asesmen:', e); showToast('Gagal menyimpan jadwal asesmen', 'error'); }
    }

    async function juSimpanAturan() {
      if (!juIsEditor()) { showToast('⛔ Hanya Admin/Kepsek yang bisa mengubah aturan', 'error'); return; }
      const kategori = document.getElementById('atKategori')?.value || 'umum';
      const judul = document.getElementById('atJudul')?.value.trim();
      const isi = document.getElementById('atIsi')?.value.trim();
      if (!judul || !isi) { showToast('Judul dan isi aturan wajib diisi!', 'warning'); return; }
      try {
        if (atEditId) {
          await db.ref(`${AT_NODE}/${atEditId}`).update({
            kategori, judul: sanitizeInput(judul), isi: sanitizeInput(isi),
            updated_by: currentUser?.nama || 'Sistem', updated_at: firebase.database.ServerValue.TIMESTAMP
          });
          logActivity(`Mengubah aturan: ${judul}`);
          showToast('✅ Aturan diperbarui!', 'success');
        } else {
          const urutan = atData.length ? Math.max(...atData.map(a => a.urutan || 0)) + 1 : 1;
          await db.ref(AT_NODE).push({
            kategori, judul: sanitizeInput(judul), isi: sanitizeInput(isi), urutan,
            created_by: currentUser?.nama || 'Sistem', created_at: firebase.database.ServerValue.TIMESTAMP
          });
          logActivity(`Menambah aturan: ${judul}`);
          showToast('✅ Aturan disimpan!', 'success');
        }
        juBatalEdit();
        loadJadwalUjian();
      } catch (e) { console.error('Error simpan aturan:', e); showToast('Gagal menyimpan aturan', 'error'); }
    }

    // ---- Edit: isi form dengan data yang dipilih, simpan = update (bukan tambah baru) ----
    function juEditJadwal(id) {
      const j = juData.find(x => x.id === id);
      if (!j) return;
      juEditId = id;
      const isi = { juNama: j.nama, juTanggal: j.tanggal, juTanggalAkhir: j.tanggal_akhir, juJam: j.jam, juKelas: j.kelas === 'Semua Kelas' ? '' : j.kelas, juKeterangan: j.keterangan };
      Object.entries(isi).forEach(([el, v]) => { const e = document.getElementById(el); if (e) e.value = v || ''; });
      juAturTombol();
      document.getElementById('juFormJadwal')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      showToast('✏️ Mengubah jadwal. Ubah isian lalu tekan Perbarui.', 'info');
    }

    function juEditAturan(id) {
      const a = atData.find(x => x.id === id);
      if (!a) return;
      atEditId = id;
      const kat = document.getElementById('atKategori'); if (kat) kat.value = a.kategori || 'umum';
      const jd = document.getElementById('atJudul'); if (jd) jd.value = a.judul || '';
      const isi = document.getElementById('atIsi'); if (isi) isi.value = a.isi || '';
      juAturTombol();
      document.getElementById('juFormAturan')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      showToast('✏️ Mengubah aturan. Ubah isian lalu tekan Perbarui.', 'info');
    }

    function juBatalEdit() {
      juEditId = null; atEditId = null;
      ['juNama', 'juTanggalAkhir', 'juJam', 'juKelas', 'juKeterangan', 'atJudul', 'atIsi'].forEach(id => { const el = document.getElementById(id); if (el) el.value = ''; });
      const tgl = document.getElementById('juTanggal'); if (tgl) tgl.value = getToday();
      juAturTombol();
    }

    function juAturTombol() {
      const set = (id, teks, tampil) => { const el = document.getElementById(id); if (!el) return; if (teks) el.textContent = teks; el.style.display = tampil ? '' : 'none'; };
      set('juBtnSimpan', juEditId ? '💾 Perbarui Jadwal Asesmen' : '💾 Simpan Jadwal Asesmen', true);
      set('juBtnBatal', null, !!juEditId);
      set('juBtnImpor', null, !juEditId);
      set('atBtnSimpan', atEditId ? '💾 Perbarui Aturan' : '💾 Simpan Aturan', true);
      set('atBtnBatal', null, !!atEditId);
    }

    // ---- Ambil jadwal asesmen dari Kalender Akademik (kategori 'ujian') ----
    const JU_BULAN = { januari: 1, februari: 2, maret: 3, april: 4, mei: 5, juni: 6, juli: 7, agustus: 8, september: 9, oktober: 10, november: 11, desember: 12 };
    // Membaca "s.d. 5 Desember 2026" -> "2026-12-05" ; null bila tidak terbaca.
    function juTanggalDariKeterangan(ket) {
      const m = /s\.?d\.?\s+(\d{1,2})\s+([A-Za-z]+)\s+(\d{4})/i.exec(ket || '');
      const bln = m ? JU_BULAN[m[2].toLowerCase()] : null;
      if (!m || !bln) return null;
      return `${m[3]}-${String(bln).padStart(2, '0')}-${String(parseInt(m[1], 10)).padStart(2, '0')}`;
    }

    async function juImporKalender() {
      if (!juIsEditor()) { showToast('⛔ Hanya Admin/Kepsek yang bisa mengubah jadwal asesmen', 'error'); return; }
      try {
        const snap = await db.ref('kalender_akademik').once('value');
        const sumber = Object.values(snap.val() || {}).filter(k => k.kategori === 'ujian' && k.tanggal);
        if (!sumber.length) { showToast('Belum ada kegiatan Asesmen/Penilaian di Kalender Akademik', 'warning'); return; }
        const sudahAda = new Set(juData.map(j => `${j.nama}|${j.tanggal}`));
        const baru = sumber.filter(k => !sudahAda.has(`${k.judul}|${k.tanggal}`));
        if (!baru.length) { showToast('Semua asesmen di kalender sudah ada di jadwal', 'info'); return; }
        if (!confirm(`Ambil ${baru.length} kegiatan asesmen dari Kalender Akademik ke jadwal?`)) return;
        const updates = {};
        baru.forEach(k => {
          const akhir = juTanggalDariKeterangan(k.keterangan);
          updates[db.ref(JU_NODE).push().key] = {
            nama: k.judul, tanggal: k.tanggal, tanggal_akhir: akhir && akhir >= k.tanggal ? akhir : '',
            jam: '', kelas: 'Semua Kelas', keterangan: akhir ? '' : (k.keterangan || ''),
            created_by: currentUser?.nama || 'Sistem', created_at: firebase.database.ServerValue.TIMESTAMP
          };
        });
        await db.ref(JU_NODE).update(updates);
        logActivity(`Mengambil ${baru.length} jadwal asesmen dari Kalender Akademik`);
        showToast(`✅ ${baru.length} jadwal asesmen ditambahkan dari kalender`, 'success');
        loadJadwalUjian();
      } catch (e) { console.error('Error ambil dari kalender:', e); showToast('Gagal mengambil data dari kalender', 'error'); }
    }

    async function juHapus(node, id) {
      if (!juIsEditor()) { showToast('⛔ Hanya Admin/Kepsek yang bisa menghapus', 'error'); return; }
      if (!confirm('Yakin ingin menghapus data ini?')) return;
      try {
        await db.ref(`${node}/${id}`).remove();
        showToast('Data berhasil dihapus!', 'success');
        loadJadwalUjian();
      } catch (e) { console.error('Error hapus:', e); showToast('Gagal menghapus data', 'error'); }
    }

    function juCetak() {
      const aturan = juTab === 'aturan';
      const judul = aturan ? 'Aturan & Tata Tertib' : 'Jadwal Asesmen';
      const isi = aturan
        ? atData.map((a, i) => `<tr><td>${i + 1}</td><td>${escapeHtml(AT_KATEGORI[a.kategori] || '')}</td><td><b>${escapeHtml(a.judul || '')}</b><br>${escapeHtml(a.isi || '').replace(/\n/g, '<br>')}</td></tr>`).join('')
        : juData.map((j, i) => `<tr><td>${i + 1}</td><td>${escapeHtml(j.nama || '')}</td><td>${escapeHtml(juRentangTanggal(j))}</td><td>${escapeHtml(j.jam || '-')}</td><td>${escapeHtml(j.kelas || 'Semua Kelas')}</td><td>${escapeHtml(j.keterangan || '')}</td></tr>`).join('');
      const kepala = aturan ? '<tr><th>No</th><th>Kategori</th><th>Aturan</th></tr>' : '<tr><th>No</th><th>Kegiatan Asesmen</th><th>Tanggal</th><th>Jam</th><th>Kelas</th><th>Keterangan</th></tr>';
      const w = window.open('', '_blank');
      if (!w) { showToast('Izinkan pop-up untuk mencetak', 'warning'); return; }
      w.document.write(`<html><head><title>${judul}</title><style>body{font-family:Arial,sans-serif;padding:24px}h2{text-align:center}table{width:100%;border-collapse:collapse;font-size:13px}th,td{border:1px solid #333;padding:6px;vertical-align:top}th{background:#eee}</style></head><body><h2>${judul} - RA Mambaul Ulum</h2><table>${kepala}${isi}</table><script>window.onload=function(){window.print()}<\/script></body></html>`);
      w.document.close();
    }

    // Kartu "Asesmen Terdekat" di Dashboard: maksimal 3 jadwal yang sedang berlangsung/akan datang.
    async function juMuatDashboard() {
      const box = document.getElementById('dashboardUjianList');
      if (!box) return;
      try {
        const snap = await db.ref(JU_NODE).once('value');
        const hariIni = getToday();
        const data = Object.values(snap.val() || {})
          .filter(j => (j.tanggal_akhir || j.tanggal) >= hariIni)
          .sort((a, b) => (a.tanggal || '').localeCompare(b.tanggal || ''))
          .slice(0, 3);
        if (!data.length) {
          box.innerHTML = '<div style="text-align:center;padding:12px;color:#6b7280;">Tidak ada asesmen dalam waktu dekat</div>';
          return;
        }
        box.innerHTML = data.map(j => {
          const berlangsung = j.tanggal <= hariIni;
          const selisih = Math.round((new Date(j.tanggal + 'T00:00:00') - new Date(hariIni + 'T00:00:00')) / 86400000);
          const label = berlangsung ? '🟠 Sedang berlangsung' : (selisih === 1 ? '🔵 Besok' : `🔵 ${selisih} hari lagi`);
          return `<div style="padding:8px 12px;background:#f8fafc;border-radius:6px;margin-bottom:4px;border-left:4px solid ${berlangsung ? '#d97706' : '#2563eb'};">
            <div style="font-size:11px;font-weight:600;color:${berlangsung ? '#d97706' : '#2563eb'};">${label}</div>
            <div><strong>${escapeHtml(j.nama || '-')}</strong> <span style="color:#6b7280;font-size:12px;">· ${escapeHtml(j.kelas || 'Semua Kelas')}</span></div>
            <div style="font-size:12px;color:#6b7280;">📅 ${escapeHtml(juRentangTanggal(j))}${j.jam ? ` · 🕘 ${escapeHtml(j.jam)}` : ''}</div>
          </div>`;
        }).join('');
      } catch (e) {
        console.error('Error asesmen terdekat:', e);
        box.innerHTML = '<div style="text-align:center;padding:12px;color:#6b7280;">Gagal memuat jadwal asesmen</div>';
      }
    }

    // Contoh aturan awal untuk RA - bisa dihapus/diubah admin sesuai kebijakan lembaga.
    const AT_CONTOH = [
      { kategori: 'kehadiran', judul: 'Jam masuk dan pulang', isi: 'Anak diharapkan hadir sebelum kegiatan pembukaan dimulai.\nJika terlambat atau tidak hadir, orang tua/wali memberi kabar kepada wali kelas.\nIzin sakit atau keperluan keluarga disampaikan langsung atau lewat surat/pesan.' },
      { kategori: 'seragam', judul: 'Seragam dan kerapian', isi: 'Anak memakai seragam sesuai hari yang ditentukan lembaga.\nRambut, kuku, dan pakaian dijaga tetap bersih dan rapi.\nAnak membawa perlengkapan yang diminta guru (tas, tempat makan, botol minum).' },
      { kategori: 'penjemputan', judul: 'Antar-jemput anak', isi: 'Anak hanya diserahkan kepada orang tua/wali atau orang yang sudah dikenal guru.\nJika dijemput orang lain, orang tua memberi tahu wali kelas terlebih dahulu.\nOrang tua tidak masuk ruang kelas saat kegiatan belajar berlangsung.' },
      { kategori: 'kesehatan', judul: 'Kesehatan dan kebersihan', isi: 'Anak yang sedang sakit menular dianjurkan istirahat di rumah sampai sehat.\nAnak dibiasakan mencuci tangan sebelum makan dan setelah dari toilet.\nMakanan yang dibawa diusahakan sehat dan bergizi.' },
      { kategori: 'ortu', judul: 'Komunikasi dengan orang tua/wali', isi: 'Informasi dan pengumuman lembaga disampaikan lewat wali kelas atau grup resmi.\nOrang tua hadir pada pertemuan wali murid dan penerimaan rapor.\nKeluhan disampaikan dengan sopan kepada wali kelas atau kepala RA.' },
      { kategori: 'guru', judul: 'Kehadiran dan tugas guru', isi: 'Guru melakukan absen datang dan pulang lewat aplikasi.\nGuru mengisi absensi anak, jurnal mengajar, dan penilaian tepat waktu.\nGuru menjaga keselamatan dan kenyamanan anak selama di lingkungan RA.' },
      { kategori: 'ujian', judul: 'Asesmen/penilaian anak', isi: 'Penilaian anak usia dini dilakukan lewat pengamatan, catatan anekdot, dan hasil karya, bukan tes tertulis yang membebani.\nJadwal asesmen diumumkan kepada orang tua/wali sebelum pelaksanaan.\nHasil asesmen dilaporkan dalam rapor narasi.' }
    ];

    async function juIsiAturanContoh() {
      if (!juIsEditor()) { showToast('⛔ Hanya Admin/Kepsek yang bisa mengubah aturan', 'error'); return; }
      if (atData.length && !confirm(`Sudah ada ${atData.length} aturan. Tambahkan ${AT_CONTOH.length} contoh aturan di bawahnya?`)) return;
      try {
        let urutan = atData.length ? Math.max(...atData.map(a => a.urutan || 0)) : 0;
        const updates = {};
        AT_CONTOH.forEach(a => {
          urutan++;
          updates[db.ref(AT_NODE).push().key] = {
            ...a, urutan, created_by: currentUser?.nama || 'Sistem', created_at: firebase.database.ServerValue.TIMESTAMP
          };
        });
        await db.ref(AT_NODE).update(updates);
        logActivity('Mengisi contoh aturan standar RA');
        showToast('✅ Contoh aturan ditambahkan. Silakan ubah sesuai kebijakan RA.', 'success');
        loadJadwalUjian();
      } catch (e) { console.error('Error isi contoh aturan:', e); showToast('Gagal menambahkan contoh aturan', 'error'); }
    }

    // ============================================================
    // PORTAL ORANG TUA: bagian "Info Sekolah" (hanya baca)
    // Dipanggil dari tampilkanDataPortal() di 01-auth.js.
    // - Jadwal asesmen: yang sedang berlangsung/akan datang (maks. 5), disaring sesuai kelas anak.
    // - Aturan: semua kategori KECUALI "Aturan Guru" (internal), dalam lipatan yang bisa dibuka.
    // ============================================================
    function juCocokKelas(kelasJadwal, kelasAnak) {
      const jk = (kelasJadwal || '').trim().toLowerCase();
      if (!jk || jk === 'semua kelas' || jk === 'semua') return true;
      const bersih = t => t.trim().replace(/^(kelas|kelompok)\s+/, '');
      const ka = bersih((kelasAnak || '').toLowerCase());
      if (!ka) return true; // kelas anak tidak diketahui: tampilkan saja
      return jk.split(/[,;/&+]|\bdan\b/).some(t => bersih(t) === ka);
    }

    async function juPortalHtml(kelasAnak) {
      const [jSnap, aSnap] = await Promise.all([db.ref(JU_NODE).once('value'), db.ref(AT_NODE).once('value')]);
      const hariIni = getToday();
      const jadwal = Object.values(jSnap.val() || {})
        .filter(j => j.tanggal && (j.tanggal_akhir || j.tanggal) >= hariIni && juCocokKelas(j.kelas, kelasAnak))
        .sort((a, b) => a.tanggal.localeCompare(b.tanggal))
        .slice(0, 5);
      const aturan = Object.values(aSnap.val() || {})
        .filter(a => a.kategori !== 'guru')
        .sort((a, b) => (a.urutan || 0) - (b.urutan || 0));

      const jadwalHtml = jadwal.length ? jadwal.map(j => {
        const berlangsung = j.tanggal <= hariIni;
        const warna = berlangsung ? '#d97706' : '#2563eb';
        return `<div style="background:#f8fafc;border-left:4px solid ${warna};border-radius:8px;padding:8px 12px;margin-bottom:6px;">
          <div style="font-size:10px;font-weight:600;color:${warna};">${berlangsung ? '🟠 Sedang berlangsung' : '🔵 Akan datang'}</div>
          <div style="font-weight:600;font-size:13px;">${escapeHtml(j.nama || '-')}</div>
          <div style="font-size:11px;color:#6b7280;">📅 ${escapeHtml(juRentangTanggal(j))}${j.jam ? ` · 🕘 ${escapeHtml(j.jam)}` : ''}</div>
          ${j.keterangan ? `<div style="font-size:11px;color:#6b7280;">${escapeHtml(j.keterangan)}</div>` : ''}
        </div>`;
      }).join('') : '<p style="font-size:12px;color:#6b7280;">Belum ada jadwal asesmen dalam waktu dekat.</p>';

      const aturanHtml = aturan.length ? aturan.map(a => `<div style="margin-bottom:10px;">
          <div style="font-size:10px;font-weight:600;color:#059669;">${escapeHtml(AT_KATEGORI[a.kategori] || 'Umum')}</div>
          <div style="font-weight:600;font-size:13px;">${escapeHtml(a.judul || '-')}</div>
          <div style="font-size:12px;color:#374151;white-space:pre-line;">${escapeHtml(a.isi || '')}</div>
        </div>`).join('') : '<p style="font-size:12px;color:#6b7280;">Belum ada aturan yang ditampilkan.</p>';

      return `<div id="portalSecInfo" style="margin-top:14px;">
        <p style="font-size:13px;font-weight:700;color:#374151;margin-bottom:6px;">📝 Jadwal Asesmen</p>
        ${jadwalHtml}
        <details style="margin-top:10px;background:#f0fdf4;border-radius:12px;padding:10px 14px;">
          <summary style="font-size:13px;font-weight:700;color:#065f46;cursor:pointer;">📜 Aturan & Tata Tertib</summary>
          <div style="margin-top:10px;">${aturanHtml}</div>
        </details>
      </div>`;
    }
