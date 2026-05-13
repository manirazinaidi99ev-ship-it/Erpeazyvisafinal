const { getAggregateFinanceData } = require('./server/src/controllers/zohoController');
const { getDepartmentBreakdownInternal } = require('./server/src/controllers/employeeController');

async function testDashboard() {
    console.log('--- Testing Dashboard Logic ---');
    try {
        const today = new Date().toISOString().split('T')[0];
        const startOfMonth = new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString().split('T')[0];
        
        console.log(`Period: ${startOfMonth} to ${today}`);
        
        const finance = await getAggregateFinanceData(startOfMonth, today);
        console.log('Finance Data:', JSON.stringify(finance, null, 2));
        
        const depts = getDepartmentBreakdownInternal();
        console.log('Department Breakdown:', JSON.stringify(depts, null, 2));
        
    } catch (err) {
        console.error('Error:', err);
    }
}

testDashboard();
