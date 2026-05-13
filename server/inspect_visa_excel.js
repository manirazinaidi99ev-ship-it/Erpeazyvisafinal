const xlsx = require('xlsx');
const fs = require('fs');
const path = require('path');

const EXCEL_PATH = 'C:/Users/21623/Downloads/eazy-visa-erp-main/eazy-visa-erp-main/Allemagne.xlsx';

try {
    if (!fs.existsSync(EXCEL_PATH)) {
        console.error('File not found at:', EXCEL_PATH);
        process.exit(1);
    }

    const wb = xlsx.readFile(EXCEL_PATH);
    console.log('Sheet names:', wb.SheetNames);
    
    wb.SheetNames.forEach(name => {
        const sheet = wb.Sheets[name];
        const data = xlsx.utils.sheet_to_json(sheet);
        console.log(`Sheet "${name}": ${data.length} rows`);
        if (data.length > 0) {
            console.log('Columns:', Object.keys(data[0]));
        }
    });

} catch (err) {
    console.error('Error reading excel:', err.message);
}
