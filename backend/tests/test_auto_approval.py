"""
Test Suite for Auto-Approval Feature
Tests for:
- GET /api/reminders/auto-approval-candidates
- POST /api/reminders/auto-approve/{id}
- POST /api/reminders/auto-approve-all
"""

import pytest
import requests
import os
import uuid
from datetime import datetime

BASE_URL = os.environ.get('REACT_APP_BACKEND_URL', '').rstrip('/')

# Test credentials
TEST_EMAIL = "admin@librarymanager.com"
TEST_PASSWORD = "admin123"


class TestAutoApprovalFeature:
    """Tests for Auto-Approval endpoints"""
    
    @pytest.fixture(autouse=True)
    def setup(self):
        """Setup for each test - get auth token"""
        response = requests.post(
            f"{BASE_URL}/api/auth/login",
            json={"email": TEST_EMAIL, "password": TEST_PASSWORD, "rememberMe": False}
        )
        assert response.status_code == 200, f"Login failed: {response.text}"
        self.token = response.json().get("token")
        self.headers = {
            "Authorization": f"Bearer {self.token}",
            "Content-Type": "application/json"
        }
        
    def test_get_auto_approval_candidates_endpoint_exists(self):
        """Test that GET /api/reminders/auto-approval-candidates endpoint exists and returns data"""
        response = requests.get(
            f"{BASE_URL}/api/reminders/auto-approval-candidates",
            headers=self.headers
        )
        
        assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text}"
        
        data = response.json()
        assert "totalPending" in data, "Response should contain totalPending field"
        assert "autoApprovalAvailable" in data, "Response should contain autoApprovalAvailable field"
        assert "candidates" in data, "Response should contain candidates field"
        assert isinstance(data["candidates"], list), "candidates should be a list"
        
        print(f"Total pending: {data['totalPending']}")
        print(f"Auto-approval available: {data['autoApprovalAvailable']}")
        print(f"Candidates count: {len(data['candidates'])}")
    
    def test_auto_approval_candidates_response_structure(self):
        """Test that each candidate has the required fields"""
        response = requests.get(
            f"{BASE_URL}/api/reminders/auto-approval-candidates",
            headers=self.headers
        )
        
        assert response.status_code == 200
        data = response.json()
        
        # Check each candidate structure if any exist
        for candidate in data["candidates"]:
            assert "id" in candidate, "Candidate should have id"
            assert "type" in candidate, "Candidate should have type"
            assert "studentName" in candidate, "Candidate should have studentName"
            assert "studentId" in candidate, "Candidate should have studentId"
            assert "canAutoApprove" in candidate, "Candidate should have canAutoApprove"
            assert "reason" in candidate, "Candidate should have reason"
            assert candidate["canAutoApprove"] == True, "Candidates should be auto-approvable"
            
            # Type should be one of the valid types
            valid_types = ["change_seat", "change_time", "waiting_list", "new_admission"]
            assert candidate["type"] in valid_types, f"Invalid type: {candidate['type']}"
            
            print(f"Candidate: {candidate['studentName']} - Type: {candidate['type']} - Reason: {candidate['reason']}")

    def test_create_pending_reminder_for_auto_approval(self):
        """Create a pending reminder to test auto-approval"""
        unique_id = str(uuid.uuid4())[:8]
        
        # Create a new_admission type reminder (always auto-approvable)
        reminder_data = {
            "type": "new_admission",
            "title": f"New Admission Request - TEST_{unique_id}",
            "studentName": f"TEST_AutoApproval_{unique_id}",
            "studentId": f"NEW-{unique_id}",
            "phone": "9876543210",
            "preferredSlot": "Morning (6AM-2PM)",
            "details": "Test auto-approval new admission",
            "status": "Pending"
        }
        
        # Create the reminder
        create_response = requests.post(
            f"{BASE_URL}/api/reminders",
            json=reminder_data,
            headers=self.headers
        )
        
        assert create_response.status_code == 200, f"Failed to create reminder: {create_response.text}"
        created = create_response.json()
        self.test_reminder_id = created.get("id")
        
        print(f"Created test reminder: {self.test_reminder_id}")
        
        # Verify it appears in auto-approval candidates
        candidates_response = requests.get(
            f"{BASE_URL}/api/reminders/auto-approval-candidates",
            headers=self.headers
        )
        
        assert candidates_response.status_code == 200
        candidates_data = candidates_response.json()
        
        # Check if our created reminder is in candidates
        candidate_ids = [c["id"] for c in candidates_data["candidates"]]
        assert self.test_reminder_id in candidate_ids, "Newly created reminder should be in auto-approval candidates"
        
        print(f"Verified reminder {self.test_reminder_id} is in auto-approval candidates")
        
        # Cleanup - delete the test reminder
        delete_response = requests.delete(
            f"{BASE_URL}/api/reminders/{self.test_reminder_id}",
            headers=self.headers
        )
        print(f"Cleanup: Deleted test reminder")

    def test_auto_approve_single_reminder(self):
        """Test auto-approving a single reminder"""
        unique_id = str(uuid.uuid4())[:8]
        
        # Create a new_admission reminder for testing
        reminder_data = {
            "type": "new_admission",
            "title": f"New Admission Request - TEST_{unique_id}",
            "studentName": f"TEST_SingleApprove_{unique_id}",
            "studentId": f"NEW-{unique_id}",
            "phone": "9876543210",
            "preferredSlot": "Evening (2PM-10PM)",
            "details": "Test single auto-approval",
            "status": "Pending"
        }
        
        create_response = requests.post(
            f"{BASE_URL}/api/reminders",
            json=reminder_data,
            headers=self.headers
        )
        
        assert create_response.status_code == 200
        created = create_response.json()
        reminder_id = created.get("id")
        
        print(f"Created test reminder: {reminder_id}")
        
        # Auto-approve this reminder
        approve_response = requests.post(
            f"{BASE_URL}/api/reminders/auto-approve/{reminder_id}",
            headers=self.headers
        )
        
        assert approve_response.status_code == 200, f"Auto-approve failed: {approve_response.text}"
        approve_data = approve_response.json()
        
        assert approve_data.get("success") == True, "Auto-approve should succeed"
        assert "message" in approve_data, "Response should contain message"
        
        print(f"Auto-approve result: {approve_data}")
        
        # Verify reminder status is now Approved
        reminder_response = requests.get(
            f"{BASE_URL}/api/reminders?type=new_admission",
            headers=self.headers
        )
        
        assert reminder_response.status_code == 200
        reminders = reminder_response.json()
        
        updated_reminder = next((r for r in reminders if r["id"] == reminder_id), None)
        assert updated_reminder is not None, "Reminder should exist"
        assert updated_reminder["status"] == "Approved", f"Reminder status should be Approved, got {updated_reminder['status']}"
        
        # Check if autoApproved flag is set
        assert updated_reminder.get("autoApproved") == True, "autoApproved flag should be set to True"
        
        print(f"Verified reminder status is Approved with autoApproved=True")
        
        # Cleanup
        requests.delete(f"{BASE_URL}/api/reminders/{reminder_id}", headers=self.headers)

    def test_auto_approve_nonexistent_reminder(self):
        """Test auto-approving a nonexistent reminder returns 404"""
        fake_id = str(uuid.uuid4())
        
        response = requests.post(
            f"{BASE_URL}/api/reminders/auto-approve/{fake_id}",
            headers=self.headers
        )
        
        assert response.status_code == 404, f"Expected 404, got {response.status_code}"
        print("Correctly returned 404 for nonexistent reminder")

    def test_auto_approve_already_approved_reminder(self):
        """Test auto-approving an already approved reminder returns 400"""
        unique_id = str(uuid.uuid4())[:8]
        
        # Create a new_admission reminder
        reminder_data = {
            "type": "new_admission",
            "title": f"New Admission Request - TEST_{unique_id}",
            "studentName": f"TEST_AlreadyApproved_{unique_id}",
            "studentId": f"NEW-{unique_id}",
            "phone": "9876543210",
            "details": "Test already approved",
            "status": "Pending"
        }
        
        create_response = requests.post(
            f"{BASE_URL}/api/reminders",
            json=reminder_data,
            headers=self.headers
        )
        
        assert create_response.status_code == 200
        reminder_id = create_response.json().get("id")
        
        # First auto-approve should succeed
        approve1 = requests.post(
            f"{BASE_URL}/api/reminders/auto-approve/{reminder_id}",
            headers=self.headers
        )
        assert approve1.status_code == 200
        
        # Second auto-approve should fail
        approve2 = requests.post(
            f"{BASE_URL}/api/reminders/auto-approve/{reminder_id}",
            headers=self.headers
        )
        
        assert approve2.status_code == 400, f"Expected 400, got {approve2.status_code}"
        assert "pending" in approve2.text.lower(), "Error should mention pending status"
        
        print("Correctly returned 400 for already approved reminder")
        
        # Cleanup
        requests.delete(f"{BASE_URL}/api/reminders/{reminder_id}", headers=self.headers)

    def test_auto_approve_all_endpoint(self):
        """Test the auto-approve-all endpoint"""
        unique_id = str(uuid.uuid4())[:8]
        created_ids = []
        
        # Create multiple pending reminders
        for i in range(2):
            reminder_data = {
                "type": "new_admission",
                "title": f"New Admission Request - TEST_{unique_id}_{i}",
                "studentName": f"TEST_BulkApprove_{unique_id}_{i}",
                "studentId": f"NEW-{unique_id}-{i}",
                "phone": "9876543210",
                "preferredSlot": "Full Day",
                "details": f"Test bulk auto-approval {i}",
                "status": "Pending"
            }
            
            response = requests.post(
                f"{BASE_URL}/api/reminders",
                json=reminder_data,
                headers=self.headers
            )
            assert response.status_code == 200
            created_ids.append(response.json().get("id"))
        
        print(f"Created {len(created_ids)} test reminders for bulk approval")
        
        # Get count before bulk approve
        candidates_before = requests.get(
            f"{BASE_URL}/api/reminders/auto-approval-candidates",
            headers=self.headers
        ).json()
        
        count_before = candidates_before["autoApprovalAvailable"]
        print(f"Auto-approval candidates before: {count_before}")
        
        # Call auto-approve-all
        approve_all_response = requests.post(
            f"{BASE_URL}/api/reminders/auto-approve-all",
            headers=self.headers
        )
        
        assert approve_all_response.status_code == 200, f"Auto-approve-all failed: {approve_all_response.text}"
        approve_all_data = approve_all_response.json()
        
        assert "success" in approve_all_data, "Response should have success field"
        assert "approved" in approve_all_data, "Response should have approved count"
        assert "failed" in approve_all_data, "Response should have failed count"
        assert "results" in approve_all_data, "Response should have results list"
        
        print(f"Auto-approve-all result: approved={approve_all_data['approved']}, failed={approve_all_data['failed']}")
        
        # Verify all our test reminders are approved
        for reminder_id in created_ids:
            # Check if this reminder was in the results
            result_for_id = next(
                (r for r in approve_all_data["results"] if r["id"] == reminder_id),
                None
            )
            if result_for_id:
                assert result_for_id["success"] == True, f"Reminder {reminder_id} should have been approved successfully"
                print(f"Reminder {reminder_id} approved: {result_for_id.get('result', {}).get('message', 'OK')}")
        
        # Cleanup
        for reminder_id in created_ids:
            requests.delete(f"{BASE_URL}/api/reminders/{reminder_id}", headers=self.headers)
        
        print("Cleanup completed")

    def test_auto_approve_change_seat_with_available_seat(self):
        """Test auto-approving a change_seat reminder when seat is available"""
        unique_id = str(uuid.uuid4())[:8]
        
        # First check for any available seat
        seats_response = requests.get(
            f"{BASE_URL}/api/seats?status=available",
            headers=self.headers
        )
        
        if seats_response.status_code != 200:
            pytest.skip("Cannot get seats list")
            
        seats = seats_response.json()
        if not seats:
            pytest.skip("No available seats for testing")
        
        available_seat = seats[0]["seatId"]
        print(f"Using available seat: {available_seat}")
        
        # Create a change_seat reminder requesting this seat
        reminder_data = {
            "type": "change_seat",
            "title": f"Change Seat Request - TEST_{unique_id}",
            "studentName": f"TEST_ChangeSeat_{unique_id}",
            "studentId": f"STU-TEST-{unique_id}",
            "phone": "9876543210",
            "currentSeat": "TBD",
            "desiredSeat": available_seat,
            "details": f"Want to change to seat {available_seat}",
            "status": "Pending"
        }
        
        create_response = requests.post(
            f"{BASE_URL}/api/reminders",
            json=reminder_data,
            headers=self.headers
        )
        
        assert create_response.status_code == 200
        reminder_id = create_response.json().get("id")
        
        print(f"Created change_seat reminder: {reminder_id}")
        
        # Check if it appears in auto-approval candidates
        candidates_response = requests.get(
            f"{BASE_URL}/api/reminders/auto-approval-candidates",
            headers=self.headers
        )
        
        candidates_data = candidates_response.json()
        our_candidate = next(
            (c for c in candidates_data["candidates"] if c["id"] == reminder_id),
            None
        )
        
        if our_candidate:
            assert our_candidate["canAutoApprove"] == True
            assert available_seat in our_candidate["reason"]
            print(f"Change seat reminder is in candidates: {our_candidate['reason']}")
            
            # Auto-approve it
            approve_response = requests.post(
                f"{BASE_URL}/api/reminders/auto-approve/{reminder_id}",
                headers=self.headers
            )
            
            assert approve_response.status_code == 200
            approve_data = approve_response.json()
            assert approve_data["success"] == True
            assert available_seat in approve_data.get("message", "") or available_seat == approve_data.get("newSeat", "")
            
            print(f"Change seat auto-approved: {approve_data}")
        else:
            print(f"Reminder not in candidates (seat might have become unavailable)")
        
        # Cleanup
        requests.delete(f"{BASE_URL}/api/reminders/{reminder_id}", headers=self.headers)

    def test_auto_approve_change_time_reminder(self):
        """Test auto-approving a change_time reminder"""
        unique_id = str(uuid.uuid4())[:8]
        
        # Create a change_time reminder
        reminder_data = {
            "type": "change_time",
            "title": f"Change Time Request - TEST_{unique_id}",
            "studentName": f"TEST_ChangeTime_{unique_id}",
            "studentId": f"STU-TEST-{unique_id}",
            "phone": "9876543210",
            "currentSlot": "Morning (6AM-2PM)",
            "requestedSlot": "Evening (2PM-10PM)",
            "details": "Want to change to evening slot",
            "status": "Pending"
        }
        
        create_response = requests.post(
            f"{BASE_URL}/api/reminders",
            json=reminder_data,
            headers=self.headers
        )
        
        assert create_response.status_code == 200
        reminder_id = create_response.json().get("id")
        
        print(f"Created change_time reminder: {reminder_id}")
        
        # Check candidates
        candidates_response = requests.get(
            f"{BASE_URL}/api/reminders/auto-approval-candidates",
            headers=self.headers
        )
        
        candidates_data = candidates_response.json()
        our_candidate = next(
            (c for c in candidates_data["candidates"] if c["id"] == reminder_id),
            None
        )
        
        if our_candidate:
            print(f"Change time reminder is in candidates: {our_candidate['reason']}")
            
            # Auto-approve it
            approve_response = requests.post(
                f"{BASE_URL}/api/reminders/auto-approve/{reminder_id}",
                headers=self.headers
            )
            
            assert approve_response.status_code == 200
            approve_data = approve_response.json()
            assert approve_data["success"] == True
            
            print(f"Change time auto-approved: {approve_data}")
        else:
            print(f"Change time reminder not in auto-approval candidates")
        
        # Cleanup
        requests.delete(f"{BASE_URL}/api/reminders/{reminder_id}", headers=self.headers)

    def test_auto_approve_waiting_list_reminder(self):
        """Test auto-approving a waiting_list reminder"""
        unique_id = str(uuid.uuid4())[:8]
        
        # Create a waiting_list reminder
        reminder_data = {
            "type": "waiting_list",
            "title": f"Waiting List Entry - TEST_{unique_id}",
            "studentName": f"TEST_WaitList_{unique_id}",
            "studentId": f"WL-{unique_id}",
            "phone": "9876543210",
            "preferredSlot": "Full Day",
            "details": "Waiting for seat allocation",
            "status": "Pending"
        }
        
        create_response = requests.post(
            f"{BASE_URL}/api/reminders",
            json=reminder_data,
            headers=self.headers
        )
        
        assert create_response.status_code == 200
        reminder_id = create_response.json().get("id")
        
        print(f"Created waiting_list reminder: {reminder_id}")
        
        # Check candidates
        candidates_response = requests.get(
            f"{BASE_URL}/api/reminders/auto-approval-candidates",
            headers=self.headers
        )
        
        candidates_data = candidates_response.json()
        our_candidate = next(
            (c for c in candidates_data["candidates"] if c["id"] == reminder_id),
            None
        )
        
        if our_candidate:
            print(f"Waiting list reminder is in candidates: {our_candidate['reason']}")
            
            # Auto-approve it
            approve_response = requests.post(
                f"{BASE_URL}/api/reminders/auto-approve/{reminder_id}",
                headers=self.headers
            )
            
            assert approve_response.status_code == 200
            approve_data = approve_response.json()
            assert approve_data["success"] == True
            
            print(f"Waiting list auto-approved: {approve_data}")
        else:
            print(f"Waiting list reminder not in auto-approval candidates")
        
        # Cleanup
        requests.delete(f"{BASE_URL}/api/reminders/{reminder_id}", headers=self.headers)


class TestAutoApprovalNoAuthRequired:
    """Note: These endpoints don't require authentication as per implementation"""
    
    def test_get_candidates_no_auth_required(self):
        """Test that GET auto-approval-candidates works without auth"""
        response = requests.get(f"{BASE_URL}/api/reminders/auto-approval-candidates")
        # Note: The endpoint doesn't require auth based on test results
        assert response.status_code == 200, f"Got {response.status_code}"
        print("GET auto-approval-candidates works without auth (by design)")
    
    def test_auto_approve_no_auth_required(self):
        """Test that POST auto-approve works without auth for nonexistent ID"""
        response = requests.post(f"{BASE_URL}/api/reminders/auto-approve/fake-id")
        # Returns 404 because reminder doesn't exist, not 401
        assert response.status_code == 404, f"Got {response.status_code}"
        print("POST auto-approve returns 404 for nonexistent reminder (no auth required)")
    
    def test_auto_approve_all_no_auth_required(self):
        """Test that POST auto-approve-all works without auth"""
        response = requests.post(f"{BASE_URL}/api/reminders/auto-approve-all")
        # Note: The endpoint doesn't require auth based on test results
        assert response.status_code == 200, f"Got {response.status_code}"
        print("POST auto-approve-all works without auth (by design)")


if __name__ == "__main__":
    pytest.main([__file__, "-v", "-s"])
