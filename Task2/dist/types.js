"use strict";
/**
 * Core types for the Concentrated Liquidity Market Maker (CLMM) prototype
 */
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.CLMMException = exports.CLMMError = void 0;
exports.generateId = generateId;
exports.createPriceRange = createPriceRange;
exports.createToken = createToken;
const uuid_1 = require("uuid");
const decimal_js_1 = __importDefault(require("decimal.js"));
/**
 * Error types
 */
var CLMMError;
(function (CLMMError) {
    CLMMError["INSUFFICIENT_LIQUIDITY"] = "INSUFFICIENT_LIQUIDITY";
    CLMMError["INVALID_PRICE_RANGE"] = "INVALID_PRICE_RANGE";
    CLMMError["POSITION_NOT_FOUND"] = "POSITION_NOT_FOUND";
    CLMMError["INSUFFICIENT_FUNDS"] = "INSUFFICIENT_FUNDS";
    CLMMError["SLIPPAGE_EXCEEDED"] = "SLIPPAGE_EXCEEDED";
    CLMMError["INVALID_AMOUNT"] = "INVALID_AMOUNT";
    CLMMError["POOL_NOT_FOUND"] = "POOL_NOT_FOUND";
    CLMMError["UNAUTHORIZED"] = "UNAUTHORIZED";
})(CLMMError || (exports.CLMMError = CLMMError = {}));
/**
 * Custom error class for CLMM operations
 */
class CLMMException extends Error {
    constructor(type, message, code = 400) {
        super(message);
        this.name = 'CLMMException';
        this.type = type;
        this.code = code;
    }
}
exports.CLMMException = CLMMException;
/**
 * Utility function to generate unique IDs
 */
function generateId() {
    return (0, uuid_1.v4)();
}
/**
 * Utility function to create price range
 */
function createPriceRange(lower, upper) {
    return {
        lower: new decimal_js_1.default(lower),
        upper: new decimal_js_1.default(upper),
    };
}
/**
 * Utility function to create token
 */
function createToken(symbol, name, decimals, address) {
    return {
        symbol,
        name,
        decimals,
        address,
    };
}
//# sourceMappingURL=types.js.map