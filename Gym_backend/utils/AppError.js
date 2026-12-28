/**
 * Framework-agnostic domain error so Services stay decoupled from Express req/res.
 */
export default class AppError extends Error {
    constructor(message, statusCode = 500, field = undefined) {
        super(message);
        this.name = "AppError";
        this.statusCode = statusCode;
        this.field = field;
    }
}
