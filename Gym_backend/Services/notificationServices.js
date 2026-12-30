import nodemailer from "nodemailer";
import NotificationModel from "../db/models/NotificationModel.js";
import paymentModel from "../db/models/PaymentModel.js";
import PlansModel from "../db/models/PlansModel.js";
import UserModel from "../db/models/UserModel.js";
import { normalizeDietPlan } from "../db/dtos/UserDTO.js";
import AppError from "../utils/AppError.js";

const VALID_TYPES = new Set([
    "payment_reminder",
    "diet_plan",
    "plan_summary",
    "complete_summary",
]);

const VALID_CHANNELS = new Set(["whatsapp", "gmail"]);

export function toISODateOnly(value) {
    if (!value) return new Date().toISOString().slice(0, 10);
    if (value instanceof Date) return value.toISOString().slice(0, 10);
    const str = String(value);
    const match = str.match(/^(\d{4}-\d{2}-\d{2})/);
    if (match) return match[1];
    const parsed = new Date(str);
    return Number.isNaN(parsed.getTime())
        ? new Date().toISOString().slice(0, 10)
        : parsed.toISOString().slice(0, 10);
}

export function formatReadableDate(isoDate) {
    const parts = toISODateOnly(isoDate).split("-").map(Number);
    const dt = new Date(Date.UTC(parts[0], (parts[1] || 1) - 1, parts[2] || 1));
    return dt.toLocaleDateString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        timeZone: "UTC",
    });
}

export function computeExpiryISODate(startISO, plan) {
    const [y, m, d] = toISODateOnly(startISO).split("-").map(Number);
    const date = new Date(Date.UTC(y, (m || 1) - 1, d || 1));
    const duration = Number(plan?.duration || 1);
    const durationType = plan?.durationType || "month";

    if (durationType === "day") {
        date.setUTCDate(date.getUTCDate() + duration);
    } else if (durationType === "year") {
        date.setUTCMonth(date.getUTCMonth() + duration * 12);
    } else {
        date.setUTCMonth(date.getUTCMonth() + duration);
    }
    return date.toISOString().slice(0, 10);
}

export function computeCurrentCyclePaidAmount(
    payments = [],
    planId,
    startISO
) {
    const scoped = payments.filter((p) =>
        planId && p.plan ? String(p.plan) === String(planId) : true
    );
    if (scoped.length === 0) return 0;

    const latestDate = toISODateOnly(scoped[0].paymentDate || scoped[0].createdAt);
    if (latestDate < toISODateOnly(startISO)) {
        return 0;
    }

    let total = 0;
    for (let i = 0; i < scoped.length; i += 1) {
        const payment = scoped[i];
        if (i > 0 && Number(payment.remainingAmount) === 0) break;
        total += Number(payment.amountPaid || 0);
    }
    return total;
}

export function hasDietContent(dietPlan) {
    const diet = normalizeDietPlan(dietPlan);
    return Boolean(
        diet.breakfast.trim() ||
            diet.lunch.trim() ||
            diet.snack.trim() ||
            diet.dinner.trim() ||
            diet.notes.trim()
    );
}

export function normalizeIndianPhone(rawPhone) {
    const digits = String(rawPhone || "").replace(/\D/g, "");
    if (digits.length < 10) return null;
    const last10 = digits.slice(-10);
    return {
        local10: last10,
        e164Digits: `91${last10}`,
    };
}

export function formatRupees(amount) {
    return `₹${Math.max(0, Number(amount) || 0).toLocaleString("en-IN")}`;
}

export function buildMemberBillingSnapshot(user, plan, userPayments = [], now = new Date()) {
    const startDate = toISODateOnly(user.DateOfJoining);
    const expiryDate = computeExpiryISODate(startDate, plan);
    const todayISO = toISODateOnly(now);

    const expiryMs = Date.parse(`${expiryDate}T00:00:00Z`);
    const todayMs = Date.parse(`${todayISO}T00:00:00Z`);
    const daysLeft = Math.round((expiryMs - todayMs) / (1000 * 60 * 60 * 24));
    const membershipStatus =
        daysLeft < 0 ? "expired" : daysLeft <= 7 ? "expiring" : "active";

    const totalFee = Number(plan?.price || 0);
    const rawPaid = computeCurrentCyclePaidAmount(userPayments, plan?._id || user.plan, startDate);
    const amountPaid = totalFee > 0 ? Math.min(totalFee, rawPaid) : rawPaid;
    const due = Math.max(0, totalFee - amountPaid);
    const dietPlan = normalizeDietPlan(user.dietPlan);

    return {
        userId: String(user._id),
        name: user.name,
        email: user.email || "",
        phone: user.Mobile || "",
        planName: plan?.name || "Gym Membership",
        startDate,
        expiryDate,
        daysLeft,
        membershipStatus,
        totalFee,
        amountPaid,
        due,
        dietPlan,
        hasDiet: hasDietContent(dietPlan),
    };
}

export function composeNotificationContent(type, snapshot, customMessage) {
    const gymName = process.env.GMAIL_FROM_NAME || "Lean & Fit Gym";
    const expiryLabel = formatReadableDate(snapshot.expiryDate);
    const startLabel = formatReadableDate(snapshot.startDate);

    if (typeof customMessage === "string" && customMessage.trim()) {
        const subject = `${gymName} - Update for ${snapshot.name}`;
        return { subject, text: customMessage.trim() };
    }

    if (type === "diet_plan") {
        const d = snapshot.dietPlan;
        const lines = [
            `Hi ${snapshot.name}, here is your personalized ${gymName} Diet Plan (${snapshot.planName}):`,
            ``,
            `• Breakfast: ${d.breakfast.trim() || "Not specified"}`,
            `• Lunch: ${d.lunch.trim() || "Not specified"}`,
            `• Evening Snack: ${d.snack.trim() || "Not specified"}`,
            `• Dinner: ${d.dinner.trim() || "Not specified"}`,
        ];
        if (d.notes.trim()) {
            lines.push(`• Coach Notes: ${d.notes.trim()}`);
        }
        lines.push("", "Stay consistent, train hard, and stay hydrated!");
        return {
            subject: `${gymName} - Your Personal Diet Plan (${snapshot.planName})`,
            text: lines.join("\n"),
        };
    }

    if (type === "plan_summary") {
        const statusLabel =
            snapshot.membershipStatus === "expired"
                ? `Expired (${Math.abs(snapshot.daysLeft)} days ago)`
                : snapshot.membershipStatus === "expiring"
                  ? snapshot.daysLeft === 0
                      ? "Expiring Today"
                      : `Expiring in ${snapshot.daysLeft} days`
                  : `Active (${snapshot.daysLeft} days left)`;

        const text = [
            `Hi ${snapshot.name}, welcome to ${gymName}! Here are your membership & fee details:`,
            ``,
            `• Plan: ${snapshot.planName}`,
            `• Status: ${statusLabel}`,
            `• Start Date: ${startLabel}`,
            `• Expiry Date: ${expiryLabel}`,
            `• Total Plan Fee: ${formatRupees(snapshot.totalFee)}`,
            `• Paid So Far: ${formatRupees(snapshot.amountPaid)}`,
            `• Pending Balance: ${formatRupees(snapshot.due)}`,
            ``,
            snapshot.due > 0
                ? `Kindly clear the pending balance of ${formatRupees(snapshot.due)} via UPI or Cash at the desk.`
                : `Your plan payment is 100% cleared. Let's crush your fitness goals!`,
        ].join("\n");

        return {
            subject: `${gymName} - ${snapshot.planName} Plan & Payment Receipt`,
            text,
        };
    }

    if (type === "complete_summary") {
        const base = composeNotificationContent("plan_summary", snapshot);
        if (!snapshot.hasDiet) return base;
        const d = snapshot.dietPlan;
        const dietSection = [
            "",
            "--- Your Custom Diet Plan ---",
            `• Breakfast: ${d.breakfast.trim() || "Not specified"}`,
            `• Lunch: ${d.lunch.trim() || "Not specified"}`,
            `• Evening Snack: ${d.snack.trim() || "Not specified"}`,
            `• Dinner: ${d.dinner.trim() || "Not specified"}`,
        ];
        if (d.notes.trim()) {
            dietSection.push(`• Coach Notes: ${d.notes.trim()}`);
        }
        return {
            subject: `${gymName} - Membership, Payment & Diet Plan`,
            text: `${base.text}\n${dietSection.join("\n")}`,
        };
    }

    // Default: payment_reminder
    const duePhrase =
        snapshot.due > 0
            ? `Your pending gym fee is ${formatRupees(snapshot.due)} (Paid ${formatRupees(snapshot.amountPaid)} of ${formatRupees(snapshot.totalFee)}).`
            : `Your gym fees are paid in full (${formatRupees(snapshot.totalFee)}).`;

    const expiryPhrase =
        snapshot.membershipStatus === "expired"
            ? `Your ${snapshot.planName} plan expired on ${expiryLabel}.`
            : snapshot.membershipStatus === "expiring"
              ? `Your ${snapshot.planName} plan expires soon on ${expiryLabel}.`
              : `Your ${snapshot.planName} plan is active until ${expiryLabel}.`;

    const subject =
        snapshot.due > 0
            ? `${gymName} Fee Reminder - ${formatRupees(snapshot.due)} Pending`
            : `${gymName} Membership Renewal Reminder`;

    const text = `Hi ${snapshot.name}, reminder from ${gymName}: ${expiryPhrase} ${duePhrase} Please pay via UPI or Cash at the reception to stay on track.`;

    return { subject, text };
}

function escapeHtml(value) {
    return String(value || "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;");
}

function buildHtmlEmail(subject, snapshot, textBody) {
    const gymName = escapeHtml(process.env.GMAIL_FROM_NAME || "Lean & Fit Gym");
    const paragraphs = escapeHtml(textBody)
        .split("\n")
        .map((line) => (line.trim() ? `<p style="margin:0 0 8px;color:#E5E7EB;font-size:14px;line-height:1.55;">${line}</p>` : `<div style="height:8px;"></div>`))
        .join("");

    return `<!DOCTYPE html>
<html>
<body style="margin:0;padding:24px;background:#121417;font-family:Arial,Helvetica,sans-serif;color:#FFFFFF;">
  <div style="max-width:580px;margin:0 auto;background:#1C2026;border:1px solid #2A303B;border-radius:14px;overflow:hidden;">
    <div style="padding:20px 24px;border-bottom:1px solid #2A303B;background:#161A20;">
      <div style="color:#C6F432;font-weight:800;font-size:18px;letter-spacing:0.4px;">${gymName}</div>
      <div style="color:#9AA3AF;font-size:13px;margin-top:4px;">${escapeHtml(subject)}</div>
    </div>
    <div style="padding:22px 24px;">
      ${paragraphs}
      <div style="margin-top:18px;padding:12px 14px;background:#121417;border:1px solid #2A303B;border-radius:10px;font-size:12px;color:#9AA3AF;">
        Plan: <strong style="color:#FFFFFF;">${escapeHtml(snapshot.planName)}</strong> &nbsp;|&nbsp;
        Paid: <strong style="color:#C6F432;">${escapeHtml(formatRupees(snapshot.amountPaid))}</strong> &nbsp;|&nbsp;
        Due: <strong style="color:${snapshot.due > 0 ? "#FF5A5F" : "#C6F432"};">${escapeHtml(formatRupees(snapshot.due))}</strong>
      </div>
    </div>
  </div>
</body>
</html>`;
}

/**
 * Independent Notification Automation Service (decoupled from Express req/res).
 * Sends via Gmail SMTP (nodemailer) and WhatsApp Cloud API when configured,
 * and seamlessly generates prefilled deeplinks when API credentials are not set.
 */
class NotificationService {
    constructor({
        userRepo = UserModel,
        planRepo = PlansModel,
        paymentRepo = paymentModel,
        notificationRepo = NotificationModel,
        mailTransport = null,
        whatsappClient = null,
    } = {}) {
        this.userRepo = userRepo;
        this.planRepo = planRepo;
        this.paymentRepo = paymentRepo;
        this.notificationRepo = notificationRepo;
        this.mailTransport = mailTransport;
        this.whatsappClient = whatsappClient;
    }

    isGmailConfigured() {
        return Boolean(
            this.mailTransport ||
                (process.env.GMAIL_USER && process.env.GMAIL_APP_PASSWORD)
        );
    }

    isWhatsAppApiConfigured() {
        return Boolean(
            this.whatsappClient ||
                (process.env.WHATSAPP_PHONE_NUMBER_ID &&
                    process.env.WHATSAPP_ACCESS_TOKEN)
        );
    }

    getMailTransport() {
        if (this.mailTransport) return this.mailTransport;
        return nodemailer.createTransport({
            service: "gmail",
            auth: {
                user: process.env.GMAIL_USER,
                pass: process.env.GMAIL_APP_PASSWORD,
            },
        });
    }

    async dispatchWhatsAppCloudApi(e164Phone, messageText) {
        if (this.whatsappClient) {
            return this.whatsappClient.sendText(e164Phone, messageText);
        }
        const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID;
        const accessToken = process.env.WHATSAPP_ACCESS_TOKEN;
        const response = await fetch(
            `https://graph.facebook.com/v20.0/${phoneNumberId}/messages`,
            {
                method: "POST",
                headers: {
                    Authorization: `Bearer ${accessToken}`,
                    "Content-Type": "application/json",
                },
                body: JSON.stringify({
                    messaging_product: "whatsapp",
                    recipient_type: "individual",
                    to: e164Phone,
                    type: "text",
                    text: { preview_url: false, body: messageText },
                }),
            }
        );

        const body = await response.json().catch(() => ({}));
        if (!response.ok) {
            const errMsg =
                body?.error?.message ||
                `WhatsApp API failed with status ${response.status}`;
            throw new Error(errMsg);
        }
        return body;
    }

    async safeLog(entry) {
        if (!this.notificationRepo?.createLog) return null;
        try {
            return await this.notificationRepo.createLog(entry);
        } catch (err) {
            console.error("Failed to write notification log:", err.message);
            return null;
        }
    }

    async getStatus(limit = 20) {
        const recentLogs = this.notificationRepo?.findRecent
            ? await this.notificationRepo.findRecent(limit)
            : [];
        return {
            gmailConfigured: this.isGmailConfigured(),
            whatsappApiConfigured: this.isWhatsAppApiConfigured(),
            recentLogs,
        };
    }

    async sendToMember({
        userId,
        type = "payment_reminder",
        channels = ["whatsapp"],
        customMessage,
    }) {
        if (!userId) {
            throw new AppError("Member ID is required", 400, "userId");
        }
        if (!VALID_TYPES.has(type)) {
            throw new AppError("Unsupported notification type", 400, "type");
        }

        const requestedChannels = Array.isArray(channels)
            ? [...new Set(channels.map((c) => String(c).toLowerCase()))].filter((c) =>
                  VALID_CHANNELS.has(c)
              )
            : ["whatsapp"];

        if (requestedChannels.length === 0) {
            throw new AppError(
                "Select at least one channel: whatsapp or gmail",
                400,
                "channels"
            );
        }

        const user = await this.userRepo.findById(userId);
        if (!user) {
            throw new AppError("Member not found", 404);
        }

        const planId = user.plan?._id || user.plan;
        const [plan, userPayments] = await Promise.all([
            planId ? this.planRepo.findById(planId) : Promise.resolve(null),
            this.paymentRepo.findByUserId(userId),
        ]);

        const snapshot = buildMemberBillingSnapshot(user, plan, userPayments);

        if (type === "diet_plan" && !snapshot.hasDiet && !customMessage?.trim()) {
            throw new AppError(
                "No diet plan configured for this member yet. Please save a diet plan first.",
                400,
                "dietPlan"
            );
        }

        const { subject, text } = composeNotificationContent(
            type,
            snapshot,
            customMessage
        );

        const results = [];
        const deeplinks = {};

        for (const channel of requestedChannels) {
            if (channel === "whatsapp") {
                const phone = normalizeIndianPhone(snapshot.phone);
                if (!phone) {
                    const failed = {
                        channel: "whatsapp",
                        status: "failed",
                        mode: "skipped",
                        recipient: snapshot.phone || "",
                        error: "Member does not have a valid 10-digit phone number",
                    };
                    results.push(failed);
                    await this.safeLog({
                        userId: snapshot.userId,
                        channel: "whatsapp",
                        type,
                        status: "failed",
                        deliveryMode: "skipped",
                        recipient: failed.recipient,
                        subject,
                        message: text,
                        errorMessage: failed.error,
                    });
                    continue;
                }

                const waUrl = `https://wa.me/${phone.e164Digits}?text=${encodeURIComponent(text)}`;

                if (this.isWhatsAppApiConfigured()) {
                    try {
                        await this.dispatchWhatsAppCloudApi(
                            phone.e164Digits,
                            text
                        );
                        results.push({
                            channel: "whatsapp",
                            status: "sent",
                            mode: "whatsapp_cloud_api",
                            recipient: `+${phone.e164Digits}`,
                            deeplinkUrl: waUrl,
                        });
                        await this.safeLog({
                            userId: snapshot.userId,
                            channel: "whatsapp",
                            type,
                            status: "sent",
                            deliveryMode: "whatsapp_cloud_api",
                            recipient: `+${phone.e164Digits}`,
                            subject,
                            message: text,
                        });
                    } catch (err) {
                        deeplinks.whatsapp = waUrl;
                        results.push({
                            channel: "whatsapp",
                            status: "deeplink",
                            mode: "deeplink",
                            recipient: `+${phone.e164Digits}`,
                            deeplinkUrl: waUrl,
                            fallbackReason: err.message,
                        });
                        await this.safeLog({
                            userId: snapshot.userId,
                            channel: "whatsapp",
                            type,
                            status: "failed",
                            deliveryMode: "whatsapp_cloud_api",
                            recipient: `+${phone.e164Digits}`,
                            subject,
                            message: text,
                            errorMessage: err.message,
                        });
                    }
                } else {
                    deeplinks.whatsapp = waUrl;
                    results.push({
                        channel: "whatsapp",
                        status: "deeplink",
                        mode: "deeplink",
                        recipient: `+${phone.e164Digits}`,
                        deeplinkUrl: waUrl,
                    });
                    await this.safeLog({
                        userId: snapshot.userId,
                        channel: "whatsapp",
                        type,
                        status: "deeplink",
                        deliveryMode: "deeplink",
                        recipient: `+${phone.e164Digits}`,
                        subject,
                        message: text,
                    });
                }
            }

            if (channel === "gmail") {
                const email = String(snapshot.email || "").trim();
                if (!email) {
                    const failed = {
                        channel: "gmail",
                        status: "failed",
                        mode: "skipped",
                        recipient: "",
                        error: "Member does not have an email address",
                    };
                    results.push(failed);
                    await this.safeLog({
                        userId: snapshot.userId,
                        channel: "gmail",
                        type,
                        status: "failed",
                        deliveryMode: "skipped",
                        recipient: "",
                        subject,
                        message: text,
                        errorMessage: failed.error,
                    });
                    continue;
                }

                const mailtoUrl = `mailto:${email}?subject=${encodeURIComponent(
                    subject
                )}&body=${encodeURIComponent(text)}`;

                if (this.isGmailConfigured()) {
                    try {
                        const transporter = this.getMailTransport();
                        const fromAddress =
                            process.env.GMAIL_USER || "no-reply@leanandfitgym.local";
                        const fromName =
                            process.env.GMAIL_FROM_NAME || "Lean & Fit Gym";
                        await transporter.sendMail({
                            from: `"${fromName}" <${fromAddress}>`,
                            to: email,
                            subject,
                            text,
                            html: buildHtmlEmail(subject, snapshot, text),
                        });
                        results.push({
                            channel: "gmail",
                            status: "sent",
                            mode: "smtp",
                            recipient: email,
                            deeplinkUrl: mailtoUrl,
                        });
                        await this.safeLog({
                            userId: snapshot.userId,
                            channel: "gmail",
                            type,
                            status: "sent",
                            deliveryMode: "smtp",
                            recipient: email,
                            subject,
                            message: text,
                        });
                    } catch (err) {
                        deeplinks.gmail = mailtoUrl;
                        results.push({
                            channel: "gmail",
                            status: "deeplink",
                            mode: "deeplink",
                            recipient: email,
                            deeplinkUrl: mailtoUrl,
                            fallbackReason: err.message,
                        });
                        await this.safeLog({
                            userId: snapshot.userId,
                            channel: "gmail",
                            type,
                            status: "failed",
                            deliveryMode: "smtp",
                            recipient: email,
                            subject,
                            message: text,
                            errorMessage: err.message,
                        });
                    }
                } else {
                    deeplinks.gmail = mailtoUrl;
                    results.push({
                        channel: "gmail",
                        status: "deeplink",
                        mode: "deeplink",
                        recipient: email,
                        deeplinkUrl: mailtoUrl,
                    });
                    await this.safeLog({
                        userId: snapshot.userId,
                        channel: "gmail",
                        type,
                        status: "deeplink",
                        deliveryMode: "deeplink",
                        recipient: email,
                        subject,
                        message: text,
                    });
                }
            }
        }

        return {
            user: {
                _id: snapshot.userId,
                name: snapshot.name,
                email: snapshot.email,
                phone: snapshot.phone,
            },
            type,
            snapshot,
            subject,
            message: text,
            results,
            deeplinks,
        };
    }

    async sendBulkReminders({
        filter = "due_or_expiring",
        channels = ["gmail"],
        type = "payment_reminder",
    } = {}) {
        const [users, plans, payments] = await Promise.all([
            this.userRepo.find(),
            this.planRepo.find(),
            this.paymentRepo.find(),
        ]);

        const planMap = new Map(plans.map((p) => [String(p._id), p]));
        const paymentsByUser = new Map();
        for (const p of payments) {
            const uid = String(p.user || "");
            if (!paymentsByUser.has(uid)) paymentsByUser.set(uid, []);
            paymentsByUser.get(uid).push(p);
        }

        const targets = users.filter((u) => {
            const plan = u.plan ? planMap.get(String(u.plan)) : null;
            const userPayments = paymentsByUser.get(String(u._id)) || [];
            const snap = buildMemberBillingSnapshot(u, plan, userPayments);
            if (filter === "due") return snap.due > 0;
            if (filter === "expired") return snap.membershipStatus === "expired";
            if (filter === "expiring") return snap.membershipStatus === "expiring";
            if (filter === "all") return true;
            return (
                snap.due > 0 ||
                snap.membershipStatus === "expiring" ||
                snap.membershipStatus === "expired"
            );
        });

        const items = [];
        let sentCount = 0;
        let deeplinkCount = 0;
        let failedCount = 0;

        for (const target of targets) {
            try {
                const outcome = await this.sendToMember({
                    userId: target._id,
                    type,
                    channels,
                });
                const hasSent = outcome.results.some((r) => r.status === "sent");
                const hasDeeplink = outcome.results.some(
                    (r) => r.status === "deeplink"
                );
                if (hasSent) sentCount += 1;
                else if (hasDeeplink) deeplinkCount += 1;
                else failedCount += 1;
                items.push({
                    userId: String(target._id),
                    name: target.name,
                    due: outcome.snapshot.due,
                    results: outcome.results,
                    deeplinks: outcome.deeplinks,
                });
            } catch (err) {
                failedCount += 1;
                items.push({
                    userId: String(target._id),
                    name: target.name,
                    error: err.message,
                });
            }
        }

        return {
            totalTargeted: targets.length,
            sentCount,
            deeplinkCount,
            failedCount,
            items,
        };
    }
}

export { NotificationService };
export default new NotificationService();
