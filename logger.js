'use strict';
// Do not log query values, headers, payloads, or credentials.
module.exports = (req, res, next) => {
  console.log(new Date().toISOString() + ' ' + req.method + ' request');
  next();
};
