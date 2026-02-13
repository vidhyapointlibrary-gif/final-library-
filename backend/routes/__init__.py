"""
Routes Package - Modular route definitions for the LibraryManager API

This package contains route modules that can be imported into server.py.
Each module handles a specific domain of the application.

Usage in server.py:
    from routes import auth_router, admin_router
    app.include_router(auth_router, prefix="/api")
    app.include_router(admin_router, prefix="/api")
"""

from .auth import auth_router
from .admin import admin_router

# Export all routers for easy importing
__all__ = [
    'auth_router',
    'admin_router',
]
