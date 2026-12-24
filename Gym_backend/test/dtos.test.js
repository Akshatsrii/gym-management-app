import test from "node:test";
import assert from "node:assert/strict";
import toAdminDTO from "../db/dtos/AdminDTO.js";
import toPaymentDTO from "../db/dtos/PaymentDTO.js";
import toPlanDTO from "../db/dtos/PlanDTO.js";
import toUserDTO from "../db/dtos/UserDTO.js";

test("admin DTO omits password except for authentication lookup", () => {
    const row = {
        _id: "admin-id",
        name: "Gym Admin",
        email: "admin@example.com",
        password: "hashed-password",
        role: "admin",
    };

    assert.equal(toAdminDTO(row)._id, "admin-id");
    assert.equal("password" in toAdminDTO(row), false);
    assert.equal(toAdminDTO(row, true).password, "hashed-password");
});

test("plan DTO converts PostgreSQL numeric columns to numbers", () => {
    const plan = toPlanDTO({
        _id: "plan-id",
        duration: 3,
        price: "1999.50",
        isActive: true,
    });

    assert.equal(plan.duration, 3);
    assert.equal(plan.price, 1999.5);
});

test("user DTO retains API field names and relationship IDs", () => {
    const user = toUserDTO({
        _id: "user-id",
        Mobile: "5550100",
        DateOfBirth: "2000-01-01",
        DateOfJoining: "2025-01-01",
        plan: "plan-id",
        payments: ["payment-id"],
        createdBy: "admin-id",
    });

    assert.equal(user._id, "user-id");
    assert.equal(user.Mobile, "5550100");
    assert.equal(user.plan, "plan-id");
    assert.deepEqual(user.payments, ["payment-id"]);
});

test("payment DTO converts amounts and keeps linked IDs", () => {
    const payment = toPaymentDTO({
        _id: "payment-id",
        amountPaid: "450.00",
        remainingAmount: "50.00",
        user: "user-id",
        plan: "plan-id",
    });

    assert.equal(payment.amountPaid, 450);
    assert.equal(payment.remainingAmount, 50);
    assert.equal(payment.user, "user-id");
    assert.equal(payment.plan, "plan-id");
});
