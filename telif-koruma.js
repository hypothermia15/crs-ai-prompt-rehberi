/*!
 * Telif Hakkı, Kaynak Atıf Damgası ve İçerik Koruma Katmanı
 * © 2026 Doç. Dr. Miraç Barış Usta — Tüm hakları saklıdır / All Rights Reserved.
 * Not: Arama kutuları, yanıt girdileri (<input>, <textarea>) ve poliklinik/prompt
 * kopyalama düğmeleri (navigator.clipboard / geçici textarea) bu katmandan etkilenmez.
 */
(function () {
  "use strict";
  if (typeof window === "undefined" || typeof document === "undefined") return;
  if (window.__MBU_TELIF_KORUMA__) return;
  window.__MBU_TELIF_KORUMA__ = true;

  var scriptEl = document.currentScript || document.querySelector('script[src*="telif-koruma.js"]');
  var mod = (scriptEl && scriptEl.getAttribute("data-telif-mod")) || "tam";
  var sahip =
    (scriptEl && scriptEl.getAttribute("data-telif-sahip")) ||
    "Doç. Dr. Miraç Barış Usta (OMÜ Tıp Fakültesi ÇRS AD)";

  var KORUNAN_SECICILER = [
    ".board-card-q",
    ".play-prompt",
    ".answer-slot .slot-answer",
    ".srs-card-q",
    ".srs-card-a",
    "#soru-metni",
    ".soru-metni",
    "#secenekler button",
    ".secenek",
    ".pratik-kart",
    ".exam-q",
    ".exam-opt",
    ".study-card",
    ".vaka-soru",
    ".kavram-kart",
    ".savunma-kart",
    ".sim-sahne",
    ".oyun-kart",
    ".soru-kutu",
    ".myth-card",
    ".game-card",
    ".case-vignette"
  ].join(", ");

  function duzenlenebilirMi(el) {
    if (!el || el.nodeType !== 1) return false;
    var tag = (el.tagName || "").toUpperCase();
    if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return true;
    if (el.isContentEditable) return true;
    if (
      el.closest &&
      el.closest(
        'input, textarea, select, [contenteditable="true"], pre, code, .copy-safe, .prompt-xml, .not-cikti, #konsultasyonNotu, #poliklinikNotu'
      )
    ) {
      return true;
    }
    return false;
  }

  // 1. Soru/kart yüzeylerinde toplu sürükle-kopyala engeli (yalnızca "tam" kipte)
  if (mod === "tam") {
    var st = document.createElement("style");
    st.id = "mbu-telif-style";
    st.textContent =
      KORUNAN_SECICILER +
      " { -webkit-user-select: none; user-select: none; }\n" +
      "img, svg.picto-svg { -webkit-user-drag: none; user-select: none; }\n" +
      'input, textarea, select, [contenteditable="true"], pre, code, .copy-safe, .prompt-xml, .not-cikti { -webkit-user-select: text !important; user-select: text !important; }\n' +
      "@media print { * { -webkit-user-select: auto !important; user-select: auto !important; } }";
    (document.head || document.documentElement).appendChild(st);

    // Görsel ve soru kartlarında sağ tık menüsü kısıtı (bağlantılar ve girdiler hariç)
    document.addEventListener(
      "contextmenu",
      function (e) {
        var t = e.target;
        if (!t || t.nodeType !== 1) return;
        if (duzenlenebilirMi(t)) return;
        if (t.closest && t.closest("a[href]")) return;
        var tag = (t.tagName || "").toUpperCase();
        if (
          tag === "IMG" ||
          tag === "CANVAS" ||
          (t.closest && t.closest(KORUNAN_SECICILER))
        ) {
          e.preventDefault();
        }
      },
      false
    );

    // Girdi alanları dışında tüm sayfayı seçme / kaynak kaydetme kısayollarını sınırla
    document.addEventListener(
      "keydown",
      function (e) {
        if (!(e.ctrlKey || e.metaKey) || e.altKey) return;
        if (duzenlenebilirMi(e.target) || duzenlenebilirMi(document.activeElement)) return;
        var k = (e.key || "").toLowerCase();
        if (k === "u" || k === "s" || k === "a") {
          e.preventDefault();
        }
      },
      false
    );
  }

  // 2. Manuel metin kopyalamada otomatik kaynak atıf damgası (ve "tam" kipte toplu kazıma sınırı)
  document.addEventListener(
    "copy",
    function (e) {
      if (duzenlenebilirMi(e.target) || duzenlenebilirMi(document.activeElement)) return;
      if (!window.getSelection) return;
      var secim = window.getSelection();
      if (!secim || secim.isCollapsed) return;
      var anchorEl =
        secim.anchorNode &&
        (secim.anchorNode.nodeType === 1 ? secim.anchorNode : secim.anchorNode.parentElement);
      if (duzenlenebilirMi(anchorEl)) return;

      var metin = String(secim.toString() || "").trim();
      var altSinir = mod === "atif" ? 80 : 45;
      if (metin.length < altSinir) return;
      if (!e.clipboardData) return;

      var baslik = (document.title || "Eğitim Rehberi").split("—")[0].split("|")[0].trim();
      var adres = (location.origin || "") + (location.pathname || "/");
      var damga;

      if (mod === "tam" && metin.length > 900) {
        metin = metin.slice(0, 320).trim() + " […]";
        damga =
          "\n\n— Kaynak: © 2026 " +
          sahip +
          " · " +
          baslik +
          " (" +
          adres +
          ") — Tüm hakları saklıdır; toplu içerik kopyalama ve yeniden yayınlama yasaktır.";
      } else if (mod === "atif") {
        damga = "\n\n— Kaynak: " + sahip + " · " + baslik + " (" + adres + ")";
      } else {
        damga =
          "\n\n— Kaynak: © 2026 " +
          sahip +
          " · " +
          baslik +
          " (" +
          adres +
          ") [Tüm hakları saklıdır]";
      }

      e.clipboardData.setData("text/plain", metin + damga);
      e.preventDefault();
    },
    false
  );
})();
