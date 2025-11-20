# PowerShell script to package the Thunderbird extension

$extensionName = "selectsimilar"
$version = "1.4.0"
$outputFile = "$extensionName-$version.xpi"

Write-Host "Packaging Select Similar Messages extension..." -ForegroundColor Cyan

# Files to include in the package
$files = @(
    "manifest.json",
    "background.js",
    "options.html",
    "options.js",
    "sender-analysis.html",
    "sender-analysis.js",
    "icons",
    "README.md"
)

# Check if icons exist
$iconsExist = (Test-Path "icons/icon-48.png") -and (Test-Path "icons/icon-96.png")
if (-not $iconsExist) {
    Write-Host "WARNING: Icon files not found in icons/ directory" -ForegroundColor Yellow
    Write-Host "The extension will work but won't display icons properly" -ForegroundColor Yellow
    Write-Host ""
}

# Remove old package if it exists
if (Test-Path $outputFile) {
    Remove-Item $outputFile
    Write-Host "Removed old package file" -ForegroundColor Gray
}

# Create the package
try {
    Compress-Archive -Path $files -DestinationPath "$extensionName-$version.zip" -Force
    Rename-Item "$extensionName-$version.zip" $outputFile
    Write-Host "[SUCCESS] Package created successfully: $outputFile" -ForegroundColor Green
    
    $fileSize = (Get-Item $outputFile).Length
    $fileSizeKB = [math]::Round($fileSize / 1KB, 2)
    Write-Host "  File size: $fileSizeKB KB" -ForegroundColor Gray
    Write-Host ""
    Write-Host "Installation instructions:" -ForegroundColor Cyan
    Write-Host "1. Open Thunderbird" -ForegroundColor White
    Write-Host "2. Go to Tools → Add-ons and Themes" -ForegroundColor White
    Write-Host "3. Click the gear icon and select 'Install Add-on From File'" -ForegroundColor White
    Write-Host "4. Select $outputFile" -ForegroundColor White
}
catch {
    Write-Host "[ERROR] Error creating package: $_" -ForegroundColor Red
    exit 1
}

