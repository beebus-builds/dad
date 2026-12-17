"use client";

import {
  cloneElement,
  isValidElement,
  useState,
  type ReactElement,
  type ReactNode,
} from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { AlertCircle, CheckCircle2, Loader2, Mail } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/password-input";
import { Label } from "@/components/ui/label";
import { useRegister, useVerifyEmail, useResendOTP } from "@/hooks/use-auth";
import { ApiError } from "@/lib/api-client";
import { registerSchema, type RegisterInput } from "@/lib/validations";

export function RegisterForm() {
  const t = useTranslations("auth.register");
  const [step, setStep] = useState<"register" | "otp">("register");
  const [userId, setUserId] = useState("");
  const [registeredEmail, setRegisteredEmail] = useState("");
  const [otp, setOtp] = useState(["", "", "", "", "", ""]);

  const registerMutation = useRegister();
  const verifyMutation = useVerifyEmail();
  const resendMutation = useResendOTP();

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<RegisterInput>({
    resolver: zodResolver(registerSchema),
    defaultValues: { fullName: "", email: "", phone: "", password: "", confirmPassword: "" },
  });

  const handleRegister = handleSubmit((data) => {
    const { confirmPassword: _confirm, ...rest } = data;
    registerMutation.mutate(rest, {
      onSuccess: (result) => {
        setUserId(result.userId);
        setRegisteredEmail(result.email);
        setStep("otp");
      },
    });
  });

  const handleVerify = () => {
    const code = otp.join("");
    if (code.length !== 6) return;
    verifyMutation.mutate({ userId, code });
  };

  const handleResend = () => {
    resendMutation.mutate(userId, {
      onSuccess: () => {
        setOtp(["", "", "", "", "", ""]);
      },
    });
  };

  const handleOtpChange = (index: number, value: string) => {
    if (!/^\d?$/.test(value)) return;
    const next = [...otp];
    next[index] = value;
    setOtp(next);
    if (value && index < 5) {
      const nextInput = document.getElementById(`otp-${index + 1}`);
      nextInput?.focus();
    }
  };

  const handleOtpKeyDown = (index: number, e: React.KeyboardEvent) => {
    if (e.key === "Backspace" && !otp[index] && index > 0) {
      const prevInput = document.getElementById(`otp-${index - 1}`);
      prevInput?.focus();
    }
  };

  if (step === "otp") {
    return (
      <div className="space-y-6">
        <div className="bg-muted/40 rounded-xl border p-4 text-center">
          <Mail className="text-primary mx-auto h-8 w-8" />
          <p className="text-muted-foreground mt-2 text-sm">
            {t("otpSubtitle", { email: registeredEmail })}
          </p>
        </div>
        <div className="flex justify-center gap-2" role="group" aria-label={t("otpTitle")}>
          {otp.map((digit, i) => (
            <Input
              key={i}
              id={`otp-${i}`}
              aria-label={t("otpDigit", { number: i + 1 })}
              className="h-12 w-12 text-center text-lg"
              maxLength={1}
              value={digit}
              onChange={(e) => handleOtpChange(i, e.target.value)}
              onKeyDown={(e) => handleOtpKeyDown(i, e)}
              autoFocus={i === 0}
            />
          ))}
        </div>
        {verifyMutation.error && (
          <div
            role="alert"
            className="border-destructive/30 bg-destructive/5 text-destructive flex items-start gap-2.5 rounded-lg border p-3 text-sm"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>
              {verifyMutation.error instanceof ApiError && verifyMutation.error.code
                ? `${verifyMutation.error.code}: ${verifyMutation.error.message}`
                : verifyMutation.error.message}
            </span>
          </div>
        )}
        {verifyMutation.isSuccess && (
          <div
            role="status"
            className="border-success/30 bg-success/5 text-success flex items-start gap-2.5 rounded-lg border p-3 text-sm"
          >
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{t("emailVerified")}</span>
          </div>
        )}
        <Button
          className="w-full"
          onClick={handleVerify}
          disabled={otp.join("").length !== 6 || verifyMutation.isPending}
          aria-busy={verifyMutation.isPending}
        >
          {verifyMutation.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
          {t("verifyEmail")}
        </Button>
        <div className="text-center">
          <button
            type="button"
            className="text-muted-foreground hover:text-foreground text-sm underline"
            onClick={handleResend}
            disabled={resendMutation.isPending}
          >
            {resendMutation.isPending ? t("sending") : t("resendCode")}
          </button>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={handleRegister} className="space-y-5" noValidate>
      <Field id="fullName" label={t("fullName")} error={errors.fullName?.message}>
        <Input id="fullName" autoComplete="name" {...register("fullName")} />
      </Field>
      <Field id="email" label={t("email")} error={errors.email?.message}>
        <Input id="email" type="email" autoComplete="email" {...register("email")} />
      </Field>
      <Field id="phone" label={t("phone")} error={errors.phone?.message}>
        <Input
          id="phone"
          type="tel"
          autoComplete="tel"
          placeholder="+977 98XXXXXXXX"
          {...register("phone")}
        />
      </Field>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field id="password" label={t("password")} error={errors.password?.message}>
          <PasswordInput id="password" autoComplete="new-password" {...register("password")} />
        </Field>
        <Field
          id="confirmPassword"
          label={t("confirmPassword")}
          error={errors.confirmPassword?.message}
        >
          <PasswordInput
            id="confirmPassword"
            autoComplete="new-password"
            {...register("confirmPassword")}
          />
        </Field>
      </div>
      {registerMutation.error && (
        <div
          role="alert"
          className="border-destructive/30 bg-destructive/5 text-destructive flex items-start gap-2.5 rounded-lg border p-3 text-sm"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>
            {registerMutation.error instanceof ApiError && registerMutation.error.code
              ? `${registerMutation.error.code}: ${registerMutation.error.message}`
              : registerMutation.error.message}
          </span>
        </div>
      )}
      <Button
        type="submit"
        className="w-full"
        disabled={registerMutation.isPending}
        aria-busy={registerMutation.isPending}
      >
        {registerMutation.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
        {registerMutation.isPending ? t("submitting") : t("submit")}
      </Button>
    </form>
  );
}

function Field({
  id,
  label,
  error,
  children,
}: {
  id: string;
  label: string;
  error?: string;
  children: ReactNode;
}) {
  // Wire the error message to the control for screen readers.
  const control = isValidElement(children)
    ? cloneElement(children as ReactElement<Record<string, unknown>>, {
        "aria-invalid": error ? true : undefined,
        "aria-describedby": error ? `${id}-error` : undefined,
      })
    : children;
  return (
    <div className="space-y-2">
      <Label htmlFor={id}>{label}</Label>
      {control}
      {error && (
        <p id={`${id}-error`} className="text-destructive text-sm">
          {error}
        </p>
      )}
    </div>
  );
}
