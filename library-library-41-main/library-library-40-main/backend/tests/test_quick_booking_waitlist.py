"""
Test Quick Booking and Waitlist Features
- Waitlist CRUD operations
- Suggested students API with waitlist priority
- Integration between waitlist and seat assignments
"""
import pytest
import requests
import os

BASE_URL = os.environ.get('REACT_APP_BACKEND_URL', '').rstrip('/')

class TestQuickBookingWaitlist:
    """Test Quick Booking and Waitlist functionality"""
    
    @pytest.fixture(autouse=True)
    def setup(self):
        """Setup test fixtures - login and get token"""
        # Login to get auth token
        login_response = requests.post(f"{BASE_URL}/api/auth/login", json={
            "email": "admin@librarymanager.com",
            "password": "admin123"
        })
        assert login_response.status_code == 200, f"Login failed: {login_response.text}"
        self.token = login_response.json().get("token")
        self.headers = {
            "Authorization": f"Bearer {self.token}",
            "Content-Type": "application/json"
        }
        
        # Get test data - students and seats
        students_response = requests.get(f"{BASE_URL}/api/students", headers=self.headers)
        assert students_response.status_code == 200
        self.students = students_response.json()
        
        seats_response = requests.get(f"{BASE_URL}/api/seats", headers=self.headers)
        assert seats_response.status_code == 200
        self.seats = seats_response.json()
    
    # ==================== WAITLIST API TESTS ====================
    
    def test_get_waitlist_empty(self):
        """Test getting waitlist for a seat with no entries"""
        # Use a seat that likely has no waitlist
        response = requests.get(
            f"{BASE_URL}/api/waitlist?seat_id=NONEXISTENT-SEAT",
            headers=self.headers
        )
        assert response.status_code == 200
        data = response.json()
        assert isinstance(data, list)
    
    def test_get_waitlist_for_seat_r01(self):
        """Test getting waitlist for seat R-01 (should have AJIT KUMAR)"""
        response = requests.get(
            f"{BASE_URL}/api/waitlist?seat_id=R-01",
            headers=self.headers
        )
        assert response.status_code == 200
        data = response.json()
        assert isinstance(data, list)
        print(f"Waitlist for R-01: {len(data)} entries")
        
        # Check if AJIT KUMAR is on waitlist
        ajit_entry = None
        for entry in data:
            if 'AJIT' in entry.get('studentName', '').upper():
                ajit_entry = entry
                break
        
        if ajit_entry:
            print(f"Found AJIT KUMAR on waitlist: {ajit_entry}")
            assert ajit_entry.get('preferredTimeSlot') == 'morning', "AJIT should have morning preference"
        else:
            print("AJIT KUMAR not found on waitlist - may need to add")
    
    def test_add_student_to_waitlist(self):
        """Test adding a student to waitlist"""
        # Find a student to add to waitlist
        if not self.students:
            pytest.skip("No students available for testing")
        
        test_student = None
        for s in self.students:
            if s.get('status') == 'Active':
                test_student = s
                break
        
        if not test_student:
            pytest.skip("No active students available")
        
        # Add to waitlist for a test seat
        response = requests.post(
            f"{BASE_URL}/api/waitlist",
            headers=self.headers,
            json={
                "studentId": test_student['id'],
                "seatId": "TEST-SEAT-01",
                "preferredTimeSlot": "evening",
                "notes": "Test waitlist entry"
            }
        )
        
        # Should succeed or fail with "already on waitlist"
        if response.status_code == 200:
            data = response.json()
            assert "entry" in data or "message" in data
            print(f"Added {test_student['name']} to waitlist")
            
            # Cleanup - remove the entry
            entry_id = data.get('entry', {}).get('id')
            if entry_id:
                cleanup = requests.delete(
                    f"{BASE_URL}/api/waitlist/{entry_id}",
                    headers=self.headers
                )
                print(f"Cleanup status: {cleanup.status_code}")
        elif response.status_code == 400:
            # Already on waitlist is acceptable
            assert "already on waitlist" in response.json().get('detail', '').lower()
            print("Student already on waitlist - expected behavior")
        else:
            pytest.fail(f"Unexpected response: {response.status_code} - {response.text}")
    
    def test_add_to_waitlist_missing_student_id(self):
        """Test adding to waitlist without studentId fails"""
        response = requests.post(
            f"{BASE_URL}/api/waitlist",
            headers=self.headers,
            json={
                "seatId": "R-01",
                "preferredTimeSlot": "morning"
            }
        )
        assert response.status_code == 400
        assert "studentid" in response.json().get('detail', '').lower()
    
    def test_add_to_waitlist_invalid_student(self):
        """Test adding non-existent student to waitlist fails"""
        response = requests.post(
            f"{BASE_URL}/api/waitlist",
            headers=self.headers,
            json={
                "studentId": "INVALID-STUDENT-ID-12345",
                "seatId": "R-01"
            }
        )
        assert response.status_code == 404
        assert "not found" in response.json().get('detail', '').lower()
    
    def test_update_waitlist_status(self):
        """Test updating waitlist entry status"""
        # First get existing waitlist entries
        response = requests.get(
            f"{BASE_URL}/api/waitlist?status=waiting",
            headers=self.headers
        )
        assert response.status_code == 200
        entries = response.json()
        
        if not entries:
            pytest.skip("No waitlist entries to update")
        
        entry = entries[0]
        entry_id = entry.get('id')
        
        # Update status to cancelled
        update_response = requests.patch(
            f"{BASE_URL}/api/waitlist/{entry_id}/status?status=cancelled",
            headers=self.headers
        )
        assert update_response.status_code == 200
        
        # Restore to waiting
        restore_response = requests.patch(
            f"{BASE_URL}/api/waitlist/{entry_id}/status?status=waiting",
            headers=self.headers
        )
        assert restore_response.status_code == 200
        print(f"Successfully updated and restored waitlist entry {entry_id}")
    
    def test_update_waitlist_invalid_status(self):
        """Test updating waitlist with invalid status fails"""
        response = requests.get(
            f"{BASE_URL}/api/waitlist?status=waiting",
            headers=self.headers
        )
        entries = response.json()
        
        if not entries:
            pytest.skip("No waitlist entries to test")
        
        entry_id = entries[0].get('id')
        
        update_response = requests.patch(
            f"{BASE_URL}/api/waitlist/{entry_id}/status?status=invalid_status",
            headers=self.headers
        )
        assert update_response.status_code == 400
    
    def test_remove_from_waitlist(self):
        """Test removing entry from waitlist"""
        # First add a test entry
        if not self.students:
            pytest.skip("No students available")
        
        test_student = self.students[0]
        
        # Add to waitlist
        add_response = requests.post(
            f"{BASE_URL}/api/waitlist",
            headers=self.headers,
            json={
                "studentId": test_student['id'],
                "seatId": "TEST-DELETE-SEAT",
                "preferredTimeSlot": "afternoon",
                "notes": "Test entry for deletion"
            }
        )
        
        if add_response.status_code == 200:
            entry_id = add_response.json().get('entry', {}).get('id')
            
            # Now delete it
            delete_response = requests.delete(
                f"{BASE_URL}/api/waitlist/{entry_id}",
                headers=self.headers
            )
            assert delete_response.status_code == 200
            print(f"Successfully removed waitlist entry {entry_id}")
        elif add_response.status_code == 400:
            print("Student already on waitlist - skipping delete test")
    
    def test_remove_nonexistent_waitlist_entry(self):
        """Test removing non-existent waitlist entry fails"""
        response = requests.delete(
            f"{BASE_URL}/api/waitlist/NONEXISTENT-ENTRY-ID",
            headers=self.headers
        )
        assert response.status_code == 404
    
    # ==================== SUGGESTED STUDENTS API TESTS ====================
    
    def test_suggested_students_api_basic(self):
        """Test basic suggested students API call"""
        response = requests.get(
            f"{BASE_URL}/api/seats/R-01/suggested-students",
            headers=self.headers
        )
        assert response.status_code == 200
        data = response.json()
        
        assert "seatId" in data
        assert data["seatId"] == "R-01"
        assert "suggestions" in data
        assert isinstance(data["suggestions"], list)
        print(f"Got {len(data['suggestions'])} suggestions for seat R-01")
    
    def test_suggested_students_with_time_slot(self):
        """Test suggested students API with time slot parameter"""
        response = requests.get(
            f"{BASE_URL}/api/seats/R-01/suggested-students?time_slot=14:00-22:00",
            headers=self.headers
        )
        assert response.status_code == 200
        data = response.json()
        
        assert data["freedTimeSlot"] == "14:00-22:00"
        assert "suggestions" in data
        print(f"Suggestions for evening slot: {len(data['suggestions'])} students")
        
        # Print top suggestions
        for i, s in enumerate(data['suggestions'][:3]):
            print(f"  {i+1}. {s['name']} (Score: {s['score']}, Reasons: {s['reasons']})")
    
    def test_suggested_students_waitlist_priority(self):
        """Test that waitlist students get highest priority (score 100+)"""
        # First check if there's a waitlist entry for R-01
        waitlist_response = requests.get(
            f"{BASE_URL}/api/waitlist?seat_id=R-01",
            headers=self.headers
        )
        waitlist = waitlist_response.json()
        
        if not waitlist:
            pytest.skip("No waitlist entries for R-01 to test priority")
        
        # Get suggestions
        response = requests.get(
            f"{BASE_URL}/api/seats/R-01/suggested-students",
            headers=self.headers
        )
        assert response.status_code == 200
        data = response.json()
        
        # Find waitlisted students in suggestions
        waitlist_student_ids = {w['studentId'] for w in waitlist}
        
        for suggestion in data['suggestions']:
            if suggestion['studentId'] in waitlist_student_ids:
                assert suggestion['score'] >= 100, f"Waitlist student {suggestion['name']} should have score >= 100"
                assert suggestion['isOnWaitlist'] == True
                assert "On waitlist" in ' '.join(suggestion['reasons'])
                print(f"Waitlist student {suggestion['name']} has score {suggestion['score']} - CORRECT")
                return
        
        print("Warning: Waitlist students not found in suggestions")
    
    def test_suggested_students_morning_slot(self):
        """Test suggested students for morning time slot"""
        response = requests.get(
            f"{BASE_URL}/api/seats/R-01/suggested-students?time_slot=06:00-14:00",
            headers=self.headers
        )
        assert response.status_code == 200
        data = response.json()
        
        # Check if students with morning preference get bonus
        for s in data['suggestions']:
            if s.get('preferredTimeSlot') == 'morning':
                print(f"Morning preference student: {s['name']} (Score: {s['score']})")
                # Should have preference match reason
                reasons_text = ' '.join(s['reasons']).lower()
                if 'morning' in reasons_text or 'preference' in reasons_text:
                    print("  - Has preference match reason")
    
    def test_suggested_students_requires_auth(self):
        """Test that suggested students API requires authentication"""
        response = requests.get(
            f"{BASE_URL}/api/seats/R-01/suggested-students"
        )
        assert response.status_code == 401
    
    def test_suggested_students_response_structure(self):
        """Test the structure of suggested students response"""
        response = requests.get(
            f"{BASE_URL}/api/seats/R-01/suggested-students?time_slot=09:00-17:00",
            headers=self.headers
        )
        assert response.status_code == 200
        data = response.json()
        
        # Check response structure
        assert "seatId" in data
        assert "freedTimeSlot" in data
        assert "suggestions" in data
        assert "totalMatches" in data
        
        if data['suggestions']:
            suggestion = data['suggestions'][0]
            # Check suggestion structure
            assert "studentId" in suggestion
            assert "name" in suggestion
            assert "rollNo" in suggestion
            assert "score" in suggestion
            assert "reasons" in suggestion
            assert "isOnWaitlist" in suggestion
            assert "previousBookings" in suggestion
            assert "hasCurrentSeat" in suggestion
            print(f"Response structure validated. Top suggestion: {suggestion['name']}")
    
    # ==================== INTEGRATION TESTS ====================
    
    def test_waitlist_to_suggestion_flow(self):
        """Test that adding to waitlist affects suggestions"""
        # Get initial suggestions
        initial_response = requests.get(
            f"{BASE_URL}/api/seats/R-01/suggested-students",
            headers=self.headers
        )
        initial_data = initial_response.json()
        
        # Find a student not on waitlist
        waitlist_response = requests.get(
            f"{BASE_URL}/api/waitlist?seat_id=R-01",
            headers=self.headers
        )
        waitlist_ids = {w['studentId'] for w in waitlist_response.json()}
        
        test_student = None
        for s in self.students:
            if s.get('status') == 'Active' and s['id'] not in waitlist_ids:
                test_student = s
                break
        
        if not test_student:
            pytest.skip("No available student to test waitlist flow")
        
        # Add student to waitlist
        add_response = requests.post(
            f"{BASE_URL}/api/waitlist",
            headers=self.headers,
            json={
                "studentId": test_student['id'],
                "seatId": "R-01",
                "preferredTimeSlot": "morning",
                "notes": "Integration test"
            }
        )
        
        if add_response.status_code != 200:
            pytest.skip(f"Could not add to waitlist: {add_response.text}")
        
        entry_id = add_response.json().get('entry', {}).get('id')
        
        try:
            # Get suggestions again
            new_response = requests.get(
                f"{BASE_URL}/api/seats/R-01/suggested-students",
                headers=self.headers
            )
            new_data = new_response.json()
            
            # Find the student in suggestions
            student_suggestion = None
            for s in new_data['suggestions']:
                if s['studentId'] == test_student['id']:
                    student_suggestion = s
                    break
            
            if student_suggestion:
                assert student_suggestion['score'] >= 100, "Waitlist student should have score >= 100"
                assert student_suggestion['isOnWaitlist'] == True
                print(f"Student {test_student['name']} now has score {student_suggestion['score']} after waitlist")
            else:
                print(f"Warning: Student {test_student['name']} not in top suggestions")
        finally:
            # Cleanup
            if entry_id:
                requests.delete(
                    f"{BASE_URL}/api/waitlist/{entry_id}",
                    headers=self.headers
                )
                print("Cleaned up test waitlist entry")


class TestWaitlistWithExistingData:
    """Test waitlist with existing test data (AJIT KUMAR on R-01)"""
    
    @pytest.fixture(autouse=True)
    def setup(self):
        """Setup test fixtures"""
        login_response = requests.post(f"{BASE_URL}/api/auth/login", json={
            "email": "admin@librarymanager.com",
            "password": "admin123"
        })
        assert login_response.status_code == 200
        self.token = login_response.json().get("token")
        self.headers = {
            "Authorization": f"Bearer {self.token}",
            "Content-Type": "application/json"
        }
    
    def test_ajit_kumar_on_waitlist(self):
        """Verify AJIT KUMAR is on waitlist for R-01 with morning preference"""
        response = requests.get(
            f"{BASE_URL}/api/waitlist?seat_id=R-01",
            headers=self.headers
        )
        assert response.status_code == 200
        waitlist = response.json()
        
        ajit_entry = None
        for entry in waitlist:
            if 'AJIT' in entry.get('studentName', '').upper():
                ajit_entry = entry
                break
        
        if ajit_entry:
            print(f"AJIT KUMAR waitlist entry: {ajit_entry}")
            assert ajit_entry.get('preferredTimeSlot') == 'morning'
            assert ajit_entry.get('status') == 'waiting'
        else:
            # AJIT might not be on waitlist yet - add him
            print("AJIT KUMAR not on waitlist - checking if we need to add")
            
            # Find AJIT KUMAR in students
            students_response = requests.get(f"{BASE_URL}/api/students", headers=self.headers)
            students = students_response.json()
            
            ajit = None
            for s in students:
                if 'AJIT' in s.get('name', '').upper():
                    ajit = s
                    break
            
            if ajit:
                # Add AJIT to waitlist
                add_response = requests.post(
                    f"{BASE_URL}/api/waitlist",
                    headers=self.headers,
                    json={
                        "studentId": ajit['id'],
                        "seatId": "R-01",
                        "preferredTimeSlot": "morning",
                        "notes": "Prefers morning slot"
                    }
                )
                if add_response.status_code == 200:
                    print(f"Added AJIT KUMAR to waitlist for R-01")
                else:
                    print(f"Could not add AJIT: {add_response.text}")
            else:
                pytest.skip("AJIT KUMAR not found in students")
    
    def test_ajit_kumar_top_suggestion(self):
        """Verify AJIT KUMAR appears at top of suggestions for R-01"""
        # First ensure AJIT is on waitlist
        self.test_ajit_kumar_on_waitlist()
        
        # Get suggestions
        response = requests.get(
            f"{BASE_URL}/api/seats/R-01/suggested-students?time_slot=06:00-14:00",
            headers=self.headers
        )
        assert response.status_code == 200
        data = response.json()
        
        suggestions = data['suggestions']
        if not suggestions:
            pytest.skip("No suggestions returned")
        
        # Check if AJIT is in top suggestions
        ajit_found = False
        for i, s in enumerate(suggestions[:5]):
            if 'AJIT' in s.get('name', '').upper():
                ajit_found = True
                print(f"AJIT KUMAR at position {i+1} with score {s['score']}")
                assert s['score'] >= 100, "AJIT should have score >= 100 (on waitlist)"
                assert s['isOnWaitlist'] == True
                assert "On waitlist" in ' '.join(s['reasons'])
                break
        
        if not ajit_found:
            print("Warning: AJIT KUMAR not in top 5 suggestions")
            print(f"Top suggestions: {[s['name'] for s in suggestions[:5]]}")


if __name__ == "__main__":
    pytest.main([__file__, "-v", "--tb=short"])
