import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { useAuth } from '../context/AuthContext';
import { Button } from '../components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../components/ui/select';
import { Label } from '../components/ui/label';
import { Checkbox } from '../components/ui/checkbox';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '../components/ui/dialog';
import { toast } from 'sonner';
import { 
  Upload, 
  FileText, 
  FileSpreadsheet, 
  File,
  Check,
  X,
  Loader2,
  ArrowUpRight,
  ArrowDownRight,
  Sparkles,
  AlertTriangle
} from 'lucide-react';

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;

const DocumentUpload = () => {
  const navigate = useNavigate();
  const { canCreate } = useAuth();
  const [clients, setClients] = useState([]);
  const [selectedClient, setSelectedClient] = useState('');
  const [file, setFile] = useState(null);
  const [isDragging, setIsDragging] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [extractedTransactions, setExtractedTransactions] = useState([]);
  const [selectedTransactions, setSelectedTransactions] = useState([]);
  const [submitting, setSubmitting] = useState(false);
  const [duplicates, setDuplicates] = useState([]);
  const [showDuplicateDialog, setShowDuplicateDialog] = useState(false);
  const [pendingTransactions, setPendingTransactions] = useState([]);

  useEffect(() => {
    fetchClients();
  }, []);

  const fetchClients = async () => {
    try {
      const response = await axios.get(`${API}/clients`);
      setClients(response.data);
    } catch (error) {
      console.error('Failed to fetch clients:', error);
    }
  };

  const handleDragOver = useCallback((e) => {
    e.preventDefault();
    setIsDragging(true);
  }, []);

  const handleDragLeave = useCallback((e) => {
    e.preventDefault();
    setIsDragging(false);
  }, []);

  const handleDrop = useCallback((e) => {
    e.preventDefault();
    setIsDragging(false);
    const droppedFile = e.dataTransfer.files[0];
    if (droppedFile) {
      setFile(droppedFile);
      setExtractedTransactions([]);
      setSelectedTransactions([]);
    }
  }, []);

  const handleFileChange = (e) => {
    const selectedFile = e.target.files[0];
    if (selectedFile) {
      setFile(selectedFile);
      setExtractedTransactions([]);
      setSelectedTransactions([]);
    }
  };

  const getFileIcon = (filename) => {
    if (!filename) return File;
    const ext = filename.split('.').pop().toLowerCase();
    if (ext === 'pdf') return FileText;
    if (['xlsx', 'xls', 'csv'].includes(ext)) return FileSpreadsheet;
    return File;
  };

  const handleExtract = async () => {
    if (!file) {
      toast.error('Please select a file');
      return;
    }

    setProcessing(true);
    const formData = new FormData();
    formData.append('file', file);

    try {
      const response = await axios.post(`${API}/ai/extract-transactions`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      
      const transactions = response.data.transactions || [];
      setExtractedTransactions(transactions);
      setSelectedTransactions(transactions.map((_, i) => i));
      
      if (transactions.length === 0) {
        toast.warning('No transactions found in the document');
      } else {
        toast.success(`Found ${transactions.length} transactions`);
      }
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Failed to extract transactions');
    } finally {
      setProcessing(false);
    }
  };

  const toggleTransaction = (index) => {
    setSelectedTransactions(prev => 
      prev.includes(index) 
        ? prev.filter(i => i !== index)
        : [...prev, index]
    );
  };

  const handleAddTransactions = async (skipDuplicateCheck = false) => {
    if (!selectedClient) {
      toast.error('Please select a client');
      return;
    }

    if (selectedTransactions.length === 0) {
      toast.error('Please select at least one transaction');
      return;
    }

    setSubmitting(true);
    const selectedTxns = skipDuplicateCheck ? pendingTransactions : selectedTransactions.map(i => extractedTransactions[i]);

    try {
      const formData = new FormData();
      formData.append('client_id', selectedClient);
      formData.append('transactions', JSON.stringify(selectedTxns));
      formData.append('skip_duplicate_check', skipDuplicateCheck);

      const response = await axios.post(`${API}/ai/bulk-add-transactions`, formData);
      
      if (response.data.has_duplicates && !skipDuplicateCheck) {
        setDuplicates(response.data.duplicates);
        setPendingTransactions(selectedTxns);
        setShowDuplicateDialog(true);
        toast.warning(`${response.data.count} added, ${response.data.duplicates.length} duplicates found`);
      } else {
        toast.success(`Added ${response.data.count} transactions`);
        navigate(`/clients/${selectedClient}`);
      }
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Failed to add transactions');
    } finally {
      setSubmitting(false);
    }
  };

  const handleAddDuplicates = async () => {
    setShowDuplicateDialog(false);
    setSubmitting(true);
    
    try {
      const formData = new FormData();
      formData.append('client_id', selectedClient);
      formData.append('transactions', JSON.stringify(duplicates));
      formData.append('skip_duplicate_check', 'true');

      const response = await axios.post(`${API}/ai/bulk-add-transactions`, formData);
      toast.success(`Added ${response.data.count} duplicate transactions`);
      navigate(`/clients/${selectedClient}`);
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Failed to add duplicates');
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

  if (!canCreate()) {
    return (
      <div className="flex items-center justify-center h-64">
        <Card className="border-slate-200 max-w-md">
          <CardContent className="p-8 text-center">
            <X className="w-12 h-12 text-rose-500 mx-auto mb-4" />
            <h3 className="font-heading text-lg text-slate-900 mb-2">Access Denied</h3>
            <p className="text-slate-500">You don't have permission to upload documents. Contact your admin.</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6" data-testid="document-upload-page">
      {/* Header */}
      <div>
        <h1 className="font-heading font-bold text-3xl text-slate-900 tracking-tight">AI Document Upload</h1>
        <p className="text-slate-500 mt-1">Upload PDF, Word, or Excel files to automatically extract transactions</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Upload Section */}
        <Card className="border-slate-200">
          <CardHeader>
            <CardTitle className="font-heading flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-indigo-600" />
              Upload Document
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {/* Dropzone */}
            <div
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onDrop={handleDrop}
              className={`border-2 border-dashed rounded-xl p-8 text-center transition-all duration-200 ${
                isDragging 
                  ? 'border-indigo-500 bg-indigo-50' 
                  : file 
                    ? 'border-emerald-300 bg-emerald-50' 
                    : 'border-slate-200 hover:border-indigo-300 hover:bg-slate-50'
              }`}
            >
              {file ? (
                <div className="flex items-center justify-center gap-3">
                  {(() => {
                    const FileIcon = getFileIcon(file.name);
                    return <FileIcon className="w-8 h-8 text-indigo-600" />;
                  })()}
                  <div className="text-left">
                    <p className="font-medium text-slate-900">{file.name}</p>
                    <p className="text-sm text-slate-500">{(file.size / 1024).toFixed(1)} KB</p>
                  </div>
                  <Button 
                    variant="ghost" 
                    size="icon"
                    onClick={() => {
                      setFile(null);
                      setExtractedTransactions([]);
                    }}
                    className="ml-2"
                  >
                    <X className="w-4 h-4" />
                  </Button>
                </div>
              ) : (
                <>
                  <Upload className="w-12 h-12 text-slate-300 mx-auto mb-4" />
                  <p className="text-slate-600 mb-2">Drag and drop your file here, or</p>
                  <label className="cursor-pointer">
                    <span className="text-indigo-600 hover:text-indigo-700 font-medium">browse files</span>
                    <input
                      type="file"
                      accept=".pdf,.docx,.xlsx,.xls,.csv,.txt"
                      onChange={handleFileChange}
                      className="hidden"
                      data-testid="file-input"
                    />
                  </label>
                  <p className="text-xs text-slate-400 mt-2">PDF, DOCX, XLSX, CSV supported</p>
                </>
              )}
            </div>

            {/* Extract Button */}
            <Button
              onClick={handleExtract}
              disabled={!file || processing}
              className="w-full bg-indigo-600 hover:bg-indigo-700"
              data-testid="extract-btn"
            >
              {processing ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  Extracting with AI...
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4 mr-2" />
                  Extract Transactions
                </>
              )}
            </Button>
          </CardContent>
        </Card>

        {/* Extracted Transactions */}
        <Card className="border-slate-200">
          <CardHeader>
            <CardTitle className="font-heading">Extracted Transactions</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {extractedTransactions.length > 0 ? (
              <>
                {/* Client Select */}
                <div className="space-y-2">
                  <Label>Select Client *</Label>
                  <Select value={selectedClient} onValueChange={setSelectedClient}>
                    <SelectTrigger data-testid="client-select">
                      <SelectValue placeholder="Choose a client" />
                    </SelectTrigger>
                    <SelectContent>
                      {clients.map(client => (
                        <SelectItem key={client.id} value={client.id}>
                          {client.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                {/* Transaction List */}
                <div className="max-h-[400px] overflow-y-auto space-y-2">
                  {extractedTransactions.map((txn, index) => (
                    <div
                      key={index}
                      className={`flex items-center gap-3 p-3 rounded-lg border transition-all ${
                        selectedTransactions.includes(index)
                          ? 'border-indigo-200 bg-indigo-50'
                          : 'border-slate-200 bg-white'
                      }`}
                      data-testid={`extracted-txn-${index}`}
                    >
                      <Checkbox
                        checked={selectedTransactions.includes(index)}
                        onCheckedChange={() => toggleTransaction(index)}
                      />
                      <div className={`w-8 h-8 rounded-full flex items-center justify-center ${
                        txn.type === 'credit' ? 'bg-emerald-100' : 'bg-rose-100'
                      }`}>
                        {txn.type === 'credit' ? (
                          <ArrowDownRight className="w-4 h-4 text-emerald-600" />
                        ) : (
                          <ArrowUpRight className="w-4 h-4 text-rose-500" />
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-slate-900 truncate">
                          {txn.description || (txn.type === 'credit' ? 'Credit' : 'Debit')}
                        </p>
                        {txn.date && (
                          <p className="text-xs text-slate-500">{txn.date}</p>
                        )}
                      </div>
                      <p className={`font-mono font-semibold ${
                        txn.type === 'credit' ? 'text-emerald-600' : 'text-rose-500'
                      }`}>
                        {txn.type === 'credit' ? '+' : '-'}{formatCurrency(txn.amount)}
                      </p>
                    </div>
                  ))}
                </div>

                {/* Add Button */}
                <Button
                  onClick={() => handleAddTransactions(false)}
                  disabled={!selectedClient || selectedTransactions.length === 0 || submitting}
                  className="w-full bg-emerald-600 hover:bg-emerald-700"
                  data-testid="add-transactions-btn"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                      Adding...
                    </>
                  ) : (
                    <>
                      <Check className="w-4 h-4 mr-2" />
                      Add {selectedTransactions.length} Transactions
                    </>
                  )}
                </Button>
              </>
            ) : (
              <div className="py-12 text-center">
                <FileText className="w-12 h-12 text-slate-300 mx-auto mb-4" />
                <p className="text-slate-500">
                  {file ? 'Click "Extract Transactions" to analyze' : 'Upload a document to get started'}
                </p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Duplicate Dialog */}
      <Dialog open={showDuplicateDialog} onOpenChange={setShowDuplicateDialog}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="font-heading flex items-center gap-2">
              <AlertTriangle className="w-5 h-5 text-amber-500" />
              Duplicate Transactions Found
            </DialogTitle>
          </DialogHeader>
          <div className="py-4">
            <p className="text-slate-600 mb-4">
              The following {duplicates.length} transaction(s) already exist. Do you want to add them anyway?
            </p>
            <div className="max-h-[300px] overflow-y-auto space-y-2">
              {duplicates.map((txn, index) => (
                <div
                  key={index}
                  className="flex items-center gap-3 p-3 rounded-lg border border-amber-200 bg-amber-50"
                >
                  <div className={`w-8 h-8 rounded-full flex items-center justify-center ${
                    txn.type === 'credit' ? 'bg-emerald-100' : 'bg-rose-100'
                  }`}>
                    {txn.type === 'credit' ? (
                      <ArrowDownRight className="w-4 h-4 text-emerald-600" />
                    ) : (
                      <ArrowUpRight className="w-4 h-4 text-rose-500" />
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-slate-900 truncate">
                      {txn.description || (txn.type === 'credit' ? 'Credit' : 'Debit')}
                    </p>
                    <p className="text-xs text-slate-500">
                      Existing: {txn.existing_date} | New: {txn.date}
                    </p>
                  </div>
                  <p className={`font-mono font-semibold ${
                    txn.type === 'credit' ? 'text-emerald-600' : 'text-rose-500'
                  }`}>
                    {formatCurrency(txn.amount)}
                  </p>
                </div>
              ))}
            </div>
          </div>
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setShowDuplicateDialog(false)}>
              Skip Duplicates
            </Button>
            <Button 
              onClick={handleAddDuplicates}
              className="bg-amber-600 hover:bg-amber-700"
            >
              Add Anyway ({duplicates.length})
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default DocumentUpload;
