import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { useAuth } from '../context/AuthContext';
import { Button } from '../components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../components/ui/select';
import { Label } from '../components/ui/label';
import { Checkbox } from '../components/ui/checkbox';
import { Input } from '../components/ui/input';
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
  Pencil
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
  const [rawText, setRawText] = useState('');
  const [showRawText, setShowRawText] = useState(false);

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
      setRawText('');
    }
  }, []);

  const handleFileChange = (e) => {
    const selectedFile = e.target.files[0];
    if (selectedFile) {
      setFile(selectedFile);
      setExtractedTransactions([]);
      setSelectedTransactions([]);
      setRawText('');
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
      setRawText(response.data.raw_text || '');
      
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

  // Toggle transaction type (credit <-> debit)
  const toggleType = (index) => {
    setExtractedTransactions(prev => 
      prev.map((txn, i) => 
        i === index 
          ? { ...txn, type: txn.type === 'credit' ? 'debit' : 'credit' }
          : txn
      )
    );
  };

  // Update transaction amount
  const updateAmount = (index, amount) => {
    setExtractedTransactions(prev => 
      prev.map((txn, i) => 
        i === index 
          ? { ...txn, amount: parseFloat(amount) || 0 }
          : txn
      )
    );
  };

  // Update transaction description
  const updateDescription = (index, description) => {
    setExtractedTransactions(prev => 
      prev.map((txn, i) => 
        i === index 
          ? { ...txn, description }
          : txn
      )
    );
  };

  const handleAddTransactions = async () => {
    if (!selectedClient) {
      toast.error('Please select a client');
      return;
    }

    if (selectedTransactions.length === 0) {
      toast.error('Please select at least one transaction');
      return;
    }

    setSubmitting(true);
    const selectedTxns = selectedTransactions.map(i => extractedTransactions[i]);

    try {
      const formData = new FormData();
      formData.append('client_id', selectedClient);
      formData.append('transactions', JSON.stringify(selectedTxns));

      const response = await axios.post(`${API}/ai/bulk-add-transactions`, formData);
      
      if (response.data.skipped > 0) {
        toast.success(`Added ${response.data.added} new, skipped ${response.data.skipped} duplicates`);
      } else {
        toast.success(`Added ${response.data.added} transactions`);
      }
      navigate(`/clients/${selectedClient}`);
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Failed to add transactions');
    } finally {
      setSubmitting(false);
    }
  };

  const formatCurrency = (amount) => {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 2
    }).format(amount || 0);
  };

  // Calculate totals for selected transactions
  const selectedTxns = selectedTransactions.map(i => extractedTransactions[i]).filter(Boolean);
  const totalCredit = selectedTxns.filter(t => t.type === 'credit').reduce((sum, t) => sum + (parseFloat(t.amount) || 0), 0);
  const totalDebit = selectedTxns.filter(t => t.type === 'debit').reduce((sum, t) => sum + (parseFloat(t.amount) || 0), 0);
  const creditCount = selectedTxns.filter(t => t.type === 'credit').length;
  const debitCount = selectedTxns.filter(t => t.type === 'debit').length;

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
                      setRawText('');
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

            {/* Raw Text Preview */}
            {rawText && (
              <div className="mt-4">
                <Button 
                  variant="outline" 
                  size="sm" 
                  onClick={() => setShowRawText(!showRawText)}
                  className="w-full"
                >
                  {showRawText ? 'Hide' : 'Show'} Raw Document Text
                </Button>
                {showRawText && (
                  <pre className="mt-2 p-3 bg-slate-100 rounded-lg text-xs overflow-auto max-h-[200px] text-slate-600">
                    {rawText}
                  </pre>
                )}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Extracted Transactions */}
        <Card className="border-slate-200">
          <CardHeader>
            <CardTitle className="font-heading flex items-center justify-between">
              <span>Extracted Transactions</span>
              {extractedTransactions.length > 0 && (
                <span className="text-sm font-normal text-slate-500">
                  {extractedTransactions.length} found
                </span>
              )}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {extractedTransactions.length > 0 ? (
              <>
                {/* Summary Stats */}
                <div className="grid grid-cols-2 gap-3">
                  <div className="bg-emerald-50 rounded-lg p-3 text-center">
                    <p className="text-xs text-emerald-600 mb-1">Credit (+) - {creditCount} entries</p>
                    <p className="font-mono font-bold text-emerald-700">{formatCurrency(totalCredit)}</p>
                  </div>
                  <div className="bg-rose-50 rounded-lg p-3 text-center">
                    <p className="text-xs text-rose-600 mb-1">Debit (-) - {debitCount} entries</p>
                    <p className="font-mono font-bold text-rose-600">{formatCurrency(totalDebit)}</p>
                  </div>
                </div>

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

                <p className="text-xs text-amber-600 bg-amber-50 p-2 rounded">
                  💡 Click on Credit/Debit badge to toggle type. Click amount or description to edit.
                </p>

                {/* Transaction List */}
                <div className="max-h-[350px] overflow-y-auto space-y-2">
                  {extractedTransactions.map((txn, index) => (
                    <div
                      key={index}
                      className={`flex items-center gap-2 p-3 rounded-lg border transition-all ${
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
                      
                      {/* Clickable Type Badge */}
                      <button
                        onClick={() => toggleType(index)}
                        className={`flex items-center gap-1 px-2 py-1 rounded-full text-xs font-medium transition-all cursor-pointer hover:opacity-80 ${
                          txn.type === 'credit' 
                            ? 'bg-emerald-100 text-emerald-700' 
                            : 'bg-rose-100 text-rose-700'
                        }`}
                        title="Click to toggle Credit/Debit"
                      >
                        {txn.type === 'credit' ? (
                          <>
                            <ArrowDownRight className="w-3 h-3" />
                            Cr
                          </>
                        ) : (
                          <>
                            <ArrowUpRight className="w-3 h-3" />
                            Dr
                          </>
                        )}
                      </button>

                      <div className="flex-1 min-w-0">
                        <input
                          type="text"
                          value={txn.description || ''}
                          onChange={(e) => updateDescription(index, e.target.value)}
                          className="text-sm font-medium text-slate-900 bg-transparent border-b border-transparent hover:border-slate-300 focus:border-indigo-500 focus:outline-none w-full truncate"
                          placeholder="Description..."
                        />
                        {txn.date && (
                          <p className="text-xs text-slate-500">{txn.date}</p>
                        )}
                      </div>
                      
                      <input
                        type="number"
                        value={txn.amount || ''}
                        onChange={(e) => updateAmount(index, e.target.value)}
                        className={`font-mono font-semibold text-right w-24 bg-transparent border-b border-transparent hover:border-slate-300 focus:border-indigo-500 focus:outline-none ${
                          txn.type === 'credit' ? 'text-emerald-600' : 'text-rose-500'
                        }`}
                      />
                    </div>
                  ))}
                </div>

                <p className="text-xs text-slate-500 text-center">
                  Duplicates (same date + amount + description) will be skipped
                </p>

                {/* Add Button */}
                <Button
                  onClick={handleAddTransactions}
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
    </div>
  );
};

export default DocumentUpload;
