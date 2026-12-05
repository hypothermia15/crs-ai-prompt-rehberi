# -*- coding: utf-8 -*-
"""Google Drive'dan dışa aktarılan kitap ve ek modül Markdown dosyalarını
yapılandırılmış JSON ve YAML veri dosyalarına dönüştürür.

Kullanım:
    python tools/parse_book.py --book <kitap.md> [--enhanced <gelistirilmis.md>]
"""

from __future__ import annotations

import argparse
import json
import re
from pathlib import Path

KOK = Path(__file__).resolve().parent.parent
DATA_DIR = KOK / "data"

HIGH_RISK_SECTIONS = {"K", "M", "P", "R"}

SECTION_GROUP = {
    "A": "klinik",
    "B": "klinik",
    "C": "klinik",
    "D": "akademik",
    "E": "akademik",
    "F": "klinik",
    "G": "etik",
    "H": "egitim",
    "I": "akademik",
    "J": "etik",
    "K": "yuksek_risk",
    "L": "klinik",
    "M": "yuksek_risk",
    "N": "klinik",
    "O": "klinik",
    "P": "yuksek_risk",
    "R": "yuksek_risk",
    "S": "klinik",
    "T": "klinik",
    "U": "klinik",
    "V": "klinik",
    "W": "ajan",
    "X": "akademik",
    "Y": "akademik",
    "Z": "egitim",
}

GROUP_LABELS = {
    "klinik": "Klinik Değerlendirme ve Uygulama",
    "yuksek_risk": "Yüksek Klinik Risk (K, M, P, R)",
    "akademik": "Akademik Araştırma ve Derleme",
    "etik": "Etik, KVKK ve Kalite Kontrol",
    "egitim": "Eğitim, Süpervizyon ve Sunum",
    "ajan": "Yapay Zekâ Ajanları ve Otomasyon",
}

TAG_NAMES = (
    "role",
    "input",
    "task",
    "constraints",
    "format",
    "verification",
    "safety",
    "disclosure",
)


def unescape_gdoc_md(text: str) -> str:
    """Google Docs Markdown export kaçışlarını temizler."""
    text = text.replace("\u00a0", " ")
    # Backslash-escaped punctuation from Docs -> Markdown export
    text = re.sub(r"\\([<>\\|+*_#\[\]()\.\-\$&~`!{}])", r"\1", text)
    text = re.sub(r"[ \t]+", " ", text)
    return text.strip()


def strip_md_bold_italic(text: str) -> str:
    t = unescape_gdoc_md(text)
    t = re.sub(r"^\*\*(.+)\*\*$", r"\1", t)
    t = re.sub(r"^\*(.+)\*$", r"\1", t)
    t = t.replace("**", "").strip()
    return t


def parse_xml_fields(raw_box: str) -> dict[str, str]:
    """<role>...</role> biçimindeki XML bloklarını ayrıştırır."""
    cleaned = unescape_gdoc_md(raw_box)
    # Remove outer table pipes if present
    cleaned = cleaned.strip()
    if cleaned.startswith("|"):
        cleaned = cleaned[1:]
    if cleaned.endswith("|"):
        cleaned = cleaned[:-1]
    cleaned = cleaned.strip()

    fields: dict[str, str] = {}
    for tag in TAG_NAMES:
        m = re.search(rf"<{tag}>(.*?)</{tag}>", cleaned, re.DOTALL | re.IGNORECASE)
        if m:
            val = re.sub(r"\s+", " ", m.group(1)).strip()
            fields[tag] = val
    return fields


def build_xml_text(fields: dict[str, str]) -> str:
    parts = []
    for tag in TAG_NAMES:
        val = fields.get(tag, "").strip()
        if val:
            parts.append(f"<{tag}>{val}</{tag}>")
    return "\n".join(parts)


def parse_md_table(lines: list[str], start_idx: int) -> tuple[list[list[str]], int]:
    """Basit Markdown tablosunu satır listesi olarak ayrıştırır."""
    rows: list[list[str]] = []
    i = start_idx
    while i < len(lines):
        line = lines[i].strip()
        if not line.startswith("|"):
            break
        # Separator row like | :---- | :---- |
        if re.match(r"^\|\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?$", line):
            i += 1
            continue
        # Split on unescaped pipes
        raw_cells = re.split(r"(?<!\\)\|", line.strip("|"))
        cells = [strip_md_bold_italic(c) for c in raw_cells]
        rows.append(cells)
        i += 1
    return rows, i


def infer_tags(sec_code: str, title: str, purpose: str, refs: str, xml_text: str) -> list[str]:
    blob = f"{title} {purpose} {refs} {xml_text}".lower()
    tags: list[str] = []
    checks = [
        ("DSM-5-TR", r"dsm-5"),
        ("ICD-11", r"icd-11"),
        ("KVKK/GDPR", r"kvkk|gdpr|eu ai act|anonim|gizlilik|onam"),
        ("Özkıyım/Kriz", r"özkıyım|intihar|suicid|spi|c-ssrs|kriz|öz-zarar|self-harm|escalation"),
        ("Psikofarmakoloji", r"psikotrop|ilaç|ssri|stimülan|antipsikotik|cyp|farmakogenom|cpic|qtc"),
        ("DEHB", r"\bdehb\b|\badhd\b"),
        ("Otizm (OSB)", r"\bosb\b|otizm|autism|ados"),
        ("Travma/TSSB", r"travma|tssb|ptsd|tf-cbt|\bace\b|istismar|ihmal"),
        ("Aile/Psikoeğitim", r"aile|ebeveyn|psikoeğitim|okul|çocuk dili|parent"),
        ("Derleme/Literatür", r"prisma|pico|pubmed|sistematik|meta-analiz|derleme|literatür|elicit|consensus"),
        ("Ölçek/Psikometri", r"ölçek|sdq|cbcl|scared|mfq|cdi|psikometri|wisc"),
        ("Ajan/Otomasyon", r"\bajan\b|agent|orchestrator|pipeline|boru hattı|mcp"),
        ("Sunum/Eğitim", r"slayt|sunum|osce|atölye|süpervizyon|asistan|workshop"),
        ("Raporlama Kılavuzu", r"tripod|decide-ai|consort|spirit|icmje|casp|jbi"),
    ]
    for label, pat in checks:
        if re.search(pat, blob):
            tags.append(label)
    if sec_code in HIGH_RISK_SECTIONS and "Yüksek Risk" not in tags:
        tags.insert(0, "Yüksek Risk")
    return tags[:6]


def parse_book_markdown(book_path: Path) -> tuple[list[dict], list[dict], dict]:
    raw = book_path.read_text(encoding="utf-8")
    all_lines = raw.splitlines()
    img_start = next((i for i, l in enumerate(all_lines) if re.match(r"^\[image\d+\]:", l)), len(all_lines))
    lines = all_lines[:img_start]

    sections: dict[str, dict] = {}
    section_order: list[str] = []
    prompts: list[dict] = []

    cur_sec: str | None = None
    i = 0
    n = len(lines)

    while i < n:
        line = lines[i].strip()

        # Detect major A-Z section headers
        m_sec = re.match(r"^#\s+\*\*([A-Z])\.\s+(.+?)\*\*\s*$", line)
        if m_sec:
            code = m_sec.group(1)
            title = unescape_gdoc_md(m_sec.group(2))
            cur_sec = code
            if code not in sections:
                sections[code] = {
                    "code": code,
                    "title": title,
                    "group": SECTION_GROUP.get(code, "klinik"),
                    "group_label": GROUP_LABELS[SECTION_GROUP.get(code, "klinik")],
                    "high_risk": code in HIGH_RISK_SECTIONS,
                    "purpose": "",
                    "safety_warning": "",
                    "prompt_count": 0,
                }
                section_order.append(code)
            i += 1
            continue

        # Stop section tracking at non-A-Z top-level sections after Z
        if re.match(r"^#\s+\*\*(Atölye|Son Kontrol|Ek |Sözlük|Kısaltmalar|Kaynakça)", line):
            cur_sec = None
            i += 1
            continue

        # Capture section purpose
        if cur_sec and line.startswith("**Bölüm amacı.**"):
            sections[cur_sec]["purpose"] = unescape_gdoc_md(line.replace("**Bölüm amacı.**", "").strip())
            i += 1
            continue

        # Capture section special safety warning box
        if cur_sec and line.startswith("| Bu bölüm için özel güvenlik uyarısı"):
            warn = unescape_gdoc_md(line.strip("|").strip())
            warn = re.sub(r"^Bu bölüm için özel güvenlik uyarısı\s*", "", warn).strip()
            sections[cur_sec]["safety_warning"] = warn
            i += 1
            continue

        # Capture prompt block
        m_p = re.match(r"^\*\*Prompt\s+([A-Z]?\d+)\s+[—–-]\s+(.+?)\*\*\s*$", line)
        if m_p and cur_sec:
            raw_num = m_p.group(1)
            title = unescape_gdoc_md(m_p.group(2))
            pid = f"P{int(raw_num):03d}" if raw_num.isdigit() else raw_num
            display_no = f"Prompt {raw_num}"

            purpose = ""
            reference = ""
            xml_raw = ""
            verification = ""

            j = i + 1
            while j < n:
                nxt = lines[j].strip()
                if nxt.startswith("**Prompt ") or re.match(r"^#{1,2}\s+\*\*", nxt):
                    break
                if nxt.startswith("**Amaç:**"):
                    purpose = unescape_gdoc_md(nxt.replace("**Amaç:**", "").strip())
                elif nxt.startswith("**Referans:**"):
                    reference = strip_md_bold_italic(nxt.replace("**Referans:**", "").strip())
                elif nxt.startswith("|") and ("<role>" in nxt or r"\<role\>" in nxt):
                    xml_raw = nxt
                elif nxt.startswith("**Klinisyen doğrulama:**"):
                    verification = unescape_gdoc_md(nxt.replace("**Klinisyen doğrulama:**", "").strip())
                j += 1

            fields = parse_xml_fields(xml_raw)
            xml_text = build_xml_text(fields)

            prompts.append(
                {
                    "id": pid,
                    "number": raw_num,
                    "display_no": display_no,
                    "section": cur_sec,
                    "section_title": sections[cur_sec]["title"],
                    "group": sections[cur_sec]["group"],
                    "high_risk": sections[cur_sec]["high_risk"],
                    "source_edition": "kitap-2026",
                    "title": title,
                    "purpose": purpose,
                    "reference": reference,
                    "fields": fields,
                    "xml": xml_text,
                    "clinician_verification": verification,
                    "tags": infer_tags(cur_sec, title, purpose, reference, xml_text),
                }
            )
            i = j
            continue

        i += 1

    # Now parse reference appendices & foundational tables from the same book
    ekler = parse_book_appendices(lines)

    # W, X, Y bölümlerinde standart kutu başlığı farklı olduğu için kitap metnindeki özet ve uyarıları tamamla
    fallbacks = {
        "W": (
            "Çok adımlı, araç çağırabilen yapay zekâ ajanlarını literatür tarama, eleştirel okuma, sentetik veri analizi ve etik denetimde insan gözetimiyle yapılandırmak.",
            "Tek bir ajan veya alt ajan klinik karar veremez; her kritik adımda (STOP) klinisyen onayı, izin listesi (allow-list), döngü-savar ve KVKK/BAA sınırları zorunludur.",
        ),
        "X": (
            "Akademik yapay zekâ araçlarını (Consensus, Elicit, SciSpace, Scite, Perplexity, NotebookLM, Claude) literatür tarama, yazım, maliyet ve veri gizliliği açısından karşılaştırmak.",
            "Hasta tanımlayıcı bilgi (TC, ad, dosya no, fotoğraf) tüketici sürümü hiçbir AI aracına girmez; tüm akademik çıktılar 4 adımlı insan gözetimiyle (DOI/PMID kontrolü dahil) doğrulanır.",
        ),
        "Y": (
            "Sistematik derleme ve meta-analiz sürecinde 14 adımlı boru hattı boyunca yapay zekânın rolünü, sınırlarını ve insana özgü 6 devredilemez sorumluluğu tanımlamak.",
            "Etik kurul / PROSPERO ön kaydı ve ICMJE 2024 AI beyanı zorunludur; tam metin seçimi, risk-of-bias, istatistiksel meta-analiz yorumu ve GRADE kararı AI'ye devredilemez.",
        ),
    }
    for code, (p_fb, w_fb) in fallbacks.items():
        if code in sections:
            if not sections[code]["purpose"]:
                sections[code]["purpose"] = p_fb
            if not sections[code]["safety_warning"]:
                sections[code]["safety_warning"] = w_fb

    sec_list = [sections[c] for c in section_order]
    return sec_list, prompts, ekler


def parse_enhanced_modules(enhanced_path: Path, sections_by_code: dict[str, dict]) -> list[dict]:
    """Geliştirilmiş sürüm belgesindeki 3 yeni modül promptunu ayrıştırır."""
    raw = enhanced_path.read_text(encoding="utf-8")
    lines = raw.splitlines()
    extra_prompts: list[dict] = []

    cur_sec = None
    i = 0
    n = len(lines)
    seq = 142
    while i < n:
        line = lines[i].strip()
        m_sec = re.match(r"^###\s+\*\*Bölüm\s+([A-Z]):", line)
        if m_sec:
            cur_sec = m_sec.group(1)
            i += 1
            continue

        m_new = re.match(r"^####\s+\*\*YENİ PROMPT:\s*(.+?)\*\*\s*$", line)
        if m_new and cur_sec:
            title = unescape_gdoc_md(m_new.group(1))
            j = i + 1
            while j < n and not lines[j].strip().startswith("|"):
                j += 1
            rows, next_i = parse_md_table(lines, j)
            kv = {}
            for r in rows[1:]:
                if len(r) >= 2:
                    kv[r[0].strip().lower()] = r[1].strip()

            fields = {}
            for tag in ("role", "input", "task", "constraints", "format", "safety"):
                val = kv.get(f"<{tag}>", "")
                if val:
                    fields[tag] = val

            purpose = kv.get("amaç", "")
            reference = kv.get("referans", "")
            xml_text = build_xml_text(fields)
            sec_meta = sections_by_code[cur_sec]
            pid = f"P{seq:03d}"
            extra_prompts.append(
                {
                    "id": pid,
                    "number": f"{cur_sec}+",
                    "display_no": f"Ek Modül ({cur_sec})",
                    "section": cur_sec,
                    "section_title": sec_meta["title"],
                    "group": sec_meta["group"],
                    "high_risk": sec_meta["high_risk"],
                    "source_edition": "gelistirilmis-2026",
                    "title": title,
                    "purpose": purpose,
                    "reference": reference,
                    "fields": fields,
                    "xml": xml_text,
                    "clinician_verification": "Geliştirilmiş sürüm modülü: kılavuz künyesini ve klinik bağlamı (KVKK/CPIC/TRIPOD+AI) bağımsız olarak doğrulayın.",
                    "tags": infer_tags(cur_sec, title, purpose, reference, xml_text),
                }
            )
            seq += 1
            i = next_i
            continue
        i += 1

    return extra_prompts


def find_heading_index(lines: list[str], pattern: str) -> int:
    for idx, l in enumerate(lines):
        if re.search(pattern, l.strip()):
            return idx
    return -1


def parse_book_appendices(lines: list[str]) -> dict:
    """Kitaptaki güvenlik katmanları, HITL, DSM/ICD, kırmızı bayrak,
    Ek A–G, Bölüm X/Y özetleri, atölye egzersizleri, sözlük, kısaltmalar ve kaynakçayı çıkarır."""
    ek: dict = {}

    # 1. Katmanlı Sorumluluk Reddi
    idx = find_heading_index(lines, r"^#\s+\*\*Katmanlı Sorumluluk Reddi\*\*")
    if idx != -1:
        t_idx = next(j for j in range(idx, len(lines)) if lines[j].strip().startswith("| Katman"))
        rows, _ = parse_md_table(lines, t_idx)
        ek["sorumluluk_katmanlari"] = [
            {"katman": r[0], "duzey": r[1], "icerik": r[2]} for r in rows[1:] if len(r) >= 3
        ]

    # 2. DSM-5-TR vs ICD-11
    idx = find_heading_index(lines, r"DSM-5-TR vs\. ICD-11")
    if idx != -1:
        t_idx = next(j for j in range(idx, len(lines)) if lines[j].strip().startswith("| Alan"))
        rows, _ = parse_md_table(lines, t_idx)
        ek["dsm_icd_farklari"] = [
            {"alan": r[0], "dsm5tr": r[1], "icd11": r[2]} for r in rows[1:] if len(r) >= 3
        ]

    # 3. Araç Seçimi
    idx = find_heading_index(lines, r"^#\s+\*\*Araç Seçimi\*\*")
    if idx != -1:
        t_idx = next(j for j in range(idx, len(lines)) if lines[j].strip().startswith("| Araç"))
        rows, _ = parse_md_table(lines, t_idx)
        ek["arac_secimi"] = [
            {"arac": r[0], "kullanim": r[1], "dikkat": r[2], "gorev": r[3]}
            for r in rows[1:]
            if len(r) >= 4
        ]

    # 4. Kırmızı Bayrak Tabloları (Asla + Koşullu)
    idx = find_heading_index(lines, r"^#\s+\*\*Kırmızı Bayrak Tabloları")
    if idx != -1:
        t1 = next(j for j in range(idx, len(lines)) if lines[j].strip().startswith('| "Asla"'))
        rows1, next_i = parse_md_table(lines, t1)
        ek["kirmizi_bayrak_asla"] = [
            {"gorev": r[0], "gerekce": r[1]} for r in rows1[2:] if len(r) >= 2
        ]
        t2 = next(j for j in range(next_i, len(lines)) if lines[j].strip().startswith('| "Koşullu"'))
        rows2, _ = parse_md_table(lines, t2)
        ek["kirmizi_bayrak_kosullu"] = [
            {"gorev": r[0], "kosul": r[1]} for r in rows2[2:] if len(r) >= 2
        ]

    # 5. HITL 7 Basamak
    idx = find_heading_index(lines, r"^#\s+\*\*İnsan-Döngüde İş Akışı")
    if idx != -1:
        t_idx = next(j for j in range(idx, len(lines)) if lines[j].strip().startswith("| Adım"))
        rows, _ = parse_md_table(lines, t_idx)
        ek["hitl_adimlari"] = [
            {"adim": r[0], "asama": r[1], "sorumluluk": r[2]} for r in rows[1:] if len(r) >= 3
        ]

    # 6. Ek A — Altın Standart Şablon
    idx = find_heading_index(lines, r"^#\s+\*\*Ek A\s+—")
    if idx != -1:
        b_idx = next(j for j in range(idx, len(lines)) if lines[j].strip().startswith("|") and "role" in lines[j])
        ek["altin_standart_sablon"] = parse_xml_fields(lines[b_idx])

    # 7. Ek B — İyi / Kötü Karşılaştırmalar (Önce / Sonra)
    idx = find_heading_index(lines, r"^#\s+\*\*Ek B\s+—")
    end_b = find_heading_index(lines, r"^#\s+\*\*Ek C\s+—")
    once_sonra = []
    if idx != -1 and end_b != -1:
        j = idx + 1
        while j < end_b:
            m = re.match(r"^###\s+\*\*(B\.\d+)\s+[—–-]\s+(.+?)\*\*", lines[j].strip())
            if m:
                code, title = m.group(1), unescape_gdoc_md(m.group(2))
                kotu = ""
                iyi_fields: dict[str, str] = {}
                neden = ""
                k = j + 1
                while k < end_b and not lines[k].strip().startswith("### **B."):
                    ln = lines[k].strip()
                    if ln.startswith("**Kötü prompt:**"):
                        kotu = strip_md_bold_italic(ln.replace("**Kötü prompt:**", "").strip()).strip('"“”')
                    elif ln.startswith("|") and "role" in ln:
                        iyi_fields = parse_xml_fields(ln)
                    elif ln.startswith("**Neden daha iyi?**"):
                        neden = unescape_gdoc_md(ln.replace("**Neden daha iyi?**", "").strip())
                    k += 1
                once_sonra.append(
                    {
                        "kod": code,
                        "baslik": title,
                        "kotu": kotu,
                        "iyi_fields": iyi_fields,
                        "iyi_xml": build_xml_text(iyi_fields),
                        "neden": neden,
                    }
                )
                j = k
                continue
            j += 1
    ek["once_sonra"] = once_sonra

    # 8. Ek C — 5 Anonim Vaka Vinyeti
    idx = find_heading_index(lines, r"^#\s+\*\*Ek C\s+—")
    end_c = find_heading_index(lines, r"^#\s+\*\*Ek D\s+—")
    vinyetler = []
    if idx != -1 and end_c != -1:
        j = idx + 1
        while j < end_c:
            m = re.match(r"^###\s+\*\*Vinyet\s+(\d+)\s+[—–-]\s+(.+?)\*\*", lines[j].strip())
            if m:
                vno, vtitle = m.group(1), unescape_gdoc_md(m.group(2))
                body_lines = []
                k = j + 1
                while k < end_c and not lines[k].strip().startswith("### **Vinyet"):
                    if lines[k].strip():
                        body_lines.append(unescape_gdoc_md(lines[k].strip()))
                    k += 1
                full_body = " ".join(body_lines)
                rec_prompts = []
                m_rec = re.search(r"Kullanılabilecek promptlar:\s*(.+?)\.?$", full_body)
                if m_rec:
                    rec_str = m_rec.group(1)
                    full_body = full_body[: m_rec.start()].strip()
                    for tok in re.split(r"[,;]\s*", rec_str):
                        tok = tok.strip()
                        if "–" in tok or "-" in tok:
                            parts = re.split(r"[–-]", tok)
                            if len(parts) == 2 and parts[0].strip().isdigit() and parts[1].strip().isdigit():
                                for num in range(int(parts[0]), int(parts[1]) + 1):
                                    rec_prompts.append(f"P{num:03d}")
                        elif tok.isdigit():
                            rec_prompts.append(f"P{int(tok):03d}")
                vinyetler.append(
                    {
                        "id": f"V{vno}",
                        "baslik": f"Vinyet {vno} — {vtitle}",
                        "metin": full_body,
                        "onerilen_promptlar": rec_prompts,
                    }
                )
                j = k
                continue
            j += 1
    ek["vinyetler"] = vinyetler

    # 9. Ek D — Kurumsal Politika Şablonu
    idx = find_heading_index(lines, r"^#\s+\*\*Ek D\s+—")
    end_d = find_heading_index(lines, r"^#\s+\*\*Ek E\s+—")
    politika = []
    if idx != -1 and end_d != -1:
        j = idx + 1
        while j < end_d:
            m = re.match(r"^####\s+\*\*(\d+)\\\.\s+(.+?)\*\*", lines[j].strip())
            if m:
                num, head = m.group(1), unescape_gdoc_md(m.group(2))
                k = j + 1
                desc = []
                while k < end_d and not lines[k].strip().startswith("#### "):
                    if lines[k].strip():
                        desc.append(unescape_gdoc_md(lines[k].strip()))
                    k += 1
                politika.append({"no": num, "baslik": head, "metin": " ".join(desc)})
                j = k
                continue
            j += 1
    ek["kurumsal_politika"] = politika

    # 10. Ek E — Onam & Assent
    idx = find_heading_index(lines, r"^#\s+\*\*Ek E\s+—")
    end_e = find_heading_index(lines, r"^#\s+\*\*Ek F\s+—")
    if idx != -1 and end_e != -1:
        onam_items = []
        j = idx + 1
        while j < end_e:
            m = re.match(r"^###\s+\*\*(.+?)\*\*", lines[j].strip())
            if m:
                head = unescape_gdoc_md(m.group(1))
                k = j + 1
                body = []
                while k < end_e and not lines[k].strip().startswith("### "):
                    if lines[k].strip():
                        body.append(unescape_gdoc_md(lines[k].strip()))
                    k += 1
                onam_items.append({"baslik": head, "metin": " ".join(body)})
                j = k
                continue
            j += 1
        ek["onam_ornekleri"] = onam_items

    # 11. Ek F — Akademik Araç Haritası
    idx = find_heading_index(lines, r"^#\s+\*\*Ek F\s+—")
    if idx != -1:
        t_idx = next(j for j in range(idx, len(lines)) if lines[j].strip().startswith("| Akademik adım"))
        rows, _ = parse_md_table(lines, t_idx)
        ek["akademik_arac_haritasi"] = [
            {"adim": r[0], "araclar": r[1], "dikkat": r[2]} for r in rows[1:] if len(r) >= 3
        ]

    # 12. Bölüm X.5 Veri Gizliliği & X.7 5 Adımlık Hibrit İş Akışı & X.8 TCEPFT & X.9 4 Adım Gözetim
    idx = find_heading_index(lines, r"^##\s+\*\*X\.5\.")
    if idx != -1:
        t_idx = next(j for j in range(idx, len(lines)) if lines[j].strip().startswith("| Araç"))
        rows, _ = parse_md_table(lines, t_idx)
        ek["arac_gizlilik"] = [
            {"arac": r[0], "uygun": r[1], "not": r[2]} for r in rows[1:] if len(r) >= 3
        ]
    idx = find_heading_index(lines, r"^##\s+\*\*X\.7\.")
    if idx != -1:
        t_idx = next(j for j in range(idx, len(lines)) if lines[j].strip().startswith("| Aşama"))
        rows, _ = parse_md_table(lines, t_idx)
        ek["hibrit_akis_5adim"] = [
            {"asama": r[0], "yz_araci": r[1], "insan_gorevi": r[2]} for r in rows[1:] if len(r) >= 3
        ]
    idx = find_heading_index(lines, r"^##\s+\*\*X\.8\.")
    if idx != -1:
        t_idx = next(j for j in range(idx, len(lines)) if lines[j].strip().startswith("| Bileşen"))
        rows, _ = parse_md_table(lines, t_idx)
        ek["tcepft"] = [
            {"bilesen": r[0], "aciklama": r[1], "ornek": r[2]} for r in rows[1:] if len(r) >= 3
        ]

    # 13. Bölüm Y.1 14 Adım & Y.5 Devredilemeyen 6 Nokta
    idx = find_heading_index(lines, r"^##\s+\*\*Y\.1\.")
    if idx != -1:
        t_idx = next(j for j in range(idx, len(lines)) if lines[j].strip().startswith("| \\#"))
        rows, _ = parse_md_table(lines, t_idx)
        ek["derleme_14adim"] = [
            {"no": r[0], "adim": r[1], "ai": r[2], "klinisyen": r[3], "sinir": r[4]}
            for r in rows[1:]
            if len(r) >= 5
        ]
    idx = find_heading_index(lines, r"^##\s+\*\*Y\.5\.")
    end_y = find_heading_index(lines, r"^#\s+\*\*Z\.")
    if idx != -1 and end_y != -1:
        items = []
        for j in range(idx, end_y):
            ln = lines[j].strip()
            if ln.startswith("* "):
                items.append(unescape_gdoc_md(ln[2:].strip()))
        ek["ai_devredilemez_6"] = items

    # 14. Atölye Mini Egzersizleri (7)
    idx = find_heading_index(lines, r"^#\s+\*\*Atölye Mini Egzersizleri")
    end_a = find_heading_index(lines, r"^#\s+\*\*Son Kontrol Listesi")
    egzersizler = []
    if idx != -1 and end_a != -1:
        j = idx + 1
        while j < end_a:
            m = re.match(r"^###\s+\*\*Egzersiz\s+(\d+)\s+[—–-]\s+(.+?)\*\*", lines[j].strip())
            if m:
                eno, etitle = m.group(1), unescape_gdoc_md(m.group(2))
                k = j + 1
                body = []
                while k < end_a and not lines[k].strip().startswith("### **Egzersiz"):
                    if lines[k].strip():
                        body.append(unescape_gdoc_md(lines[k].strip()))
                    k += 1
                egzersizler.append({"no": eno, "baslik": etitle, "metin": " ".join(body)})
                j = k
                continue
            j += 1
    ek["atolye_egzersizleri"] = egzersizler

    # 15. Son Kontrol Listesi (10 madde)
    idx = find_heading_index(lines, r"^#\s+\*\*Son Kontrol Listesi")
    end_k = find_heading_index(lines, r"^#\s+\*\*Ek A")
    if idx != -1 and end_k != -1:
        cl = []
        for j in range(idx + 1, end_k):
            ln = lines[j].strip()
            if ln.startswith("* ☐"):
                cl.append(unescape_gdoc_md(ln.replace("* ☐", "").strip()))
        ek["son_kontrol_listesi"] = cl

    # 16. Sözlük (TR-EN)
    idx = find_heading_index(lines, r"^#\s+\*\*Sözlük")
    if idx != -1:
        t_idx = next(j for j in range(idx, len(lines)) if lines[j].strip().startswith("| TR terim"))
        rows, _ = parse_md_table(lines, t_idx)
        ek["sozluk"] = [
            {"tr": r[0], "en": r[1], "aciklama": r[2]} for r in rows[1:] if len(r) >= 3
        ]

    # 17. Kısaltmalar
    idx = find_heading_index(lines, r"^#\s+\*\*Kısaltmalar")
    if idx != -1:
        t_idx = next(j for j in range(idx, len(lines)) if lines[j].strip().startswith("| Kısaltma"))
        rows, _ = parse_md_table(lines, t_idx)
        ek["kisaltmalar"] = [
            {"kisaltma": r[0], "acilim": r[1]} for r in rows[1:] if len(r) >= 2
        ]

    # 18. Kaynakça (APA 7)
    idx = find_heading_index(lines, r"^#\s+\*\*Kaynakça")
    if idx != -1:
        refs = []
        for j in range(idx + 1, len(lines)):
            ln = lines[j].strip()
            if ln.startswith("* "):
                refs.append(unescape_gdoc_md(ln[2:].strip()))
        ek["kaynakca"] = refs

    # 19. TRIPOD+AI & DECIDE-AI (Akademik/Klinik Değerlendirme Kılavuzları özeti)
    ek["raporlama_kilavuzlari"] = [
        {
            "ad": "TRIPOD+AI",
            "kaynak": "Collins et al. (2024) — The BMJ",
            "acilim": "Transparent Reporting of a multivariable prediction model for Individual Prognosis Or Diagnosis + AI",
            "kapsam": "Makine öğrenmesi veya regresyon kullanan tüm klinik öngörü modellerinin raporlanması için 27 maddelik kontrol listesi.",
            "odak": "Veri kaynağı, ön işleme, algoritmik şeffaflık, dış doğrulama (validasyon), önyargı (bias) ve adalet (fairness) raporlaması.",
        },
        {
            "ad": "DECIDE-AI",
            "kaynak": "Vasey et al. (2022) — Nature Medicine",
            "acilim": "Developmental and Exploratory Clinical Investigations of DEcision support systems driven by AI",
            "kapsam": "Yapay zekâ tabanlı karar destek sistemlerinin (DSS) klinik ortamdaki ilk aşama, küçük ölçekli klinik testleri için rehber.",
            "odak": "İnsan-döngüde (HITL) entegrasyonu, insan faktörleri ve kullanılabilirlik analizi, erken dönem klinik güvenlik izlemi ve iş akışı uyumu.",
        },
        {
            "ad": "ICMJE 2024 AI Beyanı",
            "kaynak": "ICMJE Recommendations (2024)",
            "acilim": "International Committee of Medical Journal Editors — AI Disclosure",
            "kapsam": "Bilimsel makale, derleme ve sunumlarda üretken yapay zekâ kullanımının şeffaf beyanı.",
            "odak": "AI yazar olamaz; kullanılan araç + sürüm + tarih + kullanım amacı beyan edilir; tüm bilimsel sorumluluk insan yazarlardadır.",
        },
    ]

    return ek


def _yaml_scalar(val) -> str:
    if isinstance(val, bool):
        return "true" if val else "false"
    if isinstance(val, (int, float)):
        return str(val)
    if val is None:
        return "null"
    s = str(val)
    # JSON string escaping is valid double-quoted YAML scalar and safe for all UTF-8 / punctuation
    return json.dumps(s, ensure_ascii=False)


def dump_yaml(obj, indent: int = 0) -> str:
    """Harici bağımlılık olmadan geçerli, okunabilir UTF-8 YAML üretir."""
    sp = " " * indent
    if isinstance(obj, dict):
        if not obj:
            return "{}"
        out = []
        for k, v in obj.items():
            key_str = str(k)
            if isinstance(v, dict):
                if not v:
                    out.append(f"{sp}{key_str}: {{}}")
                else:
                    out.append(f"{sp}{key_str}:")
                    out.append(dump_yaml(v, indent + 2))
            elif isinstance(v, list):
                if not v:
                    out.append(f"{sp}{key_str}: []")
                else:
                    out.append(f"{sp}{key_str}:")
                    out.append(dump_yaml(v, indent + 2))
            elif isinstance(v, str) and "\n" in v:
                out.append(f"{sp}{key_str}: |-")
                for ln in v.splitlines():
                    out.append(f"{sp}  {ln}")
            else:
                out.append(f"{sp}{key_str}: {_yaml_scalar(v)}")
        return "\n".join(out)
    if isinstance(obj, list):
        if not obj:
            return "[]"
        out = []
        for item in obj:
            if isinstance(item, dict):
                items = list(item.items())
                if not items:
                    out.append(f"{sp}- {{}}")
                    continue
                first_k, first_v = items[0]
                if isinstance(first_v, (dict, list)) and first_v:
                    out.append(f"{sp}- {first_k}:")
                    out.append(dump_yaml(first_v, indent + 4))
                elif isinstance(first_v, str) and "\n" in first_v:
                    out.append(f"{sp}- {first_k}: |-")
                    for ln in first_v.splitlines():
                        out.append(f"{sp}    {ln}")
                else:
                    out.append(f"{sp}- {first_k}: {_yaml_scalar(first_v)}")
                for k, v in items[1:]:
                    if isinstance(v, dict):
                        if not v:
                            out.append(f"{sp}  {k}: {{}}")
                        else:
                            out.append(f"{sp}  {k}:")
                            out.append(dump_yaml(v, indent + 4))
                    elif isinstance(v, list):
                        if not v:
                            out.append(f"{sp}  {k}: []")
                        else:
                            out.append(f"{sp}  {k}:")
                            out.append(dump_yaml(v, indent + 4))
                    elif isinstance(v, str) and "\n" in v:
                        out.append(f"{sp}  {k}: |-")
                        for ln in v.splitlines():
                            out.append(f"{sp}    {ln}")
                    else:
                        out.append(f"{sp}  {k}: {_yaml_scalar(v)}")
            else:
                out.append(f"{sp}- {_yaml_scalar(item)}")
        return "\n".join(out)
    return _yaml_scalar(obj)


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--book", required=True, help="Google Doc'tan dışa aktarılan ana kitap Markdown dosyası")
    ap.add_argument("--enhanced", help="Geliştirilmiş sürüm ek modül Markdown dosyası")
    args = ap.parse_args()

    sections, prompts, ekler = parse_book_markdown(Path(args.book))
    sections_by_code = {s["code"]: s for s in sections}

    if args.enhanced:
        extra = parse_enhanced_modules(Path(args.enhanced), sections_by_code)
        prompts.extend(extra)

    # Recount prompts per section
    for s in sections:
        s["prompt_count"] = sum(1 for p in prompts if p["section"] == s["code"])

    catalog = {
        "meta": {
            "title": "Çocuk ve Ergen Psikiyatrisi için Yapay Zekâ Prompt Rehberi",
            "subtitle": "Akademisyenler ve Klinisyenler için Uygulamalı Bir Kaynak",
            "authors": [
                {
                    "name": "Doç. Dr. Tuba Mutluer",
                    "affiliation": "Akdeniz Üniversitesi Tıp Fakültesi, Çocuk ve Ergen Psikiyatrisi AD",
                },
                {
                    "name": "Doç. Dr. Miraç Barış Usta",
                    "affiliation": "Ondokuz Mayıs Üniversitesi Tıp Fakültesi, Çocuk ve Ergen Psikiyatrisi AD",
                    "orcid": "0000-0002-1573-3165",
                },
            ],
            "year": 2026,
            "license": "CC-BY-NC-SA-4.0",
            "total_prompts": len(prompts),
            "book_prompts": sum(1 for p in prompts if p["source_edition"] == "kitap-2026"),
            "enhanced_prompts": sum(1 for p in prompts if p["source_edition"] == "gelistirilmis-2026"),
            "total_sections": len(sections),
            "disclaimer": "Yalnızca eğitim ve klinik muhakemeyi yapılandırma amaçlıdır. Yapay zekâ çıktıları nihai klinik kararın, tanının, ilaç dozunun ve acil risk değerlendirmesinin yerine geçmez.",
        },
        "groups": GROUP_LABELS,
        "sections": sections,
        "prompts": prompts,
    }

    DATA_DIR.mkdir(parents=True, exist_ok=True)
    (DATA_DIR / "prompts.json").write_text(
        json.dumps(catalog, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
    )
    (DATA_DIR / "prompts.yaml").write_text(
        "# Çocuk ve Ergen Psikiyatrisi için Yapay Zekâ Prompt Rehberi (Mutluer & Usta, 2026)\n"
        "# Lisans: CC BY-NC-SA 4.0 — Yalnızca eğitim amaçlıdır.\n"
        + dump_yaml(catalog)
        + "\n",
        encoding="utf-8",
    )
    (DATA_DIR / "rehber_ekler.json").write_text(
        json.dumps(ekler, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
    )

    print(
        f"OK: {len(prompts)} prompt ({catalog['meta']['book_prompts']} kitap + "
        f"{catalog['meta']['enhanced_prompts']} ek modül), {len(sections)} bölüm."
    )
    print(
        "Ekler:",
        {k: (len(v) if isinstance(v, (list, dict)) else 1) for k, v in ekler.items()},
    )


if __name__ == "__main__":
    main()
