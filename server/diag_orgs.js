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

async function checkOrgPL(orgId, name) {
  const token = await getAccessToken();
  const config = getZohoConfig();
  console.log(`\n--- Checking ORG: ${name} (${orgId}) ---`);
  try {
    const from = '2026-03-01'; // Matches user current month
    const to = '2026-03-31';
    const response = await axios.get(`${config.apiBase}/books/v3/reports/profitandloss`, {
      headers: { Authorization: `Zoho-oauthtoken ${token}` },
      params: { organization_id: orgId, from_date: from, to_date: to },
    });
    
    const pl = response.data.profit_and_loss || [];
    console.log(`PL structure found: ${Array.isArray(pl) ? 'Array' : 'Object'}`);
    
    // Summary of income accounts
    if (Array.isArray(pl)) {
       const incomeSection = pl.find(s => s.name?.toLowerCase().includes('revenu') || s.name?.toLowerCase().includes('produit'));
       if (incomeSection) {
           console.log(`Income Section Total: ${incomeSection.total}`);
           (incomeSection.account_transactions || []).forEach(acc => {
               console.log(`Account: ${acc.account_name} | Code: ${acc.account_code || 'MISSING'} | Total: ${acc.total}`);
           });
       } else {
           console.log('No Income Section found in P&L array');
       }
    } else {
       const income = pl.income_accounts || [];
       console.log(`Income accounts count: ${income.length}`);
       income.forEach(acc => {
           console.log(`Account: ${acc.account_name} | Code: ${acc.account_code || 'MISSING'} | Total: ${acc.amount}`);
       });
    }
    
  } catch (error) {
    console.error(`Error for ${name}:`, error.response?.data || error.message);
  }
}

async function run() {
  const orgIds = [
    { id: '873088744', name: 'Principal/Visa' },
    { id: '910367975', name: 'Billetterie' }
  ];
  for (const org of orgIds) {
    await checkOrgPL(org.id, org.name);
  }
}

run();
