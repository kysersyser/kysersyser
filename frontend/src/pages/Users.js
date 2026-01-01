import { useState, useEffect } from 'react';
import axios from 'axios';
import { useAuth } from '../context/AuthContext';
import { Button } from '../components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import { Switch } from '../components/ui/switch';
import { Label } from '../components/ui/label';
import { Badge } from '../components/ui/badge';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from '../components/ui/alert-dialog';
import { toast } from 'sonner';
import { 
  User, 
  Shield, 
  ShieldCheck, 
  Trash2,
  UserCog,
  CheckCircle2,
  XCircle
} from 'lucide-react';

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;

const Users = () => {
  const { user: currentUser } = useAuth();
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [updating, setUpdating] = useState({});

  useEffect(() => {
    fetchUsers();
  }, []);

  const fetchUsers = async () => {
    try {
      const response = await axios.get(`${API}/users`);
      setUsers(response.data);
    } catch (error) {
      toast.error('Failed to fetch users');
    } finally {
      setLoading(false);
    }
  };

  const handleUpdatePermissions = async (userId, permission, value) => {
    setUpdating({ ...updating, [userId]: true });
    
    const user = users.find(u => u.id === userId);
    const permissions = {
      can_create: permission === 'can_create' ? value : user.can_create,
      can_edit: permission === 'can_edit' ? value : user.can_edit,
      can_delete: permission === 'can_delete' ? value : user.can_delete
    };

    try {
      await axios.put(`${API}/users/${userId}/permissions`, permissions);
      setUsers(users.map(u => 
        u.id === userId ? { ...u, ...permissions } : u
      ));
      toast.success('Permissions updated');
    } catch (error) {
      toast.error('Failed to update permissions');
    } finally {
      setUpdating({ ...updating, [userId]: false });
    }
  };

  const handleDeleteUser = async (userId) => {
    try {
      await axios.delete(`${API}/users/${userId}`);
      setUsers(users.filter(u => u.id !== userId));
      toast.success('User deleted');
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Failed to delete user');
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-pulse-soft text-indigo-600 font-heading text-xl">Loading users...</div>
      </div>
    );
  }

  return (
    <div className="space-y-6" data-testid="users-page">
      {/* Header */}
      <div>
        <h1 className="font-heading font-bold text-3xl text-slate-900 tracking-tight">User Management</h1>
        <p className="text-slate-500 mt-1">Manage user permissions and access control</p>
      </div>

      {/* Users Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {users.map((user, index) => (
          <Card 
            key={user.id} 
            className={`border-slate-200 animate-fade-in ${
              user.role === 'admin' ? 'ring-2 ring-indigo-100' : ''
            }`}
            style={{ animationDelay: `${index * 0.05}s` }}
            data-testid={`user-card-${index}`}
          >
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className={`w-10 h-10 rounded-full flex items-center justify-center ${
                    user.role === 'admin' ? 'bg-indigo-100' : 'bg-slate-100'
                  }`}>
                    {user.role === 'admin' ? (
                      <ShieldCheck className="w-5 h-5 text-indigo-600" />
                    ) : (
                      <User className="w-5 h-5 text-slate-500" />
                    )}
                  </div>
                  <div>
                    <CardTitle className="text-base font-heading">{user.name}</CardTitle>
                    <p className="text-sm text-slate-500">{user.email}</p>
                  </div>
                </div>
                <Badge variant={user.role === 'admin' ? 'default' : 'secondary'} className="capitalize">
                  {user.role}
                </Badge>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              {user.role !== 'admin' && (
                <>
                  {/* Permissions */}
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <Label className="text-sm flex items-center gap-2">
                        {user.can_create ? (
                          <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                        ) : (
                          <XCircle className="w-4 h-4 text-slate-300" />
                        )}
                        Can Create
                      </Label>
                      <Switch
                        checked={user.can_create}
                        onCheckedChange={(v) => handleUpdatePermissions(user.id, 'can_create', v)}
                        disabled={updating[user.id]}
                        data-testid={`toggle-create-${index}`}
                      />
                    </div>
                    <div className="flex items-center justify-between">
                      <Label className="text-sm flex items-center gap-2">
                        {user.can_edit ? (
                          <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                        ) : (
                          <XCircle className="w-4 h-4 text-slate-300" />
                        )}
                        Can Edit
                      </Label>
                      <Switch
                        checked={user.can_edit}
                        onCheckedChange={(v) => handleUpdatePermissions(user.id, 'can_edit', v)}
                        disabled={updating[user.id]}
                        data-testid={`toggle-edit-${index}`}
                      />
                    </div>
                    <div className="flex items-center justify-between">
                      <Label className="text-sm flex items-center gap-2">
                        {user.can_delete ? (
                          <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                        ) : (
                          <XCircle className="w-4 h-4 text-slate-300" />
                        )}
                        Can Delete
                      </Label>
                      <Switch
                        checked={user.can_delete}
                        onCheckedChange={(v) => handleUpdatePermissions(user.id, 'can_delete', v)}
                        disabled={updating[user.id]}
                        data-testid={`toggle-delete-${index}`}
                      />
                    </div>
                  </div>

                  {/* Delete Button */}
                  <AlertDialog>
                    <AlertDialogTrigger asChild>
                      <Button variant="outline" className="w-full text-rose-600 hover:text-rose-700 hover:bg-rose-50">
                        <Trash2 className="w-4 h-4 mr-2" />
                        Delete User
                      </Button>
                    </AlertDialogTrigger>
                    <AlertDialogContent>
                      <AlertDialogHeader>
                        <AlertDialogTitle>Delete User?</AlertDialogTitle>
                        <AlertDialogDescription>
                          This will permanently delete {user.name}'s account. Their created data will remain.
                        </AlertDialogDescription>
                      </AlertDialogHeader>
                      <AlertDialogFooter>
                        <AlertDialogCancel>Cancel</AlertDialogCancel>
                        <AlertDialogAction 
                          onClick={() => handleDeleteUser(user.id)}
                          className="bg-red-600 hover:bg-red-700"
                        >
                          Delete
                        </AlertDialogAction>
                      </AlertDialogFooter>
                    </AlertDialogContent>
                  </AlertDialog>
                </>
              )}

              {user.role === 'admin' && (
                <div className="bg-indigo-50 rounded-lg p-3 text-center">
                  <p className="text-sm text-indigo-700">
                    Admin has full access to all features
                  </p>
                </div>
              )}
            </CardContent>
          </Card>
        ))}
      </div>

      {users.length === 0 && (
        <Card className="border-slate-200">
          <CardContent className="p-12 text-center">
            <UserCog className="w-16 h-16 text-slate-300 mx-auto mb-4" />
            <h3 className="font-heading text-lg text-slate-900 mb-2">No users yet</h3>
            <p className="text-slate-500">Users will appear here when they register</p>
          </CardContent>
        </Card>
      )}
    </div>
  );
};

export default Users;
