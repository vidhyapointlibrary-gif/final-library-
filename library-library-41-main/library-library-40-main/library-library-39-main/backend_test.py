#!/usr/bin/env python3
"""
Backend Test Suite for Library Management System (LibManage)
Testing login flow, dashboard stats, students, and seats functionality
"""
import requests
import json
import time
from datetime import datetime
import sys
import os

class LibraryManagementTester:
    def __init__(self, base_url="https://admin-dashboard-lib.preview.emergentagent.com"):
        self.base_url = base_url
        self.session = requests.Session()
        self.token = None
        self.tests_run = 0
        self.tests_passed = 0
        self.test_results = []
        
        # Test credentials from the review request
        self.test_credentials = [
            {"email": "admin@librarymanager.com", "password": "admin123"},
            {"email": "test@admin.com", "password": "test123"}
        ]

    def log_result(self, test_name, passed, message, details=None):
        """Log test result"""
        self.tests_run += 1
        if passed:
            self.tests_passed += 1
            status = "✅ PASS"
        else:
            status = "❌ FAIL"
        
        result = {
            "test": test_name,
            "status": "PASS" if passed else "FAIL",
            "message": message,
            "details": details or {},
            "timestamp": datetime.now().isoformat()
        }
        self.test_results.append(result)
        print(f"{status} - {test_name}: {message}")
        return passed

    def make_request(self, method, endpoint, data=None, params=None, expected_status=200):
        """Make HTTP request with error handling"""
        url = f"{self.base_url}/api/{endpoint.lstrip('/')}"
        headers = {'Content-Type': 'application/json'}
        
        if self.token:
            headers['Authorization'] = f'Bearer {self.token}'
        
        try:
            if method.upper() == 'GET':
                response = self.session.get(url, headers=headers, params=params, timeout=30)
            elif method.upper() == 'POST':
                response = self.session.post(url, headers=headers, json=data, timeout=30)
            elif method.upper() == 'PUT':
                response = self.session.put(url, headers=headers, json=data, timeout=30)
            elif method.upper() == 'PATCH':
                response = self.session.patch(url, headers=headers, json=data, timeout=30)
            elif method.upper() == 'DELETE':
                response = self.session.delete(url, headers=headers, timeout=30)
            else:
                raise ValueError(f"Unsupported HTTP method: {method}")
            
            return response
            
        except requests.exceptions.RequestException as e:
            print(f"Request failed for {url}: {e}")
            return None

    def test_api_health(self):
        """Test if API is accessible"""
        print("\n🏥 Testing API Health...")
        
        response = self.make_request('GET', '/')
        
        if response and response.status_code == 200:
            try:
                data = response.json()
                message = data.get('message', '')
                version = data.get('version', '')
                return self.log_result("API Health", True, f"API is running - {message} v{version}")
            except json.JSONDecodeError:
                return self.log_result("API Health", True, "API is accessible but response format unknown")
        else:
            status = response.status_code if response else "No response"
            return self.log_result("API Health", False, f"API health check failed with status {status}")

    def test_login_flow(self):
        """Test login flow with demo credentials"""
        print("\n🔑 Testing Login Flow...")
        
        # Try both sets of credentials
        for i, creds in enumerate(self.test_credentials, 1):
            email = creds["email"]
            password = creds["password"]
            
            login_data = {
                "email": email,
                "password": password,
                "rememberMe": True
            }
            
            response = self.make_request('POST', '/auth/login', data=login_data)
            
            if not response:
                self.log_result(f"Login Attempt {i} ({email})", False, "Network error during login")
                continue
            
            if response.status_code == 200:
                try:
                    data = response.json()
                    token = data.get('token')
                    user = data.get('user', {})
                    
                    if token:
                        self.token = token  # Use this token for subsequent requests
                        user_name = user.get('name', 'Unknown')
                        user_role = user.get('role', 'Unknown')
                        self.log_result(f"Login Success ({email})", True, 
                                      f"Authenticated as {user_name} ({user_role})")
                        return True
                    else:
                        self.log_result(f"Login Attempt {i} ({email})", False, "No token in response")
                        
                except json.JSONDecodeError:
                    self.log_result(f"Login Attempt {i} ({email})", False, "Invalid JSON response")
            else:
                # Try to get error details
                try:
                    error_data = response.json()
                    error_msg = error_data.get('detail', 'Unknown error')
                except:
                    error_msg = f"HTTP {response.status_code}"
                    
                self.log_result(f"Login Attempt {i} ({email})", False, f"Login failed - {error_msg}")
        
        # If we get here, all login attempts failed
        self.log_result("Login Flow", False, "All login attempts failed")
        return False

    def test_auth_me(self):
        """Test getting current user info"""
        print("\n👤 Testing User Info Retrieval...")
        
        if not self.token:
            return self.log_result("Auth Me", False, "No token available - login may have failed")
        
        response = self.make_request('GET', '/auth/me')
        
        if response and response.status_code == 200:
            try:
                user_data = response.json()
                user_name = user_data.get('name', 'Unknown')
                user_email = user_data.get('email', 'Unknown')
                user_role = user_data.get('role', 'Unknown')
                
                return self.log_result("Auth Me", True, 
                                     f"Retrieved user info: {user_name} ({user_email}) - {user_role}")
            except json.JSONDecodeError:
                return self.log_result("Auth Me", False, "Invalid JSON response")
        else:
            status = response.status_code if response else "No response"
            return self.log_result("Auth Me", False, f"Failed to get user info - status {status}")

    def test_dashboard_stats(self):
        """Test dashboard endpoint for stats"""
        print("\n📊 Testing Dashboard Stats...")
        
        if not self.token:
            return self.log_result("Dashboard Stats", False, "No token available")
        
        # Try to find dashboard endpoint - could be /dashboard, /stats, or similar
        possible_endpoints = ['/dashboard', '/dashboard/stats', '/stats']
        
        for endpoint in possible_endpoints:
            response = self.make_request('GET', endpoint)
            
            if response and response.status_code == 200:
                try:
                    stats_data = response.json()
                    # Look for common dashboard metrics
                    metrics = []
                    
                    if isinstance(stats_data, dict):
                        # Common dashboard fields
                        for key in ['totalStudents', 'totalSeats', 'totalStaff', 'totalRevenue', 
                                   'occupiedSeats', 'availableSeats', 'activeStudents']:
                            if key in stats_data:
                                metrics.append(f"{key}: {stats_data[key]}")
                        
                        if metrics:
                            return self.log_result("Dashboard Stats", True, 
                                                 f"Dashboard loaded with stats: {', '.join(metrics[:3])}")
                        else:
                            return self.log_result("Dashboard Stats", True, 
                                                 f"Dashboard endpoint accessible, data structure: {list(stats_data.keys())[:5]}")
                    
                except json.JSONDecodeError:
                    self.log_result("Dashboard Stats", False, f"Invalid JSON from {endpoint}")
                    continue
            
            elif response and response.status_code == 404:
                continue  # Try next endpoint
            else:
                status = response.status_code if response else "No response"
                self.log_result("Dashboard Stats", False, f"Dashboard endpoint {endpoint} failed - status {status}")
                continue
        
        return self.log_result("Dashboard Stats", False, "No accessible dashboard endpoint found")

    def test_students_endpoint(self):
        """Test students page data loading"""
        print("\n👥 Testing Students Endpoint...")
        
        if not self.token:
            return self.log_result("Students Data", False, "No token available")
        
        response = self.make_request('GET', '/students')
        
        if response and response.status_code == 200:
            try:
                students_data = response.json()
                
                if isinstance(students_data, list):
                    student_count = len(students_data)
                    
                    if student_count > 0:
                        # Check first student structure
                        first_student = students_data[0]
                        student_fields = list(first_student.keys()) if isinstance(first_student, dict) else []
                        
                        # Look for expected fields
                        expected_fields = ['name', 'rollNo', 'email', 'seatNo', 'status']
                        found_fields = [f for f in expected_fields if f in student_fields]
                        
                        return self.log_result("Students Data", True, 
                                             f"Loaded {student_count} students with fields: {', '.join(found_fields)}")
                    else:
                        return self.log_result("Students Data", True, "Students endpoint accessible but no students found")
                else:
                    return self.log_result("Students Data", False, f"Unexpected data format: {type(students_data)}")
                    
            except json.JSONDecodeError:
                return self.log_result("Students Data", False, "Invalid JSON response")
        else:
            status = response.status_code if response else "No response"
            return self.log_result("Students Data", False, f"Students endpoint failed - status {status}")

    def test_seats_management(self):
        """Test seats management page data loading"""
        print("\n💺 Testing Seats Management...")
        
        if not self.token:
            return self.log_result("Seats Data", False, "No token available")
        
        response = self.make_request('GET', '/seats')
        
        if response and response.status_code == 200:
            try:
                seats_data = response.json()
                
                if isinstance(seats_data, list):
                    seat_count = len(seats_data)
                    
                    if seat_count > 0:
                        # Check seat structure and status distribution
                        first_seat = seats_data[0]
                        seat_fields = list(first_seat.keys()) if isinstance(first_seat, dict) else []
                        
                        # Count by status
                        status_counts = {}
                        for seat in seats_data:
                            if isinstance(seat, dict):
                                status = seat.get('status', 'unknown')
                                status_counts[status] = status_counts.get(status, 0) + 1
                        
                        status_summary = ', '.join([f"{k}: {v}" for k, v in status_counts.items()])
                        
                        return self.log_result("Seats Data", True, 
                                             f"Loaded {seat_count} seats - {status_summary}")
                    else:
                        return self.log_result("Seats Data", True, "Seats endpoint accessible but no seats found")
                else:
                    return self.log_result("Seats Data", False, f"Unexpected data format: {type(seats_data)}")
                    
            except json.JSONDecodeError:
                return self.log_result("Seats Data", False, "Invalid JSON response")
        else:
            status = response.status_code if response else "No response"
            return self.log_result("Seats Data", False, f"Seats endpoint failed - status {status}")

    def test_additional_endpoints(self):
        """Test additional key endpoints for navigation"""
        print("\n🔗 Testing Additional Endpoints...")
        
        if not self.token:
            return self.log_result("Additional Endpoints", False, "No token available")
        
        # Test other endpoints mentioned in the server.py
        endpoints_to_test = [
            ('/staff', 'Staff Management'),
            ('/payments', 'Payments/Finance'),
            ('/halls', 'Halls Management'),
            ('/expenses', 'Expense Management'),
            ('/attendance', 'Attendance Tracking'),
        ]
        
        successful_endpoints = []
        failed_endpoints = []
        
        for endpoint, description in endpoints_to_test:
            response = self.make_request('GET', endpoint)
            
            if response and response.status_code == 200:
                try:
                    data = response.json()
                    if isinstance(data, list):
                        count = len(data)
                        successful_endpoints.append(f"{description} ({count} items)")
                    else:
                        successful_endpoints.append(description)
                except json.JSONDecodeError:
                    successful_endpoints.append(f"{description} (accessible)")
            else:
                status = response.status_code if response else "No response"
                failed_endpoints.append(f"{description} ({status})")
        
        if successful_endpoints:
            self.log_result("Navigation Endpoints", True, 
                           f"Accessible: {', '.join(successful_endpoints[:3])}...")
        
        if failed_endpoints:
            self.log_result("Failed Endpoints", False, 
                           f"Inaccessible: {', '.join(failed_endpoints)}")
        
        return len(successful_endpoints) > 0

    def run_all_tests(self):
        """Run all test suites"""
        print("🚀 Starting Library Management System Backend Tests...")
        print(f"Testing against: {self.base_url}")
        print("=" * 70)
        
        start_time = time.time()
        
        # Basic health check
        self.test_api_health()
        
        # Authentication tests
        if not self.test_login_flow():
            print("\n❌ Authentication failed - cannot continue with authenticated tests")
            self.generate_summary()
            return False
        
        # Test user info retrieval
        self.test_auth_me()
        
        # Core functionality tests (from review request requirements)
        self.test_dashboard_stats()  # Dashboard loads with stats
        self.test_students_endpoint()  # Students page loads and displays data  
        self.test_seats_management()  # Seats management page loads
        
        # Test navigation capability
        self.test_additional_endpoints()  # Navigation between sections works
        
        end_time = time.time()
        duration = end_time - start_time
        
        return self.generate_summary(duration)

    def generate_summary(self, duration=0):
        """Generate test summary"""
        print("\n" + "=" * 70)
        print("📊 TEST SUMMARY - Library Management System")
        print("=" * 70)
        
        success_rate = (self.tests_passed / self.tests_run * 100) if self.tests_run > 0 else 0
        
        print(f"Total Tests: {self.tests_run}")
        print(f"Passed: {self.tests_passed}")
        print(f"Failed: {self.tests_run - self.tests_passed}")
        print(f"Success Rate: {success_rate:.1f}%")
        
        if duration > 0:
            print(f"Duration: {duration:.2f} seconds")
        
        # Show failed tests
        failed_tests = [r for r in self.test_results if r['status'] == 'FAIL']
        if failed_tests:
            print("\n❌ FAILED TESTS:")
            for test in failed_tests:
                print(f"  • {test['test']}: {test['message']}")
        
        # Show successful tests
        passed_tests = [r for r in self.test_results if r['status'] == 'PASS']
        if passed_tests:
            print(f"\n✅ PASSED TESTS ({len(passed_tests)}):")
            for test in passed_tests[:5]:  # Show first 5
                print(f"  • {test['test']}: {test['message']}")
            if len(passed_tests) > 5:
                print(f"  ... and {len(passed_tests) - 5} more")
        
        print("\n" + "=" * 70)
        
        return success_rate >= 70  # Consider 70%+ as success for initial testing

def main():
    """Main execution function"""
    tester = LibraryManagementTester()
    success = tester.run_all_tests()
    
    # Save results to file for the testing agent
    timestamp = datetime.now().strftime('%Y%m%d_%H%M%S')
    results_file = f"/app/backend_test_results_{timestamp}.json"
    try:
        with open(results_file, 'w') as f:
            json.dump({
                "summary": {
                    "total_tests": tester.tests_run,
                    "passed_tests": tester.tests_passed,
                    "failed_tests": tester.tests_run - tester.tests_passed,
                    "success_rate": (tester.tests_passed / tester.tests_run * 100) if tester.tests_run > 0 else 0,
                    "timestamp": datetime.now().isoformat(),
                    "test_url": tester.base_url
                },
                "test_results": tester.test_results
            }, f, indent=2)
        print(f"📄 Test results saved to: {results_file}")
    except Exception as e:
        print(f"⚠️  Could not save results: {e}")
    
    return 0 if success else 1

if __name__ == "__main__":
    exit_code = main()
    sys.exit(exit_code)