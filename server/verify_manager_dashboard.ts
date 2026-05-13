import * as dotenv from 'dotenv';
import path from 'path';
dotenv.config({ path: path.join(__dirname, '.env') });

import axios from 'axios';

async function testManagerDashboard() {
    console.log('--- Testing Manager Dashboard Logic ---');
    try {
        const port = 5000;
        const from = '2026-04-01';
        const to = '2026-04-10';
        
        console.log(`Calling API: http://localhost:${port}/api/zoho/finance/dashboard?organization_id=all&from=${from}&to=${to}`);
        
        const response = await axios.get(`http://localhost:${port}/api/zoho/finance/dashboard`, {
            params: { organization_id: 'all', from, to }
        });
        
        const data = response.data.data;
        console.log('Summary Stats:');
        console.log('Total Revenue (KPI):', data.summary.totalRevenue);
        console.log('Payments Received:', data.paymentsReceived);
        console.log('Total Charges (KPI):', data.summary.totalCharges);
        console.log('Net Profit:', data.summary.netProfit);
        
        if (data.summary.totalRevenue === data.paymentsReceived) {
            console.log('✅ Revenue matches Payments Received');
        } else {
            console.log('❌ Revenue DOES NOT match Payments Received');
        }
        
        if (data.summary.totalCharges > 0) {
            console.log('✅ Total Charges are non-zero');
        } else {
            console.log('⚠️ Total Charges are ZERO - Check Zoho data for April 2026');
        }
        
    } catch (err: any) {
        console.error('Error:', err.response?.data || err.message);
    }
}

testManagerDashboard();
