import * as xlsx from 'xlsx';
import * as fs from 'fs';

const EXCEL_PATH = 'C:/Users/21623/Downloads/eazy-visa-erp-main/eazy-visa-erp-main/Allemagne.xlsx';

function inspectStatutDeeper() {
    const wb = xlsx.readFile(EXCEL_PATH);
    const sheet = wb.Sheets['Statut'];
    const rows = xlsx.utils.sheet_to_json(sheet, { header: 1 });
    
    console.log('--- ROWS 20 to 50 ---');
    rows.slice(20, 50).forEach((row: any, idx) => {
        console.log(`Row ${idx + 20}:`, JSON.stringify(row));
    });
}

inspectStatutDeeper();
