#!/usr/bin/env python3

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
        self.session = requests.Session()
        
        # Demo credentials from review request
        self.demo_email = "admin@librarymanager.com"
        self.demo_password = "admin123"

    def log_result(self, test_name: str, success: bool, details: str = ""):
        """Log test result"""
        self.tests_run += 1
        if success:
            self.tests_passed += 1
            print(f"✅ {test_name}: PASSED")
        else:
            self.failed_tests.append({"test": test_name, "details": details})
            print(f"❌ {test_name}: FAILED - {details}")

    def make_request(self, method: str, endpoint: str, data: Optional[Dict] = None, 
                    expected_status: int = 200, auth_required: bool = True) -> tuple[bool, Dict]:
        """Make API request and return success status and response data"""
        url = f"{self.base_url}/api/{endpoint}"
        headers = {'Content-Type': 'application/json'}
        
        if auth_required and self.token:
            headers['Authorization'] = f'Bearer {self.token}'

        try:
            if method == 'GET':
                response = self.session.get(url, headers=headers)
            elif method == 'POST':
                response = self.session.post(url, json=data, headers=headers)
            elif method == 'PUT':
                response = self.session.put(url, json=data, headers=headers)
            elif method == 'PATCH':
                response = self.session.patch(url, json=data, headers=headers)
            elif method == 'DELETE':
                response = self.session.delete(url, headers=headers)
            else:
                return False, {"error": f"Unsupported method: {method}"}

            success = response.status_code == expected_status
            try:
                response_data = response.json()
            except:
                response_data = {"status_code": response.status_code, "text": response.text}

            return success, response_data

        except Exception as e:
            return False, {"error": str(e)}

    def test_root_endpoint(self):
        """Test API root endpoint"""
        success, data = self.make_request('GET', '', auth_required=False)
        self.log_result("API Root Endpoint", success, 
                       "" if success else f"Status: {data.get('status_code', 'Unknown')}")
        return success

    def test_login(self):
        """Test login with demo credentials"""
        login_data = {
            "email": self.demo_email,
            "password": self.demo_password,
            "rememberMe": True
        }
        
        success, data = self.make_request('POST', 'auth/login', login_data, auth_required=False)
        
        if success and 'token' in data:
            self.token = data['token']
            self.log_result("Login Authentication", True)
            return True
        else:
            self.log_result("Login Authentication", False, 
                           f"Response: {data}")
            return False

    def test_get_current_user(self):
        """Test getting current user info"""
        success, data = self.make_request('GET', 'auth/me')
        self.log_result("Get Current User", success,
                       "" if success else f"Response: {data}")
        return success

    def test_dashboard_stats(self):
        """Test dashboard statistics endpoint"""
        success, data = self.make_request('GET', 'dashboard/stats')
        
        if success:
            # Check if stats object exists and has required fields
            if 'stats' in data:
                stats = data['stats']
                required_fields = ['activeStudents', 'totalSeats', 'pendingDues']
                missing_fields = [field for field in required_fields if field not in stats]
                
                if missing_fields:
                    self.log_result("Dashboard Stats", False, 
                                   f"Missing fields in stats: {missing_fields}")
                    return False
                else:
                    self.log_result("Dashboard Stats", True)
                    return True
            else:
                self.log_result("Dashboard Stats", False, "Missing 'stats' object in response")
                return False
        else:
            self.log_result("Dashboard Stats", False, f"Response: {data}")
            return False

    def test_students_list(self):
        """Test getting students list"""
        success, data = self.make_request('GET', 'students')
        
        if success:
            if isinstance(data, list):
                self.log_result("Students List", True, f"Found {len(data)} students")
                return True
            else:
                self.log_result("Students List", False, "Response is not a list")
                return False
        else:
            self.log_result("Students List", False, f"Response: {data}")
            return False

    def test_payments_list(self):
        """Test getting payments/invoices list"""
        success, data = self.make_request('GET', 'payments')
        
        if success:
            if isinstance(data, list):
                self.log_result("Payments/Invoices List", True, f"Found {len(data)} payments")
                return True
            else:
                self.log_result("Payments/Invoices List", False, "Response is not a list")
                return False
        else:
            self.log_result("Payments/Invoices List", False, f"Response: {data}")
            return False

    def test_attendance_records(self):
        """Test getting attendance records"""
        success, data = self.make_request('GET', 'attendance')
        
        if success:
            if isinstance(data, list):
                self.log_result("Attendance Records", True, f"Found {len(data)} records")
                return True
            else:
                self.log_result("Attendance Records", False, "Response is not a list")
                return False
        else:
            self.log_result("Attendance Records", False, f"Response: {data}")
            return False

    def test_seats_list(self):
        """Test getting seats list"""
        success, data = self.make_request('GET', 'seats')
        
        if success:
            if isinstance(data, list):
                self.log_result("Seats List", True, f"Found {len(data)} seats")
                return True
            else:
                self.log_result("Seats List", False, "Response is not a list")
                return False
        else:
            self.log_result("Seats List", False, f"Response: {data}")
            return False

    def test_staff_list(self):
        """Test getting staff list"""
        success, data = self.make_request('GET', 'staff')
        
        if success:
            if isinstance(data, list):
                self.log_result("Staff List", True, f"Found {len(data)} staff members")
                return True
            else:
                self.log_result("Staff List", False, "Response is not a list")
                return False
        else:
            self.log_result("Staff List", False, f"Response: {data}")
            return False

    def test_halls_list(self):
        """Test getting halls list"""
        success, data = self.make_request('GET', 'halls')
        
        if success:
            if isinstance(data, list):
                self.log_result("Halls List", True, f"Found {len(data)} halls")
                return True
            else:
                self.log_result("Halls List", False, "Response is not a list")
                return False
        else:
            self.log_result("Halls List", False, f"Response: {data}")
            return False

    def test_reminders_list(self):
        """Test getting reminders list"""
        success, data = self.make_request('GET', 'reminders')
        
        if success:
            if isinstance(data, list):
                self.log_result("Reminders List", True, f"Found {len(data)} reminders")
                return True
            else:
                self.log_result("Reminders List", False, "Response is not a list")
                return False
        else:
            self.log_result("Reminders List", False, f"Response: {data}")
            return False

    def test_expenses_list(self):
        """Test getting expenses list"""
        success, data = self.make_request('GET', 'expenses')
        
        if success:
            if isinstance(data, list):
                self.log_result("Expenses List", True, f"Found {len(data)} expenses")
                return True
            else:
                self.log_result("Expenses List", False, "Response is not a list")
                return False
        else:
            self.log_result("Expenses List", False, f"Response: {data}")
            return False

    def test_library_profile_get(self):
        """Test getting library profile and check for completionPercentage field"""
        success, data = self.make_request('GET', 'library-profile', expected_status=200)
        
        if success:
            # Check if completionPercentage field is present
            if 'completionPercentage' in data:
                self.log_result("Library Profile Get - completionPercentage field", True, 
                               f"completionPercentage: {data['completionPercentage']}%")
            else:
                self.log_result("Library Profile Get - completionPercentage field", False, 
                               "completionPercentage field missing from response")
            
            self.log_result("Library Profile Get", True, "Profile exists")
            return True, data
        else:
            # Check if it's a 404 (no profile exists yet)
            if data.get('status_code') == 404:
                self.log_result("Library Profile Get", True, "No profile exists yet (expected)")
                return True, None
            else:
                self.log_result("Library Profile Get", False, f"Response: {data}")
                return False, None

    def test_library_profile_create(self):
        """Test creating a library profile"""
        profile_data = {
            "ownerName": "Test Owner",
            "ownerEmail": "owner@test.com",
            "ownerPhone": "9876543210",
            "libraryName": "Test Library",
            "address": "123 Test Street",
            "city": "Test City",
            "state": "Maharashtra",
            "pincode": "400001",
            "totalSeats": 50,
            "workingDays": "Monday - Sunday",
            "registrationFee": 500
        }
        
        success, data = self.make_request('POST', 'library-profile', profile_data, expected_status=201)
        
        if success:
            self.log_result("Library Profile Create", True, "Profile created successfully")
            return True, data
        else:
            self.log_result("Library Profile Create", False, f"Response: {data}")
            return False, None

    def test_library_profile_update(self):
        """Test updating library profile (upsert functionality)"""
        update_data = {
            "libraryName": "Updated Test Library",
            "totalSeats": 75,
            "googleMapLink": "https://maps.google.com/updated-library"
        }
        
        success, data = self.make_request('PUT', 'library-profile', update_data)
        
        if success:
            # Check if googleMapLink was saved correctly
            if 'googleMapLink' in data and data['googleMapLink'] == update_data['googleMapLink']:
                self.log_result("Library Profile Update - googleMapLink field", True, 
                               f"googleMapLink saved correctly: {data['googleMapLink']}")
            else:
                self.log_result("Library Profile Update - googleMapLink field", False, 
                               "googleMapLink not saved correctly")
            
            # Check if completionPercentage is calculated and returned
            if 'completionPercentage' in data:
                self.log_result("Library Profile Update - completionPercentage calculation", True, 
                               f"completionPercentage calculated: {data['completionPercentage']}%")
            else:
                self.log_result("Library Profile Update - completionPercentage calculation", False, 
                               "completionPercentage not calculated in update response")
            
            self.log_result("Library Profile Update", True, "Profile updated successfully")
            return True
        else:
            self.log_result("Library Profile Update", False, f"Response: {data}")
            return False

    def test_library_profile_patch(self):
        """Test PATCH endpoint for partial updates"""
        # Test partial update with just one field
        patch_data = {
            "ownerPhone": "9999888777"
        }
        
        success, data = self.make_request('PATCH', 'library-profile', patch_data)
        
        if success:
            # Check if the field was updated
            if 'ownerPhone' in data and data['ownerPhone'] == patch_data['ownerPhone']:
                self.log_result("Library Profile PATCH - Partial Update", True, 
                               f"ownerPhone updated correctly: {data['ownerPhone']}")
            else:
                self.log_result("Library Profile PATCH - Partial Update", False, 
                               "ownerPhone not updated correctly")
            
            # Check if completionPercentage is returned
            if 'completionPercentage' in data:
                self.log_result("Library Profile PATCH - completionPercentage", True, 
                               f"completionPercentage returned: {data['completionPercentage']}%")
            else:
                self.log_result("Library Profile PATCH - completionPercentage", False, 
                               "completionPercentage not returned in PATCH response")
            
            # Check if missingFields is returned
            if 'missingFields' in data:
                self.log_result("Library Profile PATCH - missingFields", True, 
                               f"missingFields returned: {data['missingFields']}")
            else:
                self.log_result("Library Profile PATCH - missingFields", False, 
                               "missingFields not returned in PATCH response")
            
            self.log_result("Library Profile PATCH", True, "PATCH endpoint working correctly")
            return True
        else:
            self.log_result("Library Profile PATCH", False, f"Response: {data}")
            return False

    def test_library_profile_upsert(self):
        """Test library profile upsert functionality (creates if not exists)"""
        # First, try to delete any existing profile to test upsert
        self.make_request('DELETE', 'library-profile', expected_status=200)
        
        # Now test upsert with PUT (should create new profile)
        upsert_data = {
            "ownerName": "Upsert Test Owner",
            "ownerEmail": "upsert@test.com",
            "ownerPhone": "9876543210",
            "libraryName": "Upsert Test Library",
            "address": "123 Upsert Street",
            "city": "Upsert City",
            "state": "Maharashtra",
            "googleMapLink": "https://maps.google.com/upsert-library"
        }
        
        success, data = self.make_request('PUT', 'library-profile', upsert_data)
        
        if success:
            # Check if profile was created (upsert functionality)
            if data and 'id' in data:
                self.log_result("Library Profile Upsert - Create if not exists", True, 
                               "Profile created via PUT (upsert)")
                
                # Check if completionPercentage is calculated
                if 'completionPercentage' in data:
                    self.log_result("Library Profile Upsert - completionPercentage", True, 
                                   f"completionPercentage: {data['completionPercentage']}%")
                else:
                    self.log_result("Library Profile Upsert - completionPercentage", False, 
                                   "completionPercentage missing from upsert response")
                
                return True, data
            else:
                self.log_result("Library Profile Upsert - Create if not exists", False, 
                               "Profile not created via PUT")
                return False, None
        else:
            self.log_result("Library Profile Upsert - Create if not exists", False, f"Response: {data}")
            return False, None

    def test_library_profile_completion_calculation(self):
        """Test backend completion percentage calculation with different field combinations"""
        
        # Delete existing profile to start fresh
        self.make_request('DELETE', 'library-profile', expected_status=200)
        
        # Test with minimal required fields (should be low percentage)
        minimal_data = {
            "ownerName": "Minimal Owner",
            "ownerEmail": "minimal@test.com",
            "libraryName": "Minimal Library"
            # Missing: ownerPhone, address, city, state (4 out of 7 fields missing)
        }
        
        success, data = self.make_request('PUT', 'library-profile', minimal_data)
        if success and 'completionPercentage' in data:
            minimal_percentage = data['completionPercentage']
            self.log_result("Backend Completion Calculation - Minimal Fields", True, 
                           f"Minimal completion: {minimal_percentage}% (3/7 fields)")
        else:
            self.log_result("Backend Completion Calculation - Minimal Fields", False, 
                           "Failed to get completion percentage for minimal profile")
            return False
        
        # Delete and create new profile for partial test
        self.make_request('DELETE', 'library-profile', expected_status=200)
        
        # Test with more fields (should be higher percentage)
        partial_data = {
            "ownerName": "Partial Owner",
            "ownerEmail": "partial@test.com",
            "ownerPhone": "9876543210",
            "libraryName": "Partial Library",
            "address": "123 Partial Street"
            # Missing: city, state (2 out of 7 fields missing)
        }
        
        success, data = self.make_request('PUT', 'library-profile', partial_data)
        if success and 'completionPercentage' in data:
            partial_percentage = data['completionPercentage']
            self.log_result("Backend Completion Calculation - Partial Fields", True, 
                           f"Partial completion: {partial_percentage}% (5/7 fields)")
        else:
            self.log_result("Backend Completion Calculation - Partial Fields", False, 
                           "Failed to get completion percentage for partial profile")
            return False
        
        # Delete and create new profile for complete test
        self.make_request('DELETE', 'library-profile', expected_status=200)
        
        # Test with all required fields (should be 100%)
        complete_data = {
            "ownerName": "Complete Owner",
            "ownerEmail": "complete@test.com",
            "ownerPhone": "9876543210",
            "libraryName": "Complete Library",
            "address": "123 Complete Street",
            "city": "Complete City",
            "state": "Maharashtra",
            "googleMapLink": "https://maps.google.com/complete-library"
        }
        
        success, data = self.make_request('PUT', 'library-profile', complete_data)
        if success and 'completionPercentage' in data:
            complete_percentage = data['completionPercentage']
            self.log_result("Backend Completion Calculation - Complete Fields", True, 
                           f"Complete completion: {complete_percentage}% (7/7 fields)")
            
            # Verify progression: minimal < partial < complete
            if minimal_percentage < partial_percentage <= complete_percentage:
                self.log_result("Backend Completion Calculation - Progression Logic", True, 
                               f"Completion increases correctly: {minimal_percentage}% < {partial_percentage}% <= {complete_percentage}%")
            else:
                self.log_result("Backend Completion Calculation - Progression Logic", False, 
                               f"Completion progression incorrect: {minimal_percentage}% -> {partial_percentage}% -> {complete_percentage}%")
            
            return True
        else:
            self.log_result("Backend Completion Calculation - Complete Fields", False, 
                           "Failed to get completion percentage for complete profile")
            return False

    def test_image_upload_endpoint(self):
        """Test image upload endpoint for library profile"""
        # Create a simple test image file in memory
        import io
        from PIL import Image
        
        # Create a small test image
        img = Image.new('RGB', (100, 100), color='red')
        img_bytes = io.BytesIO()
        img.save(img_bytes, format='JPEG')
        img_bytes.seek(0)
        
        # Test owner photo upload
        files = {'file': ('test_owner.jpg', img_bytes, 'image/jpeg')}
        data = {'imageType': 'owner_photo'}
        
        url = f"{self.base_url}/api/library-profile/upload-image"
        headers = {}
        if self.token:
            headers['Authorization'] = f'Bearer {self.token}'
        
        try:
            response = self.session.post(url, files=files, data=data, headers=headers)
            success = response.status_code == 200
            
            if success:
                response_data = response.json()
                if 'url' in response_data:
                    self.log_result("Image Upload - Owner Photo", True, f"Upload successful, URL: {response_data['url']}")
                    return True, response_data['url']
                else:
                    self.log_result("Image Upload - Owner Photo", False, "No URL in response")
                    return False, None
            else:
                self.log_result("Image Upload - Owner Photo", False, f"Status: {response.status_code}, Response: {response.text}")
                return False, None
                
        except Exception as e:
            self.log_result("Image Upload - Owner Photo", False, f"Exception: {str(e)}")
            return False, None

    def test_library_logo_upload(self):
        """Test library logo upload"""
        import io
        from PIL import Image
        
        # Create a small test image
        img = Image.new('RGB', (100, 100), color='blue')
        img_bytes = io.BytesIO()
        img.save(img_bytes, format='JPEG')
        img_bytes.seek(0)
        
        # Test library logo upload
        files = {'file': ('test_logo.jpg', img_bytes, 'image/jpeg')}
        data = {'imageType': 'library_logo'}
        
        url = f"{self.base_url}/api/library-profile/upload-image"
        headers = {}
        if self.token:
            headers['Authorization'] = f'Bearer {self.token}'
        
        try:
            response = self.session.post(url, files=files, data=data, headers=headers)
            success = response.status_code == 200
            
            if success:
                response_data = response.json()
                if 'url' in response_data:
                    self.log_result("Image Upload - Library Logo", True, f"Upload successful, URL: {response_data['url']}")
                    return True, response_data['url']
                else:
                    self.log_result("Image Upload - Library Logo", False, "No URL in response")
                    return False, None
            else:
                self.log_result("Image Upload - Library Logo", False, f"Status: {response.status_code}, Response: {response.text}")
                return False, None
                
        except Exception as e:
            self.log_result("Image Upload - Library Logo", False, f"Exception: {str(e)}")
            return False, None

    def test_change_password_endpoint(self):
        """Test change password API endpoint"""
        # Test with valid current password and new password
        change_password_data = {
            "currentPassword": self.demo_password,  # admin123
            "newPassword": "newpassword123"
        }
        
        success, data = self.make_request('POST', 'auth/change-password', change_password_data)
        
        if success:
            self.log_result("Change Password - Valid Request", True, "Password changed successfully")
            
            # Change it back to original for other tests
            change_back_data = {
                "currentPassword": "newpassword123",
                "newPassword": self.demo_password
            }
            self.make_request('POST', 'auth/change-password', change_back_data)
            return True
        else:
            self.log_result("Change Password - Valid Request", False, f"Response: {data}")
            return False

    def test_change_password_validation(self):
        """Test change password validation scenarios"""
        # Test with incorrect current password
        invalid_current_data = {
            "currentPassword": "wrongpassword",
            "newPassword": "newpassword123"
        }
        
        success, data = self.make_request('POST', 'auth/change-password', invalid_current_data, expected_status=401)
        
        if success:
            self.log_result("Change Password - Invalid Current Password", True, "Correctly rejected invalid current password")
        else:
            self.log_result("Change Password - Invalid Current Password", False, f"Expected 401, got: {data}")
        
        # Test with short new password
        short_password_data = {
            "currentPassword": self.demo_password,
            "newPassword": "123"  # Less than 6 characters
        }
        
        success, data = self.make_request('POST', 'auth/change-password', short_password_data, expected_status=400)
        
        if success:
            self.log_result("Change Password - Short Password", True, "Correctly rejected short password")
        else:
            self.log_result("Change Password - Short Password", False, f"Expected 400, got: {data}")
        
        # Test with same password
        same_password_data = {
            "currentPassword": self.demo_password,
            "newPassword": self.demo_password
        }
        
        success, data = self.make_request('POST', 'auth/change-password', same_password_data, expected_status=400)
        
        if success:
            self.log_result("Change Password - Same Password", True, "Correctly rejected same password")
            return True
        else:
            self.log_result("Change Password - Same Password", False, f"Expected 400, got: {data}")
            return False

    def test_deactivate_account_endpoint(self):
        """Test deactivate account API endpoint (without actually deactivating)"""
        # Test with incorrect password first
        invalid_deactivate_data = {
            "password": "wrongpassword",
            "reason": "Testing deactivation"
        }
        
        success, data = self.make_request('POST', 'auth/deactivate-account', invalid_deactivate_data, expected_status=401)
        
        if success:
            self.log_result("Deactivate Account - Invalid Password", True, "Correctly rejected invalid password")
        else:
            self.log_result("Deactivate Account - Invalid Password", False, f"Expected 401, got: {data}")
        
        # Test that the endpoint exists and is accessible with authentication
        # We'll test with missing required fields to avoid actually deactivating
        missing_fields_data = {}
        
        success, data = self.make_request('POST', 'auth/deactivate-account', missing_fields_data, expected_status=422)
        
        # If we get 422 (validation error) or 400 (bad request), the endpoint is working
        if success or data.get('status_code') in [400, 422]:
            self.log_result("Deactivate Account - Endpoint Available", True, "Endpoint is accessible and validates input")
            return True
        else:
            self.log_result("Deactivate Account - Endpoint Available", False, f"Unexpected response: {data}")
            return False

    def calculate_profile_completion(self, profile):
        """Calculate profile completion percentage (mirroring frontend logic)"""
        if not profile:
            return 0
            
        required_fields = [
            'ownerName', 'ownerEmail', 'ownerPhone', 'libraryName', 
            'address', 'city', 'state', 'totalSeats', 'pincode', 'workingDays'
        ]
        
        filled_count = 0
        for field in required_fields:
            value = profile.get(field)
            if value and str(value).strip() != '' and value != 0:
                filled_count += 1
        
        return round((filled_count / len(required_fields)) * 100)

    def run_all_tests(self):
        """Run all API tests"""
        print("🚀 Starting LibManage API Tests...")
        print(f"📍 Testing against: {self.base_url}")
        print("=" * 60)

        # Test basic connectivity
        if not self.test_root_endpoint():
            print("❌ Cannot connect to API. Stopping tests.")
            return False

        # Test authentication
        if not self.test_login():
            print("❌ Authentication failed. Stopping tests.")
            return False

        # Test authenticated endpoints
        self.test_get_current_user()
        self.test_dashboard_stats()
        self.test_students_list()
        self.test_payments_list()
        self.test_attendance_records()
        self.test_seats_list()
        self.test_staff_list()
        self.test_halls_list()
        self.test_reminders_list()
        self.test_expenses_list()

        # Test library profile functionality - comprehensive testing for profile setup
        print("\n🏢 Testing Library Profile Optimization Features...")
        
        # Test 1: Upsert functionality (PUT creates if not exists)
        print("📝 Testing upsert functionality...")
        upsert_success, upsert_data = self.test_library_profile_upsert()
        
        # Test 2: GET endpoint returns completionPercentage
        print("📊 Testing GET endpoint completionPercentage...")
        profile_exists, existing_profile = self.test_library_profile_get()
        
        # Test 3: Backend completion percentage calculation
        print("🧮 Testing backend completion percentage calculation...")
        self.test_library_profile_completion_calculation()
        
        # Test 4: Update functionality with googleMapLink
        print("🗺️ Testing update functionality with googleMapLink...")
        if profile_exists:
            self.test_library_profile_update()
        
        # Test 5: PATCH endpoint for partial updates
        print("🔧 Testing PATCH endpoint for partial updates...")
        if profile_exists:
            self.test_library_profile_patch()

        # Test image upload functionality
        print("\n📸 Testing Image Upload Functionality...")
        self.test_image_upload_endpoint()
        self.test_library_logo_upload()

        # Test Change Password and Deactivate Account functionality
        print("\n🔐 Testing Security Features...")
        self.test_change_password_endpoint()
        self.test_change_password_validation()
        self.test_deactivate_account_endpoint()

        # Print summary
        print("=" * 60)
        print(f"📊 Test Summary:")
        print(f"   Total Tests: {self.tests_run}")
        print(f"   Passed: {self.tests_passed}")
        print(f"   Failed: {len(self.failed_tests)}")
        print(f"   Success Rate: {(self.tests_passed/self.tests_run)*100:.1f}%")

        if self.failed_tests:
            print("\n❌ Failed Tests:")
            for failure in self.failed_tests:
                print(f"   - {failure['test']}: {failure['details']}")

        return len(self.failed_tests) == 0

def main():
    """Main test execution"""
    tester = LibManageAPITester()
    success = tester.run_all_tests()
    
    # Return appropriate exit code
    return 0 if success else 1

if __name__ == "__main__":
    sys.exit(main())