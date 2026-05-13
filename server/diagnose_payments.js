const axios = require('axios');
require('dotenv').config();

const getZohoConfig = () => ({
  apiBase: process.env.ZOHO_API_BASE || 'https://www.zohoapis.eu',
  accountsUrl: process.env.ZOHO_ACCOUNTS_URL || 'https://accounts.zoho.eu',
  clientId: process.env.ZOHO_CLIENT_ID,
  clientSecret: process.env.ZOHO_CLIENT_SECRET,
  refreshToken: process.env.ZOHO_REFRESH_TOKEN,
});

async function getAccessToken() {
  const config = getZohoConfig();
  const response = await axios.post(`${config.accountsUrl}/oauth/v2/token`, null, {
    params: {
      refresh_token: config.refreshToken,
      client_id: config.clientId,
      client_secret: config.clientSecret,
      grant_type: 'refresh_token',
    },
  });
  return response.data.access_token;
}

async function testEndpoint(orgId, resource, params) {
    const token = await getAccessToken();
    const config = getZohoConfig();
    console.log(`\n--- Testing ${resource} for ORG: ${orgId} ---`);
    console.log(`Params: ${JSON.stringify(params)}`);
    
    try {
        const response = await axios.get(`${config.apiBase}/books/v3/${resource}`, {
            headers: { Authorization: `Zoho-oauthtoken ${token}` },
            params: { ...params, organization_id: orgId }
        });
        
        console.log(`SUCCESS: Found ${Object.keys(response.data).join(', ')} in response.`);
        const items = response.data[resource] || response.data.customer_payments || [];
        console.log(`Items count: ${items.length}`);
        if (items.length > 0) {
            console.log('Fields in first item:', Object.keys(items[0]).join(', '));
            console.log('Sample item amount:', items[0].amount, 'Type:', typeof items[0].amount);
            
            const total = items.reduce((sum, p) => sum + (Number(p.amount) || 0), 0);
            console.log(`Calculated Total: ${total}`);
        }
    } catch (e) {
        console.error(`FAILED: ${e.response?.data?.message || e.message}`);
        if (e.response?.data) console.error('Error Data:', JSON.stringify(e.response.data));
    }
}

async function run() {
  const orgIds = ['873088744', '910367975'];
  const from = '2026-03-01'; // March 2026
  const to = '2026-04-10'; // Future to be safe
  
  if (orgIds.length === 0) {
      console.log('No Org IDs found in ENV. Please check .env');
      return;
  }

  for (const orgId of orgIds) {
      // Test invoices (known working)
      await testEndpoint(orgId, 'invoices', { date_start: from, date_end: to });
      
      // Test customerpayments
      await testEndpoint(orgId, 'customerpayments', { date_start: from, date_end: to });
  }
}

run();
