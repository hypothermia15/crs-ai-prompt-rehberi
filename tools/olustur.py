# -*- coding: utf-8 -*-
"""data/prompts.json ve data/rehber_ekler.json dosyalarından
veri.js ve index.html dosyalarını üretir.

Kullanım:
    python tools/olustur.py
"""

from __future__ import annotations

import html
import json
from pathlib import Path

KOK = Path(__file__).resolve().parent.parent
DATA_DIR = KOK / "data"
SURUM = "4"
URL = "https://hypothermia15.github.io/crs-ai-prompt-rehberi/"
REPO_URL = "https://github.com/hypothermia15/crs-ai-prompt-rehberi"


def main() -> None:
    catalog = json.loads((DATA_DIR / "prompts.json").read_text(encoding="utf-8"))
    ekler = json.loads((DATA_DIR / "rehber_ekler.json").read_text(encoding="utf-8"))

    # 1. veri.js üret (hem GitHub Pages hem yerel file:// açılımında sıfır CORS sorunu)
    payload = {"catalog": catalog, "ekler": ekler}
    veri_json = json.dumps(payload, ensure_ascii=False, separators=(",", ":")).replace("</", "<\\/")
    (KOK / "veri.js").write_text(
        "// Otomatik üretildi — düzenlemek için data/ dosyalarını güncelleyip python tools/olustur.py çalıştırın.\n"
        f"window.PROMPT_REHBERI = {veri_json};\n",
        encoding="utf-8",
    )

    meta = catalog["meta"]
    n_total = meta["total_prompts"]
    n_book = meta["book_prompts"]
    n_ext = meta["enhanced_prompts"]
    n_sec = meta["total_sections"]

    title = f"{meta['title']} — Etkileşimli Kütüphane"
    desc = (
        f"Çocuk ve ergen psikiyatrisi akademisyenleri ve klinisyenleri için {n_total} yapılandırılmış XML prompt "
        f"({n_book} kitap + {n_ext} geliştirilmiş modül), {n_sec} bölüm (A–Z), kilitli güvenlik çıpası, "
        "yerel KVKK kontrolü, HITL iş akışı ve DSM-5-TR/ICD-11 karşılaştırma rehberi."
    )
    e = html.escape

    index_html = f"""<!doctype html>
<html lang="tr">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>{e(title)}</title>
  <meta name="description" content="{e(desc)}">
  <meta name="author" content="Doç. Dr. Tuba Mutluer, Doç. Dr. Miraç Barış Usta">
  <meta name="theme-color" content="#0d6b6e">
  <link rel="canonical" href="{URL}">
  <link rel="icon" type="image/svg+xml" href="favicon.svg">
  <link rel="manifest" href="manifest.webmanifest">
  <meta property="og:type" content="website">
  <meta property="og:locale" content="tr_TR">
  <meta property="og:title" content="{e(title)}">
  <meta property="og:description" content="{e(desc)}">
  <meta property="og:url" content="{URL}">
  <meta property="og:image" content="{URL}og-image.png">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="{e(title)}">
  <meta name="twitter:description" content="{e(desc)}">
  <meta name="twitter:image" content="{URL}og-image.png">
  <link rel="stylesheet" href="styles.css?v={SURUM}">
  <script>
    (function () {{
      try {{
        var t = JSON.parse(localStorage.getItem("crs_prompt_tema_v1") || "null");
        if (t === "acik" || t === "sepya" || t === "koyu") document.documentElement.setAttribute("data-tema", t);
        var y = JSON.parse(localStorage.getItem("crs_prompt_yazi_v1") || "null");
        if (y === "buyuk" || y === "cok-buyuk") document.documentElement.setAttribute("data-yazi", y);
      }} catch (_) {{}}
    }})();
  </script>
</head>
<body>
  <div class="okuma-cizgi" id="okumaCizgi" aria-hidden="true"></div>
  <header class="ust">
    <div class="ust-bar">
      <p class="etiket">Akademik &amp; Klinik Kaynak · CC BY-NC-SA 4.0</p>
      <div class="ust-eylem">
        <a href="https://miracbarisusta.com/rehberler/" class="tema-btn" style="text-decoration:none" title="Tüm rehberlere dön">← Rehberler</a>
        <button type="button" class="tema-btn" id="yaziBtn" title="Yazı boyutunu değiştir (Normal / Büyük / Çok Büyük)" aria-label="Yazı boyutu: Normal">Aa</button>
        <button type="button" class="tema-btn" id="temaBtn" title="Okuma temasını değiştir (Açık / Sepya / Koyu)" aria-label="Okuma teması">☀ Açık</button>
        <a class="tema-btn" href="{REPO_URL}" target="_blank" rel="noopener noreferrer" style="text-decoration:none;">GitHub</a>
      </div>
    </div>

    <div class="ust-kapak">
      <div class="ust-kapak-metin">
        <h1>{e(meta['title'])}</h1>
        <p class="giris">{e(meta['subtitle'])} — <strong>Doç. Dr. Tuba Mutluer</strong> (Akdeniz Üni.) &amp; <strong>Doç. Dr. Miraç Barış Usta</strong> (Ondokuz Mayıs Üni.), 2026.</p>
        <div class="meta-serit" aria-label="Katalog özeti">
          <span class="rozet ana">{n_total} Uygulamalı Prompt ({n_book} kitap + {n_ext} ek modül)</span>
          <span class="rozet">{n_sec} Bölüm (A–Z)</span>
          <span class="rozet">DSM-5-TR &amp; ICD-11</span>
          <span class="rozet ok">Tam Gizlilik · Çevrimdışı PWA</span>
        </div>
      </div>
      <figure class="kapak-levha">
        <img src="assets/img/kapak-levha.jpg" width="1200" height="675" alt="Çocuk ve ergen psikiyatrisi klinik çalışma masası ve kilitli yapay zekâ güvenlik kalkanı editoryal levhası" loading="eager" decoding="async">
        <figcaption>Katman I–III Güvenlik Mimarisi · Yerel KVKK Koruması · HITL İş Akışı</figcaption>
      </figure>
    </div>

    <div class="uyari" role="note">
      <strong>Katman I — Klinik Sorumluluk Reddi:</strong> {e(meta['disclaimer'])}
      Hiçbir girdi sunucuya gönderilmez; kimliklendirici hasta verisi (T.C., ad, dosya no, fotoğraf) kesinlikle girilmemelidir.
    </div>

    <nav class="sekme" role="tablist" aria-label="Rehber bölümleri">
      <button type="button" role="tab" data-tab="kutuphane" aria-selected="true">Prompt Kütüphanesi ({n_total})</button>
      <button type="button" role="tab" data-tab="olusturucu" aria-selected="false">Prompt Oluşturucu &amp; Ek B</button>
      <button type="button" role="tab" data-tab="guvenlik" aria-selected="false">Güvenlik, HITL &amp; DSM/ICD</button>
      <button type="button" role="tab" data-tab="akademik" aria-selected="false">Akademik, Vinyetler &amp; Politika</button>
      <button type="button" role="tab" data-tab="sozluk" aria-selected="false">Sözlük, Kaynakça &amp; Veri</button>
    </nav>
  </header>

  <main id="govde" class="govde" tabindex="-1">
    <noscript>
      <div class="uyari kritik">
        Bu etkileşimli kütüphane JavaScript gerektirir. Tüm 149 prompta doğrudan
        <a href="data/prompts.json">data/prompts.json</a> ve <a href="data/prompts.yaml">data/prompts.yaml</a>
        dosyalarından da erişebilirsiniz.
      </div>
    </noscript>
  </main>

  <div id="bildirim" class="bildirim" role="status" aria-live="polite"></div>
  <button type="button" class="yukari-btn" id="yukariBtn" aria-label="Sayfanın başına dön" hidden>↑ Yukarı</button>

  <footer class="dip">
    <p>
      <strong>Önerilen atıf:</strong> Mutluer, T. &amp; Usta, M. B. (2026).
      <em>Çocuk ve Ergen Psikiyatrisi için Yapay Zekâ Prompt Rehberi</em>.
      <a href="{REPO_URL}" target="_blank" rel="noopener noreferrer">GitHub deposu</a> ·
      <a href="CITATION.cff">CITATION.cff</a> ·
      <a href="LICENSE">CC BY-NC-SA 4.0</a>
    </p>
    <p>
      Yalnızca eğitim ve klinik muhakemeyi yapılandırma amaçlıdır; tanı, ilaç dozu veya acil risk değerlendirmesi yerine geçmez.
      Tüm etkileşimler yalnızca tarayıcınızda çalışır; çerez, analitik ya da uzak veri iletimi yoktur.
    </p>
  </footer>

  <script src="veri.js?v={SURUM}"></script>
  <script src="app.js?v={SURUM}"></script>
</body>
</html>
"""
    (KOK / "index.html").write_text(index_html, encoding="utf-8")
    print(f"OK: veri.js ({(KOK / 'veri.js').stat().st_size:,} B) ve index.html ({(KOK / 'index.html').stat().st_size:,} B) üretildi.")


if __name__ == "__main__":
    main()
