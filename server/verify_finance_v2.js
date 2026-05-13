const fs = require('fs');

// Mappings from the updated zohoController.ts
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
    '66220': 'Salaires & RH (4220/6670)',
    '6220': 'Loyer & Location (62200/6228)',
    '62200': 'Loyer & Location (62200/6228)',
    '6222': 'Loyer & Location (62200/6228)',
    '6223': 'Loyer & Location (62200/6228)',
    '6228': 'Loyer & Location (62200/6228)',
    '6270': 'Publicité & Marketing (6270)',
    '6310': 'Frais Bancaires (6310/6317)',
    '6317': 'Frais Bancaires (6310/6317)',
    '6400': 'Impôts & Taxes (6400/6468)',
    '6468': 'Impôts & Taxes (6400/6468)',
    '6478': 'Impôts & Taxes (6400/6468)',
    '6810': 'Amort. & Provisions (6810/6560)',
    '6560': 'Amort. & Provisions (6810/6560)',
    '6011': 'Achats & Fournitures (60xx)',
    '6041': 'Achats & Fournitures (60xx)',
    '6047': 'Achats & Fournitures (60xx)',
    '6050': 'Achats & Fournitures (60xx)',
    '6051': 'Achats & Fournitures (60xx)',
    '6052': 'Achats & Fournitures (60xx)',
    '6053': 'Achats & Fournitures (60xx)',
    '6054': 'Achats & Fournitures (60xx)',
    '6056': 'Achats & Fournitures (60xx)',
    '6057': 'Achats & Fournitures (60xx)',
    '6058': 'Achats & Fournitures (60xx)',
    '6140': 'Transport (6140/6180)',
    '6180': 'Transport (6140/6180)',
    '6280': 'Télécom & Web (6280/6343)',
    '6281': 'Télécom & Web (6280/6343)',
    '6343': 'Télécom & Web (6280/6343)',
    '6300': 'Services Extérieurs (6300/6320)',
    '6320': 'Services Extérieurs (6300/6320)',
    '6324': 'Services Extérieurs (6300/6320)',
    '6383': 'Missions & Réceptions (6383/6384)',
    '6384': 'Missions & Réceptions (6383/6384)',
    '6380': 'Missions & Réceptions (6383/6384)',
    '6333': 'Formation (6333)',
};

const TREASURY_MAP = {
    '5521': 'WAVE',
    '5522': 'ORANGE MONEY',
    '5710': 'CAISSE',
    '5711': 'CAISSE',
    '5211': 'CMS',
    '5212': 'BIS',
    '5213': 'CBAO',
    '5214': 'BIS',
    '52100': 'WISE'
};

const findAccountsRecursive = (obj) => {
    let accs = [];
    if (!obj) return accs;
    if (Array.isArray(obj)) {
        obj.forEach(item => {
            accs = accs.concat(findAccountsRecursive(item));
        });
    } else {
        const name = obj.account_name || obj.name || obj.group_name;
        const code = String(obj.account_code || obj.code || '').trim();
        const hasValue = obj.amount !== undefined || obj.total !== undefined || obj.balance !== undefined;
        const isLeaf = obj.is_child_present === false;
        const isSummary = obj.total_label || (name && name.toLowerCase().startsWith('total'));
        if (name && (obj.account_id || code || hasValue) && isLeaf && !isSummary) {
            accs.push({
                name: name,
                amount: obj.amount !== undefined ? obj.amount : (obj.total || 0),
                balance: obj.balance !== undefined ? obj.balance : (obj.total || obj.amount || 0),
                code: code
            });
        }

        const containers = ['report_data', 'account_transactions', 'income_accounts', 'expense_accounts', 'sub_accounts', 'rows', 'sections', 'assets', 'liabilities', 'equity'];
        containers.forEach(key => {
            if (obj[key]) accs = accs.concat(findAccountsRecursive(obj[key]));
        });
    }
    return accs;
};

const runVerification = () => {
    console.log('--- START VERIFICATION ---');
    const plData = JSON.parse(fs.readFileSync('diag_pl_873.json'));
    const bsData = JSON.parse(fs.readFileSync('diag_bs.json'));

    const plReport = plData.profit_and_loss || plData.report_data || plData;
    const bsReport = bsData.balance_sheet || bsData.report_data || bsData;

    const plAccounts = findAccountsRecursive(plReport);
    console.log(`Found ${plAccounts.length} accounts in P&L`);

    let totalRevenue = 0;
    let totalCharges = 0;
    let revenueByService = {};
    let chargesByNature = {};

    plAccounts.forEach(acc => {
        const name = (acc.name || '').toLowerCase();
        const code = acc.code;
        const amount = acc.amount;

        const isDiscountAccount = name.includes('rabais') || name.includes('remise') || name.includes('ristourne') || name.includes('avoir') || code.startsWith('709');
        const isRev = !isDiscountAccount && (code.startsWith('7') || name.includes('vente') || name.includes('prestation'));
        const isExp = code.startsWith('6') || code.startsWith('422') || code.startsWith('421');

        if (isRev && !isExp && amount > 0) {
            totalRevenue += amount;
            let mapped = false;
            for (const [mCode, label] of Object.entries(REVENUE_MAP)) {
                if (code.startsWith(mCode) || (mCode.startsWith(code) && code.length >= 2)) {
                    revenueByService[label] = (revenueByService[label] || 0) + amount;
                    mapped = true; break;
                }
            }
            if (!mapped) revenueByService['Other'] = (revenueByService['Other'] || 0) + amount;
        } else if (isExp && !isRev) {
            const abs = Math.abs(amount);
            totalCharges += abs;
            let mapped = false;
            for (const [mCode, label] of Object.entries(CHARGES_MAP)) {
                if (code.startsWith(mCode) || (mCode.startsWith(code) && code.length >= 2)) {
                    chargesByNature[label] = (chargesByNature[label] || 0) + abs;
                    mapped = true; break;
                }
            }
            if (!mapped) chargesByNature['Other'] = (chargesByNature['Other'] || 0) + abs;
        }
    });

    console.log('Total Revenue:', totalRevenue);
    console.log('Total Charges:', totalCharges);
    console.log('Revenue Breakdown:', revenueByService);
    console.log('Charges Breakdown:', chargesByNature);

    const bsAccounts = findAccountsRecursive(bsReport);
    console.log(`Found ${bsAccounts.length} accounts in Balance Sheet`);

    let totalCash = 0;
    let cashAccounts = [];

    bsAccounts.forEach(acc => {
        const name = (acc.name || '').toLowerCase();
        const code = acc.code;
        const bal = acc.balance;
        const isCash = code.startsWith('5') || name.includes('caisse') || name.includes('wave') || name.includes('banque');

        if (isCash) {
            const absBal = Math.abs(bal);
            totalCash += absBal;
            let mappedName = acc.name;
            for (const [tCode, label] of Object.entries(TREASURY_MAP)) {
                if (code.startsWith(tCode) || (tCode.startsWith(code) && code.length >= 3)) {
                    mappedName = label; break;
                }
            }
            cashAccounts.push({ name: mappedName, balance: absBal });
        }
    });

    console.log('Total Cash:', totalCash);
    console.log('Cash Accounts:', cashAccounts);
    console.log('--- END VERIFICATION ---');
};

runVerification();
