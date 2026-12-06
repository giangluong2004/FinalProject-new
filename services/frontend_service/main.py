from fastapi import FastAPI
from fastapi.staticfiles import StaticFiles
from fastapi.templating import Jinja2Templates
from fastapi.requests import Request
from fastapi.responses import RedirectResponse
from fastapi.middleware.cors import CORSMiddleware

app = FastAPI(title="Frontend Service")

# CORS - cho phép gọi API từ Gateway
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Static files (CSS, JS, Images)
app.mount("/static", StaticFiles(directory="services/frontend_service/static"), name="static")

# HTML Templates
templates = Jinja2Templates(directory="services/frontend_service/templates")


# ── Page Routes ──
@app.get("/")
async def home(request: Request):
    return templates.TemplateResponse("index.html", {"request": request})


@app.get("/login")
async def login_page():
    return RedirectResponse(url="/?auth=login", status_code=302)


@app.get("/register")
async def register_page(request: Request):
    return templates.TemplateResponse("register.html", {"request": request})


@app.get("/dashboard")
async def dashboard_page(request: Request):
    return templates.TemplateResponse("dashboard.html", {"request": request})


@app.get("/orders")
async def orders_page(request: Request):
    return templates.TemplateResponse("orders/list.html", {"request": request})


@app.get("/orders/create")
async def create_order_page(request: Request):
    return templates.TemplateResponse("orders/create.html", {"request": request})


@app.get("/orders/{order_id}")
async def order_detail_page(request: Request, order_id: int):
    return templates.TemplateResponse("orders/detail.html", {"request": request, "order_id": order_id})


@app.get("/shipping")
async def shipping_page(request: Request):
    return templates.TemplateResponse("shipping/list.html", {"request": request})


@app.get("/shipping/assign")
async def assign_page(request: Request):
    return templates.TemplateResponse("shipping/assign.html", {"request": request})


@app.get("/tracking")
async def tracking_page(request: Request):
    return templates.TemplateResponse("shipping/tracking.html", {"request": request})


@app.get("/users")
async def users_page(request: Request):
    return templates.TemplateResponse("users/list.html", {"request": request})


@app.get("/profile")
async def profile_page(request: Request):
    return templates.TemplateResponse("users/profile.html", {"request": request})


@app.get("/payments")
async def payments_page(request: Request):
    return templates.TemplateResponse("payments/list.html", {"request": request})

