export const EMPTY_DIET_PLAN = Object.freeze({
    breakfast: "",
    lunch: "",
    snack: "",
    dinner: "",
    notes: "",
});

export const normalizeDietPlan = (raw) => {
    if (!raw || typeof raw !== "object") {
        return { ...EMPTY_DIET_PLAN };
    }
    return {
        breakfast: typeof raw.breakfast === "string" ? raw.breakfast : "",
        lunch: typeof raw.lunch === "string" ? raw.lunch : "",
        snack: typeof raw.snack === "string" ? raw.snack : "",
        dinner: typeof raw.dinner === "string" ? raw.dinner : "",
        notes: typeof raw.notes === "string" ? raw.notes : "",
    };
};

const toUserDTO = (row) => {
    if (!row) return null;

    return {
        _id: String(row._id),
        name: row.name,
        email: row.email,
        Mobile: row.Mobile,
        DateOfBirth: row.DateOfBirth,
        DateOfJoining: row.DateOfJoining,
        plan: row.plan === null || row.plan === undefined ? null : String(row.plan),
        dietPlan: normalizeDietPlan(row.dietPlan ?? row.diet_plan),
        payments: row.payments || [],
        createdBy: row.createdBy === null || row.createdBy === undefined
            ? null
            : String(row.createdBy),
        createdAt: row.createdAt,
        updatedAt: row.updatedAt,
    };
};

export default toUserDTO;
