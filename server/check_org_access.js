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

async function checkOrg(orgId, name) {
    const token = await getAccessToken();
    const config = getZohoConfig();
    console.log(`\nTesting ORG: ${name} (${orgId})`);
    try {
        const response = await axios.get(`${config.apiBase}/books/v3/invoices`, {
            headers: { Authorization: `Zoho-oauthtoken ${token}` },
            params: { organization_id: orgId, page: 1, per_page: 1 }
        });
        console.log(`- Invoices: SUCCESS (Found ${response.data.page_context?.total || 0} total)`);
    } catch (e) {
        console.log(`- Invoices: FAILED (${e.response?.data?.message || e.message})`);
    }
}

async function run() {
    const orgs = [
        { id: '873088744', name: 'Eazy Visa - Principal' },
        { id: '910367975', name: 'Eazy Voyage (Billetterie)' },
        { id: '854518157', name: 'Filiale Sénégal' },
        { id: '909065006', name: 'Autre' }
    ];
    for (const o of orgs) {
        await checkOrg(o.id, o.name);
    }
}

run();
