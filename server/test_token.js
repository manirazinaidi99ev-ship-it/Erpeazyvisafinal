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
    
    console.log('Refreshing token with:', {
        url: `${process.env.ZOHO_ACCOUNTS_URL}/oauth/v2/token`,
        clientId: params.client_id?.substring(0, 10),
        refreshToken: params.refresh_token?.substring(0, 10)
    });

    try {
        const response = await axios.post(`${process.env.ZOHO_ACCOUNTS_URL}/oauth/v2/token`, null, { params });
        console.log('Token success!');
        console.log('Access Token:', response.data.access_token?.substring(0, 10) + '...');
    } catch (e) {
        console.log('Token failed!');
        if (e.response) {
            console.log('Status:', e.response.status);
            console.log('Data:', JSON.stringify(e.response.data));
        } else {
            console.log('Error:', e.message);
        }
    }
}

run();
