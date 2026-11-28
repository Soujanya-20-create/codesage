from fastapi import APIRouter

from app.api.v1 import auth, health, innovations, repositories, snapshots, users, workspaces

api_router = APIRouter()
api_router.include_router(health.router, tags=["health"])
api_router.include_router(auth.router, prefix="/auth", tags=["auth"])
api_router.include_router(users.router, prefix="/users", tags=["users"])
api_router.include_router(workspaces.router, prefix="/workspaces", tags=["workspaces"])
api_router.include_router(repositories.router, tags=["repositories"])
api_router.include_router(snapshots.router, tags=["snapshots"])
api_router.include_router(innovations.router, prefix="/innovations", tags=["innovations"])
