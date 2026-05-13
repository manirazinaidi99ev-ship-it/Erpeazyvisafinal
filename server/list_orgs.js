const axios = require('axios');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '.env') });

const getZohoConfig = () => ({
  apiBase: process.env.ZOHO_API_BASE || 'https://www.zohoapis.eu',
  accountsUrl: process.env.ZOHO_ACCOUNTS_URL || 'https://accounts.zoho.eu',
  clientId: process.env.ZOHO_CLIENT_ID,
  clientSecret: process.env.ZOHO_CLIENT_SECRET,
  refreshToken: process.env.ZOHO_REFRESH_TOKEN,
});

async function getAccessToken() {
  const config = getZohoConfig();
  console.log('Using Config:', {
      accountsUrl: config.accountsUrl,
      clientId: config.clientId?.substring(0, 10) + '...',
      refreshToken: config.refreshToken?.substring(0, 10) + '...'
  });
  
  if (!config.refreshToken || !config.clientId || !config.clientSecret) {
      console.error('Missing credentials in .env');
      return null;
  }

  try {
    const response = await axios.post(`${config.accountsUrl}/oauth/v2/token`, null, {
        params: {
          refresh_token: config.refreshToken,
          client_id: config.clientId,
          client_secret: config.clientSecret,
          grant_type: 'refresh_token',
        },
      });
      return response.data.access_token;
  } catch (e) {
      console.error('Failed to get access token:', e.response?.data || e.message);
      return null;
  }
}

async function listOrgs() {
    console.log('Starting listOrgs...');
    const token = await getAccessToken();
    if (!token) {
        console.log('Aborting due to no token.');
        return;
    }
    const config = getZohoConfig();
    
    try {
        console.log('Fetching organizations from', `${config.apiBase}/books/v3/organizations`);
        const response = await axios.get(`${config.apiBase}/books/v3/organizations`, {
            headers: { Authorization: `Zoho-oauthtoken ${token}` }
        });
        
        console.log('Authorized Organizations found:', response.data.organizations?.length || 0);
        if (response.data.organizations) {
            response.data.organizations.forEach(org => {
                console.log(`- ${org.organization_id}: ${org.name} (${org.status})`);
            });
        } else {
            console.log('No organizations field in response:', response.data);
        }
    } catch (e) {
        console.error('Failed to fetch organizations:', e.response?.data || e.message);
    }
}

listOrgs().then(() => console.log('Finished.'));

