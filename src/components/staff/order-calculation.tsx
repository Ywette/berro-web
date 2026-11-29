"use client";

import { useState, type FormEvent } from "react";
import { useDictionary } from "@/components/i18n/locale-provider";
import { calculationTotal } from "@/lib/orders/calculation";
import { updateOrderCalculation } from "@/actions/manage-orders";
import type { OrderCalculation, StaffOrder } from "@/types/dashboard";

export function OrderCalculationForm({ order, disabled, onSaved, onLockChange, onDirtyChange, onBusyChange }: {
  order: StaffOrder;
  disabled: boolean;
  onSaved: (order: StaffOrder) => void;
  onLockChange: (locked: boolean) => void;
  onDirtyChange: (dirty: boolean) => void;
  onBusyChange: (busy: boolean) => void;
}) {
  const dictionary = useDictionary();
  const labels = dictionary.staffDashboard.orderCalculation;
  const [locked, setLocked] = useState(Boolean(order.calculation));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [values, setValues] = useState<Record<keyof OrderCalculation, string>>(() => {
    const saved = order.calculation;
    const legacy = saved && "fuelPrice" in saved;
    return {
      vehicleCost: String(legacy ? order.price ?? "" : saved?.vehicleCost ?? order.price ?? ""),
      extraExpenses: legacy ? "" : String(saved?.extraExpenses ?? ""),
    };
  });
  const numeric = { vehicleCost: Number(values.vehicleCost), extraExpenses: Number(values.extraExpenses) };
  const valid = values.vehicleCost.trim() !== "" &&
    Object.values(numeric).every((value) => Number.isFinite(value) && value >= 0 && value <= 1_000_000);
  const price = valid ? calculationTotal(numeric) : null;
  const fields: Array<[keyof OrderCalculation, string]> = [
    ["vehicleCost", dictionary.staffDashboard.rentalPrice],
    ["extraExpenses", dictionary.staffDashboard.extraServices],
  ];

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (locked || busy || disabled || !order.updatedAt) return;
    if (!valid || price === null) { setError(labels.required); return; }
    setBusy(true);
    onBusyChange(true);
    setError("");
    try {
      const staff = dictionary.staffDashboard;
      const result = await updateOrderCalculation(order.id, order.updatedAt, numeric);
      if (result.error) {
        const schemaErrors = { calculationSetup: staff.calculationSetup, priceSetup: staff.priceSetup };
        setError(result.error === "calculationSetup" || result.error === "priceSetup"
          ? schemaErrors[result.error] : staff.orderEdit[result.error]);
        return;
      }
      onSaved(result.order);
      setLocked(true);
      onLockChange(true);
      onDirtyChange(false);
    } catch {
      setError(dictionary.staffDashboard.orderEdit.failed);
    } finally {
      setBusy(false);
      onBusyChange(false);
    }
  }
  return (
    <form id="order-calculation-form" onSubmit={submit} className="space-y-4 pt-4">
      <fieldset disabled={locked || busy || disabled} className="grid gap-3 sm:grid-cols-2">
        {fields.map(([name, label]) => (
          <label key={name} className="text-sm">{label}
            <input type="number" min="0" max="1000000" step="any" required={name === "vehicleCost"} value={values[name]}
              onChange={(event) => { setValues((current) => ({ ...current, [name]: event.target.value })); onDirtyChange(true); }}
              className="mt-1 block w-full rounded-lg border border-line bg-night p-2 text-ivory disabled:opacity-70" />
          </label>
        ))}
      </fieldset>
      <p className="font-semibold">{labels.total} {price === null ? "—" : new Intl.NumberFormat(dictionary.locale, { style: "currency", currency: "EUR" }).format(price)}</p>
      {error && <p role="alert" className="text-sm text-staff-danger">{error}</p>}
      {locked ? <p role="status" className="text-sm text-mist">{dictionary.staffDashboard.calculationSaved}</p> : null}
      {locked && <button type="button" onClick={() => { setLocked(false); onLockChange(false); }} className="rounded-lg border border-line px-4 py-2">{labels.edit}</button>}
    </form>
  );
}
