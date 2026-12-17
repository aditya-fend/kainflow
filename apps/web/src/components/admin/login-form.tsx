"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { ArrowLeft, Loader2, LogIn } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { BrandMark } from "@/components/admin/admin-shell";
import { login } from "@/lib/api";
import { loginSchema, type LoginFormValues } from "@/lib/schemas";

export function LoginForm() {
  const router = useRouter();
  const queryClient = useQueryClient();

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "", password: "" },
  });

  const mutation = useMutation({
    mutationFn: login,
    onSuccess: (data) => {
      queryClient.setQueryData(["auth", "me"], data);
      toast.success(`Selamat datang, ${data.user.name}.`);
      router.replace("/admin");
    },
  });

  const onSubmit = handleSubmit((values) => mutation.mutate(values));

  return (
    <div className="flex min-h-screen items-center justify-center px-4 py-12">
      <div className="w-full max-w-md">
        <div className="mb-6 flex justify-center">
          <Link
            href="/"
            className="inline-flex items-center gap-2.5 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60"
          >
            <BrandMark />
            <span className="font-display text-2xl font-semibold tracking-tight">
              KainFlow
            </span>
          </Link>
        </div>

        <div className="rounded-3xl border border-border/80 bg-card p-6 shadow-sm sm:p-8">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-primary">
            Backoffice
          </p>
          <h1 className="mt-2 font-display text-3xl font-semibold tracking-tight">
            Masuk ke backoffice
          </h1>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            Gunakan akun staf atau admin untuk mengelola POS, order, dan stok.
          </p>

          <form onSubmit={onSubmit} noValidate className="mt-6 space-y-5">
            <div>
              <Label htmlFor="email" className="text-sm font-medium">
                Email
              </Label>
              <Input
                id="email"
                type="email"
                autoComplete="username"
                placeholder="nama@kainflow.test"
                aria-invalid={Boolean(errors.email)}
                aria-describedby={errors.email ? "email-error" : undefined}
                className="mt-1.5 h-11 rounded-xl bg-background px-3"
                {...register("email")}
              />
              {errors.email ? (
                <p
                  id="email-error"
                  role="alert"
                  className="mt-1.5 text-xs font-medium text-destructive"
                >
                  {errors.email.message}
                </p>
              ) : null}
            </div>

            <div>
              <Label htmlFor="password" className="text-sm font-medium">
                Password
              </Label>
              <Input
                id="password"
                type="password"
                autoComplete="current-password"
                placeholder="••••••••"
                aria-invalid={Boolean(errors.password)}
                aria-describedby={
                  errors.password ? "password-error" : undefined
                }
                className="mt-1.5 h-11 rounded-xl bg-background px-3"
                {...register("password")}
              />
              {errors.password ? (
                <p
                  id="password-error"
                  role="alert"
                  className="mt-1.5 text-xs font-medium text-destructive"
                >
                  {errors.password.message}
                </p>
              ) : null}
            </div>

            {mutation.isError ? (
              <div
                role="alert"
                className="rounded-2xl border border-destructive/25 bg-destructive/5 p-3.5 text-sm text-destructive"
              >
                {mutation.error instanceof Error
                  ? mutation.error.message
                  : "Login gagal, silakan coba lagi."}
              </div>
            ) : null}

            <Button
              type="submit"
              size="lg"
              disabled={mutation.isPending}
              className="h-11 w-full rounded-xl text-sm font-semibold"
            >
              {mutation.isPending ? (
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              ) : (
                <LogIn className="size-4" aria-hidden="true" />
              )}
              {mutation.isPending ? "Memeriksa akun…" : "Masuk"}
            </Button>
          </form>

          <p className="mt-5 text-center text-xs leading-5 text-muted-foreground">
            Akun demo untuk lokal tercantum di README proyek. Jangan gunakan
            password demo di lingkungan produksi.
          </p>
        </div>

        <div className="mt-5 text-center">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 rounded-full text-sm font-medium text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60"
          >
            <ArrowLeft className="size-4" aria-hidden="true" />
            Kembali ke storefront
          </Link>
        </div>
      </div>
    </div>
  );
}
