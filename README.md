> [!TIP]
> **Canlı Uygulama (GitHub Pages):** [**Rehberi Doğrudan Aç →**](https://hypothermia15.github.io/crs-ai-prompt-rehberi/) · **Tüm 27 Rehber:** [GitHub Ana Sayfa](https://github.com/hypothermia15#rehberler) *(12 Aralık 2026 itibarıyla [miracbarisusta.com](https://miracbarisusta.com/rehberler/)'da da yayında)*

# Çocuk ve Ergen Psikiyatrisi için Yapay Zekâ Prompt Rehberi

Akademisyenler ve klinisyenler için **149 yapılandırılmış XML prompt** (146 kitap promptu + 3 geliştirilmiş sürüm modülü), **25 tematik bölüm (A–Z)**, kilitli güvenlik çıpaları, yerel KVKK kontrolü, insan-döngüde (HITL) doğrulama akışı ve DSM-5-TR / ICD-11 karşılaştırma araçlarını içeren çevrimiçi etkileşimli klinik prompt kütüphanesi.

**Yazarlar:** Doç. Dr. Tuba Mutluer (Akdeniz Üniversitesi) & Doç. Dr. Miraç Barış Usta (Ondokuz Mayıs Üniversitesi), 2026.

**Canlı uygulama:** https://hypothermia15.github.io/crs-ai-prompt-rehberi/

![Önizleme](og-image.png)

## Öne Çıkan Özellikler

- **149 Yapılandırılmış XML Prompt (A–Z 25 Bölüm):** Klinik değerlendirme, tedavi planlama, psikoeğitim, psikofarmakoloji (CPIC farmakogenomik dahil), nörogelişimsel bozukluklar (maskeleme/bias analizi dahil), travma/TSSB, adli psikiyatri, özkıyım güvenliği, psikometri, yapay zekâ ajanları, sistematik derleme (TRIPOD+AI & DECIDE-AI dahil) ve sunum hazırlama.
- **3 Katmanlı Güvenlik Mimarisi:** Genel sorumluluk reddi (Katman I), bölüm düzeyi klinik uyarılar (Katman II — özellikle K, M, P ve R bölümlerinde) ve arayüzde **silinemeyen kilitli `<safety>` çıpası** (Katman III).
- **Tam Gizlilik + Yerel KVKK Desen Tarayıcı:** Tüm etkileşimler yalnızca tarayıcınızda çalışır; çerez, analitik ya da uzak veri aktarımı yoktur. `<input>` alanına 11 haneli T.C. kimlik benzeri sayı, telefon, e-posta veya tam takvim tarihi girildiğinde tarayıcı içinde anında uyarı verir.
- **Canlı Prompt Stüdyosu & Oluşturucu (Ek A + Ek B + Ek C):** Her promptun `<input>` alanını yerinde doldurun, Ek C’deki 5 anonim vaka vinyetinden birini tek tıkla yükleyin, isteğe bağlı `<verification>` ve ICMJE 2024 `<disclosure>` bloklarını ekleyip XML veya Markdown olarak kopyalayın.
- **Güvenlik, Akademik İş Akışları & Sözlük:** İnteraktif 10 maddelik Son Kontrol Listesi, Kırmızı Bayrak ("Asla" / "Koşullu") tabloları, 7 basamaklı HITL akışı, aranabilir DSM-5-TR ↔ ICD-11 fark tablosu, 5 adımlık hibrit akademik boru hattı, 14 adımlık meta-analiz rehberi, Ek D kurumsal politika & Ek E onam/assent şablonları, 25 terimlik TR–EN sözlük ve APA 7 kaynakça.
- **Çevrimdışı Kullanım (PWA):** Servis çalışanı (`sw.js`) ile poliklinik ve seminerlerde çevrimdışı çalışır; derlenmiş veri paketi telif filigranı ile korunur.

## Dosyalar

| Dosya | İçerik |
| --- | --- |
| `index.html`, `styles.css`, `app.js` | Sıfır dış bağımlılıklı, 3 okuma temalı (Açık/Sepya/Koyu) ve `Aa` yazı boyutu kontrollü etkileşimli web uygulaması (PWA). |
| `veri.js` | Doğrulanmış ve telif filigranlı çalışma zamanı istemci veri paketi (ham üretim kaynakları yazarların özel arşivindedir). |
| `telif-koruma.js`, `robots.txt` | Yapay zekâ kazıyıcı engeli (`noai`) ve içerik telif koruma katmanı. |

## Yerel Önizleme

```bash
python3 -m http.server 8000
```

## Klinik Sorumluluk Reddi

Bu rehber ve içindeki tüm prompt şablonları **yalnızca eğitim ve klinik muhakemeyi yapılandırma amaçlıdır**. Yapay zekâ çıktıları nihai klinik kararın, tanının, ilaç dozu seçiminin ve acil risk değerlendirmesinin yerine geçmez. Hiçbir promptta kimliklendirici hasta verisi (T.C., ad, dosya no, fotoğraf) kullanılmamalıdır.

## Lisans ve Atıf

© 2026 Doç. Dr. Tuba Mutluer & Doç. Dr. Miraç Barış Usta. **Tüm hakları saklıdır** ([LICENSE](LICENSE)). Bireysel klinik/akademik eğitim kullanımı ve kaynak göstererek alıntı serbesttir; toplu kopyalama, yeniden yayınlama, veri kazıma ve yapay zekâ eğitimi yasaktır. Akademik atıf için sağ sütundaki **"Cite this repository"** düğmesini veya [CITATION.cff](CITATION.cff) dosyasını kullanabilirsiniz.

---

## About (English)

**Çocuk ve Ergen Psikiyatrisi için Yapay Zekâ Prompt Rehberi** (*AI Prompt Guide for Child and Adolescent Psychiatry*) is an online Turkish interactive clinical prompt library co-authored by Assoc. Prof. Tuba Mutluer (Akdeniz University) and Assoc. Prof. Miraç Barış Usta (Ondokuz Mayıs University). It organizes **149 structured XML prompts** across **25 thematic sections (A–Z)**—covering clinical formulation, treatment planning, psychopharmacology (including CPIC pharmacogenomics), neurodevelopmental bias/masking, trauma/PTSD, forensic psychiatry, suicide safety, AI agents, systematic reviews (TRIPOD+AI & DECIDE-AI), and academic presentations. Every prompt enforces a locked `<safety>` anchor (Layer III), paired with a browser-only PII/KVKK pattern guard, an interactive 10-item checklist, a 7-step Human-in-the-Loop (HITL) workflow, DSM-5-TR vs. ICD-11 comparison tables, anonymized training vignettes, and full offline PWA capability. © 2026 All Rights Reserved ([LICENSE](LICENSE)).
