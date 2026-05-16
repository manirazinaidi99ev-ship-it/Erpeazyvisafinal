import { Request, Response } from 'express';
import * as XLSX from 'xlsx';
import path from 'path';

export const getMarketingDashboard = async (req: Request, res: Response) => {
  try {
    const filePath = path.join(__dirname, '..', '..', '..', 'Marketing.xlsx');
    const workbook = XLSX.readFile(filePath);

    // 1. Campagne Meta Ads
    const adsSheet = workbook.Sheets['Campagne Meta ads'];
    const adsData = XLSX.utils.sheet_to_json(adsSheet, { header: 1 }) as any[][];
    
    // 2. Ventes
    const salesSheet = workbook.Sheets['Ventes'];
    const salesData = XLSX.utils.sheet_to_json(salesSheet, { header: 1 }) as any[][];

    // 3. Performances commerciales
    const perfSheet = workbook.Sheets['Performances commerciales'];
    const perfData = XLSX.utils.sheet_to_json(perfSheet, { header: 1 }) as any[][];

    // 4. Meet Organisation
    const meetSheet = workbook.Sheets['Meet Organisation'];
    const meetData = XLSX.utils.sheet_to_json(meetSheet, { header: 1 }) as any[][];

    // --- Processing Meta Ads Data ---
    // Start from index 2 (row 3) to skip headers
    let totalLeads = 0;
    let totalSpend = 0;
    const dailyAcquisition: any[] = [];

    for (let i = 2; i < adsData.length; i++) {
      const row = adsData[i];
      if (!row[0]) continue; // Skip empty rows

      const dateStr = typeof row[0] === 'number' ? XLSX.utils.format_cell({ v: row[0], t: 'd' }) : row[0];
      const leads = Number(row[1]) || 0;
      const cpl = Number(row[2]) || 0;
      const spend = Number(row[3]) || 0;

      if (leads > 0 || spend > 0) {
        totalLeads += leads;
        totalSpend += spend;
        dailyAcquisition.push({
          date: dateStr,
          leads,
          spend,
          cpl
        });
      }
    }

    // --- Processing Sales Data ---
    let totalRevenue = 0;
    let totalSales = 0;
    const salesByRep: Record<string, { revenue: number, count: number }> = {};

    for (let i = 2; i < salesData.length; i++) {
      const row = salesData[i];
      if (!row[0]) continue;

      const revenue = Number(row[5]) || 0;
      const rep = (row[3] || 'Inconnu').toString();

      totalRevenue += revenue;
      totalSales += 1;

      if (!salesByRep[rep]) salesByRep[rep] = { revenue: 0, count: 0 };
      salesByRep[rep].revenue += revenue;
      salesByRep[rep].count += 1;
    }

    // --- Processing Commercial Performance ---
    const commercialLeaderboard: any[] = [];
    for (let i = 2; i < perfData.length; i++) {
      const row = perfData[i];
      if (!row[1]) continue;

      commercialLeaderboard.push({
        name: row[1],
        leadsAssigned: Number(row[2]) || 0,
        leadsProcessed: Number(row[3]) || 0,
        qualified: Number(row[4]) || 0,
        notTarget: Number(row[5]) || 0,
        sales: Number(row[6]) || 0
      });
    }

    // --- Aggregated KPIs ---
    const avgCPL = totalLeads > 0 ? totalSpend / totalLeads : 0;
    const roas = totalSpend > 0 ? totalRevenue / totalSpend : 0;
    const roi = totalSpend > 0 ? ((totalRevenue - totalSpend) / totalSpend) * 100 : 0;
    const cac = totalSales > 0 ? totalSpend / totalSales : 0;

    res.json({
      success: true,
      data: {
        overview: {
          totalLeads,
          totalSpend,
          totalRevenue,
          totalSales,
          avgCPL,
          roas,
          roi,
          cac
        },
        acquisition: {
          daily: dailyAcquisition.slice(-30), // Last 30 entries
        },
        commercial: {
          leaderboard: commercialLeaderboard,
          byRep: salesByRep
        }
      }
    });
  } catch (error: any) {
    console.error('Marketing Dashboard Error:', error);
    res.status(500).json({ success: false, message: error.message });
  }
};
