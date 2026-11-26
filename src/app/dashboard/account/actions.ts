"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { ID_DOC_TYPES } from "@/db/schema";
import { destroySession, requireUser } from "@/lib/auth";
import { getOrCreateProfile } from "@/lib/profiles";
import { putPrivate } from "@/lib/storage";
import { sniffFile } from "@/lib/files";
import { audit } from "@/lib/audit";
import { notifyAdmins } from "@/lib/notify";
import { deleteAccount } from "@/lib/account";
import type { FormState } from "@/lib/validation";

const MAX_ID_BYTES = 8 * 1024 * 1024;

export async function uploadIdAction(_prev: FormState, fd: FormData): Promise<FormState> {
  const user = await requireUser();
  const profile = await getOrCreateProfile(user.id);
  const docType = String(fd.get("docType") ?? "");
  if (!(ID_DOC_TYPES as readonly string[]).includes(docType)) return { errors: { docType: "Choose the type of document" } };
  const file = fd.get("file");
  if (!(file instanceof File) || file.size === 0) return { errors: { file: "Choose a photo or PDF of your document" }, values: { docType } };
  if (file.size > MAX_ID_BYTES) return { errors: { file: "The file is larger than 8 MB" }, values: { docType } };
  const bytes = Buffer.from(await file.arrayBuffer());
  const kind = sniffFile(bytes);
  if (!kind) return { errors: { file: "Please upload a JPG, PNG, WebP or PDF file" }, values: { docType } };

  const d = await db();
  const [pending] = await d
    .select({ id: schema.idDocuments.id })
    .from(schema.idDocuments)
    .where(and(eq(schema.idDocuments.profileId, profile.id), eq(schema.idDocuments.status, "pending")));
  if (pending) return { message: "We are already checking a document you sent." };

  const blobPath = await putPrivate(`id-documents/${profile.id}/${randomUUID()}.${kind.ext}`, bytes, kind.type);
  await d.insert(schema.idDocuments).values({ profileId: profile.id, docType: docType as (typeof ID_DOC_TYPES)[number], blobPath, contentType: kind.type });
  await audit(user.id, "id_document.submitted", { type: "profile", id: profile.id }, { docType });
  await notifyAdmins("admin_id_submitted", {
    title: "ID document to verify",
    body: `${profile.firstName ?? "A member"} sent an ID document for verification.`,
    link: "/admin/verification",
  });
  revalidatePath("/dashboard/account");
  return { ok: true, message: "Thank you — we’ll check it within 1–2 days and then delete the file." };
}

export async function setPausedAction(paused: boolean) {
  const user = await requireUser();
  const profile = await getOrCreateProfile(user.id);
  const d = await db();
  await d.update(schema.profiles).set({ isPaused: paused }).where(eq(schema.profiles.id, profile.id));
  await audit(user.id, paused ? "member.paused" : "member.resumed", { type: "profile", id: profile.id });
  revalidatePath("/dashboard", "layout");
}

export async function deleteMyAccountAction(_prev: FormState, fd: FormData): Promise<FormState> {
  const user = await requireUser();
  if (user.role !== "member") return { message: "Team accounts are removed by the super admin." };
  if (String(fd.get("confirm") ?? "").trim().toUpperCase() !== "DELETE") return { errors: { confirm: "That doesn’t say DELETE — please type the word DELETE" } };
  const reason = String(fd.get("reason") ?? "").trim().slice(0, 500) || "not given";
  const ok = await deleteAccount(user.id, user.id, reason);
  if (!ok) return { message: "Something went wrong. Please contact us." };
  await destroySession();
  redirect("/?deleted=1");
}
