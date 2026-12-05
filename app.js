
      (function () {
        var root = document.documentElement;

        /* ---------- Tema: ikut sistem dulu, bisa diganti manual ---------- */
        if (window.matchMedia && !window.matchMedia('(prefers-color-scheme: dark)').matches) {
          root.setAttribute('data-theme', 'light');
        }
        var themeBtns = document.querySelectorAll('[data-theme-toggle]');
        for (var t = 0; t < themeBtns.length; t++) {
          themeBtns[t].addEventListener('click', function () {
            root.setAttribute('data-theme', root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark');
          });
        }

        /* ---------- Tanggal hari ini (waktu perangkat) ---------- */
        try {
          var todayLabel = document.getElementById('todayLabel');
          todayLabel.textContent = new Date().toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
        } catch (e) {}

        var lockScreen = document.getElementById('lockScreen');
        var dashScreen = document.getElementById('dashScreen');

        /* ---------- Boot loading ---------- */
        var boot = document.getElementById('boot');
        var bootFill = document.getElementById('bootFill');
        var bootPct = document.getElementById('bootPct');
        var bootStatus = document.getElementById('bootStatus');
        var bootSteps = [
          [0, 'MENYIAPKAN PANEL…'],
          [30, 'MEMUAT DAFTAR PROYEK…'],
          [58, 'MENGECEK PINTASAN TOOLS…'],
          [80, 'MENYUSUN SIDEBAR…'],
          [94, 'HAMPIR SIAP…']
        ];
        var bootVal = 0;
        var bootTimer = setInterval(function () {
          bootVal += Math.random() * 12 + 5;
          if (bootVal >= 100) {
            bootVal = 100;
            clearInterval(bootTimer);
            bootFill.style.width = '100%';
            bootPct.textContent = '100%';
            bootStatus.textContent = 'SELESAI';
            setTimeout(function () {
              boot.classList.add('done');
              if (hasValidSession()) {
                unlock();
              } else {
                clearSession();
                lockScreen.classList.add('on');
              }
            }, 300);
          } else {
            bootFill.style.width = bootVal + '%';
            bootPct.textContent = Math.floor(bootVal) + '%';
            for (var s = bootSteps.length - 1; s >= 0; s--) {
              if (bootVal >= bootSteps[s][0]) { bootStatus.textContent = bootSteps[s][1]; break; }
            }
          }
        }, 120);

        /* ============================================================
           LOGIN GOOGLE — Client ID Web dari Google Cloud Console,
           origin https://navhub.my.id terdaftar sebagai
           Authorized JavaScript origin.
           ============================================================ */
        var GOOGLE_CLIENT_ID = '169110811522-f0sdlg0d7lu1jakgohgm7c8f9o01dqbt.apps.googleusercontent.com';
        var ALLOWED_EMAIL = 'nauvalhe23@gmail.com';
        /* Sesi login tersimpan di perangkat: berakhir hanya bila tidak
           aktif selama 30 hari. Tidak ada kunci otomatis lain. */
        var SESSION_KEY = 'navhub_session_v1';
        var SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000;
        var lastSessionWrite = 0;
        var loginStatus = document.getElementById('loginStatus');
        var googleFallback = document.getElementById('googleFallback');
        var gisReady = false;

        function setLoginStatus(msg, isErr) {
          loginStatus.textContent = msg || '';
          loginStatus.className = 'login-status' + (isErr ? ' err' : '');
        }
        function decodeJwtPayload(token) {
          try {
            var part = token.split('.')[1];
            part = part.replace(/-/g, '+').replace(/_/g, '/');
            while (part.length % 4) part += '=';
            var json = decodeURIComponent(atob(part).split('').map(function (c) {
              return '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2);
            }).join(''));
            return JSON.parse(json);
          } catch (e) { return null; }
        }
        /* ---------- Sesi tersimpan (localStorage, 30 hari tidak aktif) ---------- */
        function saveSession(email) {
          try {
            localStorage.setItem(SESSION_KEY, JSON.stringify({ email: email, lastActive: Date.now() }));
            lastSessionWrite = Date.now();
          } catch (e) {}
        }
        function readSession() {
          try {
            var raw = localStorage.getItem(SESSION_KEY);
            if (!raw) return null;
            var data = JSON.parse(raw);
            if (!data || String(data.email || '').toLowerCase() !== ALLOWED_EMAIL) return null;
            if (typeof data.lastActive !== 'number') return null;
            if (Date.now() - data.lastActive > SESSION_TTL_MS) {
              try { localStorage.removeItem(SESSION_KEY); } catch (e) {}
              return null;
            }
            return data;
          } catch (e) { return null; }
        }
        function hasValidSession() { return !!readSession(); }
        function touchSession(force) {
          var now = Date.now();
          if (!force && now - lastSessionWrite < 60000) return;
          var s = readSession();
          if (!s) return;
          saveSession(s.email);
        }
        function clearSession() {
          try { localStorage.removeItem(SESSION_KEY); } catch (e) {}
          lastSessionWrite = 0;
        }
        function handleGoogleCredential(response) {
          if (!response || !response.credential) { setLoginStatus('LOGIN GAGAL', true); return; }
          var payload = decodeJwtPayload(response.credential);
          var email = payload && payload.email ? String(payload.email).toLowerCase() : '';
          if (email === ALLOWED_EMAIL && payload.email_verified !== false) {
            setLoginStatus('');
            saveSession(email);
            unlock();
          } else {
            try { if (window.google && google.accounts && google.accounts.id) google.accounts.id.disableAutoSelect(); } catch (e) {}
            setLoginStatus('AKUN TIDAK DIIZINKAN', true);
          }
        }
        window.handleGoogleCredential = handleGoogleCredential;

        function initGoogle() {
          if (!(window.google && google.accounts && google.accounts.id)) return false;
          if (!GOOGLE_CLIENT_ID || GOOGLE_CLIENT_ID.indexOf('GANTI_DENGAN_') === 0) return false;
          try {
            google.accounts.id.initialize({
              client_id: GOOGLE_CLIENT_ID,
              callback: handleGoogleCredential,
              auto_select: false,
              cancel_on_tap_outside: true
            });
            google.accounts.id.renderButton(document.getElementById('gisButton'), {
              theme: 'outline', size: 'large', shape: 'pill', text: 'signin_with', locale: 'id', width: 280
            });
            gisReady = true;
            googleFallback.classList.add('hidden');
            return true;
          } catch (e) { return false; }
        }
        var gisTries = 0;
        var gisTimer = setInterval(function () {
          gisTries++;
          if (initGoogle() || gisTries > 40) clearInterval(gisTimer);
        }, 250);
        googleFallback.addEventListener('click', function () {
          if (!initGoogle()) setLoginStatus('LOGIN BELUM SIAP', true);
        });

        function unlock() {
          setLoginStatus('');
          lockScreen.classList.remove('on');
          dashScreen.classList.add('on');
          loadCards();
          touchSession(true);
        }
        function doRelock() {
          clearSession();
          try { if (window.google && google.accounts && google.accounts.id) google.accounts.id.disableAutoSelect(); } catch (e) {}
          setLoginStatus('');
          closeSidebar();
          closeProfile();
          dashScreen.classList.remove('on');
          lockScreen.classList.add('on');
        }
        document.getElementById('sideLockBtn').addEventListener('click', doRelock);
        document.getElementById('menuLockBtn').addEventListener('click', doRelock);
        /* Aktivitas memperbarui waktu aktif terakhir sesi (maks. 1×/menit),
           supaya hitungan 30 hari berjalan sejak pemakaian terakhir. */
        document.addEventListener('pointerdown', function () {
          if (dashScreen.classList.contains('on')) touchSession(false);
        });
        document.addEventListener('keydown', function () {
          if (dashScreen.classList.contains('on')) touchSession(false);
        });
        document.addEventListener('visibilitychange', function () {
          if (!document.hidden && dashScreen.classList.contains('on')) touchSession(true);
        });

        /* ---------- Sidebar: laci di HP ---------- */
        var sidebar = document.getElementById('sidebar');
        var scrim = document.getElementById('scrim');
        function closeSidebar() {
          sidebar.classList.remove('open');
          scrim.classList.remove('show');
        }
        document.getElementById('burgerBtn').addEventListener('click', function () {
          sidebar.classList.add('open');
          scrim.classList.add('show');
        });
        scrim.addEventListener('click', closeSidebar);

        /* ---------- Menu profil pojok kanan atas ---------- */
        var profileWrap = document.getElementById('profileWrap');
        var profileBtn = document.getElementById('profileBtn');
        function closeProfile() {
          profileWrap.classList.remove('open');
          profileBtn.setAttribute('aria-expanded', 'false');
        }
        profileBtn.addEventListener('click', function (e) {
          e.stopPropagation();
          var open = profileWrap.classList.toggle('open');
          profileBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
        });
        document.addEventListener('click', function (e) {
          if (!profileWrap.contains(e.target)) closeProfile();
        });
        document.addEventListener('keydown', function (e) {
          if (e.key === 'Escape') { closeProfile(); closeSidebar(); }
        });

        /* ---------- Skeleton -> kartu asli ---------- */
        var skelGrid = document.getElementById('skelGrid');
        var cardGrid = document.getElementById('cardGrid');
        var cardsLoaded = false;
        function loadCards() {
          if (cardsLoaded) return;
          cardsLoaded = true;
          setTimeout(function () {
            skelGrid.style.display = 'none';
            cardGrid.hidden = false;
            requestAnimationFrame(function () {
              requestAnimationFrame(function () { cardGrid.classList.add('ready'); });
            });
          }, 850);
        }

        /* ---------- Aktivitas sesi (di memori, sesi ini saja) ---------- */
        var actList = document.getElementById('actList');
        var actEmpty = document.getElementById('actEmpty');
        function logActivity(name) {
          actEmpty.style.display = 'none';
          var li = document.createElement('li');
          var dot = document.createElement('span');
          dot.className = 'dot';
          var an = document.createElement('span');
          an.className = 'an';
          an.textContent = 'Membuka ' + name;
          var time = document.createElement('time');
          try {
            time.textContent = new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
          } catch (e) { time.textContent = ''; }
          li.appendChild(dot);
          li.appendChild(an);
          li.appendChild(time);
          actList.insertBefore(li, actList.firstChild);
          while (actList.children.length > 5) actList.removeChild(actList.lastChild);
        }
        var tracked = document.querySelectorAll('[data-track]');
        for (var tr = 0; tr < tracked.length; tr++) {
          tracked[tr].addEventListener('click', function () { logActivity(this.getAttribute('data-track')); });
        }

        /* ---------- Loading saat membuka tool ---------- */
        var loader = document.getElementById('loader');
        var loadFill = document.getElementById('loadFill');
        var loadPct = document.getElementById('loadPct');
        var loaderTitle = document.getElementById('loaderTitle');
        var toast = document.getElementById('toast');
        var toastTimer = null;
        var loading = false;

        function showToast(msg) {
          toast.textContent = msg;
          toast.classList.add('show');
          clearTimeout(toastTimer);
          toastTimer = setTimeout(function () { toast.classList.remove('show'); }, 2000);
        }
        function openTool(name, url) {
          if (loading) return;
          /* Tanpa URL tujuan yang nyata, jangan pura-pura membuka:
             beri tahu terus terang bahwa pintasannya belum terhubung. */
          if (!url) {
            showToast(name + ' belum tersedia');
            return;
          }
          /* Buka tab baru LANGSUNG di dalam gestur ketuk — window.open yang
             ditunda sampai loader selesai diblokir Chrome HP sebagai popup. */
          window.open(url, '_blank', 'noopener');
          loading = true;
          loaderTitle.textContent = 'Membuka ' + name;
          loader.classList.add('on');
          var v = 0;
          loadFill.style.width = '0%';
          loadPct.textContent = '0%';
          var iv = setInterval(function () {
            v += Math.random() * 16 + 7;
            if (v >= 100) {
              v = 100;
              clearInterval(iv);
              loadFill.style.width = '100%';
              loadPct.textContent = '100%';
              setTimeout(function () {
                loader.classList.remove('on');
                loading = false;
                logActivity(name);
              }, 240);
            } else {
              loadFill.style.width = v + '%';
              loadPct.textContent = Math.floor(v) + '%';
            }
          }, 95);
        }
        var subLinks = document.querySelectorAll('.subtool[href]');
        /* Android: jadikan tautan subtool sebagai tautan intent langsung ke
           aplikasi Muse utama (com.facebook.aura), supaya ketukan membuka
           aplikasi tanpa pilihan 2 Muse dan tanpa perantara JavaScript.
           Kalau paket tidak ada, fallback membuka tautan https biasa.
           Desktop tidak kena: tetap tautan web. */
        if (/Android/i.test(navigator.userAgent)) {
          for (var s = 0; s < subLinks.length; s++) {
            var iu = subLinks[s].getAttribute('data-intent');
            if (iu) { subLinks[s].setAttribute('href', iu); subLinks[s].removeAttribute('target'); }
          }
        }
        for (var s = 0; s < subLinks.length; s++) {
          subLinks[s].addEventListener('click', function () { logActivity(this.getAttribute('data-log') || 'Hub Tools'); });
        }
        var openers = document.querySelectorAll('[data-open]');
        for (var o = 0; o < openers.length; o++) {
          openers[o].addEventListener('click', function () { openTool(this.getAttribute('data-open'), this.getAttribute('data-url')); });
        }

        /* ---------- Filter: kategori sidebar + pencarian ---------- */
        var searchInput = document.getElementById('searchInput');
        var emptyState = document.getElementById('emptyState');
        var emptyQuery = document.getElementById('emptyQuery');
        var countLabel = document.getElementById('countLabel');
        var cards = cardGrid.querySelectorAll('.card');
        var activeCat = 'semua';

        function applyFilter() {
          exitMonitorViews();
          var q = searchInput.value.trim().toLowerCase();
          var visible = 0;
          for (var i = 0; i < cards.length; i++) {
            var card = cards[i];
            var catOk = activeCat === 'semua' || card.getAttribute('data-cat') === activeCat;
            var nameMatch = !q || card.getAttribute('data-name').indexOf(q) !== -1;
            var subs = card.querySelectorAll('.subtool');
            var subVisible = 0;
            for (var j = 0; j < subs.length; j++) {
              var sm = catOk && (!q || nameMatch || subs[j].getAttribute('data-name').indexOf(q) !== -1);
              subs[j].style.display = sm ? '' : 'none';
              if (sm) subVisible++;
            }
            var show = catOk && (nameMatch || subVisible > 0);
            card.style.display = show ? '' : 'none';
            if (show) visible += subs.length ? (q ? subVisible : 5) : 1;
          }
          countLabel.textContent = visible + ' PINTASAN';
          emptyState.classList.toggle('show', visible === 0);
          emptyQuery.textContent = '“' + (searchInput.value.trim() || 'kategori ini') + '”';
        }
        searchInput.addEventListener('input', applyFilter);

        var sideItems = document.querySelectorAll('.side-item[data-cat]');
        for (var si = 0; si < sideItems.length; si++) {
          sideItems[si].addEventListener('click', function () {
            for (var x = 0; x < sideItems.length; x++) sideItems[x].classList.remove('active');
            this.classList.add('active');
            activeCat = this.getAttribute('data-cat');
            applyFilter();
            closeSidebar();
          });
        }

        /* ---------- Tampilan Monitor: 1 kartu -> daftar -> detail ---------- */
        var monStore = { status: null, err: null, state: {} };
        var secLabel = document.querySelector('.sec-label');
        var monitorView = document.getElementById('monitorView');
        var monitorDetail = document.getElementById('monitorDetail');
        var monitorGrid = document.getElementById('monitorGrid');
        var detailTitle = document.getElementById('detailTitle');
        var detailSub = document.getElementById('detailSub');
        var detailRows = document.getElementById('detailRows');
        var detailOpen = document.getElementById('detailOpen');
        var currentDetail = null;

        function exitMonitorViews() {
          monitorView.hidden = true;
          monitorDetail.hidden = true;
          cardGrid.hidden = false;
          if (secLabel) secLabel.style.display = '';
        }
        function showMonitorView() {
          cardGrid.hidden = true;
          if (secLabel) secLabel.style.display = 'none';
          emptyState.classList.remove('show');
          monitorDetail.hidden = true;
          monitorView.hidden = false;
          logActivity('Monitor');
        }
        document.getElementById('monitorCard').addEventListener('click', showMonitorView);
        document.getElementById('monitorBack').addEventListener('click', function () { exitMonitorViews(); applyFilter(); });
        document.getElementById('detailBack').addEventListener('click', function () { monitorDetail.hidden = true; monitorView.hidden = false; });
        monitorGrid.addEventListener('click', function (ev) {
          var t = ev.target && ev.target.closest ? ev.target.closest('[data-mon]') : null;
          if (!t) return;
          var key = t.getAttribute('data-mon');
          var m = MONITOR_META[key];
          /* Kartu yang punya URL langsung dibuka — tanpa layar detail perantara.
             Hanya Muse AI (tanpa URL) yang tetap menampilkan detail. */
          if (m && m.url) { openTool(m.name, m.url); return; }
          showMonitorDetail(key);
        });
        detailOpen.addEventListener('click', function () {
          if (currentDetail) openTool(currentDetail.name, currentDetail.url);
        });

        function fmtInt(n) { if (n === null || n === undefined) return '—'; return Number(n).toLocaleString('id-ID'); }
        function fmtMB(b) { if (b === null || b === undefined) return '—'; return (b / 1048576).toLocaleString('id-ID', { maximumFractionDigits: 1 }) + ' MB'; }
        function fmtGB(b) { if (b === null || b === undefined) return '—'; return (b / 1073741824).toLocaleString('id-ID', { maximumFractionDigits: 2 }) + ' GB'; }
        function fmtWIB(iso) {
          try { return new Date(iso).toLocaleString('id-ID', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Jakarta' }) + ' WIB'; }
          catch (e) { return String(iso); }
        }
        function rowHtml(k, v, cls) { return '<div class="mrow"><span class="k">' + k + '</span><span class="v' + (cls ? ' ' + cls : '') + '">' + v + '</span></div>'; }
        function noteHtml(t) { return '<div class="mnote">' + t + '</div>'; }
        function maintenanceRows() {
          var mt = (monStore.status || {}).maintenance;
          if (!mt || mt.error) return noteHtml('Data perawatan belum tersedia.');
          var out = '';
          [['Toko', mt.toko], ['Inventory', mt.inventory]].forEach(function (pair) {
            var r = pair[1];
            if (!r || !r.lastKeepaliveAt) { out += rowHtml('Terakhir dirawat — ' + pair[0], 'Belum ada data'); return; }
            out += rowHtml('Terakhir dirawat — ' + pair[0], fmtWIB(r.lastKeepaliveAt));
            var aman = new Date(new Date(r.lastKeepaliveAt).getTime() + 7 * 86400000);
            var daysLeft = (aman - new Date()) / 86400000;
            var cls = daysLeft < 0 ? 'bad' : (daysLeft < 1 ? 'warn' : 'ok');
            out += rowHtml('Aman sampai — ' + pair[0], fmtWIB(aman.toISOString()), cls);
          });
          return out;
        }
        var MONITOR_META = {
          'supabase': { name: 'Monitor Supabase', url: '/tools/monitor-infra/' },
          'vercel': { name: 'Monitor Vercel', url: '/tools/monitor-vercel/' },
          'cloudflare': { name: 'Monitor Cloudflare', url: '/tools/monitor-cloudflare/' },
          'inventory-errors': { name: 'Error Inventory API', url: '/tools/monitor-inventory-errors/' },
          'appsscript': { name: 'Kuota Apps Script', url: '/tools/monitor-apps-script/' },
          'firebase': { name: 'Monitor Firebase', url: '/tools/monitor-firebase/' },
          'visitors': { name: 'Pengunjung', url: '/tools/monitor-pengunjung/' },
          'skills': { name: 'Monitor Skills AI', url: '/tools/monitor-skills/' },
          'muse-ai': { name: 'Monitor Muse AI', url: null }
        };
        function showMonitorDetail(key) {
          var m = MONITOR_META[key]; if (!m) return;
          var d = monStore.status, e = monStore.err, st = monStore.state[key];
          detailTitle.textContent = m.name;
          detailSub.textContent = st === 'ok' ? 'Sehat' : (st === 'warn' ? 'Ada yang perlu dicek' : (st === 'bad' ? 'Error / belum terhubung' : 'Memuat status…'));
          var html = '';
          if (key === 'muse-ai') {
            html = noteHtml('Segera hadir — pemantau Muse AI belum tersedia.');
          } else if (key === 'supabase') {
            if (!d) { html = noteHtml('Memuat data…'); }
            else {
              var s = d.supabase || {}, inv = d.inventory || {};
              html += rowHtml('Toko — Produk', fmtInt(s.products));
              html += rowHtml('Toko — Varian', fmtInt(s.variants));
              html += rowHtml('Toko — Ukuran DB', fmtMB(s.dbSizeBytes));
              html += rowHtml('Inventory — Stok Akun', fmtInt(inv.stokAkun));
              html += rowHtml('Inventory — Supplier', fmtInt(inv.supplier));
              html += rowHtml('Inventory — Ukuran DB', fmtMB(inv.dbSizeBytes));
              html += maintenanceRows();
            }
          } else if (key === 'vercel') {
            if (!d) { html = noteHtml('Memuat data…'); }
            else {
              var v = d.vercel || {};
              html += rowHtml('Deploy bulan ini', fmtInt(v.deploymentsThisMonth));
              html += rowHtml('Deploy hari ini', fmtInt(v.deploymentsToday));
              html += rowHtml('Build gagal', fmtInt(v.buildsFailed));
              html += rowHtml('Bandwidth bulan ini', fmtGB(v.bandwidthBytes));
              html += rowHtml('Request', fmtInt(v.requests));
            }
          } else if (key === 'cloudflare') {
            if (!d) { html = noteHtml('Memuat data…'); }
            else {
              var c = d.cloudflare || {};
              var week = (c.daily || []).reduce(function (a, x) { return a + (x.requests || 0); }, 0);
              html += rowHtml('Request hari ini', fmtInt(c.totalRequests) + ' / ' + fmtInt(c.quota || 100000));
              html += rowHtml('Error hari ini', fmtInt(c.totalErrors));
              html += rowHtml('Total 7 hari', fmtInt(week));
            }
          } else if (key === 'inventory-errors') {
            if (!e) { html = noteHtml('Memuat data…'); }
            else { html += rowHtml('Error 24 jam terakhir', fmtInt(e.total24h)); }
          } else if (key === 'appsscript') {
            if (!d) { html = noteHtml('Memuat data…'); }
            else {
              var a = d.appsScript || {};
              html += rowHtml('Estimasi hari ini', (a.totalMinutes === null || a.totalMinutes === undefined ? '—' : Number(a.totalMinutes).toLocaleString('id-ID', { maximumFractionDigits: 1 }) + ' mnt'));
              html += rowHtml('Persentase', (a.percent === null || a.percent === undefined ? '—' : Number(a.percent).toLocaleString('id-ID', { maximumFractionDigits: 1 }) + '%'));
              html += rowHtml('Tanggal', a.date || '—');
              html += noteHtml('ESTIMASI — durasi resmi tidak bisa dibaca Google.');
            }
          } else if (key === 'skills') {
            html = noteHtml('Memuat data…');
            detailRows.innerHTML = html;
            fetch('/tools/monitor-skills/data.json', { cache: 'no-store' }).then(function (r) { return r.json(); }).then(function (sj) {
              if (currentDetail !== m) return;
              var items = sj.items || [];
              var c = { 'Sistem': 0, 'Custom': 0, 'Konektor': 0 };
              items.forEach(function (it) { if (c[it.jenis] !== undefined) c[it.jenis]++; });
              var h = '';
              h += rowHtml('Total skill', fmtInt(sj.total !== undefined && sj.total !== null ? sj.total : items.length));
              h += rowHtml('Sistem', fmtInt(c['Sistem']));
              h += rowHtml('Custom', fmtInt(c['Custom']));
              h += rowHtml('Konektor', fmtInt(c['Konektor']));
              h += rowHtml('Terakhir diperbarui', sj.updatedAt ? fmtWIB(sj.updatedAt) : '—');
              detailRows.innerHTML = h;
            }).catch(function () {
              if (currentDetail !== m) return;
              detailRows.innerHTML = noteHtml('Data skill belum bisa dimuat — buka halamannya untuk detail.');
            });
          } else if (key === 'visitors') {
            if (!d) { html = noteHtml('Memuat data…'); }
            else {
              var v = d.visitors || {};
              var t = v.today || {};
              html += rowHtml('Hari ini — Pengunjung Unik', fmtInt(t.uniques));
              html += rowHtml('Hari ini — Page View', fmtInt(t.pageViews));
              html += rowHtml('Hari ini — Request', fmtInt(t.requests));
              var days = v.days || [];
              var last7 = days.slice(-7);
              var s7u = 0, s7p = 0, s7r = 0;
              last7.forEach(function (x) { s7u += x.uniques || 0; s7p += x.pageViews || 0; s7r += x.requests || 0; });
              html += rowHtml('7 hari — Pengunjung Unik', fmtInt(s7u));
              html += rowHtml('7 hari — Page View', fmtInt(s7p));
              html += rowHtml('7 hari — Request', fmtInt(s7r));
            }
          } else if (key === 'firebase') {
            if (!d) { html = noteHtml('Memuat data…'); }
            else {
              var f = d.firebase || {};
              html += rowHtml('Project', 'catatan-keuangan-e5047');
              html += noteHtml(f.error ? 'Belum terhubung — Monitoring API butuh billing di proyek Firebase (ditunda).' : 'Terhubung.');
            }
          }
          detailRows.innerHTML = html;
          currentDetail = m;
          if (m.url) { detailOpen.hidden = false; detailOpen.textContent = 'Buka ' + m.name; }
          else { detailOpen.hidden = true; }
          monitorView.hidden = true;
          monitorDetail.hidden = false;
        }

        /* ---------- Keyboard ---------- */
        document.addEventListener('keydown', function (e) {
          if (dashScreen.classList.contains('on') && e.key === '/' && document.activeElement !== searchInput) {
            e.preventDefault();
            searchInput.focus();
          }
        });

        /* ---------- Tanda status monitor di kartu ----------
           Ambil /api/status + /api/inventory-errors dari Worker monitor lalu
           pasang titik warna di kartu monitor: hijau sehat, kuning ada yang
           perlu dicek, merah error/belum terhubung. Kalau API gagal dimuat,
           titik tidak muncul (kartu tetap seperti biasa). */
        (function monitorDots() {
          var STATUS_API = 'https://raja-stok-monitor.nauvalhe23.workers.dev/api/status';
          var ERR_API = 'https://raja-stok-monitor.nauvalhe23.workers.dev/api/inventory-errors';
          function setDot(key, cls, title) {
            var card = document.querySelector('[data-status="' + key + '"]');
            if (!card) return;
            var dot = card.querySelector('.status-dot');
            if (!dot) {
              dot = document.createElement('span');
              dot.className = 'status-dot';
              card.appendChild(dot);
            }
            dot.className = 'status-dot show ' + cls + ((key === 'monitor' && cls === 'bad') ? ' blink' : '');
            dot.title = title || '';
          }
          function statusOf(section, warnFn) {
            if (!section || !section.configured) return ['bad', 'Belum terhubung — buka halamannya untuk detail.'];
            if (section.error) return ['bad', 'Error: ' + section.error];
            if (warnFn) {
              var w = warnFn(section);
              if (w) return ['warn', w];
            }
            return ['ok', 'Sehat'];
          }
          function applyStatus(d) {
            monStore.status = d;
            var cf = d.cloudflare || {};
            var healthBad = false;
            if (d.health) {
              for (var k in d.health) {
                if (d.health[k] && d.health[k].ok === false) { healthBad = true; break; }
              }
            }
            var r = statusOf(d.supabase, function () {
              if ((cf.totalErrors || 0) > 0) return 'Ada ' + cf.totalErrors + ' error Worker hari ini.';
              if (healthBad) return 'Ada layanan yang tidak merespons.';
              return null;
            });
            setDot('supabase', r[0], r[1]);
            monStore.state['supabase'] = r[0];
            r = statusOf(d.vercel, function (v) {
              if ((v.buildsFailed || 0) > 0) return 'Ada ' + v.buildsFailed + ' build gagal bulan ini.';
              if (v.usageRequestsError || v.usageBuildsError) return 'Sebagian data pemakaian tidak kebaca.';
              return null;
            });
            setDot('vercel', r[0], r[1]);
            monStore.state['vercel'] = r[0];
            r = statusOf(cf, function (c) {
              if ((c.totalErrors || 0) > 0) return 'Ada ' + c.totalErrors + ' error Worker hari ini.';
              return null;
            });
            setDot('cloudflare', r[0], r[1]);
            monStore.state['cloudflare'] = r[0];
            r = statusOf(d.firebase, function (f) {
              if (f.readsToday !== null && f.readsToday !== undefined && f.limits && f.readsToday > f.limits.readsPerDay * 0.8) return 'Baca Firestore hari ini sudah ' + Math.round(f.readsToday / f.limits.readsPerDay * 100) + '% dari jatah.';
              if (f.writesToday !== null && f.writesToday !== undefined && f.limits && f.writesToday > f.limits.writesPerDay * 0.8) return 'Tulis Firestore hari ini sudah ' + Math.round(f.writesToday / f.limits.writesPerDay * 100) + '% dari jatah.';
              return null;
            });
            setDot('firebase', r[0], r[1]);
            monStore.state['firebase'] = r[0];
            r = statusOf(d.appsScript, function (a) {
              if (a.percent !== null && a.percent !== undefined && a.percent > 80) return 'Kuota Apps Script sudah ' + Math.round(a.percent) + '% terpakai.';
              return null;
            });
            setDot('appsscript', r[0], r[1]);
            monStore.state['appsscript'] = r[0];
            r = statusOf(d.visitors);
            setDot('visitors', r[0], r[1]);
            monStore.state['visitors'] = r[0];
            updateMonitorAgg();
          }
          function applyErrStatus(d) {
            monStore.err = d;
            if (!d || !d.configured) { monStore.state['inventory-errors'] = 'bad'; setDot('inventory-errors', 'bad', 'Belum terhubung — buka halamannya untuk detail.'); }
            else if (d.error) { monStore.state['inventory-errors'] = 'bad'; setDot('inventory-errors', 'bad', 'Error: ' + d.error); }
            else if ((d.total24h || 0) > 0) { monStore.state['inventory-errors'] = 'warn'; setDot('inventory-errors', 'warn', 'Ada ' + d.total24h + ' error inventory-api 24 jam terakhir.'); }
            else { monStore.state['inventory-errors'] = 'ok'; setDot('inventory-errors', 'ok', 'Tidak ada error 24 jam terakhir.'); }
            updateMonitorAgg();
          }
          function updateMonitorAgg() {
            var keys = ['supabase', 'vercel', 'cloudflare', 'inventory-errors', 'appsscript', 'firebase', 'visitors', 'skills'];
            var counts = { ok: 0, warn: 0, bad: 0 }, known = 0;
            for (var i = 0; i < keys.length; i++) {
              var st = monStore.state[keys[i]];
              if (!st) continue;
              known++;
              counts[st]++;
            }
            if (!known) return;
            var worst = counts.bad ? 'bad' : (counts.warn ? 'warn' : 'ok');
            var summary = '9 monitor · ' + counts.ok + ' sehat · ' + counts.warn + ' perlu dicek · ' + counts.bad + ' error · 1 segera';
            setDot('monitor', worst, summary);
            if (known === 8) {
              var el = document.getElementById('monitorSummary');
              if (el) el.textContent = summary;
            }
          }
          function loadDots() {
            fetch(STATUS_API, { cache: 'no-store' }).then(function (res) { return res.json(); }).then(applyStatus).catch(function () {});
            fetch(ERR_API, { cache: 'no-store' }).then(function (res) { return res.json(); }).then(applyErrStatus).catch(function () {});
            fetch('/tools/monitor-skills/data.json', { cache: 'no-store' }).then(function (res) { return res.json(); }).then(function (sj) {
              var total = (sj.items || []).length;
              monStore.state['skills'] = 'ok';
              setDot('skills', 'ok', fmtInt(total) + ' skill AI terdaftar.');
              updateMonitorAgg();
            }).catch(function () {});
          }
          loadDots();
          setInterval(loadDots, 60000);
        })();
      })();
    