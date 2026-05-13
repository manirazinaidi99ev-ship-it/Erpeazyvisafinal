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

async function checkInvoices(orgId, name) {
  const token = await getAccessToken();
  const config = getZohoConfig();
  console.log(`\n--- Checking Invoices for ORG: ${name} (${orgId}) ---`);
  try {
    const from = '2026-03-01';
    const to = '2026-03-31';
    const response = await axios.get(`${config.apiBase}/books/v3/invoices`, {
      headers: { Authorization: `Zoho-oauthtoken ${token}` },
      params: { organization_id: orgId, date_start: from, date_end: to },
    });
    
    const invoices = response.data.invoices || [];
    console.log(`Found ${invoices.length} invoices.`);
    let total = 0;
    invoices.forEach(inv => {
        if (inv.status !== 'void' && inv.status !== 'draft') {
            total += inv.total;
            console.log(`Invoice ${inv.invoice_number}: ${inv.total} | Status: ${inv.status}`);
        }
    });
    console.log(`Valid Total: ${total}`);
    
  } catch (error) {
    console.error(`Error for ${name}:`, error.response?.data || error.message);
  }
}

async function run() {
  await checkInvoices('873088744', 'Principal/Visa');
  await checkInvoices('910367975', 'Billetterie');
}

run();
