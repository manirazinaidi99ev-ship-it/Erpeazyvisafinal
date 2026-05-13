import * as dotenv from 'dotenv';
import path from 'path';
dotenv.config({ path: path.join(__dirname, '.env') });

import axios from 'axios';

async function testManagerDashboard() {
    console.log('--- Testing Manager Dashboard Logic (V2) ---');
    try {
        const port = 5000;
        const from = '2026-04-01';
        const to = '2026-04-10';
        
        console.log(`Calling API: http://localhost:${port}/api/zoho/finance/dashboard?organization_id=all&from=${from}&to=${to}`);
        
        const response = await axios.get(`http://localhost:${port}/api/zoho/finance/dashboard`, {
            params: { organization_id: 'all', from, to }
        });
        
        const data = response.data.data;
        console.log('Full Summary Object:', JSON.stringify(data.summary, null, 2));
        console.log('Root paymentsReceived:', data.paymentsReceived);
        
        if (data.summary.totalRevenue === data.paymentsReceived) {
            console.log('✅ SUCCESS: Revenue KPI matches Payments Received');
        } else {
            console.log('❌ FAILURE: Revenue KPI still shows Invoice Total? (Expected:', data.paymentsReceived, 'Got:', data.summary.totalRevenue, ')');
        }
        
    } catch (err: any) {
        console.log('Error details:', err.response?.data || err.message);
    }
}

testManagerDashboard();
