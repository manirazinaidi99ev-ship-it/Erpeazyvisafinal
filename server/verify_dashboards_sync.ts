import * as dotenv from 'dotenv';
import path from 'path';
dotenv.config({ path: path.join(__dirname, '.env') });

import axios from 'axios';

async function verifyGeneralDashboard() {
    console.log('--- Verifying General Dashboard (Overview) ---');
    try {
        const port = 5000;
        const from = '2026-04-01';
        const to = '2026-04-10';
        
        console.log(`Calling OVERVIEW API: http://localhost:${port}/api/dashboard/overview?from=${from}&to=${to}`);
        
        const responseOver = await axios.get(`http://localhost:${port}/api/dashboard/overview`, {
            params: { from, to }
        });
        
        console.log('--- Overview Results ---');
        console.log('Revenue Total:', responseOver.data.data.finance.revenue_total);
        console.log('Expenses Total:', responseOver.data.data.finance.expenses_total);

        console.log(`Calling FINANCE DASHBOARD API: http://localhost:${port}/api/zoho/finance/dashboard?organization_id=all&from=${from}&to=${to}`);
        const responseFin = await axios.get(`http://localhost:${port}/api/zoho/finance/dashboard`, {
            params: { organization_id: 'all', from, to }
        });
        
        console.log('--- Finance Results ---');
        console.log('Revenue Total (KPI):', responseFin.data.data.summary.totalRevenue);
        console.log('Total Charges (KPI):', responseFin.data.data.summary.totalCharges);

        if (responseOver.data.data.finance.revenue_total === responseFin.data.data.summary.totalRevenue) {
            console.log('✅ SUCCESS: Revenue matches across dashboards');
        } else {
            console.log('❌ FAILURE: Revenue mismatch!');
            console.log('Overview:', responseOver.data.data.finance.revenue_total, 'vs Finance:', responseFin.data.data.summary.totalRevenue);
        }

        if (responseOver.data.data.finance.expenses_total === responseFin.data.data.summary.totalCharges) {
            console.log('✅ SUCCESS: Expenses match across dashboards');
        } else {
            console.log('❌ FAILURE: Expenses mismatch!');
            console.log('Overview:', responseOver.data.data.finance.expenses_total, 'vs Finance:', responseFin.data.data.summary.totalCharges);
        }
        
    } catch (err: any) {
        console.log('Error:', err.response?.data || err.message);
    }
}

verifyGeneralDashboard();
