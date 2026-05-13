const REVENUE_MAP = {
    '7062': 'Accompagnement Visa (7062)',
    '7010': 'Ventes Livres (7010)',
    '7060': 'Prestation de Services (7060)',
    '7061': 'Cours de Langue (7061)',
    '7070': 'Commission Billetterie (7070)',
    '7072': 'Commission Billetterie (7070)',
    '7080': 'Produits Divers (7080)',
};

const CHARGES_MAP = {
    '4220': 'Salaires & RH (4220/6670)',
    '6600': 'Salaires & RH (4220/6670)',
    '6610': 'Salaires & RH (4220/6670)',
    '6670': 'Salaires & RH (4220/6670)',
    '6220': 'Loyer & Location (62200/6228)',
    '6222': 'Loyer & Location (62200/6228)',
    '6270': 'Publicité & Marketing (6270)',
    '6310': 'Frais Bancaires (6310/6317)',
    '6317': 'Frais Bancaires (6310/6317)',
    '6400': 'Impôts & Taxes (6400/6468)',
    '6810': 'Amort. & Provisions (6810/6560)',
};

const findAccountsRecursive = (obj) => {
    let accs = [];
    if (!obj) return accs;
    if (Array.isArray(obj)) {
        obj.forEach(item => {
            accs = accs.concat(findAccountsRecursive(item));
        });
    } else if (obj.account_name || (obj.name && (obj.account_id || obj.account_code))) {
        accs.push({
            name: obj.account_name || obj.name,
            amount: obj.amount !== undefined ? obj.amount : (obj.total || 0),
            code: String(obj.account_code || obj.code || '').trim()
        });
    }
    if (obj.account_transactions) accs = accs.concat(findAccountsRecursive(obj.account_transactions));
    if (obj.income_accounts) accs = accs.concat(findAccountsRecursive(obj.income_accounts));
    if (obj.expense_accounts) accs = accs.concat(findAccountsRecursive(obj.expense_accounts));
    if (obj.sub_accounts) accs = accs.concat(findAccountsRecursive(obj.sub_accounts));
    return accs;
};

// Mock Zoho P&L Response
const mockPL = [
    {
        name: "Income",
        income_accounts: [
            { name: "Vente accompagnement", account_code: "7062", total: 1000000 },
            { name: "Services divers", account_code: "7060", total: 500000 }
        ]
    },
    {
        name: "Expenses",
        expense_accounts: [
            { name: "Salaires mensuels", account_code: "4220", total: 300000 },
            { name: "Loyer bureau", account_code: "6222", total: 200000 },
            { name: "Achat fournitures", account_code: "6010", total: 50000 }
        ]
    }
];

const accounts = findAccountsRecursive(mockPL);
console.log('Account found:', accounts.length);

const summary = {
    revenueByService: Object.fromEntries(Object.values(REVENUE_MAP).map(v => [v, 0])),
    chargesByNature: Object.fromEntries(Object.values(CHARGES_MAP).map(v => [v, 0])),
    totalCharges: 0
};

// Add default keys if missing
summary.revenueByService['Prestation de Services (7060)'] = 0;
summary.chargesByNature['Autres Charges (6588/6582)'] = 0;
summary.chargesByNature['Achats & Fournitures (60xx)'] = 0;

accounts.forEach(acc => {
    const name = acc.name.toLowerCase();
    const code = acc.code;
    const amount = acc.amount;
    const isRev = code.startsWith('7') || name.includes('vente');
    const isExp = code.startsWith('6') || code.startsWith('422');

    if (isRev) {
        let mapped = false;
        for (const [mCode, label] of Object.entries(REVENUE_MAP)) {
            if (code === mCode) {
                summary.revenueByService[label] += amount;
                mapped = true;
                break;
            }
        }
    } else if (isExp) {
        summary.totalCharges += amount;
        let mapped = false;
        for (const [mCode, label] of Object.entries(CHARGES_MAP)) {
            if (code.startsWith(mCode)) {
                if (summary.chargesByNature[label] !== undefined) {
                    summary.chargesByNature[label] += amount;
                }
                mapped = true;
                break;
            }
        }
        if (!mapped && name.includes('fourniture')) {
            summary.chargesByNature['Achats & Fournitures (60xx)'] += amount;
        }
    }
});

console.log('Summary Result:');
console.log(JSON.stringify(summary, null, 2));
