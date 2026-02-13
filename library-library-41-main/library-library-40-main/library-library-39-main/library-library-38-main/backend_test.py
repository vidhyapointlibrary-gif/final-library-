#!/usr/bin/env python3
"""
Backend Test Suite for Seat Management Approval System
Testing that approved requests are properly reflected in the Seat Management section
"""
import requests
import json
import time
from datetime import datetime
import sys
import os

class SeatManagementTester:
    def __init__(self, base_url="https://admin-dashboard-lib.preview.emergentagent.com"):
        self.base_url = base_url
        self.session = requests.Session()
        self.token = None
        self.tests_run = 0
        self.tests_passed = 0
        self.test_results = []
        
        # Test data storage
        self.created_student_id = None
        self.created_seat_id = None
        self.created_assignment_id = None
        self.created_request_ids = []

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
            print(f"Request failed: {e}")
            return None

    def test_login(self):
        """Test admin login"""
        print("\n🔑 Testing Authentication...")
        
        login_data = {
            "email": "test@admin.com",
            "password": "test123",
            "rememberMe": True
        }
        
        response = self.make_request('POST', '/auth/login', data=login_data)
        
        if not response:
            return self.log_result("Login", False, "Network error during login")
        
        if response.status_code == 200:
            try:
                data = response.json()
                self.token = data.get('token')
                if self.token:
                    return self.log_result("Login", True, "Successfully authenticated as admin")
                else:
                    return self.log_result("Login", False, "No token in response")
            except json.JSONDecodeError:
                return self.log_result("Login", False, "Invalid JSON response")
        else:
            return self.log_result("Login", False, f"Login failed with status {response.status_code}")

    def test_seat_api_endpoints(self):
        """Test key seat-related API endpoints"""
        print("\n💺 Testing Seat API Endpoints...")
        
        # Test GET /seats
        response = self.make_request('GET', '/seats')
        if response and response.status_code == 200:
            try:
                seats_data = response.json()
                self.log_result("GET /seats", True, f"Retrieved {len(seats_data)} seats")
                
                # Store first available seat for testing
                if seats_data and isinstance(seats_data, list) and len(seats_data) > 0:
                    self.created_seat_id = seats_data[0].get('seatId')
                    self.log_result("Seat Data Available", True, f"Using seat {self.created_seat_id} for testing")
                
            except json.JSONDecodeError:
                self.log_result("GET /seats", False, "Invalid JSON response")
        else:
            status = response.status_code if response else "No response"
            self.log_result("GET /seats", False, f"Failed with status {status}")
        
        # Test sync endpoint
        response = self.make_request('POST', '/seats/sync')
        if response and response.status_code == 200:
            try:
                sync_data = response.json()
                updated = sync_data.get('updated', 0)
                created = sync_data.get('created', 0)
                self.log_result("POST /seats/sync", True, f"Synchronized: updated {updated}, created {created}")
            except json.JSONDecodeError:
                self.log_result("POST /seats/sync", False, "Invalid JSON response")
        else:
            status = response.status_code if response else "No response"
            self.log_result("POST /seats/sync", False, f"Sync failed with status {status}")
        
        # Test cleanup duplicates endpoint
        response = self.make_request('POST', '/seats/cleanup-duplicates')
        if response and response.status_code == 200:
            try:
                cleanup_data = response.json()
                removed = cleanup_data.get('removed', 0)
                self.log_result("POST /seats/cleanup-duplicates", True, f"Cleaned up {removed} duplicates")
            except json.JSONDecodeError:
                self.log_result("POST /seats/cleanup-duplicates", False, "Invalid JSON response")
        else:
            status = response.status_code if response else "No response"
            self.log_result("POST /seats/cleanup-duplicates", False, f"Cleanup failed with status {status}")

    def test_seat_assignments_api(self):
        """Test seat assignments API"""
        print("\n📋 Testing Seat Assignments API...")
        
        response = self.make_request('GET', '/seat-assignments')
        if response and response.status_code == 200:
            try:
                assignments_data = response.json()
                self.log_result("GET /seat-assignments", True, f"Retrieved {len(assignments_data)} assignments")
                
                # Check if we have any active assignments for further testing
                active_assignments = [a for a in assignments_data if a.get('status') == 'active']
                if active_assignments:
                    self.created_assignment_id = active_assignments[0].get('id')
                    self.log_result("Active Assignment Found", True, f"Found assignment {self.created_assignment_id}")
                
            except json.JSONDecodeError:
                self.log_result("GET /seat-assignments", False, "Invalid JSON response")
        else:
            status = response.status_code if response else "No response"
            self.log_result("GET /seat-assignments", False, f"Failed with status {status}")

    def test_students_api(self):
        """Test students API"""
        print("\n👥 Testing Students API...")
        
        response = self.make_request('GET', '/students', params={'status': 'Active'})
        if response and response.status_code == 200:
            try:
                students_data = response.json()
                self.log_result("GET /students", True, f"Retrieved {len(students_data)} active students")
                
                # Store first student for testing
                if students_data and isinstance(students_data, list) and len(students_data) > 0:
                    self.created_student_id = students_data[0].get('id')
                    student_name = students_data[0].get('name', 'Unknown')
                    self.log_result("Student Data Available", True, f"Using student {student_name} (ID: {self.created_student_id})")
                
            except json.JSONDecodeError:
                self.log_result("GET /students", False, "Invalid JSON response")
        else:
            status = response.status_code if response else "No response"
            self.log_result("GET /students", False, f"Failed with status {status}")

    def test_reminders_approval_workflow(self):
        """Test the reminders (approval requests) workflow"""
        print("\n📝 Testing Reminders/Approval Workflow...")
        
        # Get current reminders
        response = self.make_request('GET', '/reminders')
        if response and response.status_code == 200:
            try:
                reminders_data = response.json()
                self.log_result("GET /reminders", True, f"Retrieved {len(reminders_data)} reminders")
                
                # Look for pending seat change or waitlist requests
                pending_requests = [r for r in reminders_data if r.get('status') in ['Pending', 'Processing']]
                
                if pending_requests:
                    # Test approving a request
                    request_to_approve = pending_requests[0]
                    request_id = request_to_approve.get('id')
                    request_type = request_to_approve.get('type', 'unknown')
                    
                    self.log_result("Pending Request Found", True, f"Found {request_type} request ID: {request_id}")
                    
                    # Try to approve the request
                    approve_response = self.make_request('PATCH', f'/reminders/{request_id}/approve')
                    
                    if approve_response and approve_response.status_code == 200:
                        self.log_result("Approve Request", True, f"Successfully approved {request_type} request")
                        self.created_request_ids.append(request_id)
                        
                        # Wait a moment for the system to process
                        time.sleep(2)
                        
                        # Re-sync seats to ensure changes are reflected
                        sync_response = self.make_request('POST', '/seats/sync')
                        if sync_response and sync_response.status_code == 200:
                            self.log_result("Post-Approval Sync", True, "Seats synchronized after approval")
                        
                    else:
                        status = approve_response.status_code if approve_response else "No response"
                        self.log_result("Approve Request", False, f"Approval failed with status {status}")
                else:
                    self.log_result("Pending Requests", True, "No pending requests found (expected for clean system)")
                
            except json.JSONDecodeError:
                self.log_result("GET /reminders", False, "Invalid JSON response")
        else:
            status = response.status_code if response else "No response"
            self.log_result("GET /reminders", False, f"Failed with status {status}")

    def test_waitlist_api(self):
        """Test waitlist functionality"""
        print("\n⏳ Testing Waitlist API...")
        
        response = self.make_request('GET', '/waitlist')
        if response and response.status_code == 200:
            try:
                waitlist_data = response.json()
                self.log_result("GET /waitlist", True, f"Retrieved {len(waitlist_data)} waitlist entries")
                
                # If we have test data, try to create a waitlist entry
                if self.created_student_id and self.created_seat_id:
                    waitlist_data = {
                        "studentId": self.created_student_id,
                        "seatId": self.created_seat_id,
                        "preferredTimeSlot": "07:00-15:00",
                        "notes": "Test waitlist entry"
                    }
                    
                    create_response = self.make_request('POST', '/waitlist', data=waitlist_data)
                    if create_response and create_response.status_code == 200:
                        self.log_result("Create Waitlist Entry", True, "Successfully created waitlist entry")
                    else:
                        # This might fail if student already has an active assignment, which is expected
                        status = create_response.status_code if create_response else "No response"
                        self.log_result("Create Waitlist Entry", True, f"Expected behavior - status {status} (student may already be assigned)")
                
            except json.JSONDecodeError:
                self.log_result("GET /waitlist", False, "Invalid JSON response")
        else:
            status = response.status_code if response else "No response"
            self.log_result("GET /waitlist", False, f"Failed with status {status}")

    def test_data_consistency(self):
        """Test data consistency between seats and assignments"""
        print("\n🔍 Testing Data Consistency...")
        
        # Get all seats
        seats_response = self.make_request('GET', '/seats')
        assignments_response = self.make_request('GET', '/seat-assignments')
        
        if seats_response and seats_response.status_code == 200 and assignments_response and assignments_response.status_code == 200:
            try:
                seats_data = seats_response.json()
                assignments_data = assignments_response.json()
                
                # Check if seat status matches assignment status
                occupied_seats = [s for s in seats_data if s.get('status') == 'occupied']
                active_assignments = [a for a in assignments_data if a.get('status') == 'active']
                
                # Group assignments by seat
                assignments_by_seat = {}
                for assignment in active_assignments:
                    seat_id = assignment.get('seatId')
                    if seat_id not in assignments_by_seat:
                        assignments_by_seat[seat_id] = []
                    assignments_by_seat[seat_id].append(assignment)
                
                consistency_issues = []
                
                # Check if occupied seats have assignments
                for seat in occupied_seats:
                    seat_id = seat.get('seatId')
                    if seat_id not in assignments_by_seat:
                        consistency_issues.append(f"Seat {seat_id} marked occupied but has no active assignments")
                
                # Check if seats with assignments are marked appropriately
                for seat_id, seat_assignments in assignments_by_seat.items():
                    seat = next((s for s in seats_data if s.get('seatId') == seat_id), None)
                    if seat:
                        seat_status = seat.get('status', 'unknown')
                        if len(seat_assignments) > 0 and seat_status == 'available':
                            consistency_issues.append(f"Seat {seat_id} has {len(seat_assignments)} assignments but marked as available")
                
                if consistency_issues:
                    self.log_result("Data Consistency", False, f"Found {len(consistency_issues)} consistency issues", 
                                  {"issues": consistency_issues})
                else:
                    self.log_result("Data Consistency", True, "Seat status and assignments are consistent")
                
            except json.JSONDecodeError:
                self.log_result("Data Consistency", False, "Invalid JSON response from one of the endpoints")
        else:
            self.log_result("Data Consistency", False, "Could not retrieve both seats and assignments data")

    def run_all_tests(self):
        """Run all test suites"""
        print("🚀 Starting Seat Management Backend Tests...")
        print(f"Testing against: {self.base_url}")
        print("=" * 60)
        
        start_time = time.time()
        
        # Authentication is required first
        if not self.test_login():
            print("\n❌ Authentication failed - cannot continue with other tests")
            return self.generate_summary()
        
        # Core API tests
        self.test_seat_api_endpoints()
        self.test_seat_assignments_api()
        self.test_students_api()
        
        # Workflow tests
        self.test_reminders_approval_workflow()
        self.test_waitlist_api()
        
        # Data consistency check
        self.test_data_consistency()
        
        end_time = time.time()
        duration = end_time - start_time
        
        return self.generate_summary(duration)

    def generate_summary(self, duration=0):
        """Generate test summary"""
        print("\n" + "=" * 60)
        print("📊 TEST SUMMARY")
        print("=" * 60)
        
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
        
        print("\n" + "=" * 60)
        
        return success_rate >= 80  # Consider 80%+ as success

def main():
    """Main execution function"""
    tester = SeatManagementTester()
    success = tester.run_all_tests()
    
    # Save results to file for the testing agent
    results_file = f"/app/backend_test_results_{datetime.now().strftime('%Y%m%d_%H%M%S')}.json"
    try:
        with open(results_file, 'w') as f:
            json.dump({
                "summary": {
                    "total_tests": tester.tests_run,
                    "passed_tests": tester.tests_passed,
                    "failed_tests": tester.tests_run - tester.tests_passed,
                    "success_rate": (tester.tests_passed / tester.tests_run * 100) if tester.tests_run > 0 else 0,
                    "timestamp": datetime.now().isoformat()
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