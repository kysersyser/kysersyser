import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import axios from 'axios';
import { useAuth } from '../context/AuthContext';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import { Card, CardContent } from '../components/ui/card';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '../components/ui/dialog';
import { toast } from 'sonner';
import { 
  Plus, 
  Search, 
  User, 
  Phone, 
  Mail, 
  Building2,
  ChevronRight,
  ArrowUpRight,
  ArrowDownRight
} from 'lucide-react';

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;

const Clients = () => {
  const { canCreate } = useAuth();
  const [clients, setClients] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [formData, setFormData] = useState({
    name: '',
    phone: '',
    email: '',
    business_name: '',
    address: '',
    notes: ''
  });
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    fetchClients();
  }, [search]);

  const fetchClients = async () => {
    try {
      const params = search ? { search } : {};
      const response = await axios.get(`${API}/clients`, { params });
      setClients(response.data);
    } catch (error) {
      toast.error('Failed to fetch clients');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    
    try {
      await axios.post(`${API}/clients`, formData);
      toast.success('Client added successfully');
      setDialogOpen(false);
      setFormData({ name: '', phone: '', email: '', business_name: '', address: '', notes: '' });
      fetchClients();
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Failed to add client');
    } finally {
      setSubmitting(false);
    }
  };

  const formatCurrency = (amount) => {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 0
    }).format(amount || 0);
  };

  return (
    <div className="space-y-6" data-testid="clients-page">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="font-heading font-bold text-3xl text-slate-900 tracking-tight">Clients</h1>
          <p className="text-slate-500 mt-1">Manage your client ledgers</p>
        </div>
        
        {canCreate() && (
          <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
            <DialogTrigger asChild>
              <Button className="bg-indigo-600 hover:bg-indigo-700" data-testid="add-client-btn">
                <Plus className="w-4 h-4 mr-2" />
                Add Client
              </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-md">
              <DialogHeader>
                <DialogTitle className="font-heading">Add New Client</DialogTitle>
              </DialogHeader>
              <form onSubmit={handleSubmit} className="space-y-4 mt-4">
                <div className="space-y-2">
                  <Label htmlFor="name">Name *</Label>
                  <Input
                    id="name"
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    required
                    placeholder="Client name"
                    data-testid="client-name-input"
                  />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="phone">Phone</Label>
                    <Input
                      id="phone"
                      value={formData.phone}
                      onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                      placeholder="+91 9876543210"
                      data-testid="client-phone-input"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="email">Email</Label>
                    <Input
                      id="email"
                      type="email"
                      value={formData.email}
                      onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                      placeholder="client@example.com"
                      data-testid="client-email-input"
                    />
                  </div>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="business">Business Name</Label>
                  <Input
                    id="business"
                    value={formData.business_name}
                    onChange={(e) => setFormData({ ...formData, business_name: e.target.value })}
                    placeholder="Business/Company name"
                    data-testid="client-business-input"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="address">Address</Label>
                  <Input
                    id="address"
                    value={formData.address}
                    onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                    placeholder="Full address"
                    data-testid="client-address-input"
                  />
                </div>
                <Button 
                  type="submit" 
                  className="w-full bg-indigo-600 hover:bg-indigo-700"
                  disabled={submitting}
                  data-testid="save-client-btn"
                >
                  {submitting ? 'Adding...' : 'Add Client'}
                </Button>
              </form>
            </DialogContent>
          </Dialog>
        )}
      </div>

      {/* Search */}
      <div className="relative max-w-md">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
        <Input
          placeholder="Search by name, phone or business..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="pl-10"
          data-testid="client-search"
        />
      </div>

      {/* Client List */}
      {loading ? (
        <div className="flex items-center justify-center h-64">
          <div className="animate-pulse-soft text-indigo-600 font-heading text-xl">Loading clients...</div>
        </div>
      ) : clients.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {clients.map((client, index) => (
            <Link 
              key={client.id} 
              to={`/clients/${client.id}`}
              className="block animate-fade-in"
              style={{ animationDelay: `${index * 0.05}s` }}
              data-testid={`client-card-${index}`}
            >
              <Card className="border-slate-200 card-hover h-full">
                <CardContent className="p-5">
                  <div className="flex items-start justify-between mb-4">
                    <div className="flex items-center gap-3">
                      <div className="w-12 h-12 rounded-full bg-indigo-100 flex items-center justify-center">
                        <span className="font-heading font-bold text-lg text-indigo-600">
                          {client.name.charAt(0).toUpperCase()}
                        </span>
                      </div>
                      <div>
                        <h3 className="font-heading font-semibold text-slate-900">{client.name}</h3>
                        {client.business_name && (
                          <p className="text-sm text-slate-500 flex items-center gap-1">
                            <Building2 className="w-3 h-3" />
                            {client.business_name}
                          </p>
                        )}
                      </div>
                    </div>
                    <ChevronRight className="w-5 h-5 text-slate-400" />
                  </div>
                  
                  {/* Contact Info */}
                  <div className="space-y-1 mb-4 text-sm text-slate-500">
                    {client.phone && (
                      <p className="flex items-center gap-2">
                        <Phone className="w-3 h-3" />
                        {client.phone}
                      </p>
                    )}
                    {client.email && (
                      <p className="flex items-center gap-2 truncate">
                        <Mail className="w-3 h-3" />
                        {client.email}
                      </p>
                    )}
                  </div>

                  {/* Balance */}
                  <div className="pt-4 border-t border-slate-100">
                    <div className="flex items-center justify-between">
                      <span className="text-sm text-slate-500">Net Balance</span>
                      <span className={`font-mono font-bold text-lg ${
                        client.balance >= 0 ? 'text-emerald-600' : 'text-rose-500'
                      }`}>
                        {formatCurrency(client.balance)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between mt-2 text-xs">
                      <span className="flex items-center gap-1 text-emerald-600">
                        <ArrowDownRight className="w-3 h-3" />
                        {formatCurrency(client.total_credit)}
                      </span>
                      <span className="flex items-center gap-1 text-rose-500">
                        <ArrowUpRight className="w-3 h-3" />
                        {formatCurrency(client.total_debit)}
                      </span>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>
      ) : (
        <Card className="border-slate-200">
          <CardContent className="p-12 text-center">
            <User className="w-16 h-16 text-slate-300 mx-auto mb-4" />
            <h3 className="font-heading text-lg text-slate-900 mb-2">No clients found</h3>
            <p className="text-slate-500 mb-4">
              {search ? 'Try a different search term' : 'Get started by adding your first client'}
            </p>
            {canCreate() && !search && (
              <Button 
                onClick={() => setDialogOpen(true)}
                className="bg-indigo-600 hover:bg-indigo-700"
              >
                <Plus className="w-4 h-4 mr-2" />
                Add Client
              </Button>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
};

export default Clients;
