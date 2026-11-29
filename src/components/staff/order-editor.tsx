"use client";

import { useEffect, useState, type FormEvent } from "react";
import { manageOrder } from "@/actions/manage-orders";
import { useDictionary } from "@/components/i18n/locale-provider";
import { isQuoteTravelType, quoteTravelTypes } from "@/lib/quote-travel-types";
import { ORDER_STATUSES, type StaffOrder } from "@/types/dashboard";

export function OrderEditor({ order, onSaved }: {
  order: StaffOrder;
  onSaved: (order: StaffOrder) => void;
}) {
  const dictionary = useDictionary();
  const staff = dictionary.staffDashboard;
  const labels = staff.orderEdit;

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [draft, setDraft] = useState<Record<string, string>>({});
  const dirty = Object.keys(draft).length > 0;
  const purpose = draft.travelType ?? order.travelType ?? "";

  useEffect(() => {
    if (!busy && !dirty) return;
    function warn(event: BeforeUnloadEvent) { event.preventDefault(); event.returnValue = ""; }
    window.addEventListener("beforeunload", warn);
    function warnOnLink(event: MouseEvent) {
      const link = event.target instanceof Element ? event.target.closest("a[href]") : null;
      if (!link || link.getAttribute("target") === "_blank" || event.ctrlKey || event.metaKey || event.shiftKey) return;
      if (!window.confirm(staff.leaveOrder)) {
        event.preventDefault();
        event.stopPropagation();
      }
    }
    document.addEventListener("click", warnOnLink, true);
    return () => {
      window.removeEventListener("beforeunload", warn);
      document.removeEventListener("click", warnOnLink, true);
    };
  }, [busy, dirty, staff.leaveOrder]);

  function change(name: string, value: string) {
    setDraft((current) => ({ ...current, [name]: value }));
  }

  function discard() {
    setDraft({});
    setError("");
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || !order.updatedAt) return;
    const form = new FormData(event.currentTarget);
    setBusy(true);
    setError("");
    try {
      const result = await manageOrder(order.id, order.updatedAt, form);
      if (result.error) setError(labels[result.error]);
      else if (result.order) {
        discard();
        onSaved(result.order);
      }
    } catch {
      setError(labels.failed);
    } finally {
      setBusy(false);
    }
  }

  const fields = [
    ["origin", dictionary.pricing.fields.pickupLocation, order.origin, "text"],
    ["destination", dictionary.pricing.fields.dropoffLocation, order.destination, "text"],
    ["departureOn", dictionary.hero.departureDate, order.departureOn, "date"],
    ["returnOn", dictionary.hero.returnDate, order.returnOn, "date"],
    ["passengers", staff.passengers, order.passengerCount, "number"],
    ["name", staff.requestor, order.requestorName, "text"],
    ["company", dictionary.hero.companyName, order.requestorCompany, "text"],
    ["email", dictionary.hero.email, order.requestorEmail, "email"],
    ["phone", dictionary.hero.phone, order.requestorPhone, "tel"],
  ] as const;
  const inputClass = "mt-1 block w-full rounded-lg border border-line bg-night p-2 text-ivory [color-scheme:light]";
  return (
    <form id="edit" onSubmit={submit} className="scroll-mt-24 space-y-5 border-t border-line pt-5">
        <h2 className="text-xl font-semibold">{staff.editTransport}</h2>
        <fieldset disabled={busy} className="grid gap-3 text-sm sm:grid-cols-2">
            {fields.map(([name, label, value, type]) => (
              <label key={name}>{label}<input className={inputClass} name={name} type={type} value={draft[name] ?? value ?? ""} onChange={(e) => change(name, e.target.value)}
                required={type === "number"} min={type === "number" ? 1 : undefined} /></label>
            ))}
            <label>{staff.state}<select name="status" className={inputClass} value={draft.status ?? order.status} onChange={(e) => change("status", e.target.value)}>
              {ORDER_STATUSES.filter((status) => order.status === "cancelled" ? status === "cancelled" : status !== "cancelled").map((status) => <option key={status} value={status}>{staff.orderStates[status]}</option>)}
            </select></label>
            <label>{dictionary.quote.travelTypeLabel}<select className={inputClass} name="travelType" value={purpose} onChange={(e) => change("travelType", e.target.value)}>
              <option value="">—</option>
              {order.travelType && !isQuoteTravelType(order.travelType) && <option>{order.travelType}</option>}
              {quoteTravelTypes.map((type) => <option key={type} value={type}>{dictionary.quote.travelTypeOptions[type]}</option>)}
            </select></label>
            {purpose === "other" && <label>{dictionary.quote.travelTypeOptions.other}<input className={inputClass}
              name="travelTypeDetail" value={draft.travelTypeDetail ?? order.travelTypeDetail ?? ""} onChange={(e) => change("travelTypeDetail", e.target.value)} /></label>}
          </fieldset>
        {error && <p role="alert" className="text-staff-danger">{error}</p>}
        <p role="status" className="text-sm text-mist">{busy ? staff.savingTransport : ""}</p>
        <div className="flex justify-end gap-3">
          {dirty && <button type="button" disabled={busy} onClick={discard}>{staff.discardDraft}</button>}
        </div>
    </form>
  );
}
