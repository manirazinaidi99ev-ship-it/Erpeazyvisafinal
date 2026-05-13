const xlsx = require('xlsx');
const path = require('path');
const fs = require('fs');

const from = '2026-04-01';
const to = '2026-04-08';

try {
    const filePath = path.join(__dirname, '..', 'paiement.xlsx');
    const workbook = xlsx.readFile(filePath, { cellDates: true });
    const sheetName = workbook.SheetNames[0];
    const worksheet = workbook.Sheets[sheetName];
    const data = xlsx.utils.sheet_to_json(worksheet, { header: 1 });

    let total = 0;
    let count = 0;
    const fromDate = new Date(from);
    const toDate = new Date(to);

    const DATE_IDX = 4;
    const AMOUNT_IDX = 7;
    const STATUS_IDX = 22;

    for (let i = 2; i < data.length; i++) {
        const row = data[i];
        if (!row || row.length <= AMOUNT_IDX) continue;

        const amount = parseFloat(String(row[AMOUNT_IDX]).replace(/[^\d.-]/g, '')) || 0;
        const status = String(row[STATUS_IDX] || '').toLowerCase();
        const rawDate = row[DATE_IDX];
        
        if (status === 'annulé' || status === 'void') continue;

        if (rawDate) {
            const paymentDate = new Date(rawDate);
            if (paymentDate < fromDate || paymentDate > toDate) continue;
        }

        total += amount;
        count++;
    }

    console.log(`Total for ${from} to ${to}:`, total);
    console.log(`Count:`, count);
} catch (error) {
    console.error('Error:', error.message);
}
