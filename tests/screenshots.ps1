# Macht Screenshots der App in Handygröße (412 px breit) mit Beispieldaten. Vorher muss server.ps1 laufen.
param([string]$OutDir = $PSScriptRoot)
Add-Type -AssemblyName System.Drawing
$chromeExe = "$env:ProgramFiles\Google\Chrome\Application\chrome.exe"
$profile = Join-Path $env:TEMP 'bestellapp-chrome-shots'
Remove-Item -Recurse -Force $profile -ErrorAction SilentlyContinue # sonst liefert der Offline-Speicher alte Dateien
foreach ($shot in @(
    @{ name = 'aufgaben'; query = 'mode=tasks&heute=2026-10-27'; dark = $false },
    @{ name = 'aufgaben-dunkel'; query = 'mode=tasks&heute=2026-10-27'; dark = $true },
    @{ name = 'aufgaben-donnerstag'; query = 'mode=tasks&heute=2026-10-29&pool'; dark = $false },
    @{ name = 'aufgaben-monat'; query = 'mode=tasks&heute=2026-10-27&month'; dark = $false },
    @{ name = 'aufgabe-neu'; query = 'mode=tasks&heute=2026-10-27&newtask'; dark = $false },
    @{ name = 'zaehlen'; query = 'view=count&nobackup'; dark = $false },
    @{ name = 'tabacon'; query = 'view=count&sup=tabacon'; dark = $false },
    @{ name = 'bestellliste'; query = 'view=order'; dark = $false },
    @{ name = 'temporaer-unten'; query = 'view=count&temp&ende'; dark = $false },
    @{ name = 'temporaer-fenster'; query = 'view=count&tempdlg'; dark = $false },
    @{ name = 'temporaer-bestellliste'; query = 'view=order&temp'; dark = $false },
    @{ name = 'zaehlen-dunkel'; query = 'view=count'; dark = $true },
    @{ name = 'produkt-bearbeiten'; query = 'view=count&edit=p9'; dark = $false },
    @{ name = 'bearbeiten-modus'; query = 'view=count&edit=keins'; dark = $false },
    @{ name = 'progas'; query = 'mode=gas&gas&heute=2026-11-30&unten'; dark = $false },
    @{ name = 'progas-dunkel'; query = 'mode=gas&gas&heute=2026-11-30'; dark = $true },
    @{ name = 'scrollleiste'; query = 'view=count&lang&scrub'; dark = $false },
    @{ name = 'probe-0511'; query = 'mode=gas&probe=1&heute=2026-11-05&unten'; dark = $false },
    @{ name = 'probe-1011'; query = 'mode=gas&probe=2&heute=2026-11-10&unten'; dark = $false })) {
  $raw = Join-Path $env:TEMP "bestellapp-$($shot.name)-roh.png"
  & $chromeExe --headless=new --disable-gpu "--user-data-dir=$profile" --hide-scrollbars --window-size=800,915 `
    --force-device-scale-factor=1 "--blink-settings=preferredColorScheme=$(if ($shot.dark) { 0 } else { 1 })" `
    --virtual-time-budget=5000 "--screenshot=$raw" "http://localhost:8765/tests/demo.html?$($shot.query)" 2>$null | Out-Null
  # Auf die Handybreite zuschneiden
  $src = [System.Drawing.Image]::FromFile($raw)
  $dst = New-Object System.Drawing.Bitmap 412, 915
  $g = [System.Drawing.Graphics]::FromImage($dst)
  $g.DrawImage($src, (New-Object System.Drawing.Rectangle 0, 0, 412, 915), (New-Object System.Drawing.Rectangle 0, 0, 412, 915), 'Pixel')
  $g.Dispose(); $src.Dispose()
  $file = Join-Path $OutDir "$($shot.name).png"
  $dst.Save($file, [System.Drawing.Imaging.ImageFormat]::Png); $dst.Dispose()
  Remove-Item $raw
  $file
}
