import requests
import sys
import json
from datetime import datetime

class KhatabookAPITester:
    def __init__(self, base_url="https://ledger-ai-4.preview.emergentagent.com/api"):
        self.base_url = base_url
        self.admin_token = None
        self.user_token = None
        self.admin_user = None
        self.regular_user = None
        self.test_client_id = None
        self.test_transaction_id = None
        self.tests_run = 0
        self.tests_passed = 0
        self.failed_tests = []

    def log_test(self, name, success, error_msg=None):
        """Log test result"""
        self.tests_run += 1
        if success:
            self.tests_passed += 1
            print(f"✅ {name}")
        else:
            print(f"❌ {name} - {error_msg}")
            self.failed_tests.append({"test": name, "error": error_msg})

    def make_request(self, method, endpoint, data=None, token=None, files=None):
        """Make HTTP request with proper headers"""
        url = f"{self.base_url}/{endpoint}"
        headers = {}
        
        if token:
            headers['Authorization'] = f'Bearer {token}'
        
        if files is None:
            headers['Content-Type'] = 'application/json'
        
        try:
            if method == 'GET':
                response = requests.get(url, headers=headers)
            elif method == 'POST':
                if files:
                    response = requests.post(url, headers={k: v for k, v in headers.items() if k != 'Content-Type'}, files=files, data=data)
                else:
                    response = requests.post(url, json=data, headers=headers)
            elif method == 'PUT':
                response = requests.put(url, json=data, headers=headers)
            elif method == 'DELETE':
                response = requests.delete(url, headers=headers)
            
            return response
        except Exception as e:
            return None

    def test_health_check(self):
        """Test API health"""
        response = self.make_request('GET', '')
        success = response and response.status_code == 200
        self.log_test("API Health Check", success, 
                     f"Status: {response.status_code if response else 'No response'}")
        return success

    def test_admin_registration(self):
        """Test admin user registration (first user)"""
        admin_data = {
            "name": "Test Admin",
            "email": "admin@test.com",
            "password": "admin123",
            "phone": "+91 9876543210"
        }
        
        response = self.make_request('POST', 'auth/register', admin_data)
        success = response and response.status_code == 200
        
        if success:
            data = response.json()
            self.admin_token = data.get('token')
            self.admin_user = data.get('user')
            success = (self.admin_token and 
                      self.admin_user and 
                      self.admin_user.get('role') == 'admin')
        
        self.log_test("Admin Registration", success,
                     f"Status: {response.status_code if response else 'No response'}")
        return success

    def test_user_registration(self):
        """Test regular user registration"""
        user_data = {
            "name": "Test User",
            "email": "user@test.com", 
            "password": "user123",
            "phone": "+91 9876543211"
        }
        
        response = self.make_request('POST', 'auth/register', user_data)
        success = response and response.status_code == 200
        
        if success:
            data = response.json()
            user_token = data.get('token')
            user_info = data.get('user')
            success = (user_token and 
                      user_info and 
                      user_info.get('role') == 'user' and
                      not user_info.get('can_create', True))  # Should be False for regular user
        
        self.log_test("User Registration", success,
                     f"Status: {response.status_code if response else 'No response'}")
        return success

    def test_admin_login(self):
        """Test admin login"""
        login_data = {
            "email": "admin@test.com",
            "password": "admin123"
        }
        
        response = self.make_request('POST', 'auth/login', login_data)
        success = response and response.status_code == 200
        
        if success:
            data = response.json()
            self.admin_token = data.get('token')
            self.admin_user = data.get('user')
            success = (self.admin_token and 
                      self.admin_user and 
                      self.admin_user.get('role') == 'admin')
        
        self.log_test("Admin Login", success,
                     f"Status: {response.status_code if response else 'No response'}")
        return success

    def test_user_login(self):
        """Test regular user login"""
        login_data = {
            "email": "user@test.com",
            "password": "user123"
        }
        
        response = self.make_request('POST', 'auth/login', login_data)
        success = response and response.status_code == 200
        
        if success:
            data = response.json()
            self.user_token = data.get('token')
            self.regular_user = data.get('user')
            success = (self.user_token and 
                      self.regular_user and 
                      self.regular_user.get('role') == 'user')
        
        self.log_test("User Login", success,
                     f"Status: {response.status_code if response else 'No response'}")
        return success

    def test_auth_me(self):
        """Test get current user info"""
        response = self.make_request('GET', 'auth/me', token=self.admin_token)
        success = response and response.status_code == 200
        
        if success:
            data = response.json()
            success = data.get('role') == 'admin'
        
        self.log_test("Auth Me Endpoint", success,
                     f"Status: {response.status_code if response else 'No response'}")
        return success

    def test_dashboard_stats(self):
        """Test dashboard statistics"""
        response = self.make_request('GET', 'dashboard', token=self.admin_token)
        success = response and response.status_code == 200
        
        if success:
            data = response.json()
            required_fields = ['total_clients', 'total_transactions', 'total_credit', 'total_debit', 'net_balance']
            success = all(field in data for field in required_fields)
        
        self.log_test("Dashboard Stats", success,
                     f"Status: {response.status_code if response else 'No response'}")
        return success

    def test_create_client(self):
        """Test client creation"""
        client_data = {
            "name": "Test Client",
            "phone": "+91 9876543212",
            "email": "client@test.com",
            "business_name": "Test Business",
            "address": "Test Address",
            "notes": "Test notes"
        }
        
        response = self.make_request('POST', 'clients', client_data, token=self.admin_token)
        success = response and response.status_code == 200
        
        if success:
            data = response.json()
            self.test_client_id = data.get('id')
            success = (self.test_client_id and 
                      data.get('name') == client_data['name'] and
                      data.get('balance') == 0.0)
        
        self.log_test("Create Client", success,
                     f"Status: {response.status_code if response else 'No response'}")
        return success

    def test_get_clients(self):
        """Test get all clients"""
        response = self.make_request('GET', 'clients', token=self.admin_token)
        success = response and response.status_code == 200
        
        if success:
            data = response.json()
            success = isinstance(data, list) and len(data) > 0
        
        self.log_test("Get Clients", success,
                     f"Status: {response.status_code if response else 'No response'}")
        return success

    def test_get_client_detail(self):
        """Test get specific client"""
        if not self.test_client_id:
            self.log_test("Get Client Detail", False, "No test client ID available")
            return False
            
        response = self.make_request('GET', f'clients/{self.test_client_id}', token=self.admin_token)
        success = response and response.status_code == 200
        
        if success:
            data = response.json()
            success = data.get('id') == self.test_client_id
        
        self.log_test("Get Client Detail", success,
                     f"Status: {response.status_code if response else 'No response'}")
        return success

    def test_create_transaction(self):
        """Test transaction creation"""
        if not self.test_client_id:
            self.log_test("Create Transaction", False, "No test client ID available")
            return False
            
        txn_data = {
            "client_id": self.test_client_id,
            "type": "credit",
            "amount": 1000.0,
            "description": "Test payment received",
            "date": datetime.now().isoformat()
        }
        
        response = self.make_request('POST', 'transactions', txn_data, token=self.admin_token)
        success = response and response.status_code == 200
        
        if success:
            data = response.json()
            self.test_transaction_id = data.get('id')
            success = (self.test_transaction_id and 
                      data.get('amount') == txn_data['amount'] and
                      data.get('type') == txn_data['type'])
        
        self.log_test("Create Transaction", success,
                     f"Status: {response.status_code if response else 'No response'}")
        return success

    def test_get_transactions(self):
        """Test get transactions"""
        response = self.make_request('GET', 'transactions', token=self.admin_token)
        success = response and response.status_code == 200
        
        if success:
            data = response.json()
            success = isinstance(data, list)
        
        self.log_test("Get Transactions", success,
                     f"Status: {response.status_code if response else 'No response'}")
        return success

    def test_client_balance_update(self):
        """Test if client balance updated after transaction"""
        if not self.test_client_id:
            self.log_test("Client Balance Update", False, "No test client ID available")
            return False
            
        response = self.make_request('GET', f'clients/{self.test_client_id}', token=self.admin_token)
        success = response and response.status_code == 200
        
        if success:
            data = response.json()
            success = data.get('balance') == 1000.0  # Should match the credit transaction
        
        self.log_test("Client Balance Update", success,
                     f"Status: {response.status_code if response else 'No response'}")
        return success

    def test_user_permissions(self):
        """Test user permissions (should not be able to create without permission)"""
        if not self.user_token:
            self.log_test("User Permissions", False, "No user token available")
            return False
            
        client_data = {
            "name": "Unauthorized Client",
            "phone": "+91 9876543213"
        }
        
        response = self.make_request('POST', 'clients', client_data, token=self.user_token)
        success = response and response.status_code == 403  # Should be forbidden
        
        self.log_test("User Permissions (No Create)", success,
                     f"Status: {response.status_code if response else 'No response'}")
        return success

    def test_get_users_admin_only(self):
        """Test get users (admin only)"""
        response = self.make_request('GET', 'users', token=self.admin_token)
        success = response and response.status_code == 200
        
        if success:
            data = response.json()
            success = isinstance(data, list) and len(data) >= 2  # Admin + User
        
        self.log_test("Get Users (Admin)", success,
                     f"Status: {response.status_code if response else 'No response'}")
        return success

    def test_update_user_permissions(self):
        """Test updating user permissions"""
        if not self.regular_user:
            self.log_test("Update User Permissions", False, "No regular user available")
            return False
            
        permissions_data = {
            "can_create": True,
            "can_edit": True,
            "can_delete": False
        }
        
        user_id = self.regular_user.get('id')
        response = self.make_request('PUT', f'users/{user_id}/permissions', permissions_data, token=self.admin_token)
        success = response and response.status_code == 200
        
        self.log_test("Update User Permissions", success,
                     f"Status: {response.status_code if response else 'No response'}")
        return success

    def test_reports_summary(self):
        """Test reports summary"""
        response = self.make_request('GET', 'reports/summary', token=self.admin_token)
        success = response and response.status_code == 200
        
        if success:
            data = response.json()
            success = 'daily_summary' in data and 'top_clients' in data
        
        self.log_test("Reports Summary", success,
                     f"Status: {response.status_code if response else 'No response'}")
        return success

    def test_ai_extraction_no_file(self):
        """Test AI extraction endpoint (should fail without file)"""
        response = self.make_request('POST', 'ai/extract-transactions', token=self.admin_token)
        success = response and response.status_code == 422  # Validation error expected
        
        self.log_test("AI Extraction (No File)", success,
                     f"Status: {response.status_code if response else 'No response'}")
        return success

    def run_all_tests(self):
        """Run all tests in sequence"""
        print("🚀 Starting Khatabook API Tests...")
        print("=" * 50)
        
        # Basic health check
        if not self.test_health_check():
            print("❌ API is not responding. Stopping tests.")
            return False
        
        # Authentication tests
        self.test_admin_registration()
        self.test_user_registration()
        self.test_admin_login()
        self.test_user_login()
        self.test_auth_me()
        
        # Dashboard tests
        self.test_dashboard_stats()
        
        # Client management tests
        self.test_create_client()
        self.test_get_clients()
        self.test_get_client_detail()
        
        # Transaction tests
        self.test_create_transaction()
        self.test_get_transactions()
        self.test_client_balance_update()
        
        # Permission tests
        self.test_user_permissions()
        self.test_get_users_admin_only()
        self.test_update_user_permissions()
        
        # Reports tests
        self.test_reports_summary()
        
        # AI tests
        self.test_ai_extraction_no_file()
        
        # Print summary
        print("\n" + "=" * 50)
        print(f"📊 Test Results: {self.tests_passed}/{self.tests_run} passed")
        
        if self.failed_tests:
            print("\n❌ Failed Tests:")
            for test in self.failed_tests:
                print(f"  - {test['test']}: {test['error']}")
        
        return self.tests_passed == self.tests_run

def main():
    tester = KhatabookAPITester()
    success = tester.run_all_tests()
    return 0 if success else 1

if __name__ == "__main__":
    sys.exit(main())