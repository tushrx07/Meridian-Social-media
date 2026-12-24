import { AppError } from '../utils/AppError.js';

export function validate(schemas = {}) {
  return function validateMiddleware(req, _res, next) {
    const errors = [];

    for (const target of ['params', 'query', 'body']) {
      const schema = schemas[target];
      if (!schema) continue;

      const result = schema.safeParse(req[target]);
      if (!result.success) {
        const issues = result.error.issues || [];
        for (const issue of issues) {
          errors.push({
            location: target,
            field: issue.path.join('.'),
            message: issue.message,
          });
        }
      } else if (target === 'body') {
        req.body = result.data;
      }
    }

    if (errors.length > 0) {
      return next(
        new AppError(400, 'VALIDATION_ERROR', errors[0].message || 'Invalid request data', errors)
      );
    }

    return next();
  };
}
