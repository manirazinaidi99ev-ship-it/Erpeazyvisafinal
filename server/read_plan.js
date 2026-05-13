const XLSX = require('xlsx');
const workbook = XLSX.readFile('../Plan_comptable 2.xlsx');

workbook.SheetNames.forEach(sheetName => {
  const worksheet = workbook.Sheets[sheetName];
  const data = XLSX.utils.sheet_to_json(worksheet);
  console.log(`--- SHEET: ${sheetName} ---`);
  console.log(JSON.stringify(data, null, 2));
});
