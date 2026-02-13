#!/usr/bin/env python3

import requests
import sys
import json
from datetime import datetime

class AdminAPITester:
    def __init__(self, base_url="https://admin-dashboard-lib.preview.emergentagent.com"):
        self.base_url = base_url
        self.api_url = f"{base_url}/api"
        self.admin_token = None
        self.tests_run = 0
        self.tests_passed = 0
        self.failed_tests = []

    def run_test(self, name, method, endpoint, expected_status, data=None, headers=None):
        """Run a single API test"""
        url = f"{self.api_url}/{endpoint}"
        test_headers = {'Content-Type': 'application/json'}
        if self.admin_token:
            test_headers['Authorization'] = f'Bearer {self.admin_token}'
        if headers:
            test_headers.update(headers)

        self.tests_run += 1
        print(f"\n🔍 Testing {name}...")
        print(f"   URL: {url}")
        
        try:
            if method == 'GET':
                response = requests.get(url, headers=test_headers, params=data)
            elif method == 'POST':
                response = requests.post(url, json=data, headers=test_headers)
            elif method == 'PATCH':
                response = requests.patch(url, json=data, headers=test_headers, params=data if not json else None)
            elif method == 'DELETE':
                response = requests.delete(url, headers=test_headers)

            success = response.status_code == expected_status
            if success:
                self.tests_passed += 1
                print(f"✅ Passed - Status: {response.status_code}")
                try:
                    return success, response.json()
                except:
                    return success, {}
            else:
                print(f"❌ Failed - Expected {expected_status}, got {response.status_code}")
                print(f"   Response: {response.text[:200]}")
                self.failed_tests.append({
                    "test": name,
                    "expected": expected_status,
                    "actual": response.status_code,
                    "response": response.text[:200]
                })
                return False, {}

        except Exception as e:
            print(f"❌ Failed - Error: {str(e)}")
            self.failed_tests.append({
                "test": name,
                "error": str(e)
            })
            return False, {}

    def test_admin_login_correct(self):
        """Test admin login with correct credentials"""
        success, response = self.run_test(
            "Admin Login (Correct Credentials)",
            "POST",
            "admin/login",
            200,
            data={"email": "libraryseats@gmail.com", "password": "sagarkumar3456#@"}
        )
        if success and 'token' in response:
            self.admin_token = response['token']
            print(f"   ✓ Admin token obtained")
            return True
        return False

    def test_admin_login_wrong(self):
        """Test admin login with wrong credentials"""
        success, response = self.run_test(
            "Admin Login (Wrong Credentials)",
            "POST", 
            "admin/login",
            401,
            data={"email": "wrong@email.com", "password": "wrongpassword"}
        )
        return success

    def test_admin_me(self):
        """Test getting current admin info"""
        success, response = self.run_test(
            "Get Current Admin Info",
            "GET",
            "admin/me", 
            200
        )
        if success and response.get('role') == 'super_admin':
            print(f"   ✓ Admin role confirmed: {response.get('role')}")
            return True
        return success

    def test_admin_dashboard(self):
        """Test admin dashboard stats"""
        success, response = self.run_test(
            "Admin Dashboard Stats",
            "GET",
            "admin/dashboard",
            200
        )
        if success:
            expected_fields = ['totalManagers', 'activeManagers', 'suspendedManagers', 'totalStudents', 'totalSeats']
            missing_fields = [f for f in expected_fields if f not in response]
            if missing_fields:
                print(f"   ⚠️ Missing fields: {missing_fields}")
            else:
                print(f"   ✓ Dashboard stats: {response.get('totalManagers', 0)} managers, {response.get('totalStudents', 0)} students")
        return success

    def test_managers_list(self):
        """Test getting managers list"""
        success, response = self.run_test(
            "Get All Managers",
            "GET",
            "admin/managers",
            200
        )
        if success:
            managers = response.get('managers', [])
            total = response.get('total', 0)
            print(f"   ✓ Found {len(managers)} managers (Total: {total})")
            return managers, total
        return [], 0

    def test_managers_search(self):
        """Test managers search functionality"""
        success, response = self.run_test(
            "Search Managers",
            "GET", 
            "admin/managers",
            200,
            data={"search": "admin"}
        )
        return success

    def test_managers_filter_active(self):
        """Test filtering managers by active status"""
        success, response = self.run_test(
            "Filter Active Managers",
            "GET",
            "admin/managers", 
            200,
            data={"status": "active"}
        )
        return success

    def test_managers_filter_suspended(self):
        """Test filtering managers by suspended status"""
        success, response = self.run_test(
            "Filter Suspended Managers",
            "GET",
            "admin/managers",
            200,
            data={"status": "suspended"}
        )
        return success

    def test_manager_profile(self, manager_id):
        """Test getting manager profile details"""
        if not manager_id:
            print("❌ No manager ID provided for profile test")
            return False
            
        success, response = self.run_test(
            "Get Manager Profile",
            "GET",
            f"admin/managers/{manager_id}",
            200
        )
        if success:
            user = response.get('user', {})
            stats = response.get('stats', {})
            print(f"   ✓ Manager: {user.get('name', 'Unknown')} ({user.get('email', 'No email')})")
            print(f"   ✓ Stats: {stats.get('totalStudents', 0)} students, {stats.get('totalSeats', 0)} seats")
        return success

    def test_toggle_manager_status(self, manager_id, current_status):
        """Test toggling manager status"""
        if not manager_id:
            print("❌ No manager ID provided for status toggle test")
            return False
            
        new_status = "suspended" if current_status != "suspended" else "active"
        
        # Use query parameter for status
        url = f"{self.api_url}/admin/managers/{manager_id}/status?status={new_status}"
        headers = {'Content-Type': 'application/json'}
        if self.admin_token:
            headers['Authorization'] = f'Bearer {self.admin_token}'

        self.tests_run += 1
        print(f"\n🔍 Testing Toggle Manager Status to {new_status}...")
        print(f"   URL: {url}")
        
        try:
            response = requests.patch(url, headers=headers)
            success = response.status_code == 200
            if success:
                self.tests_passed += 1
                print(f"✅ Passed - Status: {response.status_code}")
                print(f"   ✓ Status changed to: {new_status}")
                
                # Toggle back to original status
                url2 = f"{self.api_url}/admin/managers/{manager_id}/status?status={current_status}"
                self.tests_run += 1
                print(f"\n🔍 Testing Toggle Manager Status back to {current_status}...")
                print(f"   URL: {url2}")
                response2 = requests.patch(url2, headers=headers)
                success2 = response2.status_code == 200
                if success2:
                    self.tests_passed += 1
                    print(f"✅ Passed - Status: {response2.status_code}")
                    print(f"   ✓ Status restored to: {current_status}")
                else:
                    print(f"❌ Failed - Expected 200, got {response2.status_code}")
                    self.failed_tests.append({
                        "test": f"Toggle Manager Status back to {current_status}",
                        "expected": 200,
                        "actual": response2.status_code,
                        "response": response2.text[:200]
                    })
                return success2
            else:
                print(f"❌ Failed - Expected 200, got {response.status_code}")
                print(f"   Response: {response.text[:200]}")
                self.failed_tests.append({
                    "test": f"Toggle Manager Status to {new_status}",
                    "expected": 200,
                    "actual": response.status_code,
                    "response": response.text[:200]
                })
                return False

        except Exception as e:
            print(f"❌ Failed - Error: {str(e)}")
            self.failed_tests.append({
                "test": f"Toggle Manager Status to {new_status}",
                "error": str(e)
            })
            return False
        if success:
            print(f"   ✓ Status changed to: {new_status}")
            
            # Toggle back to original status
            success2, response2 = self.run_test(
                f"Toggle Manager Status back to {current_status}",
                "PATCH",
                f"admin/managers/{manager_id}/status", 
                200,
                data={"status": current_status}
            )
            if success2:
                print(f"   ✓ Status restored to: {current_status}")
            return success2
        return success

    def test_activity_logs(self):
        """Test getting activity logs"""
        success, response = self.run_test(
            "Get Activity Logs",
            "GET",
            "admin/activity-logs",
            200,
            data={"limit": 10}
        )
        if success:
            activities = response if isinstance(response, list) else []
            print(f"   ✓ Found {len(activities)} activity entries")
        return success

    def test_unauthorized_access(self):
        """Test access without admin token"""
        # Temporarily remove token
        temp_token = self.admin_token
        self.admin_token = None
        
        success, response = self.run_test(
            "Unauthorized Dashboard Access",
            "GET",
            "admin/dashboard",
            401
        )
        
        # Restore token
        self.admin_token = temp_token
        return success

def main():
    """Run all admin panel tests"""
    print("=" * 60)
    print("🚀 Starting Admin Panel API Testing")
    print("=" * 60)

    tester = AdminAPITester()

    # Test 1: Admin authentication
    print("\n📋 TESTING ADMIN AUTHENTICATION")
    print("-" * 40)
    
    if not tester.test_admin_login_correct():
        print("❌ Admin login failed, stopping tests")
        return 1
    
    tester.test_admin_login_wrong()
    tester.test_admin_me()
    tester.test_unauthorized_access()

    # Test 2: Dashboard
    print("\n📋 TESTING ADMIN DASHBOARD") 
    print("-" * 40)
    tester.test_admin_dashboard()

    # Test 3: Managers management
    print("\n📋 TESTING MANAGERS MANAGEMENT")
    print("-" * 40)
    
    managers, total = tester.test_managers_list()
    tester.test_managers_search()
    tester.test_managers_filter_active()
    tester.test_managers_filter_suspended()

    # Test specific manager if available
    if managers and len(managers) > 0:
        first_manager = managers[0]
        manager_id = first_manager.get('id')
        manager_status = first_manager.get('status', 'active')
        
        tester.test_manager_profile(manager_id)
        tester.test_toggle_manager_status(manager_id, manager_status)

    # Test 4: Activity logs
    print("\n📋 TESTING ACTIVITY LOGS")
    print("-" * 40)
    tester.test_activity_logs()

    # Print summary
    print("\n" + "=" * 60)
    print("📊 TEST SUMMARY")
    print("=" * 60)
    print(f"✅ Tests passed: {tester.tests_passed}/{tester.tests_run}")
    print(f"❌ Tests failed: {len(tester.failed_tests)}")
    
    if tester.failed_tests:
        print("\n❌ FAILED TESTS:")
        for i, failure in enumerate(tester.failed_tests, 1):
            print(f"   {i}. {failure.get('test', 'Unknown')}")
            if 'error' in failure:
                print(f"      Error: {failure['error']}")
            elif 'actual' in failure:
                print(f"      Expected: {failure['expected']}, Got: {failure['actual']}")

    success_rate = (tester.tests_passed / tester.tests_run) * 100 if tester.tests_run > 0 else 0
    print(f"\n📈 Success Rate: {success_rate:.1f}%")

    # Return 0 for success, 1 for failure
    return 0 if tester.tests_passed == tester.tests_run else 1

if __name__ == "__main__":
    sys.exit(main())