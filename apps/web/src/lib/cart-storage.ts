import type { CartItem } from "./cart";

const STORAGE_KEY = "kainflow.cart.v1";
const EMPTY: CartItem[] = [];

const listeners = new Set<() => void>();

let cachedRaw: string | null | undefined = undefined;
let cachedItems: CartItem[] = EMPTY;
let storageAvailable = true;

function parseItems(raw: string | null): CartItem[] {
  if (!raw) {
    return EMPTY;
  }

  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return EMPTY;
    }

    const valid = parsed.filter((entry): entry is CartItem => {
      if (!entry || typeof entry !== "object") {
        return false;
      }
      const item = entry as Partial<CartItem>;
      return (
        typeof item.key === "string" &&
        typeof item.fabricId === "string" &&
        typeof item.fabricName === "string" &&
        typeof item.fabricSlug === "string" &&
        typeof item.variantId === "string" &&
        typeof item.variantSku === "string" &&
        typeof item.colorName === "string" &&
        typeof item.unitPrice === "number" &&
        typeof item.quantity === "number" &&
        typeof item.metersPerUnit === "number" &&
        typeof item.minQuantity === "number" &&
        typeof item.maxQuantity === "number" &&
        (item.unit === "METER" || item.unit === "ROLL")
      );
    });

    return valid.length === 0 ? EMPTY : valid;
  } catch {
    return EMPTY;
  }
}

export function getCartServerSnapshot(): CartItem[] {
  return EMPTY;
}

export function getCartSnapshot(): CartItem[] {
  if (!storageAvailable) {
    return cachedItems;
  }

  let raw: string | null = null;
  try {
    raw = window.localStorage.getItem(STORAGE_KEY);
  } catch {
    storageAvailable = false;
    return cachedItems;
  }

  if (raw === cachedRaw) {
    return cachedItems;
  }

  cachedRaw = raw;
  cachedItems = parseItems(raw);
  return cachedItems;
}

export function subscribeCart(listener: () => void): () => void {
  listeners.add(listener);

  const handleStorage = (event: StorageEvent) => {
    if (event.key === STORAGE_KEY || event.key === null) {
      listener();
    }
  };
  window.addEventListener("storage", handleStorage);

  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", handleStorage);
  };
}

export function writeCartItems(items: CartItem[]): void {
  const raw = JSON.stringify(items);
  cachedRaw = raw;
  cachedItems = items.length === 0 ? EMPTY : items;

  if (storageAvailable) {
    try {
      window.localStorage.setItem(STORAGE_KEY, raw);
    } catch {
      // Storage can be unavailable (private mode/quota); keep in-memory cart.
      storageAvailable = false;
    }
  }

  listeners.forEach((listener) => listener());
}

function subscribeHydration(): () => void {
  return () => {};
}

export function getClientHydrated(): boolean {
  return true;
}

export function getServerHydrated(): boolean {
  return false;
}

export { subscribeHydration };
