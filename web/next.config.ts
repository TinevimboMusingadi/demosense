import type { NextConfig } from "next";

// The browser talks to the FastAPI backend through this same-origin proxy, so auth cookies are
// first-party on the web domain (no third-party cookie problems when web and API are on different hosts).
const API_URL = process.env.API_URL ?? "http://localhost:8000";

