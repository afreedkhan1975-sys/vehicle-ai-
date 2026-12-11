import os
import uuid
from fastapi import FastAPI, UploadFile, File, Depends, HTTPException, status
from fastapi.security import OAuth2PasswordBearer
from jose import jwt, JWTError
from pydantic import BaseModel, EmailStr, Field

from app.database import users, reports
from app.auth import hash_password, verify_password, create_token, SECRET_KEY, ALGORITHM

app = FastAPI(title="AeroTwin AI Microservice")

oauth2_scheme = OAuth2PasswordBearer(tokenUrl="login")


class RegisterBody(BaseModel):
    email: EmailStr
    password: str = Field(min_length=6)
    name: str | None = None


class LoginBody(BaseModel):
    email: EmailStr
    password: str


class ReportBody(BaseModel):
    vehicleName: str
    score: int = Field(ge=0, le=100)
    status: str
    recommendation: str


@app.post("/register/", status_code=status.HTTP_201_CREATED)
def register(user: RegisterBody):
    if users.find_one({"email": user.email.lower()}):
        raise HTTPException(status_code=409, detail="Email already registered")
    doc = {
        "email": user.email.lower(),
        "name": user.name or "Driver",
        "password": hash_password(user.password),
    }
    users.insert_one(doc)
    return {"message": "User registered"}


@app.post("/login/")
def login(user: LoginBody):
    db_user = users.find_one({"email": user.email.lower()})
    if not db_user or not verify_password(user.password, db_user["password"]):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password",
        )
    token = create_token({"sub": user.email.lower()})
    return {"access_token": token, "token_type": "bearer"}


def get_current_user(token: str = Depends(oauth2_scheme)) -> str:
    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        sub = payload.get("sub")
        if not sub:
            raise HTTPException(status_code=401, detail="Invalid authentication token")
        return sub
    except JWTError:
        raise HTTPException(status_code=401, detail="Invalid or expired token")


@app.get("/protected/")
def protected(user: str = Depends(get_current_user)):
    return {"message": f"Hello {user}"}


@app.get("/")
def home():
    return {"message": "AeroTwin AI Python Service Running"}


@app.post("/upload/")
async def upload_video(
    file: UploadFile = File(...),
    _user: str = Depends(get_current_user),
):
    os.makedirs("videos", exist_ok=True)
    safe_ext = os.path.splitext(os.path.basename(file.filename or "scan.mp4"))[1] or ".mp4"
    safe_name = f"{uuid.uuid4().hex}{safe_ext}"
    file_path = os.path.join("videos", safe_name)

    with open(file_path, "wb") as f:
        f.write(await file.read())

    return {"message": "Video uploaded successfully", "filename": safe_name}


@app.get("/predict/")
def predict(_user: str = Depends(get_current_user)):
    return {
        "score": 88,
        "status": "Safe to Drive",
        "recommendation": "Powertrain & acoustic waveforms within nominal threshold.",
    }


@app.post("/save-report/", status_code=status.HTTP_201_CREATED)
def save_report(data: ReportBody, user: str = Depends(get_current_user)):
    doc = data.model_dump()
    doc["email"] = user
    reports.insert_one(doc)
    return {"message": "Report saved successfully"}


@app.get("/reports/")
def get_my_reports(user: str = Depends(get_current_user)):
    return list(reports.find({"email": user}, {"_id": 0}))
