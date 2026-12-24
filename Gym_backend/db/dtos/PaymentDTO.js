const toPaymentDTO = (row) => {
    if (!row) return null;

    return {
        _id: String(row._id),
        amountPaid: Number(row.amountPaid),
        remainingAmount: Number(row.remainingAmount),
        paymentDate: row.paymentDate,
        paymentMethod: row.paymentMethod,
        status: row.status,
        user: row.user === null || row.user === undefined ? null : String(row.user),
        plan: row.plan === null || row.plan === undefined ? null : String(row.plan),
        createdBy: row.createdBy === null || row.createdBy === undefined
            ? null
            : String(row.createdBy),
        createdAt: row.createdAt,
        updatedAt: row.updatedAt,
    };
};

export default toPaymentDTO;
