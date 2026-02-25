/**
 * Centralized Error Handling Middleware
 * Catch all errors passed to next() or thrown in async handlers
 */
const errorMiddleware = (err, req, res, next) => {
    console.error(`[Error] ${req.method} ${req.path} - ${err.message}`);
    if (err.stack) console.error(err.stack);

    // Default error status
    const statusCode = err.status || 500;
    const message = err.message || "Internal Server Error";

    res.status(statusCode).json({
        error: message,
        status: statusCode,
        timestamp: new Date().toISOString(),
        path: req.path
    });
};

module.exports = errorMiddleware;
