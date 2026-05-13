import * as xlsx from 'xlsx';

const EXCEL_PATH = 'C:/Users/21623/Downloads/eazy-visa-erp-main/eazy-visa-erp-main/paiement.xlsx';

function inspectPaiement() {
    const wb = xlsx.readFile(EXCEL_PATH);
    console.log(wb.SheetNames);
    
    const data = xlsx.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]]);
    console.log('Headers:', Object.keys(data[0] || {}));
    console.log('Sample rows:');
    data.slice(0, 5).forEach((r, i) => console.log(i, r));
}

inspectPaiement();
