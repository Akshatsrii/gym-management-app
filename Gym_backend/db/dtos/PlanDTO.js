const toPlanDTO = (row) => {
    if (!row) return null;

    return {
        _id: String(row._id),
        name: row.name,
        duration: Number(row.duration),
        durationType: row.durationType,
        price: Number(row.price),
        isActive: row.isActive,
        createdAt: row.createdAt,
        updatedAt: row.updatedAt,
    };
};

export default toPlanDTO;
