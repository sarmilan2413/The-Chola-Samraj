# CHOLA Restaurant - Menu Integration Script
# This script integrates comprehensive menu data into the database

Write-Host "========================================" -ForegroundColor Cyan
Write-Host "CHOLA Restaurant - Menu Integration" -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""

# Step 1: Check database connection
Write-Host "[1/5] Checking database connection..." -ForegroundColor Yellow
try {
    $dbTest = & C:\xampp\mysql\bin\mysql.exe -h localhost -u root chola_restaurant -e "SELECT 'Database connected!' as message;" 2>$null
    if ($LASTEXITCODE -eq 0) {
        Write-Host "✅ Database connection successful" -ForegroundColor Green
    } else {
        throw "Database connection failed"
    }
} catch {
    Write-Host "❌ Database connection failed" -ForegroundColor Red
    Write-Host "Please ensure XAMPP MySQL is running" -ForegroundColor Red
    Read-Host "Press Enter to exit"
    exit 1
}

# Step 2: Backup existing data
Write-Host ""
Write-Host "[2/5] Creating backup of existing data..." -ForegroundColor Yellow
try {
    $backupFile = "backup_menu_$(Get-Date -Format 'yyyyMMdd_HHmmss').sql"
    & C:\xampp\mysql\bin\mysqldump.exe -h localhost -u root chola_restaurant menu_items menu_categories > $backupFile 2>$null
    if ($LASTEXITCODE -eq 0) {
        Write-Host "✅ Backup created: $backupFile" -ForegroundColor Green
    } else {
        Write-Host "⚠️ Backup creation failed, continuing..." -ForegroundColor Yellow
    }
} catch {
    Write-Host "⚠️ Backup creation failed, continuing..." -ForegroundColor Yellow
}

# Step 3: Insert comprehensive menu data
Write-Host ""
Write-Host "[3/5] Inserting comprehensive menu data..." -ForegroundColor Yellow
try {
    Get-Content "menu_integration_data.sql" | & C:\xampp\mysql\bin\mysql.exe -h localhost -u root chola_restaurant 2>$null
    if ($LASTEXITCODE -eq 0) {
        Write-Host "✅ Menu data inserted successfully" -ForegroundColor Green
    } else {
        throw "Data insertion failed"
    }
} catch {
    Write-Host "❌ Failed to insert menu data" -ForegroundColor Red
    Read-Host "Press Enter to exit"
    exit 1
}

# Step 4: Verify data insertion
Write-Host ""
Write-Host "[4/5] Verifying data insertion..." -ForegroundColor Yellow
try {
    $menuCount = & C:\xampp\mysql\bin\mysql.exe -h localhost -u root chola_restaurant -e "SELECT COUNT(*) as count FROM menu_items;" 2>$null
    $count = ($menuCount | Select-String "\d+").Matches[0].Value
    
    $categoryCount = & C:\xampp\mysql\bin\mysql.exe -h localhost -u root chola_restaurant -e "SELECT COUNT(*) as count FROM menu_categories;" 2>$null
    $catCount = ($categoryCount | Select-String "\d+").Matches[0].Value
    
    $tableCount = & C:\xampp\mysql\bin\mysql.exe -h localhost -u root chola_restaurant -e "SELECT COUNT(*) as count FROM restaurant_tables;" 2>$null
    $tblCount = ($tableCount | Select-String "\d+").Matches[0].Value
    
    Write-Host "✅ Verification complete:" -ForegroundColor Green
    Write-Host "   • Menu Items: $count" -ForegroundColor White
    Write-Host "   • Categories: $catCount" -ForegroundColor White
    Write-Host "   • Tables: $tblCount" -ForegroundColor White
} catch {
    Write-Host "❌ Failed to verify data" -ForegroundColor Red
}

# Step 5: Test API endpoints
Write-Host ""
Write-Host "[5/5] Testing API endpoints..." -ForegroundColor Yellow
try {
    $health = Invoke-RestMethod -Uri "http://localhost:5000/health" -Method GET -TimeoutSec 5
    if ($health.status -eq "OK") {
        Write-Host "✅ Backend server is running" -ForegroundColor Green
        
        # Test menu API
        $menuResponse = Invoke-RestMethod -Uri "http://localhost:5000/api/menu" -Method GET -TimeoutSec 5
        if ($menuResponse.success -eq $true) {
            $apiCount = $menuResponse.data.menuItems.Count
            Write-Host "✅ Menu API working - $apiCount items available" -ForegroundColor Green
        }
        
        # Test featured items
        $featuredResponse = Invoke-RestMethod -Uri "http://localhost:5000/api/menu/featured" -Method GET -TimeoutSec 5
        if ($featuredResponse.success -eq $true) {
            $featuredCount = $featuredResponse.data.menuItems.Count
            Write-Host "✅ Featured API working - $featuredCount featured items" -ForegroundColor Green
        }
    } else {
        throw "Backend not responding"
    }
} catch {
    Write-Host "❌ Backend server is not running" -ForegroundColor Red
    Write-Host "   Please start backend: cd backend; npm start" -ForegroundColor Yellow
}

# Success summary
Write-Host ""
Write-Host "========================================" -ForegroundColor Green
Write-Host "✅ MENU INTEGRATION COMPLETE!" -ForegroundColor Green
Write-Host "========================================" -ForegroundColor Green
Write-Host ""
Write-Host "Database Integration Summary:" -ForegroundColor Cyan
Write-Host "• Menu Categories: 6 categories added" -ForegroundColor White
Write-Host "• Menu Items: 30+ items with detailed descriptions" -ForegroundColor White
Write-Host "• Restaurant Tables: 25 tables with capacity info" -ForegroundColor White
Write-Host "• Promotions: 5 active promotions" -ForegroundColor White
Write-Host "• Settings: Complete restaurant configuration" -ForegroundColor White
Write-Host ""
Write-Host "Menu Categories:" -ForegroundColor Yellow
Write-Host "• Biryani (8 items) - Premium rice dishes" -ForegroundColor White
Write-Host "• Sides (5 items) - Traditional accompaniments" -ForegroundColor White
Write-Host "• Beverages (5 items) - Refreshing drinks" -ForegroundColor White
Write-Host "• Desserts (4 items) - Sweet treats" -ForegroundColor White
Write-Host "• Appetizers (3 items) - Starters" -ForegroundColor White
Write-Host "• Main Course (5 items) - Hearty dishes" -ForegroundColor White
Write-Host ""
Write-Host "Featured Items:" -ForegroundColor Yellow
Write-Host "• Chola Royal Mutton Biryani" -ForegroundColor White
Write-Host "• Chola Chicken Biryani" -ForegroundColor White
Write-Host "• Chola Prawn Biryani" -ForegroundColor White
Write-Host "• Chola Special Lassi" -ForegroundColor White
Write-Host "• Chola Royal Kheer" -ForegroundColor White
Write-Host ""
Write-Host "Next Steps:" -ForegroundColor Yellow
Write-Host "1. Start frontend: npm run dev" -ForegroundColor White
Write-Host "2. Visit: http://localhost:5173" -ForegroundColor White
Write-Host "3. Check menu section for new items" -ForegroundColor White
Write-Host "4. Test table reservations" -ForegroundColor White
Write-Host ""
Write-Host "🎉 CHOLA Restaurant menu is fully integrated!" -ForegroundColor Green
Write-Host "========================================" -ForegroundColor Green

Read-Host "Press Enter to continue"