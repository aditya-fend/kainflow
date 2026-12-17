import { z } from "zod";

const phoneRegex = /^[0-9+\-\s()]{8,20}$/;

export const checkoutSchema = z.object({
  customerName: z
    .string()
    .trim()
    .min(2, "Nama pelanggan minimal 2 karakter.")
    .max(100, "Nama pelanggan maksimal 100 karakter."),
  customerPhone: z
    .string()
    .trim()
    .regex(phoneRegex, "Nomor telepon tidak valid (8–20 digit)."),
  customerAddress: z
    .string()
    .trim()
    .min(5, "Alamat pengiriman minimal 5 karakter.")
    .max(500, "Alamat maksimal 500 karakter."),
  note: z.string().trim().max(300, "Catatan maksimal 300 karakter."),
});

export type CheckoutFormValues = z.infer<typeof checkoutSchema>;

export const loginSchema = z.object({
  email: z
    .string()
    .trim()
    .min(1, "Email wajib diisi.")
    .email("Format email tidak valid."),
  password: z
    .string()
    .min(6, "Password minimal 6 karakter.")
    .max(100, "Password maksimal 100 karakter."),
});

export type LoginFormValues = z.infer<typeof loginSchema>;

export const posItemSchema = z.object({
  variantId: z.string().min(1, "Pilih varian kain."),
  unit: z.enum(["METER", "ROLL"]),
  quantity: z
    .number({ message: "Jumlah harus berupa angka." })
    .int("Jumlah harus bilangan bulat.")
    .min(1, "Jumlah minimal 1.")
    .max(100000, "Jumlah terlalu besar."),
});

export const posSchema = z.object({
  customerName: z
    .string()
    .trim()
    .min(2, "Nama pelanggan minimal 2 karakter.")
    .max(100, "Nama pelanggan maksimal 100 karakter."),
  customerPhone: z
    .string()
    .trim()
    .regex(phoneRegex, "Nomor telepon tidak valid (8–20 digit)."),
  customerAddress: z.string().trim().max(500, "Alamat maksimal 500 karakter."),
  note: z.string().trim().max(300, "Catatan maksimal 300 karakter."),
  items: z
    .array(posItemSchema)
    .min(1, "Order minimal berisi satu item.")
    .max(30, "Order maksimal berisi 30 item."),
});

export type PosFormValues = z.infer<typeof posSchema>;
