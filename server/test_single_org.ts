import * as dotenv from 'dotenv';
import path from 'path';
dotenv.config({ path: path.join(__dirname, '.env') });

import { getFinanceDataInternal } from './src/controllers/zohoController';

async function testSingleOrg() {
    console.log('--- Testing Single Org (910367975) for General Dashboard ---');
    const orgId = '910367975';
    const from = '2026-04-01';
    const to = '2026-04-10';
    
    try {
        const data = await getFinanceDataInternal(orgId, from, to);
        console.log('Result for 910367975:');
        console.log('Revenue:', data.revenue_total);
        console.log('Expenses:', data.expenses_total);
        console.log('Net Profit:', data.net_profit);
    } catch (err) {
        console.error('Error:', err);
    }
}

testSingleOrg();
