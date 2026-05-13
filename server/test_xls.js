const xlsx = require('xlsx');
const p = 'C:\\\\Users\\\\21623\\\\Downloads\\\\eazy-visa-erp-main\\\\eazy-visa-erp-main\\\\Employer.xls';
try {
  const wb = xlsx.readFile(p);
  const ws = wb.Sheets[wb.SheetNames[0]];
  const fs = require('fs');
  fs.writeFileSync('test_xls_out.json', JSON.stringify(xlsx.utils.sheet_to_json(ws).slice(0, 3), null, 2));
  console.log("Done");
} catch(e) {
  console.error("Error reading:", e.message);
}
