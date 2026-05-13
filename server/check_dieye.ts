import * as xlsx from 'xlsx';
import * as fs from 'fs';

const EXCEL_PATH = 'C:/Users/21623/Downloads/eazy-visa-erp-main/eazy-visa-erp-main/Allemagne.xlsx';

function checkSpecificName() {
    const wb = xlsx.readFile(EXCEL_PATH);
    const candidates = xlsx.utils.sheet_to_json(wb.Sheets['Liste 1 (tout ) ']) as any[];
    
    console.log('Searching for "Dieye" in candidates:');
    candidates.forEach(c => {
        const full = `${c.PRENOM || ''} ${c.NOM || ''}`.toLowerCase();
        if (full.includes('dieye') || full.includes('diéye')) {
            console.log(`- found: "${full}"`);
        }
    });

    console.log('\nSearching for "Cheikh" in candidates:');
    candidates.forEach(c => {
        const full = `${c.PRENOM || ''} ${c.NOM || ''}`.toLowerCase();
        if (full.includes('cheikh')) {
            console.log(`- found: "${full}"`);
        }
    });
}

checkSpecificName();
