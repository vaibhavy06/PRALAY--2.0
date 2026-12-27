"""PRALAY Auth dependencies — JWT current user extraction."""
from datetime import datetime, timezone
from typing import Optional
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from sqlalchemy.exc import SQLAlchemyError

from app.core.database import get_db
from app.core.security import decode_token
from app.core.config import settings
from app.models.models import User, UserRole

security = HTTPBearer(auto_error=False)

DEMO_USER = User(
    id="00000000-0000-0000-0000-000000000001",
    email="demo.officer@pralay.gov.in",
    username="demo_officer",
    full_name="PRALAY Demo Officer (SDRF)",
    role=UserRole.ADMIN,
    is_active=True,
    is_verified=True,
    created_at=datetime.now(timezone.utc),
    last_login=None,
)


async def get_current_user(
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(security),
    db: AsyncSession = Depends(get_db),
) -> User:
    if not credentials:
        if settings.DEMO_MODE:
            return DEMO_USER
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Not authenticated",
            headers={"WWW-Authenticate": "Bearer"},
        )

    payload = decode_token(credentials.credentials)
    if not payload or payload.get("type") != "access":
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired token",
            headers={"WWW-Authenticate": "Bearer"},
        )

    user_id = payload.get("sub")
    if not user_id:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid token payload")

    try:
        result = await db.execute(select(User).where(User.id == user_id, User.deleted_at.is_(None)))
        user = result.scalar_one_or_none()
    except SQLAlchemyError:
        user = None

    if user:
        if not user.is_active:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Account is disabled")
        return user

    raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="User not found")


async def get_current_active_user(current_user: User = Depends(get_current_user)) -> User:
    return current_user


def require_role(*roles: UserRole):
    async def _checker(current_user: User = Depends(get_current_user)) -> User:
        if current_user.role not in roles:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"Insufficient permissions. Required: {[r.value for r in roles]}"
            )
        return current_user
    return _checker


require_admin = require_role(UserRole.ADMIN)
require_authority = require_role(UserRole.ADMIN, UserRole.AUTHORITY)
require_analyst = require_role(UserRole.ADMIN, UserRole.AUTHORITY, UserRole.ANALYST)
