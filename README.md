> [!TIP]
> **Canlı Uygulama (GitHub Pages):** [**Rehberi Doğrudan Aç →**](https://hypothermia15.github.io/crs-ai-prompt-rehberi/) · **Tüm 27 Rehber:** [GitHub Ana Sayfa](https://github.com/hypothermia15#rehberler) *(12 Aralık 2026 itibarıyla [miracbarisusta.com](https://miracbarisusta.com/rehberler/)'da da yayında)*

# Çocuk ve Ergen Psikiyatrisi için Yapay Zekâ Prompt Rehberi

Akademisyenler ve klinisyenler için **149 yapılandırılmış XML prompt** (146 kitap promptu + 3 geliştirilmiş sürüm modülü), **25 tematik bölüm (A–Z)**, kilitli güvenlik çıpaları, yerel KVKK kontrolü, insan-döngüde (HITL) doğrulama akışı ve DSM-5-TR / ICD-11 karşılaştırma araçlarını içeren etkileşimli kütüphane ve açık veri kataloğu.

**Yazarlar:** Doç. Dr. Tuba Mutluer (Akdeniz Üniversitesi) & Doç. Dr. Miraç Barış Usta (Ondokuz Mayıs Üniversitesi), 2026.

**Canlı uygulama:** https://hypothermia15.github.io/crs-ai-prompt-rehberi/

![Önizleme](og-image.png)

## Öne Çıkan Özellikler

- **149 Yapılandırılmış XML Prompt (A–Z 25 Bölüm):** Klinik değerlendirme, tedavi planlama, psikoeğitim, psikofarmakoloji (CPIC farmakogenomik dahil), nörogelişimsel bozukluklar (maskeleme/bias analizi dahil), travma/TSSB, adli psikiyatri, özkıyım güvenliği, psikometri, yapay zekâ ajanları, sistematik derleme (TRIPOD+AI & DECIDE-AI dahil) ve sunum hazırlama.
- **3 Katmanlı Güvenlik Mimarisi:** Genel sorumluluk reddi (Katman I), bölüm düzeyi klinik uyarılar (Katman II — özellikle K, M, P ve R bölümlerinde) ve arayüzde **silinemeyen kilitli `<safety>` çıpası** (Katman III).
- **Tam Gizlilik + Yerel KVKK Desen Tarayıcı:** Tüm etkileşimler yalnızca tarayıcınızda çalışır; çerez, analitik ya da uzak veri aktarımı yoktur. `<input>` alanına 11 haneli T.C. kimlik benzeri sayı, telefon, e-posta veya tam takvim tarihi girildiğinde tarayıcı içinde anında uyarı verir.
- **Canlı Prompt Stüdyosu & Oluşturucu (Ek A + Ek B + Ek C):** Her promptun `<input>` alanını yerinde doldurun, Ek C’deki 5 anonim vaka vinyetinden birini tek tıkla yükleyin, isteğe bağlı `<verification>` ve ICMJE 2024 `<disclosure>` bloklarını ekleyip XML veya Markdown olarak kopyalayın.
- **Güvenlik, Akademik İş Akışları & Sözlük:** İnteraktif 10 maddelik Son Kontrol Listesi, Kırmızı Bayrak ("Asla" / "Koşullu") tabloları, 7 basamaklı HITL akışı, aranabilir DSM-5-TR ↔ ICD-11 fark tablosu, 5 adımlık hibrit akademik boru hattı, 14 adımlık meta-analiz rehberi, Ek D kurumsal politika & Ek E onam/assent şablonları, 25 terimlik TR–EN sözlük ve APA 7 kaynakça.
- **Çevrimdışı Kullanım (PWA) & Açık Veri:** Servis çalışanı (`sw.js`) ile poliklinik ve seminerlerde çevrimdışı çalışır; araştırmacılar için tüm katalog `data/prompts.json`, `data/prompts.yaml` ve `data/schema.json` olarak sunulur.

## Dosyalar

| Dosya | İçerik |
| --- | --- |
| `index.html`, `styles.css`, `app.js` | Sıfır dış bağımlılıklı, 3 okuma temalı (Açık/Sepya/Koyu) ve `Aa` yazı boyutu kontrollü etkileşimli web uygulaması (PWA). |
| `veri.js` | `tools/olustur.py` tarafından üretilen istemci veri paketi (elle düzenlenmez). |
| `data/prompts.json` | 149 prompt ve 25 bölümün doğrulanmış JSON kataloğu. |
| `data/prompts.yaml` | Aynı kataloğun insan ve araç dostu YAML sürümü. |
| `data/rehber_ekler.json` | Katmanlı güvenlik, HITL, DSM-5-TR/ICD-11, Ek A–F, Bölüm X/Y, sözlük ve kaynakça. |
| `data/schema.json` | `prompts.json` için JSON Schema (Draft 2020-12) doğrulama şeması. |
| `tools/parse_book.py` | Kitap ve ek modül Markdown kaynaklarından `data/` dosyalarını üreten ayrıştırıcı. |
| `tools/olustur.py` | `data/*.json` dosyalarından `veri.js` ve `index.html` üreten derleyici. |
| `tests/test_prompts.py` | Veri bütünlüğü, `<safety>` çıpası zorunluluğu, kaçış temizliği ve senkronizasyon testleri. |

## Yerel Çalıştırma ve Doğrulama

Harici paket gerekmez; standart Python 3.10+ yeterlidir:

```bash
# data/ dosyalarından veri.js ve index.html dosyalarını yeniden üret
python3 tools/olustur.py

# Tüm veri, güvenlik ve senkronizasyon testlerini çalıştır
python3 -m unittest discover -s tests -v

# Yerel önizleme sunucusu
python3 -m http.server 8000
```

## Klinik Sorumluluk Reddi

Bu rehber ve içindeki tüm prompt şablonları **yalnızca eğitim ve klinik muhakemeyi yapılandırma amaçlıdır**. Yapay zekâ çıktıları nihai klinik kararın, tanının, ilaç dozu seçiminin ve acil risk değerlendirmesinin yerine geçmez. Hiçbir promptta kimliklendirici hasta verisi (T.C., ad, dosya no, fotoğraf) kullanılmamalıdır.

## Lisans ve Atıf

© 2026 Doç. Dr. Tuba Mutluer & Doç. Dr. Miraç Barış Usta. **[CC BY-NC-SA 4.0](LICENSE)** lisansı altında açık erişimlidir. Akademik atıf için sağ sütundaki **"Cite this repository"** düğmesini veya [CITATION.cff](CITATION.cff) dosyasını kullanabilirsiniz.

---

## About (English)

**Çocuk ve Ergen Psikiyatrisi için Yapay Zekâ Prompt Rehberi** (*AI Prompt Guide for Child and Adolescent Psychiatry*) is an open-access Turkish interactive web library and machine-readable catalog (`JSON`/`YAML`) co-authored by Assoc. Prof. Tuba Mutluer (Akdeniz University) and Assoc. Prof. Miraç Barış Usta (Ondokuz Mayıs University). It organizes **149 structured XML prompts** across **25 thematic sections (A–Z)**—covering clinical formulation, treatment planning, psychopharmacology (including CPIC pharmacogenomics), neurodevelopmental bias/masking, trauma/PTSD, forensic psychiatry, suicide safety, AI agents, systematic reviews (TRIPOD+AI & DECIDE-AI), and academic presentations. Every prompt enforces a locked `<safety>` anchor (Layer III), paired with a browser-only PII/KVKK pattern guard, an interactive 10-item checklist, a 7-step Human-in-the-Loop (HITL) workflow, DSM-5-TR vs. ICD-11 comparison tables, anonymized training vignettes, and full offline PWA capability. Licensed under **CC BY-NC-SA 4.0** for educational use only.
