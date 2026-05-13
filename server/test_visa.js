const xlsx = require('xlsx');
const path = require('path');
const fs = require('fs');
const p = 'C:\\\\Users\\\\21623\\\\Downloads\\\\eazy-visa-erp-main\\\\eazy-visa-erp-main\\\\Allemagne.xlsx';

try {
  const wb = xlsx.readFile(p);
  console.log("Sheet Names:", wb.SheetNames);
  const results = {};
  wb.SheetNames.forEach(name => {
    const ws = wb.Sheets[name];
    const data = xlsx.utils.sheet_to_json(ws);
    if (data.length > 0) {
        results[name] = Object.keys(data[0]);
    } else {
        results[name] = [];
    }
  });
  fs.writeFileSync('test_visa_sheets.json', JSON.stringify(results, null, 2));
  console.log("Done");
} catch(e) {
  console.error("Error reading:", e.message);
}
