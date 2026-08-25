from fastapi import FastAPI, UploadFile, File, Depends
from fastapi.security import OAuth2PasswordBearer
from jose import jwt, JWTError
import os

from app.database import users, reports
from app.auth import hash_password, verify_password, create_token

app = FastAPI()

SECRET_KEY = "your-secret-key"

oauth2_scheme = OAuth2PasswordBearer(tokenUrl="login")


# 🔐 REGISTER
@app.post("/register/")
def register(user: dict):
    user["password"] = hash_password(user["password"])
    users.insert_one(user)
    return {"message": "User registered"}


# 🔑 LOGIN
@app.post("/login/")
def login(user: dict):
    db_user = users.find_one({"email": user["email"]})

    if not db_user:
        return {"error": "User not found"}

    if not verify_password(user["password"], db_user["password"]):
        return {"error": "Wrong password"}

    token = create_token({"sub": user["email"]})

    return {
        "access_token": token,
        "token_type": "bearer"
    }


# 🔒 PROTECTED ROUTE
def get_current_user(token: str = Depends(oauth2_scheme)):
    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=["HS256"])
        return payload["sub"]
    except JWTError:
        return None


@app.get("/protected/")
def protected(user: str = Depends(get_current_user)):
    return {"message": f"Hello {user}"}


# 🏠 HOME
@app.get("/")
def home():
    return {"message": "Backend Running 🚀"}


# 📹 UPLOAD
@app.post("/upload/")
async def upload_video(file: UploadFile = File(...)):
    os.makedirs("videos", exist_ok=True)

    file_path = f"videos/{file.filename}"

    with open(file_path, "wb") as f:
        f.write(await file.read())

    return {"message": "Video uploaded successfully"}


# 🤖 PREDICT
@app.get("/predict/")
def predict():
    return {
        "score": 72,
        "status": "WARNING 🟡",
        "recommendation": "Check brakes and engine soon"
    }


# 💾 SAVE REPORT
@app.post("/save-report/")
def save_report(data: dict):
    reports.insert_one(data)
    return {"message": "Report saved successfully"}


# 📂 GET USER REPORTS
@app.get("/reports/{email}")
def get_reports(email: str):
    user_reports = list(
        reports.find(
            {"email": email},
            {"_id": 0}
        )
    )
    return user_reports