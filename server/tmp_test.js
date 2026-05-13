const axios = require('axios');

async function test(orgId) {
  try {
    const res = await axios.get(`http://localhost:5000/api/zoho/finance/dashboard?organization_id=${orgId}`);
    console.log(`--- ORG: ${orgId} ---`);
    console.log(JSON.stringify(res.data.data.summary, null, 2));
  } catch (err) {
    console.error(`Error for ${orgId}:`, err.response ? err.response.data : err.message);
  }
}

async function run() {
  await test('873088744'); // Eazy visa principale
  await test('910367975'); // Eazy Voyage (billeterie)
  await test('854518157'); // Filiale Sénégal
  await test('909065006'); // Autres
}

run();
