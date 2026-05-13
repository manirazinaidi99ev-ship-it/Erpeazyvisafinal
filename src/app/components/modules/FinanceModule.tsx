import { useEffect, useState, useMemo } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '../ui/card';
import {
  TrendingUp,
  TrendingDown,
  AlertTriangle,
  Wallet,
  Calendar,
  Filter,
  ShoppingCart,
  BarChart2,
  CheckCircle,
  Clock,
  AlertCircle,
  Banknote,
  Percent,
  Receipt,
  ArrowUpRight,
  ArrowDownRight,
  Building2,
  Smartphone,
} from 'lucide-react';
import { getFinanceDashboard } from '../../../api/client';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Legend,
  RadialBarChart,
  RadialBar,
} from 'recharts';
import { DateRangePicker } from '../ui/date-range-picker';
import { DateRange } from 'react-day-picker';

// ─── Color palette ──────────────────────────────────────────────────────────
const BRAND = {
  emerald: '#10b981',
  blue: '#3b82f6',
  amber: '#f59e0b',
  red: '#ef4444',
  violet: '#8b5cf6',
  pink: '#ec4899',
  cyan: '#06b6d4',
  orange: '#f97316',
  teal: '#14b8a6',
  indigo: '#6366f1',
  lime: '#84cc16',
  rose: '#f43f5e',
};

const REVENUE_COLORS = [
  BRAND.emerald, BRAND.blue, BRAND.violet, BRAND.amber, BRAND.cyan, BRAND.pink,
];
const EXPENSE_COLORS = [
  BRAND.red, BRAND.orange, BRAND.amber, BRAND.pink, BRAND.violet,
  BRAND.indigo, BRAND.cyan, BRAND.teal, BRAND.rose, BRAND.blue, BRAND.lime, '#94a3b8',
];

// ─── Helpers ─────────────────────────────────────────────────────────────────
const formatCurrency = (value: number, currency = 'XOF') =>
  new Intl.NumberFormat('fr-FR', {
    style: 'currency',
    currency,
    maximumFractionDigits: 0,
  }).format(value ?? 0);

const formatCompact = (value: number) => {
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(1)}M`;
  if (value >= 1_000) return `${(value / 1_000).toFixed(0)}k`;
  return String(Math.round(value));
};

// ─── KPI Card ─────────────────────────────────────────────────────────────────
interface KpiCardProps {
  label: string;
  value: string;
  sub?: string;
  icon: React.ElementType;
  accent: string;
  bg: string;
  trend?: number; // positive = green arrow, negative = red
}

function KpiCard({ label, value, sub, icon: Icon, accent, bg, trend }: KpiCardProps) {
  return (
    <Card className="hover:shadow-lg transition-all duration-200 border-0 shadow-sm">
      <CardContent className="p-5">
        <div className="flex items-start justify-between">
          <div className="flex-1 min-w-0">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1">{label}</p>
            <p className="text-2xl font-bold text-slate-800 truncate">{value}</p>
            {sub && <p className="text-xs text-slate-400 mt-1">{sub}</p>}
            {trend !== undefined && (
              <div className={`flex items-center gap-1 mt-2 text-xs font-semibold ${trend >= 0 ? 'text-emerald-600' : 'text-red-500'}`}>
                {trend >= 0 ? <ArrowUpRight className="w-3 h-3" /> : <ArrowDownRight className="w-3 h-3" />}
                {Math.abs(trend)}%
              </div>
            )}
          </div>
          <div className={`${bg} p-3 rounded-xl ml-3 flex-shrink-0`}>
            <Icon className={`w-6 h-6 ${accent}`} />
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

// ─── Section Title ────────────────────────────────────────────────────────────
function SectionTitle({ icon: Icon, label, color = 'text-slate-700' }: { icon: React.ElementType; label: string; color?: string }) {
  return (
    <div className={`flex items-center gap-2 text-base font-bold ${color}`}>
      <Icon className="w-5 h-5" />
      {label}
    </div>
  );
}

// ─── Custom Tooltip ───────────────────────────────────────────────────────────
const CustomTooltip = ({ active, payload, label, currency = 'XOF' }: any) => {
  if (active && payload?.length) {
    return (
      <div className="bg-white border border-slate-100 shadow-xl rounded-xl p-3 text-sm">
        <p className="font-semibold text-slate-700 mb-1">{label}</p>
        {payload.map((p: any, i: number) => (
          <p key={i} style={{ color: p.color }} className="font-medium">
            {formatCurrency(p.value, currency)}
          </p>
        ))}
      </div>
    );
  }
  return null;
};

// ─── Main Component ───────────────────────────────────────────────────────────
export function FinanceModule() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<any>(null);
  const [selectedOrg, setSelectedOrg] = useState('all');

  const [dateRange, setDateRange] = useState<DateRange | undefined>(() => {
    const now = new Date();
    return {
      from: new Date(now.getFullYear(), now.getMonth(), 1),
      to: now,
    };
  });

  const currency = data?.currency || 'XOF';

  useEffect(() => {
    const fetchData = async () => {
      try {
        setLoading(true);
        const formatLocalDate = (d: Date) => {
          const year = d.getFullYear();
          const month = String(d.getMonth() + 1).padStart(2, '0');
          const day = String(d.getDate()).padStart(2, '0');
          return `${year}-${month}-${day}`;
        };
        const from = dateRange?.from ? formatLocalDate(dateRange.from) : undefined;
        const to = dateRange?.to ? formatLocalDate(dateRange.to) : undefined;
        if (!from || !to) { setLoading(false); return; }

        const result = await getFinanceDashboard({ organization_id: selectedOrg, from, to });
        setData(result);
        setError(null);
      } catch (err) {
        console.error('Finance API Error', err);
        setError('Données indisponibles — Vérifiez la connexion Zoho');
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, [selectedOrg, dateRange]);

  // ── Derived data ────────────────────────────────────────────────────────────
  const revenueChartData = useMemo(() => {
    if (!data?.summary?.revenueByService) return [];
    return Object.entries(data.summary.revenueByService)
      .map(([name, value]) => ({ name: name.replace(/ \(7\d+\)$/, ''), fullName: name, value: value as number }))
      .filter(d => d.value > 0)
      .sort((a, b) => b.value - a.value);
  }, [data]);

  const chargesChartData = useMemo(() => {
    if (!data?.summary?.chargesByNature) return [];
    return Object.entries(data.summary.chargesByNature)
      .map(([name, value]) => ({ name: name.replace(/ \(\d[^)]+\)$/, ''), fullName: name, value: value as number }))
      .filter(d => d.value > 0)
      .sort((a, b) => b.value - a.value);
  }, [data]);

  const cashChartData = useMemo(() => {
    if (!data?.liquidity?.cashAccounts) return [];
    return (data.liquidity.cashAccounts as any[])
      .filter(a => a.balance > 0)
      .sort((a, b) => b.balance - a.balance);
  }, [data]);

  const productData = useMemo(() => {
    if (!data?.revenueByProduct || data.revenueByProduct.length === 0) return [];
    return data.revenueByProduct.map((item: any) => ({
      name: item.name.length > 32 ? item.name.substring(0, 30) + '…' : item.name,
      fullName: item.name,
      total: item.total,
      quantity: item.quantity,
    }));
  }, [data]);

  const invoiceStats = data?.invoiceStats;
  const summary = data?.summary;
  const liquidity = data?.liquidity;

  // ── Radial collection rate ──────────────────────────────────────────────────
  const collectionRateData = [
    { name: 'Taux', value: invoiceStats?.collectionRate ?? 0, fill: BRAND.emerald },
  ];

  if (loading && !data) {
    return (
      <div className="p-8 flex flex-col items-center justify-center min-h-[500px] gap-4">
        <div className="animate-spin rounded-full h-14 w-14 border-4 border-blue-100 border-t-blue-600" />
        <p className="text-slate-400 text-sm font-medium">Chargement du tableau de bord finance…</p>
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6 bg-gradient-to-br from-slate-50 to-blue-50/30 min-h-screen">

      {/* ── Header ─────────────────────────────────────────────────────────── */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold text-slate-800 tracking-tight">
            Tableau de Bord Finance
          </h1>
          <div className="flex items-center gap-3 mt-1 flex-wrap">
            <p className="text-slate-400 text-sm flex items-center gap-2">
              <Calendar className="w-4 h-4" />
              Plan comptable Zoho Books · SYSCOHADA · Données en temps réel
            </p>
            {data?.orgActivity && (
              <p className="text-emerald-600 font-medium text-sm flex items-center gap-1.5 bg-emerald-50 px-2.5 py-0.5 rounded-full border border-emerald-100 shadow-sm">
                <CheckCircle className="w-3.5 h-3.5" />
                {data.orgActivity.activeOrgs} organisation{data.orgActivity.activeOrgs !== 1 ? 's' : ''} active{data.orgActivity.activeOrgs !== 1 ? 's' : ''} sur {data.orgActivity.totalOrgs}
              </p>
            )}
          </div>
        </div>
        <div className="flex items-center gap-3 flex-wrap">
          <DateRangePicker date={dateRange} setDate={setDateRange} />
          <select
            value={selectedOrg}
            onChange={e => setSelectedOrg(e.target.value)}
            className="px-4 py-2 border border-slate-200 rounded-xl bg-white shadow-sm text-sm focus:ring-2 focus:ring-blue-500 outline-none font-medium"
          >
            <option value="all">Toutes les organisations (Global)</option>
            <option value="873088744">Eazy Visa — Principal</option>
            <option value="910367975">Eazy Voyage (Billetterie)</option>
            <option value="854518157">Filiale Sénégal</option>
            <option value="909065006">Eazy Visa — Autre</option>
          </select>
        </div>
      </div>

      {/* ── Error Banner ───────────────────────────────────────────────────── */}
      {error && (
        <div className="flex items-center gap-3 bg-red-50 border border-red-200 text-red-700 rounded-xl p-4">
          <AlertCircle className="w-5 h-5 flex-shrink-0" />
          <p className="text-sm font-medium">{error}</p>
        </div>
      )}
      
      {/* ── Warnings ──────────────────────────────────────────────────────── */}
      {data?.errors && data.errors.length > 0 && (
        <div className="flex items-center gap-3 bg-amber-50 border border-amber-200 text-amber-800 rounded-xl p-4 mb-4">
          <AlertTriangle className="w-5 h-5 flex-shrink-0" />
          <div className="text-sm font-medium">
            <p>Certaines données peuvent être incomplètes :</p>
            <ul className="list-disc list-inside mt-1">
              {data.errors.map((err: string, i: number) => (
                <li key={i}>{err}</li>
              ))}
            </ul>
          </div>
        </div>
      )}

      {data?.orgActivity?.activeOrgs === 0 ? (
        <div className="flex flex-col items-center justify-center p-12 bg-white rounded-2xl shadow-sm border border-slate-200 text-center my-8">
          <div className="bg-slate-50 p-5 rounded-full mb-4 ring-8 ring-slate-50/50">
            <Filter className="w-12 h-12 text-slate-400" />
          </div>
          <h2 className="text-2xl font-bold text-slate-800">Aucune donnée disponible</h2>
          <p className="text-slate-500 mt-2 max-w-md mx-auto">
            Aucune transaction financière n'a été enregistrée pour la période sélectionnée dans {data.orgActivity.totalOrgs > 1 ? 'les organisations sélectionnées.' : "l'organisation sélectionnée."} 
            <br/><br/>
            Élargissez la plage de dates pour consulter d'autres périodes.
          </p>
        </div>
      ) : (
      <>
      {/* ── KPI Row 1: Financials ───────────────────────────────────────────── */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        <KpiCard
          label="Chiffre d'Affaires"
          value={formatCompact(summary?.totalRevenue ?? 0)}
          sub={formatCurrency(summary?.totalRevenue ?? 0, currency)}
          icon={TrendingUp}
          accent="text-emerald-600"
          bg="bg-emerald-50"
        />
        <KpiCard
          label="CA Réel (Encaissé)"
          value={formatCompact(data?.paymentsReceived ?? 0)}
          sub={formatCurrency(data?.paymentsReceived ?? 0, currency)}
          icon={Banknote}
          accent="text-emerald-600"
          bg="bg-emerald-50"
        />
        <KpiCard
          label="Charges Totales"
          value={formatCompact(summary?.totalCharges ?? 0)}
          sub={`${summary?.margeCharges ?? 0}% du CA`}
          icon={TrendingDown}
          accent="text-red-500"
          bg="bg-red-50"
        />
        <KpiCard
          label="Résultat Net"
          value={formatCompact(summary?.netProfit ?? 0)}
          sub={`Marge nette: ${summary?.margeNette ?? 0}%`}
          icon={summary?.netProfit >= 0 ? ArrowUpRight : ArrowDownRight}
          accent={summary?.netProfit >= 0 ? 'text-blue-600' : 'text-red-600'}
          bg={summary?.netProfit >= 0 ? 'bg-blue-50' : 'bg-red-50'}
        />
        <KpiCard
          label="Trésorerie Globale"
          value={formatCompact(liquidity?.totalCash ?? 0)}
          sub={formatCurrency(liquidity?.totalCash ?? 0, currency)}
          icon={Wallet}
          accent="text-indigo-600"
          bg="bg-indigo-50"
        />
      </div>

      {/* ── KPI Row 2: Factures & Recouvrement ──────────────────────────────── */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard
          label="Factures Émises"
          value={String(invoiceStats?.total ?? 0)}
          sub={`${invoiceStats?.paid ?? 0} payées`}
          icon={Receipt}
          accent="text-sky-600"
          bg="bg-sky-50"
        />
        <KpiCard
          label="Créances Impayées"
          value={formatCompact(invoiceStats?.unpaidTotal ?? 0)}
          sub={`${invoiceStats?.unpaid ?? 0} factures en attente`}
          icon={Clock}
          accent="text-amber-600"
          bg="bg-amber-50"
        />
        <KpiCard
          label="Créances en Retard"
          value={formatCompact(invoiceStats?.overdueTotal ?? 0)}
          sub="Soldes échus non payés"
          icon={AlertTriangle}
          accent="text-red-600"
          bg="bg-red-50"
        />
        <KpiCard
          label="Taux de Recouvrement"
          value={`${invoiceStats?.collectionRate ?? 0}%`}
          sub="Encaissements / Facturation"
          icon={Percent}
          accent="text-emerald-600"
          bg="bg-emerald-50"
          trend={invoiceStats?.collectionRate >= 80 ? 1 : -1}
        />
      </div>

      {/* ── Main Charts Row ─────────────────────────────────────────────────── */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">

        {/* Revenue by Service (Plan Comptable 7xxx) */}
        <Card className="shadow-sm border-0">
          <CardHeader className="pb-3">
            <SectionTitle icon={BarChart2} label="CA par Service (Plan Comptable)" color="text-emerald-700" />
            <p className="text-xs text-slate-400 mt-1">7010 Livres · 7060 Prestations · 7061 Langue · 7062 Accompagnement · 7070 Billetterie · 7080 Divers</p>
          </CardHeader>
          <CardContent>
            {revenueChartData.length === 0 ? (
              <div className="h-[280px] flex items-center justify-center text-slate-300 flex-col gap-2">
                <BarChart2 className="w-10 h-10 opacity-30" />
                <p className="text-sm">Aucune donnée de vente disponible</p>
              </div>
            ) : (
              <div className="h-[280px]">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={revenueChartData}
                      cx="50%"
                      cy="50%"
                      innerRadius={65}
                      outerRadius={105}
                      paddingAngle={3}
                      dataKey="value"
                    >
                      {revenueChartData.map((_, i) => (
                        <Cell key={i} fill={REVENUE_COLORS[i % REVENUE_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip
                      formatter={(v: any) => formatCurrency(Number(v), currency)}
                      contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 10px 25px -5px rgba(0,0,0,0.1)' }}
                    />
                    <Legend
                      formatter={(v: string) => (
                        <span className="text-xs text-slate-600">{v}</span>
                      )}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            )}

            {/* Breakdown Table */}
            {revenueChartData.length > 0 && (
              <div className="mt-2 space-y-2">
                {revenueChartData.map((item, i) => (
                  <div key={i} className="flex items-center justify-between text-sm">
                    <div className="flex items-center gap-2">
                      <span className="w-3 h-3 rounded-full flex-shrink-0" style={{ background: REVENUE_COLORS[i % REVENUE_COLORS.length] }} />
                      <span className="text-slate-600 truncate max-w-[180px]">{item.name}</span>
                    </div>
                    <div className="text-right">
                      <span className="font-semibold text-slate-800">{formatCompact(item.value)}</span>
                      <span className="text-xs text-slate-400 ml-1">
                        ({summary?.totalRevenue > 0 ? Math.round((item.value / summary.totalRevenue) * 100) : 0}%)
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Charges by Nature (Plan Comptable 6xxx) */}
        <Card className="shadow-sm border-0">
          <CardHeader className="pb-3">
            <SectionTitle icon={Filter} label="Structure des Charges (Plan Comptable)" color="text-amber-700" />
            <p className="text-xs text-slate-400 mt-1">4220 Salaires · 62200 Loyer · 60xx Achats · 6310 Banque · 6270 Pub…</p>
          </CardHeader>
          <CardContent>
            {chargesChartData.length === 0 ? (
              <div className="h-[280px] flex items-center justify-center text-slate-300 flex-col gap-2">
                <Filter className="w-10 h-10 opacity-30" />
                <p className="text-sm">Aucune charge enregistrée</p>
              </div>
            ) : (
              <div className="h-[280px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={chargesChartData}
                    layout="vertical"
                    margin={{ top: 0, right: 70, left: 10, bottom: 0 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#f1f5f9" />
                    <XAxis type="number" hide />
                    <YAxis
                      dataKey="name"
                      type="category"
                      width={165}
                      tick={{ fontSize: 10, fill: '#64748b' }}
                      stroke="#e2e8f0"
                    />
                    <Tooltip
                      content={<CustomTooltip currency={currency} />}
                    />
                    <Bar dataKey="value" radius={[0, 6, 6, 0]} barSize={16}
                      label={{ position: 'right', formatter: (v: number) => formatCompact(v), fontSize: 10, fill: '#64748b' }}>
                      {chargesChartData.map((_, i) => (
                        <Cell key={i} fill={EXPENSE_COLORS[i % EXPENSE_COLORS.length]} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* ── Second Row ──────────────────────────────────────────────────────── */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

        {/* Disponibilités (Cash accounts) */}
        <Card className="shadow-sm border-0">
          <CardHeader className="pb-3">
            <SectionTitle icon={Wallet} label="Disponibilités" color="text-indigo-700" />
            <p className="text-xs text-slate-400 mt-1">WAVE · Orange Money · Caisse · CMS · CBAO · BIS · WISE</p>
          </CardHeader>
          <CardContent className="space-y-3">
            {/* Mobile Money Summary */}
            {(liquidity?.cashMobile > 0 || liquidity?.cashBanque > 0 || liquidity?.cashCaisse > 0) && (
              <div className="grid grid-cols-3 gap-2 mb-3">
                <div className="bg-purple-50 rounded-lg p-2 text-center">
                  <Smartphone className="w-4 h-4 text-purple-500 mx-auto mb-1" />
                  <p className="text-xs text-slate-500">Mobile</p>
                  <p className="text-sm font-bold text-slate-800">{formatCompact(liquidity?.cashMobile ?? 0)}</p>
                </div>
                <div className="bg-blue-50 rounded-lg p-2 text-center">
                  <Building2 className="w-4 h-4 text-blue-500 mx-auto mb-1" />
                  <p className="text-xs text-slate-500">Banque</p>
                  <p className="text-sm font-bold text-slate-800">{formatCompact(liquidity?.cashBanque ?? 0)}</p>
                </div>
                <div className="bg-green-50 rounded-lg p-2 text-center">
                  <Banknote className="w-4 h-4 text-green-500 mx-auto mb-1" />
                  <p className="text-xs text-slate-500">Caisse</p>
                  <p className="text-sm font-bold text-slate-800">{formatCompact(liquidity?.cashCaisse ?? 0)}</p>
                </div>
              </div>
            )}

            {/* Individual accounts */}
            {cashChartData.length === 0 ? (
              <p className="text-sm text-slate-400 text-center py-6">Aucun compte bancaire trouvé</p>
            ) : (
              cashChartData.map((acc: any, i: number) => {
                const typeColors: Record<string, string> = {
                  mobile: 'bg-purple-500',
                  banque: 'bg-blue-500',
                  caisse: 'bg-green-500',
                };
                const pct = liquidity?.totalCash > 0 ? (acc.balance / liquidity.totalCash) * 100 : 0;
                return (
                  <div key={i} className="flex items-center gap-3 p-3 bg-slate-50 rounded-xl hover:bg-slate-100 transition-colors">
                    <div className={`w-2.5 h-10 rounded-full ${typeColors[acc.type] || 'bg-indigo-400'}`} />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold text-slate-700">{acc.name}</p>
                      <div className="flex items-center gap-1 mt-1">
                        <div className="flex-1 bg-slate-200 h-1.5 rounded-full overflow-hidden">
                          <div
                            className={`h-full rounded-full ${typeColors[acc.type] || 'bg-indigo-400'}`}
                            style={{ width: `${Math.min(pct, 100)}%` }}
                          />
                        </div>
                        <span className="text-xs text-slate-400 ml-1">{Math.round(pct)}%</span>
                      </div>
                    </div>
                    <p className="text-sm font-bold text-slate-800 text-right">{formatCompact(acc.balance)}</p>
                  </div>
                );
              })
            )}

            <div className="border-t border-slate-200 pt-3 flex justify-between items-center">
              <span className="text-sm font-semibold text-slate-600">Total Disponibilités</span>
              <span className="text-base font-extrabold text-indigo-700">{formatCurrency(liquidity?.totalCash ?? 0, currency)}</span>
            </div>
          </CardContent>
        </Card>

        {/* Revenue by Product */}
        <Card className="shadow-sm border-0 lg:col-span-2">
          <CardHeader className="pb-3 flex flex-row items-center justify-between">
            <div>
              <SectionTitle icon={ShoppingCart} label="CA par Produit / Service Vendu" color="text-blue-700" />
              <p className="text-xs text-slate-400 mt-1">Extrait des lignes de factures Zoho Books</p>
            </div>
            {data?.revenueByProduct?.length > 0 && (
              <span className="text-xs text-slate-400 bg-slate-100 px-2 py-1 rounded-full">
                Top {data.revenueByProduct.length}
              </span>
            )}
          </CardHeader>
          <CardContent>
            {productData.length === 0 ? (
              <div className="h-[280px] flex flex-col items-center justify-center text-slate-300 gap-3">
                <ShoppingCart className="w-10 h-10 opacity-30" />
                <p className="text-sm text-slate-400">Aucune donnée produit disponible pour cette période</p>
                <p className="text-xs text-slate-300">Les données sont extraites des lignes de factures Zoho Books</p>
              </div>
            ) : (
              <div className="h-[280px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={productData} layout="vertical" margin={{ top: 0, right: 80, left: 10, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#f1f5f9" />
                    <XAxis type="number" hide />
                    <YAxis
                      dataKey="name"
                      type="category"
                      width={170}
                      tick={{ fontSize: 10, fill: '#64748b' }}
                      stroke="#e2e8f0"
                    />
                    <Tooltip
                      formatter={(v: any, _: any, props: any) => [
                        formatCurrency(Number(v), currency),
                        `Qté: ${props.payload?.quantity ?? 0}`,
                      ]}
                      labelFormatter={(l: string) => {
                        const item = productData.find((d: any) => d.name === l);
                        return item?.fullName || l;
                      }}
                      contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 10px 25px -5px rgba(0,0,0,0.1)' }}
                    />
                    <Bar dataKey="total" radius={[0, 6, 6, 0]} barSize={16}
                      label={{ position: 'right', formatter: (v: number) => formatCompact(v), fontSize: 10, fill: '#64748b' }}>
                      {productData.map((_: any, i: number) => (
                        <Cell key={i} fill={REVENUE_COLORS[i % REVENUE_COLORS.length]} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* ── Alerts & Aging Row ───────────────────────────────────────────────── */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

        {/* Financial Health Alerts */}
        <Card className="shadow-sm border-0">
          <CardHeader className="bg-gradient-to-r from-red-50 to-orange-50 rounded-t-xl pb-3">
            <SectionTitle icon={AlertTriangle} label="Alertes Financières" color="text-red-700" />
          </CardHeader>
          <CardContent className="p-0">
            <div className="divide-y divide-slate-100">

              {/* Net Profit Alert */}
              {summary?.netProfit !== undefined && (
                <div className="p-4 flex gap-3 items-start">
                  <div className={summary.netProfit >= 0 ? 'text-emerald-500' : 'text-red-500'}>
                    {summary.netProfit >= 0
                      ? <CheckCircle className="w-5 h-5" />
                      : <AlertTriangle className="w-5 h-5" />}
                  </div>
                  <div>
                    <p className="text-sm font-bold text-slate-800">
                      {summary.netProfit >= 0 ? 'Résultat Bénéficiaire' : 'Résultat Déficitaire'}
                    </p>
                    <p className="text-xs text-slate-500">
                      {formatCurrency(summary.netProfit, currency)} · Marge {summary.margeNette}%
                    </p>
                  </div>
                </div>
              )}

              {/* Low Cash Alert */}
              {liquidity?.totalCash !== undefined && summary?.totalCharges !== undefined && (
                <div className="p-4 flex gap-3 items-start">
                  <div className={liquidity.totalCash >= summary.totalCharges * 0.5 ? 'text-emerald-500' : 'text-amber-500'}>
                    {liquidity.totalCash >= summary.totalCharges * 0.5
                      ? <CheckCircle className="w-5 h-5" />
                      : <AlertCircle className="w-5 h-5" />}
                  </div>
                  <div>
                    <p className="text-sm font-bold text-slate-800">Couverture Trésorerie</p>
                    <p className="text-xs text-slate-500">
                      {liquidity.totalCash >= summary.totalCharges * 0.5
                        ? 'Trésorerie suffisante (> 15j de charges)'
                        : 'Attention : Trésorerie < 15j de charges'}
                    </p>
                  </div>
                </div>
              )}

              {/* Overdue Alert */}
              {invoiceStats?.overdueTotal > 0 && (
                <div className="p-4 flex gap-3 items-start">
                  <div className="text-red-500">
                    <Clock className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="text-sm font-bold text-slate-800">Créances en Retard</p>
                    <p className="text-xs text-slate-500">
                      {formatCurrency(invoiceStats.overdueTotal, currency)} à recouvrer en urgence
                    </p>
                  </div>
                </div>
              )}

              {/* Collection Rate */}
              {invoiceStats?.collectionRate !== undefined && (
                <div className="p-4 flex gap-3 items-start">
                  <div className={invoiceStats.collectionRate >= 80 ? 'text-emerald-500' : 'text-amber-500'}>
                    {invoiceStats.collectionRate >= 80
                      ? <CheckCircle className="w-5 h-5" />
                      : <AlertCircle className="w-5 h-5" />}
                  </div>
                  <div>
                    <p className="text-sm font-bold text-slate-800">Taux de Recouvrement</p>
                    <p className="text-xs text-slate-500">
                      {invoiceStats.collectionRate}% encaissé
                      {invoiceStats.collectionRate >= 80 ? ' — Bon niveau' : ' — À améliorer (objectif: 80%)'}
                    </p>
                  </div>
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Creances Aging */}
        <Card className="shadow-sm border-0">
          <CardHeader className="pb-3">
            <SectionTitle icon={Clock} label="Ancienneté Créances Clients" color="text-sky-700" />
          </CardHeader>
          <CardContent className="space-y-3">
            {data?.agingReceivables?.length > 0 ? (
              data.agingReceivables.map((bucket: any, i: number) => {
                const total = data.agingReceivables.reduce((s: number, b: any) => s + (b.amount || 0), 0);
                const pct = total > 0 ? (bucket.amount / total) * 100 : 0;
                const colors = ['bg-emerald-500', 'bg-amber-400', 'bg-orange-500', 'bg-red-500'];
                return (
                  <div key={i}>
                    <div className="flex justify-between text-sm mb-1">
                      <span className="text-slate-600 font-medium">{bucket.range_name} jours</span>
                      <span className="font-bold text-slate-800">{formatCompact(bucket.amount || 0)}</span>
                    </div>
                    <div className="w-full bg-slate-100 h-2 rounded-full overflow-hidden">
                      <div className={`${colors[i % colors.length]} h-full rounded-full transition-all`} style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })
            ) : (
              <p className="text-sm text-slate-400 text-center py-6">Aucune créance en cours</p>
            )}
          </CardContent>
        </Card>

        {/* Dettes Aging */}
        <Card className="shadow-sm border-0">
          <CardHeader className="pb-3">
            <SectionTitle icon={Receipt} label="Ancienneté Dettes Fournisseurs" color="text-amber-700" />
          </CardHeader>
          <CardContent className="space-y-3">
            {data?.agingPayables?.length > 0 ? (
              data.agingPayables.map((bucket: any, i: number) => {
                const total = data.agingPayables.reduce((s: number, b: any) => s + (b.amount || 0), 0);
                const pct = total > 0 ? (bucket.amount / total) * 100 : 0;
                const colors = ['bg-blue-500', 'bg-indigo-400', 'bg-violet-500', 'bg-red-500'];
                return (
                  <div key={i}>
                    <div className="flex justify-between text-sm mb-1">
                      <span className="text-slate-600 font-medium">{bucket.range_name} jours</span>
                      <span className="font-bold text-slate-800">{formatCompact(bucket.amount || 0)}</span>
                    </div>
                    <div className="w-full bg-slate-100 h-2 rounded-full overflow-hidden">
                      <div className={`${colors[i % colors.length]} h-full rounded-full transition-all`} style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })
            ) : (
              <p className="text-sm text-slate-400 text-center py-6">Aucune dette fournisseur en cours</p>
            )}
          </CardContent>
        </Card>
      </div>

      {/* ── Footer: Period & Refresh ────────────────────────────────────────── */}
      <div className="flex items-center justify-between text-xs text-slate-400 pt-2 border-t border-slate-200">
        <span>
          Période analysée : {data?.period?.from} → {data?.period?.to}
        </span>
        <span>
          Plan comptable Zoho Books · SYSCOHADA Révisé · {new Date().toLocaleDateString('fr-FR')}
        </span>
      </div>
      </>
      )}
    </div>
  );
}
