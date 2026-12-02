from contextlib import asynccontextmanager
from fastapi import FastAPI, Request, Response
from fastapi.responses import JSONResponse
import httpx
from gateway.config import settings
from gateway.middleware.cors import setup_cors

client: httpx.AsyncClient = None


@asynccontextmanager
async def lifespan(app: FastAPI):
    global client
    client = httpx.AsyncClient(timeout=60.0)
    yield
    await client.aclose()


app = FastAPI(title="Logistics API Gateway", version="1.0.0", lifespan=lifespan)
setup_cors(app)


SERVICE_MAP = {
    "auth": settings.AUTH_SERVICE_URL,
    "users": settings.USER_SERVICE_URL,
    "orders": settings.ORDER_SERVICE_URL,
    "shipping": settings.SHIPPING_SERVICE_URL,
    "notifications": settings.NOTIFICATION_SERVICE_URL,
}


@app.get("/health")
async def health_check():
    return {"status": "ok", "service": "api_gateway"}


async def proxy_request(service_key: str, subpath: str, request: Request):
    if service_key not in SERVICE_MAP:
        return JSONResponse(status_code=404, content={"detail": f"Service '{service_key}' not found"})

    target_base = SERVICE_MAP[service_key]

    print("xx:", target_base)


    target_url = f"{target_base}/api/v1/{service_key}"
    if subpath:
        target_url = f"{target_url}/{subpath}" if not subpath.startswith("/") else f"{target_url}{subpath}"

    # Copy headers except hop-by-hop headers
    excluded_headers = {"host", "content-length"}
    req_headers = {
        key: value for key, value in request.headers.items()
        if key.lower() not in excluded_headers
    }

    body = await request.body()
    params = dict(request.query_params)

    try:
        resp = await client.request(
            method=request.method,
            url=target_url,
            headers=req_headers,
            params=params,
            content=body,
        )
        # Exclude transfer-encoding and content-encoding if re-serving
        res_headers = {
            k: v for k, v in resp.headers.items()
            if k.lower() not in {"transfer-encoding", "content-length", "content-encoding"}
        }
        return Response(
            content=resp.content,
            status_code=resp.status_code,
            headers=res_headers,
            media_type=resp.headers.get("content-type")
        )
    except httpx.ConnectError:
        return JSONResponse(
            status_code=503,
            content={"detail": f"Dịch vụ {service_key}_service hiện không phản hồi. Vui lòng thử lại sau."}
        )
    except Exception as e:
        return JSONResponse(
            status_code=500,
            content={"detail": f"Lỗi Gateway: {str(e)}"}
        )


@app.api_route("/api/v1/{service_name}", methods=["GET", "POST", "PUT", "DELETE", "PATCH", "OPTIONS", "HEAD"])
async def route_service_root(service_name: str, request: Request):
    return await proxy_request(service_name, "", request)


@app.api_route("/api/v1/{service_name}/{subpath:path}", methods=["GET", "POST", "PUT", "DELETE", "PATCH", "OPTIONS", "HEAD"])
async def route_service_subpath(service_name: str, subpath: str, request: Request):
    return await proxy_request(service_name, subpath, request)

