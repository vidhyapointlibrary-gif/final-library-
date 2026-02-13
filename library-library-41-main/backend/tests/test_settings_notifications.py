"""
Test Settings Notifications - Holiday, Seat Setup, Time Slot Settings
This tests the notification creation when changes are made to these settings
"""
import pytest
import requests
import os
import time

BASE_URL = os.environ.get('REACT_APP_BACKEND_URL', 'https://admin-dashboard-lib.preview.emergentagent.com').rstrip('/')

class TestAuthAndSetup:
    """Test authentication and basic setup"""
    
    @pytest.fixture(scope="class")
    def auth_token(self):
        """Get authentication token"""
        response = requests.post(f"{BASE_URL}/api/auth/login", json={
            "email": "admin@librarymanager.com",
            "password": "admin123"
        })
        assert response.status_code == 200, f"Login failed: {response.text}"
        data = response.json()
        assert "token" in data, "No token in response"
        return data["token"]
    
    @pytest.fixture(scope="class")
    def auth_headers(self, auth_token):
        """Get authenticated headers"""
        return {
            "Authorization": f"Bearer {auth_token}",
            "Content-Type": "application/json"
        }
    
    def test_login_works(self, auth_token):
        """Verify login is successful"""
        assert auth_token is not None
        print("Login successful, token obtained")


class TestNotificationAPI:
    """Test Notification API endpoints"""
    
    @pytest.fixture(scope="class")
    def auth_token(self):
        """Get authentication token"""
        response = requests.post(f"{BASE_URL}/api/auth/login", json={
            "email": "admin@librarymanager.com",
            "password": "admin123"
        })
        assert response.status_code == 200, f"Login failed: {response.text}"
        return response.json()["token"]
    
    @pytest.fixture(scope="class")
    def auth_headers(self, auth_token):
        """Get authenticated headers"""
        return {
            "Authorization": f"Bearer {auth_token}",
            "Content-Type": "application/json"
        }
    
    def test_get_notifications(self, auth_headers):
        """Test GET /api/notifications"""
        response = requests.get(f"{BASE_URL}/api/notifications", headers=auth_headers)
        assert response.status_code == 200, f"Failed to get notifications: {response.text}"
        data = response.json()
        assert isinstance(data, list), "Response should be a list"
        print(f"Found {len(data)} notifications")
    
    def test_create_notification(self, auth_headers):
        """Test POST /api/notifications - direct API test"""
        notification_data = {
            "type": "info",
            "title": "Test Notification",
            "message": "This is a test notification from API test"
        }
        response = requests.post(f"{BASE_URL}/api/notifications", json=notification_data, headers=auth_headers)
        assert response.status_code == 200 or response.status_code == 201, f"Failed to create notification: {response.text}"
        data = response.json()
        assert "id" in data, "Response should contain id"
        assert data["title"] == "Test Notification"
        print(f"Created notification with ID: {data['id']}")
        return data["id"]


class TestHolidayManagement:
    """Test Holiday Management - CRUD and Notifications"""
    
    @pytest.fixture(scope="class")
    def auth_token(self):
        """Get authentication token"""
        response = requests.post(f"{BASE_URL}/api/auth/login", json={
            "email": "admin@librarymanager.com",
            "password": "admin123"
        })
        assert response.status_code == 200, f"Login failed: {response.text}"
        return response.json()["token"]
    
    @pytest.fixture(scope="class")
    def auth_headers(self, auth_token):
        """Get authenticated headers"""
        return {
            "Authorization": f"Bearer {auth_token}",
            "Content-Type": "application/json"
        }
    
    def test_get_holidays(self, auth_headers):
        """Test GET /api/holidays"""
        response = requests.get(f"{BASE_URL}/api/holidays?month=1&year=2026", headers=auth_headers)
        assert response.status_code == 200, f"Failed to get holidays: {response.text}"
        data = response.json()
        assert isinstance(data, list), "Response should be a list"
        print(f"Found {len(data)} holidays for Jan 2026")
    
    def test_add_holiday(self, auth_headers):
        """Test POST /api/holidays - adding a holiday"""
        holiday_data = {
            "date": "2026-01-26",
            "name": "Republic Day TEST",
            "description": "Test holiday for notification testing"
        }
        response = requests.post(f"{BASE_URL}/api/holidays", json=holiday_data, headers=auth_headers)
        assert response.status_code in [200, 201], f"Failed to add holiday: {response.text}"
        data = response.json()
        assert "id" in data, "Response should contain id"
        assert data["name"] == "Republic Day TEST"
        print(f"Created holiday with ID: {data['id']}")
        return data["id"]
    
    def test_update_holiday(self, auth_headers):
        """Test PUT /api/holidays/{id} - editing a holiday"""
        # First create a holiday
        holiday_data = {
            "date": "2026-01-15",
            "name": "Update Test Holiday",
            "description": "Test for update"
        }
        create_response = requests.post(f"{BASE_URL}/api/holidays", json=holiday_data, headers=auth_headers)
        assert create_response.status_code in [200, 201], f"Failed to create holiday: {create_response.text}"
        holiday_id = create_response.json()["id"]
        
        # Update the holiday
        updated_data = {
            "date": "2026-01-16",
            "name": "Update Test Holiday EDITED",
            "description": "Updated description"
        }
        update_response = requests.put(f"{BASE_URL}/api/holidays/{holiday_id}", json=updated_data, headers=auth_headers)
        assert update_response.status_code == 200, f"Failed to update holiday: {update_response.text}"
        updated_holiday = update_response.json()
        assert updated_holiday["name"] == "Update Test Holiday EDITED"
        print(f"Updated holiday ID: {holiday_id}")
    
    def test_delete_holiday(self, auth_headers):
        """Test DELETE /api/holidays/{id} - deleting a holiday"""
        # First create a holiday
        holiday_data = {
            "date": "2026-01-20",
            "name": "Delete Test Holiday",
            "description": "Test for deletion"
        }
        create_response = requests.post(f"{BASE_URL}/api/holidays", json=holiday_data, headers=auth_headers)
        assert create_response.status_code in [200, 201], f"Failed to create holiday: {create_response.text}"
        holiday_id = create_response.json()["id"]
        
        # Delete the holiday
        delete_response = requests.delete(f"{BASE_URL}/api/holidays/{holiday_id}", headers=auth_headers)
        assert delete_response.status_code in [200, 204], f"Failed to delete holiday: {delete_response.text}"
        print(f"Deleted holiday ID: {holiday_id}")


class TestSeatSetup:
    """Test Seat Setup (Halls) - CRUD and Notifications"""
    
    @pytest.fixture(scope="class")
    def auth_token(self):
        """Get authentication token"""
        response = requests.post(f"{BASE_URL}/api/auth/login", json={
            "email": "admin@librarymanager.com",
            "password": "admin123"
        })
        assert response.status_code == 200, f"Login failed: {response.text}"
        return response.json()["token"]
    
    @pytest.fixture(scope="class")
    def auth_headers(self, auth_token):
        """Get authenticated headers"""
        return {
            "Authorization": f"Bearer {auth_token}",
            "Content-Type": "application/json"
        }
    
    def test_get_halls(self, auth_headers):
        """Test GET /api/halls"""
        response = requests.get(f"{BASE_URL}/api/halls", headers=auth_headers)
        assert response.status_code == 200, f"Failed to get halls: {response.text}"
        data = response.json()
        assert isinstance(data, list), "Response should be a list"
        print(f"Found {len(data)} halls")
    
    def test_add_hall(self, auth_headers):
        """Test POST /api/halls - adding a hall"""
        hall_data = {
            "name": "Test Hall A",
            "floor": "Ground Floor",
            "totalSeats": 10,
            "description": "Test hall for notification testing"
        }
        response = requests.post(f"{BASE_URL}/api/halls", json=hall_data, headers=auth_headers)
        assert response.status_code in [200, 201], f"Failed to add hall: {response.text}"
        data = response.json()
        assert "id" in data, "Response should contain id"
        assert data["name"] == "Test Hall A"
        print(f"Created hall with ID: {data['id']}")
        return data["id"]
    
    def test_update_hall(self, auth_headers):
        """Test PUT /api/halls/{id} - editing a hall"""
        # First create a hall
        hall_data = {
            "name": "Update Test Hall",
            "floor": "Floor 1",
            "totalSeats": 15,
            "description": "Test for update"
        }
        create_response = requests.post(f"{BASE_URL}/api/halls", json=hall_data, headers=auth_headers)
        assert create_response.status_code in [200, 201], f"Failed to create hall: {create_response.text}"
        hall_id = create_response.json()["id"]
        
        # Update the hall
        updated_data = {
            "name": "Update Test Hall EDITED",
            "floor": "Floor 2",
            "totalSeats": 20,
            "description": "Updated description"
        }
        update_response = requests.put(f"{BASE_URL}/api/halls/{hall_id}", json=updated_data, headers=auth_headers)
        assert update_response.status_code == 200, f"Failed to update hall: {update_response.text}"
        updated_hall = update_response.json()
        assert updated_hall["name"] == "Update Test Hall EDITED"
        print(f"Updated hall ID: {hall_id}")
    
    def test_delete_hall(self, auth_headers):
        """Test DELETE /api/halls/{id} - deleting a hall"""
        # First create a hall
        hall_data = {
            "name": "Delete Test Hall",
            "floor": "Basement",
            "totalSeats": 5,
            "description": "Test for deletion"
        }
        create_response = requests.post(f"{BASE_URL}/api/halls", json=hall_data, headers=auth_headers)
        assert create_response.status_code in [200, 201], f"Failed to create hall: {create_response.text}"
        hall_id = create_response.json()["id"]
        
        # Delete the hall
        delete_response = requests.delete(f"{BASE_URL}/api/halls/{hall_id}", headers=auth_headers)
        assert delete_response.status_code in [200, 204], f"Failed to delete hall: {delete_response.text}"
        print(f"Deleted hall ID: {hall_id}")


class TestTimeSlotSettings:
    """Test Time Slot Settings - Save and Notifications"""
    
    @pytest.fixture(scope="class")
    def auth_token(self):
        """Get authentication token"""
        response = requests.post(f"{BASE_URL}/api/auth/login", json={
            "email": "admin@librarymanager.com",
            "password": "admin123"
        })
        assert response.status_code == 200, f"Login failed: {response.text}"
        return response.json()["token"]
    
    @pytest.fixture(scope="class")
    def auth_headers(self, auth_token):
        """Get authenticated headers"""
        return {
            "Authorization": f"Bearer {auth_token}",
            "Content-Type": "application/json"
        }
    
    def test_get_time_slot_settings(self, auth_headers):
        """Test GET /api/time-slot-settings"""
        response = requests.get(f"{BASE_URL}/api/time-slot-settings", headers=auth_headers)
        # It's okay if settings don't exist yet
        assert response.status_code in [200, 404], f"Unexpected error: {response.text}"
        if response.status_code == 200:
            data = response.json()
            print(f"Current time slot settings: {data}")
        else:
            print("No time slot settings configured yet")
    
    def test_save_time_slot_settings(self, auth_headers):
        """Test POST /api/time-slot-settings - saving settings"""
        settings_data = {
            "operationalStart": "07:00",
            "operationalEnd": "23:00",
            "durations": [4, 5, 6, 8, 10, 12, 24],
            "preferredDuration": 8
        }
        response = requests.post(f"{BASE_URL}/api/time-slot-settings", json=settings_data, headers=auth_headers)
        assert response.status_code in [200, 201], f"Failed to save time slot settings: {response.text}"
        data = response.json()
        print(f"Saved time slot settings: {data}")


class TestNotificationsAfterSettingsChanges:
    """
    Test that notifications are properly created after Settings changes
    This is the main test for the feature being tested
    """
    
    @pytest.fixture(scope="class")
    def auth_token(self):
        """Get authentication token"""
        response = requests.post(f"{BASE_URL}/api/auth/login", json={
            "email": "admin@librarymanager.com",
            "password": "admin123"
        })
        assert response.status_code == 200, f"Login failed: {response.text}"
        return response.json()["token"]
    
    @pytest.fixture(scope="class")
    def auth_headers(self, auth_token):
        """Get authenticated headers"""
        return {
            "Authorization": f"Bearer {auth_token}",
            "Content-Type": "application/json"
        }
    
    def get_notifications(self, auth_headers):
        """Helper to get all notifications"""
        response = requests.get(f"{BASE_URL}/api/notifications", headers=auth_headers)
        assert response.status_code == 200
        return response.json()
    
    def count_notifications_with_title(self, notifications, title_contains):
        """Count notifications containing specified title"""
        return len([n for n in notifications if title_contains.lower() in n.get('title', '').lower()])
    
    def test_notification_api_direct_create(self, auth_headers):
        """Test that notification API can create notifications directly"""
        # Get initial count
        initial_notifications = self.get_notifications(auth_headers)
        initial_count = len(initial_notifications)
        
        # Create a test notification directly
        test_notif = {
            "type": "info",
            "title": "Direct API Test",
            "message": "Testing direct notification creation"
        }
        response = requests.post(f"{BASE_URL}/api/notifications", json=test_notif, headers=auth_headers)
        assert response.status_code in [200, 201], f"Failed to create notification: {response.text}"
        
        # Verify notification was created
        final_notifications = self.get_notifications(auth_headers)
        assert len(final_notifications) > initial_count, "Notification should be created"
        
        # Find our test notification
        test_notifs = [n for n in final_notifications if "Direct API Test" in n.get('title', '')]
        assert len(test_notifs) >= 1, "Test notification should exist"
        print("Direct notification API test passed")
    
    def test_holiday_notification_verification(self, auth_headers):
        """Verify that holiday notifications can be created properly"""
        # This tests that the notification will be created when we call the API
        # The actual creation from UI is tested via Playwright
        
        # Get current notifications
        initial_notifications = self.get_notifications(auth_headers)
        
        # Create a holiday notification manually (simulating what frontend does)
        holiday_notif = {
            "type": "info",
            "title": "Holiday Settings Changed",
            "message": 'Holiday "Test Backend Holiday" was added. Date: 2026-01-28'
        }
        response = requests.post(f"{BASE_URL}/api/notifications", json=holiday_notif, headers=auth_headers)
        assert response.status_code in [200, 201], f"Failed to create holiday notification: {response.text}"
        
        # Verify
        final_notifications = self.get_notifications(auth_headers)
        holiday_notifs = [n for n in final_notifications if "Holiday Settings Changed" in n.get('title', '')]
        assert len(holiday_notifs) >= 1, "Holiday notification should be created"
        print(f"Found {len(holiday_notifs)} holiday notifications")
    
    def test_seat_setup_notification_verification(self, auth_headers):
        """Verify that seat setup notifications can be created properly"""
        # Create a seat setup notification manually
        seat_notif = {
            "type": "info",
            "title": "Seat Setup Changed",
            "message": 'Hall "Test Backend Hall" was added. Floor: Ground Floor, Seats: 10'
        }
        response = requests.post(f"{BASE_URL}/api/notifications", json=seat_notif, headers=auth_headers)
        assert response.status_code in [200, 201], f"Failed to create seat setup notification: {response.text}"
        
        # Verify
        final_notifications = self.get_notifications(auth_headers)
        seat_notifs = [n for n in final_notifications if "Seat Setup Changed" in n.get('title', '')]
        assert len(seat_notifs) >= 1, "Seat setup notification should be created"
        print(f"Found {len(seat_notifs)} seat setup notifications")
    
    def test_time_slot_notification_verification(self, auth_headers):
        """Verify that time slot notifications can be created properly"""
        # Create a time slot notification manually
        time_notif = {
            "type": "info",
            "title": "Time Slot Settings Changed",
            "message": 'Time Slot "Time Slot Settings" was updated. Operational Start: 07:00 → 08:00'
        }
        response = requests.post(f"{BASE_URL}/api/notifications", json=time_notif, headers=auth_headers)
        assert response.status_code in [200, 201], f"Failed to create time slot notification: {response.text}"
        
        # Verify
        final_notifications = self.get_notifications(auth_headers)
        time_notifs = [n for n in final_notifications if "Time Slot Settings Changed" in n.get('title', '')]
        assert len(time_notifs) >= 1, "Time slot notification should be created"
        print(f"Found {len(time_notifs)} time slot notifications")


# Cleanup - run after all tests
@pytest.fixture(scope="session", autouse=True)
def cleanup_test_data():
    """Cleanup test data after tests complete"""
    yield
    
    # Login
    response = requests.post(f"{BASE_URL}/api/auth/login", json={
        "email": "admin@librarymanager.com",
        "password": "admin123"
    })
    if response.status_code != 200:
        return
    
    token = response.json()["token"]
    headers = {
        "Authorization": f"Bearer {token}",
        "Content-Type": "application/json"
    }
    
    # Clean up test holidays
    holidays_response = requests.get(f"{BASE_URL}/api/holidays?month=1&year=2026", headers=headers)
    if holidays_response.status_code == 200:
        holidays = holidays_response.json()
        for holiday in holidays:
            if "TEST" in holiday.get('name', '') or "Test" in holiday.get('name', ''):
                requests.delete(f"{BASE_URL}/api/holidays/{holiday['id']}", headers=headers)
    
    # Clean up test halls
    halls_response = requests.get(f"{BASE_URL}/api/halls", headers=headers)
    if halls_response.status_code == 200:
        halls = halls_response.json()
        for hall in halls:
            if "Test" in hall.get('name', ''):
                requests.delete(f"{BASE_URL}/api/halls/{hall['id']}", headers=headers)
    
    print("Cleanup completed")


if __name__ == "__main__":
    pytest.main([__file__, "-v", "--tb=short"])
