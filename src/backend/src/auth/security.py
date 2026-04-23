from passlib.context import CryptContext
from jose import JWTError, jwt
from datetime import datetime, timedelta
import os
import time
from prometheus_client import Counter, Histogram
import asyncio

SECRET_KEY = os.getenv("SECRET_KEY", "your-super-secret-key-change-in-production")
ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_MINUTES = 30

pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")

# Prometheus метрики для JWT
jwt_verify_total = Counter(
    'jwt_verify_total',
    'Total JWT verification attempts',
    ['status']  # status: success, invalid, expired
)

jwt_verify_duration_seconds = Histogram(
    'jwt_verify_duration_seconds',
    'JWT verification duration in seconds',
    buckets=(0.001, 0.005, 0.01, 0.05, 0.1, 0.5)
)

jwt_encode_duration_seconds = Histogram(
    'jwt_encode_duration_seconds',
    'JWT encoding duration in seconds',
    buckets=(0.001, 0.005, 0.01, 0.05, 0.1)
)

password_verify_duration_seconds = Histogram(
    'password_verify_duration_seconds',
    'Password verification (bcrypt) duration in seconds',
    buckets=(0.01, 0.05, 0.1, 0.5, 1.0, 2.0)
)

password_hash_duration_seconds = Histogram(
    'password_hash_duration_seconds',
    'Password hashing (bcrypt) duration in seconds',
    buckets=(0.01, 0.05, 0.1, 0.5, 1.0, 2.0)
)

def verify_password(plain_password: str, hashed_password: str) -> bool:
    start = time.time()
    try:
        result = pwd_context.verify(plain_password, hashed_password)
        duration = time.time() - start
        password_verify_duration_seconds.observe(duration)
        return result
    except Exception:
        duration = time.time() - start
        password_verify_duration_seconds.observe(duration)
        return False


async def async_verify_password(plain_password: str, hashed_password: str) -> bool:
    """Async wrapper for password verification to avoid blocking the event loop."""
    start = time.time()
    try:
        result = await asyncio.to_thread(pwd_context.verify, plain_password, hashed_password)
        duration = time.time() - start
        password_verify_duration_seconds.observe(duration)
        return result
    except Exception:
        duration = time.time() - start
        password_verify_duration_seconds.observe(duration)
        return False

def get_password_hash(password: str) -> str:
    start = time.time()
    hashed = pwd_context.hash(password)
    duration = time.time() - start
    password_hash_duration_seconds.observe(duration)
    return hashed


async def async_get_password_hash(password: str) -> str:
    """Async wrapper for password hashing to avoid blocking the event loop."""
    start = time.time()
    hashed = await asyncio.to_thread(pwd_context.hash, password)
    duration = time.time() - start
    password_hash_duration_seconds.observe(duration)
    return hashed

def create_access_token(data: dict, expires_delta: timedelta = None):
    start = time.time()
    to_encode = data.copy()
    if expires_delta:
        expire = datetime.utcnow() + expires_delta
    else:
        expire = datetime.utcnow() + timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)
    
    to_encode.update({"exp": expire})
    encoded_jwt = jwt.encode(to_encode, SECRET_KEY, algorithm=ALGORITHM)
    
    duration = time.time() - start
    jwt_encode_duration_seconds.observe(duration)
    return encoded_jwt

def create_user_token(user_id: int) -> str:
    access_token_expires = timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)
    return create_access_token(
        data={"sub": str(user_id)}, 
        expires_delta=access_token_expires
    )

def verify_token(token: str):
    start = time.time()
    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        user_id_str: str = payload.get("sub")
        duration = time.time() - start
        jwt_verify_duration_seconds.observe(duration)
        
        if user_id_str is None:
            jwt_verify_total.labels(status='invalid').inc()
            return None
        
        jwt_verify_total.labels(status='success').inc()
        return int(user_id_str)  
    except JWTError as e:
        duration = time.time() - start
        jwt_verify_duration_seconds.observe(duration)
        if 'expired' in str(e).lower():
            jwt_verify_total.labels(status='expired').inc()
        else:
            jwt_verify_total.labels(status='invalid').inc()
        return None
    except ValueError:
        duration = time.time() - start
        jwt_verify_duration_seconds.observe(duration)
        jwt_verify_total.labels(status='invalid').inc()
        return None