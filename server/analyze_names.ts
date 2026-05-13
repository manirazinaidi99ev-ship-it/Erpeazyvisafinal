import * as xlsx from 'xlsx';
import * as fs from 'fs';

const EXCEL_PATH = 'C:/Users/21623/Downloads/eazy-visa-erp-main/eazy-visa-erp-main/Allemagne.xlsx';

function analyzePartialMatches() {
    const wb = xlsx.readFile(EXCEL_PATH);
    const candidates = xlsx.utils.sheet_to_json(wb.Sheets['Liste 1 (tout ) ']) as any[];
    const status = xlsx.utils.sheet_to_json(wb.Sheets['Statut']) as any[];

    const candidateList = candidates.map(c => ({
        full: `${c.PRENOM || ''} ${c.NOM || ''}`.trim().toLowerCase(),
        last: (c.NOM || '').trim().toLowerCase()
    }));

    const missingNames = status.map(s => (s.Nom || '').trim()).filter(n => n && n !== 'undefined');

    missingNames.forEach(name => {
        const searchName = name.toLowerCase();
        const matches = candidateList.filter(c => 
            c.full.includes(searchName) || searchName.includes(c.full) || (c.last && searchName.includes(c.last))
        );
        
        if (matches.length > 0) {
            console.log(`Potential match for "${name}":`);
            matches.forEach(m => console.log(`  -> found candidate: "${m.full}"`));
        } else {
            // console.log(`No match for "${name}"`);
        }
    });
}

analyzePartialMatches();
