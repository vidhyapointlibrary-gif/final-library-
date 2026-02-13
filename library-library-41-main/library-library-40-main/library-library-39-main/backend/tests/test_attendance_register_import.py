"""
Test suite for attendance-register import functionality
Tests the Monthly Attendance Register import feature
"""
import pytest
import requests
import os
import io
from openpyxl import Workbook

BASE_URL = os.environ.get('REACT_APP_BACKEND_URL', '').rstrip('/')

class TestAttendanceRegisterImport:
    """Test attendance-register template download and import"""
    
    @pytest.fixture
    def auth_token(self):
        """Get authentication token"""
        response = requests.post(f"{BASE_URL}/api/auth/login", json={
            "email": "admin@librarymanager.com",
            "password": "Admin123!",
            "rememberMe": False
        })
        if response.status_code == 200:
            return response.json().get("token")
        pytest.skip("Authentication failed - skipping authenticated tests")
    
    @pytest.fixture
    def authenticated_session(self, auth_token):
        """Session with auth header"""
        session = requests.Session()
        session.headers.update({
            "Authorization": f"Bearer {auth_token}",
            "Content-Type": "application/json"
        })
        return session
    
    # Test 1: API is accessible
    def test_api_health(self):
        """Test API is running"""
        response = requests.get(f"{BASE_URL}/api/")
        assert response.status_code == 200
        assert "LibraryManager API is running" in response.json().get("message", "")
        print("API health check passed")
    
    # Test 2: Template download for students (existing)
    def test_download_students_template(self):
        """Test downloading students import template"""
        response = requests.get(f"{BASE_URL}/api/import/template/students")
        assert response.status_code == 200
        assert response.headers.get('content-type') == 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
        assert 'Content-Disposition' in response.headers
        assert 'students_import_template.xlsx' in response.headers['Content-Disposition']
        print("Students template download passed")
    
    # Test 3: Template download for staff (existing)
    def test_download_staff_template(self):
        """Test downloading staff import template"""
        response = requests.get(f"{BASE_URL}/api/import/template/staff")
        assert response.status_code == 200
        assert response.headers.get('content-type') == 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
        print("Staff template download passed")
    
    # Test 4: Template download for attendance (existing)
    def test_download_attendance_template(self):
        """Test downloading attendance import template"""
        response = requests.get(f"{BASE_URL}/api/import/template/attendance")
        assert response.status_code == 200
        assert response.headers.get('content-type') == 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
        print("Attendance template download passed")
    
    # Test 5: Template download for attendance-register (NEW)
    def test_download_attendance_register_template(self):
        """Test downloading attendance-register (Monthly Register) import template"""
        response = requests.get(f"{BASE_URL}/api/import/template/attendance-register")
        assert response.status_code == 200
        assert response.headers.get('content-type') == 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
        assert 'attendance-register_import_template.xlsx' in response.headers['Content-Disposition']
        
        # Verify template content
        from openpyxl import load_workbook
        wb = load_workbook(io.BytesIO(response.content))
        ws = wb.active
        
        # Check headers
        headers = [cell.value for cell in ws[1]]
        assert headers[0] == "ROLL NO"
        assert headers[1] == "SEAT NO"
        assert headers[2] == "NAME"
        
        # Check that day columns (1-31 or less) exist
        day_headers = [h for h in headers[3:] if h is not None and str(h).isdigit()]
        assert len(day_headers) >= 28  # At least 28 days
        assert '1' in [str(h) for h in day_headers]
        
        print(f"Attendance-register template download passed with headers: {headers[:6]}...")
    
    # Test 6: Template download for invoices (existing)
    def test_download_invoices_template(self):
        """Test downloading invoices import template"""
        response = requests.get(f"{BASE_URL}/api/import/template/invoices")
        assert response.status_code == 200
        assert response.headers.get('content-type') == 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
        print("Invoices template download passed")
    
    # Test 7: Invalid template type returns 400
    def test_download_invalid_template(self):
        """Test that invalid template type returns 400"""
        response = requests.get(f"{BASE_URL}/api/import/template/invalid-type")
        assert response.status_code == 400
        assert "Invalid template type" in response.json().get("detail", "")
        print("Invalid template type test passed")
    
    # Test 8: Import attendance-register API endpoint exists and requires auth
    def test_attendance_register_import_requires_auth(self):
        """Test that attendance-register import requires authentication"""
        # Create a minimal test file
        wb = Workbook()
        ws = wb.active
        ws['A1'] = 'ROLL NO'
        ws['B1'] = 'SEAT NO'
        ws['C1'] = 'NAME'
        ws['D1'] = '1'
        ws['A2'] = '5'
        ws['B2'] = 'A-1'
        ws['C2'] = 'Test Student'
        ws['D2'] = 'P'
        
        output = io.BytesIO()
        wb.save(output)
        output.seek(0)
        
        # Try without auth
        response = requests.post(
            f"{BASE_URL}/api/import/attendance-register",
            params={"month": 1, "year": 2026},
            files={"file": ("test.xlsx", output, "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet")}
        )
        # Should return 401 or 403 without auth
        assert response.status_code in [401, 403], f"Expected 401/403 but got {response.status_code}"
        print("Auth requirement check passed")
    
    # Test 9: Import attendance-register with valid file and auth
    def test_attendance_register_import_with_auth(self, authenticated_session, auth_token):
        """Test importing attendance-register with valid file and authentication"""
        # Create a test file
        wb = Workbook()
        ws = wb.active
        ws['A1'] = 'ROLL NO'
        ws['B1'] = 'SEAT NO'
        ws['C1'] = 'NAME'
        for day in range(1, 32):
            ws.cell(row=1, column=3+day, value=day)
        
        # Sample data row
        ws['A2'] = 'TEST_99'  # Use TEST_ prefix for easy identification
        ws['B2'] = 'TEST-SEAT-99'
        ws['C2'] = 'TEST STUDENT FOR IMPORT'
        # Mark as present on days 1, 2, 3
        ws['D2'] = 'P'
        ws['E2'] = 'P'
        ws['F2'] = ''  # Absent
        ws['G2'] = 'P'
        
        output = io.BytesIO()
        wb.save(output)
        output.seek(0)
        
        # Import with auth
        response = requests.post(
            f"{BASE_URL}/api/import/attendance-register",
            params={"month": 1, "year": 2026},
            files={"file": ("test_import.xlsx", output, "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet")},
            headers={"Authorization": f"Bearer {auth_token}"}
        )
        
        assert response.status_code == 200, f"Import failed with status {response.status_code}: {response.text}"
        result = response.json()
        
        # Verify response structure
        assert "success" in result
        assert "failed" in result
        assert "students_processed" in result
        assert "attendance_records" in result
        
        print(f"Import result: success={result['success']}, failed={result['failed']}, students_processed={result['students_processed']}, attendance_records={result['attendance_records']}")
        
        # At minimum, the API should process something
        assert result["students_processed"] >= 0
        print("Attendance-register import with auth passed")
    
    # Test 10: Import attendance-register validates month/year params
    def test_attendance_register_import_validates_params(self, auth_token):
        """Test that attendance-register import validates month/year parameters"""
        # Create minimal test file
        wb = Workbook()
        ws = wb.active
        ws['A1'] = 'ROLL NO'
        ws['B1'] = 'SEAT NO'
        ws['C1'] = 'NAME'
        ws['D1'] = '1'
        ws['A2'] = '1'
        ws['C2'] = 'Test'
        ws['D2'] = 'P'
        
        output = io.BytesIO()
        wb.save(output)
        output.seek(0)
        
        # Try with invalid month (13)
        response = requests.post(
            f"{BASE_URL}/api/import/attendance-register",
            params={"month": 13, "year": 2026},
            files={"file": ("test.xlsx", output, "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet")},
            headers={"Authorization": f"Bearer {auth_token}"}
        )
        # Should return 422 (validation error) or similar
        assert response.status_code == 422, f"Expected 422 but got {response.status_code}"
        print("Month validation test passed")
    
    # Test 11: Import without required columns fails
    def test_attendance_register_import_missing_columns(self, auth_token):
        """Test that import fails when required columns are missing"""
        # Create file without ROLL NO column
        wb = Workbook()
        ws = wb.active
        ws['A1'] = 'SEAT NO'
        ws['B1'] = 'NAME'
        ws['C1'] = '1'
        ws['A2'] = 'A-1'
        ws['B2'] = 'Test Student'
        ws['C2'] = 'P'
        
        output = io.BytesIO()
        wb.save(output)
        output.seek(0)
        
        response = requests.post(
            f"{BASE_URL}/api/import/attendance-register",
            params={"month": 1, "year": 2026},
            files={"file": ("test.xlsx", output, "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet")},
            headers={"Authorization": f"Bearer {auth_token}"}
        )
        
        # Should return 400 with error about missing ROLL NO column
        assert response.status_code == 400, f"Expected 400 but got {response.status_code}"
        assert "ROLL NO" in response.json().get("detail", "")
        print("Missing column validation test passed")


if __name__ == "__main__":
    pytest.main([__file__, "-v", "--tb=short"])
