import test from "node:test";
import assert from "node:assert/strict";
import bcrypt from "bcrypt";
import { AdminService } from "../Services/AdminServices.js";
import { PaymentService, calculateCyclePaid } from "../Services/paymentServices.js";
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
