import { useState, useEffect } from 'react';
import axios from 'axios';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import { 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer,
  Legend
} from 'recharts';
import { 
  TrendingUp,
  Calendar,
  Users
} from 'lucide-react';

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;

const Reports = () => {
  const [reportData, setReportData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  useEffect(() => {
    fetchReports();
  }, [startDate, endDate]);

  const fetchReports = async () => {
    try {
      const params = {};
      if (startDate) params.start_date = startDate;
      if (endDate) params.end_date = endDate;
      
      const response = await axios.get(`${API}/reports/summary`, { params });
      setReportData(response.data);
    } catch (error) {
      console.error('Failed to fetch reports:', error);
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

  const chartData = reportData?.daily_summary?.slice(0, 14).reverse() || [];

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-pulse-soft text-indigo-600 font-heading text-xl">Loading reports...</div>
      </div>
    );
  }

  return (
    <div className="space-y-6" data-testid="reports-page">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="font-heading font-bold text-3xl text-slate-900 tracking-tight">Reports</h1>
          <p className="text-slate-500 mt-1">Analytics and summaries of your transactions</p>
        </div>
        
        {/* Date Filters */}
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2">
            <Label className="text-sm whitespace-nowrap">From</Label>
            <Input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="w-auto"
              data-testid="start-date"
            />
          </div>
          <div className="flex items-center gap-2">
            <Label className="text-sm whitespace-nowrap">To</Label>
            <Input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="w-auto"
              data-testid="end-date"
            />
          </div>
        </div>
      </div>

      {/* Chart */}
      <Card className="border-slate-200">
        <CardHeader>
          <CardTitle className="font-heading flex items-center gap-2">
            <TrendingUp className="w-5 h-5 text-indigo-600" />
            Daily Transaction Summary
          </CardTitle>
        </CardHeader>
        <CardContent>
          {chartData.length > 0 ? (
            <ResponsiveContainer width="100%" height={350}>
              <BarChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis 
                  dataKey="date" 
                  tick={{ fontSize: 12 }}
                  tickFormatter={(value) => {
                    const date = new Date(value);
                    return date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
                  }}
                />
                <YAxis 
                  tick={{ fontSize: 12 }}
                  tickFormatter={(value) => `₹${(value / 1000).toFixed(0)}k`}
                />
                <Tooltip 
                  formatter={(value) => formatCurrency(value)}
                  labelFormatter={(label) => new Date(label).toLocaleDateString('en-IN', { 
                    day: 'numeric', 
                    month: 'long', 
                    year: 'numeric' 
                  })}
                />
                <Legend />
                <Bar dataKey="credit" name="Received" fill="#10B981" radius={[4, 4, 0, 0]} />
                <Bar dataKey="debit" name="Given" fill="#F43F5E" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <div className="h-[350px] flex items-center justify-center">
              <div className="text-center">
                <Calendar className="w-12 h-12 text-slate-300 mx-auto mb-4" />
                <p className="text-slate-500">No transaction data for the selected period</p>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Top Clients */}
      <Card className="border-slate-200">
        <CardHeader>
          <CardTitle className="font-heading flex items-center gap-2">
            <Users className="w-5 h-5 text-indigo-600" />
            Top Clients by Balance
          </CardTitle>
        </CardHeader>
        <CardContent>
          {reportData?.top_clients?.length > 0 ? (
            <div className="space-y-3">
              {reportData.top_clients.map((client, index) => (
                <div 
                  key={client.id}
                  className="flex items-center justify-between p-4 rounded-lg bg-slate-50"
                  data-testid={`top-client-${index}`}
                >
                  <div className="flex items-center gap-4">
                    <div className="w-8 h-8 rounded-full bg-indigo-100 flex items-center justify-center font-heading font-bold text-indigo-600">
                      {index + 1}
                    </div>
                    <div>
                      <p className="font-medium text-slate-900">{client.name}</p>
                      {client.business_name && (
                        <p className="text-sm text-slate-500">{client.business_name}</p>
                      )}
                    </div>
                  </div>
                  <div className="text-right">
                    <p className={`font-mono font-bold ${
                      client.balance >= 0 ? 'text-emerald-600' : 'text-rose-500'
                    }`}>
                      {formatCurrency(client.balance)}
                    </p>
                    <p className="text-xs text-slate-500">
                      {formatCurrency(client.total_credit)} received
                    </p>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="py-12 text-center">
              <Users className="w-12 h-12 text-slate-300 mx-auto mb-4" />
              <p className="text-slate-500">No client data available</p>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
};

export default Reports;
