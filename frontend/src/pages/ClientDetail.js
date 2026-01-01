import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import axios from 'axios';
import { useAuth } from '../context/AuthContext';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '../components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../components/ui/select';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from '../components/ui/alert-dialog';
import { toast } from 'sonner';
import { 
  ArrowLeft, 
  Plus, 
  ArrowUpRight, 
  ArrowDownRight,
  Phone,
  Mail,
  MapPin,
  Building2,
  Pencil,
  Trash2,
  Receipt,
  Download,
  Calendar
} from 'lucide-react';

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;

const ClientDetail = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { canCreate, canEdit, canDelete } = useAuth();
  
  const [client, setClient] = useState(null);
  const [transactions, setTransactions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [txnDialogOpen, setTxnDialogOpen] = useState(false);
  const [editDialogOpen, setEditDialogOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  
  const [txnForm, setTxnForm] = useState({
    type: 'credit',
    amount: '',
    description: '',
    date: new Date().toISOString().split('T')[0]
  });
  
  const [editForm, setEditForm] = useState({
    name: '',
    phone: '',
    email: '',
    business_name: '',
    address: '',
    notes: ''
  });

  useEffect(() => {
    fetchClient();
    fetchTransactions();
  }, [id]);

  const fetchClient = async () => {
    try {
      const response = await axios.get(`${API}/clients/${id}`);
      setClient(response.data);
      setEditForm({
        name: response.data.name || '',
        phone: response.data.phone || '',
        email: response.data.email || '',
        business_name: response.data.business_name || '',
        address: response.data.address || '',
        notes: response.data.notes || ''
      });
    } catch (error) {
      toast.error('Client not found');
      navigate('/clients');
    }
  };

  const fetchTransactions = async () => {
    try {
      const response = await axios.get(`${API}/transactions`, { params: { client_id: id } });
      // Sort by date ascending for running balance calculation
      const sorted = response.data.sort((a, b) => new Date(a.date) - new Date(b.date));
      setTransactions(sorted);
    } catch (error) {
      console.error('Failed to fetch transactions:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleAddTransaction = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    
    try {
      await axios.post(`${API}/transactions`, {
        client_id: id,
        type: txnForm.type,
        amount: parseFloat(txnForm.amount),
        description: txnForm.description,
        date: txnForm.date
      });
      toast.success('Transaction added');
      setTxnDialogOpen(false);
      setTxnForm({ type: 'credit', amount: '', description: '', date: new Date().toISOString().split('T')[0] });
      fetchClient();
      fetchTransactions();
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Failed to add transaction');
    } finally {
      setSubmitting(false);
    }
  };

  const handleUpdateClient = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    
    try {
      await axios.put(`${API}/clients/${id}`, editForm);
      toast.success('Client updated');
      setEditDialogOpen(false);
      fetchClient();
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Failed to update client');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteClient = async () => {
    try {
      await axios.delete(`${API}/clients/${id}`);
      toast.success('Client deleted');
      navigate('/clients');
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Failed to delete client');
    }
  };

  const handleDeleteTransaction = async (txnId) => {
    try {
      await axios.delete(`${API}/transactions/${txnId}`);
      toast.success('Transaction deleted');
      fetchClient();
      fetchTransactions();
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Failed to delete transaction');
    }
  };

  const formatCurrency = (amount) => {
    return new Intl.NumberFormat('en-IN', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    }).format(Math.abs(amount || 0));
  };

  const formatDate = (dateString) => {
    return new Date(dateString).toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'short'
    });
  };

  const formatFullDate = (dateString) => {
    return new Date(dateString).toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'long',
      year: 'numeric'
    });
  };

  // Calculate running balance for each transaction
  const getTransactionsWithBalance = () => {
    let runningBalance = 0;
    return transactions.map(txn => {
      if (txn.type === 'credit') {
        runningBalance += txn.amount;
      } else {
        runningBalance -= txn.amount;
      }
      return { ...txn, runningBalance };
    });
  };

  // Group transactions by date
  const groupByDate = (txns) => {
    const grouped = {};
    txns.forEach(txn => {
      const dateKey = txn.date.split('T')[0];
      if (!grouped[dateKey]) {
        grouped[dateKey] = [];
      }
      grouped[dateKey].push(txn);
    });
    return grouped;
  };

  const transactionsWithBalance = getTransactionsWithBalance();
  const groupedTransactions = groupByDate(transactionsWithBalance);
  const sortedDates = Object.keys(groupedTransactions).sort((a, b) => new Date(b) - new Date(a));

  // Get date range
  const getDateRange = () => {
    if (transactions.length === 0) return 'No transactions';
    const dates = transactions.map(t => new Date(t.date));
    const minDate = new Date(Math.min(...dates));
    const maxDate = new Date(Math.max(...dates));
    return `${minDate.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })} - ${maxDate.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}`;
  };

  if (loading || !client) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-pulse-soft text-indigo-600 font-heading text-xl">Loading...</div>
      </div>
    );
  }

  return (
    <div className="space-y-6" data-testid="client-detail-page">
      {/* Header */}
      <div className="flex items-center gap-4">
        <Button 
          variant="ghost" 
          onClick={() => navigate('/clients')}
          className="p-2"
          data-testid="back-btn"
        >
          <ArrowLeft className="w-5 h-5" />
        </Button>
        <div className="flex-1">
          <h1 className="font-heading font-bold text-3xl text-slate-900 tracking-tight">{client.name} Statement</h1>
          {client.phone && (
            <p className="text-slate-500 flex items-center gap-1 mt-1">
              <Phone className="w-4 h-4" />
              {client.phone}
            </p>
          )}
        </div>
        <div className="flex items-center gap-2">
          {canEdit() && (
            <Dialog open={editDialogOpen} onOpenChange={setEditDialogOpen}>
              <DialogTrigger asChild>
                <Button variant="outline" data-testid="edit-client-btn">
                  <Pencil className="w-4 h-4 mr-2" />
                  Edit
                </Button>
              </DialogTrigger>
              <DialogContent className="sm:max-w-md">
                <DialogHeader>
                  <DialogTitle className="font-heading">Edit Client</DialogTitle>
                </DialogHeader>
                <form onSubmit={handleUpdateClient} className="space-y-4 mt-4">
                  <div className="space-y-2">
                    <Label>Name *</Label>
                    <Input
                      value={editForm.name}
                      onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                      required
                      data-testid="edit-client-name"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label>Phone</Label>
                      <Input
                        value={editForm.phone}
                        onChange={(e) => setEditForm({ ...editForm, phone: e.target.value })}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>Email</Label>
                      <Input
                        type="email"
                        value={editForm.email}
                        onChange={(e) => setEditForm({ ...editForm, email: e.target.value })}
                      />
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label>Business Name</Label>
                    <Input
                      value={editForm.business_name}
                      onChange={(e) => setEditForm({ ...editForm, business_name: e.target.value })}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Address</Label>
                    <Input
                      value={editForm.address}
                      onChange={(e) => setEditForm({ ...editForm, address: e.target.value })}
                    />
                  </div>
                  <Button type="submit" className="w-full bg-indigo-600 hover:bg-indigo-700" disabled={submitting}>
                    {submitting ? 'Saving...' : 'Save Changes'}
                  </Button>
                </form>
              </DialogContent>
            </Dialog>
          )}
          
          {canDelete() && (
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button variant="destructive" data-testid="delete-client-btn">
                  <Trash2 className="w-4 h-4 mr-2" />
                  Delete
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Delete Client?</AlertDialogTitle>
                  <AlertDialogDescription>
                    This will permanently delete {client.name} and all their transactions. This action cannot be undone.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Cancel</AlertDialogCancel>
                  <AlertDialogAction onClick={handleDeleteClient} className="bg-red-600 hover:bg-red-700">
                    Delete
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          )}
        </div>
      </div>

      {/* Statement Header Card */}
      <Card className="border-slate-200 bg-gradient-to-r from-indigo-50 to-slate-50">
        <CardContent className="p-6">
          <div className="flex items-center gap-2 text-slate-600 mb-4">
            <Calendar className="w-4 h-4" />
            <span className="text-sm">{getDateRange()}</span>
          </div>
          
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="bg-white rounded-lg p-4 shadow-sm">
              <p className="text-xs text-slate-500 mb-1">Opening Balance</p>
              <p className="font-mono font-bold text-slate-900">₹0.00</p>
            </div>
            <div className="bg-white rounded-lg p-4 shadow-sm">
              <p className="text-xs text-rose-600 mb-1">Total Debit(-)</p>
              <p className="font-mono font-bold text-rose-600">₹{formatCurrency(client.total_debit)}</p>
            </div>
            <div className="bg-white rounded-lg p-4 shadow-sm">
              <p className="text-xs text-emerald-600 mb-1">Total Credit(+)</p>
              <p className="font-mono font-bold text-emerald-600">₹{formatCurrency(client.total_credit)}</p>
            </div>
            <div className="bg-white rounded-lg p-4 shadow-sm">
              <p className="text-xs text-slate-500 mb-1">Net Balance</p>
              <p className={`font-mono font-bold ${client.balance >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
                ₹{formatCurrency(client.balance)} {client.balance >= 0 ? 'Cr' : 'Dr'}
              </p>
              <p className="text-xs text-slate-400 mt-1">
                ({client.balance >= 0 ? `${client.name} will get` : `${client.name} will give`})
              </p>
            </div>
          </div>
          
          <div className="mt-4 flex items-center justify-between">
            <p className="text-sm text-slate-600">
              <span className="font-medium">No. of Entries:</span> {transactions.length}
            </p>
            {canCreate() && (
              <Dialog open={txnDialogOpen} onOpenChange={setTxnDialogOpen}>
                <DialogTrigger asChild>
                  <Button className="bg-indigo-600 hover:bg-indigo-700" data-testid="add-transaction-btn">
                    <Plus className="w-4 h-4 mr-2" />
                    Add Entry
                  </Button>
                </DialogTrigger>
                <DialogContent className="sm:max-w-md">
                  <DialogHeader>
                    <DialogTitle className="font-heading">Add Transaction</DialogTitle>
                  </DialogHeader>
                  <form onSubmit={handleAddTransaction} className="space-y-4 mt-4">
                    <div className="space-y-2">
                      <Label>Type *</Label>
                      <Select value={txnForm.type} onValueChange={(v) => setTxnForm({ ...txnForm, type: v })}>
                        <SelectTrigger data-testid="txn-type-select">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="credit">
                            <span className="flex items-center gap-2 text-emerald-600">
                              <ArrowDownRight className="w-4 h-4" />
                              Credit (+)
                            </span>
                          </SelectItem>
                          <SelectItem value="debit">
                            <span className="flex items-center gap-2 text-rose-500">
                              <ArrowUpRight className="w-4 h-4" />
                              Debit (-)
                            </span>
                          </SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-2">
                      <Label>Amount *</Label>
                      <Input
                        type="number"
                        step="0.01"
                        min="0"
                        value={txnForm.amount}
                        onChange={(e) => setTxnForm({ ...txnForm, amount: e.target.value })}
                        required
                        placeholder="0.00"
                        data-testid="txn-amount-input"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>Details</Label>
                      <Input
                        value={txnForm.description}
                        onChange={(e) => setTxnForm({ ...txnForm, description: e.target.value })}
                        placeholder="binance, gpay, cash..."
                        data-testid="txn-description-input"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>Date</Label>
                      <Input
                        type="date"
                        value={txnForm.date}
                        onChange={(e) => setTxnForm({ ...txnForm, date: e.target.value })}
                        data-testid="txn-date-input"
                      />
                    </div>
                    <Button type="submit" className="w-full bg-indigo-600 hover:bg-indigo-700" disabled={submitting} data-testid="save-transaction-btn">
                      {submitting ? 'Adding...' : 'Add Transaction'}
                    </Button>
                  </form>
                </DialogContent>
              </Dialog>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Transaction Table */}
      <Card className="border-slate-200">
        <CardContent className="p-0">
          {transactions.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-slate-50 border-b border-slate-200">
                  <tr>
                    <th className="text-left p-4 text-sm font-semibold text-slate-600">Date</th>
                    <th className="text-left p-4 text-sm font-semibold text-slate-600">Details</th>
                    <th className="text-right p-4 text-sm font-semibold text-rose-600">Debit(-)</th>
                    <th className="text-right p-4 text-sm font-semibold text-emerald-600">Credit(+)</th>
                    <th className="text-right p-4 text-sm font-semibold text-slate-600">Balance</th>
                    {canDelete() && <th className="p-4 w-10"></th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {sortedDates.map(dateKey => (
                    groupedTransactions[dateKey].map((txn, idx) => (
                      <tr key={txn.id} className="hover:bg-slate-50 transition-colors">
                        <td className="p-4 text-sm text-slate-600 font-mono">
                          {formatDate(txn.date)}
                        </td>
                        <td className="p-4 text-sm text-slate-900">
                          {txn.description || '-'}
                        </td>
                        <td className="p-4 text-sm text-right font-mono text-rose-600">
                          {txn.type === 'debit' ? formatCurrency(txn.amount) : ''}
                        </td>
                        <td className="p-4 text-sm text-right font-mono text-emerald-600">
                          {txn.type === 'credit' ? formatCurrency(txn.amount) : ''}
                        </td>
                        <td className="p-4 text-sm text-right font-mono font-medium">
                          <span className={txn.runningBalance >= 0 ? 'text-emerald-600' : 'text-rose-600'}>
                            {formatCurrency(txn.runningBalance)} {txn.runningBalance >= 0 ? 'Cr' : 'Dr'}
                          </span>
                        </td>
                        {canDelete() && (
                          <td className="p-4">
                            <AlertDialog>
                              <AlertDialogTrigger asChild>
                                <Button variant="ghost" size="icon" className="h-8 w-8 text-slate-400 hover:text-red-500">
                                  <Trash2 className="w-4 h-4" />
                                </Button>
                              </AlertDialogTrigger>
                              <AlertDialogContent>
                                <AlertDialogHeader>
                                  <AlertDialogTitle>Delete Transaction?</AlertDialogTitle>
                                  <AlertDialogDescription>
                                    This will permanently delete this transaction and update the balance.
                                  </AlertDialogDescription>
                                </AlertDialogHeader>
                                <AlertDialogFooter>
                                  <AlertDialogCancel>Cancel</AlertDialogCancel>
                                  <AlertDialogAction 
                                    onClick={() => handleDeleteTransaction(txn.id)}
                                    className="bg-red-600 hover:bg-red-700"
                                  >
                                    Delete
                                  </AlertDialogAction>
                                </AlertDialogFooter>
                              </AlertDialogContent>
                            </AlertDialog>
                          </td>
                        )}
                      </tr>
                    ))
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="p-12 text-center">
              <Receipt className="w-16 h-16 text-slate-300 mx-auto mb-4" />
              <h3 className="font-heading text-lg text-slate-900 mb-2">No transactions yet</h3>
              <p className="text-slate-500 mb-4">Start by adding your first transaction entry</p>
              {canCreate() && (
                <Button 
                  onClick={() => setTxnDialogOpen(true)}
                  className="bg-indigo-600 hover:bg-indigo-700"
                >
                  <Plus className="w-4 h-4 mr-2" />
                  Add Entry
                </Button>
              )}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
};

export default ClientDetail;
