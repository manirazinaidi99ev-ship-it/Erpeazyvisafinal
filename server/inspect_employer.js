const xlsx = require('xlsx');
const wb = xlsx.readFile('C:/Users/21623/Downloads/eazy-visa-erp-main/eazy-visa-erp-main/Employer.xls', { cellDates: true });
const ws = wb.Sheets[wb.SheetNames[0]];
const records = xlsx.utils.sheet_to_json(ws);

console.log('Total employees:', records.length);
console.log('---');
records.forEach(r => {
  const id = r["ID de l'employ\u00e9"] || '?';
  const service = r['Service'] || '?';
  const statut = r["Statut de l'employ\u00e9"] || '?';
  const prenom = r['Pr\u00e9nom'] || '';
  const nom = r['Nom'] || '';
  console.log(`${id} | ${prenom} ${nom} | Service: ${service} | Statut: ${statut}`);
});

// Department breakdown
const deptMap = {};
records.forEach(r => {
  const service = r['Service'] || 'Unknown';
  deptMap[service] = (deptMap[service] || 0) + 1;
});
console.log('\nDepartment breakdown:', JSON.stringify(deptMap, null, 2));
