const toAdminDTO = (row, includePassword = false) => {
    if (!row) return null;

    const admin = {
        _id: String(row._id),
        name: row.name,
        email: row.email,
        role: row.role,
        createdAt: row.createdAt,
        updatedAt: row.updatedAt,
    };

    if (includePassword) admin.password = row.password;
    return admin;
};

export default toAdminDTO;
