import * as dotenv from 'dotenv';
import path from 'path';
dotenv.config({ path: path.join(__dirname, '.env') });

import { getAggregateFinanceData } from './src/controllers/zohoController';
import { getDepartmentBreakdownInternal } from './src/controllers/employeeController';

async function testDashboard() {
    console.log('--- Testing Dashboard Logic ---');
    try {
        const today = new Date().toISOString().split('T')[0];
        // For testing, let's look at April 2026 as per context
        const from = '2026-04-01';
        const to = '2026-04-10';
        
        console.log(`Period: ${from} to ${to}`);
        
        const finance = await getAggregateFinanceData(from, to);
        console.log('Finance Data:', JSON.stringify(finance, null, 2));
        
        const depts = getDepartmentBreakdownInternal();
        console.log('Department Breakdown (from Employer.xls):', JSON.stringify(depts, null, 2));
        
    } catch (err) {
        console.error('Error:', err);
    }
}

testDashboard();
