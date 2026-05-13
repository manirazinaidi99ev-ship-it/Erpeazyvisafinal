import * as xlsx from 'xlsx';
import * as fs from 'fs';

const EXCEL_PATH = 'C:/Users/21623/Downloads/eazy-visa-erp-main/eazy-visa-erp-main/Allemagne.xlsx';

function checkOverlap() {
    const wb = xlsx.readFile(EXCEL_PATH);
    const candidates = xlsx.utils.sheet_to_json(wb.Sheets['Liste 1 (tout ) ']) as any[];
    const status = xlsx.utils.sheet_to_json(wb.Sheets['Statut']) as any[];

    const candidateNames = new Set(candidates.map(c => `${c.PRENOM || ''} ${c.NOM || ''}`.trim().toLowerCase()));
    
    console.log(`Total Candidates in Liste 1: ${candidateNames.size}`);
    console.log(`Total Status entries: ${status.length}`);

    let matchCount = 0;
    status.forEach(s => {
        const name = (s.Nom || '').trim().toLowerCase();
        if (candidateNames.has(name)) {
            matchCount++;
        } else {
            console.log(`- Status name NOT found in Liste 1: "${s.Nom}"`);
        }
    });

    console.log(`\nMatched: ${matchCount} / ${status.length}`);
}

checkOverlap();
