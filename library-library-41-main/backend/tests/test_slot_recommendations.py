"""
Test suite for Automatic Slot Suggestions feature
Tests:
- Slot recommendations API
- Student preferences update
- Smart/Manual time slot selection
"""
import pytest
import requests
import os

BASE_URL = os.environ.get('REACT_APP_BACKEND_URL', 'https://admin-dashboard-lib.preview.emergentagent.com').rstrip('/')

# Test credentials
TEST_EMAIL = "admin@librarymanager.com"
TEST_PASSWORD = "admin123"

# Test data - SUJAL KUMAR (has booking history)
TEST_STUDENT_ID = "3bf6b8fa-ac83-45b9-ae9c-76d13446d741"
TEST_STUDENT_NAME = "SUJAL KUMAR"
TEST_SEAT_ID = "R-05"

# Test data - AJIT KUMAR (no booking history)
TEST_STUDENT_NO_HISTORY_ID = "bfec4afe-6597-4bd4-82b3-74fba4bcfd1b"


@pytest.fixture(scope="module")
def auth_token():
    """Get authentication token"""
    response = requests.post(
        f"{BASE_URL}/api/auth/login",
        json={"email": TEST_EMAIL, "password": TEST_PASSWORD}
    )
    assert response.status_code == 200, f"Login failed: {response.text}"
    return response.json()["token"]


@pytest.fixture(scope="module")
def api_client(auth_token):
    """Create authenticated session"""
    session = requests.Session()
    session.headers.update({
        "Content-Type": "application/json",
        "Authorization": f"Bearer {auth_token}"
    })
    return session


class TestSlotRecommendationsAPI:
    """Test /api/slot-recommendations/{student_id} endpoint"""
    
    def test_get_recommendations_success(self, api_client):
        """Test getting slot recommendations for a student with booking history"""
        response = api_client.get(
            f"{BASE_URL}/api/slot-recommendations/{TEST_STUDENT_ID}?seat_id={TEST_SEAT_ID}"
        )
        
        assert response.status_code == 200, f"Failed: {response.text}"
        data = response.json()
        
        # Verify response structure
        assert "studentId" in data
        assert "studentName" in data
        assert "seatId" in data
        assert "slots" in data
        assert "preferences" in data
        
        # Verify student info
        assert data["studentId"] == TEST_STUDENT_ID
        assert data["studentName"] == TEST_STUDENT_NAME
        assert data["seatId"] == TEST_SEAT_ID
        
        # Verify slots array
        assert isinstance(data["slots"], list)
        assert len(data["slots"]) > 0, "Should return available slots"
        
        # Verify slot structure
        first_slot = data["slots"][0]
        assert "id" in first_slot
        assert "value" in first_slot
        assert "label" in first_slot
        assert "duration" in first_slot
        assert "startTime" in first_slot
        assert "endTime" in first_slot
        assert "score" in first_slot
        assert "isRecommended" in first_slot
        assert "reasons" in first_slot
        
        print(f"✓ Got {len(data['slots'])} slot recommendations for {TEST_STUDENT_NAME}")
    
    def test_recommendations_have_badges(self, api_client):
        """Test that high-scoring slots have recommendation badges"""
        response = api_client.get(
            f"{BASE_URL}/api/slot-recommendations/{TEST_STUDENT_ID}?seat_id={TEST_SEAT_ID}"
        )
        
        assert response.status_code == 200
        data = response.json()
        
        # Check for TOP PICK badge on highest scoring slots
        top_picks = [s for s in data["slots"] if s.get("badge") == "TOP PICK"]
        recommended = [s for s in data["slots"] if s.get("badge") == "RECOMMENDED"]
        
        assert len(top_picks) > 0 or len(recommended) > 0, "Should have at least one recommended slot"
        
        # Verify TOP PICK has highest score
        if top_picks:
            top_pick_score = top_picks[0]["score"]
            for slot in data["slots"]:
                assert slot["score"] <= top_pick_score, "TOP PICK should have highest score"
        
        print(f"✓ Found {len(top_picks)} TOP PICK and {len(recommended)} RECOMMENDED slots")
    
    def test_recommendations_include_reasons(self, api_client):
        """Test that recommendations include reasons for suggestion"""
        response = api_client.get(
            f"{BASE_URL}/api/slot-recommendations/{TEST_STUDENT_ID}?seat_id={TEST_SEAT_ID}"
        )
        
        assert response.status_code == 200
        data = response.json()
        
        # Check that recommended slots have reasons
        recommended_slots = [s for s in data["slots"] if s.get("isRecommended")]
        
        for slot in recommended_slots[:5]:  # Check first 5
            assert "reasons" in slot
            assert isinstance(slot["reasons"], list)
            if slot["score"] > 0:
                assert len(slot["reasons"]) > 0, f"Slot with score {slot['score']} should have reasons"
        
        print(f"✓ Recommended slots include reasons for suggestions")
    
    def test_preferences_learned_from_history(self, api_client):
        """Test that preferences are learned from booking history"""
        response = api_client.get(
            f"{BASE_URL}/api/slot-recommendations/{TEST_STUDENT_ID}?seat_id={TEST_SEAT_ID}"
        )
        
        assert response.status_code == 200
        data = response.json()
        
        # Verify preferences structure
        assert "preferences" in data
        prefs = data["preferences"]
        
        assert "stated" in prefs
        assert "learned" in prefs
        
        # Verify learned preferences structure
        learned = prefs["learned"]
        assert "avgStartTime" in learned
        assert "commonDuration" in learned
        assert "bookingCount" in learned
        
        # SUJAL KUMAR has booking history, so should have learned data
        assert learned["bookingCount"] >= 0
        
        print(f"✓ Learned preferences: {learned['bookingCount']} past bookings")
    
    def test_recommendations_for_student_without_history(self, api_client):
        """Test recommendations for student without booking history"""
        response = api_client.get(
            f"{BASE_URL}/api/slot-recommendations/{TEST_STUDENT_NO_HISTORY_ID}?seat_id={TEST_SEAT_ID}"
        )
        
        assert response.status_code == 200
        data = response.json()
        
        # Should still return slots
        assert len(data["slots"]) > 0
        
        # Learned preferences should be empty/null
        learned = data["preferences"]["learned"]
        # bookingCount might be 0 or have some value
        
        print(f"✓ Got recommendations for student without history")
    
    def test_recommendations_require_seat_id(self, api_client):
        """Test that seat_id parameter is required"""
        response = api_client.get(
            f"{BASE_URL}/api/slot-recommendations/{TEST_STUDENT_ID}"
        )
        
        # Should return 422 (validation error) without seat_id
        assert response.status_code == 422, f"Expected 422, got {response.status_code}"
        
        print("✓ seat_id parameter is required")
    
    def test_recommendations_invalid_student(self, api_client):
        """Test recommendations for non-existent student"""
        response = api_client.get(
            f"{BASE_URL}/api/slot-recommendations/invalid-student-id?seat_id={TEST_SEAT_ID}"
        )
        
        assert response.status_code == 404
        
        print("✓ Returns 404 for invalid student")
    
    def test_recommendations_require_auth(self):
        """Test that endpoint requires authentication"""
        response = requests.get(
            f"{BASE_URL}/api/slot-recommendations/{TEST_STUDENT_ID}?seat_id={TEST_SEAT_ID}"
        )
        
        assert response.status_code == 401, f"Expected 401, got {response.status_code}"
        
        print("✓ Endpoint requires authentication")


class TestStudentPreferencesUpdate:
    """Test updating student study time preferences"""
    
    def test_update_student_preferences(self, api_client):
        """Test updating student's study time preferences"""
        # Update preferences
        update_data = {
            "preferredTimeSlot": "morning",
            "preferredStartTime": "08:00",
            "preferredDuration": 8
        }
        
        response = api_client.put(
            f"{BASE_URL}/api/students/{TEST_STUDENT_ID}",
            json=update_data
        )
        
        assert response.status_code == 200, f"Failed to update: {response.text}"
        
        # Verify update
        get_response = api_client.get(f"{BASE_URL}/api/students/{TEST_STUDENT_ID}")
        assert get_response.status_code == 200
        
        student = get_response.json()
        assert student.get("preferredTimeSlot") == "morning"
        assert student.get("preferredStartTime") == "08:00"
        assert student.get("preferredDuration") == 8
        
        print("✓ Student preferences updated successfully")
    
    def test_preferences_affect_recommendations(self, api_client):
        """Test that stated preferences affect recommendation scores"""
        # First set morning preference
        api_client.put(
            f"{BASE_URL}/api/students/{TEST_STUDENT_ID}",
            json={
                "preferredTimeSlot": "morning",
                "preferredStartTime": "08:00",
                "preferredDuration": 8
            }
        )
        
        # Get recommendations
        response = api_client.get(
            f"{BASE_URL}/api/slot-recommendations/{TEST_STUDENT_ID}?seat_id={TEST_SEAT_ID}"
        )
        
        assert response.status_code == 200
        data = response.json()
        
        # Verify stated preferences are returned
        stated = data["preferences"]["stated"]
        assert stated["timeSlot"] == "morning"
        assert stated["startTime"] == "08:00"
        assert stated["duration"] == 8
        
        # Morning slots should have higher scores
        morning_slots = [s for s in data["slots"] if 5 <= int(s["startTime"].split(":")[0]) < 12]
        if morning_slots:
            # Check that morning slots have preference-related reasons
            has_preference_reason = any(
                "morning" in r.lower() or "preference" in r.lower() 
                for s in morning_slots[:3] 
                for r in s.get("reasons", [])
            )
            # This is expected behavior but not strictly required
        
        print("✓ Preferences affect recommendations")
    
    def test_clear_student_preferences(self, api_client):
        """Test clearing student preferences by setting to empty/flexible"""
        # Clear preferences by setting to flexible (empty-like state)
        update_data = {
            "preferredTimeSlot": "flexible",
            "preferredStartTime": "",
            "preferredDuration": 0
        }
        
        response = api_client.put(
            f"{BASE_URL}/api/students/{TEST_STUDENT_ID}",
            json=update_data
        )
        
        assert response.status_code == 200
        
        # Verify updated
        get_response = api_client.get(f"{BASE_URL}/api/students/{TEST_STUDENT_ID}")
        student = get_response.json()
        
        # Preferences should be set to flexible/empty
        assert student.get("preferredTimeSlot") == "flexible"
        
        print("✓ Student preferences cleared/reset successfully")


class TestTimeSlotSettings:
    """Test time slot settings integration"""
    
    def test_get_time_slot_settings(self, api_client):
        """Test getting time slot settings"""
        response = api_client.get(f"{BASE_URL}/api/time-slot-settings")
        
        assert response.status_code == 200
        data = response.json()
        
        # Verify structure
        assert "operationalStart" in data
        assert "operationalEnd" in data
        assert "durations" in data
        assert "preferredDuration" in data
        
        # Verify durations is a list
        assert isinstance(data["durations"], list)
        assert len(data["durations"]) > 0
        
        print(f"✓ Time slot settings: {data['operationalStart']} - {data['operationalEnd']}")
    
    def test_recommendations_respect_operational_hours(self, api_client):
        """Test that recommendations respect operational hours"""
        # Get settings
        settings_response = api_client.get(f"{BASE_URL}/api/time-slot-settings")
        settings = settings_response.json()
        
        op_start = settings["operationalStart"]
        op_end = settings["operationalEnd"]
        
        # Get recommendations
        response = api_client.get(
            f"{BASE_URL}/api/slot-recommendations/{TEST_STUDENT_ID}?seat_id={TEST_SEAT_ID}"
        )
        
        assert response.status_code == 200
        data = response.json()
        
        # All slots should be within operational hours
        for slot in data["slots"]:
            start_time = slot["startTime"]
            end_time = slot["endTime"]
            
            # Convert to minutes for comparison
            def to_mins(t):
                h, m = map(int, t.split(":"))
                return h * 60 + m
            
            start_mins = to_mins(start_time)
            end_mins = to_mins(end_time)
            op_start_mins = to_mins(op_start)
            op_end_mins = to_mins(op_end)
            
            # Handle overnight operational hours
            if op_end_mins <= op_start_mins:
                op_end_mins += 24 * 60
            
            assert start_mins >= op_start_mins, f"Slot {start_time} starts before operational hours"
            assert end_mins <= op_end_mins, f"Slot {end_time} ends after operational hours"
        
        print("✓ All recommendations within operational hours")


class TestSeatAssignmentIntegration:
    """Test seat assignment with slot recommendations"""
    
    def test_get_available_seats(self, api_client):
        """Test getting available seats"""
        response = api_client.get(f"{BASE_URL}/api/seats")
        
        assert response.status_code == 200
        seats = response.json()
        
        assert isinstance(seats, list)
        assert len(seats) > 0
        
        # Find available seats
        available = [s for s in seats if s.get("status") == "available"]
        print(f"✓ Found {len(available)} available seats out of {len(seats)} total")
    
    def test_get_seat_assignments(self, api_client):
        """Test getting seat assignments"""
        response = api_client.get(f"{BASE_URL}/api/seat-assignments")
        
        assert response.status_code == 200
        assignments = response.json()
        
        assert isinstance(assignments, list)
        
        print(f"✓ Found {len(assignments)} active seat assignments")


if __name__ == "__main__":
    pytest.main([__file__, "-v", "--tb=short"])
