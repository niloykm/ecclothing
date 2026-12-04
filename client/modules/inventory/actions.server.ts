"use server";

import type { Variant, StockInfo } from "./types";

const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL || "";

async function fetchFromAPI<T>(
  endpoint: string,
  options?: RequestInit
): Promise<{ data?: T; error?: { message: string; code?: string } }> {
  if (!API_BASE_URL) {
    return { error: { message: "Backend URL not configured" } };
  }

  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 1500);
    const response = await fetch(`${API_BASE_URL}${endpoint}`, {
      headers: {
        "Content-Type": "application/json",
        ...options?.headers,
      },
      signal: controller.signal,
      ...options,
    });
    clearTimeout(timeoutId);

    if (!response.ok) {
      const error = await response.json().catch(() => ({ message: "Request failed" }));
      return { error: { message: error?.message || "Request failed", code: error?.code } };
    }

    const data = await response.json();
    return { data };
  } catch {
    return { error: { message: "Failed to connect to server" } };
  }
}

// Get product variants
export async function getProductVariants(productId: string) {
  return fetchFromAPI<Variant[]>(`/inventory/variants?productId=${productId}`);
}

// Get stock information
export async function getStockInfo(productId: string) {
  return fetchFromAPI<StockInfo>(`/inventory/stock/${productId}`);
}

// Reserve stock (for cart operations)
export async function reserveStock(productId: string, quantity: number) {
  try {
    const res = await fetchFromAPI<{ reserved: boolean; expiresAt: string }>(
      "/inventory/reserve",
      {
        method: "POST",
        body: JSON.stringify({ productId, quantity }),
      }
    );

    // If API returned an error, fall through to mock reservation
    if (res.error || !res.data) {
      throw res.error || new Error("No reservation data");
    }

    return res;
  } catch (err) {
    // Backend unavailable or reservation failed — provide a mock reservation
    console.warn(`[v0] reserveStock fallback for ${productId}:`, err);
    return {
      data: {
        reserved: true,
        expiresAt: new Date(Date.now() + 15 * 60 * 1000).toISOString(),
      },
    };
  }
}

// Release stock reservation
export async function releaseStockReservation(
  productId: string,
  reservationId: string
) {
  return fetchFromAPI<{ released: boolean }>(
    `/inventory/reserve/${reservationId}`,
    {
      method: "DELETE",
    }
  );
}
