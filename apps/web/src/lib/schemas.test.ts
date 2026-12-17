import { describe, expect, it } from "vitest";
import { checkoutSchema, loginSchema, posSchema } from "./schemas";

describe("checkoutSchema", () => {
  const valid = {
    customerName: "Rina Wijaya",
    customerPhone: "0812-3456-7890",
    customerAddress: "Jl. Contoh No. 10, Bandung",
    note: "",
  };

  it("accepts a valid checkout payload and trims values", () => {
    const result = checkoutSchema.parse({
      ...valid,
      customerName: "  Rina Wijaya  ",
    });
    expect(result.customerName).toBe("Rina Wijaya");
  });

  it("rejects required fields with Indonesian messages", () => {
    const result = checkoutSchema.safeParse({
      customerName: "A",
      customerPhone: "12",
      customerAddress: "Jl",
      note: "x".repeat(301),
    });
    expect(result.success).toBe(false);
    if (!result.success) {
      const fields = result.error.flatten().fieldErrors;
      expect(fields.customerName?.[0]).toContain("minimal 2");
      expect(fields.customerPhone?.[0]).toContain("tidak valid");
      expect(fields.customerAddress?.[0]).toContain("minimal 5");
      expect(fields.note?.[0]).toContain("maksimal 300");
    }
  });
});

describe("posSchema", () => {
  it("accepts multi-item POS order", () => {
    const result = posSchema.safeParse({
      customerName: "Walk-in",
      customerPhone: "081200002222",
      customerAddress: "",
      note: "",
      items: [
        { variantId: "variant-1", unit: "METER", quantity: 2 },
        { variantId: "variant-2", unit: "ROLL", quantity: 1 },
      ],
    });
    expect(result.success).toBe(true);
  });

  it("rejects an empty item list and invalid quantity", () => {
    const result = posSchema.safeParse({
      customerName: "Walk-in",
      customerPhone: "081200002222",
      customerAddress: "",
      note: "",
      items: [{ variantId: "variant-1", unit: "ROLL", quantity: 1.5 }],
    });
    expect(result.success).toBe(false);
    if (!result.success) {
      const fields = result.error.flatten().fieldErrors;
      expect(fields.items?.[0]).toBeDefined();
    }
  });

  it("requires at least one POS item", () => {
    const result = posSchema.safeParse({
      customerName: "Walk-in",
      customerPhone: "081200002222",
      customerAddress: "",
      note: "",
      items: [],
    });
    expect(result.success).toBe(false);
  });
});

describe("loginSchema", () => {
  it("validates email format and password length", () => {
    expect(
      loginSchema.safeParse({
        email: "bukan-email",
        password: "123",
      }).success,
    ).toBe(false);
    expect(
      loginSchema.safeParse({
        email: "staff@kainflow.test",
        password: "rahasia",
      }).success,
    ).toBe(true);
  });
});
