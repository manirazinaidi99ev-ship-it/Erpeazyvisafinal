const xlsx = require('xlsx');
const fs = require('fs');

const EXCEL_PATH = 'C:/Users/21623/Downloads/eazy-visa-erp-main/eazy-visa-erp-main/Employer.xls';

function inspectExcel() {
  if (!fs.existsSync(EXCEL_PATH)) {
    console.log('File not found at:', EXCEL_PATH);
    return;
  }

  const wb = xlsx.readFile(EXCEL_PATH);
  const sheetName = wb.SheetNames[0];
  const ws = wb.Sheets[sheetName];
  const jsonData = xlsx.utils.sheet_to_json(ws);

  console.log('--- Sheets ---');
  console.log(wb.SheetNames);
  
  console.log('\n--- Headers ---');
  if (jsonData.length > 0) {
    console.log(Object.keys(jsonData[0]));
  }

  console.log('\n--- Sample Row ---');
  console.log(JSON.stringify(jsonData[0], null, 2));
}

inspectExcel();
