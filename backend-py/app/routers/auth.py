from typing import Optional

from fastapi import APIRouter, Depends
from fastapi.responses import JSONResponse
from pydantic import BaseModel

from ..deps import authenticate
from ..services import auth as auth_service

router = APIRouter(prefix="/auth")


class Credentials(BaseModel):
    email: str
    password: str
    username: Optional[str] = None


@router.post("/register")
async def register(body: Credentials):
    result = await auth_service.register(body.email, body.password, body.username)
    return JSONResponse(result, status_code=201)


@router.post("/login")
async def login(body: Credentials):
    return await auth_service.login(body.email, body.password)


@router.get("/me")
async def me(user: dict = Depends(authenticate)):
    return user
