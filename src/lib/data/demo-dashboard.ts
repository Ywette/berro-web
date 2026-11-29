import type { DriverAvailability, Employee } from "@/types/staff";
import { buildFleetSeed } from "@/lib/fleet/seed";

export const demoDrivers: DriverAvailability[] = [
  {
    id: "11111111-1111-4111-8111-111111111111",
    fullName: "Jānis Bērziņš",
    phone: "+371 26 11 01 01",
    status: "available",
    note: "Gatavs nākamajam reisam",
    updatedAt: "2026-11-10T08:00:00Z",
  },
  {
    id: "22222222-2222-4222-8222-222222222222",
    fullName: "Anna Ozola",
    phone: "+371 26 22 02 02",
    status: "on_trip",
    note: "Rīta reiss uz Jūrmalu",
    updatedAt: "2026-11-10T08:00:00Z",
  },
  {
    id: "44444444-4444-4444-8444-444444444444",
    fullName: "Mārtiņš Kalniņš",
    phone: "+371 26 33 03 03",
    status: "available",
    note: null,
    updatedAt: "2026-11-09T18:00:00Z",
  },
  {
    id: "55555555-5555-4555-8555-555555555555",
    fullName: "Ilze Liepa",
    phone: "+371 26 44 04 04",
    status: "off_duty",
    note: "Brīvdiena līdz trešdienai",
    updatedAt: "2026-11-10T07:30:00Z",
  },
  {
    id: "66666666-6666-4666-8666-666666666666",
    fullName: "Andris Krūmiņš",
    phone: "+371 26 55 05 05",
    status: "unavailable",
    note: "Tehniskā apskate",
    updatedAt: "2026-11-08T12:00:00Z",
  },
];

export const demoEmployees: Employee[] = [
  {
    id: "11111111-1111-4111-8111-111111111111",
    fullName: "Jānis Bērziņš",
    email: "janis.berzins@berro.lv",
    phone: "+371 26 11 01 01",
    role: "driver",
    isActive: true,
  },
  {
    id: "22222222-2222-4222-8222-222222222222",
    fullName: "Anna Ozola",
    email: "anna.ozola@berro.lv",
    phone: "+371 26 22 02 02",
    role: "driver",
    isActive: true,
  },
  {
    id: "44444444-4444-4444-8444-444444444444",
    fullName: "Mārtiņš Kalniņš",
    email: "martins.kalnins@berro.lv",
    phone: "+371 26 33 03 03",
    role: "driver",
    isActive: true,
  },
  {
    id: "55555555-5555-4555-8555-555555555555",
    fullName: "Ilze Liepa",
    email: "ilze.liepa@berro.lv",
    phone: "+371 26 44 04 04",
    role: "driver",
    isActive: true,
  },
  {
    id: "66666666-6666-4666-8666-666666666666",
    fullName: "Andris Krūmiņš",
    email: "andris.krumins@berro.lv",
    phone: "+371 26 55 05 05",
    role: "driver",
    isActive: true,
  },
  {
    id: "77777777-7777-4777-8777-777777777777",
    fullName: "Elīna Kalna",
    email: "elina.kalna@berro.lv",
    phone: "+371 26 77 07 07",
    role: "guide",
    isActive: true,
  },
  {
    id: "88888888-8888-4888-8888-888888888888",
    fullName: "Rihards Meiers",
    email: "rihards.meiers@berro.lv",
    phone: "+371 26 88 08 08",
    role: "guide",
    isActive: true,
  },
  {
    id: "99999999-9999-4999-8999-999999999999",
    fullName: "Laura Siliņa",
    email: "laura.silina@berro.lv",
    phone: "+371 26 99 09 09",
    role: "guide",
    isActive: true,
  },
  {
    id: "33333333-3333-4333-8333-333333333333",
    fullName: "Kristīne Vītola",
    email: "kristine.vitola@berro.lv",
    phone: "+371 26 66 06 06",
    role: "dispatcher",
    isActive: true,
  },
];

/** In-memory sample orders for Personāls until a data store is added. */
export const demoVehicles = buildFleetSeed();
