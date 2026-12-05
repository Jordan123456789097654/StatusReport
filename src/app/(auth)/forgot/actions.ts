"use server";

import { randomBytes } from "node:crypto";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { hashPassword, sha256 } from "@/lib/crypto";
import { flash, str } from "@/lib/forms";
import { clientIp, rateLimit } from "@/lib/ratelimit";
import { sendEmail } from "@/lib/notify/channels";
import { escapeHtml } from "@/lib/markdown";
import { audit } from "@/lib/audit";

const TTL_MS = 60 * 60 * 1000; // links are valid for one hour

/** Always answers the same way, so the form can't be used to find which emails have accounts. */
export async function requestReset(fd: FormData) {
  const email = str(fd, "email").toLowerCase();
  const ip = clientIp(await headers());
  const limited = !(await rateLimit(`reset:${ip}`, 5, 60 * 60_000)).ok || !(await rateLimit(`reset-email:${email}`, 3, 60 * 60_000)).ok;
  if (!limited && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    const user = await db.user.findUnique({ where: { email } });
    if (user && user.passwordHash) {
      const token = randomBytes(32).toString("base64url");
      await db.passwordReset.create({ data: { userId: user.id, tokenHash: sha256(token), expiresAt: new Date(Date.now() + TTL_MS) } });
      const link = `${env.appUrl}/reset/${token}`;
      await sendEmail(
        [email],
        "Reset your StatusReport password",
        `<p>Someone asked to reset the password for your StatusReport account.</p><p><a href="${escapeHtml(link)}">Choose a new password</a></p><p>The link works for one hour. If you didn't ask for this, ignore this email; your password hasn't changed.</p>`,
        `Reset your StatusReport password (valid for one hour): ${link}\n\nIf you didn't ask for this, ignore this email.`,
      );
      await audit({ userId: user.id, actor: email, action: "auth.password_reset_requested", ip });
    }
  }
  redirect("/forgot?sent=1");
}

export async function resetPassword(fd: FormData) {
  const token = str(fd, "token");
  const password = String(fd.get("password") || "");
  const back = `/reset/${token}`;
  if (password.length < 8) flash(back, "Password must be at least 8 characters");
  const row = await db.passwordReset.findUnique({ where: { tokenHash: sha256(token) }, include: { user: true } });
  if (!row || row.usedAt || row.expiresAt < new Date()) flash("/forgot", "That reset link has expired or was already used. Request a new one.");
  // Mark used first so a double-submit can't reuse the link.
  const claimed = await db.passwordReset.updateMany({ where: { id: row.id, usedAt: null }, data: { usedAt: new Date() } });
  if (claimed.count !== 1) flash("/forgot", "That reset link was already used. Request a new one.");
  await db.user.update({ where: { id: row.userId }, data: { passwordHash: hashPassword(password) } });
  // Sign out every existing session for this account.
  await db.session.deleteMany({ where: { userId: row.userId } });
  await audit({ userId: row.userId, actor: row.user.email, action: "auth.password_reset" });
  redirect("/login?ok=Password+updated.+Sign+in+with+your+new+password.");
}
