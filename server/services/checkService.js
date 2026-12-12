const CheckResult = require('../models/CheckResult');

// Visits the service URL once, measures the time, and saves the result
const runCheck = async (service) => {
  const startedAt = Date.now();
  let statusCode = null;
  let error = null;

  try {
    const response = await fetch(service.url, {
      method: service.method,
      signal: AbortSignal.timeout(service.timeoutMs), // give up after the timeout
    });
    statusCode = response.status;
    await response.body?.cancel(); // we don't need the page content

    if (statusCode !== service.expectedStatus) {
      error = `Expected status ${service.expectedStatus} but got ${statusCode}`;
    }
  } catch (err) {
    error =
      err.name === 'TimeoutError'
        ? `Timed out after ${service.timeoutMs} ms`
        : err.cause?.code || err.message;
  }

  const responseTimeMs = Date.now() - startedAt;

  return CheckResult.create({
    service: service._id,
    statusCode,
    responseTimeMs,
    success: error === null,
    error,
  });
};

module.exports = { runCheck };