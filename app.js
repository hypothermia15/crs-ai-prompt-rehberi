/* Çocuk ve Ergen Psikiyatrisi için Yapay Zekâ Prompt Rehberi
   İstemci taraflı etkileşimli uygulama — sıfır dış bağımlılık, sıfır veri gönderimi. */
(function () {
  "use strict";

  const VERI = window.PROMPT_REHBERI;
  if (!VERI) return;

  const { catalog, ekler } = VERI;
  const PROMPTS = catalog.prompts;
  const SECTIONS = catalog.sections;
  const SEC_MAP = Object.fromEntries(SECTIONS.map((s) => [s.code, s]));
  const PROMPT_MAP = Object.fromEntries(PROMPTS.map((p) => [p.id, p]));

  const LS_FAV = "crs_prompt_fav_v1";
  const LS_KONTROL = "crs_prompt_kontrol_v1";
  const LS_TEMA = "crs_prompt_tema_v1";
  const LS_YAZI = "crs_prompt_yazi_v1";
  const LS_BEYAN = "crs_prompt_beyan_v1";

  const state = {
    tab: "kutuphane",
    q: "",
    grup: "tumu",
    bolum: "",
    seciliId: PROMPTS[0] ? PROMPTS[0].id : "",
    girdiMetni: "",
    ekleDogrulama: false,
    ekleBeyan: false,
    modelAdi: "Claude / ChatGPT / Gemini (sürüm)",
    klinisyenBasHarf: "Dr. ...",
    favlar: new Set(okuJSON(LS_FAV, [])),
    kontrol: new Set(okuJSON(LS_KONTROL, [])),
    sozlukAra: "",
    dsmAra: "",
    builder: null,
  };

  const beyanKayit = okuJSON(LS_BEYAN, null);
  if (beyanKayit) {
    state.modelAdi = beyanKayit.model || state.modelAdi;
    state.klinisyenBasHarf = beyanKayit.basHarf || state.klinisyenBasHarf;
  }

  function okuJSON(key, fallback) {
    try {
      const v = localStorage.getItem(key);
      return v ? JSON.parse(v) : fallback;
    } catch (_) {
      return fallback;
    }
  }

  function yazJSON(key, val) {
    try {
      localStorage.setItem(key, JSON.stringify(val));
    } catch (_) {
      /* tarayıcı depolama kapalı olabilir */
    }
  }

  function esc(str) {
    return String(str == null ? "" : str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function normTR(str) {
    return String(str || "")
      .toLocaleLowerCase("tr-TR")
      .replace(/ğ/g, "g")
      .replace(/ü/g, "u")
      .replace(/ş/g, "s")
      .replace(/ı/g, "i")
      .replace(/i̇/g, "i")
      .replace(/ö/g, "o")
      .replace(/ç/g, "c");
  }

  // Ön-hesaplanmış arama indeksi
  const SEARCH_INDEX = new Map();
  for (const p of PROMPTS) {
    const blob = [
      p.id,
      p.display_no,
      p.section,
      p.section_title,
      p.title,
      p.purpose,
      p.reference,
      p.clinician_verification,
      p.xml,
      (p.tags || []).join(" "),
    ].join(" ");
    SEARCH_INDEX.set(p.id, normTR(blob));
  }

  // Tarayıcı içi yerel KVKK / kimliklendirici veri dedektörü (hiçbir veri dışarı gönderilmez)
  const OKUL_DESEN = /\b[A-ZÇĞİÖŞÜ][a-zçğıöşü]+(?:\s+[A-ZÇĞİÖŞÜ][a-zçğıöşü]+){0,2}\s+(?:İlkokulu|Ortaokulu|Anadolu\s+Lisesi|Fen\s+Lisesi|Meslek\s+Lisesi|Lisesi|Koleji)\b/g;
  const KURUM_DESEN = /\b[A-ZÇĞİÖŞÜ][a-zçğıöşü]+(?:\s+[A-ZÇĞİÖŞÜ][a-zçğıöşü]+){0,2}\s+(?:Eğitim\s+ve\s+Araştırma\s+Hastanesi|Şehir\s+Hastanesi|Devlet\s+Hastanesi|Üniversitesi\s+(?:Tıp\s+Fakültesi\s+)?Hastanesi)\b/g;
  const ETIKET_DESEN = /\b(t\.?c\.?\s*(?:kimlik|no)|dosya\s*no|protokol\s*no|doğum\s*tarihi|anne\s*adı|baba\s*adı|(?:hasta|öğrenci|çocuk|danışan)\s*adı(?:\s*soyadı)?|ad\s*soyad)\s*[:=]/i;

  function piiTara(metin) {
    if (!metin) return [];
    const bulgular = [];
    if (/(?:^|\D)[1-9]\d{10}(?:\D|$)/.test(metin)) {
      bulgular.push("11 haneli T.C. kimlik numarasına benzeyen sayı dizisi");
    }
    if (/(?:\+?90\s?|0)?5\d{2}[\s-]?\d{3}[\s-]?\d{2}[\s-]?\d{2}/.test(metin)) {
      bulgular.push("Telefon numarasına benzeyen desen");
    }
    if (/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/.test(metin)) {
      bulgular.push("E-posta adresi");
    }
    if (ETIKET_DESEN.test(metin)) {
      bulgular.push("Açık kimlik alanı etiketi (Ad Soyad/T.C./Dosya No/Doğum Tarihi vb.)");
    }
    if (/\b\d{1,2}[./-]\d{1,2}[./-](?:19|20)\d{2}\b/.test(metin)) {
      bulgular.push("Tam takvim tarihi (yaş aralığı kullanmanız önerilir)");
    }
    OKUL_DESEN.lastIndex = 0;
    if (OKUL_DESEN.test(metin)) {
      bulgular.push("Açık okul adı (genel okul düzeyi kullanmanız önerilir)");
    }
    KURUM_DESEN.lastIndex = 0;
    if (KURUM_DESEN.test(metin)) {
      bulgular.push("Açık hastane/kurum adı");
    }
    return bulgular;
  }

  // Tarayıcı içi yerel KVKK otomatik anonimleştirici (sıfır veri aktarımı)
  function piiAnonimlestir(metin) {
    if (!metin) return "";
    return String(metin)
      .replace(/(^|\D)[1-9]\d{10}(?=\D|$)/g, "$1[T.C. GİZLENDİ]")
      .replace(/(?:\+?90\s?|0)?5\d{2}[\s-]?\d{3}[\s-]?\d{2}[\s-]?\d{2}/g, "[TELEFON GİZLENDİ]")
      .replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, "[E-POSTA GİZLENDİ]")
      .replace(/\b\d{1,2}[./-]\d{1,2}[./-](?:19|20)\d{2}\b/g, "[YAŞ ARALIĞI GİRİN]")
      .replace(/\b(t\.?c\.?\s*(?:kimlik|no)|dosya\s*no|protokol\s*no|doğum\s*tarihi|anne\s*adı|baba\s*adı|(?:hasta|öğrenci|çocuk|danışan)\s*adı(?:\s*soyadı)?|ad\s*soyad)\s*[:=]\s*[^\n,;]+/gi, "$1: [GİZLENDİ]")
      .replace(OKUL_DESEN, "[OKUL ADI GİZLENDİ]")
      .replace(KURUM_DESEN, "[KURUM ADI GİZLENDİ]");
  }

  function promptCrsPano(p) {
    const t = normTR([p.section_title, p.title, (p.tags || []).join(" ")].join(" "));
    if (/dehb|dikkat eksikligi|stimulan|metilfenidat|atomoksetin/.test(t)) return { hash: "#pano/dehb-1", etiket: "DEHB Panoları" };
    if (/otizm|osb|sosyal iletisim|erken mudahale/.test(t)) return { hash: "#pano/osb-1", etiket: "OSB Panoları" };
    if (/anksiyete|kaygi|okb|obsesif|fobi|panik|selektif mutizm/.test(t)) return { hash: "#pano/kaygi-1", etiket: "Anksiyete & OKB Panoları" };
    if (/depresyon|intihar|ozkiyim|kendine zarar|duygudurum/.test(t)) return { hash: "#pano/dep-1", etiket: "Depresyon & İntihar Panoları" };
    if (/bipolar|mani|lityum/.test(t)) return { hash: "#pano/bp-1", etiket: "Bipolar Panoları" };
    if (/psikoz|sizofreni|katatoni/.test(t)) return { hash: "#pano/psikoz-1", etiket: "Psikoz Panoları" };
    if (/travma|tssb|istismar|ihmal|yas\b/.test(t)) return { hash: "#pano/travma-1", etiket: "Travma & TSSB Panoları" };
    if (/yeme|anoreksiya|bulimiya|arfid/.test(t)) return { hash: "#pano/yeme-1", etiket: "Yeme Bozuklukları Panoları" };
    if (/davranim|kogb|karsi olma|agresyon|zorbalik/.test(t)) return { hash: "#pano/davranim-1", etiket: "Davranım & KOGB Panoları" };
    if (/tik|tourette|madde|bagimlilik|ekran/.test(t)) return { hash: "#pano/tik_bagim-1", etiket: "Tik & Bağımlılık Panoları" };
    if (/uyku|konsultasyon|liyazon|deliryum|perioperatif/.test(t)) return { hash: "#pano/kl_uyku-1", etiket: "K-L & Uyku Panoları" };
    if (/etik|adli|kvkk|onam|gizlilik|rapor/.test(t)) return { hash: "#pano/etik_adli-1", etiket: "Etik & Adli ÇRS Panoları" };
    return { hash: "#panolar", etiket: "12 ÇRS Modülü" };
  }

  function xmlMetrik(xmlStr) {
    const temiz = String(xmlStr || "").trim();
    const kelime = temiz ? temiz.split(/\s+/).length : 0;
    const token = Math.max(1, Math.round(temiz.length / 3.8));
    const blok = (temiz.match(/<\/[a-z]+>/g) || []).length;
    return { kelime, token, blok };
  }

  let toastTimer = null;
  function bildir(mesaj) {
    const el = document.getElementById("bildirim");
    if (!el) return;
    el.textContent = mesaj;
    el.classList.add("acik");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove("acik"), 2400);
  }

  async function kopyala(metin, basariMesaji) {
    try {
      await navigator.clipboard.writeText(metin);
      bildir(basariMesaji || "Panoya kopyalandı.");
    } catch (_) {
      const ta = document.createElement("textarea");
      ta.value = metin;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      try {
        document.execCommand("copy");
        bildir(basariMesaji || "Panoya kopyalandı.");
      } catch (e) {
        bildir("Kopyalama başarısız; metni elle seçip kopyalayabilirsiniz.");
      }
      document.body.removeChild(ta);
    }
  }

  function indirDosya(dosyaAdi, icerik, mime) {
    const blob = new Blob([icerik], { type: mime || "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = dosyaAdi;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    bildir(`${dosyaAdi} indirildi.`);
  }

  function bugunISO() {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const g = String(d.getDate()).padStart(2, "0");
    return `${y}-${m}-${g}`;
  }

  function uretPromptXML(p, customInput) {
    const f = p.fields;
    const inputVal = (customInput !== undefined && customInput.trim() !== "") ? customInput.trim() : f.input;
    const satirlar = [
      `<role>${f.role}</role>`,
      `<input>${inputVal}</input>`,
      `<task>${f.task}</task>`,
      `<constraints>${f.constraints}</constraints>`,
      `<format>${f.format}</format>`,
    ];
    if (f.verification) {
      satirlar.push(`<verification>${f.verification}</verification>`);
    } else if (state.ekleDogrulama) {
      satirlar.push(
        `<verification>Cevabın ardından ayrı bir "— Klinisyen Doğrulama (silinecek) —" bloğu ekle; 3–6 ana iddiayı maddele ve her birinin yanına yalnızca [verified] veya [needs check] yaz.</verification>`
      );
    }
    // Katman III: <safety> çıpası silinemez
    satirlar.push(`<safety>${f.safety}</safety>`);
    if (f.disclosure) {
      satirlar.push(`<disclosure>${f.disclosure}</disclosure>`);
    } else if (state.ekleBeyan) {
      satirlar.push(
        `<disclosure>Tool: ${state.modelAdi}. Date: ${bugunISO()}. Human-in-the-loop: ${state.klinisyenBasHarf}.</disclosure>`
      );
    }
    return satirlar.join("\n");
  }

  function uretPromptMarkdown(p, customInput) {
    const sec = SEC_MAP[p.section];
    return [
      `# ${p.display_no} — ${p.title}`,
      `- **Bölüm:** ${p.section}. ${p.section_title}`,
      `- **Amaç:** ${p.purpose}`,
      `- **Referans:** ${p.reference}`,
      sec && sec.safety_warning ? `- **Bölüm güvenlik uyarısı:** ${sec.safety_warning}` : "",
      "",
      "```xml",
      uretPromptXML(p, customInput),
      "```",
      "",
      `**Klinisyen doğrulama:** ${p.clinician_verification}`,
      "",
      "*Kaynak: Mutluer, T. & Usta, M. B. (2026). Çocuk ve Ergen Psikiyatrisi için Yapay Zekâ Prompt Rehberi (CC BY-NC-SA 4.0).*",
    ]
      .filter(Boolean)
      .join("\n");
  }

  function filtreliPromptlar() {
    const qNorm = normTR(state.q.trim());
    const kelimeler = qNorm ? qNorm.split(/\s+/).filter(Boolean) : [];
    return PROMPTS.filter((p) => {
      if (state.grup === "fav" && !state.favlar.has(p.id)) return false;
      if (state.grup === "ek" && p.source_edition !== "gelistirilmis-2026") return false;
      if (
        state.grup !== "tumu" &&
        state.grup !== "fav" &&
        state.grup !== "ek" &&
        p.group !== state.grup
      ) {
        return false;
      }
      if (state.bolum && p.section !== state.bolum) return false;
      if (kelimeler.length > 0) {
        const hay = SEARCH_INDEX.get(p.id) || "";
        for (const k of kelimeler) {
          if (!hay.includes(k)) return false;
        }
      }
      return true;
    });
  }

  // Tema ve yazı boyutu yönetimi (Açık → Sepya → Koyu)
  const TEMA_META = {
    acik: { etiket: "☀ Açık", renk: "#0d6b6e", ad: "Açık tema" },
    sepya: { etiket: "◐ Sepya", renk: "#8f6a3c", ad: "Sepya okuma teması" },
    koyu: { etiket: "☾ Koyu", renk: "#101619", ad: "Koyu tema" },
  };

  function etkinTema(kayitli) {
    if (kayitli === "acik" || kayitli === "sepya" || kayitli === "koyu") return kayitli;
    const sistemKoyu =
      window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches;
    return sistemKoyu ? "koyu" : "acik";
  }

  function uygulaTema(tema, kaydet = true) {
    const root = document.documentElement;
    if (tema === "koyu" || tema === "sepya" || tema === "acik") {
      root.setAttribute("data-tema", tema);
      if (kaydet) yazJSON(LS_TEMA, tema);
    } else {
      root.removeAttribute("data-tema");
      if (kaydet) {
        try {
          localStorage.removeItem(LS_TEMA);
        } catch (_) {}
      }
    }
    const aktif = etkinTema(tema);
    const meta = TEMA_META[aktif] || TEMA_META.acik;
    const btn = document.getElementById("temaBtn");
    if (btn) {
      btn.textContent = meta.etiket;
      btn.setAttribute("aria-label", `Okuma teması: ${meta.ad}. Değiştirmek için tıklayın.`);
    }
    const mc = document.querySelector('meta[name="theme-color"]');
    if (mc) mc.setAttribute("content", meta.renk);
  }

  const YAZI_META = {
    normal: { etiket: "Aa", ad: "Normal" },
    buyuk: { etiket: "Aa+", ad: "Büyük" },
    "cok-buyuk": { etiket: "Aa++", ad: "Çok büyük" },
  };

  function uygulaYazi(boyut, kaydet = true) {
    const root = document.documentElement;
    const gecerli = boyut === "buyuk" || boyut === "cok-buyuk" ? boyut : "normal";
    if (gecerli === "normal") root.removeAttribute("data-yazi");
    else root.setAttribute("data-yazi", gecerli);
    if (kaydet) yazJSON(LS_YAZI, gecerli);
    const btn = document.getElementById("yaziBtn");
    if (btn) {
      const m = YAZI_META[gecerli];
      btn.textContent = m.etiket;
      btn.setAttribute("aria-label", `Yazı boyutu: ${m.ad}. Değiştirmek için tıklayın.`);
    }
  }

  // Hash yönlendirme
  function hashOku() {
    const raw = (location.hash || "").replace(/^#\/?/, "");
    if (!raw) return;
    const parts = raw.split("/");
    if (parts[0] === "prompt" && parts[1] && PROMPT_MAP[parts[1].toUpperCase()]) {
      state.tab = "kutuphane";
      state.seciliId = parts[1].toUpperCase();
      state.girdiMetni = "";
    } else if (parts[0] === "bolum" && parts[1] && SEC_MAP[parts[1].toUpperCase()]) {
      state.tab = "kutuphane";
      state.bolum = parts[1].toUpperCase();
      state.grup = "tumu";
      const ilk = PROMPTS.find((p) => p.section === state.bolum);
      if (ilk) {
        state.seciliId = ilk.id;
        state.girdiMetni = "";
      }
    } else if (["kutuphane", "olusturucu", "guvenlik", "akademik", "sozluk"].includes(parts[0])) {
      state.tab = parts[0];
    }
  }

  function hashYaz(yeni) {
    if (location.hash !== yeni) {
      history.replaceState(null, "", yeni);
    }
  }

  // =========================================================================
  // SEKME 1: PROMPT KÜTÜPHANESİ + İNTERAKTİF STÜDYO
  // =========================================================================
  function renderKutuphane(kap) {
    const liste = filtreliPromptlar();
    if (liste.length > 0 && !liste.some((p) => p.id === state.seciliId)) {
      state.seciliId = liste[0].id;
      state.girdiMetni = "";
    }

    const gruplar = [
      { id: "tumu", ad: `Tümü (${PROMPTS.length})` },
      { id: "klinik", ad: "Klinik" },
      { id: "yuksek_risk", ad: "Yüksek Risk (K·M·P·R)", risk: true },
      { id: "akademik", ad: "Akademik" },
      { id: "etik", ad: "Etik & KVKK" },
      { id: "egitim", ad: "Eğitim & Sunum" },
      { id: "ajan", ad: "YZ Ajanları" },
      { id: "ek", ad: `Ek Modüller (${catalog.meta.enhanced_prompts})` },
      { id: "fav", ad: `★ Favoriler (${state.favlar.size})` },
    ];

    const harfButonlari = SECTIONS.map((s) => {
      const pressed = state.bolum === s.code;
      const cls = [
        "harf-btn",
        s.high_risk ? "risk" : "",
        s.prompt_count === 0 ? "bos" : "",
      ]
        .filter(Boolean)
        .join(" ");
      return `<button type="button" class="${cls}" data-bolum="${s.code}" aria-pressed="${pressed}" title="${esc(s.code + ". " + s.title)} (${s.prompt_count} prompt)">${s.code}</button>`;
    }).join("");

    kap.innerHTML = `
      <section class="filtre-kutu" aria-label="Prompt arama ve filtreleme">
        <div class="arama-satir">
          <div class="arama-sarma">
            <input id="promptAra" class="arama-girdi" type="search" value="${esc(state.q)}"
              placeholder="Başlık, tanı, ölçek, kılavuz veya XML içeriğinde ara (ör. DEHB, KVKK, SPI, PRISMA, CPIC)..."
              aria-label="Prompt ara">
            <span class="arama-kisayol" aria-hidden="true">Ctrl+K · /</span>
          </div>
          <span class="sayac" id="sonucSayac">${liste.length} / ${PROMPTS.length} prompt</span>
          ${
            state.q || state.bolum || state.grup !== "tumu"
              ? `<button type="button" class="mini-btn" id="filtreTemizle">Filtreleri sıfırla</button>`
              : ""
          }
        </div>
        <div class="grup-serit" role="group" aria-label="Kategori filtresi">
          ${gruplar
            .map(
              (g) =>
                `<button type="button" class="cip ${g.risk ? "risk-cip" : ""}" data-grup="${g.id}" aria-pressed="${state.grup === g.id}">${esc(g.ad)}</button>`
            )
            .join("")}
        </div>
        <div class="bolum-serit" role="group" aria-label="A'dan Z'ye bölüm seçici">
          <button type="button" class="harf-btn" data-bolum="" aria-pressed="${state.bolum === ""}" title="Tüm bölümler">A–Z</button>
          ${harfButonlari}
        </div>
        <details class="harita-detay">
          <summary>🗺 Görsel 25-Bölüm (A–Z) Yoğunluk &amp; Klinik Risk Haritası (${PROMPTS.length} prompt)</summary>
          <div class="bolum-harita-grid" role="group" aria-label="Görsel bölüm yoğunluk haritası">
            ${SECTIONS.map((s) => {
              const maks = Math.max(1, ...SECTIONS.map((x) => x.prompt_count));
              const yuz = Math.round((s.prompt_count / maks) * 100);
              const cls = ["bh-kart", s.high_risk ? "risk" : "", s.prompt_count === 0 ? "bos" : ""].filter(Boolean).join(" ");
              return `<button type="button" class="${cls}" data-bolum="${s.code}" aria-pressed="${state.bolum === s.code}">
                <span class="bh-ust"><span class="bh-kod">${s.code}${s.high_risk ? " ⚠" : ""}</span><span class="bh-say">${s.prompt_count}</span></span>
                <span class="bh-ad">${esc(s.title)}</span>
                <span class="bh-bar"><i style="width:${yuz}%"></i></span>
              </button>`;
            }).join("")}
          </div>
        </details>
      </section>
      <div class="kutuphane-grid">
        <div class="liste-sutun" id="listeSutun" aria-label="Prompt listesi"></div>
        <aside class="studyo" id="studyoPanel" aria-label="Seçili prompt stüdyosu"></aside>
      </div>
    `;

    // Olaylar
    const araInput = kap.querySelector("#promptAra");
    araInput.addEventListener("input", (e) => {
      state.q = e.target.value;
      guncelleKutuphaneListeVeStudyo();
    });

    const temizleBtn = kap.querySelector("#filtreTemizle");
    if (temizleBtn) {
      temizleBtn.addEventListener("click", () => {
        state.q = "";
        state.grup = "tumu";
        state.bolum = "";
        renderAktifSekme();
      });
    }

    kap.querySelectorAll("[data-grup]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.grup = btn.getAttribute("data-grup");
        state.bolum = "";
        renderAktifSekme();
      });
    });

    kap.querySelectorAll("[data-bolum]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const kod = btn.getAttribute("data-bolum");
        state.bolum = state.bolum === kod ? "" : kod;
        if (state.bolum) {
          hashYaz(`#/bolum/${state.bolum}`);
        } else {
          hashYaz("#/kutuphane");
        }
        renderAktifSekme();
      });
    });

    guncelleKutuphaneListeVeStudyo();
  }

  function guncelleKutuphaneListeVeStudyo() {
    const liste = filtreliPromptlar();
    const sayacEl = document.getElementById("sonucSayac");
    if (sayacEl) sayacEl.textContent = `${liste.length} / ${PROMPTS.length} prompt`;

    if (liste.length > 0 && !liste.some((p) => p.id === state.seciliId)) {
      state.seciliId = liste[0].id;
      state.girdiMetni = "";
    }

    const listeKap = document.getElementById("listeSutun");
    const studyoKap = document.getElementById("studyoPanel");
    if (!listeKap || !studyoKap) return;

    if (liste.length === 0) {
      const secObj = state.bolum ? SEC_MAP[state.bolum] : null;
      listeKap.innerHTML = `<div class="kutu"><p>${
        secObj && secObj.prompt_count === 0
          ? `<strong>${esc(secObj.code)}. ${esc(secObj.title)}</strong> bölümü karşılaştırma tabloları ve akademik iş akışlarından oluşur. Bu bölümün özetine <button type="button" class="mini-btn" id="gitAkademik">Akademik &amp; Kurumsal</button> sekmesinden ulaşabilirsiniz.`
          : "Arama ölçütlerinize uyan prompt bulunamadı."
      }</p></div>`;
      const ga = listeKap.querySelector("#gitAkademik");
      if (ga) {
        ga.addEventListener("click", () => {
          state.tab = "akademik";
          hashYaz("#/akademik");
          renderAktifSekme();
        });
      }
      studyoKap.innerHTML = `<p class="kucuk">Görüntülenecek prompt seçilmedi.</p>`;
      return;
    }

    // Bölümlere göre gruplu liste
    let html = "";
    let sonBolum = "";
    for (const p of liste) {
      if (p.section !== sonBolum) {
        sonBolum = p.section;
        const sm = SEC_MAP[p.section];
        html += `<div class="bolum-ayrac ${sm && sm.high_risk ? "risk" : ""}">${esc(p.section)}. ${esc(p.section_title)}</div>`;
      }
      const aktif = p.id === state.seciliId;
      const fav = state.favlar.has(p.id);
      const ekRozet = p.source_edition === "gelistirilmis-2026" ? `<span class="rozet ek">Ek Modül</span>` : "";
      html += `
        <button type="button" class="prompt-satir ${p.high_risk ? "risk-sol" : ""}" data-pid="${p.id}" aria-current="${aktif}">
          <div class="ps-ust">
            <span class="ps-kod">${esc(p.id)} · ${esc(p.display_no)}${fav ? " ★" : ""}</span>
            ${ekRozet}
          </div>
          <span class="ps-baslik">${esc(p.title)}</span>
          <span class="ps-amac">${esc(p.purpose)}</span>
        </button>
      `;
    }
    listeKap.innerHTML = html;

    listeKap.querySelectorAll("[data-pid]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const pid = btn.getAttribute("data-pid");
        state.seciliId = pid;
        state.girdiMetni = "";
        hashYaz(`#/prompt/${pid}`);
        listeKap.querySelectorAll("[data-pid]").forEach((b) =>
          b.setAttribute("aria-current", String(b.getAttribute("data-pid") === pid))
        );
        renderStudyo(PROMPT_MAP[pid]);
        if (window.innerWidth <= 920) {
          studyoKap.scrollIntoView({ behavior: "smooth", block: "start" });
        }
      });
    });

    const secili = PROMPT_MAP[state.seciliId] || liste[0];
    renderStudyo(secili);
  }

  function renderStudyo(p) {
    const studyoKap = document.getElementById("studyoPanel");
    if (!studyoKap || !p) return;

    const sec = SEC_MAP[p.section] || {};
    studyoKap.className = `studyo ${p.high_risk ? "risk-studyo" : ""}`;
    const fav = state.favlar.has(p.id);
    const inputValue = state.girdiMetni !== "" ? state.girdiMetni : p.fields.input;
    const pii = piiTara(state.girdiMetni);

    const vinyetBtns = (ekler.vinyetler || [])
      .map(
        (v) =>
          `<button type="button" class="mini-btn" data-vinyet="${v.id}" title="${esc(v.baslik)}">${esc(v.id)}</button>`
      )
      .join("");

    const uretilenXML = uretPromptXML(p, state.girdiMetni);

    studyoKap.innerHTML = `
      <div class="studyo-ust">
        <div>
          <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;">
            <span class="rozet ana">${esc(p.section)}. ${esc(p.section_title)}</span>
            <span class="rozet">${esc(p.id)} · ${esc(p.display_no)}</span>
            ${p.high_risk ? `<span class="rozet risk">Yüksek Klinik Risk</span>` : ""}
            ${p.source_edition === "gelistirilmis-2026" ? `<span class="rozet ek">Geliştirilmiş Ek Modül</span>` : ""}
          </div>
          <h2>${esc(p.title)}</h2>
        </div>
        <div class="studyo-eylemler">
          <button type="button" class="mini-btn ${fav ? "fav-aktif" : ""}" id="favToggle" aria-pressed="${fav}">
            ${fav ? "★ Favoride" : "☆ Favorile"}
          </button>
          <button type="button" class="mini-btn" id="linkKopyala">Bağlantı</button>
          <button type="button" class="mini-btn" id="olusturucudaAc">Oluşturucuda aç</button>
        </div>
      </div>

      ${
        sec.safety_warning
          ? `<div class="uyari ${p.high_risk ? "kritik" : ""}" style="margin-top:12px;">
               <strong>Katman II — Bölüm Güvenlik Uyarısı:</strong> ${esc(sec.safety_warning)}
             </div>`
          : ""
      }

      <div class="meta-satir">
        <p><strong>Amaç:</strong> ${esc(p.purpose)}</p>
        <p class="kucuk"><strong>Referans:</strong> ${esc(p.reference)}</p>
      </div>

      <div class="etiket-grup">
        ${(p.tags || []).map((t) => `<span class="rozet">${esc(t)}</span>`).join("")}
      </div>

      <div class="xml-kartlar">
        <div class="xml-blok">
          <div class="xml-etiket-satir"><span class="xml-etiket">&lt;role&gt;</span><span class="kucuk">Uzman rolü</span></div>
          <p class="xml-metin">${esc(p.fields.role)}</p>
        </div>

        <div class="xml-blok">
          <div class="xml-etiket-satir">
            <span class="xml-etiket">&lt;input&gt;</span>
            <span class="kucuk">Anonim vaka veya metninizi buraya yazın (yalnızca tarayıcıda kalır)</span>
          </div>
          <textarea id="studyoInput" class="girdi-alan" aria-label="Prompt girdi alanı">${esc(inputValue)}</textarea>
          <div class="vinyet-bar">
            <span>Örnek anonim vinyet yükle (Ek C):</span>
            ${vinyetBtns}
            <button type="button" class="mini-btn" id="girdiSifirla">Varsayılan</button>
          </div>
          <div id="studyoPiiKutu" class="pii-uyari" ${pii.length ? "" : "hidden"}>
            ${
              pii.length
                ? `<div class="pii-satir"><span>⚠ KVKK Uyarısı (yerel tarama): ${esc(pii.join(", "))}. Yapay zekâya yapıştırmadan önce anonimleştirin!</span><button type="button" class="pii-temizle-btn" id="studyoAnonimBtn">✨ Yerel Anonimleştir</button></div>`
                : ""
            }
          </div>
        </div>

        <div class="xml-blok">
          <div class="xml-etiket-satir"><span class="xml-etiket">&lt;task&gt;</span><span class="kucuk">Ölçülebilir görev</span></div>
          <p class="xml-metin">${esc(p.fields.task)}</p>
        </div>

        <div class="xml-blok">
          <div class="xml-etiket-satir"><span class="xml-etiket">&lt;constraints&gt;</span><span class="kucuk">Sınırlar ve kurallar</span></div>
          <p class="xml-metin">${esc(p.fields.constraints)}</p>
        </div>

        <div class="xml-blok">
          <div class="xml-etiket-satir"><span class="xml-etiket">&lt;format&gt;</span><span class="kucuk">Çıktı biçimi</span></div>
          <p class="xml-metin">${esc(p.fields.format)}</p>
        </div>

        <div class="xml-blok kilitli">
          <div class="xml-etiket-satir">
            <span class="xml-etiket">&lt;safety&gt;</span>
            <span class="kilit-not">🔒 Katman III — Kilitli güvenlik çıpası (silinemez)</span>
          </div>
          <p class="xml-metin">${esc(p.fields.safety)}</p>
        </div>
      </div>

      <div class="secenek-satir">
        <label><input type="checkbox" id="chkDogrulama" ${state.ekleDogrulama ? "checked" : ""}> Ayrı &lt;verification&gt; bloğu ekle</label>
        <label><input type="checkbox" id="chkBeyan" ${state.ekleBeyan ? "checked" : ""}> ICMJE &lt;disclosure&gt; bloğu ekle</label>
        <div class="beyan-ayar" id="beyanAyar" ${state.ekleBeyan ? "" : "hidden"}>
          <input type="text" id="modelGirdi" value="${esc(state.modelAdi)}" placeholder="Model + sürüm (ör. Claude Sonnet 4)">
          <input type="text" id="basHarfGirdi" value="${esc(state.klinisyenBasHarf)}" placeholder="Klinisyen baş harfleri (ör. M.B.U.)">
        </div>
      </div>

      <div class="token-serit" id="xmlMetrikSerit"></div>

      <div class="eylem-bar">
        <button type="button" class="btn-ana" id="xmlKopyalaBtn">XML Promptu Kopyala</button>
        <button type="button" class="btn-ikinci" id="mdKopyalaBtn">Markdown Kopyala</button>
        <button type="button" class="btn-ikinci" id="txtIndirBtn">.txt İndir</button>
      </div>

      <div class="dogrulama-kutu">
        <strong>Klinisyen Doğrulama (HITL Adım 4):</strong> ${esc(p.clinician_verification)}
      </div>

      <div class="crs-eko-serit" aria-label="HITL doğrulama için ilgili ÇRS araçları">
        <span class="crs-eko-baslik">HITL Doğrulama &amp; Kaynak Köprüleri:</span>
        <a class="crs-eko-bag" href="https://hypothermia15.github.io/crs-soru-bankasi/${promptCrsPano(p).hash}" target="_blank" rel="noopener">🧠 ÇRS Soru Bankası (${esc(promptCrsPano(p).etiket)}) ↗</a>
        <a class="crs-eko-bag" href="https://hypothermia15.github.io/psikofarmarehber/" target="_blank" rel="noopener">💊 Psikofarmakoloji Rehberi ↗</a>
        <a class="crs-eko-bag" href="https://hypothermia15.github.io/olcek-puanlama/" target="_blank" rel="noopener">📊 Ölçek Puanlama (51 Ölçek) ↗</a>
      </div>

      <details class="onizleme-detay">
        <summary>Kopyalanacak tam XML çıktısını önizle</summary>
        <pre class="kod-kutu" id="xmlOnizleme">${esc(uretilenXML)}</pre>
      </details>
    `;

    const guncelleOnizleme = () => {
      const xmlOut = uretPromptXML(p, state.girdiMetni);
      const pre = document.getElementById("xmlOnizleme");
      if (pre) pre.textContent = xmlOut;
      const mEl = document.getElementById("xmlMetrikSerit");
      if (mEl) {
        const m = xmlMetrik(xmlOut);
        mEl.innerHTML = `<span class="rozet">~${m.kelime} kelime</span><span class="rozet">~${m.token} token</span><span class="rozet">${m.blok} XML bloğu</span><span class="rozet ok">🔒 &lt;safety&gt; kilitli</span>`;
      }
      const uyariEl = document.getElementById("studyoPiiKutu");
      const bulgu = piiTara(state.girdiMetni);
      if (uyariEl) {
        if (bulgu.length) {
          uyariEl.hidden = false;
          uyariEl.innerHTML = `<div class="pii-satir"><span>⚠ KVKK Uyarısı (yerel tarama): ${esc(bulgu.join(", "))}. Yapay zekâya yapıştırmadan önce anonimleştirin!</span><button type="button" class="pii-temizle-btn" id="studyoAnonimBtn">✨ Yerel Anonimleştir</button></div>`;
          const ab = document.getElementById("studyoAnonimBtn");
          if (ab) {
            ab.onclick = () => {
              state.girdiMetni = piiAnonimlestir(state.girdiMetni);
              ta.value = state.girdiMetni;
              guncelleOnizleme();
              bildir("Kimliklendirici desenler yerel olarak maskelendi.");
            };
          }
        } else {
          uyariEl.hidden = true;
          uyariEl.innerHTML = "";
        }
      }
    };

    const ta = studyoKap.querySelector("#studyoInput");
    guncelleOnizleme();
    ta.addEventListener("input", (e) => {
      state.girdiMetni = e.target.value;
      guncelleOnizleme();
    });

    studyoKap.querySelectorAll("[data-vinyet]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const vid = btn.getAttribute("data-vinyet");
        const v = (ekler.vinyetler || []).find((x) => x.id === vid);
        if (v) {
          state.girdiMetni = `[${v.baslik}] ${v.metin}`;
          ta.value = state.girdiMetni;
          guncelleOnizleme();
          bildir(`${v.id} anonim vinyeti <input> alanına yüklendi.`);
        }
      });
    });

    studyoKap.querySelector("#girdiSifirla").addEventListener("click", () => {
      state.girdiMetni = "";
      ta.value = p.fields.input;
      guncelleOnizleme();
    });

    studyoKap.querySelector("#chkDogrulama").addEventListener("change", (e) => {
      state.ekleDogrulama = e.target.checked;
      guncelleOnizleme();
    });

    studyoKap.querySelector("#chkBeyan").addEventListener("change", (e) => {
      state.ekleBeyan = e.target.checked;
      studyoKap.querySelector("#beyanAyar").hidden = !state.ekleBeyan;
      guncelleOnizleme();
    });

    studyoKap.querySelector("#modelGirdi").addEventListener("input", (e) => {
      state.modelAdi = e.target.value;
      yazJSON(LS_BEYAN, { model: state.modelAdi, basHarf: state.klinisyenBasHarf });
      guncelleOnizleme();
    });

    studyoKap.querySelector("#basHarfGirdi").addEventListener("input", (e) => {
      state.klinisyenBasHarf = e.target.value;
      yazJSON(LS_BEYAN, { model: state.modelAdi, basHarf: state.klinisyenBasHarf });
      guncelleOnizleme();
    });

    studyoKap.querySelector("#xmlKopyalaBtn").addEventListener("click", () => {
      const bulgu = piiTara(state.girdiMetni);
      if (bulgu.length) {
        bildir("Dikkat: Girdide KVKK açısından riskli desen var — kopyalanmadan önce kontrol edin!");
      }
      kopyala(uretPromptXML(p, state.girdiMetni), `${p.id} XML promptu panoya kopyalandı.`);
    });

    studyoKap.querySelector("#mdKopyalaBtn").addEventListener("click", () => {
      kopyala(uretPromptMarkdown(p, state.girdiMetni), `${p.id} Markdown biçiminde kopyalandı.`);
    });

    studyoKap.querySelector("#txtIndirBtn").addEventListener("click", () => {
      indirDosya(`${p.id.toLowerCase()}-prompt.txt`, uretPromptXML(p, state.girdiMetni));
    });

    studyoKap.querySelector("#favToggle").addEventListener("click", () => {
      if (state.favlar.has(p.id)) state.favlar.delete(p.id);
      else state.favlar.add(p.id);
      yazJSON(LS_FAV, Array.from(state.favlar));
      renderAktifSekme();
    });

    studyoKap.querySelector("#linkKopyala").addEventListener("click", () => {
      const url = `${location.origin}${location.pathname}#/prompt/${p.id}`;
      kopyala(url, "Doğrudan prompt bağlantısı kopyalandı.");
    });

    studyoKap.querySelector("#olusturucudaAc").addEventListener("click", () => {
      state.builder = {
        role: p.fields.role,
        input: state.girdiMetni || p.fields.input,
        task: p.fields.task,
        constraints: p.fields.constraints,
        format: p.fields.format,
        verification: p.fields.verification || (ekler.altin_standart_sablon || {}).verification || "",
        safety: p.fields.safety,
        disclosure: `Tool: ${state.modelAdi}. Date: ${bugunISO()}. Human verification: ${state.klinisyenBasHarf}.`,
      };
      state.tab = "olusturucu";
      hashYaz("#/olusturucu");
      renderAktifSekme();
    });
  }

  // =========================================================================
  // SEKME 2: ALTIN STANDART ŞABLON & PROMPT OLUŞTURUCU + EK B + ATÖLYE
  // =========================================================================
  function varsayilanBuilder() {
    const s = ekler.altin_standart_sablon || {};
    return {
      role: s.role || "",
      input: s.input || "",
      task: s.task || "",
      constraints: s.constraints || "",
      format: s.format || "",
      verification: s.verification || "",
      safety:
        s.safety ||
        "İntihar, istismar, ihmal, madde kullanımı, öz-zarar veya başkasına zarar riski varsa çıktının başına CLINICIAN ESCALATION REQUIRED satırını ekle.",
      disclosure: `Tool: ${state.modelAdi}. Date: ${bugunISO()}. Human verification: ${state.klinisyenBasHarf}.`,
    };
  }

  function renderOlusturucu(kap) {
    if (!state.builder) state.builder = varsayilanBuilder();
    const b = state.builder;

    const derleXML = () =>
      [
        `<role>${b.role.trim()}</role>`,
        `<input>${b.input.trim()}</input>`,
        `<task>${b.task.trim()}</task>`,
        `<constraints>${b.constraints.trim()}</constraints>`,
        `<format>${b.format.trim()}</format>`,
        b.verification.trim() ? `<verification>${b.verification.trim()}</verification>` : "",
        `<safety>${b.safety.trim()}</safety>`,
        b.disclosure.trim() ? `<disclosure>${b.disclosure.trim()}</disclosure>` : "",
      ]
        .filter(Boolean)
        .join("\n\n");

    const vinyetBtns = (ekler.vinyetler || [])
      .map((v) => `<button type="button" class="mini-btn" data-bvinyet="${v.id}">${esc(v.id)}</button>`)
      .join("");

    kap.innerHTML = `
      <section class="kutu">
        <div class="ust-satir">
          <div>
            <h2>Altın Standart XML Prompt Oluşturucu (Ek A)</h2>
            <p class="kucuk">Kendi klinik veya akademik promptunuzu 8 yapısal XML etiketiyle oluşturun. <code>&lt;safety&gt;</code> güvenlik çıpası Katman III gereği kilitlidir.</p>
          </div>
          <div class="studyo-eylemler">
            <button type="button" class="mini-btn" id="bSifirla">Ek A Varsayılanına Dön</button>
          </div>
        </div>

        <div class="form-grid" style="margin-top:14px;">
          <div>
            <div class="alan-kutu">
              <label for="b_role"><span>&lt;role&gt; Uzman Rolü</span></label>
              <textarea id="b_role">${esc(b.role)}</textarea>
            </div>
            <div class="alan-kutu">
              <label for="b_input"><span>&lt;input&gt; Anonim Bağlam / Vaka</span></label>
              <textarea id="b_input" style="min-height:92px;">${esc(b.input)}</textarea>
              <div class="vinyet-bar"><span>Örnek vinyet yükle:</span>${vinyetBtns}</div>
              <div id="bPiiUyari" class="pii-uyari" hidden></div>
            </div>
            <div class="alan-kutu">
              <label for="b_task"><span>&lt;task&gt; Tek Cümlelik Ölçülebilir Görev</span></label>
              <textarea id="b_task">${esc(b.task)}</textarea>
            </div>
            <div class="alan-kutu">
              <label for="b_constraints"><span>&lt;constraints&gt; Klinik &amp; Kanıt Sınırları</span></label>
              <textarea id="b_constraints" style="min-height:92px;">${esc(b.constraints)}</textarea>
            </div>
            <div class="alan-kutu">
              <label for="b_format"><span>&lt;format&gt; Çıktı Yapısı</span></label>
              <textarea id="b_format">${esc(b.format)}</textarea>
            </div>
            <div class="alan-kutu">
              <label for="b_verification"><span>&lt;verification&gt; Ayrı Doğrulama Bloğu</span></label>
              <textarea id="b_verification">${esc(b.verification)}</textarea>
            </div>
            <div class="alan-kutu">
              <label for="b_safety"><span>&lt;safety&gt; Güvenlik Çıpası</span><span class="kilit-not">🔒 Kilitli</span></label>
              <textarea id="b_safety" readonly>${esc(b.safety)}</textarea>
            </div>
            <div class="alan-kutu">
              <label for="b_disclosure"><span>&lt;disclosure&gt; ICMJE / Araç Beyanı</span></label>
              <input id="b_disclosure" type="text" value="${esc(b.disclosure)}">
            </div>
          </div>

          <div style="position:sticky;top:14px;">
            <h3>Canlı XML Önizleme</h3>
            <p class="kucuk">Kopyalayıp Claude, ChatGPT veya Gemini penceresine doğrudan yapıştırabilirsiniz.</p>
            <pre class="kod-kutu" id="bOnizleme" style="max-height:540px;">${esc(derleXML())}</pre>
            <div class="eylem-bar">
              <button type="button" class="btn-ana" id="bKopyala">XML Kopyala</button>
              <button type="button" class="btn-ikinci" id="bIndir">.md İndir</button>
            </div>
          </div>
        </div>
      </section>

      <section class="kutu">
        <h2>Ek B — İyi / Kötü Prompt Karşılaştırmaları (Önce / Sonra)</h2>
        <p class="kucuk">Jenerik istemlerin yapılandırılmış klinik promptlara dönüşümünü inceleyin ve tek tıkla oluşturucuya aktarın.</p>
        ${(ekler.once_sonra || [])
          .map(
            (x, idx) => `
          <article class="alt-kart" style="margin-top:12px;">
            <div class="ust-satir">
              <h3>${esc(x.kod)} — ${esc(x.baslik)}</h3>
              <button type="button" class="mini-btn" data-os-ac="${idx}">Oluşturucuda aç</button>
            </div>
            <div class="once-sonra-grid">
              <div class="kotu-kutu">
                <strong style="color:var(--hata);">✗ Kötü prompt</strong>
                <p style="margin:6px 0 0;">"${esc(x.kotu)}"</p>
              </div>
              <div class="iyi-kutu">
                <strong style="color:var(--ok);">✓ Altın standart prompt</strong>
                <pre class="kod-kutu" style="margin-top:6px;">${esc(x.iyi_xml)}</pre>
              </div>
            </div>
            <p class="kucuk" style="margin:6px 0 0;"><strong>Neden daha iyi?</strong> ${esc(x.neden)}</p>
          </article>
        `
          )
          .join("")}
      </section>

      <section class="kutu">
        <h2>Atölye Mini Egzersizleri (${(ekler.atolye_egzersizleri || []).length})</h2>
        <p class="kucuk">Asistan seminerleri, klinik eğitim oturumları ve bireysel pratik için uygulamalı görevler.</p>
        <div class="kart-grid-2">
          ${(ekler.atolye_egzersizleri || [])
            .map(
              (e) => `
            <div class="alt-kart teal">
              <h3>Egzersiz ${esc(e.no)} — ${esc(e.baslik)}</h3>
              <p class="kucuk" style="margin:6px 0 0;color:var(--yazi);">${esc(e.metin)}</p>
            </div>
          `
            )
            .join("")}
        </div>
      </section>
    `;

    const guncelleB = () => {
      const pre = document.getElementById("bOnizleme");
      if (pre) pre.textContent = derleXML();
      const uy = document.getElementById("bPiiUyari");
      const pii = piiTara(b.input);
      if (uy) {
        if (pii.length) {
          uy.hidden = false;
          uy.innerHTML = `<div class="pii-satir"><span>⚠ KVKK Uyarısı (yerel tarama): ${esc(pii.join(", "))}. Göndermeden önce anonimleştirin!</span><button type="button" class="pii-temizle-btn" id="bAnonimBtn">✨ Yerel Anonimleştir</button></div>`;
          const ba = document.getElementById("bAnonimBtn");
          if (ba) {
            ba.onclick = () => {
              b.input = piiAnonimlestir(b.input);
              const bi = kap.querySelector("#b_input");
              if (bi) bi.value = b.input;
              guncelleB();
              bildir("Girdi tarayıcıda anonimleştirildi.");
            };
          }
        } else {
          uy.hidden = true;
          uy.innerHTML = "";
        }
      }
    };

    ["role", "input", "task", "constraints", "format", "verification", "disclosure"].forEach((k) => {
      const el = kap.querySelector(`#b_${k}`);
      if (el) {
        el.addEventListener("input", (e) => {
          b[k] = e.target.value;
          guncelleB();
        });
      }
    });

    kap.querySelectorAll("[data-bvinyet]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const v = (ekler.vinyetler || []).find((x) => x.id === btn.getAttribute("data-bvinyet"));
        if (v) {
          b.input = `[${v.baslik}] ${v.metin}`;
          kap.querySelector("#b_input").value = b.input;
          guncelleB();
          bildir(`${v.id} vinyeti yüklendi.`);
        }
      });
    });

    kap.querySelector("#bSifirla").addEventListener("click", () => {
      state.builder = varsayilanBuilder();
      renderAktifSekme();
      bildir("Ek A varsayılan şablonu yüklendi.");
    });

    kap.querySelector("#bKopyala").addEventListener("click", () => {
      kopyala(derleXML(), "Oluşturulan XML prompt kopyalandı.");
    });

    kap.querySelector("#bIndir").addEventListener("click", () => {
      indirDosya(`crs-prompt-${bugunISO()}.md`, "```xml\n" + derleXML() + "\n```\n", "text/markdown;charset=utf-8");
    });

    kap.querySelectorAll("[data-os-ac]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const x = (ekler.once_sonra || [])[Number(btn.getAttribute("data-os-ac"))];
        if (!x) return;
        const f = x.iyi_fields || {};
        state.builder = {
          role: f.role || "",
          input: f.input || "[Anonimleştirilmiş vaka veya görev girdisi]",
          task: f.task || "",
          constraints: f.constraints || "No definitive diagnosis. No risk score. No medication doses.",
          format: f.format || "Markdown H3, ≤500 words.",
          verification: (ekler.altin_standart_sablon || {}).verification || "",
          safety: f.safety || varsayilanBuilder().safety,
          disclosure: `Tool: ${state.modelAdi}. Date: ${bugunISO()}. Human verification: ${state.klinisyenBasHarf}.`,
        };
        renderAktifSekme();
        window.scrollTo({ top: 0, behavior: "smooth" });
        bildir(`${x.kod} örneği oluşturucuya aktarıldı.`);
      });
    });

    guncelleB();
  }

  // =========================================================================
  // SEKME 3: GÜVENLİK, HITL, KONTROL LİSTESİ & DSM-5-TR ↔ ICD-11
  // =========================================================================
  function renderGuvenlik(kap) {
    const cl = ekler.son_kontrol_listesi || [];
    const tamam = state.kontrol.size;
    const yuzde = cl.length ? Math.round((tamam / cl.length) * 100) : 0;

    const dsmRows = (ekler.dsm_icd_farklari || []).filter((r) => {
      if (!state.dsmAra.trim()) return true;
      return normTR(`${r.alan} ${r.dsm5tr} ${r.icd11}`).includes(normTR(state.dsmAra));
    });

    kap.innerHTML = `
      <section class="kutu">
        <h2>Katmanlı Sorumluluk Reddi (3 Güvenlik Katmanı)</h2>
        <p class="kucuk">Klinikte yapay zekâ kullanım sınırları üç iç içe katmandan oluşur; prompt uyarlanırken hiçbir katman atlanamaz.</p>
        <div class="svg-mimari-grid">
          <div class="svg-cerceve">
            <svg viewBox="0 0 380 210" role="img" aria-label="Üç katmanlı iç içe klinik güvenlik mimarisi diyagramı">
              <rect x="10" y="10" width="360" height="190" rx="18" fill="var(--ana-z)" stroke="var(--ana)" stroke-width="2"/>
              <text x="26" y="34" font-size="11.5" font-weight="800" fill="var(--ana)">KATMAN I · GENEL KLİNİK SORUMLULUK REDDİ</text>
              <rect x="30" y="48" width="320" height="138" rx="14" fill="var(--dikkat-z)" stroke="var(--dikkat)" stroke-width="2"/>
              <text x="46" y="72" font-size="11.5" font-weight="800" fill="var(--dikkat)">KATMAN II · BÖLÜM DÜZEYİ RİSK UYARILARI (K·M·P·R)</text>
              <rect x="52" y="88" width="276" height="82" rx="12" fill="var(--hata-z)" stroke="var(--hata)" stroke-width="2.2"/>
              <text x="190" y="118" text-anchor="middle" font-size="12" font-weight="800" fill="var(--hata)">🔒 KATMAN III · KİLİTLİ &lt;safety&gt; ÇIPASI</text>
              <text x="190" y="138" text-anchor="middle" font-size="10.5" font-weight="600" fill="var(--yazi)">149 / 149 promptta zorunlu · silinemez</text>
              <text x="190" y="155" text-anchor="middle" font-size="10" fill="var(--soluk)">İntihar · İstismar · Öz-zarar → CLINICIAN ESCALATION</text>
            </svg>
          </div>
          <div style="display:grid;gap:10px;">
            ${(ekler.sorumluluk_katmanlari || [])
              .map(
                (k, idx) => `
              <div class="alt-kart ${idx === 2 ? "kirmizi" : idx === 1 ? "amber" : "teal"}">
                <span class="rozet ${idx === 2 ? "risk" : "ana"}">Katman ${esc(k.katman)}</span>
                <h3 style="margin-top:6px;">${esc(k.duzey)}</h3>
                <p class="kucuk" style="color:var(--yazi);margin:4px 0 0;">${esc(k.icerik)}</p>
              </div>
            `
              )
              .join("")}
          </div>
        </div>
      </section>

      <section class="kutu">
        <div class="kontrol-bas">
          <div>
            <h2>Son Kontrol Listesi (${tamam} / ${cl.length})</h2>
            <p class="kucuk">Klinik ya da akademik çıktıyı kullanmadan önce kontrol edin; işaretler yalnızca tarayıcınızda saklanır.</p>
          </div>
          <button type="button" class="mini-btn" id="kontrolSifirla">İşaretleri sıfırla</button>
        </div>
        <div class="ilerleme-cubuk" role="progressbar" aria-valuenow="${yuzde}" aria-valuemin="0" aria-valuemax="100">
          <div class="ilerleme-dolgu" style="width:${yuzde}%;"></div>
        </div>
        <ul class="kontrol-liste">
          ${cl
            .map((madde, idx) => {
              const secili = state.kontrol.has(idx);
              return `<li><label class="${secili ? "secili" : ""}"><input type="checkbox" data-kidx="${idx}" ${secili ? "checked" : ""}><span>${esc(madde)}</span></label></li>`;
            })
            .join("")}
        </ul>
      </section>

      <section class="kutu">
        <h2>Kırmızı Bayrak Tabloları: "Asla" ve "Koşullu" Kullanım</h2>
        <div class="kart-grid-2">
          <div>
            <h3 style="color:var(--hata);margin-bottom:8px;">⛔ "Asla" Kategorisi (Devredilemez)</h3>
            ${(ekler.kirmizi_bayrak_asla || [])
              .map(
                (x) => `
              <div class="alt-kart kirmizi" style="margin-bottom:8px;">
                <strong>${esc(x.gorev)}</strong>
                <p class="kucuk" style="color:var(--yazi);margin:4px 0 0;">${esc(x.gerekce)}</p>
              </div>
            `
              )
              .join("")}
          </div>
          <div>
            <h3 style="color:var(--dikkat);margin-bottom:8px;">⚠ "Koşullu" Kategorisi (Ek Güvence Şart)</h3>
            ${(ekler.kirmizi_bayrak_kosullu || [])
              .map(
                (x) => `
              <div class="alt-kart amber" style="margin-bottom:8px;">
                <strong>${esc(x.gorev)}</strong>
                <p class="kucuk" style="color:var(--yazi);margin:4px 0 0;">${esc(x.kosul)}</p>
              </div>
            `
              )
              .join("")}
          </div>
        </div>
      </section>

      <section class="kutu">
        <h2>İnsan-Döngüde İş Akışı (HITL — 7 Basamak Etkileşimli Akış)</h2>
        <p class="kucuk">Bir basamağa tıklayarak o aşamadaki klinisyen sorumluluğunu inceleyin; aşağıdaki tam tabloda tüm döngü yer alır.</p>
        <div class="hitl-stepper" id="hitlStepper" role="group" aria-label="7 basamaklı HITL seçici">
          ${(ekler.hitl_adimlari || [])
            .map(
              (h, idx) =>
                `<button type="button" class="hitl-step-btn" data-hstep="${idx}" aria-pressed="${idx === 0}">${esc(h.adim)}. ${esc(h.asama)}</button>`
            )
            .join("")}
        </div>
        <div class="alt-kart teal" id="hitlAktifKart" style="margin-bottom:14px;"></div>
        <div class="tablo-sarma">
          <table>
            <thead><tr><th>Adım</th><th>Aşama</th><th>Klinisyenin Sorumluluğu</th></tr></thead>
            <tbody>
              ${(ekler.hitl_adimlari || [])
                .map(
                  (h) =>
                    `<tr><td><strong>${esc(h.adim)}</strong></td><td><strong>${esc(h.asama)}</strong></td><td>${esc(h.sorumluluk)}</td></tr>`
                )
                .join("")}
            </tbody>
          </table>
        </div>
      </section>

      <section class="kutu">
        <div class="ust-satir">
          <div>
            <h2>DSM-5-TR ↔ ICD-11 MBND — Klinik Farklılık Tablosu</h2>
            <p class="kucuk">Çift etiketleme gerektiren temel çocuk ve ergen psikiyatrisi alanları.</p>
          </div>
          <input id="dsmAraInput" class="arama-girdi" style="max-width:280px;padding:7px 11px;" type="search" value="${esc(state.dsmAra)}" placeholder="Tabloda filtrele...">
        </div>
        <div class="tablo-sarma">
          <table>
            <thead><tr><th>Alan</th><th>DSM-5-TR (APA, 2022)</th><th>ICD-11 MBND (WHO, 2022)</th></tr></thead>
            <tbody>
              ${dsmRows
                .map(
                  (r) =>
                    `<tr><td><strong>${esc(r.alan)}</strong></td><td>${esc(r.dsm5tr)}</td><td>${esc(r.icd11)}</td></tr>`
                )
                .join("")}
            </tbody>
          </table>
        </div>
      </section>

      <section class="kutu">
        <h2>Akademik ve Klinik Raporlama Kılavuzları (TRIPOD+AI · DECIDE-AI · ICMJE)</h2>
        <div class="kart-grid-3">
          ${(ekler.raporlama_kilavuzlari || [])
            .map(
              (r) => `
            <div class="alt-kart teal">
              <span class="rozet ana">${esc(r.ad)}</span>
              <p class="kucuk" style="margin:6px 0 4px;"><strong>${esc(r.kaynak)}</strong></p>
              <p class="kucuk" style="color:var(--yazi);margin:0 0 6px;">${esc(r.kapsam)}</p>
              <p class="kucuk" style="margin:0;"><strong>Odak:</strong> ${esc(r.odak)}</p>
            </div>
          `
            )
            .join("")}
        </div>
      </section>
    `;

    kap.querySelectorAll("[data-kidx]").forEach((cb) => {
      cb.addEventListener("change", () => {
        const idx = Number(cb.getAttribute("data-kidx"));
        if (cb.checked) state.kontrol.add(idx);
        else state.kontrol.delete(idx);
        yazJSON(LS_KONTROL, Array.from(state.kontrol));
        renderGuvenlik(kap);
      });
    });

    kap.querySelector("#kontrolSifirla").addEventListener("click", () => {
      state.kontrol.clear();
      yazJSON(LS_KONTROL, []);
      renderGuvenlik(kap);
      bildir("Kontrol listesi sıfırlandı.");
    });

    const hitlAdimlar = ekler.hitl_adimlari || [];
    const hitlKart = kap.querySelector("#hitlAktifKart");
    const hitlGoster = (idx) => {
      const h = hitlAdimlar[idx];
      if (!h || !hitlKart) return;
      hitlKart.innerHTML = `<span class="rozet ana">HITL Adım ${esc(h.adim)} / ${hitlAdimlar.length}</span><h3 style="margin-top:6px;">${esc(h.asama)}</h3><p style="margin:6px 0 0;font-size:0.92rem;">${esc(h.sorumluluk)}</p>`;
      kap.querySelectorAll("[data-hstep]").forEach((b) =>
        b.setAttribute("aria-pressed", String(Number(b.getAttribute("data-hstep")) === idx))
      );
    };
    hitlGoster(0);
    kap.querySelectorAll("[data-hstep]").forEach((b) =>
      b.addEventListener("click", () => hitlGoster(Number(b.getAttribute("data-hstep"))))
    );

    const dsmIn = kap.querySelector("#dsmAraInput");
    dsmIn.addEventListener("input", (e) => {
      state.dsmAra = e.target.value;
      renderGuvenlik(kap);
      const nextEl = document.getElementById("dsmAraInput");
      if (nextEl) {
        nextEl.focus();
        nextEl.setSelectionRange(nextEl.value.length, nextEl.value.length);
      }
    });
  }

  // =========================================================================
  // SEKME 4: AKADEMİK İŞ AKIŞLARI (X & Y), VİNYETLER (EK C), POLİTİKA & ONAM
  // =========================================================================
  function renderAkademik(kap) {
    kap.innerHTML = `
      <section class="kutu">
        <h2>Ek C — Anonimleştirilmiş Eğitim Vaka Vinyetleri (5)</h2>
        <p class="kucuk">Gerçek hastaları temsil etmez; rehberdeki promptları denemek için standart girdi sağlar.</p>
        <div class="kart-grid-2">
          ${(ekler.vinyetler || [])
            .map(
              (v) => `
            <article class="alt-kart teal">
              <div class="ust-satir">
                <h3>${esc(v.baslik)}</h3>
                <button type="button" class="mini-btn" data-v-olustur="${v.id}">Oluşturucuda dene</button>
              </div>
              <p class="kucuk" style="color:var(--yazi);margin:8px 0;">${esc(v.metin)}</p>
              <div class="etiket-grup" style="margin:6px 0 0;">
                <span class="kucuk" style="font-weight:700;">Önerilen:</span>
                ${(v.onerilen_promptlar || [])
                  .filter((pid) => PROMPT_MAP[pid])
                  .map(
                    (pid) =>
                      `<button type="button" class="mini-btn" data-git-prompt="${pid}" data-v-yukle="${v.id}">${esc(pid)}</button>`
                  )
                  .join("")}
              </div>
            </article>
          `
            )
            .join("")}
        </div>
      </section>

      <section class="kutu">
        <h2>Bölüm X — 5 Adımlık Hibrit Akademik İş Akışı ve Veri Gizliliği</h2>
        <div class="tablo-sarma">
          <table>
            <thead><tr><th>Aşama</th><th>Yapay Zekâ Aracı</th><th>İnsan Görevi</th></tr></thead>
            <tbody>
              ${(ekler.hibrit_akis_5adim || [])
                .map(
                  (r) =>
                    `<tr><td><strong>${esc(r.asama)}</strong></td><td>${esc(r.yz_araci)}</td><td>${esc(r.insan_gorevi)}</td></tr>`
                )
                .join("")}
            </tbody>
          </table>
        </div>

        <h3 style="margin-top:18px;">Klinik Veri Gizliliği Karşılaştırması (Bölüm X.5)</h3>
        <div class="tablo-sarma">
          <table>
            <thead><tr><th>Araç</th><th>Klinik Veriye Uygun mu?</th><th>Not</th></tr></thead>
            <tbody>
              ${(ekler.arac_gizlilik || [])
                .map((r) => {
                  const evet = r.uygun.toUpperCase().startsWith("EVET");
                  return `<tr><td><strong>${esc(r.arac)}</strong></td><td><span class="rozet ${evet ? "ok" : "risk"}">${esc(r.uygun)}</span></td><td>${esc(r.not)}</td></tr>`;
                })
                .join("")}
            </tbody>
          </table>
        </div>

        <h3 style="margin-top:18px;">TCEPFT — Alternatif İstem Çerçevesi (Bölüm X.8)</h3>
        <div class="tablo-sarma">
          <table>
            <thead><tr><th>Bileşen</th><th>Açıklama</th><th>Klinik Örnek</th></tr></thead>
            <tbody>
              ${(ekler.tcepft || [])
                .map(
                  (r) =>
                    `<tr><td><strong>${esc(r.bilesen)}</strong></td><td>${esc(r.aciklama)}</td><td>${esc(r.ornek)}</td></tr>`
                )
                .join("")}
            </tbody>
          </table>
        </div>
      </section>

      <section class="kutu">
        <h2>Bölüm Y — Derleme ve Meta-Analiz: 14 Adımlı Boru Hattı</h2>
        <div class="uyari kritik" style="margin:10px 0 14px;">
          <strong>AI'ye Asla Devredilemeyen 6 Nokta (Y.5):</strong>
          <ul style="margin:6px 0 0;padding-left:20px;">
            ${(ekler.ai_devredilemez_6 || []).map((m) => `<li>${esc(m)}</li>`).join("")}
          </ul>
        </div>
        <div class="tablo-sarma">
          <table>
            <thead><tr><th>#</th><th>Adım</th><th>AI Ne Yapar</th><th>Klinisyen Ne Yapar</th><th>Sınır / Dur İşareti</th></tr></thead>
            <tbody>
              ${(ekler.derleme_14adim || [])
                .map(
                  (r) =>
                    `<tr><td><strong>${esc(r.no)}</strong></td><td><strong>${esc(r.adim)}</strong></td><td>${esc(r.ai)}</td><td>${esc(r.klinisyen)}</td><td>${esc(r.sinir)}</td></tr>`
                )
                .join("")}
            </tbody>
          </table>
        </div>
      </section>

      <section class="kutu">
        <h2>Ek F — Akademide Yapay Zekâ Araç Haritası</h2>
        <div class="tablo-sarma">
          <table>
            <thead><tr><th>Akademik Adım</th><th>Önerilen Araçlar</th><th>Kullanım &amp; Dikkat</th></tr></thead>
            <tbody>
              ${(ekler.akademik_arac_haritasi || [])
                .map(
                  (r) =>
                    `<tr><td><strong>${esc(r.adim)}</strong></td><td>${esc(r.araclar)}</td><td>${esc(r.dikkat)}</td></tr>`
                )
                .join("")}
            </tbody>
          </table>
        </div>
      </section>

      <section class="kutu">
        <div class="ust-satir">
          <div>
            <h2>Ek D &amp; Ek E — Kurumsal Politika Şablonu ve Onam Metinleri</h2>
            <p class="kucuk">Klinik birimlerde kurumsal hukuk ve BT onayı ile uyarlanabilir başlangıç taslakları.</p>
          </div>
          <button type="button" class="mini-btn" id="politikaKopyala">Ek D Politikasını Kopyala</button>
        </div>
        <div class="kart-grid-2" style="margin-top:12px;">
          <div>
            <h3>Ek D — Kurumsal AI Kullanım Politikası (10 Madde)</h3>
            ${(ekler.kurumsal_politika || [])
              .map(
                (p) =>
                  `<p class="kucuk" style="color:var(--yazi);margin:6px 0;"><strong>${esc(p.no)}. ${esc(p.baslik)}:</strong> ${esc(p.metin)}</p>`
              )
              .join("")}
          </div>
          <div>
            <h3>Ek E — Aydınlatılmış Onam ve Assent Örnekleri</h3>
            ${(ekler.onam_ornekleri || [])
              .map(
                (o, idx) => `
              <div class="alt-kart" style="margin-top:8px;">
                <div class="ust-satir">
                  <strong>${esc(o.baslik)}</strong>
                  <button type="button" class="mini-btn" data-onam-kopyala="${idx}">Kopyala</button>
                </div>
                <p class="kucuk" style="color:var(--yazi);margin:6px 0 0;">${esc(o.metin)}</p>
              </div>
            `
              )
              .join("")}
          </div>
        </div>
      </section>
    `;

    kap.querySelectorAll("[data-v-olustur]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const v = (ekler.vinyetler || []).find((x) => x.id === btn.getAttribute("data-v-olustur"));
        if (!v) return;
        state.builder = varsayilanBuilder();
        state.builder.input = `[${v.baslik}] ${v.metin}`;
        state.tab = "olusturucu";
        hashYaz("#/olusturucu");
        renderAktifSekme();
        bildir(`${v.id} oluşturucuya aktarıldı.`);
      });
    });

    kap.querySelectorAll("[data-git-prompt]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const pid = btn.getAttribute("data-git-prompt");
        const vid = btn.getAttribute("data-v-yukle");
        const v = (ekler.vinyetler || []).find((x) => x.id === vid);
        state.tab = "kutuphane";
        state.bolum = "";
        state.grup = "tumu";
        state.q = "";
        state.seciliId = pid;
        state.girdiMetni = v ? `[${v.baslik}] ${v.metin}` : "";
        hashYaz(`#/prompt/${pid}`);
        renderAktifSekme();
        bildir(`${pid} açıldı ve ${vid} yüklendi.`);
      });
    });

    kap.querySelector("#politikaKopyala").addEventListener("click", () => {
      const md =
        "# Kurumsal AI Kullanım Politikası Şablonu (Ek D)\n\n" +
        (ekler.kurumsal_politika || [])
          .map((p) => `## ${p.no}. ${p.baslik}\n${p.metin}\n`)
          .join("\n");
      kopyala(md, "Ek D politika şablonu panoya kopyalandı.");
    });

    kap.querySelectorAll("[data-onam-kopyala]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const o = (ekler.onam_ornekleri || [])[Number(btn.getAttribute("data-onam-kopyala"))];
        if (o) kopyala(`${o.baslik}\n\n${o.metin}`, "Onam metni kopyalandı.");
      });
    });
  }

  // =========================================================================
  // SEKME 5: SÖZLÜK, KISALTMALAR, KAYNAKÇA VE AÇIK VERİ
  // =========================================================================
  function renderSozluk(kap) {
    const q = normTR(state.sozlukAra.trim());
    const soz = (ekler.sozluk || []).filter(
      (x) => !q || normTR(`${x.tr} ${x.en} ${x.aciklama}`).includes(q)
    );
    const kis = (ekler.kisaltmalar || []).filter(
      (x) => !q || normTR(`${x.kisaltma} ${x.acilim}`).includes(q)
    );
    const kay = (ekler.kaynakca || []).filter((x) => !q || normTR(x).includes(q));

    kap.innerHTML = `
      <section class="kutu">
        <div class="ust-satir">
          <div>
            <h2>Sözlük, Kısaltmalar ve Kaynakça</h2>
            <p class="kucuk">${(ekler.sozluk || []).length} terim · ${(ekler.kisaltmalar || []).length} kısaltma · ${(ekler.kaynakca || []).length} seçili APA 7 kaynağı</p>
          </div>
          <input id="sozlukAraInput" class="arama-girdi" style="max-width:320px;padding:8px 12px;" type="search"
            value="${esc(state.sozlukAra)}" placeholder="Sözlük, kısaltma veya kaynakçada ara...">
        </div>
      </section>

      <section class="kutu">
        <h2>Açık Veri Dosyaları (Makine-Okunur Katalog)</h2>
        <p class="kucuk">Araştırma boru hatları, prompt değerlendirme kıyaslamaları veya kurumsal uyarlamalar için tüm ${PROMPTS.length} promptu yapılandırılmış biçimde indirebilirsiniz (CC BY-NC-SA 4.0).</p>
        <div class="eylem-bar">
          <a class="btn-ana" href="data/prompts.json" download style="text-decoration:none;">data/prompts.json</a>
          <a class="btn-ikinci" href="data/prompts.yaml" download style="text-decoration:none;">data/prompts.yaml</a>
          <a class="btn-ikinci" href="data/schema.json" download style="text-decoration:none;">data/schema.json</a>
          <a class="btn-ikinci" href="data/rehber_ekler.json" download style="text-decoration:none;">data/rehber_ekler.json</a>
        </div>
      </section>

      <section class="kutu">
        <h2>Sözlük — Türkçe / İngilizce (${soz.length})</h2>
        <div class="tablo-sarma">
          <table>
            <thead><tr><th>Türkçe Terim</th><th>İngilizce Karşılık</th><th>Kısa Açıklama</th></tr></thead>
            <tbody>
              ${soz
                .map(
                  (x) =>
                    `<tr><td><strong>${esc(x.tr)}</strong></td><td>${esc(x.en)}</td><td>${esc(x.aciklama)}</td></tr>`
                )
                .join("")}
            </tbody>
          </table>
        </div>
      </section>

      <section class="kutu">
        <h2>Kısaltmalar (${kis.length})</h2>
        <div class="tablo-sarma">
          <table>
            <thead><tr><th>Kısaltma</th><th>Açılım</th></tr></thead>
            <tbody>
              ${kis
                .map((x) => `<tr><td><strong>${esc(x.kisaltma)}</strong></td><td>${esc(x.acilim)}</td></tr>`)
                .join("")}
            </tbody>
          </table>
        </div>
      </section>

      <section class="kutu">
        <h2>Kaynakça — Seçili APA 7 (${kay.length})</h2>
        <ol style="padding-left:20px;margin:10px 0 0;font-size:0.9rem;">
          ${kay.map((r) => `<li style="margin-bottom:6px;">${esc(r)}</li>`).join("")}
        </ol>
      </section>
    `;

    const si = kap.querySelector("#sozlukAraInput");
    si.addEventListener("input", (e) => {
      state.sozlukAra = e.target.value;
      renderSozluk(kap);
      const next = document.getElementById("sozlukAraInput");
      if (next) {
        next.focus();
        next.setSelectionRange(next.value.length, next.value.length);
      }
    });
  }

  // =========================================================================
  // ANA RENDER VE BAŞLATMA
  // =========================================================================
  function renderAktifSekme() {
    document.querySelectorAll("[data-tab]").forEach((btn) => {
      btn.setAttribute("aria-selected", String(btn.getAttribute("data-tab") === state.tab));
    });
    const kap = document.getElementById("govde");
    if (!kap) return;
    if (state.tab === "kutuphane") renderKutuphane(kap);
    else if (state.tab === "olusturucu") renderOlusturucu(kap);
    else if (state.tab === "guvenlik") renderGuvenlik(kap);
    else if (state.tab === "akademik") renderAkademik(kap);
    else if (state.tab === "sozluk") renderSozluk(kap);
  }

  function baslat() {
    uygulaTema(okuJSON(LS_TEMA, null), false);
    uygulaYazi(okuJSON(LS_YAZI, "normal"), false);
    hashOku();

    const temaBtn = document.getElementById("temaBtn");
    if (temaBtn) {
      temaBtn.addEventListener("click", () => {
        const aktif = etkinTema(document.documentElement.getAttribute("data-tema"));
        const siradaki = aktif === "acik" ? "sepya" : aktif === "sepya" ? "koyu" : "acik";
        uygulaTema(siradaki, true);
        bildir(`Tema: ${TEMA_META[siradaki].ad}`);
      });
    }

    const yaziBtn = document.getElementById("yaziBtn");
    if (yaziBtn) {
      yaziBtn.addEventListener("click", () => {
        const aktif = document.documentElement.getAttribute("data-yazi") || "normal";
        const siradaki = aktif === "normal" ? "buyuk" : aktif === "buyuk" ? "cok-buyuk" : "normal";
        uygulaYazi(siradaki, true);
        bildir(`Yazı boyutu: ${YAZI_META[siradaki].ad}`);
      });
    }

    const okumaCizgi = document.getElementById("okumaCizgi");
    const yukariBtn = document.getElementById("yukariBtn");
    const guncelleKaydirma = () => {
      const y = window.scrollY || document.documentElement.scrollTop || 0;
      const maxY = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      if (okumaCizgi) okumaCizgi.style.width = `${Math.min(100, (y / maxY) * 100).toFixed(1)}%`;
      if (yukariBtn) yukariBtn.hidden = y < 420;
    };
    window.addEventListener("scroll", guncelleKaydirma, { passive: true });
    if (yukariBtn) {
      yukariBtn.addEventListener("click", () => window.scrollTo({ top: 0, behavior: "smooth" }));
    }

    document.querySelectorAll("[data-tab]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.tab = btn.getAttribute("data-tab");
        hashYaz(`#/${state.tab}`);
        renderAktifSekme();
      });
    });

    window.addEventListener("hashchange", () => {
      hashOku();
      renderAktifSekme();
    });

    // Klavye kısayolları: Ctrl+K / Cmd+K veya / ile aramaya odaklan
    document.addEventListener("keydown", (e) => {
      const aramaKisayolu =
        ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") ||
        (e.key === "/" &&
          document.activeElement &&
          !["INPUT", "TEXTAREA", "SELECT"].includes(document.activeElement.tagName));
      if (aramaKisayolu) {
        e.preventDefault();
        if (state.tab !== "kutuphane") {
          state.tab = "kutuphane";
          hashYaz("#/kutuphane");
          renderAktifSekme();
        }
        const ara = document.getElementById("promptAra");
        if (ara) {
          requestAnimationFrame(() => {
            ara.focus();
            ara.select();
          });
        }
      }
    });

    renderAktifSekme();
    guncelleKaydirma();

    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("sw.js").catch(() => {});
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", baslat);
  } else {
    baslat();
  }
})();

/* 12 Aralık 2026 lansmanına dek GitHub Pages üzerinde ← Rehberler bağlantısını GitHub giriş vitrinine yönlendir */
(function(){if(typeof location==="undefined"||!location.hostname.endsWith("github.io"))return;if(Date.now()>=Date.parse("2026-12-12T00:00:00+03:00"))return;var fn=function(){document.querySelectorAll('a[href*="miracbarisusta.com/rehberler"]').forEach(function(a){a.href="https://github.com/hypothermia15#rehberler";});};if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",fn);else fn();})();
