import test from "node:test";
import assert from "node:assert/strict";
import bcrypt from "bcrypt";
import { AdminService } from "../Services/AdminServices.js";
import { PaymentService, calculateCyclePaid } from "../Services/paymentServices.js";
import { NotificationService, buildMemberBillingSnapshot } from "../Services/notificationServices.js";
import AppError from "../utils/AppError.js";

test("calculateCyclePaid stops at completed cycle or different plan", () => {
    const history = [
        { plan: "plan-1", amountPaid: 400, remainingAmount: 600 },
        { plan: "plan-1", amountPaid: 600, remainingAmount: 0 }, // previous completed cycle
        { plan: "plan-1", amountPaid: 400, remainingAmount: 600 },
    ];

    assert.equal(calculateCyclePaid(history, "plan-1", false), 400);
    assert.equal(calculateCyclePaid(history, "plan-2", false), 0);
    assert.equal(calculateCyclePaid(history, "plan-1", true), 0);
});

test("PaymentService records partial payment, enforces due limit, and sets completed status", async () => {
    const createdRows = [];
    const mockPaymentRepo = {
        async findByUserId() {
            return [...createdRows];
        },
        async create(details) {
            const row = {
                _id: `pay-${createdRows.length + 1}`,
                ...details,
            };
            createdRows.unshift(row);
            return row;
        },
    };
    const mockUserRepo = {
        async findById(id) {
            return id === "u-1" ? { _id: "u-1", plan: "p-1" } : null;
        },
    };
    const mockPlanRepo = {
        async findById() {
            return { _id: "p-1", name: "1 Month", price: 1000, isActive: true };
        },
    };

    const service = new PaymentService(mockPaymentRepo, mockUserRepo, mockPlanRepo);

    // Partial UPI payment
    const p1 = await service.recordMemberPayment({
        userId: "u-1",
        amount: 400,
        type: "upi",
    });
    assert.equal(p1.paymentMethod, "UPI");
    assert.equal(p1.remainingAmount, 600);
    assert.equal(p1.status, "pending");

    // Overpayment rejected cleanly
    await assert.rejects(
        () =>
            service.recordMemberPayment({
                userId: "u-1",
                amount: 700,
                type: "CASH",
            }),
        (err) => err instanceof AppError && err.statusCode === 400 && err.field === "amount"
    );

    // Remaining payment completes cycle
    const p2 = await service.recordMemberPayment({
        userId: "u-1",
        amount: 600,
        type: "Cash",
    });
    assert.equal(p2.paymentMethod, "CASH");
    assert.equal(p2.remainingAmount, 0);
    assert.equal(p2.status, "completed");

    // Renewal after completed cycle succeeds for full plan amount
    const p3 = await service.recordMemberPayment({
        userId: "u-1",
        amount: 1000,
        type: "UPI",
    });
    assert.equal(p3.remainingAmount, 0);
    assert.equal(p3.status, "completed");
});

test("AdminService signup and login operate independently without HTTP layer", async () => {
    process.env.JWT_SECRET = process.env.JWT_SECRET || "unit-test-secret";
    const records = [];
    const mockRepo = {
        async findOne({ email }) {
            return records.find((r) => r.email === email) || null;
        },
        async create({ name, email, password }) {
            const hash = await bcrypt.hash(password, 4);
            const row = { _id: "adm-1", name, email, password: hash, role: "admin" };
            records.push(row);
            return row;
        },
    };

    const service = new AdminService(mockRepo);
    const signedUp = await service.signupAdmin({
        name: "Gym Owner",
        email: "Owner@Gym.com",
        password: "secret123",
    });
    assert.ok(signedUp.token);
    assert.equal(signedUp.admin.email, "owner@gym.com");

    // Duplicate email fails with 409
    await assert.rejects(
        () =>
            service.signupAdmin({
                name: "Dup",
                email: "owner@gym.com",
                password: "secret123",
            }),
        (err) => err instanceof AppError && err.statusCode === 409 && err.field === "email"
    );

    const loggedIn = await service.loginAdmin({
        email: "owner@gym.com",
        password: "secret123",
    });
    assert.ok(loggedIn.token);
    assert.equal(loggedIn.admin.id, "adm-1");
});

test("NotificationService calculates ₹800 pending due, sends automated email/WhatsApp, and falls back to deeplink", async () => {
    const logs = [];
    const sentEmails = [];
    const sentWhatsApp = [];

    const userRow = {
        _id: "u-800",
        name: "Rohan Verma",
        email: "rohan@example.com",
        Mobile: "9876543210",
        DateOfJoining: new Date().toISOString().slice(0, 10),
        plan: "p-1m",
        dietPlan: {
            breakfast: "Oats + 4 egg whites",
            lunch: "Chicken breast, brown rice & salad",
            snack: "Roasted chana & black coffee",
            dinner: "Paneer bhurji & 2 multigrain rotis",
            notes: "Drink 3.5L water daily",
        },
    };
    const planRow = {
        _id: "p-1m",
        name: "1 Month",
        duration: 1,
        durationType: "month",
        price: 1000,
        isActive: true,
    };
    const paymentRows = [
        {
            _id: "pay-1",
            user: "u-800",
            plan: "p-1m",
            amountPaid: 200,
            remainingAmount: 800,
            paymentDate: new Date().toISOString(),
        },
    ];

    const snapshot = buildMemberBillingSnapshot(userRow, planRow, paymentRows);
    assert.equal(snapshot.amountPaid, 200);
    assert.equal(snapshot.due, 800);
    assert.equal(snapshot.hasDiet, true);

    const notificationRepo = {
        async createLog(entry) {
            logs.push(entry);
            return entry;
        },
        async findRecent() {
            return logs;
        },
    };

    const userRepo = {
        async findById(id) {
            return id === "u-800" ? userRow : null;
        },
        async find() {
            return [userRow];
        },
    };
    const planRepo = {
        async findById(id) {
            return id === "p-1m" ? planRow : null;
        },
        async find() {
            return [planRow];
        },
    };
    const paymentRepo = {
        async findByUserId() {
            return paymentRows;
        },
        async find() {
            return paymentRows;
        },
    };

    // 1. Live configured Gmail SMTP + WhatsApp Cloud API delivery
    const liveService = new NotificationService({
        userRepo,
        planRepo,
        paymentRepo,
        notificationRepo,
        mailTransport: {
            async sendMail(mail) {
                sentEmails.push(mail);
            },
        },
        whatsappClient: {
            async sendText(to, body) {
                sentWhatsApp.push({ to, body });
            },
        },
    });

    const reminderOutcome = await liveService.sendToMember({
        userId: "u-800",
        type: "payment_reminder",
        channels: ["whatsapp", "gmail"],
    });
    assert.equal(reminderOutcome.snapshot.due, 800);
    assert.equal(sentWhatsApp.length, 1);
    assert.equal(sentWhatsApp[0].to, "919876543210");
    assert.match(sentWhatsApp[0].body, /₹800/);
    assert.equal(sentEmails.length, 1);
    assert.equal(sentEmails[0].to, "rohan@example.com");
    assert.match(sentEmails[0].subject, /₹800 Pending/);

    // 2. Custom per-user Diet Plan delivery
    const dietOutcome = await liveService.sendToMember({
        userId: "u-800",
        type: "diet_plan",
        channels: ["whatsapp"],
    });
    assert.equal(dietOutcome.results[0].status, "sent");
    assert.match(dietOutcome.message, /Oats \+ 4 egg whites/);
    assert.match(dietOutcome.message, /Drink 3\.5L water daily/);

    // 3. Zero-config fallback generates ready-to-launch deeplinks
    const origWaId = process.env.WHATSAPP_PHONE_NUMBER_ID;
    const origWaTok = process.env.WHATSAPP_ACCESS_TOKEN;
    const origGmailUser = process.env.GMAIL_USER;
    const origGmailPass = process.env.GMAIL_APP_PASSWORD;
    delete process.env.WHATSAPP_PHONE_NUMBER_ID;
    delete process.env.WHATSAPP_ACCESS_TOKEN;
    delete process.env.GMAIL_USER;
    delete process.env.GMAIL_APP_PASSWORD;

    try {
        const deeplinkService = new NotificationService({
            userRepo,
            planRepo,
            paymentRepo,
            notificationRepo,
        });
        const fallback = await deeplinkService.sendToMember({
            userId: "u-800",
            type: "payment_reminder",
            channels: ["whatsapp", "gmail"],
        });
        assert.equal(fallback.results[0].status, "deeplink");
        assert.ok(fallback.deeplinks.whatsapp.startsWith("https://wa.me/919876543210?text="));
        assert.ok(fallback.deeplinks.gmail.startsWith("mailto:rohan@example.com?subject="));

        // Bulk reminder targets user with ₹800 due
        const bulk = await deeplinkService.sendBulkReminders({
            filter: "due",
            channels: ["whatsapp"],
        });
        assert.equal(bulk.totalTargeted, 1);
        assert.equal(bulk.deeplinkCount, 1);
    } finally {
        if (origWaId !== undefined) process.env.WHATSAPP_PHONE_NUMBER_ID = origWaId;
        if (origWaTok !== undefined) process.env.WHATSAPP_ACCESS_TOKEN = origWaTok;
        if (origGmailUser !== undefined) process.env.GMAIL_USER = origGmailUser;
        if (origGmailPass !== undefined) process.env.GMAIL_APP_PASSWORD = origGmailPass;
    }
});
