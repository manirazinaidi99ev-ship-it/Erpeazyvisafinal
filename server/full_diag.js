const axios = require('axios');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '.env') });

async function run() {
    const params = {
        refresh_token: process.env.ZOHO_REFRESH_TOKEN,
        client_id: process.env.ZOHO_CLIENT_ID,
        client_secret: process.env.ZOHO_CLIENT_SECRET,
        grant_type: 'refresh_token',
    };
    
    try {
        const tokenRes = await axios.post(`${process.env.ZOHO_ACCOUNTS_URL}/oauth/v2/token`, null, { params });
        const token = tokenRes.data.access_token;
        console.log('Token successfully refreshed.');

        const orgsRes = await axios.get(`${process.env.ZOHO_API_BASE}/books/v3/organizations`, {
            headers: { Authorization: `Zoho-oauthtoken ${token}` }
        });
        
        console.log('\n--- Authorized Organizations ---');
        orgsRes.data.organizations.forEach(org => {
            console.log(`ID: ${org.organization_id} | Name: ${org.name} | Status: ${org.status}`);
        });

        // Also test one organization specifically for payments
        if (orgsRes.data.organizations.length > 0) {
            const testOrgId = orgsRes.data.organizations[0].organization_id;
            console.log(`\n--- Testing payments for ORG: ${testOrgId} ---`);
            try {
                const payRes = await axios.get(`${process.env.ZOHO_API_BASE}/books/v3/customerpayments`, {
                    headers: { Authorization: `Zoho-oauthtoken ${token}` },
                    params: { organization_id: testOrgId, per_page: 5 }
                });
                console.log(`Success! Found ${payRes.data.customer_payments?.length || 0} payments.`);
            } catch (e) {
                console.log(`Payment Test Failed: ${e.response?.data?.message || e.message}`);
            }
        }

    } catch (e) {
        console.error('Error:', e.response?.data || e.message);
    }
}

run();
