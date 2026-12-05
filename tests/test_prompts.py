# -*- coding: utf-8 -*-
"""ÇRS Yapay Zekâ Prompt Rehberi — otomatik veri, güvenlik ve senkronizasyon testleri."""

from __future__ import annotations

import json
import re
import unittest
from pathlib import Path

KOK = Path(__file__).resolve().parent.parent
DATA = KOK / "data"


class TestPromptKatalogu(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        cls.catalog = json.loads((DATA / "prompts.json").read_text(encoding="utf-8"))
        cls.ekler = json.loads((DATA / "rehber_ekler.json").read_text(encoding="utf-8"))
        cls.yaml_text = (DATA / "prompts.yaml").read_text(encoding="utf-8")
        cls.veri_js = (KOK / "veri.js").read_text(encoding="utf-8")
        cls.index_html = (KOK / "index.html").read_text(encoding="utf-8")

    def test_sayilar_ve_benzersiz_kimlikler(self) -> None:
        prompts = self.catalog["prompts"]
        sections = self.catalog["sections"]
        meta = self.catalog["meta"]

        self.assertEqual(len(prompts), meta["total_prompts"])
        self.assertEqual(len(sections), meta["total_sections"])
        self.assertGreaterEqual(len(prompts), 149)
        self.assertEqual(len(sections), 25)

        ids = [p["id"] for p in prompts]
        self.assertEqual(len(ids), len(set(ids)), "Yinelenen prompt kimliği bulundu.")

        # Bölüm prompt sayıları tutarlı olmalı
        for s in sections:
            gercek = sum(1 for p in prompts if p["section"] == s["code"])
            self.assertEqual(s["prompt_count"], gercek, f"Bölüm {s['code']} sayaç uyuşmuyor.")
            self.assertTrue(s["purpose"].strip(), f"Bölüm {s['code']} amacı boş.")
            self.assertTrue(s["safety_warning"].strip(), f"Bölüm {s['code']} güvenlik uyarısı boş.")

    def test_zorunlu_xml_alanlari_ve_katman3_guvenlik_cipasi(self) -> None:
        sec_codes = {s["code"] for s in self.catalog["sections"]}
        for p in self.catalog["prompts"]:
            self.assertIn(p["section"], sec_codes)
            self.assertTrue(p["title"].strip(), p["id"])
            self.assertTrue(p["purpose"].strip(), p["id"])
            self.assertTrue(p["reference"].strip(), p["id"])
            self.assertTrue(p["clinician_verification"].strip(), p["id"])

            f = p["fields"]
            for alan in ("role", "input", "task", "constraints", "format", "safety"):
                self.assertTrue(f.get(alan, "").strip(), f"{p['id']} eksik alan: {alan}")

            # Katman III: Her promptta kilitli <safety> etiketi bulunmalı
            self.assertIn("<safety>", p["xml"], f"{p['id']} XML içinde <safety> etiketi eksik.")
            self.assertIn("</safety>", p["xml"], f"{p['id']} XML içinde </safety> kapanışı eksik.")

    def test_markdown_kacis_kalintisi_yok(self) -> None:
        raw_p = (DATA / "prompts.json").read_text(encoding="utf-8")
        raw_e = (DATA / "rehber_ekler.json").read_text(encoding="utf-8")
        pat = re.compile(r"\\\\[<>|*+_#\[\]()\.\-\$&]")
        self.assertEqual(pat.findall(raw_p), [], "prompts.json içinde Markdown kaçış kalıntısı var.")
        self.assertEqual(pat.findall(raw_e), [], "rehber_ekler.json içinde Markdown kaçış kalıntısı var.")

    def test_yaml_tum_promptlari_icerir(self) -> None:
        self.assertGreater(len(self.yaml_text), 50000)
        for p in self.catalog["prompts"]:
            self.assertIn(f'id: "{p["id"]}"', self.yaml_text, f"{p['id']} prompts.yaml içinde yok.")

    def test_veri_js_senkron(self) -> None:
        prefix = "window.PROMPT_REHBERI = "
        idx = self.veri_js.index(prefix) + len(prefix)
        json_str = self.veri_js[idx:].strip().rstrip(";").replace("<\\/", "</")
        loaded = json.loads(json_str)
        self.assertEqual(loaded["catalog"], self.catalog)
        self.assertEqual(loaded["ekler"], self.ekler)

    def test_ekler_tam(self) -> None:
        self.assertEqual(len(self.ekler["sorumluluk_katmanlari"]), 3)
        self.assertEqual(len(self.ekler["hitl_adimlari"]), 7)
        self.assertEqual(len(self.ekler["son_kontrol_listesi"]), 10)
        self.assertEqual(len(self.ekler["vinyetler"]), 5)
        self.assertEqual(len(self.ekler["once_sonra"]), 5)
        self.assertEqual(len(self.ekler["atolye_egzersizleri"]), 7)
        self.assertGreaterEqual(len(self.ekler["sozluk"]), 25)
        self.assertGreaterEqual(len(self.ekler["kisaltmalar"]), 30)
        self.assertGreaterEqual(len(self.ekler["kaynakca"]), 35)

    def test_depo_ve_pwa_dosyalari_mevcut(self) -> None:
        gerekli = [
            "index.html",
            "styles.css",
            "app.js",
            "veri.js",
            "sw.js",
            "manifest.webmanifest",
            "favicon.svg",
            "icon-192.png",
            "icon-512.png",
            "og-image.png",
            "assets/img/kapak-levha.jpg",
            "LICENSE",
            "CITATION.cff",
            "README.md",
            ".nojekyll",
            "data/schema.json",
        ]
        for rel in gerekli:
            yol = KOK / rel
            self.assertTrue(yol.exists(), f"Eksik dosya: {rel}")
            if rel != ".nojekyll":
                self.assertGreater(yol.stat().st_size, 0, f"Boş dosya: {rel}")

        # manifest geçerli JSON olmalı
        manifest = json.loads((KOK / "manifest.webmanifest").read_text(encoding="utf-8"))
        self.assertIn("name", manifest)
        self.assertIn("icons", manifest)

        # index.html ana bileşenleri içermeli
        self.assertIn("veri.js", self.index_html)
        self.assertIn("app.js", self.index_html)
        self.assertIn("manifest.webmanifest", self.index_html)


if __name__ == "__main__":
    unittest.main()
