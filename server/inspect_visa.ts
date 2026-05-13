import * as xlsx from 'xlsx';
import * as fs from 'fs';

const EXCEL_PATH = 'C:/Users/21623/Downloads/eazy-visa-erp-main/eazy-visa-erp-main/Allemagne.xlsx';

function inspectAccompagnement() {
    if (!fs.existsSync(EXCEL_PATH)) {
        console.error('File not found:', EXCEL_PATH);
        return;
    }

    const wb = xlsx.readFile(EXCEL_PATH);
    console.log('--- SHEETS ---');
    console.log(wb.SheetNames);

    wb.SheetNames.forEach(name => {
        console.log(`\n--- SHEET: "${name}" ---`);
        const sheet = wb.Sheets[name];
        const data = xlsx.utils.sheet_to_json(sheet);
        if (data.length > 0) {
            console.log('Headers:', Object.keys(data[0] as any));
            console.log('Sample Row:', JSON.stringify(data[0], null, 2));
        } else {
            console.log('Sheet is empty');
        }
    });
}

inspectAccompagnement();
