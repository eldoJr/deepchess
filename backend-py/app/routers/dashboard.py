from fastapi import APIRouter, Depends

from ..deps import authenticate
from ..services import dashboard as dashboard_service

router = APIRouter(prefix="/dashboard")


@router.get("/summary")
async def summary(user: dict = Depends(authenticate)):
    return await dashboard_service.get_summary(user["id"])


@router.post("/activity")
async def activity(payload: dict, user: dict = Depends(authenticate)):
    return await dashboard_service.update_activity(user["id"], payload)


@router.post("/streak")
async def streak(user: dict = Depends(authenticate)):
    await dashboard_service.update_streak(user["id"])
    return {"ok": True}
