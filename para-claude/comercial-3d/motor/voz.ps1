param([string]$lista)
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Speech
$s = New-Object System.Speech.Synthesis.SpeechSynthesizer
$v = $s.GetInstalledVoices() | Where-Object { $_.Enabled -and $_.VoiceInfo.Culture.Name -like 'es*' } | Sort-Object { $_.VoiceInfo.Culture.Name -ne 'es-MX' } | Select-Object -First 1
if (-not $v) { exit 3 }
$s.SelectVoice($v.VoiceInfo.Name)
$s.Rate = 1
foreach ($q in (Get-Content -LiteralPath $lista -Raw -Encoding UTF8 | ConvertFrom-Json)) {
  $s.SetOutputToWaveFile($q.archivo)
  $s.Speak([string]$q.texto)
  $s.SetOutputToNull()
}
$s.Dispose()
