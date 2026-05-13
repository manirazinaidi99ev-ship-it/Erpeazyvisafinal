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

async function run() {
    const token = await getAccessToken();
    const config = getZohoConfig();
    try {
        const response = await axios.get(`${config.apiBase}/books/v3/organizations`, {
            headers: { Authorization: `Zoho-oauthtoken ${token}` }
        });
        const orgs = response.data.organizations || [];
        console.log(`\nAuthorized Organizations (${orgs.length}):`);
        orgs.forEach(o => console.log(`- ${o.name} (ID: ${o.organization_id})`));
    } catch (e) {
        console.error('Failed to list organizations:', e.response?.data || e.message);
    }
}

run();
