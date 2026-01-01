import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import axios from 'axios';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import { Badge } from '../components/ui/badge';
import { 
  Users, 
  ArrowUpRight, 
  ArrowDownRight, 
  TrendingUp,
  Receipt,
  IndianRupee
} from 'lucide-react';

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;

const Dashboard = () => {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchDashboard();
  }, []);

  const fetchDashboard = async () => {
    try {
      const response = await axios.get(`${API}/dashboard`);
      setStats(response.data);
    } catch (error) {
      console.error('Failed to fetch dashboard:', error);
    } finally {
      setLoading(false);
    }
  };

  const formatCurrency = (amount) => {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 0
    }).format(amount || 0);
  };

  const formatDate = (dateString) => {
    return new Date(dateString).toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric'
    });
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-pulse-soft text-indigo-600 font-heading text-xl">Loading dashboard...</div>
      </div>
    );
  }

  return (
    <div className="space-y-8" data-testid="dashboard-page">
      {/* Header */}
      <div>
        <h1 className="font-heading font-bold text-3xl text-slate-900 tracking-tight">Dashboard</h1>
        <p className="text-slate-500 mt-1">Overview of your business transactions</p>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {/* Total Clients */}
        <Card className="border-slate-200 card-hover animate-fade-in stagger-1">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-slate-500">Total Clients</p>
                <p className="text-3xl font-bold font-heading text-slate-900 mt-1">
                  {stats?.total_clients || 0}
                </p>
              </div>
              <div className="w-12 h-12 rounded-xl bg-indigo-100 flex items-center justify-center">
                <Users className="w-6 h-6 text-indigo-600" />
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Total Credit */}
        <Card className="border-slate-200 card-hover animate-fade-in stagger-2">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-slate-500">Total Received</p>
                <p className="text-3xl font-bold font-mono text-emerald-600 mt-1">
                  {formatCurrency(stats?.total_credit)}
                </p>
              </div>
              <div className="w-12 h-12 rounded-xl bg-emerald-100 flex items-center justify-center">
                <ArrowDownRight className="w-6 h-6 text-emerald-600" />
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Total Debit */}
        <Card className="border-slate-200 card-hover animate-fade-in stagger-3">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-slate-500">Total Given</p>
                <p className="text-3xl font-bold font-mono text-rose-500 mt-1">
                  {formatCurrency(stats?.total_debit)}
                </p>
              </div>
              <div className="w-12 h-12 rounded-xl bg-rose-100 flex items-center justify-center">
                <ArrowUpRight className="w-6 h-6 text-rose-500" />
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Net Balance */}
        <Card className="border-slate-200 card-hover animate-fade-in stagger-4">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-slate-500">Net Balance</p>
                <p className={`text-3xl font-bold font-mono mt-1 ${
                  (stats?.net_balance || 0) >= 0 ? 'text-emerald-600' : 'text-rose-500'
                }`}>
                  {formatCurrency(stats?.net_balance)}
                </p>
              </div>
              <div className={`w-12 h-12 rounded-xl flex items-center justify-center ${
                (stats?.net_balance || 0) >= 0 ? 'bg-emerald-100' : 'bg-rose-100'
              }`}>
                <TrendingUp className={`w-6 h-6 ${
                  (stats?.net_balance || 0) >= 0 ? 'text-emerald-600' : 'text-rose-500'
                }`} />
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Recent Transactions */}
      <Card className="border-slate-200 animate-fade-in stagger-5">
        <CardHeader className="border-b border-slate-100">
          <div className="flex items-center justify-between">
            <CardTitle className="font-heading text-lg">Recent Transactions</CardTitle>
            <Link 
              to="/clients" 
              className="text-sm text-indigo-600 hover:text-indigo-700 font-medium"
              data-testid="view-all-clients"
            >
              View all clients →
            </Link>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          {stats?.recent_transactions?.length > 0 ? (
            <div className="divide-y divide-slate-100">
              {stats.recent_transactions.map((txn, index) => (
                <div 
                  key={txn.id} 
                  className="flex items-center justify-between p-4 transaction-row"
                  data-testid={`recent-transaction-${index}`}
                >
                  <div className="flex items-center gap-4">
                    <div className={`w-10 h-10 rounded-full flex items-center justify-center ${
                      txn.type === 'credit' ? 'bg-emerald-100' : 'bg-rose-100'
                    }`}>
                      {txn.type === 'credit' ? (
                        <ArrowDownRight className="w-5 h-5 text-emerald-600" />
                      ) : (
                        <ArrowUpRight className="w-5 h-5 text-rose-500" />
                      )}
                    </div>
                    <div>
                      <p className="font-medium text-slate-900">{txn.client_name}</p>
                      <p className="text-sm text-slate-500 truncate max-w-[200px]">
                        {txn.description || (txn.type === 'credit' ? 'Received' : 'Given')}
                      </p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className={`font-mono font-semibold ${
                      txn.type === 'credit' ? 'text-emerald-600' : 'text-rose-500'
                    }`}>
                      {txn.type === 'credit' ? '+' : '-'}{formatCurrency(txn.amount)}
                    </p>
                    <p className="text-xs text-slate-400 font-mono">{formatDate(txn.date)}</p>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="p-8 text-center">
              <Receipt className="w-12 h-12 text-slate-300 mx-auto mb-3" />
              <p className="text-slate-500">No transactions yet</p>
              <Link 
                to="/clients" 
                className="text-indigo-600 hover:text-indigo-700 text-sm font-medium"
              >
                Add your first client →
              </Link>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
};

export default Dashboard;
