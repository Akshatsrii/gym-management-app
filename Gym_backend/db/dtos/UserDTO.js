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
        payments: row.payments || [],
        createdBy: row.createdBy === null || row.createdBy === undefined
            ? null
            : String(row.createdBy),
        createdAt: row.createdAt,
        updatedAt: row.updatedAt,
    };
};

export default toUserDTO;
