import * as xlsx from 'xlsx';
import * as fs from 'fs';

const EXCEL_PATH = 'C:/Users/21623/Downloads/eazy-visa-erp-main/eazy-visa-erp-main/Allemagne.xlsx';

function searchVisaObtenu() {
    const wb = xlsx.readFile(EXCEL_PATH);
    wb.SheetNames.forEach(name => {
        const sheet = wb.Sheets[name];
        const data = xlsx.utils.sheet_to_json(sheet);
        data.forEach((row: any, i) => {
            const rowStr = JSON.stringify(row).toLowerCase();
            if (rowStr.includes('visa obtenu') || rowStr.includes('terminé') || rowStr.includes('visa octroyé')) {
                console.log(`Match in sheet "${name}" row ${i}:`, JSON.stringify(row));
            }
        });
    });
}

searchVisaObtenu();
