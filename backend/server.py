from fastapi import FastAPI, APIRouter, HTTPException, Depends, UploadFile, File, Form
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field, ConfigDict, EmailStr
from typing import List, Optional
import uuid
from datetime import datetime, timezone, timedelta
import jwt
import bcrypt
from emergentintegrations.llm.openai import LlmChat
from emergentintegrations.llm.chat import UserMessage
from PyPDF2 import PdfReader
import pdfplumber
from docx import Document
import openpyxl
import io
import json
import re

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

# JWT Config
JWT_SECRET = os.environ.get('JWT_SECRET', 'khatabook-secret-key-2024')
JWT_ALGORITHM = "HS256"
JWT_EXPIRATION_HOURS = 24

# Configure AI with Emergent Key
EMERGENT_API_KEY = os.environ.get('EMERGENT_API_KEY', '')

# Create the main app
app = FastAPI(title="Khatabook AI")

# Create a router with the /api prefix
api_router = APIRouter(prefix="/api")

security = HTTPBearer()

# ==================== PYDANTIC MODELS ====================

class UserCreate(BaseModel):
    name: str
    email: EmailStr
    password: str
    phone: Optional[str] = None

class UserLogin(BaseModel):
    email: EmailStr
    password: str

class UserResponse(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str
    name: str
    email: str
    phone: Optional[str] = None
    role: str
    can_create: bool = False
    can_edit: bool = False
    can_delete: bool = False
    created_at: str

class UserPermissions(BaseModel):
    can_create: bool
    can_edit: bool
    can_delete: bool

class ClientCreate(BaseModel):
    name: str
    phone: Optional[str] = None
    email: Optional[str] = None
    address: Optional[str] = None
    business_name: Optional[str] = None
    notes: Optional[str] = None

class ClientResponse(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str
    name: str
    phone: Optional[str] = None
    email: Optional[str] = None
    address: Optional[str] = None
    business_name: Optional[str] = None
    notes: Optional[str] = None
    balance: float = 0.0
    total_credit: float = 0.0
    total_debit: float = 0.0
    created_at: str
    created_by: str

class TransactionCreate(BaseModel):
    client_id: str
    type: str  # 'credit' or 'debit'
    amount: float
    description: Optional[str] = None
    date: Optional[str] = None

class TransactionResponse(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str
    client_id: str
    type: str
    amount: float
    description: Optional[str] = None
    date: str
    created_at: str
    created_by: str

class ExtractedTransaction(BaseModel):
    type: str
    amount: float
    description: str
    date: Optional[str] = None

class DashboardStats(BaseModel):
    total_clients: int
    total_transactions: int
    total_credit: float
    total_debit: float
    net_balance: float
    recent_transactions: List[dict]

# ==================== AUTH HELPERS ====================

def hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode('utf-8'), bcrypt.gensalt()).decode('utf-8')

def verify_password(password: str, hashed: str) -> bool:
    return bcrypt.checkpw(password.encode('utf-8'), hashed.encode('utf-8'))

def create_token(user_id: str, role: str) -> str:
    payload = {
        "user_id": user_id,
        "role": role,
        "exp": datetime.now(timezone.utc) + timedelta(hours=JWT_EXPIRATION_HOURS)
    }
    return jwt.encode(payload, JWT_SECRET, algorithm=JWT_ALGORITHM)

async def get_current_user(credentials: HTTPAuthorizationCredentials = Depends(security)):
    try:
        payload = jwt.decode(credentials.credentials, JWT_SECRET, algorithms=[JWT_ALGORITHM])
        user_id = payload.get("user_id")
        user = await db.users.find_one({"id": user_id}, {"_id": 0})
        if not user:
            raise HTTPException(status_code=401, detail="User not found")
        return user
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=401, detail="Token expired")
    except jwt.InvalidTokenError:
        raise HTTPException(status_code=401, detail="Invalid token")

async def require_admin(user: dict = Depends(get_current_user)):
    if user.get("role") != "admin":
        raise HTTPException(status_code=403, detail="Admin access required")
    return user

def check_permission(user: dict, permission: str) -> bool:
    if user.get("role") == "admin":
        return True
    return user.get(permission, False)

# ==================== AUTH ENDPOINTS ====================

@api_router.post("/auth/register")
async def register(user_data: UserCreate):
    existing = await db.users.find_one({"email": user_data.email}, {"_id": 0})
    if existing:
        raise HTTPException(status_code=400, detail="Email already registered")
    
    # First user becomes admin
    user_count = await db.users.count_documents({})
    role = "admin" if user_count == 0 else "user"
    
    user = {
        "id": str(uuid.uuid4()),
        "name": user_data.name,
        "email": user_data.email,
        "phone": user_data.phone,
        "password": hash_password(user_data.password),
        "role": role,
        "can_create": role == "admin",
        "can_edit": role == "admin",
        "can_delete": role == "admin",
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    
    await db.users.insert_one(user)
    token = create_token(user["id"], role)
    
    return {
        "token": token,
        "user": {
            "id": user["id"],
            "name": user["name"],
            "email": user["email"],
            "phone": user["phone"],
            "role": user["role"],
            "can_create": user["can_create"],
            "can_edit": user["can_edit"],
            "can_delete": user["can_delete"]
        }
    }

@api_router.post("/auth/login")
async def login(credentials: UserLogin):
    user = await db.users.find_one({"email": credentials.email}, {"_id": 0})
    if not user or not verify_password(credentials.password, user["password"]):
        raise HTTPException(status_code=401, detail="Invalid credentials")
    
    token = create_token(user["id"], user["role"])
    
    return {
        "token": token,
        "user": {
            "id": user["id"],
            "name": user["name"],
            "email": user["email"],
            "phone": user.get("phone"),
            "role": user["role"],
            "can_create": user.get("can_create", False),
            "can_edit": user.get("can_edit", False),
            "can_delete": user.get("can_delete", False)
        }
    }

@api_router.get("/auth/me")
async def get_me(user: dict = Depends(get_current_user)):
    return {
        "id": user["id"],
        "name": user["name"],
        "email": user["email"],
        "phone": user.get("phone"),
        "role": user["role"],
        "can_create": user.get("can_create", False),
        "can_edit": user.get("can_edit", False),
        "can_delete": user.get("can_delete", False)
    }

class ProfileUpdate(BaseModel):
    name: str
    phone: Optional[str] = None

class PasswordChange(BaseModel):
    current_password: str
    new_password: str

@api_router.put("/auth/profile")
async def update_profile(profile: ProfileUpdate, user: dict = Depends(get_current_user)):
    result = await db.users.update_one(
        {"id": user["id"]},
        {"$set": {"name": profile.name, "phone": profile.phone}}
    )
    if result.modified_count == 0:
        raise HTTPException(status_code=400, detail="Failed to update profile")
    return {"message": "Profile updated successfully"}

@api_router.put("/auth/change-password")
async def change_password(data: PasswordChange, user: dict = Depends(get_current_user)):
    # Verify current password
    db_user = await db.users.find_one({"id": user["id"]}, {"_id": 0})
    if not verify_password(data.current_password, db_user["password"]):
        raise HTTPException(status_code=400, detail="Current password is incorrect")
    
    # Update to new password
    new_hash = hash_password(data.new_password)
    await db.users.update_one(
        {"id": user["id"]},
        {"$set": {"password": new_hash}}
    )
    return {"message": "Password changed successfully"}

# ==================== USER MANAGEMENT ====================

@api_router.get("/users", response_model=List[UserResponse])
async def get_users(admin: dict = Depends(require_admin)):
    users = await db.users.find({}, {"_id": 0, "password": 0}).to_list(1000)
    return users

@api_router.put("/users/{user_id}/permissions")
async def update_permissions(user_id: str, permissions: UserPermissions, admin: dict = Depends(require_admin)):
    result = await db.users.update_one(
        {"id": user_id},
        {"$set": {
            "can_create": permissions.can_create,
            "can_edit": permissions.can_edit,
            "can_delete": permissions.can_delete
        }}
    )
    if result.modified_count == 0:
        raise HTTPException(status_code=404, detail="User not found")
    return {"message": "Permissions updated"}

@api_router.delete("/users/{user_id}")
async def delete_user(user_id: str, admin: dict = Depends(require_admin)):
    if admin["id"] == user_id:
        raise HTTPException(status_code=400, detail="Cannot delete yourself")
    result = await db.users.delete_one({"id": user_id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="User not found")
    return {"message": "User deleted"}

# ==================== CLIENT ENDPOINTS ====================

@api_router.post("/clients", response_model=ClientResponse)
async def create_client(client_data: ClientCreate, user: dict = Depends(get_current_user)):
    if not check_permission(user, "can_create"):
        raise HTTPException(status_code=403, detail="No permission to create")
    
    client = {
        "id": str(uuid.uuid4()),
        "name": client_data.name,
        "phone": client_data.phone,
        "email": client_data.email,
        "address": client_data.address,
        "business_name": client_data.business_name,
        "notes": client_data.notes,
        "balance": 0.0,
        "total_credit": 0.0,
        "total_debit": 0.0,
        "created_at": datetime.now(timezone.utc).isoformat(),
        "created_by": user["id"]
    }
    
    await db.clients.insert_one(client)
    return client

@api_router.get("/clients", response_model=List[ClientResponse])
async def get_clients(search: Optional[str] = None, user: dict = Depends(get_current_user)):
    query = {}
    if search:
        query["$or"] = [
            {"name": {"$regex": search, "$options": "i"}},
            {"phone": {"$regex": search, "$options": "i"}},
            {"business_name": {"$regex": search, "$options": "i"}}
        ]
    
    clients = await db.clients.find(query, {"_id": 0}).sort("created_at", -1).to_list(1000)
    return clients

@api_router.get("/clients/{client_id}", response_model=ClientResponse)
async def get_client(client_id: str, user: dict = Depends(get_current_user)):
    client = await db.clients.find_one({"id": client_id}, {"_id": 0})
    if not client:
        raise HTTPException(status_code=404, detail="Client not found")
    return client

@api_router.put("/clients/{client_id}")
async def update_client(client_id: str, client_data: ClientCreate, user: dict = Depends(get_current_user)):
    if not check_permission(user, "can_edit"):
        raise HTTPException(status_code=403, detail="No permission to edit")
    
    result = await db.clients.update_one(
        {"id": client_id},
        {"$set": {
            "name": client_data.name,
            "phone": client_data.phone,
            "email": client_data.email,
            "address": client_data.address,
            "business_name": client_data.business_name,
            "notes": client_data.notes
        }}
    )
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Client not found")
    return {"message": "Client updated"}

@api_router.delete("/clients/{client_id}")
async def delete_client(client_id: str, user: dict = Depends(get_current_user)):
    if not check_permission(user, "can_delete"):
        raise HTTPException(status_code=403, detail="No permission to delete")
    
    result = await db.clients.delete_one({"id": client_id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Client not found")
    
    # Delete all transactions for this client
    await db.transactions.delete_many({"client_id": client_id})
    return {"message": "Client and transactions deleted"}

# ==================== TRANSACTION ENDPOINTS ====================

@api_router.post("/transactions", response_model=TransactionResponse)
async def create_transaction(txn_data: TransactionCreate, user: dict = Depends(get_current_user)):
    if not check_permission(user, "can_create"):
        raise HTTPException(status_code=403, detail="No permission to create")
    
    # Verify client exists
    client = await db.clients.find_one({"id": txn_data.client_id}, {"_id": 0})
    if not client:
        raise HTTPException(status_code=404, detail="Client not found")
    
    txn_date = txn_data.date or datetime.now(timezone.utc).isoformat()
    
    transaction = {
        "id": str(uuid.uuid4()),
        "client_id": txn_data.client_id,
        "type": txn_data.type,
        "amount": txn_data.amount,
        "description": txn_data.description,
        "date": txn_date,
        "created_at": datetime.now(timezone.utc).isoformat(),
        "created_by": user["id"]
    }
    
    await db.transactions.insert_one(transaction)
    
    # Update client balance
    if txn_data.type == "credit":
        await db.clients.update_one(
            {"id": txn_data.client_id},
            {"$inc": {"balance": txn_data.amount, "total_credit": txn_data.amount}}
        )
    else:
        await db.clients.update_one(
            {"id": txn_data.client_id},
            {"$inc": {"balance": -txn_data.amount, "total_debit": txn_data.amount}}
        )
    
    return transaction

@api_router.get("/transactions", response_model=List[TransactionResponse])
async def get_transactions(
    client_id: Optional[str] = None,
    type: Optional[str] = None,
    user: dict = Depends(get_current_user)
):
    query = {}
    if client_id:
        query["client_id"] = client_id
    if type:
        query["type"] = type
    
    transactions = await db.transactions.find(query, {"_id": 0}).sort("date", -1).to_list(1000)
    return transactions

@api_router.get("/transactions/{txn_id}", response_model=TransactionResponse)
async def get_transaction(txn_id: str, user: dict = Depends(get_current_user)):
    txn = await db.transactions.find_one({"id": txn_id}, {"_id": 0})
    if not txn:
        raise HTTPException(status_code=404, detail="Transaction not found")
    return txn

@api_router.put("/transactions/{txn_id}")
async def update_transaction(txn_id: str, txn_data: TransactionCreate, user: dict = Depends(get_current_user)):
    if not check_permission(user, "can_edit"):
        raise HTTPException(status_code=403, detail="No permission to edit")
    
    old_txn = await db.transactions.find_one({"id": txn_id}, {"_id": 0})
    if not old_txn:
        raise HTTPException(status_code=404, detail="Transaction not found")
    
    # Revert old balance
    if old_txn["type"] == "credit":
        await db.clients.update_one(
            {"id": old_txn["client_id"]},
            {"$inc": {"balance": -old_txn["amount"], "total_credit": -old_txn["amount"]}}
        )
    else:
        await db.clients.update_one(
            {"id": old_txn["client_id"]},
            {"$inc": {"balance": old_txn["amount"], "total_debit": -old_txn["amount"]}}
        )
    
    # Update transaction
    await db.transactions.update_one(
        {"id": txn_id},
        {"$set": {
            "type": txn_data.type,
            "amount": txn_data.amount,
            "description": txn_data.description,
            "date": txn_data.date or old_txn["date"]
        }}
    )
    
    # Apply new balance
    if txn_data.type == "credit":
        await db.clients.update_one(
            {"id": old_txn["client_id"]},
            {"$inc": {"balance": txn_data.amount, "total_credit": txn_data.amount}}
        )
    else:
        await db.clients.update_one(
            {"id": old_txn["client_id"]},
            {"$inc": {"balance": -txn_data.amount, "total_debit": txn_data.amount}}
        )
    
    return {"message": "Transaction updated"}

@api_router.delete("/transactions/{txn_id}")
async def delete_transaction(txn_id: str, user: dict = Depends(get_current_user)):
    if not check_permission(user, "can_delete"):
        raise HTTPException(status_code=403, detail="No permission to delete")
    
    txn = await db.transactions.find_one({"id": txn_id}, {"_id": 0})
    if not txn:
        raise HTTPException(status_code=404, detail="Transaction not found")
    
    # Revert balance
    if txn["type"] == "credit":
        await db.clients.update_one(
            {"id": txn["client_id"]},
            {"$inc": {"balance": -txn["amount"], "total_credit": -txn["amount"]}}
        )
    else:
        await db.clients.update_one(
            {"id": txn["client_id"]},
            {"$inc": {"balance": txn["amount"], "total_debit": -txn["amount"]}}
        )
    
    await db.transactions.delete_one({"id": txn_id})
    return {"message": "Transaction deleted"}

# ==================== DASHBOARD ====================

@api_router.get("/dashboard", response_model=DashboardStats)
async def get_dashboard(user: dict = Depends(get_current_user)):
    total_clients = await db.clients.count_documents({})
    total_transactions = await db.transactions.count_documents({})
    
    # Aggregate totals
    pipeline = [
        {"$group": {
            "_id": "$type",
            "total": {"$sum": "$amount"}
        }}
    ]
    totals = await db.transactions.aggregate(pipeline).to_list(10)
    
    total_credit = 0.0
    total_debit = 0.0
    for t in totals:
        if t["_id"] == "credit":
            total_credit = t["total"]
        elif t["_id"] == "debit":
            total_debit = t["total"]
    
    # Get recent transactions with client names
    recent = await db.transactions.find({}, {"_id": 0}).sort("created_at", -1).limit(10).to_list(10)
    
    for txn in recent:
        client = await db.clients.find_one({"id": txn["client_id"]}, {"_id": 0, "name": 1})
        txn["client_name"] = client["name"] if client else "Unknown"
    
    return {
        "total_clients": total_clients,
        "total_transactions": total_transactions,
        "total_credit": total_credit,
        "total_debit": total_debit,
        "net_balance": total_credit - total_debit,
        "recent_transactions": recent
    }

# ==================== AI DOCUMENT PROCESSING ====================

def extract_text_from_pdf(file_bytes: bytes) -> str:
    reader = PdfReader(io.BytesIO(file_bytes))
    text = ""
    for page in reader.pages:
        page_text = page.extract_text() or ""
        text += page_text + "\n"
    return text

def parse_khatabook_pdf(file_bytes: bytes) -> list:
    """Parse Khatabook PDF and extract transactions with correct debit/credit types"""
    transactions = []
    
    try:
        with pdfplumber.open(io.BytesIO(file_bytes)) as pdf:
            for page in pdf.pages:
                tables = page.extract_tables()
                for table in tables:
                    for row in table:
                        if not row or len(row) < 4:
                            continue
                        
                        # Skip header rows, total rows, opening balance
                        row_text = ' '.join([str(cell) for cell in row if cell]).lower()
                        if any(skip in row_text for skip in ['date', 'details', 'debit(-)', 'credit(+)', 'total', 'opening', 'grand', 'balance']):
                            if 'opening' not in row_text and 'total' not in row_text and 'grand' not in row_text:
                                if 'date' in row_text and 'details' in row_text:
                                    continue
                            else:
                                continue
                        
                        # Parse row - structure: [Date, Details, Debit, Credit, Balance]
                        date_str = str(row[0]) if row[0] else ""
                        details = str(row[1]) if len(row) > 1 and row[1] else ""
                        
                        # Handle different column positions
                        debit_str = ""
                        credit_str = ""
                        
                        if len(row) >= 5:
                            debit_str = str(row[2]) if row[2] else ""
                            credit_str = str(row[3]) if row[3] else ""
                        elif len(row) == 4:
                            # Might be shifted
                            debit_str = str(row[2]) if row[2] else ""
                            credit_str = str(row[3]) if row[3] else ""
                        
                        # Clean amount strings
                        def parse_amount(s):
                            if not s or s.strip() in ['-', '', 'None', 'null']:
                                return 0
                            # Remove currency symbols, commas, spaces, "Cr", "Dr"
                            s = re.sub(r'[₹,\s]', '', s)
                            s = re.sub(r'(Cr|Dr)$', '', s, flags=re.IGNORECASE)
                            try:
                                return float(s)
                            except:
                                return 0
                        
                        debit_amt = parse_amount(debit_str)
                        credit_amt = parse_amount(credit_str)
                        
                        # Skip if no amounts found
                        if debit_amt == 0 and credit_amt == 0:
                            continue
                        
                        # Parse date
                        def parse_date(d):
                            if not d:
                                return None
                            months = {'jan': '01', 'feb': '02', 'mar': '03', 'apr': '04', 
                                     'may': '05', 'jun': '06', 'jul': '07', 'aug': '08',
                                     'sep': '09', 'oct': '10', 'nov': '11', 'dec': '12'}
                            d_lower = d.lower().strip()
                            for m, num in months.items():
                                if m in d_lower:
                                    day_match = re.search(r'(\d{1,2})', d)
                                    if day_match:
                                        day = day_match.group(1).zfill(2)
                                        year = '2025'
                                        year_match = re.search(r'20\d{2}', d)
                                        if year_match:
                                            year = year_match.group()
                                        return f"{year}-{num}-{day}"
                            return None
                        
                        parsed_date = parse_date(date_str)
                        
                        # Create transaction based on which column has amount
                        if debit_amt > 0:
                            transactions.append({
                                "type": "debit",
                                "amount": debit_amt,
                                "description": details.strip() if details else "",
                                "date": parsed_date
                            })
                        
                        if credit_amt > 0:
                            transactions.append({
                                "type": "credit", 
                                "amount": credit_amt,
                                "description": details.strip() if details else "",
                                "date": parsed_date
                            })
    except Exception as e:
        logging.error(f"PDF table parsing error: {e}")
    
    return transactions

def extract_text_from_docx(file_bytes: bytes) -> str:
    doc = Document(io.BytesIO(file_bytes))
    text = ""
    for para in doc.paragraphs:
        text += para.text + "\n"
    for table in doc.tables:
        for row in table.rows:
            for cell in row.cells:
                text += cell.text + "\t"
            text += "\n"
    return text

def extract_text_from_excel(file_bytes: bytes) -> str:
    wb = openpyxl.load_workbook(io.BytesIO(file_bytes))
    text = ""
    for sheet in wb.worksheets:
        for row in sheet.iter_rows(values_only=True):
            row_text = "\t".join([str(cell) if cell else "" for cell in row])
            text += row_text + "\n"
    return text

@api_router.post("/ai/extract-transactions")
async def extract_transactions(
    file: UploadFile = File(...),
    user: dict = Depends(get_current_user)
):
    if not check_permission(user, "can_create"):
        raise HTTPException(status_code=403, detail="No permission to create")
    
    # Read file
    file_bytes = await file.read()
    filename = file.filename.lower()
    
    transactions = []
    text = ""
    
    # For PDFs, try table extraction first (no AI needed for Khatabook format)
    if filename.endswith('.pdf'):
        transactions = parse_khatabook_pdf(file_bytes)
        text = extract_text_from_pdf(file_bytes)
        
        if transactions:
            return {"transactions": transactions, "raw_text": text[:2000], "method": "table_parsing"}
    
    # Fallback: Extract text for other file types
    if filename.endswith('.pdf'):
        text = extract_text_from_pdf(file_bytes)
    elif filename.endswith('.docx'):
        text = extract_text_from_docx(file_bytes)
    elif filename.endswith(('.xlsx', '.xls')):
        text = extract_text_from_excel(file_bytes)
    elif filename.endswith(('.txt', '.csv')):
        text = file_bytes.decode('utf-8', errors='ignore')
    else:
        raise HTTPException(status_code=400, detail="Unsupported file type. Use PDF, DOCX, XLSX, TXT, or CSV.")
    
    if not text.strip():
        raise HTTPException(status_code=400, detail="Could not extract text from file")
    
    # Use AI only as fallback
    if not EMERGENT_API_KEY:
        raise HTTPException(status_code=500, detail="AI service not configured.")
    
    prompt = f"""Extract ALL financial transactions from this document.
For each transaction extract: type (credit/debit), amount, description, date.
Return JSON array only.

Document:
{text[:15000]}
"""
    
    try:
        chat = LlmChat(
            api_key=EMERGENT_API_KEY,
            session_id=str(uuid.uuid4()),
            system_message="Extract transactions and return JSON array."
        )
        user_msg = UserMessage(text=prompt)
        response_text = await chat.send_message(user_msg)
        
        json_match = re.search(r'\[[\s\S]*\]', response_text)
        if json_match:
            transactions = json.loads(json_match.group())
        
        cleaned = []
        for txn in transactions:
            if isinstance(txn, dict) and "amount" in txn:
                cleaned.append({
                    "type": txn.get("type", "credit"),
                    "amount": float(txn.get("amount", 0)),
                    "description": txn.get("description", ""),
                    "date": txn.get("date")
                })
        
        return {"transactions": cleaned, "raw_text": text[:2000], "method": "ai"}
        
    except Exception as e:
        logging.error(f"AI extraction error: {str(e)}")
        raise HTTPException(status_code=500, detail=f"Extraction failed: {str(e)}")

@api_router.post("/ai/bulk-add-transactions")
async def bulk_add_transactions(
    client_id: str = Form(...),
    transactions: str = Form(...),
    user: dict = Depends(get_current_user)
):
    if not check_permission(user, "can_create"):
        raise HTTPException(status_code=403, detail="No permission to create")
    
    # Verify client exists
    client = await db.clients.find_one({"id": client_id}, {"_id": 0})
    if not client:
        raise HTTPException(status_code=404, detail="Client not found")
    
    try:
        txn_list = json.loads(transactions)
    except:
        raise HTTPException(status_code=400, detail="Invalid transactions data")
    
    added = 0
    skipped = 0
    
    for txn in txn_list:
        txn_type = txn.get("type", "credit")
        txn_amount = float(txn.get("amount", 0))
        txn_description = str(txn.get("description", "")).strip()
        txn_date = txn.get("date") or datetime.now(timezone.utc).strftime("%Y-%m-%d")
        
        # Check for duplicate (same client, amount, date, AND description)
        existing = await db.transactions.find_one({
            "client_id": client_id,
            "amount": txn_amount,
            "description": txn_description,
            "date": {"$regex": f"^{txn_date[:10]}"}
        }, {"_id": 0})
        
        if existing:
            skipped += 1
            continue
        
        transaction = {
            "id": str(uuid.uuid4()),
            "client_id": client_id,
            "type": txn_type,
            "amount": txn_amount,
            "description": txn_description,
            "date": txn_date,
            "created_at": datetime.now(timezone.utc).isoformat(),
            "created_by": user["id"]
        }
        
        await db.transactions.insert_one(transaction)
        
        # Update client balance
        if transaction["type"] == "credit":
            await db.clients.update_one(
                {"id": client_id},
                {"$inc": {"balance": transaction["amount"], "total_credit": transaction["amount"]}}
            )
        else:
            await db.clients.update_one(
                {"id": client_id},
                {"$inc": {"balance": -transaction["amount"], "total_debit": transaction["amount"]}}
            )
        added += 1
    
    return {
        "message": f"Added {added} new transactions, skipped {skipped} duplicates",
        "added": added,
        "skipped": skipped
    }

# ==================== REPORTS ====================

@api_router.get("/reports/summary")
async def get_reports_summary(
    start_date: Optional[str] = None,
    end_date: Optional[str] = None,
    user: dict = Depends(get_current_user)
):
    query = {}
    if start_date:
        query["date"] = {"$gte": start_date}
    if end_date:
        if "date" in query:
            query["date"]["$lte"] = end_date
        else:
            query["date"] = {"$lte": end_date}
    
    # Daily summary
    daily_pipeline = [
        {"$match": query} if query else {"$match": {}},
        {"$addFields": {
            "date_only": {"$substr": ["$date", 0, 10]}
        }},
        {"$group": {
            "_id": {"date": "$date_only", "type": "$type"},
            "total": {"$sum": "$amount"},
            "count": {"$sum": 1}
        }},
        {"$sort": {"_id.date": -1}}
    ]
    
    daily_data = await db.transactions.aggregate(daily_pipeline).to_list(100)
    
    # Process into chart-friendly format
    daily_summary = {}
    for item in daily_data:
        date = item["_id"]["date"]
        if date not in daily_summary:
            daily_summary[date] = {"date": date, "credit": 0, "debit": 0}
        daily_summary[date][item["_id"]["type"]] = item["total"]
    
    # Top clients by balance
    top_clients = await db.clients.find({}, {"_id": 0}).sort("balance", -1).limit(10).to_list(10)
    
    return {
        "daily_summary": list(daily_summary.values()),
        "top_clients": top_clients
    }

# Root endpoint
@api_router.get("/")
async def root():
    return {"message": "Khatabook AI API", "status": "running"}

# Include the router in the main app
app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=["*"],
    allow_headers=["*"],
)

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
