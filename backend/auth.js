const crypto = require('crypto');
const jwt = require('jsonwebtoken');

require('dotenv').config();

// JWT Configurations
const SECRET_KEY = process.env.SECRET_KEY || "lms_smart_study_planner_secret_key_token_production_only";
const ACCESS_TOKEN_EXPIRE_DAYS = 30;

function hashPassword(password) {
    const salt = crypto.randomBytes(16).toString('hex');
    const saltedPwd = salt + password;
    const hashed = crypto.createHash('sha256').update(saltedPwd, 'utf8').digest('hex');
    return `${salt}$${hashed}`;
}

function verifyPassword(plainPassword, hashedPassword) {
    try {
        if (!hashedPassword) return false;
        const [salt, storedHash] = hashedPassword.split('$');
        if (!salt || !storedHash) return false;
        
        const saltedPwd = salt + plainPassword;
        const computedHash = crypto.createHash('sha256').update(saltedPwd, 'utf8').digest('hex');
        
        const storedBuf = Buffer.from(storedHash, 'hex');
        const computedBuf = Buffer.from(computedHash, 'hex');
        
        if (storedBuf.length !== computedBuf.length) {
            return false;
        }
        
        return crypto.timingSafeEqual(storedBuf, computedBuf);
    } catch (e) {
        return false;
    }
}

function createAccessToken(data) {
    return jwt.sign(data, SECRET_KEY, { expiresIn: `${ACCESS_TOKEN_EXPIRE_DAYS}d` });
}

function decodeAccessToken(token) {
    try {
        return jwt.verify(token, SECRET_KEY);
    } catch (e) {
        return null;
    }
}

module.exports = {
    hashPassword,
    verifyPassword,
    createAccessToken,
    decodeAccessToken,
    SECRET_KEY
};
