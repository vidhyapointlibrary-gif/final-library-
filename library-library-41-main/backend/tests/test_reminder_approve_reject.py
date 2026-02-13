"""
Test suite for Reminder Approve/Reject functionality in Library Management System
Tests all 4 reminder categories: change_seat, change_time, new_admission, waiting_list
"""
import pytest
import requests
import os
import uuid

BASE_URL = os.environ.get('REACT_APP_BACKEND_URL', 'https://admin-dashboard-lib.preview.emergentagent.com').rstrip('/')

class TestAuth:
    """Authentication tests - required before other tests"""
    
    @pytest.fixture(scope="class")
    def auth_token(self):
        """Get authentication token using demo credentials"""
        response = requests.post(f"{BASE_URL}/api/auth/login", json={
            "email": "admin@librarymanager.com",
            "password": "admin123",
            "rememberMe": False
        })
        assert response.status_code == 200, f"Login failed: {response.text}"
        data = response.json()
        assert "token" in data, "No token in response"
        return data["token"]
    
    def test_login_success(self, auth_token):
        """Test that login works with demo credentials"""
        assert auth_token is not None
        assert len(auth_token) > 0
        print(f"✓ Login successful, token: {auth_token[:20]}...")


class TestReminderEndpoints:
    """Test reminder CRUD operations"""
    
    @pytest.fixture(scope="class")
    def auth_token(self):
        """Get authentication token"""
        response = requests.post(f"{BASE_URL}/api/auth/login", json={
            "email": "admin@librarymanager.com",
            "password": "admin123",
            "rememberMe": False
        })
        return response.json()["token"]
    
    @pytest.fixture(scope="class")
    def headers(self, auth_token):
        """Return headers with auth token"""
        return {
            "Authorization": f"Bearer {auth_token}",
            "Content-Type": "application/json"
        }
    
    def test_get_reminders(self, headers):
        """Test fetching all reminders"""
        response = requests.get(f"{BASE_URL}/api/reminders", headers=headers)
        assert response.status_code == 200, f"Get reminders failed: {response.text}"
        data = response.json()
        assert isinstance(data, list), "Response should be a list"
        print(f"✓ Got {len(data)} reminders")
        return data


class TestChangeSeatApproveReject:
    """Test change_seat reminder approve/reject functionality"""
    
    @pytest.fixture(scope="class")
    def auth_headers(self):
        """Get authentication headers"""
        response = requests.post(f"{BASE_URL}/api/auth/login", json={
            "email": "admin@librarymanager.com",
            "password": "admin123",
            "rememberMe": False
        })
        token = response.json()["token"]
        return {
            "Authorization": f"Bearer {token}",
            "Content-Type": "application/json"
        }
    
    @pytest.fixture(scope="class")
    def test_student(self, auth_headers):
        """Create a test student for seat change tests"""
        student_data = {
            "name": f"TEST_SeatChange_Student_{uuid.uuid4().hex[:8]}",
            "phone": "9876543210",
            "email": "test_seatchange@example.com",
            "seatNo": "A-01",
            "timeSlot": "Morning (6AM-2PM)",
            "monthlyFee": 500,
            "status": "Active"
        }
        response = requests.post(f"{BASE_URL}/api/students", json=student_data, headers=auth_headers)
        if response.status_code in [200, 201]:
            student = response.json()
            print(f"✓ Created test student: {student.get('id', student.get('rollNo'))}")
            return student
        print(f"Could not create test student: {response.text}")
        return None
    
    @pytest.fixture(scope="class")
    def change_seat_reminder(self, auth_headers, test_student):
        """Create a change_seat reminder for testing"""
        reminder_data = {
            "type": "change_seat",
            "title": "Seat Change Request",
            "studentId": test_student.get("rollNo") if test_student else "STU-TEST-001",
            "studentDbId": test_student.get("id") if test_student else None,
            "studentName": test_student.get("name") if test_student else "Test Student",
            "currentSeat": test_student.get("seatNo", "A-01") if test_student else "A-01",
            "desiredSeat": "B-05",
            "details": "Request to change seat due to proximity to window",
            "status": "Pending"
        }
        response = requests.post(f"{BASE_URL}/api/reminders", json=reminder_data, headers=auth_headers)
        assert response.status_code in [200, 201], f"Create reminder failed: {response.text}"
        reminder = response.json()
        print(f"✓ Created change_seat reminder: {reminder.get('id')}")
        return reminder
    
    def test_check_availability_for_seat_change(self, auth_headers, change_seat_reminder):
        """Test availability check for seat change request"""
        reminder_id = change_seat_reminder.get("id")
        response = requests.get(
            f"{BASE_URL}/api/reminders/{reminder_id}/check-availability", 
            headers=auth_headers
        )
        assert response.status_code == 200, f"Check availability failed: {response.text}"
        data = response.json()
        assert "isAvailable" in data, "Response should contain isAvailable"
        assert "reason" in data, "Response should contain reason"
        print(f"✓ Availability check: isAvailable={data['isAvailable']}, reason={data['reason']}")
        return data
    
    def test_reject_seat_change(self, auth_headers):
        """Test rejecting a seat change request"""
        # Create a new reminder for rejection test
        reminder_data = {
            "type": "change_seat",
            "title": "Seat Change Request - Reject Test",
            "studentId": "STU-REJECT-TEST",
            "studentName": "TEST_RejectSeat_Student",
            "currentSeat": "A-03",
            "desiredSeat": "C-10",
            "details": "Request to be rejected for testing",
            "status": "Pending"
        }
        create_response = requests.post(f"{BASE_URL}/api/reminders", json=reminder_data, headers=auth_headers)
        assert create_response.status_code in [200, 201], f"Create reminder failed: {create_response.text}"
        reminder = create_response.json()
        reminder_id = reminder.get("id")
        
        # Reject the reminder
        reject_response = requests.post(
            f"{BASE_URL}/api/reminders/{reminder_id}/reject-seat-change?reason=Test%20rejection",
            headers=auth_headers
        )
        assert reject_response.status_code == 200, f"Reject failed: {reject_response.text}"
        data = reject_response.json()
        assert "message" in data, "Response should contain message"
        print(f"✓ Seat change rejected: {data.get('message')}")
        
        # Verify status was updated
        verify_response = requests.get(f"{BASE_URL}/api/reminders", headers=auth_headers)
        reminders = verify_response.json()
        updated = next((r for r in reminders if r.get("id") == reminder_id), None)
        if updated:
            assert updated.get("status") == "Rejected", f"Status should be Rejected, got {updated.get('status')}"
            print(f"✓ Verified reminder status is 'Rejected'")


class TestChangeTimeApproveReject:
    """Test change_time reminder approve/reject functionality"""
    
    @pytest.fixture(scope="class")
    def auth_headers(self):
        """Get authentication headers"""
        response = requests.post(f"{BASE_URL}/api/auth/login", json={
            "email": "admin@librarymanager.com",
            "password": "admin123",
            "rememberMe": False
        })
        token = response.json()["token"]
        return {
            "Authorization": f"Bearer {token}",
            "Content-Type": "application/json"
        }
    
    @pytest.fixture(scope="class")
    def test_student_for_time(self, auth_headers):
        """Create a test student for time change tests"""
        student_data = {
            "name": f"TEST_TimeChange_Student_{uuid.uuid4().hex[:8]}",
            "phone": "9876543211",
            "email": "test_timechange@example.com",
            "seatNo": "A-02",
            "timeSlot": "Morning (6AM-2PM)",
            "monthlyFee": 500,
            "status": "Active"
        }
        response = requests.post(f"{BASE_URL}/api/students", json=student_data, headers=auth_headers)
        if response.status_code in [200, 201]:
            return response.json()
        return None
    
    @pytest.fixture(scope="class")
    def change_time_reminder(self, auth_headers, test_student_for_time):
        """Create a change_time reminder for testing"""
        reminder_data = {
            "type": "change_time",
            "title": "Time Slot Change Request",
            "studentId": test_student_for_time.get("rollNo") if test_student_for_time else "STU-TIME-TEST",
            "studentDbId": test_student_for_time.get("id") if test_student_for_time else None,
            "studentName": test_student_for_time.get("name") if test_student_for_time else "Test Student",
            "currentSlot": "Morning (6AM-2PM)",
            "requestedSlot": "Evening (2PM-10PM)",
            "requestedStartTime": "14:00",
            "requestedEndTime": "22:00",
            "details": "Request to change time slot due to schedule change",
            "status": "Pending"
        }
        response = requests.post(f"{BASE_URL}/api/reminders", json=reminder_data, headers=auth_headers)
        assert response.status_code in [200, 201], f"Create reminder failed: {response.text}"
        return response.json()
    
    def test_approve_time_change(self, auth_headers, change_time_reminder):
        """Test approving a time slot change request"""
        reminder_id = change_time_reminder.get("id")
        response = requests.post(
            f"{BASE_URL}/api/reminders/{reminder_id}/approve-time-change",
            headers=auth_headers
        )
        assert response.status_code == 200, f"Approve failed: {response.text}"
        data = response.json()
        assert "message" in data, "Response should contain message"
        assert "newTimeSlot" in data, "Response should contain newTimeSlot"
        print(f"✓ Time change approved: {data.get('message')}, new slot: {data.get('newTimeSlot')}")
    
    def test_reject_time_change(self, auth_headers):
        """Test rejecting a time slot change request"""
        # Create a new reminder for rejection test
        reminder_data = {
            "type": "change_time",
            "title": "Time Slot Change Request - Reject Test",
            "studentId": "STU-REJECT-TIME-TEST",
            "studentName": "TEST_RejectTime_Student",
            "currentSlot": "Full Day",
            "requestedSlot": "Morning (6AM-2PM)",
            "details": "Request to be rejected for testing",
            "status": "Pending"
        }
        create_response = requests.post(f"{BASE_URL}/api/reminders", json=reminder_data, headers=auth_headers)
        assert create_response.status_code in [200, 201], f"Create reminder failed: {create_response.text}"
        reminder = create_response.json()
        reminder_id = reminder.get("id")
        
        # Reject the reminder
        reject_response = requests.post(
            f"{BASE_URL}/api/reminders/{reminder_id}/reject-time-change?reason=Schedule%20conflict",
            headers=auth_headers
        )
        assert reject_response.status_code == 200, f"Reject failed: {reject_response.text}"
        data = reject_response.json()
        assert "message" in data, "Response should contain message"
        print(f"✓ Time change rejected: {data.get('message')}")


class TestNewAdmissionApproveReject:
    """Test new_admission reminder approve/reject functionality"""
    
    @pytest.fixture(scope="class")
    def auth_headers(self):
        """Get authentication headers"""
        response = requests.post(f"{BASE_URL}/api/auth/login", json={
            "email": "admin@librarymanager.com",
            "password": "admin123",
            "rememberMe": False
        })
        token = response.json()["token"]
        return {
            "Authorization": f"Bearer {token}",
            "Content-Type": "application/json"
        }
    
    @pytest.fixture(scope="class")
    def new_admission_reminder(self, auth_headers):
        """Create a new_admission reminder for testing"""
        reminder_data = {
            "type": "new_admission",
            "title": "New Admission Inquiry",
            "studentId": f"NEW-{uuid.uuid4().hex[:8]}",
            "studentName": f"TEST_NewAdmission_{uuid.uuid4().hex[:8]}",
            "phone": "9876543212",
            "preferredSlot": "Morning (6AM-2PM)",
            "details": "Inquiry for new admission from referral",
            "status": "Pending"
        }
        response = requests.post(f"{BASE_URL}/api/reminders", json=reminder_data, headers=auth_headers)
        assert response.status_code in [200, 201], f"Create reminder failed: {response.text}"
        return response.json()
    
    def test_approve_new_admission(self, auth_headers, new_admission_reminder):
        """Test approving a new admission request"""
        reminder_id = new_admission_reminder.get("id")
        response = requests.post(
            f"{BASE_URL}/api/reminders/{reminder_id}/approve-new-admission",
            headers=auth_headers
        )
        assert response.status_code == 200, f"Approve failed: {response.text}"
        data = response.json()
        assert "message" in data, "Response should contain message"
        print(f"✓ New admission approved: {data.get('message')}")
        
        # Verify status changed
        verify_response = requests.get(f"{BASE_URL}/api/reminders", headers=auth_headers)
        reminders = verify_response.json()
        updated = next((r for r in reminders if r.get("id") == reminder_id), None)
        if updated:
            assert updated.get("status") == "Approved", f"Status should be Approved, got {updated.get('status')}"
            print(f"✓ Verified reminder status is 'Approved'")
    
    def test_reject_new_admission(self, auth_headers):
        """Test rejecting a new admission request"""
        # Create a new reminder for rejection test
        reminder_data = {
            "type": "new_admission",
            "title": "New Admission Inquiry - Reject Test",
            "studentId": f"NEW-REJECT-{uuid.uuid4().hex[:8]}",
            "studentName": "TEST_RejectAdmission_Student",
            "phone": "9876543213",
            "details": "Request to be rejected for testing",
            "status": "Pending"
        }
        create_response = requests.post(f"{BASE_URL}/api/reminders", json=reminder_data, headers=auth_headers)
        assert create_response.status_code in [200, 201], f"Create reminder failed: {create_response.text}"
        reminder = create_response.json()
        reminder_id = reminder.get("id")
        
        # Reject the reminder
        reject_response = requests.post(
            f"{BASE_URL}/api/reminders/{reminder_id}/reject-new-admission?reason=No%20seats%20available",
            headers=auth_headers
        )
        assert reject_response.status_code == 200, f"Reject failed: {reject_response.text}"
        data = reject_response.json()
        assert "message" in data, "Response should contain message"
        print(f"✓ New admission rejected: {data.get('message')}")


class TestWaitingListApproveReject:
    """Test waiting_list reminder approve/reject functionality"""
    
    @pytest.fixture(scope="class")
    def auth_headers(self):
        """Get authentication headers"""
        response = requests.post(f"{BASE_URL}/api/auth/login", json={
            "email": "admin@librarymanager.com",
            "password": "admin123",
            "rememberMe": False
        })
        token = response.json()["token"]
        return {
            "Authorization": f"Bearer {token}",
            "Content-Type": "application/json"
        }
    
    @pytest.fixture(scope="class")
    def waiting_list_reminder(self, auth_headers):
        """Create a waiting_list reminder for testing"""
        reminder_data = {
            "type": "waiting_list",
            "title": "Waiting List Entry",
            "studentId": f"WL-{uuid.uuid4().hex[:8]}",
            "studentName": f"TEST_WaitingList_{uuid.uuid4().hex[:8]}",
            "phone": "9876543214",
            "preferredSeat": "D-01",
            "preferredSlot": "Evening (2PM-10PM)",
            "details": "Waiting for preferred seat to become available",
            "status": "Pending"
        }
        response = requests.post(f"{BASE_URL}/api/reminders", json=reminder_data, headers=auth_headers)
        assert response.status_code in [200, 201], f"Create reminder failed: {response.text}"
        return response.json()
    
    def test_check_availability_for_waiting_list(self, auth_headers, waiting_list_reminder):
        """Test availability check for waiting list entry"""
        reminder_id = waiting_list_reminder.get("id")
        response = requests.get(
            f"{BASE_URL}/api/reminders/{reminder_id}/check-availability", 
            headers=auth_headers
        )
        assert response.status_code == 200, f"Check availability failed: {response.text}"
        data = response.json()
        assert "isAvailable" in data, "Response should contain isAvailable"
        print(f"✓ Waiting list availability check: isAvailable={data['isAvailable']}")
    
    def test_approve_waiting_list(self, auth_headers, waiting_list_reminder):
        """Test approving a waiting list entry"""
        reminder_id = waiting_list_reminder.get("id")
        response = requests.post(
            f"{BASE_URL}/api/reminders/{reminder_id}/approve-waiting-list",
            headers=auth_headers
        )
        assert response.status_code == 200, f"Approve failed: {response.text}"
        data = response.json()
        assert "message" in data, "Response should contain message"
        print(f"✓ Waiting list approved: {data.get('message')}")
    
    def test_reject_waiting_list(self, auth_headers):
        """Test rejecting a waiting list entry"""
        # Create a new reminder for rejection test
        reminder_data = {
            "type": "waiting_list",
            "title": "Waiting List Entry - Reject Test",
            "studentId": f"WL-REJECT-{uuid.uuid4().hex[:8]}",
            "studentName": "TEST_RejectWaitlist_Student",
            "phone": "9876543215",
            "preferredSeat": "E-01",
            "details": "Request to be rejected for testing",
            "status": "Pending"
        }
        create_response = requests.post(f"{BASE_URL}/api/reminders", json=reminder_data, headers=auth_headers)
        assert create_response.status_code in [200, 201], f"Create reminder failed: {create_response.text}"
        reminder = create_response.json()
        reminder_id = reminder.get("id")
        
        # Reject the reminder
        reject_response = requests.post(
            f"{BASE_URL}/api/reminders/{reminder_id}/reject-waiting-list?reason=Long%20waiting%20period",
            headers=auth_headers
        )
        assert reject_response.status_code == 200, f"Reject failed: {reject_response.text}"
        data = reject_response.json()
        assert "message" in data, "Response should contain message"
        print(f"✓ Waiting list rejected: {data.get('message')}")


class TestEdgeCases:
    """Test edge cases and error handling"""
    
    @pytest.fixture(scope="class")
    def auth_headers(self):
        """Get authentication headers"""
        response = requests.post(f"{BASE_URL}/api/auth/login", json={
            "email": "admin@librarymanager.com",
            "password": "admin123",
            "rememberMe": False
        })
        token = response.json()["token"]
        return {
            "Authorization": f"Bearer {token}",
            "Content-Type": "application/json"
        }
    
    def test_approve_nonexistent_reminder(self, auth_headers):
        """Test approving a reminder that doesn't exist"""
        fake_id = "nonexistent-reminder-id-12345"
        response = requests.post(
            f"{BASE_URL}/api/reminders/{fake_id}/approve-seat-change",
            headers=auth_headers
        )
        assert response.status_code == 404, f"Should return 404, got {response.status_code}"
        print("✓ Correctly returns 404 for nonexistent reminder")
    
    def test_wrong_type_approval(self, auth_headers):
        """Test calling wrong approve endpoint for a reminder type"""
        # Create a change_time reminder
        reminder_data = {
            "type": "change_time",
            "title": "Time Change Request - Wrong Type Test",
            "studentId": "STU-WRONG-TYPE-TEST",
            "studentName": "TEST_WrongType_Student",
            "currentSlot": "Morning",
            "requestedSlot": "Evening",
            "details": "Test for wrong type approval",
            "status": "Pending"
        }
        create_response = requests.post(f"{BASE_URL}/api/reminders", json=reminder_data, headers=auth_headers)
        assert create_response.status_code in [200, 201], f"Create failed: {create_response.text}"
        reminder = create_response.json()
        reminder_id = reminder.get("id")
        
        # Try to approve as seat change (wrong type)
        wrong_response = requests.post(
            f"{BASE_URL}/api/reminders/{reminder_id}/approve-seat-change",
            headers=auth_headers
        )
        assert wrong_response.status_code == 400, f"Should return 400 for wrong type, got {wrong_response.status_code}"
        print("✓ Correctly returns 400 for wrong reminder type")
    
    def test_check_availability_nonexistent(self, auth_headers):
        """Test availability check for nonexistent reminder"""
        fake_id = "nonexistent-reminder-id-67890"
        response = requests.get(
            f"{BASE_URL}/api/reminders/{fake_id}/check-availability",
            headers=auth_headers
        )
        assert response.status_code == 404, f"Should return 404, got {response.status_code}"
        print("✓ Correctly returns 404 for availability check on nonexistent reminder")


class TestCleanup:
    """Cleanup test data after all tests"""
    
    @pytest.fixture(scope="class")
    def auth_headers(self):
        """Get authentication headers"""
        response = requests.post(f"{BASE_URL}/api/auth/login", json={
            "email": "admin@librarymanager.com",
            "password": "admin123",
            "rememberMe": False
        })
        token = response.json()["token"]
        return {
            "Authorization": f"Bearer {token}",
            "Content-Type": "application/json"
        }
    
    def test_cleanup_test_reminders(self, auth_headers):
        """Delete all test-created reminders"""
        # Get all reminders
        response = requests.get(f"{BASE_URL}/api/reminders", headers=auth_headers)
        reminders = response.json()
        
        # Delete reminders with TEST_ prefix in student name
        deleted = 0
        for reminder in reminders:
            if "TEST_" in reminder.get("studentName", ""):
                delete_response = requests.delete(
                    f"{BASE_URL}/api/reminders/{reminder['id']}", 
                    headers=auth_headers
                )
                if delete_response.status_code in [200, 204]:
                    deleted += 1
        
        print(f"✓ Cleaned up {deleted} test reminders")
    
    def test_cleanup_test_students(self, auth_headers):
        """Delete all test-created students"""
        # Get all students
        response = requests.get(f"{BASE_URL}/api/students", headers=auth_headers)
        students = response.json()
        
        # Delete students with TEST_ prefix in name
        deleted = 0
        for student in students:
            if "TEST_" in student.get("name", ""):
                delete_response = requests.delete(
                    f"{BASE_URL}/api/students/{student['id']}", 
                    headers=auth_headers
                )
                if delete_response.status_code in [200, 204]:
                    deleted += 1
        
        print(f"✓ Cleaned up {deleted} test students")


if __name__ == "__main__":
    pytest.main([__file__, "-v", "--tb=short"])
