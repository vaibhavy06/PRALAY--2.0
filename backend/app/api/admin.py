"""PRALAY Admin API endpoints."""
from datetime import datetime, timezone
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func

from app.core.database import get_db
from app.auth.dependencies import require_admin
from app.models.models import User, UserRole
from app.core.config import settings

router = APIRouter(prefix="/admin", tags=["Admin"])


@router.get("/users")
async def list_users(
    current_user: User = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
):
    """List all users (admin only)."""
    result = await db.execute(select(User).where(User.deleted_at.is_(None)).order_by(User.created_at.desc()))
    users = result.scalars().all()
    return {
        "users": [
            {
                "id": str(u.id),
                "email": u.email,
                "username": u.username,
                "full_name": u.full_name,
                "role": u.role.value,
                "is_active": u.is_active,
                "created_at": u.created_at.isoformat() if u.created_at else None,
                "last_login": u.last_login.isoformat() if u.last_login else None,
            }
            for u in users
        ],
        "total": len(users),
    }


@router.put("/users/{user_id}/role")
async def update_user_role(
    user_id: str,
    role: UserRole,
    current_user: User = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
):
    """Update user role (admin only)."""
    result = await db.execute(select(User).where(User.id == user_id))
    user = result.scalar_one_or_none()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    user.role = role
    await db.commit()
    return {"message": f"User {user.email} role updated to {role.value}"}


@router.put("/users/{user_id}/status")
async def toggle_user_status(
    user_id: str,
    is_active: bool,
    current_user: User = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
):
    """Enable/disable a user (admin only)."""
    result = await db.execute(select(User).where(User.id == user_id))
    user = result.scalar_one_or_none()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    user.is_active = is_active
    await db.commit()
    return {"message": f"User {user.email} {'enabled' if is_active else 'disabled'}"}


@router.get("/system")
async def get_system_status(current_user: User = Depends(require_admin), db: AsyncSession = Depends(get_db)):
    """Get system health and configuration (admin only)."""
    # Count users
    user_count = await db.execute(select(func.count(User.id)).where(User.deleted_at.is_(None)))
    total_users = user_count.scalar()

    return {
        "system": {
            "app_name": settings.APP_NAME,
            "version": settings.APP_VERSION,
            "environment": settings.ENVIRONMENT,
            "demo_mode": settings.DEMO_MODE,
        },
        "providers": {
            "openweathermap": bool(settings.OPENWEATHER_API_KEY),
            "ml_service": settings.ML_SERVICE_URL,
            "demo_mode_active": not bool(settings.OPENWEATHER_API_KEY),
        },
        "database": {
            "total_users": total_users,
        },
        "pilot_regions": ["rudraprayag", "kedarnath", "chamoli", "joshimath", "uttarkashi"],
        "timestamp": datetime.now(timezone.utc).isoformat(),
    }


@router.get("/thresholds")
async def get_thresholds(current_user: User = Depends(require_admin)):
    """Get configurable alert thresholds."""
    from app.services.alert_config import get_thresholds as _get
    return {
        "thresholds": _get(),
        "note": "These thresholds trigger automatic alert generation. Modifiable via PUT /admin/thresholds.",
    }


@router.put("/thresholds")
async def update_thresholds(
    updates: dict,
    current_user: User = Depends(require_admin),
):
    """Update alert thresholds (admin only). Accepts a partial dict of threshold keys."""
    from app.services.alert_config import update_thresholds as _update, DEFAULT_THRESHOLDS
    invalid = [k for k in updates if k not in DEFAULT_THRESHOLDS]
    if invalid:
        raise HTTPException(status_code=400, detail=f"Unknown threshold keys: {invalid}. Valid: {list(DEFAULT_THRESHOLDS)}")
    try:
        values = {k: float(v) for k, v in updates.items()}
    except (TypeError, ValueError):
        raise HTTPException(status_code=400, detail="Threshold values must be numeric")
    new_values = _update(values)
    return {"message": "Thresholds updated", "thresholds": new_values}
