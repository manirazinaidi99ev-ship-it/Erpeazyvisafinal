import * as dotenv from 'dotenv';
import path from 'path';
dotenv.config({ path: path.join(__dirname, '.env') });

import { getFinanceDashboardData } from './src/controllers/zohoController';

async function testDirect() {
    console.log('--- Testing Controller Directly (No Server) ---');
    const req: any = {
        query: {
            organization_id: 'all',
            from: '2026-04-01',
            to: '2026-04-10'
        }
    };
    const res: any = {
        status: (code: number) => ({ json: (data: any) => console.log(`Status ${code}:`, JSON.stringify(data, null, 2)) }),
        json: (data: any) => {
            console.log('API Result Summary:');
            console.log('Total Revenue (KPI):', data.data.summary.totalRevenue);
            console.log('Payments Received:', data.data.paymentsReceived);
            console.log('Total Charges:', data.data.summary.totalCharges);
            console.log('Net Profit:', data.data.summary.netProfit);
        }
    };

    try {
        await getFinanceDashboardData(req, res);
    } catch (err) {
        console.error('Error:', err);
    }
}

testDirect();
