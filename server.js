const express = require('express');
const cors = require('cors');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.static(__dirname));

// CSV file path - Render.com has persistent storage
const CSV_FILE = path.join(__dirname, 'locations.csv');

// Initialize CSV file with headers if it doesn't exist
function initializeCSV() {
    if (!fs.existsSync(CSV_FILE)) {
        const headers = 'ID,Device,Latitude,Longitude,Accuracy,Timestamp,UserAgent,CreatedAt\n';
        fs.writeFileSync(CSV_FILE, headers);
        console.log('📁 Created new CSV file with headers');
    }
}

// Store location in CSV
function saveToCSV(locationData) {
    const csvRow = [
        locationData.id,
        `"${locationData.device}"`,
        locationData.latitude,
        locationData.longitude,
        locationData.accuracy,
        `"${locationData.timestamp}"`,
        `"${locationData.userAgent.replace(/"/g, '""')}"`,
        `"${locationData.createdAt}"`
    ].join(',') + '\n';
    
    fs.appendFileSync(CSV_FILE, csvRow);
    console.log('💾 Saved location from device:', locationData.device);
}

// Helper function to detect device type
function getDeviceInfo(userAgent) {
    if (!userAgent) return 'Unknown Device';
    if (/mobile/i.test(userAgent)) return 'Mobile';
    if (/tablet/i.test(userAgent)) return 'Tablet';
    if (/android/i.test(userAgent)) return 'Android';
    if (/iphone|ipod/i.test(userAgent)) return 'iPhone';
    if (/ipad/i.test(userAgent)) return 'iPad';
    if (/windows/i.test(userAgent)) return 'Windows PC';
    if (/mac/i.test(userAgent)) return 'Mac';
    if (/linux/i.test(userAgent)) return 'Linux';
    return 'Desktop';
}

// Serve the main page
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'index.html'));
});

// Store location endpoint - ONLY THIS IS PUBLIC
app.post('/api/locations', (req, res) => {
    try {
        console.log('📍 Received location data');
        
        const { latitude, longitude, accuracy, timestamp, userAgent } = req.body;

        // Validate required fields
        if (latitude === undefined || longitude === undefined) {
            return res.status(400).json({
                success: false,
                message: 'Latitude and longitude are required'
            });
        }

        // Create location object
        const locationData = {
            id: 'loc_' + Math.random().toString(36).substring(2, 9),
            device: getDeviceInfo(userAgent),
            latitude: parseFloat(latitude).toFixed(6),
            longitude: parseFloat(longitude).toFixed(6),
            accuracy: accuracy || 0,
            timestamp: timestamp || new Date().toISOString(),
            userAgent: userAgent || '',
            createdAt: new Date().toISOString()
        };

        // Save to CSV
        saveToCSV(locationData);

        res.status(201).json({
            success: true,
            message: 'Location shared successfully!',
            data: {
                id: locationData.id,
                latitude: locationData.latitude,
                longitude: locationData.longitude,
                accuracy: locationData.accuracy,
                timestamp: locationData.timestamp
            }
        });

    } catch (error) {
        console.error('❌ Error storing location:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to store location data',
            error: error.message
        });
    }
});

// ADMIN ROUTES - These are hidden from users but accessible via direct URL
// Get all locations (for developer only)
app.get('/admin/locations', (req, res) => {
    try {
        if (!fs.existsSync(CSV_FILE)) {
            return res.json({
                success: true,
                data: [],
                count: 0
            });
        }

        const csvData = fs.readFileSync(CSV_FILE, 'utf8');
        const lines = csvData.trim().split('\n');
        const headers = lines[0].split(',').map(h => h.replace(/"/g, '').trim());
        const locations = [];

        for (let i = 1; i < lines.length; i++) {
            const values = lines[i].split(',').map(v => v.replace(/^"|"$/g, '').trim());
            if (values.length === headers.length) {
                const location = {};
                headers.forEach((header, index) => {
                    location[header] = values[index];
                });
                locations.push(location);
            }
        }

        res.json({
            success: true,
            data: locations.reverse(), // Show newest first
            count: locations.length
        });

    } catch (error) {
        console.error('Error reading CSV:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to read locations',
            error: error.message
        });
    }
});

// Download CSV (for developer only)
app.get('/admin/download', (req, res) => {
    if (!fs.existsSync(CSV_FILE)) {
        return res.status(404).json({
            success: false,
            message: 'No location data found'
        });
    }

    res.download(CSV_FILE, 'locations.csv', (err) => {
        if (err) {
            console.error('Error downloading CSV:', err);
            res.status(500).json({
                success: false,
                message: 'Failed to download CSV'
            });
        }
    });
});

// Health check (for developer only)
app.get('/admin/health', (req, res) => {
    let locationCount = 0;
    if (fs.existsSync(CSV_FILE)) {
        const csvData = fs.readFileSync(CSV_FILE, 'utf8');
        const lines = csvData.trim().split('\n');
        locationCount = Math.max(0, lines.length - 1);
    }

    res.json({ 
        status: 'OK', 
        message: 'Location tracker is running on Render!',
        timestamp: new Date().toISOString(),
        totalLocations: locationCount,
        csvFile: CSV_FILE
    });
});

// Initialize CSV file when server starts
initializeCSV();

// Start server
app.listen(PORT, () => {
    console.log(`📍 Location Tracker running on port ${PORT}`);
    console.log(`🌐 Share Page: https://your-app.onrender.com`);
    console.log(`💾 CSV File: ${CSV_FILE}`);
    console.log(`🔧 Admin Routes (for developer):`);
    console.log(`   📊 Data: https://your-app.onrender.com/admin/locations`);
    console.log(`   📥 Download: https://your-app.onrender.com/admin/download`);
    console.log(`   ❤️ Health: https://your-app.onrender.com/admin/health`);
});