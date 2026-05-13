import { Request, Response } from 'express';
import axios from 'axios';
import fs from 'fs';
import path from 'path';
import { successResponse, errorResponse } from '../utils/apiResponse';

// Helper to get ENV vars dynamically (avoids hoisting issues)
const getZohoConfig = () => {
  return {
    apiBase: process.env.ZOHO_API_BASE || 'https://www.zohoapis.eu',
    accountsUrl: process.env.ZOHO_ACCOUNTS_URL || 'https://accounts.zoho.eu',
    clientId: process.env.ZOHO_CLIENT_ID,
    clientSecret: process.env.ZOHO_CLIENT_SECRET,
    refreshToken: process.env.ZOHO_REFRESH_TOKEN,
  };
};

// Simple in-memory cache for token
let cachedToken: string | null = null;
let tokenExpiry: number = 0;

const getAccessToken = async () => {
  if (cachedToken && Date.now() < tokenExpiry) {
    console.log(`[Zoho Auth] Using cached access token (expires in ${Math.round((tokenExpiry - Date.now()) / 1000)}s)`);
    return cachedToken;
  }

  const config = getZohoConfig();

  try {
    if (!config.refreshToken || !config.clientId || !config.clientSecret) {
        throw new Error('Missing Zoho credentials in .env');
    }

    console.log('[Zoho Auth] Accounts URL:', config.accountsUrl);
    console.log('[Zoho Auth] API Base:', config.apiBase);
    console.log('[Zoho Auth] Using refresh token:', !!config.refreshToken);

    const response = await axios.post(`${config.accountsUrl}/oauth/v2/token`, null, {
      params: {
        refresh_token: config.refreshToken,
        client_id: config.clientId,
        client_secret: config.clientSecret,
        grant_type: 'refresh_token',
      },
      timeout: 10000
    });
    
    // Safety check for response format
    if (!response.data || !response.data.access_token) {
        console.error('[Zoho Auth] Invalid Token Response:', response.data);
        throw new Error('Invalid response from Zoho Token Endpoint');
    }

    console.log('[Zoho Auth] Access token generated successfully');

    cachedToken = response.data.access_token;
    // Refresh token expiry is usually 1 hour, set safe expiry (e.g. 50 mins)
    tokenExpiry = Date.now() + (response.data.expires_in - 600) * 1000; 
    
    if (cachedToken) {
        console.log('[Zoho Auth] New access token generated:', cachedToken.substring(0, 10) + '...');
    }
    return cachedToken;
  } catch (error: any) {
    const detail = error.response ? JSON.stringify(error.response.data) : error.message;
    console.error('Error refreshing Zoho token:', detail);
    throw new Error('Failed to refresh Zoho token: ' + detail);
  }
};

// Internal Service for Aggregation
export const getFinanceDataInternal = async (organization_id: string, from?: any, to?: any) => {
    const config = getZohoConfig();
    const token = await getAccessToken();

    if (!token) {
        throw new Error('Authentication Failed: Unable to retrieve valid Zoho Token');
    }

    const fetchAll = async (resource: string, params: any) => {
        let allItems: any[] = [];
        let hasMore = true;
        let page = 1;

        while (hasMore) {
            const url = `${config.apiBase}/books/v3/${resource}`;
            const queryParams = { ...params, page, per_page: 200 };
            console.log(`[Zoho API Request] GET ${url} Params:`, JSON.stringify(queryParams));
            
            try {
                const response = await axios.get(url, {
                    headers: { Authorization: `Zoho-oauthtoken ${token}` },
                    params: queryParams,
                    timeout: 20000 // Increased timeout
                });

                console.log(`[Zoho API Response] [${resource}] Status: ${response.status}`);
                const items = response.data[resource] || response.data[resource.replace('_', '')] || response.data.customer_payments || [];
                
                allItems = allItems.concat(items);
                hasMore = response.data.page_context?.has_more_page || false;
                page++;
                if (page > 20) break;
            } catch (err: any) {
                console.error(`[Zoho API Error] [${resource}] URL: ${url}`);
                if (err.response) {
                    console.error(`[Zoho API Error Body]`, JSON.stringify(err.response.data));
                } else {
                    console.error(`[Zoho API Error Message]`, err.message);
                }
                throw err;
            }
        }
        return allItems;
    };

    // Helper for Report Fallback
    const fetchZohoReport = async (reportName: string, params: any = {}) => {
        const url = `${config.apiBase}/books/v3/reports/${reportName}`;
        const queryParams = { ...params, organization_id };
        try {
            console.log(`[Zoho Report API Request] GET ${url} Params:`, JSON.stringify(queryParams));
            const response = await axios.get(url, {
                headers: { Authorization: `Zoho-oauthtoken ${token}` },
                params: queryParams,
                timeout: 20000
            });
            console.log(`[Zoho Report API Response] [${reportName}] Status: ${response.status}`);
            return response.data;
        } catch (err: any) {
            console.warn(`[Zoho Report API Error] [${reportName}] status: ${err.response?.status}`);
            if (err.response) {
                console.warn(`[Zoho Report API Error Body]`, JSON.stringify(err.response.data));
            }
            return null;
        }
    };

    // 1. Fetch Invoices
    const invoiceParams: any = { organization_id };
    if (from) invoiceParams.date_start = from;
    if (to) invoiceParams.date_end = to;
    const invoices = await fetchAll('invoices', invoiceParams);

    let unpaid_total = 0;
    let currency_code = '';
    for (const invoice of invoices) {
        if (invoice.balance > 0) unpaid_total += invoice.balance;
        if (!currency_code && invoice.currency_code) currency_code = invoice.currency_code;
    }

    // 2. Fetch Payments Received (Source of Truth for CA)
    const paymentParams: any = { organization_id };
    if (from) paymentParams.date_start = from;
    if (to) paymentParams.date_end = to;

    const payments = await fetchAll('customerpayments', paymentParams);
    let revenue_total = payments.reduce((sum, p) => sum + Number(p.amount || p.total || 0), 0);

    // Fallback if module is empty
    if (revenue_total === 0) {
        const reportParams: any = {};
        if (from) reportParams.from_date = from;
        if (to) reportParams.to_date = to;
        const paymentsReport = await fetchZohoReport('paymentsreceived', reportParams);
        if (paymentsReport && paymentsReport.report_data) {
            const netTotal = paymentsReport.report_data.summary?.net_total || paymentsReport.report_data.total_amount || 0;
            if (netTotal > 0) {
                revenue_total = Number(netTotal);
            }
        }
    }

    // 3. Fetch Expenses & Bills
    const expenseParams: any = { organization_id };
    if (from) expenseParams.date_start = from;
    if (to) expenseParams.date_end = to;

    const [expenses, bills, plData] = await Promise.all([
        fetchAll('expenses', expenseParams),
        fetchAll('bills', expenseParams),
        fetchZohoReport('profitandloss', { from_date: from, to_date: to })
    ]);
    
    let direct_expenses_total = 0;
    for (const expense of expenses) {
         if (expense.status !== 'void') direct_expenses_total += Number(expense.total || 0);
    }
    for (const bill of bills) {
        if (bill.status !== 'void') direct_expenses_total += Number(bill.total || 0);
    }

    // Process P&L for total charges
    let pl_expenses_total = 0;
    if (plData) {
        const plReport = plData.profit_and_loss || plData.report_data || plData;
        const findAccounts = (obj: any): any[] => {
            let accs: any[] = [];
            if (!obj) return accs;
            if (Array.isArray(obj)) {
                obj.forEach(item => { accs = accs.concat(findAccounts(item)); });
            } else {
                const name = obj.account_name || obj.name || obj.group_name;
                const code = String(obj.account_code || obj.code || '').trim();
                const hasValue = obj.amount !== undefined || obj.total !== undefined || obj.balance !== undefined;
                if (name && (obj.account_id || code || hasValue) && obj.is_child_present === false) {
                    accs.push({ name, code, amount: obj.amount !== undefined ? obj.amount : (obj.total || 0) });
                }
                const containers = ['report_data', 'account_transactions', 'income_accounts', 'expense_accounts', 'sub_accounts', 'rows', 'sections'];
                containers.forEach(key => { if (obj[key]) accs = accs.concat(findAccounts(obj[key])); });
            }
            return accs;
        };

        const plAccounts = findAccounts(plReport);
        plAccounts.forEach(acc => {
            const name = (acc.name || '').toLowerCase();
            const code = acc.code;
            const amount = acc.amount;
            const isExp = code.startsWith('6') || code.startsWith('422') || name.includes('charge') || name.includes('depense') || name.includes('achat') || name.includes('loyer') || name.includes('salaire');
            const isRev = code.startsWith('7') || name.includes('vente');
            if (isExp && !isRev) {
                pl_expenses_total += Math.abs(amount);
            }
        });
    }

    const expenses_total = Math.max(direct_expenses_total, pl_expenses_total);

    const net_profit = revenue_total - expenses_total;
    const validInvoices = invoices.filter(i => i.status !== 'void' && i.status !== 'draft');

    return {
      revenue_total, // Payments
      expenses_total, // Max of (P&L, Expenses+Bills)
      unpaid_total,
      net_profit,
      invoice_count: validInvoices.length,
      currency_code: currency_code || 'XOF',
      organization_id
    };
};

export const getAggregateFinanceData = async (from?: any, to?: any) => {
    // Default Dates: First day of current month to Today if not provided
    if (!from || !to) {
        const now = new Date();
        const firstDay = new Date(now.getFullYear(), now.getMonth(), 1);
        if (!from) from = firstDay.toISOString().split('T')[0];
        if (!to) to = now.toISOString().split('T')[0];
    }

    const orgIds = process.env.ZOHO_ORG_IDS?.split(',').map(id => id.trim()).filter(id => id) || [];
    
    console.log(`[Zoho Aggregation] Aggregating ${orgIds.length} orgs from ${from} to ${to}`);
    
    let total_revenue = 0;
    let total_expenses = 0;
    let total_unpaid = 0;
    let total_invoices = 0;
    let currency = 'XOF';

    const results = await Promise.allSettled(
        orgIds.map(id => getFinanceDataInternal(id, from, to))
    );

    results.forEach(result => {
        if (result.status === 'fulfilled') {
            total_revenue += result.value.revenue_total;
            total_expenses += result.value.expenses_total;
            total_unpaid += result.value.unpaid_total;
            total_invoices += result.value.invoice_count;
            if (result.value.currency_code) currency = result.value.currency_code;
        } else {
            console.error(`[Zoho Aggregation] Failed to fetch data for one organization:`, result.reason?.message || result.reason);
        }
    });

    return {
        revenue_total: total_revenue,
        expenses_total: total_expenses,
        unpaid_total: total_unpaid,
        invoice_count: total_invoices,
        net_profit: total_revenue - total_expenses,
        currency_code: currency
    };
};

export const getRecentZohoActivities = async () => {
    const orgIds = process.env.ZOHO_ORG_IDS?.split(',').map(id => id.trim()).filter(id => id) || [];
    const token = await getAccessToken();
    const config = getZohoConfig();
    
    let allActivities: any[] = [];

    const fetchOps = orgIds.map(async (orgId) => {
        try {
            const [invRes, expRes] = await Promise.all([
                axios.get(`${config.apiBase}/books/v3/invoices`, {
                    headers: { Authorization: `Zoho-oauthtoken ${token}` },
                    params: { organization_id: orgId, per_page: 5, sort_column: 'created_time', sort_order: 'D' },
                    timeout: 10000
                }),
                axios.get(`${config.apiBase}/books/v3/expenses`, {
                    headers: { Authorization: `Zoho-oauthtoken ${token}` },
                    params: { organization_id: orgId, per_page: 5, sort_column: 'created_time', sort_order: 'D' },
                    timeout: 10000
                })
            ]);

            const invoices = invRes.data.invoices || [];
            invoices.forEach((inv: any) => {
                allActivities.push({
                    id: inv.invoice_id,
                    type: 'sale',
                    text: `Facture ${inv.invoice_number} - ${inv.total.toLocaleString()} ${inv.currency_code}`,
                    date: inv.created_time,
                    color: 'text-green-600',
                    icon: 'ShoppingCart'
                });
            });

            const expenses = expRes.data.expenses || [];
            expenses.forEach((exp: any) => {
                allActivities.push({
                    id: exp.expense_id,
                    type: 'expense',
                    text: `Dépense: ${exp.description || 'Sans description'} - ${exp.total.toLocaleString()} ${exp.currency_code}`,
                    date: exp.created_time,
                    color: 'text-red-600',
                    icon: 'TrendingUp'
                });
            });
        } catch (err: any) {
            const status = err.response?.status;
            const message = err.response?.data?.message || err.message;
            if (status === 400 && message.includes('désactivé')) {
                console.warn(`[Zoho API] Skip Recent Activities for ORG ${orgId}: Account deactivated`);
            } else {
                console.error(`Error fetching recent Zoho activities for org ${orgId}:`, message);
            }
        }
    });

    await Promise.allSettled(fetchOps);
    
    // Sort combined by date descending
    return allActivities.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()).slice(0, 10);
};

// --- Manual Aging Calculation Helpers ---

const calculateAging = (items: any[], type: 'receivables' | 'payables') => {
    const now = new Date();
    const result = {
        aging_details: [
            { range_name: '0-30', amount: 0 },
            { range_name: '31-60', amount: 0 },
            { range_name: '61-90', amount: 0 },
            { range_name: '90+', amount: 0 }
        ]
    };

    items.forEach(item => {
        const balance = type === 'receivables' ? item.balance : item.balance; // 'balance' is common
        if (balance <= 0) return;

        const dateStr = type === 'receivables' ? item.due_date : item.due_date;
        const dueDate = new Date(dateStr);
        const diffDays = Math.floor((now.getTime() - dueDate.getTime()) / (1000 * 60 * 60 * 24));

        if (diffDays <= 30) result.aging_details[0].amount += balance;
        else if (diffDays <= 60) result.aging_details[1].amount += balance;
        else if (diffDays <= 90) result.aging_details[2].amount += balance;
        else result.aging_details[3].amount += balance;
    });

    return result;
};

const fetchManualAging = async (type: 'receivables' | 'payables', organization_id: string, token: string) => {
    const config = getZohoConfig();
    const endpoint = type === 'receivables' ? 'invoices' : 'bills';
    try {
        console.log(`[Zoho Manual Aging] Fetching ${endpoint} for manual calculation...`);
        const response = await axios.get(`${config.apiBase}/books/v3/${endpoint}`, {
            headers: { Authorization: `Zoho-oauthtoken ${token}` },
            params: { organization_id, status: 'unpaid', per_page: 200 }
        });
        const items = response.data[endpoint] || [];
        return calculateAging(items, type);
    } catch (error: any) {
        console.error(`[Zoho Manual Aging] Error fetching ${endpoint}:`, error.message);
        return null;
    }
};

// --- Revenue by Product ---

/**
 * Fetches revenue broken down by product/item from Zoho Books.
 * Strategy:
 *   1. Try the `salesbyitem` report (available in some Zoho plans).
 *   2. Fallback: fetch individual invoice details and aggregate line_items.
 */
const getRevenueByProduct = async (
    organization_id: string,
    validInvoiceIds: string[],
    from?: any,
    to?: any
): Promise<{ name: string; total: number; quantity: number }[]> => {
    const config = getZohoConfig();
    const token = await getAccessToken();
    const headers = { Authorization: `Zoho-oauthtoken ${token}` };

    // 1. Try the salesbyitem report
    try {
        console.log(`[Zoho Revenue by Product] Trying salesbyitem report for ORG ${organization_id}...`);
        const params: any = { organization_id };
        if (from) params.from_date = from;
        if (to) params.to_date = to;

        const response = await axios.get(`${config.apiBase}/books/v3/reports/salesbyitem`, {
            headers,
            params,
            timeout: 15000
        });

        // The report may return data in different shapes depending on the Zoho plan
        const reportData = response.data?.sales_by_item || response.data?.salesbyitem || [];
        if (Array.isArray(reportData) && reportData.length > 0) {
            console.log(`[Zoho Revenue by Product] salesbyitem report succeeded with ${reportData.length} items.`);
            return reportData
                .map((item: any) => ({
                    name: item.item_name || item.name || 'Inconnu',
                    total: Number(item.item_total || item.total || item.amount || 0),
                    quantity: Number(item.quantity_sold || item.quantity || 0)
                }))
                .filter((item: any) => item.total > 0)
                .sort((a: any, b: any) => b.total - a.total)
                .slice(0, 15);
        }
    } catch (err: any) {
        console.warn(`[Zoho Revenue by Product] salesbyitem report failed (${err.response?.data?.code || err.message}), falling back to invoice line items.`);
    }

    // 2. Fallback: fetch individual invoice details and aggregate line_items
    console.log(`[Zoho Revenue by Product] Fetching line items from ${Math.min(validInvoiceIds.length, 50)} invoices...`);
    const productMap: Record<string, { total: number; quantity: number }> = {};

    // Limit to 50 most recent invoices to avoid excessive API calls
    const idsToFetch = validInvoiceIds.slice(0, 50);

    // Fetch in batches of 5 to avoid rate limits
    const BATCH_SIZE = 5;
    for (let i = 0; i < idsToFetch.length; i += BATCH_SIZE) {
        const batch = idsToFetch.slice(i, i + BATCH_SIZE);
        const batchResults = await Promise.allSettled(
            batch.map(id =>
                axios.get(`${config.apiBase}/books/v3/invoices/${id}`, {
                    headers,
                    params: { organization_id },
                    timeout: 10000
                })
            )
        );

        batchResults.forEach(result => {
            if (result.status === 'fulfilled') {
                const invoice = result.value.data?.invoice;
                const lineItems: any[] = invoice?.line_items || [];
                lineItems.forEach((item: any) => {
                    const name = item.name || item.item_name || item.description || 'Inconnu';
                    const amount = Number(item.item_total || item.line_total || 0);
                    const qty = Number(item.quantity || 1);
                    if (!productMap[name]) productMap[name] = { total: 0, quantity: 0 };
                    productMap[name].total += amount;
                    productMap[name].quantity += qty;
                });
            }
        });

        // Small delay between batches to respect rate limits
        if (i + BATCH_SIZE < idsToFetch.length) {
            await new Promise(res => setTimeout(res, 400));
        }
    }

    const result = Object.entries(productMap)
        .map(([name, data]) => ({ name, ...data }))
        .filter(item => item.total > 0)
        .sort((a, b) => b.total - a.total)
        .slice(0, 15);

    console.log(`[Zoho Revenue by Product] Aggregated ${result.length} products from invoice line items.`);
    return result;
};

// --- New Dashboard Logic ---

const fetchZohoReport = async (endpoint: string, organization_id: string, params: any = {}) => {
    const config = getZohoConfig();
    const token = await getAccessToken();
    
    try {
        const url = `${config.apiBase}/books/v3/reports/${endpoint}`;
        console.log(`[Zoho Report API] Fetching ${endpoint} from: ${url} with params:`, params);
        
        const response = await axios.get(url, {
            headers: { Authorization: `Zoho-oauthtoken ${token}` },
            params: { ...params, organization_id }
        });
        
        console.log(`[Zoho Report API] Successfully fetched ${endpoint} for ORG ${organization_id}. Status: ${response.status}`);
        
        // Log a snippet of the response
        const respStr = JSON.stringify(response.data);
        console.log(`[Zoho Report API] [${endpoint}] Raw Response Sample: ${respStr.substring(0, 500)}`);
        
        return response.data;
    } catch (error: any) {
        const isAgingReport = ['agingofreceivables', 'customeraging', 'receivablesaging', 'arinvoiceaging', 
                               'agingofpayables', 'vendoraging', 'payablesaging', 'apbillaging'].includes(endpoint);

        // Handle specific Zoho code 5 (Invalid URL) with expanded fallback list
        if (error.response?.data?.code === 5) {
            let fallback: string | null = null;
            
            if (endpoint === 'agingofreceivables') fallback = 'customeraging';
            else if (endpoint === 'customeraging') fallback = 'receivablesaging';
            else if (endpoint === 'receivablesaging') fallback = 'arinvoiceaging';
            
            else if (endpoint === 'agingofpayables') fallback = 'vendoraging';
            else if (endpoint === 'vendoraging') fallback = 'payablesaging';
            else if (endpoint === 'payablesaging') fallback = 'apbillaging';

            if (fallback) {
                // Keep it quiet for aging reports since we know they often fail and we have a manual fallback
                if (!isAgingReport) {
                    console.warn(`[Zoho Report API] ${endpoint} failed (Code 5), trying fallback: ${fallback}`);
                }
                return fetchZohoReport(fallback, organization_id, params);
            }
        }

        // Only log errors if it's NOT a known failing aging report (we have manual fallback for these)
        if (!isAgingReport) {
            console.error(`[Zoho Report API] [ORG:${organization_id}] Error fetching ${endpoint}:`, error.response?.data || error.message);
        } else if (endpoint === 'arinvoiceaging' || endpoint === 'apbillaging') {
            // Log once for the final fallback failure
            console.log(`[Zoho Report API] [ORG:${organization_id}] Standard API for ${endpoint.includes('ar') ? 'Receivables' : 'Payables'} Aging not available. Fallback to manual.`);
        }
        
        return null;
    }
};


export const getFinanceDashboardData = async (req: Request, res: Response) => {
    try {
        let { organization_id, from, to } = req.query;

        // Default Org IDs from ENV
        const allOrgIds = (process.env.ZOHO_ORG_IDS || '').split(',').map(id => id.trim()).filter(Boolean);
        
        if (!organization_id && allOrgIds.length > 0) {
            organization_id = 'all'; // Default to all
        }

        if (!organization_id) {
            return res.status(400).json(errorResponse('VALIDATION', 'organization_id is required'));
        }

        // Default Dates: First day of current month to Today
        if (!from || !to) {
            const now = new Date();
            const firstDay = new Date(now.getFullYear(), now.getMonth(), 1);
            if (!from) from = firstDay.toISOString().split('T')[0];
            if (!to) to = now.toISOString().split('T')[0];
        }

        const requestedOrgs = (organization_id === 'all' || !organization_id) ? allOrgIds : [organization_id as string];
        console.log(`[Zoho Dashboard] Requested Orgs: ${requestedOrgs.join(', ')} | Period: ${from} to ${to}`);

        // Initial aggregated state
        const aggregated = {
            summary: {
                totalRevenue: 0,
                totalCharges: 0,
                netProfit: 0,
                grossMargin: 0,
                margeNette: 0,
                margeCharges: 0,
                revenueByService: {
                    'Accompagnement Visa (7062)': 0,
                    'Prestation de Services (7060)': 0,
                    'Cours de Langue (7061)': 0,
                    'Commission Billetterie (7070)': 0,
                    'Ventes Livres (7010)': 0,
                    'Produits Divers (7080)': 0,
                } as Record<string, number>,
                chargesByNature: {
                    'Salaires & RH (4220/6670)': 0,
                    'Loyer & Location (62200/6228)': 0,
                    'Achats & Fournitures (60xx)': 0,
                    'Transport (6140/6180)': 0,
                    'Télécom & Web (6280/6343)': 0,
                    'Publicité & Marketing (6270)': 0,
                    'Frais Bancaires (6310/6317)': 0,
                    'Services Extérieurs (6300/6320)': 0,
                    'Missions & Réceptions (6383/6384)': 0,
                    'Impôts & Taxes (6400/6468)': 0,
                    'Amort. & Provisions (6810/6560)': 0,
                    'Autres Charges (6588/6582)': 0,
                } as Record<string, number>
            },
            liquidity: {
                totalCash: 0,
                cashAccounts: [] as any[],
                cashMobile: 0,
                cashBanque: 0,
                cashCaisse: 0
            },
            invoiceStats: {
                total: 0,
                paid: 0,
                unpaid: 0,
                unpaidTotal: 0,
                overdueTotal: 0,
                collectionRate: 0
            },
            paymentsReceived: 0,
            revenueByProduct: [] as any[],
            agingReceivables: [] as any[],
            agingPayables: [] as any[],
            currency: 'XOF',
            errors: [] as string[],
            orgActivity: {
                totalOrgs: requestedOrgs.length,
                activeOrgs: 0,
                actives: [] as string[]
            }
        };

        const config = getZohoConfig();
        const token = await getAccessToken();

        // ─── Mapping Tables based on Plan_comptable 2.xlsx ─────────────────
        // ─── Mapping Tables based on Plan_comptable 2.xlsx ─────────────────
        const REVENUE_MAP: Record<string, string> = {
            '7062': 'Accompagnement Visa (7062)',
            '7010': 'Ventes Livres (7010)',
            '7060': 'Prestation de Services (7060)',
            '7061': 'Cours de Langue (7061)',
            '7070': 'Commission Billetterie (7070)',
            '7072': 'Commission Billetterie (7070)',
            '7080': 'Produits Divers (7080)',
        };

        const CHARGES_MAP: Record<string, string> = {
            '4220': 'Salaires & RH (4220/6670)',
            '6600': 'Salaires & RH (4220/6670)',
            '6610': 'Salaires & RH (4220/6670)',
            '6670': 'Salaires & RH (4220/6670)',
            '66220': 'Salaires & RH (4220/6670)', // Primes et gratifications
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
            '6047': 'Achats & Fournitures (60xx)',
            '6041': 'Achats & Fournitures (60xx)',
            '6050': 'Achats & Fournitures (60xx)',
            '6011': 'Achats & Fournitures (60xx)',
            '6056': 'Achats & Fournitures (60xx)',
            '6054': 'Achats & Fournitures (60xx)',
            '6051': 'Achats & Fournitures (60xx)',
            '6052': 'Achats & Fournitures (60xx)',
            '6053': 'Achats & Fournitures (60xx)',
            '6057': 'Achats & Fournitures (60xx)',
            '6058': 'Achats & Fournitures (60xx)',
            '6140': 'Transport (6140/6180)',
            '6180': 'Transport (6140/6180)',
            '6171': 'Transport (6140/6180)', // Abonnement logiciels flotte
            '6280': 'Télécom & Web (6280/6343)',
            '6281': 'Télécom & Web (6280/6343)',
            '6283': 'Télécom & Web (6280/6343)',
            '6343': 'Télécom & Web (6280/6343)',
            '6300': 'Services Extérieurs (6300/6320)',
            '6320': 'Services Extérieurs (6300/6320)',
            '6322': 'Services Extérieurs (6300/6320)', // Commissions et courtages
            '6324': 'Services Extérieurs (6300/6320)', // Honoraire
            '6383': 'Missions & Réceptions (6383/6384)',
            '6384': 'Missions & Réceptions (6383/6384)',
            '6380': 'Missions & Réceptions (6383/6384)', // Recrutement
            '6381': 'Missions & Réceptions (6383/6384)', // Frais recrutement
            '6333': 'Services Extérieurs (6300/6320)', // Formation
            '6250': 'Achats & Fournitures (60xx)', // Assurances
            '6251': 'Achats & Fournitures (60xx)', // Assurance multirisque
            '6252': 'Achats & Fournitures (60xx)', // Assurance transport
            '6055': 'Achats & Fournitures (60xx)', // Dépenses cuisine/divers
            '6227': 'Loyer & Location (62200/6228)', // Honoraires locatif
        };

        const TREASURY_MAP: Record<string, string> = {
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

        // ─── Loop through all requested organizations ─────────────────────
        for (const orgId of requestedOrgs) {
            try {
                console.log(`[Zoho Dashboard] Processing ORG: ${orgId}...`);

                // Parallel fetching for current org
                const fetchAllPages = async (resource: string, params: any = {}) => {
                    let allItems: any[] = [];
                    let hasMore = true;
                    let page = 1;
                    while (hasMore) {
                        try {
                            const url = `${config.apiBase}/books/v3/${resource}`;
                            console.log(`[Zoho Dashboard API] Fetching ${resource} (ORG:${orgId}, Page:${page}) from: ${url}`);

                            const response = await axios.get(url, {
                                headers: { Authorization: `Zoho-oauthtoken ${token}` },
                                params: { ...params, organization_id: orgId, page, per_page: 200 },
                                timeout: 15000
                            });
                            // Handle customerpayments vs customer_payments
                            const items = response.data[resource] || response.data[resource.replace('_', '')] || response.data.customer_payments || [];
                            console.log(`[Zoho Dashboard API] [${resource}] Status: ${response.status}, Count: ${items.length}`);
                            
                            if (items.length > 0 && page === 1) {
                                console.log(`[Zoho Dashboard API] [${resource}] Sample:`, JSON.stringify(items[0]).substring(0, 200));
                            }

                            allItems = allItems.concat(items);
                            hasMore = response.data.page_context?.has_more_page || false;
                            page++;
                            if (page > 20) break;
                        } catch (err: any) {
                            if (err.response?.data?.code === 57) throw new Error('NOT_AUTHORIZED');
                            throw err;
                        }
                    }
                    return allItems;
                };

                const [plData, bsData, invoices, expenses, bills, payments, paymentsReport] = await Promise.all([
                    fetchZohoReport('profitandloss', orgId, { from_date: from, to_date: to }),
                    fetchZohoReport('balancesheet', orgId, { date: to || new Date().toISOString().split('T')[0] }),
                    fetchAllPages('invoices', { date_start: from, date_end: to }),
                    fetchAllPages('expenses', { date_start: from, date_end: to }).catch((err) => {
                        console.warn(`[Zoho Dashboard] [ORG:${orgId}] Expenses API failed:`, err.message);
                        return [];
                    }),
                    fetchAllPages('bills', { date_start: from, date_end: to }).catch((err) => {
                        console.warn(`[Zoho Dashboard] [ORG:${orgId}] Bills API failed:`, err.message);
                        return [];
                    }),
                    fetchAllPages('customerpayments', { date_start: from, date_end: to }).catch((err) => {
                        console.warn(`[Zoho Dashboard] [ORG:${orgId}] Module customerpayments not accessible or failed:`, err.message);
                        return [];
                    }),
                    fetchZohoReport('paymentsreceived', orgId, { from_date: from, to_date: to }).catch((err) => {
                        console.warn(`[Zoho Dashboard] [ORG:${orgId}] Report paymentsreceived failed:`, err.message);
                        return null;
                    })
                ]);

                console.log(`[Zoho Dashboard] [ORG:${orgId}] P&L: ${plData ? 'OK' : 'FAILED'}, BS: ${bsData ? 'OK' : 'FAILED'}, Invoices: ${invoices.length}, Expenses: ${(expenses as any[]).length}, Bills: ${(bills as any[]).length}, Payments: ${(payments as any[]).length}`);

                // 0. Process paymentsReceived (Module first, then Report)
                let orgPaymentsTotal = (payments as any[]).reduce((sum: number, p: any) => sum + Number(p.amount || p.total || 0), 0);
                
                if (orgPaymentsTotal === 0 && paymentsReport && paymentsReport.report_data) {
                    const netTotal = paymentsReport.report_data.summary?.net_total || paymentsReport.report_data.total_amount || 0;
                    if (netTotal > 0) {
                        orgPaymentsTotal = Number(netTotal);
                        console.log(`[Zoho Dashboard] ORG ${orgId} used report fallback for payments: ${orgPaymentsTotal}`);
                    }
                }
                aggregated.paymentsReceived += orgPaymentsTotal;

                // 1. Process totalCharges from DIRECT APIS (Source of truth if P&L fails)
                const orgExpensesTotal = (expenses as any[]).filter((e: any) => e.status !== 'void').reduce((sum: number, e: any) => sum + Number(e.total || 0), 0);
                const orgBillsTotal = (bills as any[]).filter((b: any) => b.status !== 'void').reduce((sum: number, b: any) => sum + Number(b.total || 0), 0);
                const directCharges = orgExpensesTotal + orgBillsTotal;

                // 2. Process Profit & Loss (Source of Truth for Categories and KPI if available)
                let orgPLChargesTotal = 0;
                if (plData) {
                    const plReport = plData.profit_and_loss || plData.report_data || plData;
                    if (plReport.currency_code) aggregated.currency = plReport.currency_code;

                    const findAccountsRecursive = (obj: any): any[] => {
                        let accs: any[] = [];
                        if (!obj) return accs;
                        if (Array.isArray(obj)) {
                            obj.forEach(item => { accs = accs.concat(findAccountsRecursive(item)); });
                        } else {
                            const name = obj.account_name || obj.name || obj.group_name;
                            const code = String(obj.account_code || obj.code || '').trim();
                            const hasValue = obj.amount !== undefined || obj.total !== undefined || obj.balance !== undefined;
                            const isLeaf = obj.is_child_present === false || (obj.is_child_present === undefined && (obj.account_id || code));
                            const isSummary = obj.total_label || (name && name.toLowerCase().startsWith('total'));
                            if (name && (obj.account_id || code || hasValue) && isLeaf && !isSummary) {
                                accs.push({ name, amount: obj.amount !== undefined ? obj.amount : (obj.total || 0), code });
                            }
                            const containers = ['report_data', 'account_transactions', 'income_accounts', 'expense_accounts', 'sub_accounts', 'rows', 'sections'];
                            containers.forEach(key => { if (obj[key]) accs = accs.concat(findAccountsRecursive(obj[key])); });
                        }
                        return accs;
                    };

                    const orgAccounts = findAccountsRecursive(plReport);
                    console.log(`[Zoho Dashboard] [ORG:${orgId}] Processing ${orgAccounts.length} P&L accounts.`);

                    orgAccounts.forEach(acc => {
                        const name = (acc.name || '').toLowerCase();
                        const code = acc.code;
                        const amount = acc.amount;
                        const isRev = code.startsWith('7') || name.includes('vente') || name.includes('commission') || name.includes('prestation');
                        const isExp = code.startsWith('6') || code.startsWith('422') || code.startsWith('421') || name.includes('charge') || name.includes('achat') || name.includes('loyer') || name.includes('salaire');

                        if (isRev && !isExp && amount > 0) {
                            let mapped = false;
                            for (const [mCode, label] of Object.entries(REVENUE_MAP)) {
                                if (code.startsWith(mCode)) {
                                    aggregated.summary.revenueByService[label] += amount;
                                    mapped = true;
                                    break;
                                }
                            }
                            if (!mapped) {
                                if (name.includes('livre')) aggregated.summary.revenueByService['Ventes Livres (7010)'] += amount;
                                else if (name.includes('accompagnement') || name.includes('visa')) aggregated.summary.revenueByService['Accompagnement Visa (7062)'] += amount;
                                else if (name.includes('langue') || name.includes('cours')) aggregated.summary.revenueByService['Cours de Langue (7061)'] += amount;
                                else if (name.includes('billet') || name.includes('avion')) aggregated.summary.revenueByService['Commission Billetterie (7070)'] += amount;
                                else aggregated.summary.revenueByService['Prestation de Services (7060)'] += amount;
                            }
                        } else if (isExp && !isRev) {
                            const abs = Math.abs(amount);
                            orgPLChargesTotal += abs; 
                            let mapped = false;
                            for (const [mCode, label] of Object.entries(CHARGES_MAP)) {
                                if (code.startsWith(mCode)) {
                                    aggregated.summary.chargesByNature[label] += abs;
                                    mapped = true;
                                    break;
                                }
                            }
                            if (!mapped) {
                                if (name.includes('salaire')) aggregated.summary.chargesByNature['Salaires & RH (4220/6670)'] += abs;
                                else if (name.includes('loyer')) aggregated.summary.chargesByNature['Loyer & Location (62200/6228)'] += abs;
                                else if (name.includes('achat')) aggregated.summary.chargesByNature['Achats & Fournitures (60xx)'] += abs;
                                else aggregated.summary.chargesByNature['Autres Charges (6588/6582)'] += abs;
                            }
                        }
                    });
                } else {
                    // FALLBACK: P&L report NOT available
                    console.log(`[Zoho Dashboard] [ORG:${orgId}] P&L report unavailable — using FALLBACK (expenses + bills)`);
                    const validExpenses = (expenses as any[]).filter((e: any) => e.status !== 'void');
                    validExpenses.forEach((exp: any) => {
                        const expTotal = Number(exp.total || 0);
                        if (expTotal <= 0) return;
                        const catName = (exp.category_name || exp.account_name || '').toLowerCase();
                        if (catName.includes('salaire')) aggregated.summary.chargesByNature['Salaires & RH (4220/6670)'] += expTotal;
                        else if (catName.includes('loyer')) aggregated.summary.chargesByNature['Loyer & Location (62200/6228)'] += expTotal;
                        else aggregated.summary.chargesByNature['Autres Charges (6588/6582)'] += expTotal;
                    });
                    const validBills = (bills as any[]).filter((b: any) => b.status !== 'void');
                    validBills.forEach((bill: any) => {
                        aggregated.summary.chargesByNature['Autres Charges (6588/6582)'] += Number(bill.total || 0);
                    });
                }
                
                // Consolidation: use maximum of P&L and direct APIs for KPI
                aggregated.summary.totalCharges += Math.max(directCharges, orgPLChargesTotal);

                            // 3. Process Invoices (for counts and unpaid context)
                const validInvoices = invoices.filter((inv: any) => inv.status !== 'void' && inv.status !== 'draft');
                const orgInvoiceRevenueTotal = validInvoices.reduce((sum: number, inv: any) => sum + (inv.total || 0), 0);
                
                aggregated.summary.totalRevenue += orgInvoiceRevenueTotal; // Note: CA will be strictly set to paymentsReceived at the end
                aggregated.invoiceStats.total += validInvoices.length;
                aggregated.invoiceStats.paid += validInvoices.filter((inv: any) => inv.status === 'paid').length;
                aggregated.invoiceStats.unpaid += validInvoices.filter((inv: any) => inv.status === 'unpaid' || inv.status === 'overdue').length;
                
                const orgUnpaidTotal = validInvoices.filter((inv: any) => inv.balance > 0).reduce((sum: number, inv: any) => sum + (inv.balance || 0), 0);
                aggregated.invoiceStats.unpaidTotal += orgUnpaidTotal;
                aggregated.invoiceStats.overdueTotal += validInvoices.filter((inv: any) => inv.status === 'overdue' && inv.balance > 0).reduce((sum: number, inv: any) => sum + (inv.balance || 0), 0);



                // 3. Process Balance Sheet (Treasury) — or fallback to Chart of Accounts
                if (bsData) {
                    const bsReport = bsData.balance_sheet || bsData.report_data || bsData;
                    
                    const findBSAccounts = (obj: any): any[] => {
                        let accs: any[] = [];
                        if (!obj) return accs;
                        
                        if (Array.isArray(obj)) {
                            obj.forEach(item => {
                                accs = accs.concat(findBSAccounts(item));
                            });
                        } else {
                            const name = obj.account_name || obj.name || obj.group_name;
                            const bsCode = String(obj.account_code || obj.code || '').trim();
                            const bsHasValue = obj.balance !== undefined || obj.total !== undefined || obj.amount !== undefined;
                            const isLeaf = obj.is_child_present === false || (obj.is_child_present === undefined && (obj.account_id || bsCode));
                            const isSummary = obj.total_label || (name && name.toLowerCase().startsWith('total'));

                            if (name && (obj.account_id || bsCode || bsHasValue) && isLeaf && !isSummary) {
                                accs.push({ 
                                    name: name, 
                                    balance: obj.balance !== undefined ? obj.balance : (obj.total || obj.amount || 0), 
                                    code: bsCode 
                                });
                            }

                            const containers = ['report_data', 'account_transactions', 'assets', 'liabilities', 'equity', 'accounts', 'sub_accounts', 'rows', 'sections'];
                            containers.forEach(key => {
                                if (obj[key]) accs = accs.concat(findBSAccounts(obj[key]));
                            });
                        }
                        return accs;
                    };

                    const bsAccounts = findBSAccounts(bsReport);
                    console.log(`[Zoho Dashboard] [ORG:${orgId}] Found ${bsAccounts.length} candidate accounts in Balance Sheet.`);

                    bsAccounts.forEach(acc => {
                        const name = (acc.name || '').toLowerCase();
                        const code = acc.code;
                        const bal = acc.balance;

                        const isCash = code.startsWith('5') || name.includes('caisse') || name.includes('wave') || name.includes('orange') || name.includes('cms') || name.includes('cbao') || name.includes('bis') || name.includes('banque') || name.includes('disponibilité');
                        
                        if (isCash) {
                            const actualBal = bal;
                            aggregated.liquidity.totalCash += actualBal;
                            const isMobile = name.includes('wave') || name.includes('orange');
                            const isCaisse = name.includes('caisse');
                            if (isMobile) aggregated.liquidity.cashMobile += actualBal;
                            else if (isCaisse) aggregated.liquidity.cashCaisse += actualBal;
                            else aggregated.liquidity.cashBanque += actualBal;

                            let mappedName = acc.name;
                            for (const [tCode, label] of Object.entries(TREASURY_MAP)) {
                                if (code.startsWith(tCode) || tCode.startsWith(code) && code.length >= 3) {
                                    mappedName = label;
                                    break;
                                }
                            }

                            if (mappedName === acc.name) {
                                if (name.includes('wave')) mappedName = 'WAVE';
                                else if (name.includes('orange')) mappedName = 'ORANGE MONEY';
                                else if (name.includes('caisse')) mappedName = 'CAISSE';
                            }

                            const existing = aggregated.liquidity.cashAccounts.find(a => a.name === mappedName);
                            if (existing) {
                                existing.balance += actualBal;
                            } else {
                                aggregated.liquidity.cashAccounts.push({ 
                                    name: mappedName, 
                                    balance: actualBal, 
                                    type: isMobile ? 'mobile' : isCaisse ? 'caisse' : 'banque' 
                                });
                            }
                        }
                    });
                } else {
                    // ─── FALLBACK: BS report NOT available — use Chart of Accounts API ──
                    console.log(`[Zoho Dashboard] [ORG:${orgId}] BS report unavailable — using FALLBACK (chartofaccounts API)`);
                    try {
                        const coaResp = await axios.get(`${config.apiBase}/books/v3/chartofaccounts`, {
                            headers: { Authorization: `Zoho-oauthtoken ${token}` },
                            params: { organization_id: orgId, account_type: 'cash,bank,other_current_asset', per_page: 200 },
                            timeout: 15000
                        });
                        const accounts: any[] = coaResp.data?.chartofaccounts || [];
                        console.log(`[Zoho Dashboard] [ORG:${orgId}] COA fallback found ${accounts.length} accounts`);

                        accounts.forEach((acc: any) => {
                            const name = (acc.account_name || '').toLowerCase();
                            const code = String(acc.account_code || '').trim();
                            const bal = acc.current_balance !== undefined ? acc.current_balance : (acc.balance || 0);
                            const isCash = code.startsWith('5') || name.includes('caisse') || name.includes('wave') || name.includes('orange') || name.includes('cms') || name.includes('cbao') || name.includes('bis') || name.includes('banque') || name.includes('wise');

                            if (isCash && bal !== 0) {
                                const actualBal = bal;
                                aggregated.liquidity.totalCash += actualBal;
                                const isMobile = name.includes('wave') || name.includes('orange');
                                const isCaisse = name.includes('caisse');
                                if (isMobile) aggregated.liquidity.cashMobile += actualBal;
                                else if (isCaisse) aggregated.liquidity.cashCaisse += actualBal;
                                else aggregated.liquidity.cashBanque += actualBal;

                                let mappedName = acc.account_name;
                                for (const [tCode, label] of Object.entries(TREASURY_MAP)) {
                                    if (code.startsWith(tCode) || (tCode.startsWith(code) && code.length >= 3)) {
                                        mappedName = label;
                                        break;
                                    }
                                }
                                if (mappedName === acc.account_name) {
                                    if (name.includes('wave')) mappedName = 'WAVE';
                                    else if (name.includes('orange')) mappedName = 'ORANGE MONEY';
                                    else if (name.includes('caisse')) mappedName = 'CAISSE';
                                    else if (name.includes('wise')) mappedName = 'WISE';
                                }

                                const existing = aggregated.liquidity.cashAccounts.find(a => a.name === mappedName);
                                if (existing) {
                                    existing.balance += actualBal;
                                } else {
                                    aggregated.liquidity.cashAccounts.push({
                                        name: mappedName,
                                        balance: actualBal,
                                        type: isMobile ? 'mobile' : isCaisse ? 'caisse' : 'banque'
                                    });
                                }
                            }
                        });
                        console.log(`[Zoho Dashboard] [ORG:${orgId}] COA fallback totalCash: ${aggregated.liquidity.totalCash}`);
                    } catch (coaErr: any) {
                        console.warn(`[Zoho Dashboard] [ORG:${orgId}] COA fallback also failed:`, coaErr.message);
                    }
                }

                // 4. Products Revenue
                const invIds = validInvoices.map((inv: any) => inv.invoice_id).filter(Boolean);
                if (invIds.length > 0) {
                    try {
                        const products = await getRevenueByProduct(orgId, invIds, from, to);
                        products.forEach(p => {
                            const existing = aggregated.revenueByProduct.find(ep => ep.name === p.name);
                            if (existing) {
                                existing.total += p.total;
                                existing.quantity += p.quantity;
                            } else {
                                aggregated.revenueByProduct.push({ ...p });
                            }
                        });
                    } catch (e) {}
                }

                // 5. Aging (manual calculation from unpaid invoices since report may fail)
                const agingParams = { from_date: from, to_date: to };
                let arData = await fetchZohoReport('agingofreceivables', orgId, agingParams);
                if (arData?.aging_of_receivables?.aging_details) {
                    arData.aging_of_receivables.aging_details.forEach((bucket: any) => {
                        const existing = aggregated.agingReceivables.find(a => a.range_name === bucket.range_name);
                        if (existing) existing.amount += (bucket.amount || 0);
                        else aggregated.agingReceivables.push({ ...bucket });
                    });
                } else {
                    // Manual aging from unpaid invoices
                    const calculateAging = (unpaidInvoices: any[], type: string) => {
                        const now = new Date();
                        const report: any = { aging_details: [
                            { range_name: '1 - 15', amount: 0 },
                            { range_name: '16 - 30', amount: 0 },
                            { range_name: '31 - 45', amount: 0 },
                            { range_name: 'Above 45', amount: 0 }
                        ]};

                        unpaidInvoices.forEach(inv => {
                            const dueDate = new Date(inv.due_date || inv.date);
                            const diffDays = Math.floor((now.getTime() - dueDate.getTime()) / (1000 * 60 * 60 * 24));
                            const amount = Number(inv.balance || 0);

                            if (diffDays <= 0) return; // Not overdue

                            if (diffDays <= 15) report.aging_details[0].amount += amount;
                            else if (diffDays <= 30) report.aging_details[1].amount += amount;
                            else if (diffDays <= 45) report.aging_details[2].amount += amount;
                            else report.aging_details[3].amount += amount;
                        });
                        return report;
                    };

                    const manualAR = calculateAging(validInvoices.filter((inv: any) => inv.balance > 0), 'receivables');
                    manualAR.aging_details.forEach((bucket: any) => {
                        if (bucket.amount > 0) {
                            const existing = aggregated.agingReceivables.find(a => a.range_name === bucket.range_name);
                            if (existing) existing.amount += bucket.amount;
                            else aggregated.agingReceivables.push({ ...bucket });
                        }
                    });
                }

                let apData = await fetchZohoReport('agingofpayables', orgId, agingParams);
                if (apData?.aging_of_payables?.aging_details) {
                    apData.aging_of_payables.aging_details.forEach((bucket: any) => {
                        const existing = aggregated.agingPayables.find(a => a.range_name === bucket.range_name);
                        if (existing) existing.amount += (bucket.amount || 0);
                        else aggregated.agingPayables.push({ ...bucket });
                    });
                }

                // 6. Track Activity
                const orgInvoicesCount = invoices.length;
                const orgExpensesCount = (expenses as any[]).length;
                const orgBillsCount = (bills as any[]).length;
                const orgPaymentsCount = (payments as any[]).length;
                
                // An organization is "active" for the period if it has ANY financial activity
                const isActive = orgInvoicesCount > 0 || orgExpensesCount > 0 || orgBillsCount > 0 || orgPaymentsCount > 0 || orgInvoiceRevenueTotal > 0 || orgPaymentsTotal > 0;
                
                if (isActive) {
                    aggregated.orgActivity.activeOrgs++;
                    if (!aggregated.orgActivity.actives.includes(orgId)) {
                        aggregated.orgActivity.actives.push(orgId);
                    }
                }
                
                console.log(`[Zoho Dashboard] [ORG:${orgId}] Summary -> Invoices: ${orgInvoicesCount}, RevTotal: ${orgInvoiceRevenueTotal}, Expenses: ${orgExpensesCount}, Bills: ${orgBillsCount}, Payments: ${orgPaymentsCount} | Status: ${isActive ? 'ACTIVE' : 'EMPTY'}`);

            } catch (err: any) {
                if (err.message === 'NOT_AUTHORIZED') {
                    console.warn(`[Zoho Dashboard] [ORG:${orgId}] NOT AUTHORIZED. Skipping...`);
                    aggregated.errors.push(`Accès refusé pour l'organisation ${orgId}`);
                } else {
                    console.error(`[Zoho Dashboard] [ORG:${orgId}] Error:`, err.message);
                    aggregated.errors.push(`Erreur pour l'organisation ${orgId}: ${err.message}`);
                }
            }
        }

        console.log(`[Zoho Dashboard] Aggregation Complete. Active Orgs: ${aggregated.orgActivity.activeOrgs}/${aggregated.orgActivity.totalOrgs}`);

        // --- FINAL AGGREGATION & HYBRID FALLBACK ---

        // 1. Map Product Revenue to Service Categories (since product fetch is successful)
        // This ensures the charts are populated even if P&L is blocked.
        const serviceValues = Object.values(aggregated.summary.revenueByService);
        const totalInService = serviceValues.reduce((a, b) => a + b, 0);

        if (totalInService === 0 && aggregated.revenueByProduct.length > 0) {
            console.log('[Zoho Dashboard] Mapping product revenue to service categories (fallback)...');
            aggregated.revenueByProduct.forEach(p => {
                const name = p.name.toLowerCase();
                if (name.includes('livre') || name.includes('book')) {
                    aggregated.summary.revenueByService['Ventes Livres (7010)'] += p.total;
                } else if (name.includes('accompagnement') || name.includes('visa') || name.includes('pack silver') || name.includes('pack gold') || name.includes('pack platinum')) {
                    aggregated.summary.revenueByService['Accompagnement Visa (7062)'] += p.total;
                } else if (name.includes('langue') || name.includes('cours') || /^[ab][12](\.[12])?$/.test(name)) { // Matches A1, B2.1, etc
                    aggregated.summary.revenueByService['Cours de Langue (7061)'] += p.total;
                } else if (name.includes('billet') || name.includes('avion') || name.includes('voyage') || name.includes('vol')) {
                    aggregated.summary.revenueByService['Commission Billetterie (7070)'] += p.total;
                } else {
                    aggregated.summary.revenueByService['Prestation de Services (7060)'] += p.total;
                }
            });
        }

        // Final calculations
        // Keep totalRevenue as the sum of invoices
        // aggregated.summary.totalRevenue = aggregated.paymentsReceived;
        
        aggregated.summary.netProfit = aggregated.summary.totalRevenue - aggregated.summary.totalCharges;
        aggregated.summary.margeNette = aggregated.summary.totalRevenue > 0 ? Math.round((aggregated.summary.netProfit / aggregated.summary.totalRevenue) * 1000) / 10 : 0;
        aggregated.summary.margeCharges = aggregated.summary.totalRevenue > 0 ? Math.round((aggregated.summary.totalCharges / aggregated.summary.totalRevenue) * 1000) / 10 : 0;
        aggregated.invoiceStats.collectionRate = aggregated.summary.totalRevenue > 0 ? Math.round(((aggregated.summary.totalRevenue - aggregated.invoiceStats.unpaidTotal) / aggregated.summary.totalRevenue) * 100) : 0;
        
        aggregated.revenueByProduct.sort((a, b) => b.total - a.total);
        if (aggregated.revenueByProduct.length > 20) aggregated.revenueByProduct = aggregated.revenueByProduct.slice(0, 20);

        return res.json(successResponse({
            ...aggregated,
            period: { from, to },
            paymentsReceived: aggregated.paymentsReceived
        }));

    } catch (error: any) {
        console.error('Finance Dashboard Error:', error);
        return res.status(500).json(errorResponse('FINANCE_DASHBOARD_ERROR', 'Failed to aggregate dashboard data: ' + error.message + '\n' + error.stack));
    }
};

export const getFinanceSummary = async (req: Request, res: Response) => {
  try {
    let { organization_id, from, to } = req.query;

    // Default Org ID from ENV if not provided
    if (!organization_id && process.env.ZOHO_ORG_IDS) {
        const ids = process.env.ZOHO_ORG_IDS.split(',');
        organization_id = ids[0].trim();
    }

    if (!organization_id) {
      return res.status(400).json(errorResponse('VALIDATION', 'organization_id is required'));
    }

    // Default Dates: First day of current month to Today
    if (!from || !to) {
        const now = new Date();
        const firstDay = new Date(now.getFullYear(), now.getMonth(), 1);
        
        if (!from) from = firstDay.toISOString().split('T')[0];
        if (!to) to = now.toISOString().split('T')[0];
    }
    
    const data = await getFinanceDataInternal(organization_id as string, from, to);
    return res.json(successResponse(data));

  } catch (error: any) {
    console.error('Zoho API Error:', error?.response?.data || error.message);
    return res.status(500).json(errorResponse('ZOHO_API_ERROR', 'Failed to fetch finance summary'));
  }
};

export const getBilletterieFinanceSummary = async (req: Request, res: Response) => {
  try {
    let { from, to } = req.query;

    // Billetterie activity is spread across orgs:
    // 1. Main Org (873088744): Account 7072 (Commissions)
    // 2. Eazy Voyage Org (910367975): Account 7070 (Commission sur Billet d'avion)
    const orgIds = ['873088744', '910367975'];

    // Default Dates
    if (!from || !to) {
        const now = new Date();
        const firstDay = new Date(now.getFullYear(), now.getMonth(), 1);
        if (!from) from = firstDay.toISOString().split('T')[0];
        if (!to) to = now.toISOString().split('T')[0];
    }

    console.log(`[Billetterie Finance] Fetching from orgs ${orgIds.join(', ')}, from=${from}, to=${to}`);

    const config = getZohoConfig();
    const token = await getAccessToken();
    const headers = { Authorization: `Zoho-oauthtoken ${token}` };

    let totalRevenue = 0;
    let totalExpenses = 0;
    let totalInvoiceCount = 0;
    let currency_code = 'XOF';

    for (const orgId of orgIds) {
        console.log(`[Billetterie Finance] Scanning Org ${orgId}...`);

        // Fetch all invoices for this org in date range (paginated)
        let invPage = 1;
        let invHasMore = true;
        while (invHasMore && invPage <= 10) {
            try {
                const resp = await axios.get(`${config.apiBase}/books/v3/invoices`, {
                    headers,
                    params: { organization_id: orgId, date_start: from, date_end: to, page: invPage, per_page: 200 },
                    timeout: 15000
                });
                const items: any[] = resp.data.invoices || [];
                for (const inv of items) {
                    if (inv.status !== 'void' && inv.status !== 'draft') {
                        totalRevenue += Number(inv.total || 0);
                        totalInvoiceCount++;
                        if (inv.currency_code && currency_code === 'XOF') currency_code = inv.currency_code;
                    }
                }
                invHasMore = resp.data.page_context?.has_more_page || false;
                console.log(`[Billetterie Finance] Org ${orgId} inv page ${invPage}: ${items.length} items`);
                invPage++;
            } catch (err: any) {
                console.warn(`[Billetterie Finance] Org ${orgId} invoices page ${invPage} failed:`, err.message);
                invHasMore = false;
            }
        }

        // Fetch expenses for this org
        try {
            let expPage = 1;
            let expHasMore = true;
            while (expHasMore && expPage <= 5) {
                const expResp = await axios.get(`${config.apiBase}/books/v3/expenses`, {
                    headers,
                    params: { organization_id: orgId, date_start: from, date_end: to, page: expPage, per_page: 200 },
                    timeout: 15000
                });
                const expItems: any[] = expResp.data.expenses || [];
                for (const exp of expItems) {
                    if (exp.status !== 'void') {
                        totalExpenses += Number(exp.total || 0);
                    }
                }
                expHasMore = expResp.data.page_context?.has_more_page || false;
                expPage++;
            }
        } catch (err: any) {
            console.warn(`[Billetterie Finance] Org ${orgId} expenses failed:`, err.message);
        }
    }

    console.log(`[Billetterie Finance] Done: revenue=${totalRevenue}, expenses=${totalExpenses}, invoices=${totalInvoiceCount}`);

    const revenue_total = totalRevenue;
    const expenses_total = totalExpenses;

    return res.json(successResponse({
        revenue_total,
        expenses_total,
        net_profit: revenue_total - expenses_total,
        invoice_count: totalInvoiceCount,
        currency_code,
        note: revenue_total > 0
            ? `Revenus agrégés sur ${totalInvoiceCount} factures (orgs Billetterie)`
            : 'Aucune facture billetterie trouvée sur la période'
    }));
  } catch (error: any) {
    console.error('Billetterie Finance Error:', error);
    return res.status(500).json(errorResponse('BILLETTERIE_FINANCE_ERROR', 'Failed to fetch billetterie finance data'));
  }
};
