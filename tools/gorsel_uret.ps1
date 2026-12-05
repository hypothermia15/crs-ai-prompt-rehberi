#Requires -Version 5.1
# og-image.png (1200x630), icon-192.png ve icon-512.png dosyalarını üretir.
Add-Type -AssemblyName System.Drawing

$kok = Split-Path -Parent $PSScriptRoot

function New-RoundedRectPath {
    param([float]$x, [float]$y, [float]$w, [float]$h, [float]$r)
    $path = New-Object System.Drawing.Drawing2D.GraphicsPath
    $d = $r * 2
    $path.AddArc($x, $y, $d, $d, 180, 90)
    $path.AddArc($x + $w - $d, $y, $d, $d, 270, 90)
    $path.AddArc($x + $w - $d, $y + $h - $d, $d, $d, 0, 90)
    $path.AddArc($x, $y + $h - $d, $d, $d, 90, 90)
    $path.CloseFigure()
    return $path
}

function Save-AppIcon {
    param([int]$Size, [string]$OutPath)
    $bmp = New-Object System.Drawing.Bitmap($Size, $Size)
    $g = [System.Drawing.Graphics]::FromImage($bmp)
    $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
    $g.Clear([System.Drawing.Color]::Transparent)

    $bgBrush = New-Object System.Drawing.SolidBrush([System.Drawing.ColorTranslator]::FromHtml("#0d6b6e"))
    $rectPath = New-RoundedRectPath 0 0 $Size $Size ($Size * 0.22)
    $g.FillPath($bgBrush, $rectPath)

    $penWhite = New-Object System.Drawing.Pen([System.Drawing.ColorTranslator]::FromHtml("#fdfefd"), ($Size * 0.068))
    $penWhite.StartCap = [System.Drawing.Drawing2D.LineCap]::Round
    $penWhite.EndCap = [System.Drawing.Drawing2D.LineCap]::Round
    $penWhite.LineJoin = [System.Drawing.Drawing2D.LineJoin]::Round

    $s = $Size / 64.0
    $g.DrawLines($penWhite, @(
        (New-Object System.Drawing.PointF((23 * $s), (21 * $s))),
        (New-Object System.Drawing.PointF((13 * $s), (32 * $s))),
        (New-Object System.Drawing.PointF((23 * $s), (43 * $s)))
    ))
    $g.DrawLines($penWhite, @(
        (New-Object System.Drawing.PointF((41 * $s), (21 * $s))),
        (New-Object System.Drawing.PointF((51 * $s), (32 * $s))),
        (New-Object System.Drawing.PointF((41 * $s), (43 * $s)))
    ))

    $penGold = New-Object System.Drawing.Pen([System.Drawing.ColorTranslator]::FromHtml("#fff4d6"), ($Size * 0.062))
    $penGold.StartCap = [System.Drawing.Drawing2D.LineCap]::Round
    $penGold.EndCap = [System.Drawing.Drawing2D.LineCap]::Round
    $g.DrawLine($penGold, (35.5 * $s), (18 * $s), (28.5 * $s), (46 * $s))

    $bmp.Save($OutPath, [System.Drawing.Imaging.ImageFormat]::Png)
    $g.Dispose(); $bmp.Dispose(); $bgBrush.Dispose(); $penWhite.Dispose(); $penGold.Dispose()
}

function Save-OgImage {
    param([string]$OutPath)
    $w = 1200; $h = 630
    $bmp = New-Object System.Drawing.Bitmap($w, $h)
    $g = [System.Drawing.Graphics]::FromImage($bmp)
    $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
    $g.TextRenderingHint = [System.Drawing.Text.TextRenderingHint]::AntiAliasGridFit

    # Arka plan
    $g.Clear([System.Drawing.ColorTranslator]::FromHtml("#f4f6f5"))

    # Üst teal şerit
    $teal = New-Object System.Drawing.SolidBrush([System.Drawing.ColorTranslator]::FromHtml("#0d6b6e"))
    $g.FillRectangle($teal, 0, 0, $w, 12)

    # Ana kart
    $cardBrush = New-Object System.Drawing.SolidBrush([System.Drawing.ColorTranslator]::FromHtml("#fdfefd"))
    $cardPen = New-Object System.Drawing.Pen([System.Drawing.ColorTranslator]::FromHtml("#d3dedb"), 2)
    $cardPath = New-RoundedRectPath 48 44 1104 542 24
    $g.FillPath($cardBrush, $cardPath)
    $g.DrawPath($cardPen, $cardPath)

    # Sol içerik
    $fEyebrow = New-Object System.Drawing.Font("Segoe UI", 14, [System.Drawing.FontStyle]::Bold)
    $fTitle = New-Object System.Drawing.Font("Segoe UI", 38, [System.Drawing.FontStyle]::Bold)
    $fSub = New-Object System.Drawing.Font("Segoe UI", 18, [System.Drawing.FontStyle]::Regular)
    $fPill = New-Object System.Drawing.Font("Segoe UI", 13, [System.Drawing.FontStyle]::Bold)
    $fMono = New-Object System.Drawing.Font("Consolas", 12, [System.Drawing.FontStyle]::Regular)
    $fMonoB = New-Object System.Drawing.Font("Consolas", 12, [System.Drawing.FontStyle]::Bold)

    $ink = New-Object System.Drawing.SolidBrush([System.Drawing.ColorTranslator]::FromHtml("#17232b"))
    $muted = New-Object System.Drawing.SolidBrush([System.Drawing.ColorTranslator]::FromHtml("#51606a"))
    $pillBg = New-Object System.Drawing.SolidBrush([System.Drawing.ColorTranslator]::FromHtml("#dff1f0"))
    $redBg = New-Object System.Drawing.SolidBrush([System.Drawing.ColorTranslator]::FromHtml("#fbe6e3"))
    $redInk = New-Object System.Drawing.SolidBrush([System.Drawing.ColorTranslator]::FromHtml("#b3261e"))

    $g.DrawString("AKADEMİK VE KLİNİK REHBER  ·  CC BY-NC-SA 4.0", $fEyebrow, $teal, 90, 88)
    $g.DrawString("Çocuk ve Ergen Psikiyatrisi için", $fTitle, $ink, 86, 124)
    $g.DrawString("Yapay Zekâ Prompt Rehberi", $fTitle, $teal, 86, 184)
    $g.DrawString("149 yapılandırılmış XML prompt · 25 tematik bölüm (A–Z)", $fSub, $muted, 90, 260)
    $g.DrawString("Kilitli güvenlik çıpaları, yerel KVKK kontrolü ve HITL iş akışı", $fSub, $muted, 90, 294)

    # Rozetler
    $pills = @("149 Prompt", "DSM-5-TR & ICD-11", "KVKK & HITL", "Çevrimdışı PWA", "JSON / YAML")
    $px = 90
    foreach ($p in $pills) {
        $sz = $g.MeasureString($p, $fPill)
        $pw = [int]$sz.Width + 26
        $pp = New-RoundedRectPath $px 354 $pw 36 18
        $g.FillPath($pillBg, $pp)
        $g.DrawString($p, $fPill, $teal, ($px + 13), 361)
        $px += $pw + 12
    }

    # Sağ alt / alt XML kartı önizlemesi
    $boxPath = New-RoundedRectPath 90 416 1020 96 14
    $boxBg = New-Object System.Drawing.SolidBrush([System.Drawing.ColorTranslator]::FromHtml("#eef3f2"))
    $g.FillPath($boxBg, $boxPath)
    $g.DrawString("<role>Board-certified child & adolescent psychiatrist (DSM-5-TR + ICD-11)</role>", $fMono, $ink, 110, 430)
    $g.DrawString("<constraints>No definitive diagnosis. No risk scores. No medication doses.</constraints>", $fMono, $muted, 110, 456)
    $safePath = New-RoundedRectPath 106 480 988 26 6
    $g.FillPath($redBg, $safePath)
    $g.DrawString("<safety>[KİLİTLİ] CLINICIAN ESCALATION REQUIRED — Katman III güvenlik çıpası</safety>", $fMonoB, $redInk, 114, 484)

    # Alt yazar satırı
    $fFoot = New-Object System.Drawing.Font("Segoe UI", 14, [System.Drawing.FontStyle]::Bold)
    $fUrl = New-Object System.Drawing.Font("Segoe UI", 14, [System.Drawing.FontStyle]::Bold)
    $g.DrawString("Doç. Dr. Tuba Mutluer  &  Doç. Dr. Miraç Barış Usta  ·  2026", $fFoot, $ink, 90, 536)
    $urlText = "hypothermia15.github.io/crs-ai-prompt-rehberi"
    $urlSz = $g.MeasureString($urlText, $fUrl)
    $g.DrawString($urlText, $fUrl, $teal, (1110 - $urlSz.Width), 536)

    $bmp.Save($OutPath, [System.Drawing.Imaging.ImageFormat]::Png)
    $g.Dispose(); $bmp.Dispose()
}

Save-AppIcon -Size 192 -OutPath (Join-Path $kok "icon-192.png")
Save-AppIcon -Size 512 -OutPath (Join-Path $kok "icon-512.png")
Save-OgImage -OutPath (Join-Path $kok "og-image.png")
Write-Output "OK: icon-192.png, icon-512.png ve og-image.png üretildi."
