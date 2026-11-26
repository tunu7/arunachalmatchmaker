"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db";
import { requireSuperAdmin } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { markOrderRefunded } from "@/lib/billing";
import type { FormState } from "@/lib/validation";

// ---------- Packages ----------

const packageSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(40),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9-]+$/, "Use lowercase letters, numbers and dashes")
    .max(40),
  priceRupees: z.coerce.number({ error: "Price must be a number" }).min(0).max(1_000_000),
  credits: z.coerce.number().int().min(1, "At least 1 date").max(100),
  validityDays: z.coerce.number().int().min(1).max(1000),
  features: z.string().transform((s) => s.split("\n").map((l) => l.trim()).filter(Boolean).slice(0, 12)),
  sortOrder: z.coerce.number().int().min(0).max(1000),
  isActive: z.string().optional().transform((v) => v === "on"),
});

export async function savePackageAction(packageId: string | null, _prev: FormState, fd: FormData): Promise<FormState> {
  const admin = await requireSuperAdmin();
  const raw = Object.fromEntries(fd);
  const parsed = packageSchema.safeParse(raw);
  if (!parsed.success) {
    return { errors: Object.fromEntries(parsed.error.issues.map((i) => [String(i.path[0]), i.message])), values: raw };
  }
  const { priceRupees, ...rest } = parsed.data;
  const values = { ...rest, pricePaise: Math.round(priceRupees * 100) };
  const d = await db();

  const [clash] = await d.select({ id: schema.packages.id }).from(schema.packages).where(eq(schema.packages.slug, values.slug));
  if (clash && clash.id !== packageId) return { errors: { slug: "Another package uses this short name" }, values: raw };

  if (packageId) {
    await d.update(schema.packages).set(values).where(eq(schema.packages.id, packageId));
  } else {
    await d.insert(schema.packages).values(values);
  }
  // Existing orders keep their own snapshot, so editing a package never changes what someone already bought.
  await audit(admin.id, packageId ? "package.update" : "package.create", packageId ? { type: "package", id: packageId } : undefined, values);
  revalidatePath("/", "layout");
  return { ok: true, message: packageId ? "Package saved." : "Package created." };
}

// ---------- Refunds ----------

export async function markRefundedAction(orderId: string, _prev: FormState, fd: FormData): Promise<FormState> {
  const admin = await requireSuperAdmin();
  const note = String(fd.get("note") ?? "").trim();
  if (note.length < 5) return { errors: { note: "Add a short note (e.g. Razorpay refund id and reason)" } };
  const ok = await markOrderRefunded(orderId, note.slice(0, 500), admin.id);
  if (!ok) return { message: "Only paid orders can be refunded." };
  revalidatePath("/admin", "layout");
  redirect("/admin/payments?status=refunded&refunded=1");
}

// ---------- Business settings ----------

const businessSchema = z.object({
  legalName: z.string().trim().min(1, "Required").max(120),
  address: z.string().trim().max(400),
  state: z.string().trim().min(1, "Required").max(60),
  gstin: z
    .string()
    .trim()
    .toUpperCase()
    .refine((v) => v === "" || /^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/.test(v), "That doesn't look like a valid GSTIN"),
  gstEnabled: z.string().optional().transform((v) => v === "on"),
  gstRatePercent: z.coerce.number().min(0).max(28),
  sacCode: z.string().trim().max(10),
  invoicePrefix: z
    .string()
    .trim()
    .regex(/^[A-Z0-9-]{1,10}$/, "1–10 capital letters, numbers or dashes"),
  supportEmail: z.union([z.literal(""), z.email("Enter a valid email")]),
  grievanceName: z.string().trim().max(80),
  grievanceEmail: z.union([z.literal(""), z.email("Enter a valid email")]),
  grievancePhone: z.string().trim().max(20),
});

export async function saveBusinessSettingsAction(_prev: FormState, fd: FormData): Promise<FormState> {
  const admin = await requireSuperAdmin();
  const raw = Object.fromEntries(fd);
  const parsed = businessSchema.safeParse(raw);
  if (!parsed.success) {
    return { errors: Object.fromEntries(parsed.error.issues.map((i) => [String(i.path[0]), i.message])), values: raw };
  }
  if (parsed.data.gstEnabled && !parsed.data.gstin) return { errors: { gstin: "Enter the GSTIN to charge GST" }, values: raw };
  const d = await db();
  await d
    .insert(schema.appSettings)
    .values({ key: "business", value: parsed.data, updatedBy: admin.id })
    .onConflictDoUpdate({ target: schema.appSettings.key, set: { value: parsed.data, updatedBy: admin.id } });
  await audit(admin.id, "settings.business", { type: "settings", id: "business" });
  revalidatePath("/admin/settings");
  return { ok: true, message: "Saved." };
}
