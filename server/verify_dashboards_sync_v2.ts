import * as dotenv from 'dotenv';
import path from 'path';
dotenv.config({ path: path.join(__dirname, '.env') });

import axios from 'axios';

async function verifyDashboardsSync() {
    console.log('--- Verifying Dashboards Synchronization (V2) ---');
    try {
        const port = 5000;
        const from = '2026-04-01';
        const to = '2026-04-10';
        
        console.log(`Calling OVERVIEW API: http://localhost:${port}/api/dashboard/overview?from=${from}&to=${to}`);
        const responseOver = await axios.get(`http://localhost:${port}/api/dashboard/overview`, {
            params: { from, to }
        });
        
        const overData = responseOver.data.data;
        console.log('--- Overview Summary ---');
        console.log('Revenue Total:', overData.revenue_total);
        console.log('Expenses Total:', overData.expenses_total);

        console.log(`Calling FINANCE DASHBOARD API: http://localhost:${port}/api/zoho/finance/dashboard?organization_id=all&from=${from}&to=${to}`);
        const responseFin = await axios.get(`http://localhost:${port}/api/zoho/finance/dashboard`, {
            params: { organization_id: 'all', from, to }
        });
        
        const finData = responseFin.data.data.summary;
        console.log('--- Finance Summary ---');
        console.log('Revenue Total (KPI):', finData.totalRevenue);
        console.log('Total Charges (KPI):', finData.totalCharges);

        if (overData.revenue_total === finData.totalRevenue) {
            console.log('✅ SUCCESS: Revenue matches across dashboards');
        } else {
            console.log('❌ FAILURE: Revenue mismatch!');
            console.log('Overview:', overData.revenue_total, 'vs Finance:', finData.totalRevenue);
        }

        if (overData.expenses_total === finData.totalCharges) {
            console.log('✅ SUCCESS: Expenses match across dashboards');
        } else {
            console.log('❌ FAILURE: Expenses mismatch!');
            console.log('Overview:', overData.expenses_total, 'vs Finance:', finData.totalCharges);
        }
        
    } catch (err: any) {
        console.log('Error:', err.response?.data || err.message);
    }
}

verifyDashboardsSync();
