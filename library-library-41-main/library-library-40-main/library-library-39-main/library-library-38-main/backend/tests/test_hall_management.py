"""
Hall Management Feature Tests
Tests for Hall CRUD and auto-generated seats functionality

Endpoints tested:
- GET /api/halls - Get all halls
- POST /api/halls - Create hall (with auto-generated seats)
- GET /api/halls/{id} - Get specific hall
- PUT /api/halls/{id} - Update hall
- DELETE /api/halls/{id} - Delete hall
- GET /api/halls/{id}/seats - Get seats for hall
- GET /api/seats - Get all seats (filter by hallId)
"""

import pytest
import requests
import os
import uuid

# Get the backend URL from environment
BASE_URL = os.environ.get('REACT_APP_BACKEND_URL', '').rstrip('/')

# Test data storage
test_data = {
    "auth_token": None,
    "user_email": f"test_halls_{uuid.uuid4().hex[:6]}@test.com",
    "user_password": "TestPass123!",
    "created_hall_id": None,
    "test_hall_name": f"Test Hall {uuid.uuid4().hex[:6]}"
}


class TestSetup:
    """Setup tests - register user and get auth token"""
    
    def test_register_user(self):
        """Register a test user for authenticated requests"""
        response = requests.post(f"{BASE_URL}/api/auth/register", json={
            "email": test_data["user_email"],
            "password": test_data["user_password"],
            "name": "Test User Halls"
        })
        
        # May already exist, try login if registration fails
        if response.status_code == 400:
            # Try login instead
            response = requests.post(f"{BASE_URL}/api/auth/login", json={
                "email": test_data["user_email"],
                "password": test_data["user_password"]
            })
        
        assert response.status_code in [200, 201], f"Auth failed: {response.text}"
        data = response.json()
        assert "token" in data
        test_data["auth_token"] = data["token"]
        print(f"Auth successful, token obtained")


class TestHallCRUD:
    """Hall CRUD operations tests"""
    
    def get_headers(self):
        return {
            "Authorization": f"Bearer {test_data['auth_token']}",
            "Content-Type": "application/json"
        }
    
    def test_01_get_halls_empty_or_existing(self):
        """GET /api/halls - Should return list (possibly empty)"""
        response = requests.get(f"{BASE_URL}/api/halls", headers=self.get_headers())
        
        assert response.status_code == 200, f"Failed to get halls: {response.text}"
        data = response.json()
        assert isinstance(data, list), "Response should be a list"
        print(f"Current halls count: {len(data)}")
    
    def test_02_create_hall_with_seats(self):
        """POST /api/halls - Create hall with 10 seats"""
        hall_data = {
            "name": test_data["test_hall_name"],
            "floor": "Ground Floor",
            "totalSeats": 10,
            "description": "Test hall created for automated testing"
        }
        
        response = requests.post(
            f"{BASE_URL}/api/halls",
            json=hall_data,
            headers=self.get_headers()
        )
        
        assert response.status_code == 200, f"Failed to create hall: {response.text}"
        data = response.json()
        
        # Validate response structure
        assert "id" in data, "Response should contain 'id'"
        assert data["name"] == hall_data["name"], "Hall name mismatch"
        assert data["floor"] == hall_data["floor"], "Floor mismatch"
        assert data["totalSeats"] == hall_data["totalSeats"], "totalSeats mismatch"
        
        # Store for later tests
        test_data["created_hall_id"] = data["id"]
        print(f"Created hall: {data['name']} with ID: {data['id']}")
    
    def test_03_verify_hall_in_list(self):
        """GET /api/halls - Verify created hall appears in list"""
        response = requests.get(f"{BASE_URL}/api/halls", headers=self.get_headers())
        
        assert response.status_code == 200
        halls = response.json()
        
        hall_ids = [h["id"] for h in halls]
        assert test_data["created_hall_id"] in hall_ids, "Created hall not found in list"
        print(f"Hall {test_data['created_hall_id']} found in list")
    
    def test_04_get_hall_by_id(self):
        """GET /api/halls/{id} - Get specific hall"""
        hall_id = test_data["created_hall_id"]
        response = requests.get(f"{BASE_URL}/api/halls/{hall_id}", headers=self.get_headers())
        
        assert response.status_code == 200, f"Failed to get hall: {response.text}"
        data = response.json()
        
        assert data["id"] == hall_id
        assert data["name"] == test_data["test_hall_name"]
        print(f"Retrieved hall: {data['name']}")
    
    def test_05_verify_auto_generated_seats(self):
        """GET /api/seats - Verify 10 seats were auto-generated for the hall"""
        hall_id = test_data["created_hall_id"]
        
        # Get seats filtered by hallId
        response = requests.get(
            f"{BASE_URL}/api/seats",
            params={"hallId": hall_id},
            headers=self.get_headers()
        )
        
        assert response.status_code == 200, f"Failed to get seats: {response.text}"
        seats = response.json()
        
        # Verify seat count
        assert len(seats) == 10, f"Expected 10 seats, got {len(seats)}"
        
        # Verify seat IDs follow pattern (first letter of hall name + number)
        hall_name = test_data["test_hall_name"]
        expected_prefix = hall_name[0].upper()
        
        for seat in seats:
            assert seat["hallId"] == hall_id, "Seat not linked to correct hall"
            assert seat["status"] == "available", "New seats should be available"
            assert seat["seatId"].startswith(expected_prefix), f"Seat ID should start with {expected_prefix}"
        
        # Check seat IDs are formatted correctly (e.g., T-01, T-02, etc.)
        seat_ids = sorted([s["seatId"] for s in seats])
        print(f"Generated seat IDs: {seat_ids}")
        
        # First seat should be like T-01
        assert "-01" in seat_ids[0] or "01" in seat_ids[0], "First seat should be 01"
    
    def test_06_get_hall_seats_endpoint(self):
        """GET /api/halls/{id}/seats - Get seats for specific hall"""
        hall_id = test_data["created_hall_id"]
        response = requests.get(
            f"{BASE_URL}/api/halls/{hall_id}/seats",
            headers=self.get_headers()
        )
        
        assert response.status_code == 200, f"Failed to get hall seats: {response.text}"
        seats = response.json()
        
        assert len(seats) == 10, f"Expected 10 seats from hall endpoint, got {len(seats)}"
        print(f"Hall seats endpoint returned {len(seats)} seats")
    
    def test_07_update_hall_change_seats(self):
        """PUT /api/halls/{id} - Update hall (increase seat count)"""
        hall_id = test_data["created_hall_id"]
        
        update_data = {
            "totalSeats": 15,  # Increase from 10 to 15
            "description": "Updated test hall"
        }
        
        response = requests.put(
            f"{BASE_URL}/api/halls/{hall_id}",
            json=update_data,
            headers=self.get_headers()
        )
        
        assert response.status_code == 200, f"Failed to update hall: {response.text}"
        data = response.json()
        
        assert data["totalSeats"] == 15, "totalSeats should be updated to 15"
        print(f"Hall updated, totalSeats: {data['totalSeats']}")
    
    def test_08_verify_new_seats_added(self):
        """Verify seats increased from 10 to 15"""
        hall_id = test_data["created_hall_id"]
        
        response = requests.get(
            f"{BASE_URL}/api/seats",
            params={"hallId": hall_id},
            headers=self.get_headers()
        )
        
        assert response.status_code == 200
        seats = response.json()
        
        assert len(seats) == 15, f"Expected 15 seats after update, got {len(seats)}"
        print(f"Seat count verified: {len(seats)}")
    
    def test_09_update_hall_decrease_seats(self):
        """PUT /api/halls/{id} - Decrease seat count (only removes available seats)"""
        hall_id = test_data["created_hall_id"]
        
        update_data = {
            "totalSeats": 12  # Decrease from 15 to 12
        }
        
        response = requests.put(
            f"{BASE_URL}/api/halls/{hall_id}",
            json=update_data,
            headers=self.get_headers()
        )
        
        assert response.status_code == 200, f"Failed to decrease seats: {response.text}"
        data = response.json()
        
        assert data["totalSeats"] == 12
        print(f"Hall seat count decreased to {data['totalSeats']}")
    
    def test_10_delete_hall(self):
        """DELETE /api/halls/{id} - Delete hall and all its seats"""
        hall_id = test_data["created_hall_id"]
        
        response = requests.delete(
            f"{BASE_URL}/api/halls/{hall_id}",
            headers=self.get_headers()
        )
        
        assert response.status_code == 200, f"Failed to delete hall: {response.text}"
        data = response.json()
        
        assert "deleted" in data.get("message", "").lower(), "Delete message should confirm deletion"
        print(f"Hall deleted successfully")
    
    def test_11_verify_hall_deleted(self):
        """GET /api/halls/{id} - Verify hall no longer exists"""
        hall_id = test_data["created_hall_id"]
        
        response = requests.get(f"{BASE_URL}/api/halls/{hall_id}", headers=self.get_headers())
        
        assert response.status_code == 404, "Deleted hall should return 404"
        print("Hall confirmed deleted (404)")
    
    def test_12_verify_seats_deleted_with_hall(self):
        """GET /api/seats - Verify all seats were deleted with the hall"""
        hall_id = test_data["created_hall_id"]
        
        response = requests.get(
            f"{BASE_URL}/api/seats",
            params={"hallId": hall_id},
            headers=self.get_headers()
        )
        
        assert response.status_code == 200
        seats = response.json()
        
        assert len(seats) == 0, f"All seats should be deleted, found {len(seats)}"
        print("All seats confirmed deleted with hall")


class TestEdgeCases:
    """Edge case tests"""
    
    def get_headers(self):
        return {
            "Authorization": f"Bearer {test_data['auth_token']}",
            "Content-Type": "application/json"
        }
    
    def test_create_hall_with_zero_seats(self):
        """POST /api/halls - Create hall with 0 seats"""
        hall_data = {
            "name": f"Empty Hall {uuid.uuid4().hex[:6]}",
            "floor": "Floor 1",
            "totalSeats": 0,
            "description": "Hall with no seats"
        }
        
        response = requests.post(
            f"{BASE_URL}/api/halls",
            json=hall_data,
            headers=self.get_headers()
        )
        
        assert response.status_code == 200, f"Should allow 0 seats: {response.text}"
        data = response.json()
        
        # Cleanup
        requests.delete(f"{BASE_URL}/api/halls/{data['id']}", headers=self.get_headers())
        print("Hall with 0 seats created and deleted successfully")
    
    def test_create_hall_missing_name(self):
        """POST /api/halls - Should fail without name"""
        hall_data = {
            "floor": "Ground Floor",
            "totalSeats": 5
        }
        
        response = requests.post(
            f"{BASE_URL}/api/halls",
            json=hall_data,
            headers=self.get_headers()
        )
        
        # Should return validation error (422) or bad request (400)
        assert response.status_code in [400, 422], f"Should fail without name: {response.status_code}"
        print("Validation correctly rejects hall without name")
    
    def test_get_nonexistent_hall(self):
        """GET /api/halls/{id} - Should return 404 for non-existent hall"""
        fake_id = str(uuid.uuid4())
        
        response = requests.get(
            f"{BASE_URL}/api/halls/{fake_id}",
            headers=self.get_headers()
        )
        
        assert response.status_code == 404
        print("404 returned for non-existent hall")


if __name__ == "__main__":
    pytest.main([__file__, "-v", "--tb=short"])
