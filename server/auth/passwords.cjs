const { argon2, randomBytes, timingSafeEqual } = require('node:crypto');
const { promisify } = require('node:util');
const derive = promisify(argon2);

function digest(password, salt) {
  return derive('argon2id', {
    message: Buffer.from(password), nonce: salt, parallelism: 1,
    memory: 19456, passes: 2, tagLength: 32
  });
}

async function hashPassword(password) {
  const salt = randomBytes(16);
  const hash = await digest(password, salt);
  return salt.toString('hex') + ':' + hash.toString('hex');
}

async function matchesPassword(password, stored) {
  const [salt, expected] = stored.split(':').map(hex => Buffer.from(hex, 'hex'));
  return timingSafeEqual(await digest(password, salt), expected);
}

module.exports = { hashPassword, matchesPassword };
