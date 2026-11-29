"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { useDictionary } from "@/components/i18n/locale-provider";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { manageOrder, setOrderCancelled, updateOrderAssignments, updateOrderStatus } from "@/actions/manage-orders";
import { OrderEditor } from "./order-editor";
import { OrderCalculationForm } from "./order-calculation";
import { mergeOrdersWithSession, readSessionOrders, writeSessionOrders } from "@/lib/orders/session-orders";
import { applyAssignmentPatches, clearAssignmentPatch, orderAssignments, rememberOrderAssignments, withOrderAssignments } from "@/lib/staff/assignments";
import { applyLocalCalculations, removeLocalCalculation } from "@/lib/orders/local-calculations";
import type { FleetVehicle } from "@/lib/content/fleet";
import type { Employee } from "@/types/staff";
import { formatTravelTypeLabel } from "@/lib/quote-travel-types";
import { formatHeardAboutLabel } from "@/lib/quote-heard-about";
import { employeeChoices, vehicleChoices, vehicleLabel } from "@/lib/staff/availability";
import type { OrderAssignments, OrderStatus, StaffOrder } from "@/types/dashboard";
import { formatTripDuration, tripDurationDays } from "@/lib/orders/trip-duration";
import { formatBookingDate, formatRigaTimestamp } from "@/lib/content/format-date";
import { formatWaterPrice } from "@/lib/content/format-price";
import { formatDuration } from "@/lib/quote";
import { formatRouteAddress } from "@/lib/orders/format-address";
import { toggleOrderStatus } from "@/lib/orders/statuses";
import { formatDateTimeDisplay } from "@/components/landing/datetime-field";
import { turnaroundMapUrl } from "@/lib/places/turnarounds";
import { cleanStoredMapsUrl } from "@/lib/places/maps-url";

function AssignmentDropdown({ label, summary, disabled, children }: {
  label: string;
  summary: string;
  disabled: boolean;
  children: ReactNode;
}) {
  const detailsRef = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    function closeOutside(event: PointerEvent) {
      const details = detailsRef.current;
      if (details?.open && event.target instanceof Node && !details.contains(event.target)) {
        details.open = false;
      }
    }
    document.addEventListener("pointerdown", closeOutside);
    return () => document.removeEventListener("pointerdown", closeOutside);
  }, []);
  useEffect(() => {
    if (disabled && detailsRef.current) detailsRef.current.open = false;
  }, [disabled]);

  return (
    <div className="min-w-0">
      <dt className="text-sm text-mist">{label}</dt>
      <dd>
        <details ref={detailsRef} className="group mt-1 rounded-lg border border-staff-control bg-night text-sm"
          onKeyDown={(event) => {
            if (event.key !== "Escape" || event.defaultPrevented || !event.currentTarget.open) return;
            event.preventDefault();
            event.currentTarget.open = false;
            event.currentTarget.querySelector("summary")?.focus();
          }}
          onBlur={(event) => {
            if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) event.currentTarget.open = false;
          }}>
          <summary aria-label={`${label}: ${summary}`} aria-disabled={disabled || undefined}
            onClick={(event) => { if (disabled) event.preventDefault(); }}
            className="flex cursor-pointer list-none items-center justify-between gap-3 rounded-lg px-3 py-2 hover:bg-white/5 focus-visible:outline-2 focus-visible:outline-offset-2 [&::-webkit-details-marker]:hidden">
            <span className="min-w-0 break-words">{summary}</span>
            <svg viewBox="0 0 16 16" className="size-4 shrink-0 group-open:rotate-180" aria-hidden="true">
              <path d="m4 6 4 4 4-4" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </summary>
          <fieldset aria-label={label} disabled={disabled}
            className="grid max-h-52 min-w-0 gap-2 overflow-y-auto border-t border-staff-control p-3">
            {children}
          </fieldset>
        </details>
      </dd>
    </div>
  );
}

export function OrderWorkspace({ id, initialOrder, userId, vehicles, employees, orders, confirmDelete, backUrl }: {
  id: string;
  initialOrder: StaffOrder | null;
  userId: string;
  vehicles: FleetVehicle[];
  employees: Employee[];
  orders: StaffOrder[];
  confirmDelete: boolean;
  backUrl: string;
}) {
  const router = useRouter();
  const ref = useRef<HTMLDialogElement>(null);
  const dictionary = useDictionary();
  const staff = dictionary.staffDashboard;
  const [order, setOrder] = useState(initialOrder);
  const [loaded, setLoaded] = useState(false);
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState(false);
  const [calculating, setCalculating] = useState(false);
  const [calculationOpened, setCalculationOpened] = useState(false);
  const [calculationLocked, setCalculationLocked] = useState(Boolean(initialOrder?.calculation));
  const [calculationDirty, setCalculationDirty] = useState(false);
  const [error, setError] = useState("");
  const [statusBusy, setStatusBusy] = useState(false);
  const [statusError, setStatusError] = useState("");
  const [assignment, setAssignment] = useState<OrderAssignments | null>(null);
  const [savedAssignment, setSavedAssignment] = useState<OrderAssignments | null>(null);
  const [assignmentBusy, setAssignmentBusy] = useState(false);
  const [assignmentError, setAssignmentError] = useState("");
  const [assignmentSaved, setAssignmentSaved] = useState(false);
  const assignmentChanged = Boolean(assignment && savedAssignment &&
    JSON.stringify(assignment) !== JSON.stringify(savedAssignment));
  const draftKey = `berro:order-draft:${userId}:${id}`;
  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      const merged = mergeOrdersWithSession(initialOrder ? [initialOrder] : []);
      const current = applyLocalCalculations(applyAssignmentPatches(merged)).find((item) => item.id === id) ?? null;
      setOrder(current);
      setAssignment(current ? orderAssignments(current) : null);
      setSavedAssignment(current ? orderAssignments(current) : null);
      setCalculationLocked(Boolean(current?.calculation));
      setLoaded(true);
    });
    return () => cancelAnimationFrame(frame);
  }, [id, initialOrder]);
  useEffect(() => {
    if (loaded && confirmDelete) ref.current?.showModal();
  }, [loaded, confirmDelete]);
  useEffect(() => {
    function syncEditMode() {
      setEditing(window.location.hash === "#edit");
    }
    window.addEventListener("hashchange", syncEditMode);
    const frame = requestAnimationFrame(syncEditMode);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("hashchange", syncEditMode);
    };
  }, []);
  function closeDelete() {
    ref.current?.close();
    setError("");
    if (confirmDelete) {
      const url = new URL(window.location.href);
      url.searchParams.delete("delete");
      router.replace(url.pathname + url.search, { scroll: false });
    }
  }
  async function saveAssignment(next: StaffOrder) {
    if (!assignment || !assignmentChanged || assignmentBusy) return;
    setAssignmentBusy(true);
    setAssignmentError("");
    setAssignmentSaved(false);
    try {
      let updated: StaffOrder;
      if (next.updatedAt) {
        const result = await updateOrderAssignments(next.id, next.updatedAt, assignment);
        if (result.error) {
          setAssignmentError(result.error === "assignmentSetup" ? staff.assignmentSetup : staff.orderEdit[result.error]);
          return;
        }
        updated = result.order;
        try { clearAssignmentPatch(next.id); } catch { /* The database update has already succeeded. */ }
        try {
          const raw = sessionStorage.getItem(draftKey);
          if (raw) {
            const draft = JSON.parse(raw);
            if (draft.version === next.updatedAt) {
              sessionStorage.setItem(draftKey, JSON.stringify({ ...draft, version: updated.updatedAt }));
            }
          }
        } catch { /* The database update has already succeeded. */ }
      } else {
        updated = withOrderAssignments(next, assignment);
        rememberOrderAssignments(updated);
        writeSessionOrders([updated, ...readSessionOrders().filter((item) => item.id !== next.id)]);
      }
      const persisted = orderAssignments(updated);
      setAssignment(persisted);
      setSavedAssignment(persisted);
      try { updated = applyLocalCalculations([updated])[0]; } catch { /* Keep the saved order if browser storage is unavailable. */ }
      setOrder(updated);
      setAssignmentSaved(true);
    } catch { setAssignmentError(staff.orderEdit.failed); }
    finally { setAssignmentBusy(false); }
  }
  function saved(next: StaffOrder) {
    const session = readSessionOrders().filter((item) => item.id !== id);
    if (!next.updatedAt) session.unshift(next);
    writeSessionOrders(session);
    setOrder(applyLocalCalculations(applyAssignmentPatches([next]))[0]);
    window.history.replaceState(null, "", window.location.pathname + window.location.search);
    setEditing(false);
    void saveAssignment(next);
  }
  async function changeStatus(status: OrderStatus) {
    if (!order || statusBusy) return;
    setStatusBusy(true);
    setStatusError("");
    try {
      let next: StaffOrder;
      if (order.updatedAt) {
        const result = await updateOrderStatus(order.id, order.updatedAt, status);
        if (result.error) { setStatusError(staff.orderEdit[result.error]); return; }
        next = result.order;
        try {
          const raw = sessionStorage.getItem(draftKey);
          if (raw) {
            const draft = JSON.parse(raw);
            if (draft.version === order.updatedAt) {
              draft.version = next.updatedAt;
              if (draft.fields) delete draft.fields.status;
              sessionStorage.setItem(draftKey, JSON.stringify(draft));
            }
          }
        } catch {
          // An existing draft keeps its original version if browser storage is unavailable.
        }
      } else {
        next = { ...order, ...toggleOrderStatus(order.status, order.completedStatuses ?? [], status) };
        writeSessionOrders([next, ...readSessionOrders().filter((item) => item.id !== order.id)]);
      }
      setOrder(applyLocalCalculations(applyAssignmentPatches([next]))[0]);
    } catch {
      setStatusError(staff.orderEdit.failed);
    } finally {
      setStatusBusy(false);
    }
  }
  async function changeCancellation() {
    if (!order || statusBusy || assignmentBusy) return;
    setStatusBusy(true);
    setStatusError("");
    try {
      const cancel = order.status !== "cancelled";
      let next: StaffOrder;
      if (order.updatedAt) {
        const result = await setOrderCancelled(order.id, order.updatedAt, cancel);
        if (result.error) { setStatusError(staff.orderEdit[result.error]); return; }
        next = result.order;
        try {
          const raw = sessionStorage.getItem(draftKey);
          if (raw) {
            const draft = JSON.parse(raw);
            if (draft.version === order.updatedAt) {
              draft.version = next.updatedAt;
              if (draft.fields) delete draft.fields.status;
              sessionStorage.setItem(draftKey, JSON.stringify(draft));
            }
          }
        } catch { /* Keep the original draft if storage is unavailable. */ }
      } else {
        const stages = (order.completedStatuses ?? []).filter((stage) => stage !== "cancelled");
        if (cancel && order.status !== "cancelled") {
          const index = stages.indexOf(order.status);
          if (index >= 0) stages.splice(index, 1);
          stages.push(order.status);
        }
        next = { ...order, completedStatuses: stages, status: cancel ? "cancelled" : stages.at(-1) ?? "new" };
        writeSessionOrders([next, ...readSessionOrders().filter((item) => item.id !== order.id)]);
      }
      setOrder(applyLocalCalculations(applyAssignmentPatches([next]))[0]);
    } catch { setStatusError(staff.orderEdit.failed); }
    finally { setStatusBusy(false); }
  }
  async function remove() {
    if (!order || busy) return;
    setBusy(true);
    try {
      if (order.updatedAt) {
        const result = await manageOrder(id, order.updatedAt, null);
        if (result.error) { setError(staff.orderEdit[result.error]); return; }
      }
      writeSessionOrders(readSessionOrders().filter((item) => item.id !== id));
      if (id.startsWith("demo-order-")) sessionStorage.setItem(`hidden-${id}`, "1");
      sessionStorage.removeItem(draftKey);
      try { removeLocalCalculation(id); } catch { /* The order is already deleted. */ }
      router.replace(backUrl);
    } catch { setError(staff.orderEdit.failed); }
    finally { setBusy(false); }
  }
  const back = <Link href={backUrl} className="text-sm underline">← {staff.ordersTitle}</Link>;
  if (!order) return <section>{back}<p className="mt-4">{loaded ? staff.orderMissing : dictionary.employees.loading}</p></section>;
  const selectedAssignments = assignment ?? orderAssignments(order);
  const itinerary = [
    { name: order.origin, departureAt: order.departureAt },
    ...(order.stops ?? []),
    { name: order.destination, arrivalAt: order.returnTo ? null : order.returnAt },
    { name: order.returnTo, arrivalAt: order.returnAt },
  ];
  const displayOrder = withOrderAssignments(order, selectedAssignments);
  const estimate = order.routeEstimate;
  const mapsUrl = estimate && cleanStoredMapsUrl(estimate.mapsUrl);
  const duration = order.tripDurationDays ?? tripDurationDays(order.departureOn, order.returnOn);
  const assignedOrders = loaded ? applyAssignmentPatches(mergeOrdersWithSession(orders)) : orders;
  const drivers = employeeChoices("driver", displayOrder, employees, assignedOrders);
  const availableVehicles = vehicleChoices(displayOrder, vehicles, assignedOrders);
  const driverOptions = [
    ...drivers.map((driver) => ({ id: driver.id, name: driver.fullName })),
    ...selectedAssignments.drivers.filter((driver) => !drivers.some((item) => item.id === driver.id)),
  ];
  const vehicleOptions = [...new Set([...availableVehicles.map((vehicle) => vehicle.id), ...selectedAssignments.vehicleIds])];
  function vehicleName(vehicleId: string) {
    const vehicle = vehicles.find((item) => item.id === vehicleId);
    return vehicle ? `${vehicleLabel(vehicle)} · ${vehicle.passengers}` : vehicleId;
  }
  const contactDetails = [
    [staff.requestor, order.requestorName],
    [dictionary.hero.companyName, order.requestorCompany],
    [dictionary.hero.email, order.requestorEmail],
    [dictionary.hero.phone, order.requestorPhone],
    [dictionary.nav.language, order.requestLocale && ({ lv: "Latviešu", en: "English", fr: "Français", ru: "Русский" }[order.requestLocale] ?? order.requestLocale)],
    [dictionary.quote.heardAboutLabel, order.heardAbout && formatHeardAboutLabel(
      order.heardAbout, order.heardAboutDetail, dictionary.quote.heardAboutOptions,
    )],
  ] as const;
  const travelDetails = [
    [staff.orderedOn, order.createdAt && formatRigaTimestamp(order.createdAt)],
    [dictionary.hero.departureDate, (order.departureOn || order.departureAt) && formatBookingDate(order.departureOn, order.departureAt)],
    [dictionary.hero.returnDate, (order.returnOn || order.returnAt) && formatBookingDate(order.returnOn, order.returnAt)],
    [staff.tripDuration, formatTripDuration(duration, dictionary.locale, staff.tripDurationDays, order.departureAt, order.returnAt)],
    [staff.passengers, order.passengerCount],
    [dictionary.quote.travelTypeLabel, order.travelType && formatTravelTypeLabel(
      order.travelType, order.travelTypeDetail, dictionary.quote.travelTypeOptions,
    )],
  ] as const;

  return (
    <article className="mx-auto max-w-3xl space-y-6 rounded-2xl border border-line bg-card p-5 text-ivory sm:p-7">
        {back}
        <header className="flex items-start justify-between gap-3">
          <div>
            <h1 className="text-xl font-semibold">{order.reference}</h1>
            <p className="text-sm text-mist">{staff.orderStates[order.status]}</p>
          </div>

        </header>
        <section>
          <h3 className="text-sm text-mist">{staff.route}</h3>
          <ol className="my-2 list-decimal space-y-1 pl-5">
            {itinerary.map(({ name, ...timing }, index) => name && name !== "—" && (
              <li key={index} title={name}>
                {formatRouteAddress(name)}
                <div className="text-sm text-mist">
                  {"arrivalAt" in timing && timing.arrivalAt && (
                    <p>{dictionary.hero.arrivalAt} · {formatDateTimeDisplay(timing.arrivalAt.slice(0, 16))}</p>
                  )}
                  {"waitMinutes" in timing && (timing.withoutLocation || (timing.arrivalAt && timing.departureAt)) && timing.waitMinutes > 0 && (
                    <p>{dictionary.hero.stopDuration} · {formatDuration(timing.waitMinutes, dictionary.locale)}</p>
                  )}
                  {"departureAt" in timing && timing.departureAt && (
                    <p>{dictionary.hero.departureAt} · {formatDateTimeDisplay(timing.departureAt.slice(0, 16))}</p>
                  )}
                </div>
              </li>
            ))}
          </ol>
          {estimate && mapsUrl && (
            <a href={mapsUrl} target="_blank" rel="noreferrer" className="text-sm underline">
              Google Maps · {estimate.distanceKm} km{estimate.durationMinutes !== null && ` · ${formatDuration(estimate.durationMinutes, dictionary.locale)}`}
            </a>
          )}
          {Boolean(estimate?.tightTurnarounds?.length) && (
            <div className="mt-3 rounded-lg border border-champagne/40 p-3 text-sm">
              <p className="text-champagne">{staff.tightTurnaround}</p>
              <ul className="mt-1 space-y-1">
                {estimate?.tightTurnarounds?.map((warning, index) => (
                  <li key={index}>
                    <a href={turnaroundMapUrl(warning)} target="_blank" rel="noreferrer" className="underline">
                      {staff.viewTurnaround} {index + 1} · {warning.distanceMeters} m
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>
        <div className="grid gap-6 border-t border-line pt-4 sm:grid-cols-2">
          {[contactDetails, travelDetails].map((column, index) => (
            <dl key={index} className="grid content-start gap-4">
              {column.map(([label, value]) => value != null && value !== "" && (
                <div key={label} className="min-w-0">
                  <dt className="text-sm text-mist">{label}</dt>
                  <dd className="whitespace-pre-line break-words">{value}</dd>
                </div>
              ))}
              {index === 1 && (
                <>
                  <AssignmentDropdown label={staff.assignedDriver}
                    summary={selectedAssignments.drivers.map((driver) => driver.name ?? driver.id).join(", ") || staff.unassigned}
                    disabled={!loaded || assignmentBusy || statusBusy}>
                    {driverOptions.length === 0 && <span className="text-mist">{staff.unassigned}</span>}
                    {driverOptions.map((driver) => {
                      const selected = selectedAssignments.drivers.find((item) => item.id === driver.id);
                      return (
                        <div key={driver.id} className="grid gap-1">
                          <label className="flex items-center gap-2">
                            <input type="checkbox" checked={Boolean(selected)} className="size-4 shrink-0 accent-burgundy"
                              onChange={(event) => {
                                const checked = event.target.checked;
                                setAssignment((current) => current && { ...current, drivers: checked
                                  ? [...current.drivers, { ...driver, vehicleId: current.vehicleIds.length === 1 ? current.vehicleIds[0] : null }]
                                  : current.drivers.filter((item) => item.id !== driver.id) });
                                setAssignmentError("");
                                setAssignmentSaved(false);
                              }} />
                            {driver.name ?? driver.id}
                          </label>
                          {selected && selectedAssignments.vehicleIds.length > 1 && (
                            <select aria-label={`${driver.name ?? driver.id} · ${staff.orderTransport}`}
                              value={selected.vehicleId ?? ""} className="ml-6 rounded-md border border-staff-control bg-night px-2 py-1"
                              onChange={(event) => {
                                const vehicleId = event.target.value || null;
                                setAssignment((current) => current && { ...current, drivers: current.drivers.map((item) =>
                                  item.id === driver.id ? { ...item, vehicleId } : item) });
                                setAssignmentError("");
                                setAssignmentSaved(false);
                              }}>
                              <option value="">{staff.unassigned}</option>
                              {selectedAssignments.vehicleIds.map((vehicleId) => <option key={vehicleId} value={vehicleId}>{vehicleName(vehicleId)}</option>)}
                            </select>
                          )}
                        </div>
                      );
                    })}
                  </AssignmentDropdown>
                  <AssignmentDropdown label={staff.assignedVehicle}
                    summary={selectedAssignments.vehicleIds.map(vehicleName).join(", ") || staff.unassigned}
                    disabled={!loaded || assignmentBusy || statusBusy}>
                    {vehicleOptions.length === 0 && <span className="text-mist">{staff.unassigned}</span>}
                    {vehicleOptions.map((vehicleId) => (
                      <label key={vehicleId} className="flex items-center gap-2">
                        <input type="checkbox" checked={selectedAssignments.vehicleIds.includes(vehicleId)}
                          className="size-4 shrink-0 accent-burgundy"
                          onChange={(event) => {
                            const checked = event.target.checked;
                            setAssignment((current) => {
                              if (!current) return current;
                              const vehicleIds = checked ? [...current.vehicleIds, vehicleId] : current.vehicleIds.filter((item) => item !== vehicleId);
                              const drivers = current.drivers.map((driver) => ({
                                ...driver,
                                vehicleId: vehicleIds.length === 1 ? vehicleIds[0]
                                  : driver.vehicleId && vehicleIds.includes(driver.vehicleId) ? driver.vehicleId : null,
                              }));
                              return { vehicleIds, drivers };
                            });
                            setAssignmentError("");
                            setAssignmentSaved(false);
                          }} />
                        {vehicleName(vehicleId)}
                      </label>
                    ))}
                  </AssignmentDropdown>
                </>
              )}
            </dl>
          ))}
        </div>
        {order.waterRequested && (
          <p className="text-sm">
            {dictionary.hero.waterPriceLabel}: {formatWaterPrice(order.passengerCount, dictionary.locale)}
          </p>
        )}
        {order.requestNotes && (
          <div>
            <p className="text-sm text-mist">{dictionary.hero.requestNotes}</p>
            <p className="whitespace-pre-wrap break-words">{order.requestNotes}</p>
          </div>
        )}
        {order.planDocument && (
          <div>
            <p className="text-sm text-mist">{dictionary.pricing.planDocument}</p>
            {order.planDocumentPath ? (
              <a href={`/api/staff/order-document?id=${encodeURIComponent(order.id)}`}
                target="_blank" rel="noopener noreferrer" className="break-all underline">
                {order.planDocument}
              </a>
            ) : <p className="break-all">{order.planDocument}</p>}
          </div>
        )}
        <div id="order-edit" hidden={!editing} className={editing ? undefined : "!hidden"}>
          {loaded && <OrderEditor key={`${draftKey}:${order.updatedAt ?? ""}`} order={order} draftKey={draftKey} onSaved={saved} />}
        </div>
        <section className="border-t border-line pt-5">
          <h2>
            <button type="button" onClick={() => {
              setCalculationOpened(true);
              setCalculating((open) => !open);
              setEditing(false);
            }} aria-expanded={calculating} aria-controls="order-calculation"
              className="flex w-full items-center justify-between gap-4 text-left text-xl font-semibold">
              {staff.calculation}
              <span aria-hidden="true" className={calculating ? "rotate-180 transition-transform" : "transition-transform"}>⌄</span>
            </button>
          </h2>
          <div id="order-calculation" hidden={!calculating} className={calculating ? undefined : "!hidden"}>
            {calculationOpened && <OrderCalculationForm key={order.id} order={order} onSaved={saved} onLockChange={setCalculationLocked} onDirtyChange={setCalculationDirty} />}
          </div>
        </section>
        <div className="flex flex-wrap gap-2" role="group" aria-label={staff.state}>
          {(["transport", "calculated", "sent", "approved", "paid"] as const).map((status) => {
            const completed = order.status === status || (order.completedStatuses ?? []).includes(status);
            return (
            <button key={status} type="button" disabled={statusBusy || assignmentBusy || order.status === "cancelled"} onClick={() => changeStatus(status)}
              aria-pressed={completed}
              className={`min-h-10 rounded-lg border px-3 py-2 text-sm font-medium disabled:opacity-50 ${completed
                ? "border-staff-success-line bg-staff-success-surface text-staff-success" : "border-line bg-staff-subtle text-mist hover:bg-staff-hover"}`}>
              {status === "sent" ? (completed ? staff.stageSent : staff.stageSend) : staff.orderStates[status]}
            </button>
            );
          })}
        </div>
        {statusError && <p role="alert" className="text-sm text-staff-danger">{statusError}</p>}
        <div className="flex flex-wrap items-center gap-3 border-t border-line pt-5">
          <button type="button" className="rounded-lg border border-staff-danger-line px-4 py-2 text-sm font-medium text-staff-danger hover:bg-staff-danger-surface" onClick={() => ref.current?.showModal()}>
            {staff.orderEdit.remove}
          </button>
          <button type="button" disabled={statusBusy || assignmentBusy} onClick={() => void changeCancellation()}
            className="mr-auto rounded-lg border border-staff-danger-line px-4 py-2 text-sm font-medium text-staff-danger hover:bg-staff-danger-surface disabled:opacity-50">
            {order.status === "cancelled" ? staff.restoreOrder : staff.cancelOrder}
          </button>
          <button type="button" onClick={() => {
            const next = !editing;
            window.history.replaceState(null, "", window.location.pathname + window.location.search + (next ? "#edit" : ""));
            setEditing(next);
            if (next) setCalculating(false);
          }} className="rounded-lg border border-staff-control px-4 py-2 text-sm font-medium text-ivory hover:bg-staff-hover" aria-expanded={editing} aria-controls="order-edit">
            {editing ? staff.fleetFormClose : staff.editTransport}
          </button>
          {assignmentChanged && (editing || (calculating && !calculationLocked && calculationDirty)) && (
            <button type="button" disabled={assignmentBusy || statusBusy} onClick={() => void saveAssignment(order)}
              className="rounded-lg border border-staff-control px-4 py-2 text-sm font-medium text-ivory hover:bg-staff-hover disabled:opacity-50">
              {assignmentBusy ? staff.savingAssignments : staff.saveAssignments}
            </button>
          )}
          <button type={editing || (calculating && !calculationLocked && (!assignmentChanged || calculationDirty)) ? "submit" : "button"} form={editing ? "edit" : "order-calculation-form"}
            onClick={() => { if (!editing && (!calculating || calculationLocked || (assignmentChanged && !calculationDirty))) void saveAssignment(order); }}
            disabled={assignmentBusy || statusBusy || (!assignmentChanged && !editing && (!calculating || calculationLocked))}
            className="rounded-lg bg-burgundy px-4 py-2 text-sm font-medium text-staff-on-accent hover:bg-burgundy-deep disabled:opacity-50">
            {assignmentBusy && !editing && (!calculating || calculationLocked || !calculationDirty)
              ? staff.savingAssignments : staff.saveOrderChanges}
          </button>
        </div>
        {assignmentError && <p role="alert" className="text-sm text-staff-danger">{assignmentError}</p>}
        <p role="status" className="text-sm text-staff-success empty:sr-only">
          {assignmentSaved && !assignmentChanged ? staff.assignmentsSaved : ""}
        </p>
        <dialog ref={ref} aria-labelledby="delete-order-title" onCancel={(event) => { event.preventDefault(); if (!busy) closeDelete(); }}
          className="m-auto w-[min(32rem,94vw)] space-y-5 rounded-xl border border-line bg-card p-6 text-ivory backdrop:bg-black/70">
          <h2 id="delete-order-title" className="text-lg font-semibold">{staff.orderEdit.remove}</h2>
          <p>{staff.orderEdit.confirm} {order.reference}.</p>
          {error && <p role="alert">{error}</p>}
          <div className="flex justify-end gap-4">
            <button type="button" disabled={busy} onClick={closeDelete}>{staff.fleetFormClose}</button>
            <button type="button" disabled={busy} onClick={remove} className="rounded-lg bg-burgundy px-3 py-2 text-staff-on-accent">{staff.orderEdit.remove}</button>
          </div>
        </dialog>
    </article>
  );
}
