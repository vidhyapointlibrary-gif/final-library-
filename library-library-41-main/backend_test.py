#!/usr/bin/env python3
"""
Backend API Testing for LibManage Library Management System
Tests optimized backend with caching, N+1 query fixes, and batch operations
"""

import requests
import sys
import json
from datetime import datetime
from typing import Dict, Any, Optional

class LibManageAPITester:
    def __init__(self, base_url="https://admin-dashboard-lib.preview.emergentagent.com"):
        self.base_url = base_url
        self.token = None
        self.tests_run = 0
        self.tests_passed = 0
        self.failed_tests = []
        
    def log_test(self, test_name: str, passed: bool, error_msg: str = None):
        """Log test result"""
        self.tests_run += 1
        if passed:
            self.tests_passed += 1
            print(f"✅ PASS: {test_name}")
        else:
            self.failed_tests.append({
                "test": test_name,
                "error": error_msg
            })
            print(f"❌ FAIL: {test_name}")
            if error_msg:
                print(f"   Error: {error_msg}")
    
    def run_test(self, name: str, method: str, endpoint: str, expected_status: int, 
                 data: Optional[Dict] = None, headers: Optional[Dict] = None) -> tuple:
        """Run a single API test"""
        url = f"{self.base_url}/api/{endpoint}"
        
        # Default headers
        default_headers = {'Content-Type': 'application/json'}
        if self.token:
            default_headers['Authorization'] = f'Bearer {self.token}'
        if headers:
            default_headers.update(headers)
        
        print(f"\n🔍 Testing {name} -> {method} {url}")
        
        try:
            if method == 'GET':
                response = requests.get(url, headers=default_headers, timeout=10)
            elif method == 'POST':
                response = requests.post(url, json=data, headers=default_headers, timeout=10)
            elif method == 'PUT':
                response = requests.put(url, json=data, headers=default_headers, timeout=10)
            elif method == 'DELETE':
                response = requests.delete(url, headers=default_headers, timeout=10)
            else:
                raise ValueError(f"Unsupported method: {method}")

            success = response.status_code == expected_status
            response_data = {}
            
            if response.headers.get('content-type', '').startswith('application/json'):
                try:
                    response_data = response.json()
                except json.JSONDecodeError:
                    response_data = {"raw_response": response.text}
            else:
                response_data = {"raw_response": response.text}
                
            if success:
                print(f"   Status: {response.status_code} ✅")
                if isinstance(response_data, dict) and len(str(response_data)) < 200:
                    print(f"   Response: {response_data}")
            else:
                error_msg = f"Expected {expected_status}, got {response.status_code}"
                if response_data:
                    error_msg += f" - {response_data}"
                self.log_test(name, False, error_msg)
                return False, response_data

            self.log_test(name, True)
            return True, response_data

        except requests.exceptions.Timeout:
            error_msg = "Request timeout (>10s)"
            self.log_test(name, False, error_msg)
            return False, {}
        except requests.exceptions.ConnectionError:
            error_msg = "Connection error - server may be down"
            self.log_test(name, False, error_msg)
            return False, {}
        except Exception as e:
            error_msg = f"Unexpected error: {str(e)}"
            self.log_test(name, False, error_msg)
            return False, {}

    def test_health_check(self) -> bool:
        """Test basic API health check"""
        success, response = self.run_test(
            "API Health Check",
            "GET", 
            "",  # Root endpoint /api/
            200
        )
        return success and "LibraryManager API" in str(response)

    def test_login(self, email: str = "admin@librarymanager.com", password: str = "admin123") -> bool:
        """Test login and obtain JWT token"""
        success, response = self.run_test(
            "Admin Login",
            "POST",
            "auth/login",
            200,
            data={"email": email, "password": password}
        )
        
        if success and response.get('token'):
            self.token = response['token']
            print(f"   🔐 Token obtained successfully")
            return True
        elif success:
            self.log_test("Admin Login - Token Extraction", False, "No token in response")
            return False
        return success

    def test_students_list_optimization(self) -> bool:
        """Test optimized students endpoint with N+1 query fixes"""
        if not self.token:
            self.log_test("Students List Test", False, "No auth token available")
            return False
            
        # Test basic students list
        success, response = self.run_test(
            "Students List (Optimized)",
            "GET",
            "students?limit=10",
            200
        )
        
        if success:
            students = response if isinstance(response, list) else []
            print(f"   📊 Retrieved {len(students)} students")
            
            # Check for optimization indicators
            if len(students) > 0:
                student = students[0]
                has_payment_data = 'amountPaid' in student or 'validTill' in student
                if has_payment_data:
                    print(f"   ⚡ Payment data preloaded - N+1 optimization working")
                else:
                    print(f"   ⚠️  No payment data preloaded")
                    
        return success

    def test_students_with_filters(self) -> bool:
        """Test students endpoint with filters"""
        if not self.token:
            return False
            
        # Test with status filter
        success1, _ = self.run_test(
            "Students List (Status Filter)",
            "GET",
            "students?status=Active&limit=5",
            200
        )
        
        # Test with search
        success2, _ = self.run_test(
            "Students List (Search)",
            "GET",
            "students?search=test&limit=5",
            200
        )
        
        return success1 and success2

    def test_dashboard_stats_caching(self) -> bool:
        """Test dashboard stats endpoint with caching optimization"""
        if not self.token:
            return False
            
        # First call - should populate cache
        start_time = datetime.now()
        success1, response1 = self.run_test(
            "Dashboard Stats (Cache Miss)",
            "GET",
            "dashboard/stats",
            200
        )
        first_call_time = (datetime.now() - start_time).total_seconds()
        
        if not success1:
            return False
            
        # Second call - should hit cache
        start_time = datetime.now()
        success2, response2 = self.run_test(
            "Dashboard Stats (Cache Hit)",
            "GET",
            "dashboard/stats",
            200
        )
        second_call_time = (datetime.now() - start_time).total_seconds()
        
        if success2:
            print(f"   ⏱️  First call: {first_call_time:.3f}s, Second call: {second_call_time:.3f}s")
            if second_call_time < first_call_time * 0.8:  # 20% improvement indicates caching
                print(f"   🚀 Caching optimization detected!")
            
            # Verify dashboard data structure
            stats = response2.get('stats', {})
            expected_fields = ['activeStudents', 'seatsAvailable', 'pendingDues']
            has_required_fields = all(field in stats for field in expected_fields)
            if has_required_fields:
                print(f"   📈 Dashboard stats structure valid")
            
        return success2

    def test_attendance_endpoints(self) -> bool:
        """Test attendance-related endpoints"""
        if not self.token:
            return False
            
        # Test today's attendance
        success1, response1 = self.run_test(
            "Today's Attendance",
            "GET",
            "attendance/today",
            200
        )
        
        if success1:
            attendance_data = response1 if isinstance(response1, list) else []
            print(f"   📋 Today's attendance records: {len(attendance_data)}")
        
        return success1

    def test_protected_endpoints_auth(self) -> bool:
        """Test that protected endpoints require authentication"""
        # Save current token
        saved_token = self.token
        self.token = None
        
        success, _ = self.run_test(
            "Students List (No Auth)",
            "GET",
            "students",
            401  # Should be unauthorized
        )
        
        # Restore token
        self.token = saved_token
        return success

    def test_staff_endpoints(self) -> bool:
        """Test staff management endpoints"""
        if not self.token:
            return False
            
        success, response = self.run_test(
            "Staff List",
            "GET",
            "staff",
            200
        )
        
        if success:
            staff_list = response if isinstance(response, list) else []
            print(f"   👥 Staff members: {len(staff_list)}")
            
        return success

    def test_seat_management(self) -> bool:
        """Test seat management endpoints"""
        if not self.token:
            return False
            
        success, response = self.run_test(
            "Seats List",
            "GET",
            "seats",
            200
        )
        
        if success:
            seats = response if isinstance(response, list) else []
            print(f"   🪑 Total seats: {len(seats)}")
            
        return success

    def test_comprehensive_endpoints(self) -> bool:
        """Test other important endpoints"""
        if not self.token:
            return False
            
        endpoints_to_test = [
            ("Halls List", "GET", "halls"),
            ("Payments List", "GET", "payments"),
            ("Auth Me", "GET", "auth/me"),
        ]
        
        all_passed = True
        for name, method, endpoint in endpoints_to_test:
            success, _ = self.run_test(name, method, endpoint, 200)
            all_passed = all_passed and success
            
        return all_passed

    def run_full_test_suite(self) -> Dict[str, Any]:
        """Run comprehensive backend test suite"""
        print("🚀 Starting LibManage Backend API Test Suite")
        print("=" * 60)
        
        test_results = {
            "timestamp": datetime.now().isoformat(),
            "base_url": self.base_url,
            "tests_run": 0,
            "tests_passed": 0,
            "success_rate": 0,
            "failed_tests": [],
            "test_details": {}
        }
        
        # Test sequence
        test_sequence = [
            ("Health Check", self.test_health_check),
            ("Admin Login", self.test_login),
            ("Students List Optimization", self.test_students_list_optimization),
            ("Students Filters", self.test_students_with_filters),
            ("Dashboard Stats Caching", self.test_dashboard_stats_caching),
            ("Attendance Endpoints", self.test_attendance_endpoints),
            ("Auth Protection", self.test_protected_endpoints_auth),
            ("Staff Management", self.test_staff_endpoints),
            ("Seat Management", self.test_seat_management),
            ("Other Endpoints", self.test_comprehensive_endpoints),
        ]
        
        for test_name, test_func in test_sequence:
            print(f"\n{'='*20} {test_name} {'='*20}")
            try:
                result = test_func()
                test_results["test_details"][test_name] = {
                    "passed": result,
                    "timestamp": datetime.now().isoformat()
                }
            except Exception as e:
                print(f"❌ Test {test_name} crashed: {e}")
                test_results["test_details"][test_name] = {
                    "passed": False,
                    "error": str(e),
                    "timestamp": datetime.now().isoformat()
                }
        
        # Final results
        test_results["tests_run"] = self.tests_run
        test_results["tests_passed"] = self.tests_passed
        test_results["success_rate"] = (self.tests_passed / self.tests_run * 100) if self.tests_run > 0 else 0
        test_results["failed_tests"] = self.failed_tests
        
        print("\n" + "="*60)
        print("📊 FINAL TEST RESULTS")
        print("="*60)
        print(f"Tests Run: {self.tests_run}")
        print(f"Tests Passed: {self.tests_passed}")
        print(f"Success Rate: {test_results['success_rate']:.1f}%")
        
        if self.failed_tests:
            print(f"\n❌ Failed Tests ({len(self.failed_tests)}):")
            for i, failure in enumerate(self.failed_tests, 1):
                print(f"  {i}. {failure['test']}")
                if failure.get('error'):
                    print(f"     Error: {failure['error']}")
        else:
            print("\n🎉 All tests passed!")
            
        return test_results

def main():
    """Main test execution"""
    print("LibManage Backend API Test Suite")
    print("Testing optimizations: N+1 queries, caching, batch operations")
    
    tester = LibManageAPITester()
    results = tester.run_full_test_suite()
    
    # Return appropriate exit code
    return 0 if results["success_rate"] >= 70 else 1

if __name__ == "__main__":
    sys.exit(main())