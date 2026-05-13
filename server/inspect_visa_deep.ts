import * as xlsx from 'xlsx';
import * as fs from 'fs';

const EXCEL_PATH = 'C:/Users/21623/Downloads/eazy-visa-erp-main/eazy-visa-erp-main/Allemagne.xlsx';

function inspectStatutDeep() {
    if (!fs.existsSync(EXCEL_PATH)) {
        console.error('File not found:', EXCEL_PATH);
        return;
    }

    const wb = xlsx.readFile(EXCEL_PATH);
    const sheetName = 'Statut';
    if (!wb.SheetNames.includes(sheetName)) {
        console.log('Sheet "Statut" not found');
        return;
    }

    const sheet = wb.Sheets[sheetName];
    // Convert to array of arrays to see ALL cells including headers with potential spelling oddities
    const rows = xlsx.utils.sheet_to_json(sheet, { header: 1 });
    
    console.log('--- FIRST 5 ROWS (RAW ARRAY) ---');
    rows.slice(0, 10).forEach((row, idx) => {
        console.log(`Row ${idx}:`, JSON.stringify(row));
    });
}

inspectStatutDeep();
