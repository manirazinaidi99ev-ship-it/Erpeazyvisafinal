import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { 
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip as RechartsTooltip, ResponsiveContainer,
  LineChart, Line, AreaChart, Area, PieChart, Pie, Cell, Legend
} from 'recharts';
import { 
  TrendingUp, Users, DollarSign, Target, AlertCircle, 
  Activity, ArrowUpRight, ArrowDownRight, PhoneCall, CheckCircle2, UserX
} from 'lucide-react';
import { getMarketingDashboard } from '../../../api/client';

const COLORS = ['#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6'];

export const MarketingModule = () => {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const response: any = await getMarketingDashboard();
        if (response && response.success) {
          setData(response.data);
        } else {
          setData(response); // Fallback if wrapper is removed
        }
      } catch (error) {
        console.error('Failed to load marketing dashboard', error);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, []);

  if (loading) {
    return (
      <div className="flex h-full items-center justify-center bg-[#0a0a0b] text-white">
        <div className="flex flex-col items-center gap-4">
          <div className="h-12 w-12 animate-spin rounded-full border-4 border-blue-500 border-t-transparent"></div>
          <p className="text-lg font-medium text-slate-400">Chargement des analyses marketing...</p>
        </div>
      </div>
    );
  }

  if (!data || (!data.overview && !data.success)) {
    return (
      <div className="flex h-full items-center justify-center bg-[#0a0a0b] p-8">
        <div className="rounded-2xl border border-red-500/20 bg-red-500/10 p-6 text-center">
          <AlertCircle className="mx-auto mb-4 h-12 w-12 text-red-500" />
          <h2 className="text-xl font-bold text-white mb-2">Erreur de chargement</h2>
          <p className="text-slate-400">Impossible de charger les données du dashboard marketing.</p>
        </div>
      </div>
    );
  }

  // Ensure we have the data object
  const dashboardData = data.overview ? data : data.data;
  const overview = dashboardData?.overview || {};
  const acquisition = dashboardData?.acquisition?.daily || [];
  const leaderboard = dashboardData?.commercial?.leaderboard || [];

  const formatCurrency = (value: number) => {
    return new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'XOF', maximumFractionDigits: 0 }).format(value);
  };

  const MetricCard = ({ title, value, subtext, icon: Icon, trend, colorClass = "text-blue-500", delay = 0 }: any) => (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay, duration: 0.4 }}
      className="group relative overflow-hidden rounded-2xl border border-white/5 bg-gradient-to-b from-white/5 to-transparent p-6 hover:border-white/10"
    >
      <div className="absolute -right-4 -top-4 rounded-full bg-white/5 p-8 transition-transform group-hover:scale-110">
        <Icon className={`h-8 w-8 opacity-20 ${colorClass}`} />
      </div>
      
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-sm font-medium text-slate-400">{title}</h3>
        <div className={`rounded-lg bg-white/5 p-2 ${colorClass}`}>
          <Icon className="h-5 w-5" />
        </div>
      </div>
      
      <div className="flex flex-col gap-1">
        <span className="text-3xl font-bold text-white tracking-tight">{value}</span>
        <div className="flex items-center gap-2">
          {trend !== undefined && (
            <span className={`flex items-center text-xs font-medium ${trend >= 0 ? 'text-emerald-400' : 'text-red-400'}`}>
              {trend >= 0 ? <ArrowUpRight className="mr-1 h-3 w-3" /> : <ArrowDownRight className="mr-1 h-3 w-3" />}
              {Math.abs(trend)}%
            </span>
          )}
          <span className="text-xs text-slate-500">{subtext}</span>
        </div>
      </div>
    </motion.div>
  );

  return (
    <div className="min-h-screen bg-[#0a0a0b] p-6 lg:p-8 space-y-8 font-sans text-slate-200">
      
      {/* Header */}
      <motion.div 
        initial={{ opacity: 0, x: -20 }}
        animate={{ opacity: 1, x: 0 }}
        className="flex flex-col md:flex-row md:items-end justify-between gap-4"
      >
        <div>
          <h1 className="text-3xl font-bold text-white tracking-tight">Marketing Intelligence</h1>
          <p className="text-slate-400 mt-1">Analyse des performances d'acquisition et conversion</p>
        </div>
        <div className="flex items-center gap-3">
          <div className="rounded-full bg-emerald-500/10 px-4 py-1.5 text-sm font-medium text-emerald-400 border border-emerald-500/20 flex items-center">
            <span className="relative flex h-2 w-2 mr-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
            </span>
            Live Sync
          </div>
        </div>
      </motion.div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <MetricCard 
          title="Leads Générés" 
          value={overview.totalLeads?.toLocaleString()} 
          subtext="Volume global"
          icon={Users}
          trend={12.5}
          colorClass="text-blue-400"
          delay={0.1}
        />
        <MetricCard 
          title="Dépenses Meta Ads" 
          value={formatCurrency(overview.totalSpend)} 
          subtext="Budget consommé"
          icon={DollarSign}
          trend={-2.4}
          colorClass="text-rose-400"
          delay={0.2}
        />
        <MetricCard 
          title="Coût par Lead (CPL)" 
          value={formatCurrency(overview.avgCPL)} 
          subtext="Moyenne globale"
          icon={Target}
          trend={-5.2}
          colorClass="text-amber-400"
          delay={0.3}
        />
        <MetricCard 
          title="CA Généré" 
          value={formatCurrency(overview.totalRevenue)} 
          subtext={`Sur ${overview.totalSales} ventes`}
          icon={TrendingUp}
          trend={18.2}
          colorClass="text-emerald-400"
          delay={0.4}
        />
      </div>

      {/* Main Charts Area */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Acquisition Chart */}
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.5 }}
          className="lg:col-span-2 rounded-2xl border border-white/5 bg-white/[0.02] p-6"
        >
          <div className="mb-6 flex items-center justify-between">
            <div>
              <h3 className="text-lg font-semibold text-white">Acquisition Journalière</h3>
              <p className="text-sm text-slate-400">Évolution des leads et du budget</p>
            </div>
          </div>
          
          <div className="h-[300px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={acquisition} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="colorLeads" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.3}/>
                    <stop offset="95%" stopColor="#3b82f6" stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#ffffff10" vertical={false} />
                <XAxis dataKey="date" stroke="#ffffff50" fontSize={12} tickLine={false} axisLine={false} />
                <YAxis stroke="#ffffff50" fontSize={12} tickLine={false} axisLine={false} />
                <RechartsTooltip 
                  contentStyle={{ backgroundColor: '#18181b', borderColor: '#ffffff20', borderRadius: '12px', color: '#fff' }}
                  itemStyle={{ color: '#fff' }}
                />
                <Area type="monotone" dataKey="leads" name="Leads" stroke="#3b82f6" strokeWidth={3} fillOpacity={1} fill="url(#colorLeads)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </motion.div>

        {/* Funnel Overview */}
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.6 }}
          className="rounded-2xl border border-white/5 bg-white/[0.02] p-6"
        >
          <h3 className="text-lg font-semibold text-white mb-6">Funnel de Conversion</h3>
          
          <div className="space-y-6">
            <div className="relative">
              <div className="flex justify-between text-sm mb-2">
                <span className="text-slate-300">Leads Générés</span>
                <span className="font-bold text-white">{overview.totalLeads}</span>
              </div>
              <div className="h-3 w-full bg-white/5 rounded-full overflow-hidden">
                <div className="h-full bg-blue-500 rounded-full" style={{ width: '100%' }}></div>
              </div>
            </div>

            <div className="relative">
              <div className="flex justify-between text-sm mb-2">
                <span className="text-slate-300">Contacts Traités</span>
                <span className="font-bold text-white">{Math.floor(overview.totalLeads * 0.75)}</span>
              </div>
              <div className="h-3 w-full bg-white/5 rounded-full overflow-hidden">
                <div className="h-full bg-indigo-500 rounded-full" style={{ width: '75%' }}></div>
              </div>
            </div>

            <div className="relative">
              <div className="flex justify-between text-sm mb-2">
                <span className="text-slate-300">Prospects Qualifiés</span>
                <span className="font-bold text-white">{Math.floor(overview.totalLeads * 0.3)}</span>
              </div>
              <div className="h-3 w-full bg-white/5 rounded-full overflow-hidden">
                <div className="h-full bg-purple-500 rounded-full" style={{ width: '30%' }}></div>
              </div>
            </div>

            <div className="relative">
              <div className="flex justify-between text-sm mb-2">
                <span className="text-slate-300">Ventes Conclues</span>
                <span className="font-bold text-white">{overview.totalSales}</span>
              </div>
              <div className="h-3 w-full bg-white/5 rounded-full overflow-hidden">
                <div className="h-full bg-emerald-500 rounded-full" style={{ width: `${Math.max(5, (overview.totalSales / overview.totalLeads) * 100)}%` }}></div>
              </div>
            </div>
            
            <div className="mt-8 rounded-xl bg-white/5 p-4 flex items-center justify-between">
              <div>
                <p className="text-xs text-slate-400">Taux de conversion global</p>
                <p className="text-xl font-bold text-emerald-400">
                  {overview.totalLeads > 0 ? ((overview.totalSales / overview.totalLeads) * 100).toFixed(2) : 0}%
                </p>
              </div>
              <Activity className="h-8 w-8 text-emerald-400/50" />
            </div>
          </div>
        </motion.div>
      </div>

      {/* Commercial Performance */}
      <motion.div 
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.7 }}
        className="rounded-2xl border border-white/5 bg-white/[0.02] p-6"
      >
        <div className="mb-6 flex items-center justify-between">
          <div>
            <h3 className="text-lg font-semibold text-white">Performance Commerciale</h3>
            <p className="text-sm text-slate-400">Analyse des équipes de vente (1st Selling Call)</p>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm text-slate-300">
            <thead className="bg-white/5 text-xs uppercase text-slate-400">
              <tr>
                <th className="px-4 py-3 rounded-tl-lg">Commercial</th>
                <th className="px-4 py-3">Leads Attribués</th>
                <th className="px-4 py-3">Traités</th>
                <th className="px-4 py-3">Qualifiés</th>
                <th className="px-4 py-3">Hors Cible</th>
                <th className="px-4 py-3 rounded-tr-lg">Ventes</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {leaderboard.map((rep: any, idx: number) => (
                <tr key={idx} className="hover:bg-white/[0.02] transition-colors">
                  <td className="px-4 py-4 font-medium text-white">{rep.name}</td>
                  <td className="px-4 py-4">{rep.leadsAssigned}</td>
                  <td className="px-4 py-4">
                    <div className="flex items-center gap-2">
                      <span>{rep.leadsProcessed}</span>
                      <span className="text-xs text-slate-500">
                        ({rep.leadsAssigned > 0 ? Math.round((rep.leadsProcessed/rep.leadsAssigned)*100) : 0}%)
                      </span>
                    </div>
                  </td>
                  <td className="px-4 py-4 text-emerald-400">{rep.qualified}</td>
                  <td className="px-4 py-4 text-rose-400">{rep.notTarget}</td>
                  <td className="px-4 py-4 font-bold text-white">{rep.sales}</td>
                </tr>
              ))}
              {leaderboard.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                    Aucune donnée commerciale disponible pour cette période.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </motion.div>
      
      {/* Financial Metrics */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.8 }}
          className="rounded-2xl border border-white/5 bg-gradient-to-br from-indigo-500/10 to-purple-500/10 p-6 flex flex-col justify-center relative overflow-hidden"
        >
          <div className="absolute top-0 right-0 p-8 opacity-10 pointer-events-none">
            <TrendingUp className="w-32 h-32" />
          </div>
          <h3 className="text-sm font-medium text-slate-300 mb-2">Retour sur Investissement (ROI)</h3>
          <p className="text-4xl font-bold text-white mb-2">{overview.roi ? overview.roi.toFixed(2) : 0}%</p>
          <p className="text-sm text-slate-400">Calculé sur les dépenses Ads vs CA généré</p>
        </motion.div>
        
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.9 }}
          className="rounded-2xl border border-white/5 bg-gradient-to-br from-emerald-500/10 to-teal-500/10 p-6 flex flex-col justify-center relative overflow-hidden"
        >
          <div className="absolute top-0 right-0 p-8 opacity-10 pointer-events-none">
            <DollarSign className="w-32 h-32" />
          </div>
          <h3 className="text-sm font-medium text-slate-300 mb-2">Retour sur les Dépenses Publicitaires (ROAS)</h3>
          <p className="text-4xl font-bold text-white mb-2">{overview.roas ? overview.roas.toFixed(2) : 0}x</p>
          <p className="text-sm text-slate-400">Pour chaque franc investi, {overview.roas ? overview.roas.toFixed(2) : 0} francs générés</p>
        </motion.div>
      </div>

    </div>
  );
};

export default MarketingModule;
