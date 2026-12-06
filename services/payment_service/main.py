from contextlib import asynccontextmanager
from fastapi import FastAPI
from services.payment_service.router import router
from database.connection import init_db


@asynccontextmanager
async def lifespan(app: FastAPI):
    init_db()
    yield


app = FastAPI(title="Payment & COD Service", version="1.0.0", lifespan=lifespan)
app.include_router(router, prefix="/api/v1/payments", tags=["Payments"])


@app.get("/health")
def health_check():
    return {"status": "ok", "service": "payment_service"}
