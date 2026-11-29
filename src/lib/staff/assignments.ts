import type { OrderAssignments, StaffOrder } from "@/types/dashboard";

export function orderAssignments(order: StaffOrder): OrderAssignments {
  return order.assignments ?? {
    vehicleIds: order.assignedVehicleId ? [order.assignedVehicleId] : [],
    drivers: order.assignedDriverId ? [{
      id: order.assignedDriverId,
      name: order.assignedDriverName,
      vehicleId: order.assignedVehicleId,
    }] : [],
  };
}

export function withOrderAssignments(order: StaffOrder, assignments: OrderAssignments): StaffOrder {
  return {
    ...order,
    assignments,
    assignedDriverId: assignments.drivers[0]?.id ?? null,
    assignedDriverName: assignments.drivers[0]?.name ?? null,
    assignedVehicleId: assignments.vehicleIds[0] ?? null,
  };
}
