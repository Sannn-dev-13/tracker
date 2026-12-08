// ============================================================
// IG TRACKER - Full Script dengan Multi Bahasa (ID/EN)
// ============================================================

form.addEventListener("submit", async function (e) {
 // e.preventDefault();
  // ===== ELEMEN DOM =====
  const form = document.getElementById("uploadForm");
  const followersInput = document.getElementById("followersFile");
  const followingInput = document.getElementById("followingFile");
  const submitBtn = document.getElementById("submitBtn");

  const loadingDiv = document.getElementById("loading");
  const resultOutput = document.getElementById("resultOutput");
  const resultList = document.getElementById("resultList");
  const resultCount = document.getElementById("resultCount");
  const errorDiv = document.getElementById("errorMessage");
  const resetHiddenBtn = document.getElementById("resetHiddenBtn");

  const HIDDEN_KEY = "ig_tracker_hidden_users";

  // Sembunyikan elemen hasil saat awal
  loadingDiv.classList.add("hidden");
  resultOutput.classList.add("hidden");
  errorDiv.classList.add("hidden");

  // ============================================================
  // MULTI BAHASA
  // ============================================================

  const translations = {
    id: {
      appTitle: "📱 IG Tracker",
      appSubtitle:
        "Cari tahu siapa saja yang <strong>tidak follow balik</strong> akun Instagram kamu.",
      labelFollowers: "📁 Pilih file <strong>followers_1.json</strong>",
      labelFollowing: "📁 Pilih file <strong>following.json</strong>",
      btnSubmit: "Cek Sekarang",
      btnProcessing: "⏳ Memproses...",
      resultTitle: "📋 Daftar Akun yang Tidak Follow Balik",
      resultCount: "akun ditemukan",
      resultCountHidden:
        "akun ditemukan ({hidden} disembunyikan karena sudah ditandai unfollow)",
      noResult:
        "✅ Semua akun yang kamu follow membalas follow (atau sudah kamu tandai)!",
      statusLabel: "tidak follow balik",
      markBtn: "Sudah unfollow",
      loadingText: "Sedang memproses...",
      errorUpload: "Silakan pilih kedua file JSON (followers dan following).",
      errorServer:
        "Gagal menghubungi server. Pastikan project ini diakses lewat XAMPP (http://localhost/...) bukan Live Server, dan endpoint api/compare.php tersedia.",
      errorGeneric: "Terjadi kesalahan pada server.",
      errorFileInvalid:
        "Format JSON tidak valid. Pastikan file yang diupload benar-benar file export Instagram.",
      footerSecurity: "🔒 Data hanya diproses di server, tidak disimpan.",
      footerReset: "🔄 Reset daftar akun yang sudah ditandai unfollow",
      resetConfirm:
        "Ini akan menampilkan kembali SEMUA akun yang pernah kamu tandai 'sudah unfollow'. Lanjutkan?",
      resetSuccess:
        "Daftar tersembunyi sudah direset. Cek ulang untuk melihat hasil penuh.",
    },
    en: {
      appTitle: "📱 IG Tracker",
      appSubtitle:
        "Find out who <strong>doesn't follow you back</strong> on Instagram.",
      labelFollowers: "📁 Select <strong>followers_1.json</strong> file",
      labelFollowing: "📁 Select <strong>following.json</strong> file",
      btnSubmit: "Check Now",
      btnProcessing: "⏳ Processing...",
      resultTitle: "📋 List of Accounts That Don't Follow Back",
      resultCount: "accounts found",
      resultCountHidden:
        "accounts found ({hidden} hidden because already marked as unfollow)",
      noResult:
        "✅ All accounts you follow are following you back (or already marked)!",
      statusLabel: "doesn't follow back",
      markBtn: "Already unfollow",
      loadingText: "Processing...",
      errorUpload: "Please select both JSON files (followers and following).",
      errorServer:
        "Failed to connect to server. Make sure this project is accessed via XAMPP (http://localhost/...) not Live Server, and api/compare.php is available.",
      errorGeneric: "An error occurred on the server.",
      errorFileInvalid:
        "Invalid JSON format. Make sure the uploaded files are valid Instagram export files.",
      footerSecurity: "🔒 Data is only processed on server, not stored.",
      footerReset: "🔄 Reset list of accounts already marked as unfollow",
      resetConfirm:
        "This will show ALL accounts you've marked as 'already unfollow'. Continue?",
      resetSuccess:
        "Hidden list has been reset. Check again to see full results.",
    },
  };

  let currentLang = localStorage.getItem("ig_tracker_lang") || "id";

  function t(key) {
    return translations[currentLang]?.[key] || key;
  }

  function updateLanguage(lang) {
    currentLang = lang;
    localStorage.setItem("ig_tracker_lang", lang);

    document.querySelectorAll("[data-i18n]").forEach((el) => {
      const key = el.getAttribute("data-i18n");
      const translation = translations[lang]?.[key];
      if (translation) el.innerHTML = translation;
    });

    document.querySelectorAll(".lang-btn").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.lang === lang);
    });

    // Jika hasil sedang tampil, refresh tampilan
    if (!resultOutput.classList.contains("hidden") && window.lastResultData) {
      tampilkanHasil(window.lastResultData);
    }
  }

  // ===== EVENT LISTENER TOMBOL BAHASA =====
  document.querySelectorAll(".lang-btn").forEach((btn) => {
    btn.addEventListener("click", function () {
      updateLanguage(this.dataset.lang);
    });
  });

  // Set bahasa awal
  updateLanguage(currentLang);

  // ============================================================
  // FUNGSI UNTUK KELOLA DAFTAR "SUDAH UNFOLLOW"
  // ============================================================

  function normalizeUsername(username) {
    return username.trim().toLowerCase();
  }

  function getHiddenUsers() {
    try {
      const raw = localStorage.getItem(HIDDEN_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch (e) {
      console.error("Gagal membaca daftar tersembunyi:", e);
      return [];
    }
  }

  function addHiddenUser(username) {
    const hidden = getHiddenUsers();
    const normalized = normalizeUsername(username);
    if (!hidden.includes(normalized)) {
      hidden.push(normalized);
      localStorage.setItem(HIDDEN_KEY, JSON.stringify(hidden));
    }
  }

  function clearHiddenUsers() {
    localStorage.removeItem(HIDDEN_KEY);
  }

  // ============================================================
  // SUBMIT FORM
  // ============================================================

  form.addEventListener("submit", async function (e) {
    e.preventDefault();

    if (!followersInput.files.length || !followingInput.files.length) {
      tampilkanError(t("errorUpload"));
      return;
    }

    const formData = new FormData();
    formData.append("followers", followersInput.files[0]);
    formData.append("following", followingInput.files[0]);

    loadingDiv.classList.remove("hidden");
    resultOutput.classList.add("hidden");
    errorDiv.classList.add("hidden");
    submitBtn.disabled = true;
    submitBtn.textContent = t("btnProcessing");

    try {
      const response = await fetch("api/compare.php", {
        method: "POST",
        body: formData,
      });

      if (!response.ok) {
        throw new Error("Server merespons dengan status " + response.status);
      }

      const data = await response.json();

      loadingDiv.classList.add("hidden");
      submitBtn.disabled = false;
      submitBtn.textContent = t("btnSubmit");

      if (data.status === "success") {
        window.lastResultData = data.data;
        tampilkanHasil(data.data);
      } else {
        tampilkanError(data.message || t("errorGeneric"));
      }
    } catch (error) {
      loadingDiv.classList.add("hidden");
      submitBtn.disabled = false;
      submitBtn.textContent = t("btnSubmit");
      tampilkanError(t("errorServer"));
      console.error("Error:", error);
    }
  });

  // ============================================================
  // RESET DAFTAR TERSEMBUNYI
  // ============================================================

  if (resetHiddenBtn) {
    resetHiddenBtn.addEventListener("click", function () {
      const konfirmasi = confirm(t("resetConfirm"));
      if (konfirmasi) {
        clearHiddenUsers();
        alert(t("resetSuccess"));
        // Jika hasil sedang tampil, refresh
        if (
          !resultOutput.classList.contains("hidden") &&
          window.lastResultData
        ) {
          tampilkanHasil(window.lastResultData);
        }
      }
    });
  }

  // ============================================================
  // FUNGSI TAMPILKAN HASIL (dengan animasi bertahap)
  // ============================================================

  function tampilkanHasil(daftarAkunAsli) {
    resultList.innerHTML = "";

    const hiddenUsers = getHiddenUsers();

    const daftarAkun = (daftarAkunAsli || []).filter(
      (username) => !hiddenUsers.includes(normalizeUsername(username)),
    );

    const jumlahTersembunyi =
      (daftarAkunAsli ? daftarAkunAsli.length : 0) - daftarAkun.length;

    if (resultCount) {
      if (jumlahTersembunyi > 0) {
        const template = t("resultCountHidden");
        resultCount.textContent = `${daftarAkun.length} ${template.replace("{hidden}", jumlahTersembunyi)}`;
      } else {
        resultCount.textContent = `${daftarAkun.length} ${t("resultCount")}`;
      }
      resultCount.classList.remove("hidden");
    }

    if (daftarAkun.length === 0) {
      const emptyItem = document.createElement("div");
      emptyItem.className = "list-item";
      emptyItem.style.justifyContent = "center";
      emptyItem.style.color = "#4ade80";
      emptyItem.style.fontWeight = "600";
      emptyItem.textContent = t("noResult");
      emptyItem.style.animationDelay = "0ms";
      resultList.appendChild(emptyItem);
    } else {
      daftarAkun.forEach((username, index) => {
        const item = document.createElement("div");
        item.className = "list-item";
        item.dataset.username = normalizeUsername(username);

        const nomor = document.createElement("span");
        nomor.style.marginRight = "12px";
        nomor.style.color = "rgba(255,255,255,0.3)";
        nomor.textContent = index + 1 + ".";

        const nama = document.createElement("span");
        nama.className = "username";
        nama.textContent = "@" + username;

        const status = document.createElement("span");
        status.className = "status-label";
        status.textContent = t("statusLabel");

        const tombolTandai = document.createElement("button");
        tombolTandai.type = "button";
        tombolTandai.className = "mark-btn";
        tombolTandai.textContent = t("markBtn");
        tombolTandai.addEventListener("click", function () {
          addHiddenUser(username);
          item.style.transition = "opacity 0.3s, transform 0.3s";
          item.style.opacity = "0";
          item.style.transform = "scale(0.9)";
          setTimeout(() => {
            item.remove();
            const sisaItem = resultList.querySelectorAll(
              ".list-item[data-username]",
            ).length;
            if (resultCount) {
              if (sisaItem === 0) {
                resultCount.textContent = `0 ${t("resultCount")}`;
              } else {
                resultCount.textContent = `${sisaItem} ${t("resultCount")}`;
              }
            }
            if (sisaItem === 0) {
              const emptyItem = document.createElement("div");
              emptyItem.className = "list-item";
              emptyItem.style.justifyContent = "center";
              emptyItem.style.color = "#4ade80";
              emptyItem.style.fontWeight = "600";
              emptyItem.textContent = t("noResult");
              emptyItem.style.animationDelay = "0ms";
              resultList.appendChild(emptyItem);
            }
          }, 300);
        });

        item.appendChild(nomor);
        item.appendChild(nama);
        item.appendChild(status);
        item.appendChild(tombolTandai);

        item.style.animationDelay = index * 50 + "ms";
        resultList.appendChild(item);
      });
    }

    resultOutput.classList.remove("hidden");
    errorDiv.classList.add("hidden");
  }

  // ============================================================
  // FUNGSI TAMPILKAN ERROR
  // ============================================================

  function tampilkanError(pesan) {
    let translatedMsg = pesan;
    if (pesan && pesan.includes && pesan.includes("JSON")) {
      translatedMsg = t("errorFileInvalid");
    } else if (pesan && pesan.includes && pesan.includes("server")) {
      translatedMsg = t("errorServer");
    } else if (pesan && pesan.includes && pesan.includes("pilih")) {
      translatedMsg = t("errorUpload");
    }
    errorDiv.textContent = "❌ " + translatedMsg;
    errorDiv.classList.remove("hidden");
    resultOutput.classList.add("hidden");
    loadingDiv.classList.add("hidden");
  }
});
