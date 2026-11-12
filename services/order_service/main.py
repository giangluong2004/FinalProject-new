from contextlib import asynccontextmanager
from fastapi import FastAPI
from services.order_service.router import router
from database.connection import init_db


@asynccontextmanager
async def lifespan(app: FastAPI):
    init_db()
    yield


app = FastAPI(title="Order Service", version="1.0.0", lifespan=lifespan)
app.include_router(router, prefix="/api/v1/orders", tags=["Orders"])


@app.get("/health")
def health_check():
    return {"status": "ok", "service": "order_service"}
