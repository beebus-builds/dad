"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { CreditCard, Loader2, Plus, Printer, ReceiptText } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { PermissionGate } from "@/components/auth/permission-gate";
import { PERMISSIONS } from "@/lib/rbac";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { membershipPaymentService, type CreateMembershipPayment } from "@/services/membership-payments-service";
import { useLocaleFormat } from "@/lib/use-locale-format";
import { ApiError } from "@/lib/api-client";

const METHODS = ["CASH", "BANK_TRANSFER", "ESEWA", "KHALTI", "CARD", "CHEQUE", "OTHER"];

export function MembershipPayments({ memberId, memberName, membershipNumber }: { memberId: string; memberName: string; membershipNumber: string }) {
  const queryClient = useQueryClient();
  const { currency, date } = useLocaleFormat();
  const [open, setOpen] = useState(false);
  const [amount, setAmount] = useState("");
  const [method, setMethod] = useState("CASH");
  const [reference, setReference] = useState("");
  const [paidAt, setPaidAt] = useState(new Date().toISOString().slice(0, 10));
  const [validFrom, setValidFrom] = useState(new Date().toISOString().slice(0, 10));
  const [validUntil, setValidUntil] = useState("");
  const [notes, setNotes] = useState("");

  const { data = [], isLoading, isError } = useQuery({
    queryKey: ["member-payments", memberId],
    queryFn: () => membershipPaymentService.list(memberId),
  });

  const mutation = useMutation({
    mutationFn: (payload: CreateMembershipPayment) => membershipPaymentService.create(memberId, payload),
    onSuccess: async () => {
      toast.success("Membership payment recorded");
      setOpen(false);
      setAmount("");
      setReference("");
      setNotes("");
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["member-payments", memberId] }),
        queryClient.invalidateQueries({ queryKey: ["member", memberId] }),
        queryClient.invalidateQueries({ queryKey: ["members"] }),
      ]);
    },
    onError: (error: ApiError) => toast.error(error.message || "Could not record payment"),
  });


  function printReceipt(payment: (typeof data)[number]) {
    const escapeHTML = (value: string) => value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&#39;");
    const popup = window.open("", "_blank", "width=720,height=820");
    if (!popup) { toast.error("Allow pop-ups to print the receipt"); return; }
    const rows = [
      ["Receipt number", payment.receiptNumber],
      ["Member", memberName],
      ["Membership number", membershipNumber],
      ["Amount", currency(payment.amount, payment.currency)],
      ["Payment method", payment.method.replaceAll("_", " ")],
      ["Payment date", date(payment.paidAt)],
      ["Transaction reference", payment.reference || "—"],
      ["Membership valid from", payment.validFrom ? date(payment.validFrom) : "—"],
      ["Membership valid until", payment.validUntil ? date(payment.validUntil) : "—"],
      ["Status", payment.status],
    ];
    const body = rows.map(([label, value]) => '<div class="row"><span>' + escapeHTML(label) + '</span><strong>' + escapeHTML(value) + '</strong></div>').join("");
    popup.document.write('<!doctype html><html><head><title>Membership receipt</title><meta charset="utf-8"><style>body{font-family:Arial,sans-serif;color:#111;padding:40px;max-width:680px;margin:auto}.brand{text-align:center;border-bottom:2px solid #222;padding-bottom:20px;margin-bottom:24px}.brand h1{font-size:24px;margin:0 0 6px}.brand p{margin:0;color:#555}.row{display:flex;justify-content:space-between;gap:24px;padding:12px 0;border-bottom:1px solid #ddd}.row strong{text-align:right}.footer{margin-top:28px;text-align:center;color:#555;font-size:12px}@media print{body{padding:0}}</style></head><body><header class="brand"><h1>Shram Jagaran</h1><p>Membership payment receipt</p></header><main>' + body + '</main><p class="footer">This is a computer-generated receipt.</p><script>window.onload=function(){window.print();};</script></body></html>');
    popup.document.close();
  }

  function submit() {
    const numericAmount = Number(amount);
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      toast.error("Enter an amount greater than zero");
      return;
    }
    if (validUntil && validFrom && validUntil < validFrom) {
      toast.error("Membership end date cannot be before its start date");
      return;
    }
    mutation.mutate({
      amount: numericAmount,
      currency: "NPR",
      method,
      reference: reference.trim() || undefined,
      paidAt: paidAt || undefined,
      validFrom: validFrom || undefined,
      validUntil: validUntil || undefined,
      notes: notes.trim() || undefined,
    });
  }

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between space-y-0">
        <CardTitle className="flex items-center gap-2"><CreditCard className="h-5 w-5" /> Membership dues & payment history</CardTitle>
        <PermissionGate permission={PERMISSIONS.MEMBERS_WRITE} fallback={null}>
          <Button size="sm" onClick={() => setOpen((value) => !value)}>
            <Plus className="mr-1 h-4 w-4" /> {open ? "Close" : "Record payment"}
          </Button>
        </PermissionGate>
      </CardHeader>
      <CardContent className="space-y-4">
        {open && (
          <div className="grid gap-3 rounded-lg border p-4 sm:grid-cols-2">
            <label className="space-y-1 text-sm">Amount (NPR)
              <Input type="number" min="0.01" step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="e.g. 1000" />
            </label>
            <label className="space-y-1 text-sm">Payment method
              <select value={method} onChange={(e) => setMethod(e.target.value)} className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm">
                {METHODS.map((item) => <option key={item} value={item}>{item.replaceAll("_", " ")}</option>)}
              </select>
            </label>
            <label className="space-y-1 text-sm">Payment date
              <Input type="date" value={paidAt} onChange={(e) => setPaidAt(e.target.value)} />
            </label>
            <label className="space-y-1 text-sm">Receipt / transaction reference
              <Input value={reference} onChange={(e) => setReference(e.target.value)} placeholder="Optional reference" />
            </label>
            <label className="space-y-1 text-sm">Membership valid from
              <Input type="date" value={validFrom} onChange={(e) => setValidFrom(e.target.value)} />
            </label>
            <label className="space-y-1 text-sm">Membership valid until
              <Input type="date" value={validUntil} onChange={(e) => setValidUntil(e.target.value)} />
            </label>
            <label className="space-y-1 text-sm sm:col-span-2">Notes
              <Input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Optional notes" />
            </label>
            <div className="flex justify-end gap-2 sm:col-span-2">
              <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
              <Button onClick={submit} disabled={mutation.isPending}>
                {mutation.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Save payment
              </Button>
            </div>
          </div>
        )}
        {isLoading ? (
          <div className="flex items-center justify-center py-6 text-sm text-muted-foreground"><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Loading payment history…</div>
        ) : isError ? (
          <p className="rounded-md border border-destructive/30 p-3 text-sm text-destructive">Could not load payment history.</p>
        ) : data.length === 0 ? (
          <div className="py-6 text-center text-sm text-muted-foreground"><ReceiptText className="mx-auto mb-2 h-6 w-6" /> No membership payments recorded yet.</div>
        ) : (
          <div className="divide-y">
            {data.map((payment) => (
              <div key={payment.id} className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold">{currency(payment.amount, payment.currency)}</span>
                    <Badge variant="outline">{payment.method.replaceAll("_", " ")}</Badge>
                    <Badge variant={payment.status === "COMPLETED" ? "success" : "secondary"}>{payment.status}</Badge>
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Paid {date(payment.paidAt)}{payment.reference ? ` · Ref: ${payment.reference}` : ""}
                  </p>
                  {payment.validUntil && <p className="text-xs text-muted-foreground">Membership renewed through {date(payment.validUntil)}</p>}
                  {payment.notes && <p className="text-xs text-muted-foreground">{payment.notes}</p>}
                </div>
                <Button size="sm" variant="outline" onClick={() => printReceipt(payment)}><Printer className="mr-1 h-4 w-4" /> Receipt</Button>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
