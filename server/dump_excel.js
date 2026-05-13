const XLSX = require('xlsx');

const filePath = 'c:\\Users\\21623\\Downloads\\eazy-visa-erp-main\\eazy-visa-erp-main\\Plan_comptable 2.xlsx';
try {
    const workbook = XLSX.readFile(filePath);
    
    workbook.SheetNames.forEach(sheetName => {
        const worksheet = workbook.Sheets[sheetName];
        const data = XLSX.utils.sheet_to_json(worksheet);
        console.log(`--- Sheet: ${sheetName} (${data.length} rows) ---`);
        data.forEach(row => {
            console.log(JSON.stringify(row));
        });
    });
} catch (e) {
    console.error(e);
}
