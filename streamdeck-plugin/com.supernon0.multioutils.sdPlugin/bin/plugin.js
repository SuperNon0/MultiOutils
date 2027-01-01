import require$$0$4 from 'events';
import require$$1$1 from 'https';
import require$$0 from 'http';
import require$$3 from 'net';
import require$$4 from 'querystring';
import require$$5 from 'tls';
import require$$1 from 'crypto';
import require$$0$3 from 'stream';
import require$$8 from 'url';
import require$$0$1 from 'zlib';
import require$$0$2 from 'buffer';
import require$$2 from 'util';
import path, { join } from 'node:path';
import { cwd } from 'node:process';
import fs, { existsSync, readFileSync } from 'node:fs';

/******************************************************************************
Copyright (c) Microsoft Corporation.

Permission to use, copy, modify, and/or distribute this software for any
purpose with or without fee is hereby granted.

THE SOFTWARE IS PROVIDED "AS IS" AND THE AUTHOR DISCLAIMS ALL WARRANTIES WITH
REGARD TO THIS SOFTWARE INCLUDING ALL IMPLIED WARRANTIES OF MERCHANTABILITY
AND FITNESS. IN NO EVENT SHALL THE AUTHOR BE LIABLE FOR ANY SPECIAL, DIRECT,
INDIRECT, OR CONSEQUENTIAL DAMAGES OR ANY DAMAGES WHATSOEVER RESULTING FROM
LOSS OF USE, DATA OR PROFITS, WHETHER IN AN ACTION OF CONTRACT, NEGLIGENCE OR
OTHER TORTIOUS ACTION, ARISING OUT OF OR IN CONNECTION WITH THE USE OR
PERFORMANCE OF THIS SOFTWARE.
***************************************************************************** */
/* global Reflect, Promise, SuppressedError, Symbol, Iterator */


function __esDecorate(ctor, descriptorIn, decorators, contextIn, initializers, extraInitializers) {
    function accept(f) { if (f !== void 0 && typeof f !== "function") throw new TypeError("Function expected"); return f; }
    var kind = contextIn.kind, key = kind === "getter" ? "get" : kind === "setter" ? "set" : "value";
    var target = !descriptorIn && ctor ? contextIn["static"] ? ctor : ctor.prototype : null;
    var descriptor = descriptorIn || (target ? Object.getOwnPropertyDescriptor(target, contextIn.name) : {});
    var _, done = false;
    for (var i = decorators.length - 1; i >= 0; i--) {
        var context = {};
        for (var p in contextIn) context[p] = p === "access" ? {} : contextIn[p];
        for (var p in contextIn.access) context.access[p] = contextIn.access[p];
        context.addInitializer = function (f) { if (done) throw new TypeError("Cannot add initializers after decoration has completed"); extraInitializers.push(accept(f || null)); };
        var result = (0, decorators[i])(kind === "accessor" ? { get: descriptor.get, set: descriptor.set } : descriptor[key], context);
        if (kind === "accessor") {
            if (result === void 0) continue;
            if (result === null || typeof result !== "object") throw new TypeError("Object expected");
            if (_ = accept(result.get)) descriptor.get = _;
            if (_ = accept(result.set)) descriptor.set = _;
            if (_ = accept(result.init)) initializers.unshift(_);
        }
        else if (_ = accept(result)) {
            if (kind === "field") initializers.unshift(_);
            else descriptor[key] = _;
        }
    }
    if (target) Object.defineProperty(target, contextIn.name, descriptor);
    done = true;
}
function __runInitializers(thisArg, initializers, value) {
    var useValue = arguments.length > 2;
    for (var i = 0; i < initializers.length; i++) {
        value = useValue ? initializers[i].call(thisArg, value) : initializers[i].call(thisArg);
    }
    return useValue ? value : void 0;
}
typeof SuppressedError === "function" ? SuppressedError : function (error, suppressed, message) {
    var e = new Error(message);
    return e.name = "SuppressedError", e.error = error, e.suppressed = suppressed, e;
};

/**!
 * @author Elgato
 * @module elgato/streamdeck
 * @license MIT
 * @copyright Copyright (c) Corsair Memory Inc.
 */
/**
 * Stream Deck device types.
 */
var DeviceType;
(function (DeviceType) {
    /**
     * Stream Deck, comprised of 15 customizable LCD keys in a 5 x 3 layout.
     */
    DeviceType[DeviceType["StreamDeck"] = 0] = "StreamDeck";
    /**
     * Stream Deck Mini, comprised of 6 customizable LCD keys in a 3 x 2 layout.
     */
    DeviceType[DeviceType["StreamDeckMini"] = 1] = "StreamDeckMini";
    /**
     * Stream Deck XL, comprised of 32 customizable LCD keys in an 8 x 4 layout.
     */
    DeviceType[DeviceType["StreamDeckXL"] = 2] = "StreamDeckXL";
    /**
     * Stream Deck Mobile, for iOS and Android.
     */
    DeviceType[DeviceType["StreamDeckMobile"] = 3] = "StreamDeckMobile";
    /**
     * Corsair G Keys, available on select Corsair keyboards.
     */
    DeviceType[DeviceType["CorsairGKeys"] = 4] = "CorsairGKeys";
    /**
     * Stream Deck Pedal, comprised of 3 customizable pedals.
     */
    DeviceType[DeviceType["StreamDeckPedal"] = 5] = "StreamDeckPedal";
    /**
     * Corsair Voyager laptop, comprising 10 buttons in a horizontal line above the keyboard.
     */
    DeviceType[DeviceType["CorsairVoyager"] = 6] = "CorsairVoyager";
    /**
     * Stream Deck +, comprised of 8 customizable LCD keys in a 4 x 2 layout, a touch strip, and 4 dials.
     */
    DeviceType[DeviceType["StreamDeckPlus"] = 7] = "StreamDeckPlus";
    /**
     * SCUF controller G keys, available on select SCUF controllers, for example SCUF Envision.
     */
    DeviceType[DeviceType["SCUFController"] = 8] = "SCUFController";
    /**
     * Stream Deck Neo, comprised of 8 customizable LCD keys in a 4 x 2 layout, an info bar, and 2 touch points for page navigation.
     */
    DeviceType[DeviceType["StreamDeckNeo"] = 9] = "StreamDeckNeo";
    /**
     * Stream Deck Studio, comprised of 32 customizable LCD keys in a 16 x 2 layout, and 2 dials (1 on either side).
     */
    DeviceType[DeviceType["StreamDeckStudio"] = 10] = "StreamDeckStudio";
    /**
     * Virtual Stream Deck, comprised of 1 to 64 action (on-screen) on a scalable canvas, with a maximum layout of 8 x 8.
     */
    DeviceType[DeviceType["VirtualStreamDeck"] = 11] = "VirtualStreamDeck";
    /**
     * High-performance gaming keyboard, with a built-in Stream Deck comprised of 12 customizable LCD keys in a 3 x 4 layout, an LCD screen, and 2 dials.
     */
    DeviceType[DeviceType["Galleon100SD"] = 12] = "Galleon100SD";
    /**
     * Stream Deck + XL, comprised of 36 customizable LCD keys in a 9 x 4 layout, a touch strip, and 6 dials.
     */
    DeviceType[DeviceType["StreamDeckPlusXL"] = 13] = "StreamDeckPlusXL";
})(DeviceType || (DeviceType = {}));

/**
 * List of available types that can be applied to {@link Bar} and {@link GBar} to determine their style.
 */
var BarSubType;
(function (BarSubType) {
    /**
     * Rectangle bar; the bar fills from left to right, determined by the {@link Bar.value}, similar to a standard progress bar.
     */
    BarSubType[BarSubType["Rectangle"] = 0] = "Rectangle";
    /**
     * Rectangle bar; the bar fills outwards from the centre of the bar, determined by the {@link Bar.value}.
     * @example
     * // Value is 2, range is 1-10.
     * // [  ███     ]
     * @example
     * // Value is 10, range is 1-10.
     * // [     █████]
     */
    BarSubType[BarSubType["DoubleRectangle"] = 1] = "DoubleRectangle";
    /**
     * Trapezoid bar, represented as a right-angle triangle; the bar fills from left to right, determined by the {@link Bar.value}, similar to a volume meter.
     */
    BarSubType[BarSubType["Trapezoid"] = 2] = "Trapezoid";
    /**
     * Trapezoid bar, represented by two right-angle triangles; the bar fills outwards from the centre of the bar, determined by the {@link Bar.value}. See {@link BarSubType.DoubleRectangle}.
     */
    BarSubType[BarSubType["DoubleTrapezoid"] = 3] = "DoubleTrapezoid";
    /**
     * Rounded rectangle bar; the bar fills from left to right, determined by the {@link Bar.value}, similar to a standard progress bar.
     */
    BarSubType[BarSubType["Groove"] = 4] = "Groove";
})(BarSubType || (BarSubType = {}));

function getDefaultExportFromCjs (x) {
	return x && x.__esModule && Object.prototype.hasOwnProperty.call(x, 'default') ? x['default'] : x;
}

var bufferUtil = {exports: {}};

var constants;
var hasRequiredConstants;

function requireConstants () {
	if (hasRequiredConstants) return constants;
	hasRequiredConstants = 1;

	const BINARY_TYPES = ['nodebuffer', 'arraybuffer', 'fragments'];
	const hasBlob = typeof Blob !== 'undefined';

	if (hasBlob) BINARY_TYPES.push('blob');

	constants = {
	  BINARY_TYPES,
	  CLOSE_TIMEOUT: 30000,
	  EMPTY_BUFFER: Buffer.alloc(0),
	  GUID: '258EAFA5-E914-47DA-95CA-C5AB0DC85B11',
	  hasBlob,
	  kForOnEventAttribute: Symbol('kIsForOnEventAttribute'),
	  kListener: Symbol('kListener'),
	  kStatusCode: Symbol('status-code'),
	  kWebSocket: Symbol('websocket'),
	  NOOP: () => {}
	};
	return constants;
}

var hasRequiredBufferUtil;

function requireBufferUtil () {
	if (hasRequiredBufferUtil) return bufferUtil.exports;
	hasRequiredBufferUtil = 1;

	const { websocketMask, websocketUnmask } = require$$0;

	const { EMPTY_BUFFER } = requireConstants();

	const FastBuffer = Buffer[Symbol.species];

	/**
	 * Merges an array of buffers into a new buffer.
	 *
	 * @param {Buffer[]} list The array of buffers to concat
	 * @param {Number} totalLength The total length of buffers in the list
	 * @return {Buffer} The resulting buffer
	 * @public
	 */
	function concat(list, totalLength) {
	  if (list.length === 0) return EMPTY_BUFFER;
	  if (list.length === 1) return list[0];

	  const target = Buffer.allocUnsafe(totalLength);
	  let offset = 0;

	  for (let i = 0; i < list.length; i++) {
	    const buf = list[i];
	    target.set(buf, offset);
	    offset += buf.length;
	  }

	  if (offset < totalLength) {
	    return new FastBuffer(target.buffer, target.byteOffset, offset);
	  }

	  return target;
	}

	/**
	 * Masks a buffer using the given mask.
	 *
	 * @param {Buffer} source The buffer to mask
	 * @param {Buffer} mask The mask to use
	 * @param {Buffer} output The buffer where to store the result
	 * @param {Number} offset The offset at which to start writing
	 * @param {Number} length The number of bytes to mask.
	 * @public
	 */
	function _mask(source, mask, output, offset, length) {
	  for (let i = 0; i < length; i++) {
	    output[offset + i] = source[i] ^ mask[i & 3];
	  }
	}

	/**
	 * Unmasks a buffer using the given mask.
	 *
	 * @param {Buffer} buffer The buffer to unmask
	 * @param {Buffer} mask The mask to use
	 * @public
	 */
	function _unmask(buffer, mask) {
	  for (let i = 0; i < buffer.length; i++) {
	    buffer[i] ^= mask[i & 3];
	  }
	}

	/**
	 * Converts a buffer to an `ArrayBuffer`.
	 *
	 * @param {Buffer} buf The buffer to convert
	 * @return {ArrayBuffer} Converted buffer
	 * @public
	 */
	function toArrayBuffer(buf) {
	  if (buf.length === buf.buffer.byteLength) {
	    return buf.buffer;
	  }

	  return buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.length);
	}

	/**
	 * Converts `data` to a `Buffer`.
	 *
	 * @param {*} data The data to convert
	 * @return {Buffer} The buffer
	 * @throws {TypeError}
	 * @public
	 */
	function toBuffer(data) {
	  toBuffer.readOnly = true;

	  if (Buffer.isBuffer(data)) return data;

	  let buf;

	  if (data instanceof ArrayBuffer) {
	    buf = new FastBuffer(data);
	  } else if (ArrayBuffer.isView(data)) {
	    buf = new FastBuffer(data.buffer, data.byteOffset, data.byteLength);
	  } else {
	    buf = Buffer.from(data);
	    toBuffer.readOnly = false;
	  }

	  return buf;
	}

	bufferUtil.exports = {
	  concat,
	  mask: _mask,
	  toArrayBuffer,
	  toBuffer,
	  unmask: _unmask
	};

	if (websocketMask) {
	  bufferUtil.exports.mask = function (source, mask, output, offset, length) {
	    if (length < 24) _mask(source, mask, output, offset, length);
	    else websocketMask(source, mask, output, offset, length);
	  };

	  bufferUtil.exports.unmask = function (buffer, mask) {
	    if (buffer.length < 24) _unmask(buffer, mask);
	    else websocketUnmask(buffer, mask);
	  };
	} /* istanbul ignore else  */ else if (!process.env.WS_NO_BUFFER_UTIL) {
	  try {
	    const bufferUtil$1 = require('bufferutil');

	    bufferUtil.exports.mask = function (source, mask, output, offset, length) {
	      if (length < 48) _mask(source, mask, output, offset, length);
	      else bufferUtil$1.mask(source, mask, output, offset, length);
	    };

	    bufferUtil.exports.unmask = function (buffer, mask) {
	      if (buffer.length < 32) _unmask(buffer, mask);
	      else bufferUtil$1.unmask(buffer, mask);
	    };
	  } catch (e) {
	    // Continue regardless of the error.
	  }
	}
	return bufferUtil.exports;
}

var limiter;
var hasRequiredLimiter;

function requireLimiter () {
	if (hasRequiredLimiter) return limiter;
	hasRequiredLimiter = 1;

	const kDone = Symbol('kDone');
	const kRun = Symbol('kRun');

	/**
	 * A very simple job queue with adjustable concurrency. Adapted from
	 * https://github.com/STRML/async-limiter
	 */
	class Limiter {
	  /**
	   * Creates a new `Limiter`.
	   *
	   * @param {Number} [concurrency=Infinity] The maximum number of jobs allowed
	   *     to run concurrently
	   */
	  constructor(concurrency) {
	    this[kDone] = () => {
	      this.pending--;
	      this[kRun]();
	    };
	    this.concurrency = concurrency || Infinity;
	    this.jobs = [];
	    this.pending = 0;
	  }

	  /**
	   * Adds a job to the queue.
	   *
	   * @param {Function} job The job to run
	   * @public
	   */
	  add(job) {
	    this.jobs.push(job);
	    this[kRun]();
	  }

	  /**
	   * Removes a job from the queue and runs it if possible.
	   *
	   * @private
	   */
	  [kRun]() {
	    if (this.pending === this.concurrency) return;

	    if (this.jobs.length) {
	      const job = this.jobs.shift();

	      this.pending++;
	      job(this[kDone]);
	    }
	  }
	}

	limiter = Limiter;
	return limiter;
}

var permessageDeflate;
var hasRequiredPermessageDeflate;

function requirePermessageDeflate () {
	if (hasRequiredPermessageDeflate) return permessageDeflate;
	hasRequiredPermessageDeflate = 1;

	const zlib = require$$0$1;

	const bufferUtil = requireBufferUtil();
	const Limiter = requireLimiter();
	const { kStatusCode } = requireConstants();

	const FastBuffer = Buffer[Symbol.species];
	const TRAILER = Buffer.from([0x00, 0x00, 0xff, 0xff]);
	const kPerMessageDeflate = Symbol('permessage-deflate');
	const kTotalLength = Symbol('total-length');
	const kCallback = Symbol('callback');
	const kBuffers = Symbol('buffers');
	const kError = Symbol('error');

	//
	// We limit zlib concurrency, which prevents severe memory fragmentation
	// as documented in https://github.com/nodejs/node/issues/8871#issuecomment-250915913
	// and https://github.com/websockets/ws/issues/1202
	//
	// Intentionally global; it's the global thread pool that's an issue.
	//
	let zlibLimiter;

	/**
	 * permessage-deflate implementation.
	 */
	class PerMessageDeflate {
	  /**
	   * Creates a PerMessageDeflate instance.
	   *
	   * @param {Object} [options] Configuration options
	   * @param {(Boolean|Number)} [options.clientMaxWindowBits] Advertise support
	   *     for, or request, a custom client window size
	   * @param {Boolean} [options.clientNoContextTakeover=false] Advertise/
	   *     acknowledge disabling of client context takeover
	   * @param {Number} [options.concurrencyLimit=10] The number of concurrent
	   *     calls to zlib
	   * @param {Boolean} [options.isServer=false] Create the instance in either
	   *     server or client mode
	   * @param {Number} [options.maxPayload=0] The maximum allowed message length
	   * @param {(Boolean|Number)} [options.serverMaxWindowBits] Request/confirm the
	   *     use of a custom server window size
	   * @param {Boolean} [options.serverNoContextTakeover=false] Request/accept
	   *     disabling of server context takeover
	   * @param {Number} [options.threshold=1024] Size (in bytes) below which
	   *     messages should not be compressed if context takeover is disabled
	   * @param {Object} [options.zlibDeflateOptions] Options to pass to zlib on
	   *     deflate
	   * @param {Object} [options.zlibInflateOptions] Options to pass to zlib on
	   *     inflate
	   */
	  constructor(options) {
	    this._options = options || {};
	    this._threshold =
	      this._options.threshold !== undefined ? this._options.threshold : 1024;
	    this._maxPayload = this._options.maxPayload | 0;
	    this._isServer = !!this._options.isServer;
	    this._deflate = null;
	    this._inflate = null;

	    this.params = null;

	    if (!zlibLimiter) {
	      const concurrency =
	        this._options.concurrencyLimit !== undefined
	          ? this._options.concurrencyLimit
	          : 10;
	      zlibLimiter = new Limiter(concurrency);
	    }
	  }

	  /**
	   * @type {String}
	   */
	  static get extensionName() {
	    return 'permessage-deflate';
	  }

	  /**
	   * Create an extension negotiation offer.
	   *
	   * @return {Object} Extension parameters
	   * @public
	   */
	  offer() {
	    const params = {};

	    if (this._options.serverNoContextTakeover) {
	      params.server_no_context_takeover = true;
	    }
	    if (this._options.clientNoContextTakeover) {
	      params.client_no_context_takeover = true;
	    }
	    if (this._options.serverMaxWindowBits) {
	      params.server_max_window_bits = this._options.serverMaxWindowBits;
	    }
	    if (this._options.clientMaxWindowBits) {
	      params.client_max_window_bits = this._options.clientMaxWindowBits;
	    } else if (this._options.clientMaxWindowBits == null) {
	      params.client_max_window_bits = true;
	    }

	    return params;
	  }

	  /**
	   * Accept an extension negotiation offer/response.
	   *
	   * @param {Array} configurations The extension negotiation offers/reponse
	   * @return {Object} Accepted configuration
	   * @public
	   */
	  accept(configurations) {
	    configurations = this.normalizeParams(configurations);

	    this.params = this._isServer
	      ? this.acceptAsServer(configurations)
	      : this.acceptAsClient(configurations);

	    return this.params;
	  }

	  /**
	   * Releases all resources used by the extension.
	   *
	   * @public
	   */
	  cleanup() {
	    if (this._inflate) {
	      this._inflate.close();
	      this._inflate = null;
	    }

	    if (this._deflate) {
	      const callback = this._deflate[kCallback];

	      this._deflate.close();
	      this._deflate = null;

	      if (callback) {
	        callback(
	          new Error(
	            'The deflate stream was closed while data was being processed'
	          )
	        );
	      }
	    }
	  }

	  /**
	   *  Accept an extension negotiation offer.
	   *
	   * @param {Array} offers The extension negotiation offers
	   * @return {Object} Accepted configuration
	   * @private
	   */
	  acceptAsServer(offers) {
	    const opts = this._options;
	    const accepted = offers.find((params) => {
	      if (
	        (opts.serverNoContextTakeover === false &&
	          params.server_no_context_takeover) ||
	        (params.server_max_window_bits &&
	          (opts.serverMaxWindowBits === false ||
	            (typeof opts.serverMaxWindowBits === 'number' &&
	              opts.serverMaxWindowBits > params.server_max_window_bits))) ||
	        (typeof opts.clientMaxWindowBits === 'number' &&
	          (typeof params.client_max_window_bits === 'number'
	            ? opts.clientMaxWindowBits > params.client_max_window_bits
	            : !params.client_max_window_bits))
	      ) {
	        return false;
	      }

	      return true;
	    });

	    if (!accepted) {
	      throw new Error('None of the extension offers can be accepted');
	    }

	    if (opts.serverNoContextTakeover) {
	      accepted.server_no_context_takeover = true;
	    }
	    if (opts.clientNoContextTakeover) {
	      accepted.client_no_context_takeover = true;
	    }
	    if (typeof opts.serverMaxWindowBits === 'number') {
	      accepted.server_max_window_bits = opts.serverMaxWindowBits;
	    }
	    if (typeof opts.clientMaxWindowBits === 'number') {
	      accepted.client_max_window_bits = opts.clientMaxWindowBits;
	    } else if (
	      accepted.client_max_window_bits === true ||
	      opts.clientMaxWindowBits === false
	    ) {
	      delete accepted.client_max_window_bits;
	    }

	    return accepted;
	  }

	  /**
	   * Accept the extension negotiation response.
	   *
	   * @param {Array} response The extension negotiation response
	   * @return {Object} Accepted configuration
	   * @private
	   */
	  acceptAsClient(response) {
	    const params = response[0];

	    if (
	      this._options.clientNoContextTakeover === false &&
	      params.client_no_context_takeover
	    ) {
	      throw new Error('Unexpected parameter "client_no_context_takeover"');
	    }

	    if (!params.client_max_window_bits) {
	      if (typeof this._options.clientMaxWindowBits === 'number') {
	        params.client_max_window_bits = this._options.clientMaxWindowBits;
	      }
	    } else if (
	      this._options.clientMaxWindowBits === false ||
	      (typeof this._options.clientMaxWindowBits === 'number' &&
	        params.client_max_window_bits > this._options.clientMaxWindowBits)
	    ) {
	      throw new Error(
	        'Unexpected or invalid parameter "client_max_window_bits"'
	      );
	    }

	    return params;
	  }

	  /**
	   * Normalize parameters.
	   *
	   * @param {Array} configurations The extension negotiation offers/reponse
	   * @return {Array} The offers/response with normalized parameters
	   * @private
	   */
	  normalizeParams(configurations) {
	    configurations.forEach((params) => {
	      Object.keys(params).forEach((key) => {
	        let value = params[key];

	        if (value.length > 1) {
	          throw new Error(`Parameter "${key}" must have only a single value`);
	        }

	        value = value[0];

	        if (key === 'client_max_window_bits') {
	          if (value !== true) {
	            const num = +value;
	            if (!Number.isInteger(num) || num < 8 || num > 15) {
	              throw new TypeError(
	                `Invalid value for parameter "${key}": ${value}`
	              );
	            }
	            value = num;
	          } else if (!this._isServer) {
	            throw new TypeError(
	              `Invalid value for parameter "${key}": ${value}`
	            );
	          }
	        } else if (key === 'server_max_window_bits') {
	          const num = +value;
	          if (!Number.isInteger(num) || num < 8 || num > 15) {
	            throw new TypeError(
	              `Invalid value for parameter "${key}": ${value}`
	            );
	          }
	          value = num;
	        } else if (
	          key === 'client_no_context_takeover' ||
	          key === 'server_no_context_takeover'
	        ) {
	          if (value !== true) {
	            throw new TypeError(
	              `Invalid value for parameter "${key}": ${value}`
	            );
	          }
	        } else {
	          throw new Error(`Unknown parameter "${key}"`);
	        }

	        params[key] = value;
	      });
	    });

	    return configurations;
	  }

	  /**
	   * Decompress data. Concurrency limited.
	   *
	   * @param {Buffer} data Compressed data
	   * @param {Boolean} fin Specifies whether or not this is the last fragment
	   * @param {Function} callback Callback
	   * @public
	   */
	  decompress(data, fin, callback) {
	    zlibLimiter.add((done) => {
	      this._decompress(data, fin, (err, result) => {
	        done();
	        callback(err, result);
	      });
	    });
	  }

	  /**
	   * Compress data. Concurrency limited.
	   *
	   * @param {(Buffer|String)} data Data to compress
	   * @param {Boolean} fin Specifies whether or not this is the last fragment
	   * @param {Function} callback Callback
	   * @public
	   */
	  compress(data, fin, callback) {
	    zlibLimiter.add((done) => {
	      this._compress(data, fin, (err, result) => {
	        done();
	        callback(err, result);
	      });
	    });
	  }

	  /**
	   * Decompress data.
	   *
	   * @param {Buffer} data Compressed data
	   * @param {Boolean} fin Specifies whether or not this is the last fragment
	   * @param {Function} callback Callback
	   * @private
	   */
	  _decompress(data, fin, callback) {
	    const endpoint = this._isServer ? 'client' : 'server';

	    if (!this._inflate) {
	      const key = `${endpoint}_max_window_bits`;
	      const windowBits =
	        typeof this.params[key] !== 'number'
	          ? zlib.Z_DEFAULT_WINDOWBITS
	          : this.params[key];

	      this._inflate = zlib.createInflateRaw({
	        ...this._options.zlibInflateOptions,
	        windowBits
	      });
	      this._inflate[kPerMessageDeflate] = this;
	      this._inflate[kTotalLength] = 0;
	      this._inflate[kBuffers] = [];
	      this._inflate.on('error', inflateOnError);
	      this._inflate.on('data', inflateOnData);
	    }

	    this._inflate[kCallback] = callback;

	    this._inflate.write(data);
	    if (fin) this._inflate.write(TRAILER);

	    this._inflate.flush(() => {
	      const err = this._inflate[kError];

	      if (err) {
	        this._inflate.close();
	        this._inflate = null;
	        callback(err);
	        return;
	      }

	      const data = bufferUtil.concat(
	        this._inflate[kBuffers],
	        this._inflate[kTotalLength]
	      );

	      if (this._inflate._readableState.endEmitted) {
	        this._inflate.close();
	        this._inflate = null;
	      } else {
	        this._inflate[kTotalLength] = 0;
	        this._inflate[kBuffers] = [];

	        if (fin && this.params[`${endpoint}_no_context_takeover`]) {
	          this._inflate.reset();
	        }
	      }

	      callback(null, data);
	    });
	  }

	  /**
	   * Compress data.
	   *
	   * @param {(Buffer|String)} data Data to compress
	   * @param {Boolean} fin Specifies whether or not this is the last fragment
	   * @param {Function} callback Callback
	   * @private
	   */
	  _compress(data, fin, callback) {
	    const endpoint = this._isServer ? 'server' : 'client';

	    if (!this._deflate) {
	      const key = `${endpoint}_max_window_bits`;
	      const windowBits =
	        typeof this.params[key] !== 'number'
	          ? zlib.Z_DEFAULT_WINDOWBITS
	          : this.params[key];

	      this._deflate = zlib.createDeflateRaw({
	        ...this._options.zlibDeflateOptions,
	        windowBits
	      });

	      this._deflate[kTotalLength] = 0;
	      this._deflate[kBuffers] = [];

	      this._deflate.on('data', deflateOnData);
	    }

	    this._deflate[kCallback] = callback;

	    this._deflate.write(data);
	    this._deflate.flush(zlib.Z_SYNC_FLUSH, () => {
	      if (!this._deflate) {
	        //
	        // The deflate stream was closed while data was being processed.
	        //
	        return;
	      }

	      let data = bufferUtil.concat(
	        this._deflate[kBuffers],
	        this._deflate[kTotalLength]
	      );

	      if (fin) {
	        data = new FastBuffer(data.buffer, data.byteOffset, data.length - 4);
	      }

	      //
	      // Ensure that the callback will not be called again in
	      // `PerMessageDeflate#cleanup()`.
	      //
	      this._deflate[kCallback] = null;

	      this._deflate[kTotalLength] = 0;
	      this._deflate[kBuffers] = [];

	      if (fin && this.params[`${endpoint}_no_context_takeover`]) {
	        this._deflate.reset();
	      }

	      callback(null, data);
	    });
	  }
	}

	permessageDeflate = PerMessageDeflate;

	/**
	 * The listener of the `zlib.DeflateRaw` stream `'data'` event.
	 *
	 * @param {Buffer} chunk A chunk of data
	 * @private
	 */
	function deflateOnData(chunk) {
	  this[kBuffers].push(chunk);
	  this[kTotalLength] += chunk.length;
	}

	/**
	 * The listener of the `zlib.InflateRaw` stream `'data'` event.
	 *
	 * @param {Buffer} chunk A chunk of data
	 * @private
	 */
	function inflateOnData(chunk) {
	  this[kTotalLength] += chunk.length;

	  if (
	    this[kPerMessageDeflate]._maxPayload < 1 ||
	    this[kTotalLength] <= this[kPerMessageDeflate]._maxPayload
	  ) {
	    this[kBuffers].push(chunk);
	    return;
	  }

	  this[kError] = new RangeError('Max payload size exceeded');
	  this[kError].code = 'WS_ERR_UNSUPPORTED_MESSAGE_LENGTH';
	  this[kError][kStatusCode] = 1009;
	  this.removeListener('data', inflateOnData);

	  //
	  // The choice to employ `zlib.reset()` over `zlib.close()` is dictated by the
	  // fact that in Node.js versions prior to 13.10.0, the callback for
	  // `zlib.flush()` is not called if `zlib.close()` is used. Utilizing
	  // `zlib.reset()` ensures that either the callback is invoked or an error is
	  // emitted.
	  //
	  this.reset();
	}

	/**
	 * The listener of the `zlib.InflateRaw` stream `'error'` event.
	 *
	 * @param {Error} err The emitted error
	 * @private
	 */
	function inflateOnError(err) {
	  //
	  // There is no need to call `Zlib#close()` as the handle is automatically
	  // closed when an error is emitted.
	  //
	  this[kPerMessageDeflate]._inflate = null;

	  if (this[kError]) {
	    this[kCallback](this[kError]);
	    return;
	  }

	  err[kStatusCode] = 1007;
	  this[kCallback](err);
	}
	return permessageDeflate;
}

var validation = {exports: {}};

var hasRequiredValidation;

function requireValidation () {
	if (hasRequiredValidation) return validation.exports;
	hasRequiredValidation = 1;

	const { isUtf8 } = require$$0$2;

	const { hasBlob } = requireConstants();

	//
	// Allowed token characters:
	//
	// '!', '#', '$', '%', '&', ''', '*', '+', '-',
	// '.', 0-9, A-Z, '^', '_', '`', a-z, '|', '~'
	//
	// tokenChars[32] === 0 // ' '
	// tokenChars[33] === 1 // '!'
	// tokenChars[34] === 0 // '"'
	// ...
	//
	// prettier-ignore
	const tokenChars = [
	  0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, // 0 - 15
	  0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, // 16 - 31
	  0, 1, 0, 1, 1, 1, 1, 1, 0, 0, 1, 1, 0, 1, 1, 0, // 32 - 47
	  1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 0, 0, 0, 0, 0, 0, // 48 - 63
	  0, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, // 64 - 79
	  1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 0, 0, 0, 1, 1, // 80 - 95
	  1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, // 96 - 111
	  1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 0, 1, 0, 1, 0 // 112 - 127
	];

	/**
	 * Checks if a status code is allowed in a close frame.
	 *
	 * @param {Number} code The status code
	 * @return {Boolean} `true` if the status code is valid, else `false`
	 * @public
	 */
	function isValidStatusCode(code) {
	  return (
	    (code >= 1000 &&
	      code <= 1014 &&
	      code !== 1004 &&
	      code !== 1005 &&
	      code !== 1006) ||
	    (code >= 3000 && code <= 4999)
	  );
	}

	/**
	 * Checks if a given buffer contains only correct UTF-8.
	 * Ported from https://www.cl.cam.ac.uk/%7Emgk25/ucs/utf8_check.c by
	 * Markus Kuhn.
	 *
	 * @param {Buffer} buf The buffer to check
	 * @return {Boolean} `true` if `buf` contains only correct UTF-8, else `false`
	 * @public
	 */
	function _isValidUTF8(buf) {
	  const len = buf.length;
	  let i = 0;

	  while (i < len) {
	    if ((buf[i] & 0x80) === 0) {
	      // 0xxxxxxx
	      i++;
	    } else if ((buf[i] & 0xe0) === 0xc0) {
	      // 110xxxxx 10xxxxxx
	      if (
	        i + 1 === len ||
	        (buf[i + 1] & 0xc0) !== 0x80 ||
	        (buf[i] & 0xfe) === 0xc0 // Overlong
	      ) {
	        return false;
	      }

	      i += 2;
	    } else if ((buf[i] & 0xf0) === 0xe0) {
	      // 1110xxxx 10xxxxxx 10xxxxxx
	      if (
	        i + 2 >= len ||
	        (buf[i + 1] & 0xc0) !== 0x80 ||
	        (buf[i + 2] & 0xc0) !== 0x80 ||
	        (buf[i] === 0xe0 && (buf[i + 1] & 0xe0) === 0x80) || // Overlong
	        (buf[i] === 0xed && (buf[i + 1] & 0xe0) === 0xa0) // Surrogate (U+D800 - U+DFFF)
	      ) {
	        return false;
	      }

	      i += 3;
	    } else if ((buf[i] & 0xf8) === 0xf0) {
	      // 11110xxx 10xxxxxx 10xxxxxx 10xxxxxx
	      if (
	        i + 3 >= len ||
	        (buf[i + 1] & 0xc0) !== 0x80 ||
	        (buf[i + 2] & 0xc0) !== 0x80 ||
	        (buf[i + 3] & 0xc0) !== 0x80 ||
	        (buf[i] === 0xf0 && (buf[i + 1] & 0xf0) === 0x80) || // Overlong
	        (buf[i] === 0xf4 && buf[i + 1] > 0x8f) ||
	        buf[i] > 0xf4 // > U+10FFFF
	      ) {
	        return false;
	      }

	      i += 4;
	    } else {
	      return false;
	    }
	  }

	  return true;
	}

	/**
	 * Determines whether a value is a `Blob`.
	 *
	 * @param {*} value The value to be tested
	 * @return {Boolean} `true` if `value` is a `Blob`, else `false`
	 * @private
	 */
	function isBlob(value) {
	  return (
	    hasBlob &&
	    typeof value === 'object' &&
	    typeof value.arrayBuffer === 'function' &&
	    typeof value.type === 'string' &&
	    typeof value.stream === 'function' &&
	    (value[Symbol.toStringTag] === 'Blob' ||
	      value[Symbol.toStringTag] === 'File')
	  );
	}

	validation.exports = {
	  isBlob,
	  isValidStatusCode,
	  isValidUTF8: _isValidUTF8,
	  tokenChars
	};

	if (isUtf8) {
	  validation.exports.isValidUTF8 = function (buf) {
	    return buf.length < 24 ? _isValidUTF8(buf) : isUtf8(buf);
	  };
	} /* istanbul ignore else  */ else if (!process.env.WS_NO_UTF_8_VALIDATE) {
	  try {
	    const isValidUTF8 = require('utf-8-validate');

	    validation.exports.isValidUTF8 = function (buf) {
	      return buf.length < 32 ? _isValidUTF8(buf) : isValidUTF8(buf);
	    };
	  } catch (e) {
	    // Continue regardless of the error.
	  }
	}
	return validation.exports;
}

var receiver;
var hasRequiredReceiver;

function requireReceiver () {
	if (hasRequiredReceiver) return receiver;
	hasRequiredReceiver = 1;

	const { Writable } = require$$0$3;

	const PerMessageDeflate = requirePermessageDeflate();
	const {
	  BINARY_TYPES,
	  EMPTY_BUFFER,
	  kStatusCode,
	  kWebSocket
	} = requireConstants();
	const { concat, toArrayBuffer, unmask } = requireBufferUtil();
	const { isValidStatusCode, isValidUTF8 } = requireValidation();

	const FastBuffer = Buffer[Symbol.species];

	const GET_INFO = 0;
	const GET_PAYLOAD_LENGTH_16 = 1;
	const GET_PAYLOAD_LENGTH_64 = 2;
	const GET_MASK = 3;
	const GET_DATA = 4;
	const INFLATING = 5;
	const DEFER_EVENT = 6;

	/**
	 * HyBi Receiver implementation.
	 *
	 * @extends Writable
	 */
	class Receiver extends Writable {
	  /**
	   * Creates a Receiver instance.
	   *
	   * @param {Object} [options] Options object
	   * @param {Boolean} [options.allowSynchronousEvents=true] Specifies whether
	   *     any of the `'message'`, `'ping'`, and `'pong'` events can be emitted
	   *     multiple times in the same tick
	   * @param {String} [options.binaryType=nodebuffer] The type for binary data
	   * @param {Object} [options.extensions] An object containing the negotiated
	   *     extensions
	   * @param {Boolean} [options.isServer=false] Specifies whether to operate in
	   *     client or server mode
	   * @param {Number} [options.maxBufferedChunks=0] The maximum number of
	   *     buffered data chunks
	   * @param {Number} [options.maxFragments=0] The maximum number of message
	   *     fragments
	   * @param {Number} [options.maxPayload=0] The maximum allowed message length
	   * @param {Boolean} [options.skipUTF8Validation=false] Specifies whether or
	   *     not to skip UTF-8 validation for text and close messages
	   */
	  constructor(options = {}) {
	    super();

	    this._allowSynchronousEvents =
	      options.allowSynchronousEvents !== undefined
	        ? options.allowSynchronousEvents
	        : true;
	    this._binaryType = options.binaryType || BINARY_TYPES[0];
	    this._extensions = options.extensions || {};
	    this._isServer = !!options.isServer;
	    this._maxBufferedChunks = options.maxBufferedChunks | 0;
	    this._maxFragments = options.maxFragments | 0;
	    this._maxPayload = options.maxPayload | 0;
	    this._skipUTF8Validation = !!options.skipUTF8Validation;
	    this[kWebSocket] = undefined;

	    this._bufferedBytes = 0;
	    this._buffers = [];

	    this._compressed = false;
	    this._payloadLength = 0;
	    this._mask = undefined;
	    this._fragmented = 0;
	    this._masked = false;
	    this._fin = false;
	    this._opcode = 0;

	    this._totalPayloadLength = 0;
	    this._messageLength = 0;
	    this._numFragments = 0;
	    this._fragments = [];

	    this._errored = false;
	    this._loop = false;
	    this._state = GET_INFO;
	  }

	  /**
	   * Implements `Writable.prototype._write()`.
	   *
	   * @param {Buffer} chunk The chunk of data to write
	   * @param {String} encoding The character encoding of `chunk`
	   * @param {Function} cb Callback
	   * @private
	   */
	  _write(chunk, encoding, cb) {
	    if (this._opcode === 0x08 && this._state == GET_INFO) return cb();

	    if (
	      this._maxBufferedChunks > 0 &&
	      this._buffers.length >= this._maxBufferedChunks
	    ) {
	      cb(
	        this.createError(
	          RangeError,
	          'Too many buffered chunks',
	          false,
	          1008,
	          'WS_ERR_TOO_MANY_BUFFERED_PARTS'
	        )
	      );
	      return;
	    }

	    this._bufferedBytes += chunk.length;
	    this._buffers.push(chunk);
	    this.startLoop(cb);
	  }

	  /**
	   * Consumes `n` bytes from the buffered data.
	   *
	   * @param {Number} n The number of bytes to consume
	   * @return {Buffer} The consumed bytes
	   * @private
	   */
	  consume(n) {
	    this._bufferedBytes -= n;

	    if (n === this._buffers[0].length) return this._buffers.shift();

	    if (n < this._buffers[0].length) {
	      const buf = this._buffers[0];
	      this._buffers[0] = new FastBuffer(
	        buf.buffer,
	        buf.byteOffset + n,
	        buf.length - n
	      );

	      return new FastBuffer(buf.buffer, buf.byteOffset, n);
	    }

	    const dst = Buffer.allocUnsafe(n);

	    do {
	      const buf = this._buffers[0];
	      const offset = dst.length - n;

	      if (n >= buf.length) {
	        dst.set(this._buffers.shift(), offset);
	      } else {
	        dst.set(new Uint8Array(buf.buffer, buf.byteOffset, n), offset);
	        this._buffers[0] = new FastBuffer(
	          buf.buffer,
	          buf.byteOffset + n,
	          buf.length - n
	        );
	      }

	      n -= buf.length;
	    } while (n > 0);

	    return dst;
	  }

	  /**
	   * Starts the parsing loop.
	   *
	   * @param {Function} cb Callback
	   * @private
	   */
	  startLoop(cb) {
	    this._loop = true;

	    do {
	      switch (this._state) {
	        case GET_INFO:
	          this.getInfo(cb);
	          break;
	        case GET_PAYLOAD_LENGTH_16:
	          this.getPayloadLength16(cb);
	          break;
	        case GET_PAYLOAD_LENGTH_64:
	          this.getPayloadLength64(cb);
	          break;
	        case GET_MASK:
	          this.getMask();
	          break;
	        case GET_DATA:
	          this.getData(cb);
	          break;
	        case INFLATING:
	        case DEFER_EVENT:
	          this._loop = false;
	          return;
	      }
	    } while (this._loop);

	    if (!this._errored) cb();
	  }

	  /**
	   * Reads the first two bytes of a frame.
	   *
	   * @param {Function} cb Callback
	   * @private
	   */
	  getInfo(cb) {
	    if (this._bufferedBytes < 2) {
	      this._loop = false;
	      return;
	    }

	    const buf = this.consume(2);

	    if ((buf[0] & 0x30) !== 0x00) {
	      const error = this.createError(
	        RangeError,
	        'RSV2 and RSV3 must be clear',
	        true,
	        1002,
	        'WS_ERR_UNEXPECTED_RSV_2_3'
	      );

	      cb(error);
	      return;
	    }

	    const compressed = (buf[0] & 0x40) === 0x40;

	    if (compressed && !this._extensions[PerMessageDeflate.extensionName]) {
	      const error = this.createError(
	        RangeError,
	        'RSV1 must be clear',
	        true,
	        1002,
	        'WS_ERR_UNEXPECTED_RSV_1'
	      );

	      cb(error);
	      return;
	    }

	    this._fin = (buf[0] & 0x80) === 0x80;
	    this._opcode = buf[0] & 0x0f;
	    this._payloadLength = buf[1] & 0x7f;

	    if (this._opcode === 0x00) {
	      if (compressed) {
	        const error = this.createError(
	          RangeError,
	          'RSV1 must be clear',
	          true,
	          1002,
	          'WS_ERR_UNEXPECTED_RSV_1'
	        );

	        cb(error);
	        return;
	      }

	      if (!this._fragmented) {
	        const error = this.createError(
	          RangeError,
	          'invalid opcode 0',
	          true,
	          1002,
	          'WS_ERR_INVALID_OPCODE'
	        );

	        cb(error);
	        return;
	      }

	      this._opcode = this._fragmented;
	    } else if (this._opcode === 0x01 || this._opcode === 0x02) {
	      if (this._fragmented) {
	        const error = this.createError(
	          RangeError,
	          `invalid opcode ${this._opcode}`,
	          true,
	          1002,
	          'WS_ERR_INVALID_OPCODE'
	        );

	        cb(error);
	        return;
	      }

	      this._compressed = compressed;
	    } else if (this._opcode > 0x07 && this._opcode < 0x0b) {
	      if (!this._fin) {
	        const error = this.createError(
	          RangeError,
	          'FIN must be set',
	          true,
	          1002,
	          'WS_ERR_EXPECTED_FIN'
	        );

	        cb(error);
	        return;
	      }

	      if (compressed) {
	        const error = this.createError(
	          RangeError,
	          'RSV1 must be clear',
	          true,
	          1002,
	          'WS_ERR_UNEXPECTED_RSV_1'
	        );

	        cb(error);
	        return;
	      }

	      if (
	        this._payloadLength > 0x7d ||
	        (this._opcode === 0x08 && this._payloadLength === 1)
	      ) {
	        const error = this.createError(
	          RangeError,
	          `invalid payload length ${this._payloadLength}`,
	          true,
	          1002,
	          'WS_ERR_INVALID_CONTROL_PAYLOAD_LENGTH'
	        );

	        cb(error);
	        return;
	      }
	    } else {
	      const error = this.createError(
	        RangeError,
	        `invalid opcode ${this._opcode}`,
	        true,
	        1002,
	        'WS_ERR_INVALID_OPCODE'
	      );

	      cb(error);
	      return;
	    }

	    if (!this._fin && !this._fragmented) this._fragmented = this._opcode;
	    this._masked = (buf[1] & 0x80) === 0x80;

	    if (this._isServer) {
	      if (!this._masked) {
	        const error = this.createError(
	          RangeError,
	          'MASK must be set',
	          true,
	          1002,
	          'WS_ERR_EXPECTED_MASK'
	        );

	        cb(error);
	        return;
	      }
	    } else if (this._masked) {
	      const error = this.createError(
	        RangeError,
	        'MASK must be clear',
	        true,
	        1002,
	        'WS_ERR_UNEXPECTED_MASK'
	      );

	      cb(error);
	      return;
	    }

	    if (this._payloadLength === 126) this._state = GET_PAYLOAD_LENGTH_16;
	    else if (this._payloadLength === 127) this._state = GET_PAYLOAD_LENGTH_64;
	    else this.haveLength(cb);
	  }

	  /**
	   * Gets extended payload length (7+16).
	   *
	   * @param {Function} cb Callback
	   * @private
	   */
	  getPayloadLength16(cb) {
	    if (this._bufferedBytes < 2) {
	      this._loop = false;
	      return;
	    }

	    this._payloadLength = this.consume(2).readUInt16BE(0);
	    this.haveLength(cb);
	  }

	  /**
	   * Gets extended payload length (7+64).
	   *
	   * @param {Function} cb Callback
	   * @private
	   */
	  getPayloadLength64(cb) {
	    if (this._bufferedBytes < 8) {
	      this._loop = false;
	      return;
	    }

	    const buf = this.consume(8);
	    const num = buf.readUInt32BE(0);

	    //
	    // The maximum safe integer in JavaScript is 2^53 - 1. An error is returned
	    // if payload length is greater than this number.
	    //
	    if (num > Math.pow(2, 53 - 32) - 1) {
	      const error = this.createError(
	        RangeError,
	        'Unsupported WebSocket frame: payload length > 2^53 - 1',
	        false,
	        1009,
	        'WS_ERR_UNSUPPORTED_DATA_PAYLOAD_LENGTH'
	      );

	      cb(error);
	      return;
	    }

	    this._payloadLength = num * Math.pow(2, 32) + buf.readUInt32BE(4);
	    this.haveLength(cb);
	  }

	  /**
	   * Payload length has been read.
	   *
	   * @param {Function} cb Callback
	   * @private
	   */
	  haveLength(cb) {
	    if (this._payloadLength && this._opcode < 0x08) {
	      this._totalPayloadLength += this._payloadLength;
	      if (this._totalPayloadLength > this._maxPayload && this._maxPayload > 0) {
	        const error = this.createError(
	          RangeError,
	          'Max payload size exceeded',
	          false,
	          1009,
	          'WS_ERR_UNSUPPORTED_MESSAGE_LENGTH'
	        );

	        cb(error);
	        return;
	      }
	    }

	    if (this._masked) this._state = GET_MASK;
	    else this._state = GET_DATA;
	  }

	  /**
	   * Reads mask bytes.
	   *
	   * @private
	   */
	  getMask() {
	    if (this._bufferedBytes < 4) {
	      this._loop = false;
	      return;
	    }

	    this._mask = this.consume(4);
	    this._state = GET_DATA;
	  }

	  /**
	   * Reads data bytes.
	   *
	   * @param {Function} cb Callback
	   * @private
	   */
	  getData(cb) {
	    let data = EMPTY_BUFFER;

	    if (this._payloadLength) {
	      if (this._bufferedBytes < this._payloadLength) {
	        this._loop = false;
	        return;
	      }

	      data = this.consume(this._payloadLength);

	      if (
	        this._masked &&
	        (this._mask[0] | this._mask[1] | this._mask[2] | this._mask[3]) !== 0
	      ) {
	        unmask(data, this._mask);
	      }
	    }

	    //
	    // The mask is a view into the buffer the stream delivered, which is commonly
	    // 64 KiB, and it is not needed once the payload above has been unmasked.
	    // Leaving it set would pin that whole buffer until the next frame arrives,
	    // which on an idle connection can be indefinitely.
	    //
	    this._mask = undefined;

	    if (this._opcode > 0x07) {
	      this.controlMessage(data, cb);
	      return;
	    }

	    if (this._maxFragments > 0 && ++this._numFragments > this._maxFragments) {
	      const error = this.createError(
	        RangeError,
	        'Too many message fragments',
	        false,
	        1008,
	        'WS_ERR_TOO_MANY_BUFFERED_PARTS'
	      );

	      cb(error);
	      return;
	    }

	    if (this._compressed) {
	      this._state = INFLATING;
	      this.decompress(data, cb);
	      return;
	    }

	    if (data.length) {
	      //
	      // This message is not compressed so its length is the sum of the payload
	      // length of all fragments.
	      //
	      this._messageLength = this._totalPayloadLength;
	      this._fragments.push(data);
	    }

	    this.dataMessage(cb);
	  }

	  /**
	   * Decompresses data.
	   *
	   * @param {Buffer} data Compressed data
	   * @param {Function} cb Callback
	   * @private
	   */
	  decompress(data, cb) {
	    const perMessageDeflate = this._extensions[PerMessageDeflate.extensionName];

	    perMessageDeflate.decompress(data, this._fin, (err, buf) => {
	      if (err) return cb(err);

	      if (buf.length) {
	        this._messageLength += buf.length;
	        if (this._messageLength > this._maxPayload && this._maxPayload > 0) {
	          const error = this.createError(
	            RangeError,
	            'Max payload size exceeded',
	            false,
	            1009,
	            'WS_ERR_UNSUPPORTED_MESSAGE_LENGTH'
	          );

	          cb(error);
	          return;
	        }

	        this._fragments.push(buf);
	      }

	      this.dataMessage(cb);
	      if (this._state === GET_INFO) this.startLoop(cb);
	    });
	  }

	  /**
	   * Handles a data message.
	   *
	   * @param {Function} cb Callback
	   * @private
	   */
	  dataMessage(cb) {
	    if (!this._fin) {
	      this._state = GET_INFO;
	      return;
	    }

	    const messageLength = this._messageLength;
	    const fragments = this._fragments;

	    this._totalPayloadLength = 0;
	    this._messageLength = 0;
	    this._fragmented = 0;
	    this._numFragments = 0;
	    this._fragments = [];

	    if (this._opcode === 2) {
	      let data;

	      if (this._binaryType === 'nodebuffer') {
	        data = concat(fragments, messageLength);
	      } else if (this._binaryType === 'arraybuffer') {
	        data = toArrayBuffer(concat(fragments, messageLength));
	      } else if (this._binaryType === 'blob') {
	        data = new Blob(fragments);
	      } else {
	        data = fragments;
	      }

	      if (this._allowSynchronousEvents) {
	        this.emit('message', data, true);
	        this._state = GET_INFO;
	      } else {
	        this._state = DEFER_EVENT;
	        setImmediate(() => {
	          this.emit('message', data, true);
	          this._state = GET_INFO;
	          this.startLoop(cb);
	        });
	      }
	    } else {
	      const buf = concat(fragments, messageLength);

	      if (!this._skipUTF8Validation && !isValidUTF8(buf)) {
	        const error = this.createError(
	          Error,
	          'invalid UTF-8 sequence',
	          true,
	          1007,
	          'WS_ERR_INVALID_UTF8'
	        );

	        cb(error);
	        return;
	      }

	      if (this._state === INFLATING || this._allowSynchronousEvents) {
	        this.emit('message', buf, false);
	        this._state = GET_INFO;
	      } else {
	        this._state = DEFER_EVENT;
	        setImmediate(() => {
	          this.emit('message', buf, false);
	          this._state = GET_INFO;
	          this.startLoop(cb);
	        });
	      }
	    }
	  }

	  /**
	   * Handles a control message.
	   *
	   * @param {Buffer} data Data to handle
	   * @return {(Error|RangeError|undefined)} A possible error
	   * @private
	   */
	  controlMessage(data, cb) {
	    if (this._opcode === 0x08) {
	      if (data.length === 0) {
	        this._loop = false;
	        this.emit('conclude', 1005, EMPTY_BUFFER);
	        this.end();
	      } else {
	        const code = data.readUInt16BE(0);

	        if (!isValidStatusCode(code)) {
	          const error = this.createError(
	            RangeError,
	            `invalid status code ${code}`,
	            true,
	            1002,
	            'WS_ERR_INVALID_CLOSE_CODE'
	          );

	          cb(error);
	          return;
	        }

	        const buf = new FastBuffer(
	          data.buffer,
	          data.byteOffset + 2,
	          data.length - 2
	        );

	        if (!this._skipUTF8Validation && !isValidUTF8(buf)) {
	          const error = this.createError(
	            Error,
	            'invalid UTF-8 sequence',
	            true,
	            1007,
	            'WS_ERR_INVALID_UTF8'
	          );

	          cb(error);
	          return;
	        }

	        this._loop = false;
	        this.emit('conclude', code, buf);
	        this.end();
	      }

	      this._state = GET_INFO;
	      return;
	    }

	    if (this._allowSynchronousEvents) {
	      this.emit(this._opcode === 0x09 ? 'ping' : 'pong', data);
	      this._state = GET_INFO;
	    } else {
	      this._state = DEFER_EVENT;
	      setImmediate(() => {
	        this.emit(this._opcode === 0x09 ? 'ping' : 'pong', data);
	        this._state = GET_INFO;
	        this.startLoop(cb);
	      });
	    }
	  }

	  /**
	   * Builds an error object.
	   *
	   * @param {function(new:Error|RangeError)} ErrorCtor The error constructor
	   * @param {String} message The error message
	   * @param {Boolean} prefix Specifies whether or not to add a default prefix to
	   *     `message`
	   * @param {Number} statusCode The status code
	   * @param {String} errorCode The exposed error code
	   * @return {(Error|RangeError)} The error
	   * @private
	   */
	  createError(ErrorCtor, message, prefix, statusCode, errorCode) {
	    this._loop = false;
	    this._errored = true;

	    const err = new ErrorCtor(
	      prefix ? `Invalid WebSocket frame: ${message}` : message
	    );

	    Error.captureStackTrace(err, this.createError);
	    err.code = errorCode;
	    err[kStatusCode] = statusCode;
	    return err;
	  }
	}

	receiver = Receiver;
	return receiver;
}

/* eslint no-unused-vars: ["error", { "varsIgnorePattern": "^Duplex" }] */

var sender;
var hasRequiredSender;

function requireSender () {
	if (hasRequiredSender) return sender;
	hasRequiredSender = 1;

	const { Duplex } = require$$0$3;
	const { randomFillSync } = require$$1;
	const {
	  types: { isUint8Array }
	} = require$$2;

	const PerMessageDeflate = requirePermessageDeflate();
	const { EMPTY_BUFFER, kWebSocket, NOOP } = requireConstants();
	const { isBlob, isValidStatusCode } = requireValidation();
	const { mask: applyMask, toBuffer } = requireBufferUtil();

	const kByteLength = Symbol('kByteLength');
	const maskBuffer = Buffer.alloc(4);
	const RANDOM_POOL_SIZE = 8 * 1024;
	let randomPool;
	let randomPoolPointer = RANDOM_POOL_SIZE;

	const DEFAULT = 0;
	const DEFLATING = 1;
	const GET_BLOB_DATA = 2;

	/**
	 * HyBi Sender implementation.
	 */
	class Sender {
	  /**
	   * Creates a Sender instance.
	   *
	   * @param {Duplex} socket The connection socket
	   * @param {Object} [extensions] An object containing the negotiated extensions
	   * @param {Function} [generateMask] The function used to generate the masking
	   *     key
	   */
	  constructor(socket, extensions, generateMask) {
	    this._extensions = extensions || {};

	    if (generateMask) {
	      this._generateMask = generateMask;
	      this._maskBuffer = Buffer.alloc(4);
	    }

	    this._socket = socket;

	    this._firstFragment = true;
	    this._compress = false;

	    this._bufferedBytes = 0;
	    this._queue = [];
	    this._state = DEFAULT;
	    this.onerror = NOOP;
	    this[kWebSocket] = undefined;
	  }

	  /**
	   * Frames a piece of data according to the HyBi WebSocket protocol.
	   *
	   * @param {(Buffer|String)} data The data to frame
	   * @param {Object} options Options object
	   * @param {Boolean} [options.fin=false] Specifies whether or not to set the
	   *     FIN bit
	   * @param {Function} [options.generateMask] The function used to generate the
	   *     masking key
	   * @param {Boolean} [options.mask=false] Specifies whether or not to mask
	   *     `data`
	   * @param {Buffer} [options.maskBuffer] The buffer used to store the masking
	   *     key
	   * @param {Number} options.opcode The opcode
	   * @param {Boolean} [options.readOnly=false] Specifies whether `data` can be
	   *     modified
	   * @param {Boolean} [options.rsv1=false] Specifies whether or not to set the
	   *     RSV1 bit
	   * @return {(Buffer|String)[]} The framed data
	   * @public
	   */
	  static frame(data, options) {
	    let mask;
	    let merge = false;
	    let offset = 2;
	    let skipMasking = false;

	    if (options.mask) {
	      mask = options.maskBuffer || maskBuffer;

	      if (options.generateMask) {
	        options.generateMask(mask);
	      } else {
	        if (randomPoolPointer === RANDOM_POOL_SIZE) {
	          /* istanbul ignore else  */
	          if (randomPool === undefined) {
	            //
	            // This is lazily initialized because server-sent frames must not
	            // be masked so it may never be used.
	            //
	            randomPool = Buffer.alloc(RANDOM_POOL_SIZE);
	          }

	          randomFillSync(randomPool, 0, RANDOM_POOL_SIZE);
	          randomPoolPointer = 0;
	        }

	        mask[0] = randomPool[randomPoolPointer++];
	        mask[1] = randomPool[randomPoolPointer++];
	        mask[2] = randomPool[randomPoolPointer++];
	        mask[3] = randomPool[randomPoolPointer++];
	      }

	      skipMasking = (mask[0] | mask[1] | mask[2] | mask[3]) === 0;
	      offset = 6;
	    }

	    let dataLength;

	    if (typeof data === 'string') {
	      if (
	        (!options.mask || skipMasking) &&
	        options[kByteLength] !== undefined
	      ) {
	        dataLength = options[kByteLength];
	      } else {
	        data = Buffer.from(data);
	        dataLength = data.length;
	      }
	    } else {
	      dataLength = data.length;
	      merge = options.mask && options.readOnly && !skipMasking;
	    }

	    let payloadLength = dataLength;

	    if (dataLength >= 65536) {
	      offset += 8;
	      payloadLength = 127;
	    } else if (dataLength > 125) {
	      offset += 2;
	      payloadLength = 126;
	    }

	    const target = Buffer.allocUnsafe(merge ? dataLength + offset : offset);

	    target[0] = options.fin ? options.opcode | 0x80 : options.opcode;
	    if (options.rsv1) target[0] |= 0x40;

	    target[1] = payloadLength;

	    if (payloadLength === 126) {
	      target.writeUInt16BE(dataLength, 2);
	    } else if (payloadLength === 127) {
	      target[2] = target[3] = 0;
	      target.writeUIntBE(dataLength, 4, 6);
	    }

	    if (!options.mask) {
	      return dataLength ? [target, data] : [target];
	    }

	    target[1] |= 0x80;
	    target[offset - 4] = mask[0];
	    target[offset - 3] = mask[1];
	    target[offset - 2] = mask[2];
	    target[offset - 1] = mask[3];

	    if (!dataLength) return [target];
	    if (skipMasking) return [target, data];

	    if (merge) {
	      applyMask(data, mask, target, offset, dataLength);
	      return [target];
	    }

	    applyMask(data, mask, data, 0, dataLength);
	    return [target, data];
	  }

	  /**
	   * Sends a close message to the other peer.
	   *
	   * @param {Number} [code] The status code component of the body
	   * @param {(String|Buffer)} [data] The message component of the body
	   * @param {Boolean} [mask=false] Specifies whether or not to mask the message
	   * @param {Function} [cb] Callback
	   * @public
	   */
	  close(code, data, mask, cb) {
	    let buf;

	    if (code === undefined) {
	      buf = EMPTY_BUFFER;
	    } else if (typeof code !== 'number' || !isValidStatusCode(code)) {
	      throw new TypeError('First argument must be a valid error code number');
	    } else if (data === undefined || !data.length) {
	      buf = Buffer.allocUnsafe(2);
	      buf.writeUInt16BE(code, 0);
	    } else {
	      const length = Buffer.byteLength(data);

	      if (length > 123) {
	        throw new RangeError('The message must not be greater than 123 bytes');
	      }

	      buf = Buffer.allocUnsafe(2 + length);
	      buf.writeUInt16BE(code, 0);

	      if (typeof data === 'string') {
	        buf.write(data, 2);
	      } else if (isUint8Array(data)) {
	        buf.set(data, 2);
	      } else {
	        throw new TypeError('Second argument must be a string or a Uint8Array');
	      }
	    }

	    const options = {
	      [kByteLength]: buf.length,
	      fin: true,
	      generateMask: this._generateMask,
	      mask,
	      maskBuffer: this._maskBuffer,
	      opcode: 0x08,
	      readOnly: false,
	      rsv1: false
	    };

	    if (this._state !== DEFAULT) {
	      this.enqueue([this.dispatch, buf, false, options, cb]);
	    } else {
	      this.sendFrame(Sender.frame(buf, options), cb);
	    }
	  }

	  /**
	   * Sends a ping message to the other peer.
	   *
	   * @param {*} data The message to send
	   * @param {Boolean} [mask=false] Specifies whether or not to mask `data`
	   * @param {Function} [cb] Callback
	   * @public
	   */
	  ping(data, mask, cb) {
	    let byteLength;
	    let readOnly;

	    if (typeof data === 'string') {
	      byteLength = Buffer.byteLength(data);
	      readOnly = false;
	    } else if (isBlob(data)) {
	      byteLength = data.size;
	      readOnly = false;
	    } else {
	      data = toBuffer(data);
	      byteLength = data.length;
	      readOnly = toBuffer.readOnly;
	    }

	    if (byteLength > 125) {
	      throw new RangeError('The data size must not be greater than 125 bytes');
	    }

	    const options = {
	      [kByteLength]: byteLength,
	      fin: true,
	      generateMask: this._generateMask,
	      mask,
	      maskBuffer: this._maskBuffer,
	      opcode: 0x09,
	      readOnly,
	      rsv1: false
	    };

	    if (isBlob(data)) {
	      if (this._state !== DEFAULT) {
	        this.enqueue([this.getBlobData, data, false, options, cb]);
	      } else {
	        this.getBlobData(data, false, options, cb);
	      }
	    } else if (this._state !== DEFAULT) {
	      this.enqueue([this.dispatch, data, false, options, cb]);
	    } else {
	      this.sendFrame(Sender.frame(data, options), cb);
	    }
	  }

	  /**
	   * Sends a pong message to the other peer.
	   *
	   * @param {*} data The message to send
	   * @param {Boolean} [mask=false] Specifies whether or not to mask `data`
	   * @param {Function} [cb] Callback
	   * @public
	   */
	  pong(data, mask, cb) {
	    let byteLength;
	    let readOnly;

	    if (typeof data === 'string') {
	      byteLength = Buffer.byteLength(data);
	      readOnly = false;
	    } else if (isBlob(data)) {
	      byteLength = data.size;
	      readOnly = false;
	    } else {
	      data = toBuffer(data);
	      byteLength = data.length;
	      readOnly = toBuffer.readOnly;
	    }

	    if (byteLength > 125) {
	      throw new RangeError('The data size must not be greater than 125 bytes');
	    }

	    const options = {
	      [kByteLength]: byteLength,
	      fin: true,
	      generateMask: this._generateMask,
	      mask,
	      maskBuffer: this._maskBuffer,
	      opcode: 0x0a,
	      readOnly,
	      rsv1: false
	    };

	    if (isBlob(data)) {
	      if (this._state !== DEFAULT) {
	        this.enqueue([this.getBlobData, data, false, options, cb]);
	      } else {
	        this.getBlobData(data, false, options, cb);
	      }
	    } else if (this._state !== DEFAULT) {
	      this.enqueue([this.dispatch, data, false, options, cb]);
	    } else {
	      this.sendFrame(Sender.frame(data, options), cb);
	    }
	  }

	  /**
	   * Sends a data message to the other peer.
	   *
	   * @param {*} data The message to send
	   * @param {Object} options Options object
	   * @param {Boolean} [options.binary=false] Specifies whether `data` is binary
	   *     or text
	   * @param {Boolean} [options.compress=false] Specifies whether or not to
	   *     compress `data`
	   * @param {Boolean} [options.fin=false] Specifies whether the fragment is the
	   *     last one
	   * @param {Boolean} [options.mask=false] Specifies whether or not to mask
	   *     `data`
	   * @param {Function} [cb] Callback
	   * @public
	   */
	  send(data, options, cb) {
	    const perMessageDeflate = this._extensions[PerMessageDeflate.extensionName];
	    let opcode = options.binary ? 2 : 1;
	    let rsv1 = options.compress;

	    let byteLength;
	    let readOnly;

	    if (typeof data === 'string') {
	      byteLength = Buffer.byteLength(data);
	      readOnly = false;
	    } else if (isBlob(data)) {
	      byteLength = data.size;
	      readOnly = false;
	    } else {
	      data = toBuffer(data);
	      byteLength = data.length;
	      readOnly = toBuffer.readOnly;
	    }

	    if (this._firstFragment) {
	      this._firstFragment = false;
	      if (
	        rsv1 &&
	        perMessageDeflate &&
	        perMessageDeflate.params[
	          perMessageDeflate._isServer
	            ? 'server_no_context_takeover'
	            : 'client_no_context_takeover'
	        ]
	      ) {
	        rsv1 = byteLength >= perMessageDeflate._threshold;
	      }
	      this._compress = rsv1;
	    } else {
	      rsv1 = false;
	      opcode = 0;
	    }

	    if (options.fin) this._firstFragment = true;

	    const opts = {
	      [kByteLength]: byteLength,
	      fin: options.fin,
	      generateMask: this._generateMask,
	      mask: options.mask,
	      maskBuffer: this._maskBuffer,
	      opcode,
	      readOnly,
	      rsv1
	    };

	    if (isBlob(data)) {
	      if (this._state !== DEFAULT) {
	        this.enqueue([this.getBlobData, data, this._compress, opts, cb]);
	      } else {
	        this.getBlobData(data, this._compress, opts, cb);
	      }
	    } else if (this._state !== DEFAULT) {
	      this.enqueue([this.dispatch, data, this._compress, opts, cb]);
	    } else {
	      this.dispatch(data, this._compress, opts, cb);
	    }
	  }

	  /**
	   * Gets the contents of a blob as binary data.
	   *
	   * @param {Blob} blob The blob
	   * @param {Boolean} [compress=false] Specifies whether or not to compress
	   *     the data
	   * @param {Object} options Options object
	   * @param {Boolean} [options.fin=false] Specifies whether or not to set the
	   *     FIN bit
	   * @param {Function} [options.generateMask] The function used to generate the
	   *     masking key
	   * @param {Boolean} [options.mask=false] Specifies whether or not to mask
	   *     `data`
	   * @param {Buffer} [options.maskBuffer] The buffer used to store the masking
	   *     key
	   * @param {Number} options.opcode The opcode
	   * @param {Boolean} [options.readOnly=false] Specifies whether `data` can be
	   *     modified
	   * @param {Boolean} [options.rsv1=false] Specifies whether or not to set the
	   *     RSV1 bit
	   * @param {Function} [cb] Callback
	   * @private
	   */
	  getBlobData(blob, compress, options, cb) {
	    this._bufferedBytes += options[kByteLength];
	    this._state = GET_BLOB_DATA;

	    blob
	      .arrayBuffer()
	      .then((arrayBuffer) => {
	        if (this._socket.destroyed) {
	          const err = new Error(
	            'The socket was closed while the blob was being read'
	          );

	          //
	          // `callCallbacks` is called in the next tick to ensure that errors
	          // that might be thrown in the callbacks behave like errors thrown
	          // outside the promise chain.
	          //
	          process.nextTick(callCallbacks, this, err, cb);
	          return;
	        }

	        this._bufferedBytes -= options[kByteLength];
	        const data = toBuffer(arrayBuffer);

	        if (!compress) {
	          this._state = DEFAULT;
	          this.sendFrame(Sender.frame(data, options), cb);
	          this.dequeue();
	        } else {
	          this.dispatch(data, compress, options, cb);
	        }
	      })
	      .catch((err) => {
	        //
	        // `onError` is called in the next tick for the same reason that
	        // `callCallbacks` above is.
	        //
	        process.nextTick(onError, this, err, cb);
	      });
	  }

	  /**
	   * Dispatches a message.
	   *
	   * @param {(Buffer|String)} data The message to send
	   * @param {Boolean} [compress=false] Specifies whether or not to compress
	   *     `data`
	   * @param {Object} options Options object
	   * @param {Boolean} [options.fin=false] Specifies whether or not to set the
	   *     FIN bit
	   * @param {Function} [options.generateMask] The function used to generate the
	   *     masking key
	   * @param {Boolean} [options.mask=false] Specifies whether or not to mask
	   *     `data`
	   * @param {Buffer} [options.maskBuffer] The buffer used to store the masking
	   *     key
	   * @param {Number} options.opcode The opcode
	   * @param {Boolean} [options.readOnly=false] Specifies whether `data` can be
	   *     modified
	   * @param {Boolean} [options.rsv1=false] Specifies whether or not to set the
	   *     RSV1 bit
	   * @param {Function} [cb] Callback
	   * @private
	   */
	  dispatch(data, compress, options, cb) {
	    if (!compress) {
	      this.sendFrame(Sender.frame(data, options), cb);
	      return;
	    }

	    const perMessageDeflate = this._extensions[PerMessageDeflate.extensionName];

	    this._bufferedBytes += options[kByteLength];
	    this._state = DEFLATING;
	    perMessageDeflate.compress(data, options.fin, (_, buf) => {
	      if (this._socket.destroyed) {
	        const err = new Error(
	          'The socket was closed while data was being compressed'
	        );

	        callCallbacks(this, err, cb);
	        return;
	      }

	      this._bufferedBytes -= options[kByteLength];
	      this._state = DEFAULT;
	      options.readOnly = false;
	      this.sendFrame(Sender.frame(buf, options), cb);
	      this.dequeue();
	    });
	  }

	  /**
	   * Executes queued send operations.
	   *
	   * @private
	   */
	  dequeue() {
	    while (this._state === DEFAULT && this._queue.length) {
	      const params = this._queue.shift();

	      this._bufferedBytes -= params[3][kByteLength];
	      Reflect.apply(params[0], this, params.slice(1));
	    }
	  }

	  /**
	   * Enqueues a send operation.
	   *
	   * @param {Array} params Send operation parameters.
	   * @private
	   */
	  enqueue(params) {
	    this._bufferedBytes += params[3][kByteLength];
	    this._queue.push(params);
	  }

	  /**
	   * Sends a frame.
	   *
	   * @param {(Buffer | String)[]} list The frame to send
	   * @param {Function} [cb] Callback
	   * @private
	   */
	  sendFrame(list, cb) {
	    if (list.length === 2) {
	      this._socket.cork();
	      this._socket.write(list[0]);
	      this._socket.write(list[1], cb);
	      this._socket.uncork();
	    } else {
	      this._socket.write(list[0], cb);
	    }
	  }
	}

	sender = Sender;

	/**
	 * Calls queued callbacks with an error.
	 *
	 * @param {Sender} sender The `Sender` instance
	 * @param {Error} err The error to call the callbacks with
	 * @param {Function} [cb] The first callback
	 * @private
	 */
	function callCallbacks(sender, err, cb) {
	  if (typeof cb === 'function') cb(err);

	  for (let i = 0; i < sender._queue.length; i++) {
	    const params = sender._queue[i];
	    const callback = params[params.length - 1];

	    if (typeof callback === 'function') callback(err);
	  }
	}

	/**
	 * Handles a `Sender` error.
	 *
	 * @param {Sender} sender The `Sender` instance
	 * @param {Error} err The error
	 * @param {Function} [cb] The first pending callback
	 * @private
	 */
	function onError(sender, err, cb) {
	  callCallbacks(sender, err, cb);
	  sender.onerror(err);
	}
	return sender;
}

var eventTarget;
var hasRequiredEventTarget;

function requireEventTarget () {
	if (hasRequiredEventTarget) return eventTarget;
	hasRequiredEventTarget = 1;

	const { kForOnEventAttribute, kListener } = requireConstants();

	const kCode = Symbol('kCode');
	const kData = Symbol('kData');
	const kError = Symbol('kError');
	const kMessage = Symbol('kMessage');
	const kReason = Symbol('kReason');
	const kTarget = Symbol('kTarget');
	const kType = Symbol('kType');
	const kWasClean = Symbol('kWasClean');

	/**
	 * Class representing an event.
	 */
	class Event {
	  /**
	   * Create a new `Event`.
	   *
	   * @param {String} type The name of the event
	   * @throws {TypeError} If the `type` argument is not specified
	   */
	  constructor(type) {
	    this[kTarget] = null;
	    this[kType] = type;
	  }

	  /**
	   * @type {*}
	   */
	  get target() {
	    return this[kTarget];
	  }

	  /**
	   * @type {String}
	   */
	  get type() {
	    return this[kType];
	  }
	}

	Object.defineProperty(Event.prototype, 'target', { enumerable: true });
	Object.defineProperty(Event.prototype, 'type', { enumerable: true });

	/**
	 * Class representing a close event.
	 *
	 * @extends Event
	 */
	class CloseEvent extends Event {
	  /**
	   * Create a new `CloseEvent`.
	   *
	   * @param {String} type The name of the event
	   * @param {Object} [options] A dictionary object that allows for setting
	   *     attributes via object members of the same name
	   * @param {Number} [options.code=0] The status code explaining why the
	   *     connection was closed
	   * @param {String} [options.reason=''] A human-readable string explaining why
	   *     the connection was closed
	   * @param {Boolean} [options.wasClean=false] Indicates whether or not the
	   *     connection was cleanly closed
	   */
	  constructor(type, options = {}) {
	    super(type);

	    this[kCode] = options.code === undefined ? 0 : options.code;
	    this[kReason] = options.reason === undefined ? '' : options.reason;
	    this[kWasClean] = options.wasClean === undefined ? false : options.wasClean;
	  }

	  /**
	   * @type {Number}
	   */
	  get code() {
	    return this[kCode];
	  }

	  /**
	   * @type {String}
	   */
	  get reason() {
	    return this[kReason];
	  }

	  /**
	   * @type {Boolean}
	   */
	  get wasClean() {
	    return this[kWasClean];
	  }
	}

	Object.defineProperty(CloseEvent.prototype, 'code', { enumerable: true });
	Object.defineProperty(CloseEvent.prototype, 'reason', { enumerable: true });
	Object.defineProperty(CloseEvent.prototype, 'wasClean', { enumerable: true });

	/**
	 * Class representing an error event.
	 *
	 * @extends Event
	 */
	class ErrorEvent extends Event {
	  /**
	   * Create a new `ErrorEvent`.
	   *
	   * @param {String} type The name of the event
	   * @param {Object} [options] A dictionary object that allows for setting
	   *     attributes via object members of the same name
	   * @param {*} [options.error=null] The error that generated this event
	   * @param {String} [options.message=''] The error message
	   */
	  constructor(type, options = {}) {
	    super(type);

	    this[kError] = options.error === undefined ? null : options.error;
	    this[kMessage] = options.message === undefined ? '' : options.message;
	  }

	  /**
	   * @type {*}
	   */
	  get error() {
	    return this[kError];
	  }

	  /**
	   * @type {String}
	   */
	  get message() {
	    return this[kMessage];
	  }
	}

	Object.defineProperty(ErrorEvent.prototype, 'error', { enumerable: true });
	Object.defineProperty(ErrorEvent.prototype, 'message', { enumerable: true });

	/**
	 * Class representing a message event.
	 *
	 * @extends Event
	 */
	class MessageEvent extends Event {
	  /**
	   * Create a new `MessageEvent`.
	   *
	   * @param {String} type The name of the event
	   * @param {Object} [options] A dictionary object that allows for setting
	   *     attributes via object members of the same name
	   * @param {*} [options.data=null] The message content
	   */
	  constructor(type, options = {}) {
	    super(type);

	    this[kData] = options.data === undefined ? null : options.data;
	  }

	  /**
	   * @type {*}
	   */
	  get data() {
	    return this[kData];
	  }
	}

	Object.defineProperty(MessageEvent.prototype, 'data', { enumerable: true });

	/**
	 * This provides methods for emulating the `EventTarget` interface. It's not
	 * meant to be used directly.
	 *
	 * @mixin
	 */
	const EventTarget = {
	  /**
	   * Register an event listener.
	   *
	   * @param {String} type A string representing the event type to listen for
	   * @param {(Function|Object)} handler The listener to add
	   * @param {Object} [options] An options object specifies characteristics about
	   *     the event listener
	   * @param {Boolean} [options.once=false] A `Boolean` indicating that the
	   *     listener should be invoked at most once after being added. If `true`,
	   *     the listener would be automatically removed when invoked.
	   * @public
	   */
	  addEventListener(type, handler, options = {}) {
	    for (const listener of this.listeners(type)) {
	      if (
	        !options[kForOnEventAttribute] &&
	        listener[kListener] === handler &&
	        !listener[kForOnEventAttribute]
	      ) {
	        return;
	      }
	    }

	    let wrapper;

	    if (type === 'message') {
	      wrapper = function onMessage(data, isBinary) {
	        const event = new MessageEvent('message', {
	          data: isBinary ? data : data.toString()
	        });

	        event[kTarget] = this;
	        callListener(handler, this, event);
	      };
	    } else if (type === 'close') {
	      wrapper = function onClose(code, message) {
	        const event = new CloseEvent('close', {
	          code,
	          reason: message.toString(),
	          wasClean: this._closeFrameReceived && this._closeFrameSent
	        });

	        event[kTarget] = this;
	        callListener(handler, this, event);
	      };
	    } else if (type === 'error') {
	      wrapper = function onError(error) {
	        const event = new ErrorEvent('error', {
	          error,
	          message: error.message
	        });

	        event[kTarget] = this;
	        callListener(handler, this, event);
	      };
	    } else if (type === 'open') {
	      wrapper = function onOpen() {
	        const event = new Event('open');

	        event[kTarget] = this;
	        callListener(handler, this, event);
	      };
	    } else {
	      return;
	    }

	    wrapper[kForOnEventAttribute] = !!options[kForOnEventAttribute];
	    wrapper[kListener] = handler;

	    if (options.once) {
	      this.once(type, wrapper);
	    } else {
	      this.on(type, wrapper);
	    }
	  },

	  /**
	   * Remove an event listener.
	   *
	   * @param {String} type A string representing the event type to remove
	   * @param {(Function|Object)} handler The listener to remove
	   * @public
	   */
	  removeEventListener(type, handler) {
	    for (const listener of this.listeners(type)) {
	      if (listener[kListener] === handler && !listener[kForOnEventAttribute]) {
	        this.removeListener(type, listener);
	        break;
	      }
	    }
	  }
	};

	eventTarget = {
	  CloseEvent,
	  ErrorEvent,
	  Event,
	  EventTarget,
	  MessageEvent
	};

	/**
	 * Call an event listener
	 *
	 * @param {(Function|Object)} listener The listener to call
	 * @param {*} thisArg The value to use as `this`` when calling the listener
	 * @param {Event} event The event to pass to the listener
	 * @private
	 */
	function callListener(listener, thisArg, event) {
	  if (typeof listener === 'object' && listener.handleEvent) {
	    listener.handleEvent.call(listener, event);
	  } else {
	    listener.call(thisArg, event);
	  }
	}
	return eventTarget;
}

var extension;
var hasRequiredExtension;

function requireExtension () {
	if (hasRequiredExtension) return extension;
	hasRequiredExtension = 1;

	const { tokenChars } = requireValidation();

	/**
	 * Adds an offer to the map of extension offers or a parameter to the map of
	 * parameters.
	 *
	 * @param {Object} dest The map of extension offers or parameters
	 * @param {String} name The extension or parameter name
	 * @param {(Object|Boolean|String)} elem The extension parameters or the
	 *     parameter value
	 * @private
	 */
	function push(dest, name, elem) {
	  if (dest[name] === undefined) dest[name] = [elem];
	  else dest[name].push(elem);
	}

	/**
	 * Parses the `Sec-WebSocket-Extensions` header into an object.
	 *
	 * @param {String} header The field value of the header
	 * @return {Object} The parsed object
	 * @public
	 */
	function parse(header) {
	  const offers = Object.create(null);
	  let params = Object.create(null);
	  let mustUnescape = false;
	  let isEscaping = false;
	  let inQuotes = false;
	  let extensionName;
	  let paramName;
	  let start = -1;
	  let code = -1;
	  let end = -1;
	  let i = 0;

	  for (; i < header.length; i++) {
	    code = header.charCodeAt(i);

	    if (extensionName === undefined) {
	      if (end === -1 && tokenChars[code] === 1) {
	        if (start === -1) start = i;
	      } else if (
	        i !== 0 &&
	        (code === 0x20 /* ' ' */ || code === 0x09) /* '\t' */
	      ) {
	        if (end === -1 && start !== -1) end = i;
	      } else if (code === 0x3b /* ';' */ || code === 0x2c /* ',' */) {
	        if (start === -1) {
	          throw new SyntaxError(`Unexpected character at index ${i}`);
	        }

	        if (end === -1) end = i;
	        const name = header.slice(start, end);
	        if (code === 0x2c) {
	          push(offers, name, params);
	          params = Object.create(null);
	        } else {
	          extensionName = name;
	        }

	        start = end = -1;
	      } else {
	        throw new SyntaxError(`Unexpected character at index ${i}`);
	      }
	    } else if (paramName === undefined) {
	      if (end === -1 && tokenChars[code] === 1) {
	        if (start === -1) start = i;
	      } else if (code === 0x20 || code === 0x09) {
	        if (end === -1 && start !== -1) end = i;
	      } else if (code === 0x3b || code === 0x2c) {
	        if (start === -1) {
	          throw new SyntaxError(`Unexpected character at index ${i}`);
	        }

	        if (end === -1) end = i;
	        push(params, header.slice(start, end), true);
	        if (code === 0x2c) {
	          push(offers, extensionName, params);
	          params = Object.create(null);
	          extensionName = undefined;
	        }

	        start = end = -1;
	      } else if (code === 0x3d /* '=' */ && start !== -1 && end === -1) {
	        paramName = header.slice(start, i);
	        start = end = -1;
	      } else {
	        throw new SyntaxError(`Unexpected character at index ${i}`);
	      }
	    } else {
	      //
	      // The value of a quoted-string after unescaping must conform to the
	      // token ABNF, so only token characters are valid.
	      // Ref: https://tools.ietf.org/html/rfc6455#section-9.1
	      //
	      if (isEscaping) {
	        if (tokenChars[code] !== 1) {
	          throw new SyntaxError(`Unexpected character at index ${i}`);
	        }
	        if (start === -1) start = i;
	        else if (!mustUnescape) mustUnescape = true;
	        isEscaping = false;
	      } else if (inQuotes) {
	        if (tokenChars[code] === 1) {
	          if (start === -1) start = i;
	        } else if (code === 0x22 /* '"' */ && start !== -1) {
	          inQuotes = false;
	          end = i;
	        } else if (code === 0x5c /* '\' */) {
	          isEscaping = true;
	        } else {
	          throw new SyntaxError(`Unexpected character at index ${i}`);
	        }
	      } else if (code === 0x22 && header.charCodeAt(i - 1) === 0x3d) {
	        inQuotes = true;
	      } else if (end === -1 && tokenChars[code] === 1) {
	        if (start === -1) start = i;
	      } else if (start !== -1 && (code === 0x20 || code === 0x09)) {
	        if (end === -1) end = i;
	      } else if (code === 0x3b || code === 0x2c) {
	        if (start === -1) {
	          throw new SyntaxError(`Unexpected character at index ${i}`);
	        }

	        if (end === -1) end = i;
	        let value = header.slice(start, end);
	        if (mustUnescape) {
	          value = value.replace(/\\/g, '');
	          mustUnescape = false;
	        }
	        push(params, paramName, value);
	        if (code === 0x2c) {
	          push(offers, extensionName, params);
	          params = Object.create(null);
	          extensionName = undefined;
	        }

	        paramName = undefined;
	        start = end = -1;
	      } else {
	        throw new SyntaxError(`Unexpected character at index ${i}`);
	      }
	    }
	  }

	  if (start === -1 || inQuotes || code === 0x20 || code === 0x09) {
	    throw new SyntaxError('Unexpected end of input');
	  }

	  if (end === -1) end = i;
	  const token = header.slice(start, end);
	  if (extensionName === undefined) {
	    push(offers, token, params);
	  } else {
	    if (paramName === undefined) {
	      push(params, token, true);
	    } else if (mustUnescape) {
	      push(params, paramName, token.replace(/\\/g, ''));
	    } else {
	      push(params, paramName, token);
	    }
	    push(offers, extensionName, params);
	  }

	  return offers;
	}

	/**
	 * Builds the `Sec-WebSocket-Extensions` header field value.
	 *
	 * @param {Object} extensions The map of extensions and parameters to format
	 * @return {String} A string representing the given object
	 * @public
	 */
	function format(extensions) {
	  return Object.keys(extensions)
	    .map((extension) => {
	      let configurations = extensions[extension];
	      if (!Array.isArray(configurations)) configurations = [configurations];
	      return configurations
	        .map((params) => {
	          return [extension]
	            .concat(
	              Object.keys(params).map((k) => {
	                let values = params[k];
	                if (!Array.isArray(values)) values = [values];
	                return values
	                  .map((v) => (v === true ? k : `${k}=${v}`))
	                  .join('; ');
	              })
	            )
	            .join('; ');
	        })
	        .join(', ');
	    })
	    .join(', ');
	}

	extension = { format, parse };
	return extension;
}

/* eslint no-unused-vars: ["error", { "varsIgnorePattern": "^Duplex|Readable$", "caughtErrors": "none" }] */

var websocket;
var hasRequiredWebsocket;

function requireWebsocket () {
	if (hasRequiredWebsocket) return websocket;
	hasRequiredWebsocket = 1;

	const EventEmitter = require$$0$4;
	const https = require$$1$1;
	const http = require$$0;
	const net = require$$3;
	const querystring = require$$4;
	const tls = require$$5;
	const { randomBytes, createHash } = require$$1;
	const { Duplex, Readable } = require$$0$3;
	const { URL } = require$$8;

	const PerMessageDeflate = requirePermessageDeflate();
	const Receiver = requireReceiver();
	const Sender = requireSender();
	const { isBlob } = requireValidation();

	const {
	  BINARY_TYPES,
	  CLOSE_TIMEOUT,
	  EMPTY_BUFFER,
	  GUID,
	  kForOnEventAttribute,
	  kListener,
	  kStatusCode,
	  kWebSocket,
	  NOOP
	} = requireConstants();
	const {
	  EventTarget: { addEventListener, removeEventListener }
	} = requireEventTarget();
	const { format, parse } = requireExtension();
	const { toBuffer } = requireBufferUtil();

	const kAborted = Symbol('kAborted');
	const protocolVersions = [8, 13];
	const readyStates = ['CONNECTING', 'OPEN', 'CLOSING', 'CLOSED'];
	const subprotocolRegex = /^[!#$%&'*+\-.0-9A-Z^_`|a-z~]+$/;

	/**
	 * Class representing a WebSocket.
	 *
	 * @extends EventEmitter
	 */
	class WebSocket extends EventEmitter {
	  /**
	   * Create a new `WebSocket`.
	   *
	   * @param {(String|URL)} address The URL to which to connect
	   * @param {(String|String[])} [protocols] The subprotocols
	   * @param {Object} [options] Connection options
	   */
	  constructor(address, protocols, options) {
	    super();

	    this._binaryType = BINARY_TYPES[0];
	    this._closeCode = 1006;
	    this._closeFrameReceived = false;
	    this._closeFrameSent = false;
	    this._closeMessage = EMPTY_BUFFER;
	    this._closeTimer = null;
	    this._errorEmitted = false;
	    this._extensions = {};
	    this._paused = false;
	    this._protocol = '';
	    this._readyState = WebSocket.CONNECTING;
	    this._receiver = null;
	    this._sender = null;
	    this._socket = null;

	    if (address !== null) {
	      this._bufferedAmount = 0;
	      this._isServer = false;
	      this._redirects = 0;

	      if (protocols === undefined) {
	        if (!options || options.protocols === undefined) {
	          protocols = [];
	        } else if (Array.isArray(options.protocols)) {
	          protocols = options.protocols;
	        } else {
	          protocols = [options.protocols];
	        }
	      } else if (!Array.isArray(protocols)) {
	        if (typeof protocols === 'object' && protocols !== null) {
	          options = protocols;

	          if (options.protocols === undefined) {
	            protocols = [];
	          } else if (Array.isArray(options.protocols)) {
	            protocols = options.protocols;
	          } else {
	            protocols = [options.protocols];
	          }
	        } else {
	          protocols = [protocols];
	        }
	      }

	      options = initAsClient(this, address, protocols, options);
	    } else {
	      this._isServer = true;
	    }

	    if (options.autoPong) {
	      this._autoPong = true;
	      this._autoPongComplete = () => autoPongComplete(this);
	      this._pendingAutoPongs = 0;
	      this._maxPendingAutoPongs = options.maxPendingAutoPongs | 0;
	    }

	    this._closeTimeout = options.closeTimeout;
	  }

	  /**
	   * For historical reasons, the custom "nodebuffer" type is used by the default
	   * instead of "blob".
	   *
	   * @type {String}
	   */
	  get binaryType() {
	    return this._binaryType;
	  }

	  set binaryType(type) {
	    if (!BINARY_TYPES.includes(type)) return;

	    this._binaryType = type;

	    //
	    // Allow to change `binaryType` on the fly.
	    //
	    if (this._receiver) this._receiver._binaryType = type;
	  }

	  /**
	   * @type {Number}
	   */
	  get bufferedAmount() {
	    if (!this._socket) return this._bufferedAmount;

	    return this._socket._writableState.length + this._sender._bufferedBytes;
	  }

	  /**
	   * @type {String}
	   */
	  get extensions() {
	    return Object.keys(this._extensions).join();
	  }

	  /**
	   * @type {Boolean}
	   */
	  get isPaused() {
	    return this._paused;
	  }

	  /**
	   * @type {Function}
	   */
	  /* istanbul ignore next */
	  get onclose() {
	    return null;
	  }

	  /**
	   * @type {Function}
	   */
	  /* istanbul ignore next */
	  get onerror() {
	    return null;
	  }

	  /**
	   * @type {Function}
	   */
	  /* istanbul ignore next */
	  get onopen() {
	    return null;
	  }

	  /**
	   * @type {Function}
	   */
	  /* istanbul ignore next */
	  get onmessage() {
	    return null;
	  }

	  /**
	   * @type {String}
	   */
	  get protocol() {
	    return this._protocol;
	  }

	  /**
	   * @type {Number}
	   */
	  get readyState() {
	    return this._readyState;
	  }

	  /**
	   * @type {String}
	   */
	  get url() {
	    return this._url;
	  }

	  /**
	   * Set up the socket and the internal resources.
	   *
	   * @param {Duplex} socket The network socket between the server and client
	   * @param {Buffer} head The first packet of the upgraded stream
	   * @param {Object} options Options object
	   * @param {Boolean} [options.allowSynchronousEvents=false] Specifies whether
	   *     any of the `'message'`, `'ping'`, and `'pong'` events can be emitted
	   *     multiple times in the same tick
	   * @param {Function} [options.generateMask] The function used to generate the
	   *     masking key
	   * @param {Number} [options.maxBufferedChunks=0] The maximum number of
	   *     buffered data chunks
	   * @param {Number} [options.maxFragments=0] The maximum number of message
	   *     fragments
	   * @param {Number} [options.maxPayload=0] The maximum allowed message size
	   * @param {Boolean} [options.skipUTF8Validation=false] Specifies whether or
	   *     not to skip UTF-8 validation for text and close messages
	   * @private
	   */
	  setSocket(socket, head, options) {
	    const receiver = new Receiver({
	      allowSynchronousEvents: options.allowSynchronousEvents,
	      binaryType: this.binaryType,
	      extensions: this._extensions,
	      isServer: this._isServer,
	      maxBufferedChunks: options.maxBufferedChunks,
	      maxFragments: options.maxFragments,
	      maxPayload: options.maxPayload,
	      skipUTF8Validation: options.skipUTF8Validation
	    });

	    const sender = new Sender(socket, this._extensions, options.generateMask);

	    this._receiver = receiver;
	    this._sender = sender;
	    this._socket = socket;

	    receiver[kWebSocket] = this;
	    sender[kWebSocket] = this;
	    socket[kWebSocket] = this;

	    receiver.on('conclude', receiverOnConclude);
	    receiver.on('drain', receiverOnDrain);
	    receiver.on('error', receiverOnError);
	    receiver.on('message', receiverOnMessage);
	    receiver.on('ping', receiverOnPing);
	    receiver.on('pong', receiverOnPong);

	    sender.onerror = senderOnError;

	    //
	    // These methods may not be available if `socket` is just a `Duplex`.
	    //
	    if (socket.setTimeout) socket.setTimeout(0);
	    if (socket.setNoDelay) socket.setNoDelay();

	    if (head.length > 0) socket.unshift(head);

	    socket.on('close', socketOnClose);
	    socket.on('data', socketOnData);
	    socket.on('end', socketOnEnd);
	    socket.on('error', socketOnError);

	    this._readyState = WebSocket.OPEN;
	    this.emit('open');
	  }

	  /**
	   * Emit the `'close'` event.
	   *
	   * @private
	   */
	  emitClose() {
	    if (!this._socket) {
	      this._readyState = WebSocket.CLOSED;
	      this.emit('close', this._closeCode, this._closeMessage);
	      return;
	    }

	    if (this._extensions[PerMessageDeflate.extensionName]) {
	      this._extensions[PerMessageDeflate.extensionName].cleanup();
	    }

	    this._receiver.removeAllListeners();
	    this._readyState = WebSocket.CLOSED;
	    this.emit('close', this._closeCode, this._closeMessage);
	  }

	  /**
	   * Start a closing handshake.
	   *
	   *          +----------+   +-----------+   +----------+
	   *     - - -|ws.close()|-->|close frame|-->|ws.close()|- - -
	   *    |     +----------+   +-----------+   +----------+     |
	   *          +----------+   +-----------+         |
	   * CLOSING  |ws.close()|<--|close frame|<--+-----+       CLOSING
	   *          +----------+   +-----------+   |
	   *    |           |                        |   +---+        |
	   *                +------------------------+-->|fin| - - - -
	   *    |         +---+                      |   +---+
	   *     - - - - -|fin|<---------------------+
	   *              +---+
	   *
	   * @param {Number} [code] Status code explaining why the connection is closing
	   * @param {(String|Buffer)} [data] The reason why the connection is
	   *     closing
	   * @public
	   */
	  close(code, data) {
	    if (this.readyState === WebSocket.CLOSED) return;
	    if (this.readyState === WebSocket.CONNECTING) {
	      const msg = 'WebSocket was closed before the connection was established';
	      abortHandshake(this, this._req, msg);
	      return;
	    }

	    if (this.readyState === WebSocket.CLOSING) {
	      if (
	        this._closeFrameSent &&
	        (this._closeFrameReceived || this._receiver._writableState.errorEmitted)
	      ) {
	        this._socket.end();
	      }

	      return;
	    }

	    this._sender.close(code, data, !this._isServer, (err) => {
	      //
	      // This error is handled by the `'error'` listener on the socket. We only
	      // want to know if the close frame has been sent here.
	      //
	      if (err) return;

	      this._closeFrameSent = true;

	      if (
	        this._closeFrameReceived ||
	        this._receiver._writableState.errorEmitted
	      ) {
	        this._socket.end();
	      }
	    });

	    this._readyState = WebSocket.CLOSING;
	    setCloseTimer(this);
	  }

	  /**
	   * Pause the socket.
	   *
	   * @public
	   */
	  pause() {
	    if (
	      this.readyState === WebSocket.CONNECTING ||
	      this.readyState === WebSocket.CLOSED
	    ) {
	      return;
	    }

	    this._paused = true;
	    this._socket.pause();
	  }

	  /**
	   * Send a ping.
	   *
	   * @param {*} [data] The data to send
	   * @param {Boolean} [mask] Indicates whether or not to mask `data`
	   * @param {Function} [cb] Callback which is executed when the ping is sent
	   * @public
	   */
	  ping(data, mask, cb) {
	    if (this.readyState === WebSocket.CONNECTING) {
	      throw new Error('WebSocket is not open: readyState 0 (CONNECTING)');
	    }

	    if (typeof data === 'function') {
	      cb = data;
	      data = mask = undefined;
	    } else if (typeof mask === 'function') {
	      cb = mask;
	      mask = undefined;
	    }

	    if (typeof data === 'number') data = data.toString();

	    if (this.readyState !== WebSocket.OPEN) {
	      sendAfterClose(this, data, cb);
	      return;
	    }

	    if (mask === undefined) mask = !this._isServer;
	    this._sender.ping(data || EMPTY_BUFFER, mask, cb);
	  }

	  /**
	   * Send a pong.
	   *
	   * @param {*} [data] The data to send
	   * @param {Boolean} [mask] Indicates whether or not to mask `data`
	   * @param {Function} [cb] Callback which is executed when the pong is sent
	   * @public
	   */
	  pong(data, mask, cb) {
	    if (this.readyState === WebSocket.CONNECTING) {
	      throw new Error('WebSocket is not open: readyState 0 (CONNECTING)');
	    }

	    if (typeof data === 'function') {
	      cb = data;
	      data = mask = undefined;
	    } else if (typeof mask === 'function') {
	      cb = mask;
	      mask = undefined;
	    }

	    if (typeof data === 'number') data = data.toString();

	    if (this.readyState !== WebSocket.OPEN) {
	      sendAfterClose(this, data, cb);
	      return;
	    }

	    if (mask === undefined) mask = !this._isServer;
	    this._sender.pong(data || EMPTY_BUFFER, mask, cb);
	  }

	  /**
	   * Resume the socket.
	   *
	   * @public
	   */
	  resume() {
	    if (
	      this.readyState === WebSocket.CONNECTING ||
	      this.readyState === WebSocket.CLOSED
	    ) {
	      return;
	    }

	    this._paused = false;
	    if (!this._receiver._writableState.needDrain) this._socket.resume();
	  }

	  /**
	   * Send a data message.
	   *
	   * @param {*} data The message to send
	   * @param {Object} [options] Options object
	   * @param {Boolean} [options.binary] Specifies whether `data` is binary or
	   *     text
	   * @param {Boolean} [options.compress] Specifies whether or not to compress
	   *     `data`
	   * @param {Boolean} [options.fin=true] Specifies whether the fragment is the
	   *     last one
	   * @param {Boolean} [options.mask] Specifies whether or not to mask `data`
	   * @param {Function} [cb] Callback which is executed when data is written out
	   * @public
	   */
	  send(data, options, cb) {
	    if (this.readyState === WebSocket.CONNECTING) {
	      throw new Error('WebSocket is not open: readyState 0 (CONNECTING)');
	    }

	    if (typeof options === 'function') {
	      cb = options;
	      options = {};
	    }

	    if (typeof data === 'number') data = data.toString();

	    if (this.readyState !== WebSocket.OPEN) {
	      sendAfterClose(this, data, cb);
	      return;
	    }

	    const opts = {
	      binary: typeof data !== 'string',
	      mask: !this._isServer,
	      compress: true,
	      fin: true,
	      ...options
	    };

	    if (!this._extensions[PerMessageDeflate.extensionName]) {
	      opts.compress = false;
	    }

	    this._sender.send(data || EMPTY_BUFFER, opts, cb);
	  }

	  /**
	   * Forcibly close the connection.
	   *
	   * @public
	   */
	  terminate() {
	    if (this.readyState === WebSocket.CLOSED) return;
	    if (this.readyState === WebSocket.CONNECTING) {
	      const msg = 'WebSocket was closed before the connection was established';
	      abortHandshake(this, this._req, msg);
	      return;
	    }

	    if (this._socket) {
	      this._readyState = WebSocket.CLOSING;
	      this._socket.destroy();
	    }
	  }
	}

	/**
	 * @constant {Number} CONNECTING
	 * @memberof WebSocket
	 */
	Object.defineProperty(WebSocket, 'CONNECTING', {
	  enumerable: true,
	  value: readyStates.indexOf('CONNECTING')
	});

	/**
	 * @constant {Number} CONNECTING
	 * @memberof WebSocket.prototype
	 */
	Object.defineProperty(WebSocket.prototype, 'CONNECTING', {
	  enumerable: true,
	  value: readyStates.indexOf('CONNECTING')
	});

	/**
	 * @constant {Number} OPEN
	 * @memberof WebSocket
	 */
	Object.defineProperty(WebSocket, 'OPEN', {
	  enumerable: true,
	  value: readyStates.indexOf('OPEN')
	});

	/**
	 * @constant {Number} OPEN
	 * @memberof WebSocket.prototype
	 */
	Object.defineProperty(WebSocket.prototype, 'OPEN', {
	  enumerable: true,
	  value: readyStates.indexOf('OPEN')
	});

	/**
	 * @constant {Number} CLOSING
	 * @memberof WebSocket
	 */
	Object.defineProperty(WebSocket, 'CLOSING', {
	  enumerable: true,
	  value: readyStates.indexOf('CLOSING')
	});

	/**
	 * @constant {Number} CLOSING
	 * @memberof WebSocket.prototype
	 */
	Object.defineProperty(WebSocket.prototype, 'CLOSING', {
	  enumerable: true,
	  value: readyStates.indexOf('CLOSING')
	});

	/**
	 * @constant {Number} CLOSED
	 * @memberof WebSocket
	 */
	Object.defineProperty(WebSocket, 'CLOSED', {
	  enumerable: true,
	  value: readyStates.indexOf('CLOSED')
	});

	/**
	 * @constant {Number} CLOSED
	 * @memberof WebSocket.prototype
	 */
	Object.defineProperty(WebSocket.prototype, 'CLOSED', {
	  enumerable: true,
	  value: readyStates.indexOf('CLOSED')
	});

	[
	  'binaryType',
	  'bufferedAmount',
	  'extensions',
	  'isPaused',
	  'protocol',
	  'readyState',
	  'url'
	].forEach((property) => {
	  Object.defineProperty(WebSocket.prototype, property, { enumerable: true });
	});

	//
	// Add the `onopen`, `onerror`, `onclose`, and `onmessage` attributes.
	// See https://html.spec.whatwg.org/multipage/comms.html#the-websocket-interface
	//
	['open', 'error', 'close', 'message'].forEach((method) => {
	  Object.defineProperty(WebSocket.prototype, `on${method}`, {
	    enumerable: true,
	    get() {
	      for (const listener of this.listeners(method)) {
	        if (listener[kForOnEventAttribute]) return listener[kListener];
	      }

	      return null;
	    },
	    set(handler) {
	      for (const listener of this.listeners(method)) {
	        if (listener[kForOnEventAttribute]) {
	          this.removeListener(method, listener);
	          break;
	        }
	      }

	      if (typeof handler !== 'function') return;

	      this.addEventListener(method, handler, {
	        [kForOnEventAttribute]: true
	      });
	    }
	  });
	});

	WebSocket.prototype.addEventListener = addEventListener;
	WebSocket.prototype.removeEventListener = removeEventListener;

	websocket = WebSocket;

	/**
	 * Initialize a WebSocket client.
	 *
	 * @param {WebSocket} websocket The client to initialize
	 * @param {(String|URL)} address The URL to which to connect
	 * @param {Array} protocols The subprotocols
	 * @param {Object} [options] Connection options
	 * @param {Boolean} [options.allowSynchronousEvents=true] Specifies whether any
	 *     of the `'message'`, `'ping'`, and `'pong'` events can be emitted multiple
	 *     times in the same tick
	 * @param {Boolean} [options.autoPong=true] Specifies whether or not to
	 *     automatically send a pong in response to a ping
	 * @param {Number} [options.closeTimeout=30000] Duration in milliseconds to wait
	 *     for the closing handshake to finish after `websocket.close()` is called
	 * @param {Function} [options.finishRequest] A function which can be used to
	 *     customize the headers of each http request before it is sent
	 * @param {Boolean} [options.followRedirects=false] Whether or not to follow
	 *     redirects
	 * @param {Function} [options.generateMask] The function used to generate the
	 *     masking key
	 * @param {Number} [options.handshakeTimeout] Timeout in milliseconds for the
	 *     handshake request
	 * @param {Number} [options.maxBufferedChunks=262144] The maximum number of
	 *     buffered data chunks
	 * @param {Number} [options.maxFragments=16384] The maximum number of message
	 *     fragments
	 * @param {Number} [options.maxPayload=104857600] The maximum allowed message
	 *     size
	 * @param {Number} [options.maxPendingAutoPongs=60] The maximum number of
	 *     pending automatic pongs
	 * @param {Number} [options.maxRedirects=10] The maximum number of redirects
	 *     allowed
	 * @param {String} [options.origin] Value of the `Origin` or
	 *     `Sec-WebSocket-Origin` header
	 * @param {(Boolean|Object)} [options.perMessageDeflate=true] Enable/disable
	 *     permessage-deflate
	 * @param {Number} [options.protocolVersion=13] Value of the
	 *     `Sec-WebSocket-Version` header
	 * @param {Boolean} [options.skipUTF8Validation=false] Specifies whether or
	 *     not to skip UTF-8 validation for text and close messages
	 * @return {Object} The resolved options object used for initialization
	 * @private
	 */
	function initAsClient(websocket, address, protocols, options) {
	  const opts = {
	    allowSynchronousEvents: true,
	    autoPong: true,
	    closeTimeout: CLOSE_TIMEOUT,
	    protocolVersion: protocolVersions[1],
	    maxBufferedChunks: 256 * 1024,
	    maxFragments: 16 * 1024,
	    maxPayload: 100 * 1024 * 1024,
	    maxPendingAutoPongs: 60,
	    skipUTF8Validation: false,
	    perMessageDeflate: true,
	    followRedirects: false,
	    maxRedirects: 10,
	    ...options,
	    socketPath: undefined,
	    hostname: undefined,
	    protocol: undefined,
	    protocols: undefined,
	    timeout: undefined,
	    method: 'GET',
	    host: undefined,
	    path: undefined,
	    port: undefined
	  };

	  if (!protocolVersions.includes(opts.protocolVersion)) {
	    throw new RangeError(
	      `Unsupported protocol version: ${opts.protocolVersion} ` +
	        `(supported versions: ${protocolVersions.join(', ')})`
	    );
	  }

	  let parsedUrl;

	  if (address instanceof URL) {
	    parsedUrl = address;
	  } else {
	    try {
	      parsedUrl = new URL(address);
	    } catch {
	      throw new SyntaxError(`Invalid URL: ${address}`);
	    }
	  }

	  if (parsedUrl.protocol === 'http:' || parsedUrl.protocol === 'https:') {
	    parsedUrl = new URL(parsedUrl);
	    parsedUrl.protocol = parsedUrl.protocol === 'http:' ? 'ws:' : 'wss:';
	  }

	  websocket._url = parsedUrl.href;

	  const isSecure = parsedUrl.protocol === 'wss:';
	  const isIpcUrl = parsedUrl.protocol === 'ws+unix:';
	  let invalidUrlMessage;

	  if (parsedUrl.protocol !== 'ws:' && !isSecure && !isIpcUrl) {
	    invalidUrlMessage =
	      'The URL\'s protocol must be one of "ws:", "wss:", ' +
	      '"http:", "https:", or "ws+unix:"';
	  } else if (isIpcUrl && !parsedUrl.pathname) {
	    invalidUrlMessage = "The URL's pathname is empty";
	  } else if (parsedUrl.hash) {
	    invalidUrlMessage = 'The URL contains a fragment identifier';
	  }

	  if (invalidUrlMessage) {
	    const err = new SyntaxError(invalidUrlMessage);

	    if (websocket._redirects === 0) {
	      throw err;
	    } else {
	      emitErrorAndClose(websocket, err);
	      return;
	    }
	  }

	  const defaultPort = isSecure ? 443 : 80;
	  const key = randomBytes(16).toString('base64');
	  const request = isSecure ? https.request : http.request;
	  const protocolSet = new Set();
	  let perMessageDeflate;

	  opts.createConnection =
	    opts.createConnection || (isSecure ? tlsConnect : netConnect);
	  opts.defaultPort = opts.defaultPort || defaultPort;
	  opts.port = parsedUrl.port || defaultPort;
	  opts.host = parsedUrl.hostname.startsWith('[')
	    ? parsedUrl.hostname.slice(1, -1)
	    : parsedUrl.hostname;
	  opts.headers = {
	    ...opts.headers,
	    'Sec-WebSocket-Version': opts.protocolVersion,
	    'Sec-WebSocket-Key': key,
	    Connection: 'Upgrade',
	    Upgrade: 'websocket'
	  };
	  opts.path = parsedUrl.pathname + parsedUrl.search;
	  opts.timeout = opts.handshakeTimeout;

	  if (opts.perMessageDeflate) {
	    perMessageDeflate = new PerMessageDeflate({
	      ...opts.perMessageDeflate,
	      isServer: false,
	      maxPayload: opts.maxPayload
	    });
	    opts.headers['Sec-WebSocket-Extensions'] = format({
	      [PerMessageDeflate.extensionName]: perMessageDeflate.offer()
	    });
	  }
	  if (protocols.length) {
	    for (const protocol of protocols) {
	      if (
	        typeof protocol !== 'string' ||
	        !subprotocolRegex.test(protocol) ||
	        protocolSet.has(protocol)
	      ) {
	        throw new SyntaxError(
	          'An invalid or duplicated subprotocol was specified'
	        );
	      }

	      protocolSet.add(protocol);
	    }

	    opts.headers['Sec-WebSocket-Protocol'] = protocols.join(',');
	  }
	  if (opts.origin) {
	    if (opts.protocolVersion < 13) {
	      opts.headers['Sec-WebSocket-Origin'] = opts.origin;
	    } else {
	      opts.headers.Origin = opts.origin;
	    }
	  }
	  if (parsedUrl.username || parsedUrl.password) {
	    const username = querystring.unescape(parsedUrl.username);
	    const password = querystring.unescape(parsedUrl.password);

	    opts.auth = `${username}:${password}`;
	  }

	  if (isIpcUrl) {
	    const i = opts.path.indexOf(':');

	    if (i === -1) {
	      opts.socketPath = opts.path;
	      opts.path = '';
	    } else {
	      opts.socketPath = opts.path.slice(0, i);
	      opts.path = opts.path.slice(i + 1);
	    }
	  }

	  let req;

	  if (opts.followRedirects) {
	    if (websocket._redirects === 0) {
	      websocket._originalIpc = isIpcUrl;
	      websocket._originalSecure = isSecure;
	      websocket._originalHostOrSocketPath = isIpcUrl
	        ? opts.socketPath
	        : parsedUrl.host;

	      const headers = options && options.headers;

	      //
	      // Shallow copy the user provided options so that headers can be changed
	      // without mutating the original object.
	      //
	      options = { ...options, headers: {} };

	      if (headers) {
	        for (const [key, value] of Object.entries(headers)) {
	          options.headers[key.toLowerCase()] = value;
	        }
	      }
	    } else if (websocket.listenerCount('redirect') === 0) {
	      const isSameHost = isIpcUrl
	        ? websocket._originalIpc
	          ? opts.socketPath === websocket._originalHostOrSocketPath
	          : false
	        : websocket._originalIpc
	          ? false
	          : parsedUrl.host === websocket._originalHostOrSocketPath;

	      if (!isSameHost || (websocket._originalSecure && !isSecure)) {
	        //
	        // Match curl 7.77.0 behavior and drop the following headers. These
	        // headers are also dropped when following a redirect to a subdomain.
	        //
	        delete opts.headers.authorization;
	        delete opts.headers.cookie;

	        if (!isSameHost) delete opts.headers.host;

	        opts.auth = undefined;
	      }
	    }

	    //
	    // Match curl 7.77.0 behavior and make the first `Authorization` header win.
	    // If the `Authorization` header is set, then there is nothing to do as it
	    // will take precedence.
	    //
	    if (opts.auth && !options.headers.authorization) {
	      options.headers.authorization =
	        'Basic ' + Buffer.from(opts.auth).toString('base64');
	    }

	    req = websocket._req = request(opts);

	    if (websocket._redirects) {
	      //
	      // Unlike what is done for the `'upgrade'` event, no early exit is
	      // triggered here if the user calls `websocket.close()` or
	      // `websocket.terminate()` from a listener of the `'redirect'` event. This
	      // is because the user can also call `request.destroy()` with an error
	      // before calling `websocket.close()` or `websocket.terminate()` and this
	      // would result in an error being emitted on the `request` object with no
	      // `'error'` event listeners attached.
	      //
	      websocket.emit('redirect', websocket.url, req);
	    }
	  } else {
	    req = websocket._req = request(opts);
	  }

	  if (opts.timeout) {
	    req.on('timeout', () => {
	      abortHandshake(websocket, req, 'Opening handshake has timed out');
	    });
	  }

	  req.on('error', (err) => {
	    if (req === null || req[kAborted]) return;

	    req = websocket._req = null;
	    emitErrorAndClose(websocket, err);
	  });

	  req.on('response', (res) => {
	    const location = res.headers.location;
	    const statusCode = res.statusCode;

	    if (
	      location &&
	      opts.followRedirects &&
	      statusCode >= 300 &&
	      statusCode < 400
	    ) {
	      if (++websocket._redirects > opts.maxRedirects) {
	        abortHandshake(websocket, req, 'Maximum redirects exceeded');
	        return;
	      }

	      req.abort();

	      let addr;

	      try {
	        addr = new URL(location, address);
	      } catch (e) {
	        const err = new SyntaxError(`Invalid URL: ${location}`);
	        emitErrorAndClose(websocket, err);
	        return;
	      }

	      initAsClient(websocket, addr, protocols, options);
	    } else if (!websocket.emit('unexpected-response', req, res)) {
	      abortHandshake(
	        websocket,
	        req,
	        `Unexpected server response: ${res.statusCode}`
	      );
	    }
	  });

	  req.on('upgrade', (res, socket, head) => {
	    websocket.emit('upgrade', res);

	    //
	    // The user may have closed the connection from a listener of the
	    // `'upgrade'` event.
	    //
	    if (websocket.readyState !== WebSocket.CONNECTING) return;

	    req = websocket._req = null;

	    const upgrade = res.headers.upgrade;

	    if (upgrade === undefined || upgrade.toLowerCase() !== 'websocket') {
	      abortHandshake(websocket, socket, 'Invalid Upgrade header');
	      return;
	    }

	    const digest = createHash('sha1')
	      .update(key + GUID)
	      .digest('base64');

	    if (res.headers['sec-websocket-accept'] !== digest) {
	      abortHandshake(websocket, socket, 'Invalid Sec-WebSocket-Accept header');
	      return;
	    }

	    const serverProt = res.headers['sec-websocket-protocol'];
	    let protError;

	    if (serverProt !== undefined) {
	      if (!protocolSet.size) {
	        protError = 'Server sent a subprotocol but none was requested';
	      } else if (!protocolSet.has(serverProt)) {
	        protError = 'Server sent an invalid subprotocol';
	      }
	    } else if (protocolSet.size) {
	      protError = 'Server sent no subprotocol';
	    }

	    if (protError) {
	      abortHandshake(websocket, socket, protError);
	      return;
	    }

	    if (serverProt) websocket._protocol = serverProt;

	    const secWebSocketExtensions = res.headers['sec-websocket-extensions'];

	    if (secWebSocketExtensions !== undefined) {
	      if (!perMessageDeflate) {
	        const message =
	          'Server sent a Sec-WebSocket-Extensions header but no extension ' +
	          'was requested';
	        abortHandshake(websocket, socket, message);
	        return;
	      }

	      let extensions;

	      try {
	        extensions = parse(secWebSocketExtensions);
	      } catch (err) {
	        const message = 'Invalid Sec-WebSocket-Extensions header';
	        abortHandshake(websocket, socket, message);
	        return;
	      }

	      const extensionNames = Object.keys(extensions);

	      if (
	        extensionNames.length !== 1 ||
	        extensionNames[0] !== PerMessageDeflate.extensionName
	      ) {
	        const message = 'Server indicated an extension that was not requested';
	        abortHandshake(websocket, socket, message);
	        return;
	      }

	      try {
	        perMessageDeflate.accept(extensions[PerMessageDeflate.extensionName]);
	      } catch (err) {
	        const message = 'Invalid Sec-WebSocket-Extensions header';
	        abortHandshake(websocket, socket, message);
	        return;
	      }

	      websocket._extensions[PerMessageDeflate.extensionName] =
	        perMessageDeflate;
	    }

	    websocket.setSocket(socket, head, {
	      allowSynchronousEvents: opts.allowSynchronousEvents,
	      generateMask: opts.generateMask,
	      maxBufferedChunks: opts.maxBufferedChunks,
	      maxFragments: opts.maxFragments,
	      maxPayload: opts.maxPayload,
	      skipUTF8Validation: opts.skipUTF8Validation
	    });
	  });

	  if (opts.finishRequest) {
	    opts.finishRequest(req, websocket);
	  } else {
	    req.end();
	  }

	  return opts;
	}

	/**
	 * Emit the `'error'` and `'close'` events.
	 *
	 * @param {WebSocket} websocket The WebSocket instance
	 * @param {Error} The error to emit
	 * @private
	 */
	function emitErrorAndClose(websocket, err) {
	  websocket._readyState = WebSocket.CLOSING;
	  //
	  // The following assignment is practically useless and is done only for
	  // consistency.
	  //
	  websocket._errorEmitted = true;
	  websocket.emit('error', err);
	  websocket.emitClose();
	}

	/**
	 * Create a `net.Socket` and initiate a connection.
	 *
	 * @param {Object} options Connection options
	 * @return {net.Socket} The newly created socket used to start the connection
	 * @private
	 */
	function netConnect(options) {
	  options.path = options.socketPath;
	  return net.connect(options);
	}

	/**
	 * Create a `tls.TLSSocket` and initiate a connection.
	 *
	 * @param {Object} options Connection options
	 * @return {tls.TLSSocket} The newly created socket used to start the connection
	 * @private
	 */
	function tlsConnect(options) {
	  options.path = undefined;

	  if (!options.servername && options.servername !== '') {
	    options.servername = net.isIP(options.host) ? '' : options.host;
	  }

	  return tls.connect(options);
	}

	/**
	 * Abort the handshake and emit an error.
	 *
	 * @param {WebSocket} websocket The WebSocket instance
	 * @param {(http.ClientRequest|net.Socket|tls.Socket)} stream The request to
	 *     abort or the socket to destroy
	 * @param {String} message The error message
	 * @private
	 */
	function abortHandshake(websocket, stream, message) {
	  websocket._readyState = WebSocket.CLOSING;

	  const err = new Error(message);
	  Error.captureStackTrace(err, abortHandshake);

	  if (stream.setHeader) {
	    stream[kAborted] = true;
	    stream.abort();

	    if (stream.socket && !stream.socket.destroyed) {
	      //
	      // On Node.js >= 14.3.0 `request.abort()` does not destroy the socket if
	      // called after the request completed. See
	      // https://github.com/websockets/ws/issues/1869.
	      //
	      stream.socket.destroy();
	    }

	    process.nextTick(emitErrorAndClose, websocket, err);
	  } else {
	    stream.destroy(err);
	    stream.once('error', websocket.emit.bind(websocket, 'error'));
	    stream.once('close', websocket.emitClose.bind(websocket));
	  }
	}

	/**
	 * Handle cases where the `ping()`, `pong()`, or `send()` methods are called
	 * when the `readyState` attribute is `CLOSING` or `CLOSED`.
	 *
	 * @param {WebSocket} websocket The WebSocket instance
	 * @param {*} [data] The data to send
	 * @param {Function} [cb] Callback
	 * @private
	 */
	function sendAfterClose(websocket, data, cb) {
	  if (data) {
	    const length = isBlob(data) ? data.size : toBuffer(data).length;

	    //
	    // The `_bufferedAmount` property is used only when the peer is a client and
	    // the opening handshake fails. Under these circumstances, in fact, the
	    // `setSocket()` method is not called, so the `_socket` and `_sender`
	    // properties are set to `null`.
	    //
	    if (websocket._socket) websocket._sender._bufferedBytes += length;
	    else websocket._bufferedAmount += length;
	  }

	  if (cb) {
	    const err = new Error(
	      `WebSocket is not open: readyState ${websocket.readyState} ` +
	        `(${readyStates[websocket.readyState]})`
	    );
	    process.nextTick(cb, err);
	  }
	}

	/**
	 * The listener of the `Receiver` `'conclude'` event.
	 *
	 * @param {Number} code The status code
	 * @param {Buffer} reason The reason for closing
	 * @private
	 */
	function receiverOnConclude(code, reason) {
	  const websocket = this[kWebSocket];

	  websocket._closeFrameReceived = true;
	  websocket._closeCode = code;

	  //
	  // The reason is a view into the buffer the socket delivered. Copy it so that
	  // the `WebSocket` does not keep that buffer alive. The copy is not pooled
	  // because a pooled one would keep the pool alive in the same way.
	  //
	  if (reason.length === 0) {
	    websocket._closeMessage = EMPTY_BUFFER;
	  } else {
	    websocket._closeMessage = Buffer.allocUnsafeSlow(reason.length);
	    websocket._closeMessage.set(reason);
	  }

	  if (websocket._socket[kWebSocket] === undefined) return;

	  websocket._socket.removeListener('data', socketOnData);
	  process.nextTick(resume, websocket._socket);

	  if (code === 1005) websocket.close();
	  else websocket.close(code, reason);
	}

	/**
	 * The listener of the `Receiver` `'drain'` event.
	 *
	 * @private
	 */
	function receiverOnDrain() {
	  const websocket = this[kWebSocket];

	  if (!websocket.isPaused) websocket._socket.resume();
	}

	/**
	 * The listener of the `Receiver` `'error'` event.
	 *
	 * @param {(RangeError|Error)} err The emitted error
	 * @private
	 */
	function receiverOnError(err) {
	  const websocket = this[kWebSocket];

	  if (websocket._socket[kWebSocket] !== undefined) {
	    websocket._socket.removeListener('data', socketOnData);

	    //
	    // On Node.js < 14.0.0 the `'error'` event is emitted synchronously. See
	    // https://github.com/websockets/ws/issues/1940.
	    //
	    process.nextTick(resume, websocket._socket);

	    websocket.close(err[kStatusCode]);
	  }

	  if (!websocket._errorEmitted) {
	    websocket._errorEmitted = true;
	    websocket.emit('error', err);
	  }
	}

	/**
	 * The listener of the `Receiver` `'finish'` event.
	 *
	 * @private
	 */
	function receiverOnFinish() {
	  this[kWebSocket].emitClose();
	}

	/**
	 * The listener of the `Receiver` `'message'` event.
	 *
	 * @param {Buffer|ArrayBuffer|Buffer[])} data The message
	 * @param {Boolean} isBinary Specifies whether the message is binary or not
	 * @private
	 */
	function receiverOnMessage(data, isBinary) {
	  this[kWebSocket].emit('message', data, isBinary);
	}

	/**
	 * The listener of the `Receiver` `'ping'` event.
	 *
	 * @param {Buffer} data The data included in the ping frame
	 * @private
	 */
	function receiverOnPing(data) {
	  const websocket = this[kWebSocket];

	  if (websocket._autoPong && websocket.readyState === WebSocket.OPEN) {
	    if (
	      websocket._maxPendingAutoPongs > 0 &&
	      websocket._pendingAutoPongs >= websocket._maxPendingAutoPongs
	    ) {
	      websocket.terminate();
	    } else {
	      websocket._pendingAutoPongs++;
	      websocket.pong(data, !this._isServer, websocket._autoPongComplete);
	    }
	  }

	  websocket.emit('ping', data);
	}

	/**
	 * The callback for automatic pong responses.
	 *
	 * @param {WebSocket} websocket The WebSocket instance
	 * @private
	 */
	function autoPongComplete(websocket) {
	  websocket._pendingAutoPongs--;
	}

	/**
	 * The listener of the `Receiver` `'pong'` event.
	 *
	 * @param {Buffer} data The data included in the pong frame
	 * @private
	 */
	function receiverOnPong(data) {
	  this[kWebSocket].emit('pong', data);
	}

	/**
	 * Resume a readable stream
	 *
	 * @param {Readable} stream The readable stream
	 * @private
	 */
	function resume(stream) {
	  stream.resume();
	}

	/**
	 * The `Sender` error event handler.
	 *
	 * @param {Error} The error
	 * @private
	 */
	function senderOnError(err) {
	  const websocket = this[kWebSocket];

	  if (websocket.readyState === WebSocket.CLOSED) return;
	  if (websocket.readyState === WebSocket.OPEN) {
	    websocket._readyState = WebSocket.CLOSING;
	    setCloseTimer(websocket);
	  }

	  //
	  // `socket.end()` is used instead of `socket.destroy()` to allow the other
	  // peer to finish sending queued data. There is no need to set a timer here
	  // because `CLOSING` means that it is already set or not needed.
	  //
	  this._socket.end();

	  if (!websocket._errorEmitted) {
	    websocket._errorEmitted = true;
	    websocket.emit('error', err);
	  }
	}

	/**
	 * Set a timer to destroy the underlying raw socket of a WebSocket.
	 *
	 * @param {WebSocket} websocket The WebSocket instance
	 * @private
	 */
	function setCloseTimer(websocket) {
	  websocket._closeTimer = setTimeout(
	    websocket._socket.destroy.bind(websocket._socket),
	    websocket._closeTimeout
	  );
	}

	/**
	 * The listener of the socket `'close'` event.
	 *
	 * @private
	 */
	function socketOnClose() {
	  const websocket = this[kWebSocket];

	  this.removeListener('close', socketOnClose);
	  this.removeListener('data', socketOnData);
	  this.removeListener('end', socketOnEnd);

	  websocket._readyState = WebSocket.CLOSING;

	  //
	  // The close frame might not have been received or the `'end'` event emitted,
	  // for example, if the socket was destroyed due to an error. Ensure that the
	  // `receiver` stream is closed after writing any remaining buffered data to
	  // it. If the readable side of the socket is in flowing mode then there is no
	  // buffered data as everything has been already written. If instead, the
	  // socket is paused, any possible buffered data will be read as a single
	  // chunk.
	  //
	  if (
	    !this._readableState.endEmitted &&
	    !websocket._closeFrameReceived &&
	    !websocket._receiver._writableState.errorEmitted &&
	    this._readableState.length !== 0
	  ) {
	    const chunk = this.read(this._readableState.length);

	    websocket._receiver.write(chunk);
	  }

	  websocket._receiver.end();

	  this[kWebSocket] = undefined;

	  clearTimeout(websocket._closeTimer);

	  if (
	    websocket._receiver._writableState.finished ||
	    websocket._receiver._writableState.errorEmitted
	  ) {
	    websocket.emitClose();
	  } else {
	    websocket._receiver.on('error', receiverOnFinish);
	    websocket._receiver.on('finish', receiverOnFinish);
	  }
	}

	/**
	 * The listener of the socket `'data'` event.
	 *
	 * @param {Buffer} chunk A chunk of data
	 * @private
	 */
	function socketOnData(chunk) {
	  if (!this[kWebSocket]._receiver.write(chunk)) {
	    this.pause();
	  }
	}

	/**
	 * The listener of the socket `'end'` event.
	 *
	 * @private
	 */
	function socketOnEnd() {
	  const websocket = this[kWebSocket];

	  websocket._readyState = WebSocket.CLOSING;
	  websocket._receiver.end();
	  this.end();
	}

	/**
	 * The listener of the socket `'error'` event.
	 *
	 * @private
	 */
	function socketOnError() {
	  const websocket = this[kWebSocket];

	  this.removeListener('error', socketOnError);
	  this.on('error', NOOP);

	  if (websocket) {
	    websocket._readyState = WebSocket.CLOSING;
	    this.destroy();
	  }
	}
	return websocket;
}

/* eslint no-unused-vars: ["error", { "varsIgnorePattern": "^WebSocket$" }] */

var stream;
var hasRequiredStream;

function requireStream () {
	if (hasRequiredStream) return stream;
	hasRequiredStream = 1;

	requireWebsocket();
	const { Duplex } = require$$0$3;

	/**
	 * Emits the `'close'` event on a stream.
	 *
	 * @param {Duplex} stream The stream.
	 * @private
	 */
	function emitClose(stream) {
	  stream.emit('close');
	}

	/**
	 * The listener of the `'end'` event.
	 *
	 * @private
	 */
	function duplexOnEnd() {
	  if (!this.destroyed && this._writableState.finished) {
	    this.destroy();
	  }
	}

	/**
	 * The listener of the `'error'` event.
	 *
	 * @param {Error} err The error
	 * @private
	 */
	function duplexOnError(err) {
	  this.removeListener('error', duplexOnError);
	  this.destroy();
	  if (this.listenerCount('error') === 0) {
	    // Do not suppress the throwing behavior.
	    this.emit('error', err);
	  }
	}

	/**
	 * Wraps a `WebSocket` in a duplex stream.
	 *
	 * @param {WebSocket} ws The `WebSocket` to wrap
	 * @param {Object} [options] The options for the `Duplex` constructor
	 * @return {Duplex} The duplex stream
	 * @public
	 */
	function createWebSocketStream(ws, options) {
	  let terminateOnDestroy = true;

	  const duplex = new Duplex({
	    ...options,
	    autoDestroy: false,
	    emitClose: false,
	    objectMode: false,
	    writableObjectMode: false
	  });

	  ws.on('message', function message(msg, isBinary) {
	    const data =
	      !isBinary && duplex._readableState.objectMode ? msg.toString() : msg;

	    if (!duplex.push(data)) ws.pause();
	  });

	  ws.once('error', function error(err) {
	    if (duplex.destroyed) return;

	    // Prevent `ws.terminate()` from being called by `duplex._destroy()`.
	    //
	    // - If the `'error'` event is emitted before the `'open'` event, then
	    //   `ws.terminate()` is a noop as no socket is assigned.
	    // - Otherwise, the error is re-emitted by the listener of the `'error'`
	    //   event of the `Receiver` object. The listener already closes the
	    //   connection by calling `ws.close()`. This allows a close frame to be
	    //   sent to the other peer. If `ws.terminate()` is called right after this,
	    //   then the close frame might not be sent.
	    terminateOnDestroy = false;
	    duplex.destroy(err);
	  });

	  ws.once('close', function close() {
	    if (duplex.destroyed) return;

	    duplex.push(null);
	  });

	  duplex._destroy = function (err, callback) {
	    if (ws.readyState === ws.CLOSED) {
	      callback(err);
	      process.nextTick(emitClose, duplex);
	      return;
	    }

	    let called = false;

	    ws.once('error', function error(err) {
	      called = true;
	      callback(err);
	    });

	    ws.once('close', function close() {
	      if (!called) callback(err);
	      process.nextTick(emitClose, duplex);
	    });

	    if (terminateOnDestroy) ws.terminate();
	  };

	  duplex._final = function (callback) {
	    if (ws.readyState === ws.CONNECTING) {
	      ws.once('open', function open() {
	        duplex._final(callback);
	      });
	      return;
	    }

	    // If the value of the `_socket` property is `null` it means that `ws` is a
	    // client websocket and the handshake failed. In fact, when this happens, a
	    // socket is never assigned to the websocket. Wait for the `'error'` event
	    // that will be emitted by the websocket.
	    if (ws._socket === null) return;

	    if (ws._socket._writableState.finished) {
	      callback();
	      if (duplex._readableState.endEmitted) duplex.destroy();
	    } else {
	      ws._socket.once('finish', function finish() {
	        // `duplex` is not destroyed here because the `'end'` event will be
	        // emitted on `duplex` after this `'finish'` event. The EOF signaling
	        // `null` chunk is, in fact, pushed when the websocket emits `'close'`.
	        callback();
	      });
	      ws.close();
	    }
	  };

	  duplex._read = function () {
	    if (ws.isPaused) ws.resume();
	  };

	  duplex._write = function (chunk, encoding, callback) {
	    if (ws.readyState === ws.CONNECTING) {
	      ws.once('open', function open() {
	        duplex._write(chunk, encoding, callback);
	      });
	      return;
	    }

	    ws.send(chunk, callback);
	  };

	  duplex.on('end', duplexOnEnd);
	  duplex.on('error', duplexOnError);
	  return duplex;
	}

	stream = createWebSocketStream;
	return stream;
}

requireStream();

requireExtension();

requirePermessageDeflate();

requireReceiver();

requireSender();

var subprotocol;
var hasRequiredSubprotocol;

function requireSubprotocol () {
	if (hasRequiredSubprotocol) return subprotocol;
	hasRequiredSubprotocol = 1;

	const { tokenChars } = requireValidation();

	/**
	 * Parses the `Sec-WebSocket-Protocol` header into a set of subprotocol names.
	 *
	 * @param {String} header The field value of the header
	 * @return {Set} The subprotocol names
	 * @public
	 */
	function parse(header) {
	  const protocols = new Set();
	  let start = -1;
	  let end = -1;
	  let i = 0;

	  for (i; i < header.length; i++) {
	    const code = header.charCodeAt(i);

	    if (end === -1 && tokenChars[code] === 1) {
	      if (start === -1) start = i;
	    } else if (
	      i !== 0 &&
	      (code === 0x20 /* ' ' */ || code === 0x09) /* '\t' */
	    ) {
	      if (end === -1 && start !== -1) end = i;
	    } else if (code === 0x2c /* ',' */) {
	      if (start === -1) {
	        throw new SyntaxError(`Unexpected character at index ${i}`);
	      }

	      if (end === -1) end = i;

	      const protocol = header.slice(start, end);

	      if (protocols.has(protocol)) {
	        throw new SyntaxError(`The "${protocol}" subprotocol is duplicated`);
	      }

	      protocols.add(protocol);
	      start = end = -1;
	    } else {
	      throw new SyntaxError(`Unexpected character at index ${i}`);
	    }
	  }

	  if (start === -1 || end !== -1) {
	    throw new SyntaxError('Unexpected end of input');
	  }

	  const protocol = header.slice(start, i);

	  if (protocols.has(protocol)) {
	    throw new SyntaxError(`The "${protocol}" subprotocol is duplicated`);
	  }

	  protocols.add(protocol);
	  return protocols;
	}

	subprotocol = { parse };
	return subprotocol;
}

requireSubprotocol();

var websocketExports = requireWebsocket();
var WebSocket = /*@__PURE__*/getDefaultExportFromCjs(websocketExports);

/* eslint no-unused-vars: ["error", { "varsIgnorePattern": "^Duplex$", "caughtErrors": "none" }] */

var websocketServer;
var hasRequiredWebsocketServer;

function requireWebsocketServer () {
	if (hasRequiredWebsocketServer) return websocketServer;
	hasRequiredWebsocketServer = 1;

	const EventEmitter = require$$0$4;
	const http = require$$0;
	const { Duplex } = require$$0$3;
	const { createHash } = require$$1;

	const extension = requireExtension();
	const PerMessageDeflate = requirePermessageDeflate();
	const subprotocol = requireSubprotocol();
	const WebSocket = requireWebsocket();
	const { CLOSE_TIMEOUT, GUID, kWebSocket } = requireConstants();

	const keyRegex = /^[+/0-9A-Za-z]{22}==$/;

	const RUNNING = 0;
	const CLOSING = 1;
	const CLOSED = 2;

	/**
	 * Class representing a WebSocket server.
	 *
	 * @extends EventEmitter
	 */
	class WebSocketServer extends EventEmitter {
	  /**
	   * Create a `WebSocketServer` instance.
	   *
	   * @param {Object} options Configuration options
	   * @param {Boolean} [options.allowSynchronousEvents=true] Specifies whether
	   *     any of the `'message'`, `'ping'`, and `'pong'` events can be emitted
	   *     multiple times in the same tick
	   * @param {Boolean} [options.autoPong=true] Specifies whether or not to
	   *     automatically send a pong in response to a ping
	   * @param {Number} [options.backlog=511] The maximum length of the queue of
	   *     pending connections
	   * @param {Boolean} [options.clientTracking=true] Specifies whether or not to
	   *     track clients
	   * @param {Number} [options.closeTimeout=30000] Duration in milliseconds to
	   *     wait for the closing handshake to finish after `websocket.close()` is
	   *     called
	   * @param {Function} [options.handleProtocols] A hook to handle protocols
	   * @param {String} [options.host] The hostname where to bind the server
	   * @param {Number} [options.maxBufferedChunks=262144] The maximum number of
	   *     buffered data chunks
	   * @param {Number} [options.maxFragments=16384] The maximum number of message
	   *     fragments
	   * @param {Number} [options.maxPayload=104857600] The maximum allowed message
	   *     size
	   * @param {Number} [options.maxPendingAutoPongs=60] The maximum number of
	   *     pending automatic pongs
	   * @param {Boolean} [options.noServer=false] Enable no server mode
	   * @param {String} [options.path] Accept only connections matching this path
	   * @param {(Boolean|Object)} [options.perMessageDeflate=false] Enable/disable
	   *     permessage-deflate
	   * @param {Number} [options.port] The port where to bind the server
	   * @param {(http.Server|https.Server)} [options.server] A pre-created HTTP/S
	   *     server to use
	   * @param {Boolean} [options.skipUTF8Validation=false] Specifies whether or
	   *     not to skip UTF-8 validation for text and close messages
	   * @param {Function} [options.verifyClient] A hook to reject connections
	   * @param {Function} [options.WebSocket=WebSocket] Specifies the `WebSocket`
	   *     class to use. It must be the `WebSocket` class or class that extends it
	   * @param {Function} [callback] A listener for the `listening` event
	   */
	  constructor(options, callback) {
	    super();

	    options = {
	      allowSynchronousEvents: true,
	      autoPong: true,
	      maxBufferedChunks: 256 * 1024,
	      maxFragments: 16 * 1024,
	      maxPayload: 100 * 1024 * 1024,
	      maxPendingAutoPongs: 60,
	      skipUTF8Validation: false,
	      perMessageDeflate: false,
	      handleProtocols: null,
	      clientTracking: true,
	      closeTimeout: CLOSE_TIMEOUT,
	      verifyClient: null,
	      noServer: false,
	      backlog: null, // use default (511 as implemented in net.js)
	      server: null,
	      host: null,
	      path: null,
	      port: null,
	      WebSocket,
	      ...options
	    };

	    if (
	      (options.port == null && !options.server && !options.noServer) ||
	      (options.port != null && (options.server || options.noServer)) ||
	      (options.server && options.noServer)
	    ) {
	      throw new TypeError(
	        'One and only one of the "port", "server", or "noServer" options ' +
	          'must be specified'
	      );
	    }

	    if (options.port != null) {
	      this._server = http.createServer((req, res) => {
	        const body = http.STATUS_CODES[426];

	        res.writeHead(426, {
	          'Content-Length': body.length,
	          'Content-Type': 'text/plain'
	        });
	        res.end(body);
	      });
	      this._server.listen(
	        options.port,
	        options.host,
	        options.backlog,
	        callback
	      );
	    } else if (options.server) {
	      this._server = options.server;
	    }

	    if (this._server) {
	      const emitConnection = this.emit.bind(this, 'connection');

	      this._removeListeners = addListeners(this._server, {
	        listening: this.emit.bind(this, 'listening'),
	        error: this.emit.bind(this, 'error'),
	        upgrade: (req, socket, head) => {
	          this.handleUpgrade(req, socket, head, emitConnection);
	        }
	      });
	    }

	    if (options.perMessageDeflate === true) options.perMessageDeflate = {};
	    if (options.clientTracking) {
	      this.clients = new Set();
	      this._shouldEmitClose = false;
	    }

	    this.options = options;
	    this._state = RUNNING;
	  }

	  /**
	   * Returns the bound address, the address family name, and port of the server
	   * as reported by the operating system if listening on an IP socket.
	   * If the server is listening on a pipe or UNIX domain socket, the name is
	   * returned as a string.
	   *
	   * @return {(Object|String|null)} The address of the server
	   * @public
	   */
	  address() {
	    if (this.options.noServer) {
	      throw new Error('The server is operating in "noServer" mode');
	    }

	    if (!this._server) return null;
	    return this._server.address();
	  }

	  /**
	   * Stop the server from accepting new connections and emit the `'close'` event
	   * when all existing connections are closed.
	   *
	   * @param {Function} [cb] A one-time listener for the `'close'` event
	   * @public
	   */
	  close(cb) {
	    if (this._state === CLOSED) {
	      if (cb) {
	        this.once('close', () => {
	          cb(new Error('The server is not running'));
	        });
	      }

	      process.nextTick(emitClose, this);
	      return;
	    }

	    if (cb) this.once('close', cb);

	    if (this._state === CLOSING) return;
	    this._state = CLOSING;

	    if (this.options.noServer || this.options.server) {
	      if (this._server) {
	        this._removeListeners();
	        this._removeListeners = this._server = null;
	      }

	      if (this.clients) {
	        if (!this.clients.size) {
	          process.nextTick(emitClose, this);
	        } else {
	          this._shouldEmitClose = true;
	        }
	      } else {
	        process.nextTick(emitClose, this);
	      }
	    } else {
	      const server = this._server;

	      this._removeListeners();
	      this._removeListeners = this._server = null;

	      //
	      // The HTTP/S server was created internally. Close it, and rely on its
	      // `'close'` event.
	      //
	      server.close(() => {
	        emitClose(this);
	      });
	    }
	  }

	  /**
	   * See if a given request should be handled by this server instance.
	   *
	   * @param {http.IncomingMessage} req Request object to inspect
	   * @return {Boolean} `true` if the request is valid, else `false`
	   * @public
	   */
	  shouldHandle(req) {
	    if (this.options.path) {
	      const index = req.url.indexOf('?');
	      const pathname = index !== -1 ? req.url.slice(0, index) : req.url;

	      if (pathname !== this.options.path) return false;
	    }

	    return true;
	  }

	  /**
	   * Handle a HTTP Upgrade request.
	   *
	   * @param {http.IncomingMessage} req The request object
	   * @param {Duplex} socket The network socket between the server and client
	   * @param {Buffer} head The first packet of the upgraded stream
	   * @param {Function} cb Callback
	   * @public
	   */
	  handleUpgrade(req, socket, head, cb) {
	    socket.on('error', socketOnError);

	    const key = req.headers['sec-websocket-key'];
	    const upgrade = req.headers.upgrade;
	    const version = +req.headers['sec-websocket-version'];

	    if (req.method !== 'GET') {
	      const message = 'Invalid HTTP method';
	      abortHandshakeOrEmitwsClientError(this, req, socket, 405, message);
	      return;
	    }

	    if (upgrade === undefined || upgrade.toLowerCase() !== 'websocket') {
	      const message = 'Invalid Upgrade header';
	      abortHandshakeOrEmitwsClientError(this, req, socket, 400, message);
	      return;
	    }

	    if (key === undefined || !keyRegex.test(key)) {
	      const message = 'Missing or invalid Sec-WebSocket-Key header';
	      abortHandshakeOrEmitwsClientError(this, req, socket, 400, message);
	      return;
	    }

	    if (version !== 13 && version !== 8) {
	      const message = 'Missing or invalid Sec-WebSocket-Version header';
	      abortHandshakeOrEmitwsClientError(this, req, socket, 400, message, {
	        'Sec-WebSocket-Version': '13, 8'
	      });
	      return;
	    }

	    if (!this.shouldHandle(req)) {
	      abortHandshake(socket, 400);
	      return;
	    }

	    const secWebSocketProtocol = req.headers['sec-websocket-protocol'];
	    let protocols = new Set();

	    if (secWebSocketProtocol !== undefined) {
	      try {
	        protocols = subprotocol.parse(secWebSocketProtocol);
	      } catch (err) {
	        const message = 'Invalid Sec-WebSocket-Protocol header';
	        abortHandshakeOrEmitwsClientError(this, req, socket, 400, message);
	        return;
	      }
	    }

	    const secWebSocketExtensions = req.headers['sec-websocket-extensions'];
	    const extensions = {};

	    if (
	      this.options.perMessageDeflate &&
	      secWebSocketExtensions !== undefined
	    ) {
	      const perMessageDeflate = new PerMessageDeflate({
	        ...this.options.perMessageDeflate,
	        isServer: true,
	        maxPayload: this.options.maxPayload
	      });

	      try {
	        const offers = extension.parse(secWebSocketExtensions);

	        if (offers[PerMessageDeflate.extensionName]) {
	          perMessageDeflate.accept(offers[PerMessageDeflate.extensionName]);
	          extensions[PerMessageDeflate.extensionName] = perMessageDeflate;
	        }
	      } catch (err) {
	        const message =
	          'Invalid or unacceptable Sec-WebSocket-Extensions header';
	        abortHandshakeOrEmitwsClientError(this, req, socket, 400, message);
	        return;
	      }
	    }

	    //
	    // Optionally call external client verification handler.
	    //
	    if (this.options.verifyClient) {
	      const info = {
	        origin:
	          req.headers[`${version === 8 ? 'sec-websocket-origin' : 'origin'}`],
	        secure: !!(req.socket.authorized || req.socket.encrypted),
	        req
	      };

	      if (this.options.verifyClient.length === 2) {
	        this.options.verifyClient(info, (verified, code, message, headers) => {
	          if (!verified) {
	            return abortHandshake(socket, code || 401, message, headers);
	          }

	          this.completeUpgrade(
	            extensions,
	            key,
	            protocols,
	            req,
	            socket,
	            head,
	            cb
	          );
	        });
	        return;
	      }

	      if (!this.options.verifyClient(info)) return abortHandshake(socket, 401);
	    }

	    this.completeUpgrade(extensions, key, protocols, req, socket, head, cb);
	  }

	  /**
	   * Upgrade the connection to WebSocket.
	   *
	   * @param {Object} extensions The accepted extensions
	   * @param {String} key The value of the `Sec-WebSocket-Key` header
	   * @param {Set} protocols The subprotocols
	   * @param {http.IncomingMessage} req The request object
	   * @param {Duplex} socket The network socket between the server and client
	   * @param {Buffer} head The first packet of the upgraded stream
	   * @param {Function} cb Callback
	   * @throws {Error} If called more than once with the same socket
	   * @private
	   */
	  completeUpgrade(extensions, key, protocols, req, socket, head, cb) {
	    //
	    // Destroy the socket if the client has already sent a FIN packet.
	    //
	    if (!socket.readable || !socket.writable) return socket.destroy();

	    if (socket[kWebSocket]) {
	      throw new Error(
	        'server.handleUpgrade() was called more than once with the same ' +
	          'socket, possibly due to a misconfiguration'
	      );
	    }

	    if (this._state > RUNNING) return abortHandshake(socket, 503);

	    const digest = createHash('sha1')
	      .update(key + GUID)
	      .digest('base64');

	    const headers = [
	      'HTTP/1.1 101 Switching Protocols',
	      'Upgrade: websocket',
	      'Connection: Upgrade',
	      `Sec-WebSocket-Accept: ${digest}`
	    ];

	    const ws = new this.options.WebSocket(null, undefined, this.options);

	    if (protocols.size) {
	      //
	      // Optionally call external protocol selection handler.
	      //
	      const protocol = this.options.handleProtocols
	        ? this.options.handleProtocols(protocols, req)
	        : protocols.values().next().value;

	      if (protocol) {
	        headers.push(`Sec-WebSocket-Protocol: ${protocol}`);
	        ws._protocol = protocol;
	      }
	    }

	    if (extensions[PerMessageDeflate.extensionName]) {
	      const params = extensions[PerMessageDeflate.extensionName].params;
	      const value = extension.format({
	        [PerMessageDeflate.extensionName]: [params]
	      });
	      headers.push(`Sec-WebSocket-Extensions: ${value}`);
	      ws._extensions = extensions;
	    }

	    //
	    // Allow external modification/inspection of handshake headers.
	    //
	    this.emit('headers', headers, req);

	    socket.write(headers.concat('\r\n').join('\r\n'));
	    socket.removeListener('error', socketOnError);

	    ws.setSocket(socket, head, {
	      allowSynchronousEvents: this.options.allowSynchronousEvents,
	      maxBufferedChunks: this.options.maxBufferedChunks,
	      maxFragments: this.options.maxFragments,
	      maxPayload: this.options.maxPayload,
	      skipUTF8Validation: this.options.skipUTF8Validation
	    });

	    if (this.clients) {
	      this.clients.add(ws);
	      ws.on('close', () => {
	        this.clients.delete(ws);

	        if (this._shouldEmitClose && !this.clients.size) {
	          process.nextTick(emitClose, this);
	        }
	      });
	    }

	    cb(ws, req);
	  }
	}

	websocketServer = WebSocketServer;

	/**
	 * Add event listeners on an `EventEmitter` using a map of <event, listener>
	 * pairs.
	 *
	 * @param {EventEmitter} server The event emitter
	 * @param {Object.<String, Function>} map The listeners to add
	 * @return {Function} A function that will remove the added listeners when
	 *     called
	 * @private
	 */
	function addListeners(server, map) {
	  for (const event of Object.keys(map)) server.on(event, map[event]);

	  return function removeListeners() {
	    for (const event of Object.keys(map)) {
	      server.removeListener(event, map[event]);
	    }
	  };
	}

	/**
	 * Emit a `'close'` event on an `EventEmitter`.
	 *
	 * @param {EventEmitter} server The event emitter
	 * @private
	 */
	function emitClose(server) {
	  server._state = CLOSED;
	  server.emit('close');
	}

	/**
	 * Handle socket errors.
	 *
	 * @private
	 */
	function socketOnError() {
	  this.destroy();
	}

	/**
	 * Close the connection when preconditions are not fulfilled.
	 *
	 * @param {Duplex} socket The socket of the upgrade request
	 * @param {Number} code The HTTP response status code
	 * @param {String} [message] The HTTP response body
	 * @param {Object} [headers] Additional HTTP response headers
	 * @private
	 */
	function abortHandshake(socket, code, message, headers) {
	  //
	  // The socket is writable unless the user destroyed or ended it before calling
	  // `server.handleUpgrade()` or in the `verifyClient` function, which is a user
	  // error. Handling this does not make much sense as the worst that can happen
	  // is that some of the data written by the user might be discarded due to the
	  // call to `socket.end()` below, which triggers an `'error'` event that in
	  // turn causes the socket to be destroyed.
	  //
	  message = message || http.STATUS_CODES[code];
	  headers = {
	    Connection: 'close',
	    'Content-Type': 'text/html',
	    'Content-Length': Buffer.byteLength(message),
	    ...headers
	  };

	  socket.once('finish', socket.destroy);

	  socket.end(
	    `HTTP/1.1 ${code} ${http.STATUS_CODES[code]}\r\n` +
	      Object.keys(headers)
	        .map((h) => `${h}: ${headers[h]}`)
	        .join('\r\n') +
	      '\r\n\r\n' +
	      message
	  );
	}

	/**
	 * Emit a `'wsClientError'` event on a `WebSocketServer` if there is at least
	 * one listener for it, otherwise call `abortHandshake()`.
	 *
	 * @param {WebSocketServer} server The WebSocket server
	 * @param {http.IncomingMessage} req The request object
	 * @param {Duplex} socket The socket of the upgrade request
	 * @param {Number} code The HTTP response status code
	 * @param {String} message The HTTP response body
	 * @param {Object} [headers] The HTTP response headers
	 * @private
	 */
	function abortHandshakeOrEmitwsClientError(
	  server,
	  req,
	  socket,
	  code,
	  message,
	  headers
	) {
	  if (server.listenerCount('wsClientError')) {
	    const err = new Error(message);
	    Error.captureStackTrace(err, abortHandshakeOrEmitwsClientError);

	    server.emit('wsClientError', err, socket, req);
	  } else {
	    abortHandshake(socket, code, message, headers);
	  }
	}
	return websocketServer;
}

requireWebsocketServer();

/**!
 * @author Elgato
 * @module elgato/streamdeck
 * @license MIT
 * @copyright Copyright (c) Corsair Memory Inc.
 */

/**
 * Languages supported by Stream Deck.
 */
const supportedLanguages = ["de", "en", "es", "fr", "ja", "ko", "zh_CN", "zh_TW"];

/**
 * Defines the type of argument supplied by Stream Deck.
 */
var RegistrationParameter;
(function (RegistrationParameter) {
    /**
     * Identifies the argument that specifies the web socket port that Stream Deck is listening on.
     */
    RegistrationParameter["Port"] = "-port";
    /**
     * Identifies the argument that supplies information about the Stream Deck and the plugin.
     */
    RegistrationParameter["Info"] = "-info";
    /**
     * Identifies the argument that specifies the unique identifier that can be used when registering the plugin.
     */
    RegistrationParameter["PluginUUID"] = "-pluginUUID";
    /**
     * Identifies the argument that specifies the event to be sent to Stream Deck as part of the registration procedure.
     */
    RegistrationParameter["RegisterEvent"] = "-registerEvent";
})(RegistrationParameter || (RegistrationParameter = {}));

/**
 * Defines the target of a request, i.e. whether the request should update the Stream Deck hardware, Stream Deck software (application), or both, when calling `setImage` and `setState`.
 */
var Target;
(function (Target) {
    /**
     * Hardware and software should be updated as part of the request.
     */
    Target[Target["HardwareAndSoftware"] = 0] = "HardwareAndSoftware";
    /**
     * Hardware only should be updated as part of the request.
     */
    Target[Target["Hardware"] = 1] = "Hardware";
    /**
     * Software only should be updated as part of the request.
     */
    Target[Target["Software"] = 2] = "Software";
})(Target || (Target = {}));

/**
 * Prevents the modification of existing property attributes and values on the value, and all of its child properties, and prevents the addition of new properties.
 * @param value Value to freeze.
 */
function freeze(value) {
    if (value !== undefined && value !== null && typeof value === "object" && !Object.isFrozen(value)) {
        Object.freeze(value);
        Object.values(value).forEach(freeze);
    }
}
/**
 * Gets the value at the specified {@link path}.
 * @param path Path to the property to get.
 * @param source Source object that is being read from.
 * @returns Value of the property.
 */
function get$2(path, source) {
    const props = path.split(".");
    return props.reduce((obj, prop) => obj && obj[prop], source);
}

/**
 * Internalization provider, responsible for managing localizations and translating resources.
 */
class I18nProvider {
    language;
    readTranslations;
    /**
     * Default language to be used when a resource does not exist for the desired language.
     */
    static DEFAULT_LANGUAGE = "en";
    /**
     * Map of localized resources, indexed by their language.
     */
    _translations = new Map();
    /**
     * Initializes a new instance of the {@link I18nProvider} class.
     * @param language The default language to be used when retrieving translations for a given key.
     * @param readTranslations Function responsible for loading translations.
     */
    constructor(language, readTranslations) {
        this.language = language;
        this.readTranslations = readTranslations;
    }
    /**
     * Translates the specified {@link key}, as defined within the resources for the {@link language}. When the key is not found, the default language is checked.
     *
     * Alias of `I18nProvider.translate(string, Language)`
     * @param key Key of the translation.
     * @param language Optional language to get the translation for; otherwise the default language.
     * @returns The translation; otherwise the key.
     */
    t(key, language = this.language) {
        return this.translate(key, language);
    }
    /**
     * Translates the specified {@link key}, as defined within the resources for the {@link language}. When the key is not found, the default language is checked.
     * @param key Key of the translation.
     * @param language Optional language to get the translation for; otherwise the default language.
     * @returns The translation; otherwise the key.
     */
    translate(key, language = this.language) {
        // When the language and default are the same, only check the language.
        if (language === I18nProvider.DEFAULT_LANGUAGE) {
            return get$2(key, this.getTranslations(language))?.toString() || key;
        }
        // Otherwise check the language and default.
        return (get$2(key, this.getTranslations(language))?.toString() ||
            get$2(key, this.getTranslations(I18nProvider.DEFAULT_LANGUAGE))?.toString() ||
            key);
    }
    /**
     * Gets the translations for the specified language.
     * @param language Language whose translations are being retrieved.
     * @returns The translations, otherwise `null`.
     */
    getTranslations(language) {
        let translations = this._translations.get(language);
        if (translations === undefined) {
            translations = supportedLanguages.includes(language) ? this.readTranslations(language) : null;
            freeze(translations);
            this._translations.set(language, translations);
        }
        return translations;
    }
}
/**
 * Parses the localizations from the specified contents, or throws a `TypeError` when unsuccessful.
 * @param contents Contents that represent the stringified JSON containing the localizations.
 * @returns The localizations; otherwise a `TypeError`.
 */
function parseLocalizations(contents) {
    const json = JSON.parse(contents);
    if (json !== undefined && json !== null && typeof json === "object" && "Localization" in json) {
        return json["Localization"];
    }
    throw new TypeError(`Translations must be a JSON object nested under a property named "Localization"`);
}

/**
 * Levels of logging.
 */
var LogLevel;
(function (LogLevel) {
    /**
     * Error message used to indicate an error was thrown, or something critically went wrong.
     */
    LogLevel[LogLevel["ERROR"] = 0] = "ERROR";
    /**
     * Warning message used to indicate something went wrong, but the application is able to recover.
     */
    LogLevel[LogLevel["WARN"] = 1] = "WARN";
    /**
     * Information message for general usage.
     */
    LogLevel[LogLevel["INFO"] = 2] = "INFO";
    /**
     * Debug message used to detail information useful for profiling the applications runtime.
     */
    LogLevel[LogLevel["DEBUG"] = 3] = "DEBUG";
    /**
     * Trace message used to monitor low-level information such as method calls, performance tracking, etc.
     */
    LogLevel[LogLevel["TRACE"] = 4] = "TRACE";
})(LogLevel || (LogLevel = {}));

/**
 * Provides a {@link LogTarget} that logs to the console.
 */
class ConsoleTarget {
    /**
     * @inheritdoc
     */
    write(entry) {
        switch (entry.level) {
            case LogLevel.ERROR:
                console.error(...entry.data);
                break;
            case LogLevel.WARN:
                console.warn(...entry.data);
                break;
            default:
                console.log(...entry.data);
        }
    }
}

// Remove any dependencies on node.
const EOL = "\n";
/**
 * Creates a new string log entry formatter.
 * @param opts Options that defines the type for the formatter.
 * @returns The string {@link LogEntryFormatter}.
 */
function stringFormatter(opts) {
    {
        return (entry) => {
            const { data, level, scope } = entry;
            let prefix = `${new Date().toISOString()} ${LogLevel[level].padEnd(5)} `;
            if (scope) {
                prefix += `${scope}: `;
            }
            return `${prefix}${reduce(data)}`;
        };
    }
}
/**
 * Stringifies the provided data parameters that make up the log entry.
 * @param data Data parameters.
 * @returns The data represented as a single `string`.
 */
function reduce(data) {
    let result = "";
    let previousWasError = false;
    for (const value of data) {
        // When the value is an error, write the stack.
        if (typeof value === "object" && value instanceof Error) {
            result += `${EOL}${value.stack}`;
            previousWasError = true;
            continue;
        }
        // When the previous was an error, write a new line.
        if (previousWasError) {
            result += EOL;
            previousWasError = false;
        }
        result += typeof value === "object" ? JSON.stringify(value) : value;
        result += " ";
    }
    return result.trimEnd();
}

/**
 * Logger capable of forwarding messages to a {@link LogTarget}.
 */
class Logger {
    /**
     * Backing field for the {@link Logger.level}.
     */
    _level;
    /**
     * Options that define the loggers behavior.
     */
    options;
    /**
     * Scope associated with this {@link Logger}.
     */
    scope;
    /**
     * Initializes a new instance of the {@link Logger} class.
     * @param opts Options that define the loggers behavior.
     */
    constructor(opts) {
        this.options = { minimumLevel: LogLevel.TRACE, ...opts };
        this.scope = this.options.scope === undefined || this.options.scope.trim() === "" ? "" : this.options.scope;
        if (typeof this.options.level !== "function") {
            this.setLevel(this.options.level);
        }
    }
    /**
     * Gets the {@link LogLevel}.
     * @returns The {@link LogLevel}.
     */
    get level() {
        if (this._level !== undefined) {
            return this._level;
        }
        return typeof this.options.level === "function" ? this.options.level() : this.options.level;
    }
    /**
     * Creates a scoped logger with the given {@link scope}; logs created by scoped-loggers include their scope to enable their source to be easily identified.
     * @param scope Value that represents the scope of the new logger.
     * @returns The scoped logger, or this instance when {@link scope} is not defined.
     */
    createScope(scope) {
        scope = scope.trim();
        if (scope === "") {
            return this;
        }
        return new Logger({
            ...this.options,
            level: () => this.level,
            scope: this.options.scope ? `${this.options.scope}->${scope}` : scope,
        });
    }
    /**
     * Writes the arguments as a debug log entry.
     * @param data Message or data to log.
     * @returns This instance for chaining.
     */
    debug(...data) {
        return this.write({ level: LogLevel.DEBUG, data, scope: this.scope });
    }
    /**
     * Writes the arguments as error log entry.
     * @param data Message or data to log.
     * @returns This instance for chaining.
     */
    error(...data) {
        return this.write({ level: LogLevel.ERROR, data, scope: this.scope });
    }
    /**
     * Writes the arguments as an info log entry.
     * @param data Message or data to log.
     * @returns This instance for chaining.
     */
    info(...data) {
        return this.write({ level: LogLevel.INFO, data, scope: this.scope });
    }
    /**
     * Sets the log-level that determines which logs should be written. The specified level will be inherited by all scoped loggers unless they have log-level explicitly defined.
     * @param level The log-level that determines which logs should be written; when `undefined`, the level will be inherited from the parent logger, or default to the environment level.
     * @returns This instance for chaining.
     */
    setLevel(level) {
        if (level !== undefined && level > this.options.minimumLevel) {
            this._level = LogLevel.INFO;
            this.warn(`Log level cannot be set to ${LogLevel[level]} whilst not in debug mode.`);
        }
        else {
            this._level = level;
        }
        return this;
    }
    /**
     * Writes the arguments as a trace log entry.
     * @param data Message or data to log.
     * @returns This instance for chaining.
     */
    trace(...data) {
        return this.write({ level: LogLevel.TRACE, data, scope: this.scope });
    }
    /**
     * Writes the arguments as a warning log entry.
     * @param data Message or data to log.
     * @returns This instance for chaining.
     */
    warn(...data) {
        return this.write({ level: LogLevel.WARN, data, scope: this.scope });
    }
    /**
     * Writes the log entry.
     * @param entry Log entry to write.
     * @returns This instance for chaining.
     */
    write(entry) {
        if (entry.level <= this.level) {
            this.options.targets.forEach((t) => t.write(entry));
        }
        return this;
    }
}

// Polyfill, explicit resource management https://www.typescriptlang.org/docs/handbook/release-notes/typescript-5-2.html#using-declarations-and-explicit-resource-management
// eslint-disable-next-line @typescript-eslint/no-explicit-any
Symbol.dispose ??= Symbol("Symbol.dispose");
/**
 * Creates a {@link IDisposable} that defers the disposing to the {@link dispose} function; disposing is guarded so that it may only occur once.
 * @param dispose Function responsible for disposing.
 * @returns Disposable whereby the disposing is delegated to the {@link dispose}  function.
 */
function deferredDisposable(dispose) {
    let isDisposed = false;
    const guardedDispose = () => {
        if (!isDisposed) {
            dispose();
            isDisposed = true;
        }
    };
    return {
        [Symbol.dispose]: guardedDispose,
        dispose: guardedDispose,
    };
}

/**
 * An event emitter that enables the listening for, and emitting of, events.
 */
class EventEmitter {
    /**
     * Underlying collection of events and their listeners.
     */
    events = new Map();
    /**
     * Adds the event {@link listener} for the event named {@link eventName}.
     * @param eventName Name of the event.
     * @param listener Event handler function.
     * @returns This instance with the {@link listener} added.
     */
    addListener(eventName, listener) {
        return this.on(eventName, listener);
    }
    /**
     * Adds the event {@link listener} for the event named {@link eventName}, and returns a disposable capable of removing the event listener.
     * @param eventName Name of the event.
     * @param listener Event handler function.
     * @returns A disposable that removes the listener when disposed.
     */
    disposableOn(eventName, listener) {
        this.addListener(eventName, listener);
        return deferredDisposable(() => this.removeListener(eventName, listener));
    }
    /**
     * Emits the {@link eventName}, invoking all event listeners with the specified {@link args}.
     * @param eventName Name of the event.
     * @param args Arguments supplied to each event listener.
     * @returns `true` when there was a listener associated with the event; otherwise `false`.
     */
    emit(eventName, ...args) {
        const listeners = this.events.get(eventName);
        if (listeners === undefined) {
            return false;
        }
        for (let i = 0; i < listeners.length;) {
            const { listener, once } = listeners[i];
            if (once) {
                listeners.splice(i, 1);
            }
            else {
                i++;
            }
            listener(...args);
        }
        return true;
    }
    /**
     * Gets the event names with event listeners.
     * @returns Event names.
     */
    eventNames() {
        return Array.from(this.events.keys());
    }
    /**
     * Gets the number of event listeners for the event named {@link eventName}. When a {@link listener} is defined, only matching event listeners are counted.
     * @param eventName Name of the event.
     * @param listener Optional event listener to count.
     * @returns Number of event listeners.
     */
    listenerCount(eventName, listener) {
        const listeners = this.events.get(eventName);
        if (listeners === undefined || listener == undefined) {
            return listeners?.length || 0;
        }
        let count = 0;
        listeners.forEach((ev) => {
            if (ev.listener === listener) {
                count++;
            }
        });
        return count;
    }
    /**
     * Gets the event listeners for the event named {@link eventName}.
     * @param eventName Name of the event.
     * @returns The event listeners.
     */
    listeners(eventName) {
        return Array.from(this.events.get(eventName) || []).map(({ listener }) => listener);
    }
    /**
     * Removes the event {@link listener} for the event named {@link eventName}.
     * @param eventName Name of the event.
     * @param listener Event handler function.
     * @returns This instance with the event {@link listener} removed.
     */
    off(eventName, listener) {
        const listeners = this.events.get(eventName) || [];
        for (let i = listeners.length - 1; i >= 0; i--) {
            if (listeners[i].listener === listener) {
                listeners.splice(i, 1);
            }
        }
        return this;
    }
    /**
     * Adds the event {@link listener} for the event named {@link eventName}.
     * @param eventName Name of the event.
     * @param listener Event handler function.
     * @returns This instance with the event {@link listener} added.
     */
    on(eventName, listener) {
        return this.add(eventName, (listeners) => listeners.push({ listener }));
    }
    /**
     * Adds the **one-time** event {@link listener} for the event named {@link eventName}.
     * @param eventName Name of the event.
     * @param listener Event handler function.
     * @returns This instance with the event {@link listener} added.
     */
    once(eventName, listener) {
        return this.add(eventName, (listeners) => listeners.push({ listener, once: true }));
    }
    /**
     * Adds the event {@link listener} to the beginning of the listeners for the event named {@link eventName}.
     * @param eventName Name of the event.
     * @param listener Event handler function.
     * @returns This instance with the event {@link listener} prepended.
     */
    prependListener(eventName, listener) {
        return this.add(eventName, (listeners) => listeners.splice(0, 0, { listener }));
    }
    /**
     * Adds the **one-time** event {@link listener} to the beginning of the listeners for the event named {@link eventName}.
     * @param eventName Name of the event.
     * @param listener Event handler function.
     * @returns This instance with the event {@link listener} prepended.
     */
    prependOnceListener(eventName, listener) {
        return this.add(eventName, (listeners) => listeners.splice(0, 0, { listener, once: true }));
    }
    /**
     * Removes all event listeners for the event named {@link eventName}.
     * @param eventName Name of the event.
     * @returns This instance with the event listeners removed
     */
    removeAllListeners(eventName) {
        this.events.delete(eventName);
        return this;
    }
    /**
     * Removes the event {@link listener} for the event named {@link eventName}.
     * @param eventName Name of the event.
     * @param listener Event handler function.
     * @returns This instance with the event {@link listener} removed.
     */
    removeListener(eventName, listener) {
        return this.off(eventName, listener);
    }
    /**
     * Adds the event {@link listener} for the event named {@link eventName}.
     * @param eventName Name of the event.
     * @param fn Function responsible for adding the new event handler function.
     * @returns This instance with event {@link listener} added.
     */
    add(eventName, fn) {
        let listeners = this.events.get(eventName);
        if (listeners === undefined) {
            listeners = [];
            this.events.set(eventName, listeners);
        }
        fn(listeners);
        return this;
    }
}

/**
 * Determines whether the specified {@link value} is a {@link RawMessageResponse}.
 * @param value Value.
 * @returns `true` when the value of a {@link RawMessageResponse}; otherwise `false`.
 */
function isRequest(value) {
    return isMessage(value, "request") && has(value, "unidirectional", "boolean");
}
/**
 * Determines whether the specified {@link value} is a {@link RawMessageResponse}.
 * @param value Value.
 * @returns `true` when the value of a {@link RawMessageResponse; otherwise `false`.
 */
function isResponse(value) {
    return isMessage(value, "response") && has(value, "status", "number");
}
/**
 * Determines whether the specified {@link value} is a message of type {@link type}.
 * @param value Value.
 * @param type Message type.
 * @returns `true` when the value of a {@link Message} of type {@link type}; otherwise `false`.
 */
function isMessage(value, type) {
    // The value should be an object.
    if (value === undefined || value === null || typeof value !== "object") {
        return false;
    }
    // The value should have a __type property of "response".
    if (!("__type" in value) || value.__type !== type) {
        return false;
    }
    // The value should should have at least an id, status, and path1.
    return has(value, "id", "string") && has(value, "path", "string");
}
/**
 * Determines whether the specified {@link key} exists in {@link obj}, and is typeof {@link type}.
 * @param obj Object to check.
 * @param key key to check for.
 * @param type Expected type.
 * @returns `true` when the {@link key} exists in the {@link obj}, and is typeof {@link type}.
 */
function has(obj, key, type) {
    return key in obj && typeof obj[key] === type;
}

/**
 * Message responder responsible for responding to a request.
 */
class MessageResponder {
    request;
    proxy;
    /**
     * Indicates whether a response has already been sent in relation to the response.
     */
    _responded = false;
    /**
     * Initializes a new instance of the {@link MessageResponder} class.
     * @param request The request the response is associated with.
     * @param proxy Proxy responsible for forwarding the response to the client.
     */
    constructor(request, proxy) {
        this.request = request;
        this.proxy = proxy;
    }
    /**
     * Indicates whether a response can be sent.
     * @returns `true` when a response has not yet been set.
     */
    get canRespond() {
        return !this._responded;
    }
    /**
     * Sends a failure response with a status code of `500`.
     * @param body Optional response body.
     * @returns Promise fulfilled once the response has been sent.
     */
    fail(body) {
        return this.send(500, body);
    }
    /**
     * Sends the {@link body} as a response with the {@link status}
     * @param status Response status.
     * @param body Optional response body.
     * @returns Promise fulfilled once the response has been sent.
     */
    async send(status, body) {
        if (this.canRespond) {
            await this.proxy({
                __type: "response",
                id: this.request.id,
                path: this.request.path,
                body,
                status,
            });
            this._responded = true;
        }
    }
    /**
     * Sends a success response with a status code of `200`.
     * @param body Optional response body.
     * @returns Promise fulfilled once the response has been sent.
     */
    success(body) {
        return this.send(200, body);
    }
}

/**
 * Default request timeout.
 */
const DEFAULT_TIMEOUT = 5000;
const PUBLIC_PATH_PREFIX = "public:";
const INTERNAL_PATH_PREFIX = "internal:";
/**
 * Message gateway responsible for sending, routing, and receiving requests and responses.
 */
class MessageGateway extends EventEmitter {
    proxy;
    actionProvider;
    /**
     * Requests with pending responses.
     */
    requests = new Map();
    /**
     * Registered routes, and their respective handlers.
     */
    routes = new EventEmitter();
    /**
     * Initializes a new instance of the {@link MessageGateway} class.
     * @param proxy Proxy capable of sending messages to the plugin / property inspector.
     * @param actionProvider Action provider responsible for retrieving actions associated with source messages.
     */
    constructor(proxy, actionProvider) {
        super();
        this.proxy = proxy;
        this.actionProvider = actionProvider;
    }
    /**
     * Sends the {@link requestOrPath} to the server; the server should be listening on {@link MessageGateway.route}.
     * @param requestOrPath The request, or the path of the request.
     * @param bodyOrUndefined Request body, or moot when constructing the request with {@link MessageRequestOptions}.
     * @returns The response.
     */
    async fetch(requestOrPath, bodyOrUndefined) {
        const id = crypto.randomUUID();
        const { body, path, timeout = DEFAULT_TIMEOUT, unidirectional = false, } = typeof requestOrPath === "string" ? { body: bodyOrUndefined, path: requestOrPath } : requestOrPath;
        // Initialize the response handler.
        const response = new Promise((resolve) => {
            this.requests.set(id, (res) => {
                if (res.status !== 408) {
                    clearTimeout(timeoutMonitor);
                }
                resolve(res);
            });
        });
        // Start the timeout, and send the request.
        const timeoutMonitor = setTimeout(() => this.handleResponse({ __type: "response", id, path, status: 408 }), timeout);
        const accepted = await this.proxy({
            __type: "request",
            body,
            id,
            path,
            unidirectional,
        });
        // When the server did not accept the request, return a 406.
        if (!accepted) {
            this.handleResponse({ __type: "response", id, path, status: 406 });
        }
        return response;
    }
    /**
     * Attempts to process the specified {@link message}.
     * @param message Message to process.
     * @returns `true` when the {@link message} was processed by this instance; otherwise `false`.
     */
    async process(message) {
        if (isRequest(message.payload)) {
            // Server-side handling.
            const action = this.actionProvider(message);
            if (await this.handleRequest(action, message.payload)) {
                return;
            }
            this.emit("unhandledRequest", message);
        }
        else if (isResponse(message.payload) && this.handleResponse(message.payload)) {
            // Response handled successfully.
            return;
        }
        this.emit("unhandledMessage", message);
    }
    /**
     * Maps the specified {@link path} to the {@link handler}, allowing for requests from the client.
     * @param path Path used to identify the route.
     * @param handler Handler to be invoked when the request is received.
     * @param options Optional routing configuration.
     * @returns Disposable capable of removing the route handler.
     */
    route(path, handler, options) {
        options = { filter: () => true, ...options };
        return this.routes.disposableOn(path, async (ev) => {
            if (options?.filter && options.filter(ev.request.action)) {
                await ev.routed();
                try {
                    // Invoke the handler; when data was returned, propagate it as part of the response (if there wasn't already a response).
                    const result = await handler(ev.request, ev.responder);
                    if (result !== undefined) {
                        await ev.responder.send(200, result);
                    }
                }
                catch (err) {
                    // Respond with an error before throwing.
                    await ev.responder.send(500);
                    throw err;
                }
            }
        });
    }
    /**
     * Handles inbound requests.
     * @param action Action associated with the request.
     * @param source The request.
     * @returns `true` when the request was handled; otherwise `false`.
     */
    async handleRequest(action, source) {
        const responder = new MessageResponder(source, this.proxy);
        const request = {
            action,
            path: source.path,
            unidirectional: source.unidirectional,
            body: source.body,
        };
        // Get handlers of the path, and invoke them; filtering is applied by the handlers themselves
        let routed = false;
        const routes = this.routes.listeners(source.path);
        for (const route of routes) {
            await route({
                request,
                responder,
                routed: async () => {
                    // Flags the path as handled, sending an immediate 202 if the request was unidirectional.
                    if (request.unidirectional) {
                        await responder.send(202);
                    }
                    routed = true;
                },
            });
        }
        // The request was successfully routed, so fallback to a 200.
        if (routed) {
            await responder.send(200);
            return true;
        }
        // When there were no applicable routes, return not-handled.
        await responder.send(501);
        return false;
    }
    /**
     * Handles inbound response.
     * @param res The response.
     * @returns `true` when the response was handled; otherwise `false`.
     */
    handleResponse(res) {
        const handler = this.requests.get(res.id);
        this.requests.delete(res.id);
        // Determine if there is a request pending a response.
        if (handler) {
            handler(new MessageResponse(res));
            return true;
        }
        return false;
    }
}
/**
 * Message response, received from the server.
 */
class MessageResponse {
    /**
     * Body of the response.
     */
    body;
    /**
     * Status of the response.
     * - `200` the request was successful.
     * - `202` the request was unidirectional, and does not have a response.
     * - `406` the request could not be accepted by the server.
     * - `408` the request timed-out.
     * - `500` the request failed.
     * - `501` the request is not implemented by the server, and could not be fulfilled.
     */
    status;
    /**
     * Initializes a new instance of the {@link MessageResponse} class.
     * @param res The status code, or the response.
     */
    constructor(res) {
        this.body = res.body;
        this.status = res.status;
    }
    /**
     * Indicates whether the request was successful.
     * @returns `true` when the status indicates a success; otherwise `false`.
     */
    get ok() {
        return this.status >= 200 && this.status < 300;
    }
}

const LOGGER_WRITE_PATH = `${INTERNAL_PATH_PREFIX}logger.write`;
/**
 * Registers a route handler on the router, propagating any log entries to the specified logger for writing.
 * @param router Router to receive inbound log entries on.
 * @param logger Logger responsible for logging log entries.
 */
function registerCreateLogEntryRoute(router, logger) {
    router.route(LOGGER_WRITE_PATH, (req, res) => {
        if (req.body === undefined) {
            return res.fail();
        }
        const { level, message, scope } = req.body;
        if (level === undefined) {
            return res.fail();
        }
        logger.write({ level, data: [message], scope });
        return res.success();
    });
}

/**
 * Provides information for events received from Stream Deck.
 */
class Event {
    /**
     * Event that occurred.
     */
    type;
    /**
     * Initializes a new instance of the {@link Event} class.
     * @param source Source of the event, i.e. the original message from Stream Deck.
     */
    constructor(source) {
        this.type = source.event;
    }
}

/**
 * Provides information for an event relating to an action.
 */
class ActionWithoutPayloadEvent extends Event {
    action;
    /**
     * Initializes a new instance of the {@link ActionWithoutPayloadEvent} class.
     * @param action Action that raised the event.
     * @param source Source of the event, i.e. the original message from Stream Deck.
     */
    constructor(action, source) {
        super(source);
        this.action = action;
    }
}
/**
 * Provides information for an event relating to an action.
 */
class ActionEvent extends ActionWithoutPayloadEvent {
    /**
     * Provides additional information about the event that occurred, e.g. how many `ticks` the dial was rotated, the current `state` of the action, etc.
     */
    payload;
    /**
     * Initializes a new instance of the {@link ActionEvent} class.
     * @param action Action that raised the event.
     * @param source Source of the event, i.e. the original message from Stream Deck.
     */
    constructor(action, source) {
        super(action, source);
        this.payload = source.payload;
    }
}

/**
 * Provides event information for when the plugin received the global settings.
 */
class DidReceiveGlobalSettingsEvent extends Event {
    /**
     * Settings associated with the event.
     */
    settings;
    /**
     * Initializes a new instance of the {@link DidReceiveGlobalSettingsEvent} class.
     * @param source Source of the event, i.e. the original message from Stream Deck.
     */
    constructor(source) {
        super(source);
        this.settings = source.payload.settings;
    }
}

/**
 * Provides a wrapper around a value that is lazily instantiated.
 */
class Lazy {
    /**
     * Private backing field for {@link Lazy.value}.
     */
    #value = undefined;
    /**
     * Factory responsible for instantiating the value.
     */
    #valueFactory;
    /**
     * Initializes a new instance of the {@link Lazy} class.
     * @param valueFactory The factory responsible for instantiating the value.
     */
    constructor(valueFactory) {
        this.#valueFactory = valueFactory;
    }
    /**
     * Gets the value.
     * @returns The value.
     */
    get value() {
        if (this.#value === undefined) {
            this.#value = this.#valueFactory();
        }
        return this.#value;
    }
}

/**
 * Wraps an underlying Promise{T}, exposing the resolve and reject delegates as methods, allowing for it to be awaited, resolved, or rejected externally.
 */
class PromiseCompletionSource {
    /**
     * The underlying promise that this instance is managing.
     */
    _promise;
    /**
     * Delegate used to reject the promise.
     */
    _reject;
    /**
     * Delegate used to resolve the promise.
     */
    _resolve;
    /**
     * Wraps an underlying Promise{T}, exposing the resolve and reject delegates as methods, allowing for it to be awaited, resolved, or rejected externally.
     */
    constructor() {
        this._promise = new Promise((resolve, reject) => {
            this._resolve = resolve;
            this._reject = reject;
        });
    }
    /**
     * Gets the underlying promise being managed by this instance.
     * @returns The promise.
     */
    get promise() {
        return this._promise;
    }
    /**
     * Rejects the promise, causing any awaited calls to throw.
     * @param reason The reason for rejecting the promise.
     */
    setException(reason) {
        if (this._reject) {
            this._reject(reason);
        }
    }
    /**
     * Sets the result of the underlying promise, allowing any awaited calls to continue invocation.
     * @param value The value to resolve the promise with.
     */
    setResult(value) {
        if (this._resolve) {
            this._resolve(value);
        }
    }
}

/**
 * Provides information for a version, as parsed from a string denoted as a collection of numbers separated by a period, for example `1.45.2`, `4.0.2.13098`. Parsing is opinionated
 * and strings should strictly conform to the format `{major}[.{minor}[.{patch}[.{build}]]]`; version numbers that form the version are optional, and when `undefined` will default to
 * 0, for example the `minor`, `patch`, or `build` number may be omitted.
 *
 * NB: This implementation should be considered fit-for-purpose, and should be used sparing.
 */
class Version {
    /**
     * Build version number.
     */
    build;
    /**
     * Major version number.
     */
    major;
    /**
     * Minor version number.
     */
    minor;
    /**
     * Patch version number.
     */
    patch;
    /**
     * Initializes a new instance of the {@link Version} class.
     * @param value Value to parse the version from.
     */
    constructor(value) {
        const result = value.match(/^(0|[1-9]\d*)(?:\.(0|[1-9]\d*))?(?:\.(0|[1-9]\d*))?(?:\.(0|[1-9]\d*))?$/);
        if (result === null) {
            throw new Error(`Invalid format; expected "{major}[.{minor}[.{patch}[.{build}]]]" but was "${value}"`);
        }
        [, this.major, this.minor, this.patch, this.build] = [...result.map((value) => parseInt(value) || 0)];
    }
    /**
     * Compares this instance to the {@link other} {@link Version}.
     * @param other The {@link Version} to compare to.
     * @returns `-1` when this instance is less than the {@link other}, `1` when this instance is greater than {@link other}, otherwise `0`.
     */
    compareTo(other) {
        const segments = ({ major, minor, build, patch }) => [major, minor, build, patch];
        const thisSegments = segments(this);
        const otherSegments = segments(other);
        for (let i = 0; i < 4; i++) {
            if (thisSegments[i] < otherSegments[i]) {
                return -1;
            }
            else if (thisSegments[i] > otherSegments[i]) {
                return 1;
            }
        }
        return 0;
    }
    /** @inheritdoc */
    toString() {
        return `${this.major}.${this.minor}`;
    }
}

let __isDebugMode = undefined;
/**
 * Determines whether the current plugin is running in a debug environment; this is determined by the command-line arguments supplied to the plugin by Stream. Specifically, the result
 * is `true` when  either `--inspect`, `--inspect-brk` or `--inspect-port` are present as part of the processes' arguments.
 * @returns `true` when the plugin is running in debug mode; otherwise `false`.
 */
function isDebugMode() {
    if (__isDebugMode === undefined) {
        __isDebugMode = process.execArgv.some((arg) => {
            const name = arg.split("=")[0];
            return name === "--inspect" || name === "--inspect-brk" || name === "--inspect-port";
        });
    }
    return __isDebugMode;
}
/**
 * Gets the plugin's unique-identifier from the current working directory.
 * @returns The plugin's unique-identifier.
 */
function getPluginUUID() {
    const name = path.basename(process.cwd());
    const suffixIndex = name.lastIndexOf(".sdPlugin");
    return suffixIndex < 0 ? name : name.substring(0, suffixIndex);
}

/**
 * Provides a {@link LogTarget} capable of logging to a local file system.
 */
class FileTarget {
    options;
    /**
     * File path where logs will be written.
     */
    filePath;
    /**
     * Current size of the logs that have been written to the {@link FileTarget.filePath}.
     */
    size = 0;
    /**
     * Initializes a new instance of the {@link FileTarget} class.
     * @param options Options that defines how logs should be written to the local file system.
     */
    constructor(options) {
        this.options = options;
        this.filePath = this.getLogFilePath();
        this.reIndex();
    }
    /**
     * @inheritdoc
     */
    write(entry) {
        const fd = fs.openSync(this.filePath, "a");
        try {
            const msg = this.options.format(entry);
            fs.writeSync(fd, msg + "\n");
            this.size += msg.length;
        }
        finally {
            fs.closeSync(fd);
        }
        if (this.size >= this.options.maxSize) {
            this.reIndex();
            this.size = 0;
        }
    }
    /**
     * Gets the file path to an indexed log file.
     * @param index Optional index of the log file to be included as part of the file name.
     * @returns File path that represents the indexed log file.
     */
    getLogFilePath(index = 0) {
        return path.join(this.options.dest, `${this.options.fileName}.${index}.log`);
    }
    /**
     * Gets the log files associated with this file target, including past and present.
     * @returns Log file entries.
     */
    getLogFiles() {
        const regex = /^\.(\d+)\.log$/;
        return fs
            .readdirSync(this.options.dest, { withFileTypes: true })
            .reduce((prev, entry) => {
            if (entry.isDirectory() || entry.name.indexOf(this.options.fileName) < 0) {
                return prev;
            }
            const match = entry.name.substring(this.options.fileName.length).match(regex);
            if (match?.length !== 2) {
                return prev;
            }
            prev.push({
                path: path.join(this.options.dest, entry.name),
                index: parseInt(match[1]),
            });
            return prev;
        }, [])
            .sort(({ index: a }, { index: b }) => {
            return a < b ? -1 : a > b ? 1 : 0;
        });
    }
    /**
     * Re-indexes the existing log files associated with this file target, removing old log files whose index exceeds the {@link FileTargetOptions.maxFileCount}, and renaming the
     * remaining log files, leaving index "0" free for a new log file.
     */
    reIndex() {
        // When the destination directory is new, create it, and return.
        if (!fs.existsSync(this.options.dest)) {
            fs.mkdirSync(this.options.dest);
            return;
        }
        const logFiles = this.getLogFiles();
        for (let i = logFiles.length - 1; i >= 0; i--) {
            const log = logFiles[i];
            if (i >= this.options.maxFileCount - 1) {
                fs.rmSync(log.path);
            }
            else {
                fs.renameSync(log.path, this.getLogFilePath(i + 1));
            }
        }
    }
}

// Log all entires to a log file.
const fileTarget = new FileTarget({
    dest: path.join(cwd(), "logs"),
    fileName: getPluginUUID(),
    format: stringFormatter(),
    maxFileCount: 10,
    maxSize: 50 * 1024 * 1024,
});
// Construct the log targets.
const targets = [fileTarget];
if (isDebugMode()) {
    targets.splice(0, 0, new ConsoleTarget());
}
/**
 * Logger responsible for capturing log messages.
 */
const logger = new Logger({
    level: isDebugMode() ? LogLevel.DEBUG : LogLevel.INFO,
    minimumLevel: isDebugMode() ? LogLevel.TRACE : LogLevel.DEBUG,
    targets,
});
process.once("uncaughtException", (err) => logger.error("Process encountered uncaught exception", err));

/**
 * Provides a connection between the plugin and the Stream Deck allowing for messages to be sent and received.
 */
class Connection extends EventEmitter {
    /**
     * Private backing field for {@link Connection.registrationParameters}.
     */
    _registrationParameters;
    /**
     * Private backing field for {@link Connection.version}.
     */
    _version;
    /**
     * Used to ensure {@link Connection.connect} is invoked as a singleton; `false` when a connection is occurring or established.
     */
    canConnect = true;
    /**
     * Underlying web socket connection.
     */
    connection = new PromiseCompletionSource();
    /**
     * Logger scoped to the connection.
     */
    logger = logger.createScope("Connection");
    /**
     * Underlying connection information provided to the plugin to establish a connection with Stream Deck.
     * @returns The registration parameters.
     */
    get registrationParameters() {
        return (this._registrationParameters ??= this.getRegistrationParameters());
    }
    /**
     * Version of Stream Deck this instance is connected to.
     * @returns The version.
     */
    get version() {
        return (this._version ??= new Version(this.registrationParameters.info.application.version));
    }
    /**
     * Establishes a connection with the Stream Deck, allowing for the plugin to send and receive messages.
     * @returns A promise that is resolved when a connection has been established.
     */
    async connect() {
        // Ensure we only establish a single connection.
        if (this.canConnect) {
            this.canConnect = false;
            const webSocket = new WebSocket(`ws://127.0.0.1:${this.registrationParameters.port}`);
            webSocket.onmessage = (ev) => this.tryEmit(ev);
            webSocket.onopen = () => {
                webSocket.send(JSON.stringify({
                    event: this.registrationParameters.registerEvent,
                    uuid: this.registrationParameters.pluginUUID,
                }));
                // Web socket established a connection with the Stream Deck and the plugin was registered.
                this.connection.setResult(webSocket);
                this.emit("connected", this.registrationParameters.info);
            };
        }
        await this.connection.promise;
    }
    /**
     * Sends the commands to the Stream Deck, once the connection has been established and registered.
     * @param command Command being sent.
     * @returns `Promise` resolved when the command is sent to Stream Deck.
     */
    async send(command) {
        const connection = await this.connection.promise;
        const message = JSON.stringify(command);
        this.logger.trace(message);
        connection.send(message);
    }
    /**
     * Gets the registration parameters, provided by Stream Deck, that provide information to the plugin, including how to establish a connection.
     * @returns Parsed registration parameters.
     */
    getRegistrationParameters() {
        const params = {
            port: undefined,
            info: undefined,
            pluginUUID: undefined,
            registerEvent: undefined,
        };
        const scopedLogger = logger.createScope("RegistrationParameters");
        for (let i = 0; i < process.argv.length - 1; i++) {
            const param = process.argv[i];
            const value = process.argv[++i];
            switch (param) {
                case RegistrationParameter.Port:
                    scopedLogger.debug(`port=${value}`);
                    params.port = value;
                    break;
                case RegistrationParameter.PluginUUID:
                    scopedLogger.debug(`pluginUUID=${value}`);
                    params.pluginUUID = value;
                    break;
                case RegistrationParameter.RegisterEvent:
                    scopedLogger.debug(`registerEvent=${value}`);
                    params.registerEvent = value;
                    break;
                case RegistrationParameter.Info:
                    scopedLogger.debug(`info=${value}`);
                    params.info = JSON.parse(value);
                    break;
                default:
                    i--;
                    break;
            }
        }
        const invalidArgs = [];
        const validate = (name, value) => {
            if (value === undefined) {
                invalidArgs.push(name);
            }
        };
        validate(RegistrationParameter.Port, params.port);
        validate(RegistrationParameter.PluginUUID, params.pluginUUID);
        validate(RegistrationParameter.RegisterEvent, params.registerEvent);
        validate(RegistrationParameter.Info, params.info);
        if (invalidArgs.length > 0) {
            throw new Error(`Unable to establish a connection with Stream Deck, missing command line arguments: ${invalidArgs.join(", ")}`);
        }
        return params;
    }
    /**
     * Attempts to emit the {@link ev} that was received from the {@link Connection.connection}.
     * @param ev Event message data received from Stream Deck.
     */
    tryEmit(ev) {
        try {
            const message = JSON.parse(ev.data.toString());
            if (message.event) {
                this.logger.trace(ev.data.toString());
                this.emit(message.event, message);
            }
            else {
                this.logger.warn(`Received unknown message: ${ev.data}`);
            }
        }
        catch (err) {
            this.logger.error(`Failed to parse message: ${ev.data}`, err);
        }
    }
}
const connection = new Connection();

let manifest$1;
let softwareMinimumVersion;
/**
 * Gets the minimum version that this plugin required, as defined within the manifest.
 * @returns Minimum required version.
 */
function getSoftwareMinimumVersion() {
    return (softwareMinimumVersion ??= new Version(getManifest().Software.MinimumVersion));
}
/**
 * Gets the manifest associated with the plugin.
 * @returns The manifest.
 */
function getManifest() {
    return (manifest$1 ??= readManifest());
}
/**
 * Reads the manifest associated with the plugin from the `manifest.json` file.
 * @returns The manifest.
 */
function readManifest() {
    const path = join(process.cwd(), "manifest.json");
    if (!existsSync(path)) {
        throw new Error("Failed to read manifest.json as the file does not exist.");
    }
    return JSON.parse(readFileSync(path, {
        encoding: "utf-8",
        flag: "r",
    }).toString());
}

/**
 * Provides a read-only iterable collection of items that also acts as a partial polyfill for iterator helpers.
 */
class Enumerable {
    /**
     * Backing function responsible for providing the iterator of items.
     */
    #items;
    /**
     * Backing function for {@link Enumerable.length}.
     */
    #length;
    /**
     * Captured iterator from the underlying iterable; used to fulfil {@link IterableIterator} methods.
     */
    #iterator;
    /**
     * Initializes a new instance of the {@link Enumerable} class.
     * @param source Source that contains the items.
     * @returns The enumerable.
     */
    constructor(source) {
        if (source instanceof Enumerable) {
            // Enumerable
            this.#items = source.#items;
            this.#length = source.#length;
        }
        else if (Array.isArray(source)) {
            // Array
            this.#items = () => source.values();
            this.#length = () => source.length;
        }
        else if (source instanceof Map || source instanceof Set) {
            // Map or Set
            this.#items = () => source.values();
            this.#length = () => source.size;
        }
        else {
            // IterableIterator delegate
            this.#items = source;
            this.#length = () => {
                let i = 0;
                // eslint-disable-next-line @typescript-eslint/no-unused-vars
                for (const _ of this) {
                    i++;
                }
                return i;
            };
        }
    }
    /**
     * Gets the number of items in the enumerable.
     * @returns The number of items.
     */
    get length() {
        return this.#length();
    }
    /**
     * Gets the iterator for the enumerable.
     * @yields The items.
     */
    *[Symbol.iterator]() {
        for (const item of this.#items()) {
            yield item;
        }
    }
    /**
     * Transforms each item within this iterator to an indexed pair, with each pair represented as an array.
     * @returns An iterator of indexed pairs.
     */
    asIndexedPairs() {
        return new Enumerable(function* () {
            let i = 0;
            for (const item of this) {
                yield [i++, item];
            }
        }.bind(this));
    }
    /**
     * Returns an iterator with the first items dropped, up to the specified limit.
     * @param limit The number of elements to drop from the start of the iteration.
     * @returns An iterator of items after the limit.
     */
    drop(limit) {
        if (isNaN(limit) || limit < 0) {
            throw new RangeError("limit must be 0, or a positive number");
        }
        return new Enumerable(function* () {
            let i = 0;
            for (const item of this) {
                if (i++ >= limit) {
                    yield item;
                }
            }
        }.bind(this));
    }
    /**
     * Determines whether all items satisfy the specified predicate.
     * @param predicate Function that determines whether each item fulfils the predicate.
     * @returns `true` when all items satisfy the predicate; otherwise `false`.
     */
    every(predicate) {
        for (const item of this) {
            if (!predicate(item)) {
                return false;
            }
        }
        return true;
    }
    /**
     * Returns an iterator of items that meet the specified predicate..
     * @param predicate Function that determines which items to filter.
     * @returns An iterator of filtered items.
     */
    filter(predicate) {
        return new Enumerable(function* () {
            for (const item of this) {
                if (predicate(item)) {
                    yield item;
                }
            }
        }.bind(this));
    }
    /**
     * Finds the first item that satisfies the specified predicate.
     * @param predicate Predicate to match items against.
     * @returns The first item that satisfied the predicate; otherwise `undefined`.
     */
    find(predicate) {
        for (const item of this) {
            if (predicate(item)) {
                return item;
            }
        }
    }
    /**
     * Finds the last item that satisfies the specified predicate.
     * @param predicate Predicate to match items against.
     * @returns The first item that satisfied the predicate; otherwise `undefined`.
     */
    findLast(predicate) {
        let result = undefined;
        for (const item of this) {
            if (predicate(item)) {
                result = item;
            }
        }
        return result;
    }
    /**
     * Returns an iterator containing items transformed using the specified mapper function.
     * @param mapper Function responsible for transforming each item.
     * @returns An iterator of transformed items.
     */
    flatMap(mapper) {
        return new Enumerable(function* () {
            for (const item of this) {
                for (const mapped of mapper(item)) {
                    yield mapped;
                }
            }
        }.bind(this));
    }
    /**
     * Iterates over each item, and invokes the specified function.
     * @param fn Function to invoke against each item.
     */
    forEach(fn) {
        for (const item of this) {
            fn(item);
        }
    }
    /**
     * Determines whether the search item exists in the collection exists.
     * @param search Item to search for.
     * @returns `true` when the item was found; otherwise `false`.
     */
    includes(search) {
        return this.some((item) => item === search);
    }
    /**
     * Returns an iterator of mapped items using the mapper function.
     * @param mapper Function responsible for mapping the items.
     * @returns An iterator of mapped items.
     */
    map(mapper) {
        return new Enumerable(function* () {
            for (const item of this) {
                yield mapper(item);
            }
        }.bind(this));
    }
    /**
     * Captures the underlying iterable, if it is not already captured, and gets the next item in the iterator.
     * @param args Optional values to send to the generator.
     * @returns An iterator result of the current iteration; when `done` is `false`, the current `value` is provided.
     */
    next(...args) {
        this.#iterator ??= this.#items();
        const result = this.#iterator.next(...args);
        if (result.done) {
            this.#iterator = undefined;
        }
        return result;
    }
    /**
     * Applies the accumulator function to each item, and returns the result.
     * @param accumulator Function responsible for accumulating all items within the collection.
     * @param initial Initial value supplied to the accumulator.
     * @returns Result of accumulating each value.
     */
    reduce(accumulator, initial) {
        if (this.length === 0) {
            if (initial === undefined) {
                throw new TypeError("Reduce of empty enumerable with no initial value.");
            }
            return initial;
        }
        let result = initial;
        for (const item of this) {
            if (result === undefined) {
                result = item;
            }
            else {
                result = accumulator(result, item);
            }
        }
        return result;
    }
    /**
     * Acts as if a `return` statement is inserted in the generator's body at the current suspended position.
     *
     * Please note, in the context of an {@link Enumerable}, calling {@link Enumerable.return} will clear the captured iterator,
     * if there is one. Subsequent calls to {@link Enumerable.next} will result in re-capturing the underlying iterable, and
     * yielding items from the beginning.
     * @param value Value to return.
     * @returns The value as an iterator result.
     */
    return(value) {
        this.#iterator = undefined;
        return { done: true, value };
    }
    /**
     * Determines whether an item in the collection exists that satisfies the specified predicate.
     * @param predicate Function used to search for an item.
     * @returns `true` when the item was found; otherwise `false`.
     */
    some(predicate) {
        for (const item of this) {
            if (predicate(item)) {
                return true;
            }
        }
        return false;
    }
    /**
     * Returns an iterator with the items, from 0, up to the specified limit.
     * @param limit Limit of items to take.
     * @returns An iterator of items from 0 to the limit.
     */
    take(limit) {
        if (isNaN(limit) || limit < 0) {
            throw new RangeError("limit must be 0, or a positive number");
        }
        return new Enumerable(function* () {
            let i = 0;
            for (const item of this) {
                if (i++ < limit) {
                    yield item;
                }
            }
        }.bind(this));
    }
    /**
     * Acts as if a `throw` statement is inserted in the generator's body at the current suspended position.
     * @param e Error to throw.
     */
    throw(e) {
        throw e;
    }
    /**
     * Converts this iterator to an array.
     * @returns The array of items from this iterator.
     */
    toArray() {
        return Array.from(this);
    }
    /**
     * Converts this iterator to serializable collection.
     * @returns The serializable collection of items.
     */
    toJSON() {
        return this.toArray();
    }
    /**
     * Converts this iterator to a string.
     * @returns The string.
     */
    toString() {
        return `${this.toArray()}`;
    }
}

const __items$1 = new Map();
/**
 * Provides a read-only store of Stream Deck devices.
 */
class ReadOnlyActionStore extends Enumerable {
    /**
     * Initializes a new instance of the {@link ReadOnlyActionStore}.
     */
    constructor() {
        super(__items$1);
    }
    /**
     * Gets the action with the specified identifier.
     * @param id Identifier of action to search for.
     * @returns The action, when present; otherwise `undefined`.
     */
    getActionById(id) {
        return __items$1.get(id);
    }
}
/**
 * Provides a store of Stream Deck actions.
 */
class ActionStore extends ReadOnlyActionStore {
    /**
     * Deletes the action from the store.
     * @param id The action's identifier.
     */
    delete(id) {
        __items$1.delete(id);
    }
    /**
     * Adds the action to the store.
     * @param action The action.
     */
    set(action) {
        __items$1.set(action.id, action);
    }
}
/**
 * Singleton instance of the action store.
 */
const actionStore = new ActionStore();

/**
 * Provides information for events relating to an application.
 */
class ApplicationEvent extends Event {
    /**
     * Monitored application that was launched/terminated.
     */
    application;
    /**
     * Initializes a new instance of the {@link ApplicationEvent} class.
     * @param source Source of the event, i.e. the original message from Stream Deck.
     */
    constructor(source) {
        super(source);
        this.application = source.payload.application;
    }
}

/**
 * Provides information for events relating to a device.
 */
class DeviceEvent extends Event {
    device;
    /**
     * Initializes a new instance of the {@link DeviceEvent} class.
     * @param source Source of the event, i.e. the original message from Stream Deck.
     * @param device Device that event is associated with.
     */
    constructor(source, device) {
        super(source);
        this.device = device;
    }
}

/**
 * Event information received from Stream Deck as part of a deep-link message being routed to the plugin.
 */
class DidReceiveDeepLinkEvent extends Event {
    /**
     * Deep-link URL routed from Stream Deck.
     */
    url;
    /**
     * Initializes a new instance of the {@link DidReceiveDeepLinkEvent} class.
     * @param source Source of the event, i.e. the original message from Stream Deck.
     */
    constructor(source) {
        super(source);
        this.url = new DeepLinkURL(source.payload.url);
    }
}
const PREFIX = "streamdeck://";
/**
 * Provides information associated with a URL received as part of a deep-link message, conforming to the URI syntax defined within RFC-3986 (https://datatracker.ietf.org/doc/html/rfc3986#section-3).
 */
class DeepLinkURL {
    /**
     * Fragment of the URL, with the number sign (#) omitted. For example, a URL of "/test#heading" would result in a {@link DeepLinkURL.fragment} of "heading".
     */
    fragment;
    /**
     * Original URL. For example, a URL of "/test?one=two#heading" would result in a {@link DeepLinkURL.href} of "/test?one=two#heading".
     */
    href;
    /**
     * Path of the URL; the full URL with the query and fragment omitted. For example, a URL of "/test?one=two#heading" would result in a {@link DeepLinkURL.path} of "/test".
     */
    path;
    /**
     * Query of the URL, with the question mark (?) omitted. For example, a URL of "/test?name=elgato&key=123" would result in a {@link DeepLinkURL.query} of "name=elgato&key=123".
     * See also {@link DeepLinkURL.queryParameters}.
     */
    query;
    /**
     * Query string parameters parsed from the URL. See also {@link DeepLinkURL.query}.
     */
    queryParameters;
    /**
     * Initializes a new instance of the {@link DeepLinkURL} class.
     * @param url URL of the deep-link, with the schema and authority omitted.
     */
    constructor(url) {
        const refUrl = new URL(`${PREFIX}${url}`);
        this.fragment = refUrl.hash.substring(1);
        this.href = refUrl.href.substring(PREFIX.length);
        this.path = DeepLinkURL.parsePath(this.href);
        this.query = refUrl.search.substring(1);
        this.queryParameters = refUrl.searchParams;
    }
    /**
     * Parses the {@link DeepLinkURL.path} from the specified {@link href}.
     * @param href Partial URL that contains the path to parse.
     * @returns The path of the URL.
     */
    static parsePath(href) {
        const indexOf = (char) => {
            const index = href.indexOf(char);
            return index >= 0 ? index : href.length;
        };
        return href.substring(0, Math.min(indexOf("?"), indexOf("#")));
    }
}

/**
 * Provides information for an event triggered by a message being sent to the plugin, from the property inspector.
 */
class SendToPluginEvent extends Event {
    action;
    /**
     * Payload sent from the property inspector.
     */
    payload;
    /**
     * Initializes a new instance of the {@link SendToPluginEvent} class.
     * @param action Action that raised the event.
     * @param source Source of the event, i.e. the original message from Stream Deck.
     */
    constructor(action, source) {
        super(source);
        this.action = action;
        this.payload = source.payload;
    }
}

/**
 * Gets the global settings associated with the plugin. Use in conjunction with {@link setGlobalSettings}.
 * @template T The type of global settings associated with the plugin.
 * @returns Promise containing the plugin's global settings.
 */
function getGlobalSettings() {
    return new Promise((resolve) => {
        connection.once("didReceiveGlobalSettings", (ev) => resolve(ev.payload.settings));
        connection.send({
            event: "getGlobalSettings",
            context: connection.registrationParameters.pluginUUID,
        });
    });
}
/**
 * Occurs when the global settings are requested using {@link getGlobalSettings}, or when the the global settings were updated by the property inspector.
 * @template T The type of settings associated with the action.
 * @param listener Function to be invoked when the event occurs.
 * @returns A disposable that, when disposed, removes the listener.
 */
function onDidReceiveGlobalSettings(listener) {
    return connection.disposableOn("didReceiveGlobalSettings", (ev) => listener(new DidReceiveGlobalSettingsEvent(ev)));
}
/**
 * Occurs when the settings associated with an action instance are requested using {@link Action.getSettings}, or when the the settings were updated by the property inspector.
 * @template T The type of settings associated with the action.
 * @param listener Function to be invoked when the event occurs.
 * @returns A disposable that, when disposed, removes the listener.
 */
function onDidReceiveSettings(listener) {
    return connection.disposableOn("didReceiveSettings", (ev) => {
        const action = actionStore.getActionById(ev.context);
        if (action) {
            listener(new ActionEvent(action, ev));
        }
    });
}
/**
 * Sets the global {@link settings} associated the plugin. **Note**, these settings are only available to this plugin, and should be used to persist information securely. Use in
 * conjunction with {@link getGlobalSettings}.
 * @param settings Settings to save.
 * @returns `Promise` resolved when the global `settings` are sent to Stream Deck.
 * @example
 * streamDeck.settings.setGlobalSettings({
 *   apiKey,
 *   connectedDate: new Date()
 * })
 */
function setGlobalSettings(settings) {
    return connection.send({
        event: "setGlobalSettings",
        context: connection.registrationParameters.pluginUUID,
        payload: settings,
    });
}

var settings = /*#__PURE__*/Object.freeze({
    __proto__: null,
    getGlobalSettings: getGlobalSettings,
    onDidReceiveGlobalSettings: onDidReceiveGlobalSettings,
    onDidReceiveSettings: onDidReceiveSettings,
    setGlobalSettings: setGlobalSettings
});

/**
 * Property inspector providing information about its context, and functions for sending and fetching messages.
 */
class PropertyInspector {
    router;
    /**
     * Action associated with the property inspector
     */
    action;
    /**
     * Initializes a new instance of the {@link PropertyInspector} class.
     * @param router Router responsible for fetching requests.
     * @param source Source the property inspector is associated with.
     */
    constructor(router, source) {
        this.router = router;
        this.action = actionStore.getActionById(source.context);
    }
    /**
     * Sends a fetch request to the property inspector; the property inspector can listen for requests by registering routes.
     * @template T The type of the response body.
     * @param requestOrPath The request, or the path of the request.
     * @param bodyOrUndefined Request body, or moot when constructing the request with {@link MessageRequestOptions}.
     * @returns The response.
     */
    async fetch(requestOrPath, bodyOrUndefined) {
        if (typeof requestOrPath === "string") {
            return this.router.fetch(`${PUBLIC_PATH_PREFIX}${requestOrPath}`, bodyOrUndefined);
        }
        else {
            return this.router.fetch({
                ...requestOrPath,
                path: `${PUBLIC_PATH_PREFIX}${requestOrPath.path}`,
            });
        }
    }
    /**
     * Sends the {@link payload} to the property inspector. The plugin can also receive information from the property inspector via {@link streamDeck.ui.onSendToPlugin} and {@link SingletonAction.onSendToPlugin}
     * allowing for bi-directional communication.
     * @template T The type of the payload received from the property inspector.
     * @param payload Payload to send to the property inspector.
     * @returns `Promise` resolved when {@link payload} has been sent to the property inspector.
     */
    sendToPropertyInspector(payload) {
        return connection.send({
            event: "sendToPropertyInspector",
            context: this.action.id,
            payload,
        });
    }
}

let current;
let debounceCount = 0;
/**
 * Gets the current property inspector.
 * @returns The property inspector; otherwise `undefined`.
 */
function getCurrentUI() {
    return current;
}
/**
 * Router responsible for communicating with the property inspector.
 */
const router = new MessageGateway(async (payload) => {
    const current = getCurrentUI();
    if (current) {
        await connection.send({
            event: "sendToPropertyInspector",
            context: current.action.id,
            payload,
        });
        return true;
    }
    return false;
}, (source) => actionStore.getActionById(source.context));
/**
 * Determines whether the specified event is related to the current tracked property inspector.
 * @param ev The event.
 * @returns `true` when the event is related to the current property inspector.
 */
function isCurrent(ev) {
    return (current?.action?.id === ev.context &&
        current?.action?.manifestId === ev.action &&
        current?.action?.device?.id === ev.device);
}
/*
 * To overcome event races, the debounce counter keeps track of appear vs disappear events, ensuring we only
 * clear the current ui when an equal number of matching disappear events occur.
 */
connection.on("propertyInspectorDidAppear", (ev) => {
    if (isCurrent(ev)) {
        debounceCount++;
    }
    else {
        debounceCount = 1;
        current = new PropertyInspector(router, ev);
    }
});
connection.on("propertyInspectorDidDisappear", (ev) => {
    if (isCurrent(ev)) {
        debounceCount--;
        if (debounceCount <= 0) {
            current = undefined;
        }
    }
});
connection.on("sendToPlugin", (ev) => router.process(ev));

/**
 * Controller responsible for interacting with the property inspector associated with the plugin.
 */
class UIController {
    /**
     * Gets the current property inspector.
     * @returns The property inspector; otherwise `undefined`.
     */
    get current() {
        return getCurrentUI();
    }
    /**
     * Occurs when the property inspector associated with the action becomes visible, i.e. the user selected an action in the Stream Deck application. See also {@link UIController.onDidDisappear}.
     * @template T The type of settings associated with the action.
     * @param listener Function to be invoked when the event occurs.
     * @returns A disposable that, when disposed, removes the listener.
     */
    onDidAppear(listener) {
        return connection.disposableOn("propertyInspectorDidAppear", (ev) => {
            const action = actionStore.getActionById(ev.context);
            if (action) {
                listener(new ActionWithoutPayloadEvent(action, ev));
            }
        });
    }
    /**
     * Occurs when the property inspector associated with the action becomes destroyed, i.e. the user unselected the action in the Stream Deck application. See also {@link UIController.onDidAppear}.
     * @template T The type of settings associated with the action.
     * @param listener Function to be invoked when the event occurs.
     * @returns A disposable that, when disposed, removes the listener.
     */
    onDidDisappear(listener) {
        return connection.disposableOn("propertyInspectorDidDisappear", (ev) => {
            const action = actionStore.getActionById(ev.context);
            if (action) {
                listener(new ActionWithoutPayloadEvent(action, ev));
            }
        });
    }
    /**
     * Occurs when a message was sent to the plugin _from_ the property inspector. The plugin can also send messages _to_ the property inspector using {@link UIController.current.sendMessage}
     * or {@link Action.sendToPropertyInspector}.
     * @template TPayload The type of the payload received from the property inspector.
     * @template TSettings The type of settings associated with the action.
     * @param listener Function to be invoked when the event occurs.
     * @returns A disposable that, when disposed, removes the listener.
     */
    onSendToPlugin(listener) {
        return router.disposableOn("unhandledMessage", (ev) => {
            const action = actionStore.getActionById(ev.context);
            if (action) {
                listener(new SendToPluginEvent(action, ev));
            }
        });
    }
    /**
     * Registers the function as a route, exposing it to the property inspector via `streamDeck.plugin.fetch(path)`.
     * @template TBody The type of the request body.
     * @template TSettings The type of the action's settings.
     * @param path Path that identifies the route.
     * @param handler Handler to be invoked when a matching request is received.
     * @param options Optional routing configuration.
     * @returns Disposable capable of removing the route handler.
     * @example
     * streamDeck.ui.registerRoute("/toggle-light", async (req, res) => {
     *   await lightService.toggle(req.body.lightId);
     *   res.success();
     * });
     */
    registerRoute(path, handler, options) {
        return router.route(`${PUBLIC_PATH_PREFIX}${path}`, handler, options);
    }
}
const ui = new UIController();

const __items = new Map();
/**
 * Provides a read-only store of Stream Deck devices.
 */
class ReadOnlyDeviceStore extends Enumerable {
    /**
     * Initializes a new instance of the {@link ReadOnlyDeviceStore}.
     */
    constructor() {
        super(__items);
    }
    /**
     * Gets the Stream Deck {@link Device} associated with the specified {@link deviceId}.
     * @param deviceId Identifier of the Stream Deck device.
     * @returns The Stream Deck device information; otherwise `undefined` if a device with the {@link deviceId} does not exist.
     */
    getDeviceById(deviceId) {
        return __items.get(deviceId);
    }
}
/**
 * Provides a store of Stream Deck devices.
 */
class DeviceStore extends ReadOnlyDeviceStore {
    /**
     * Adds the device to the store.
     * @param device The device.
     */
    set(device) {
        __items.set(device.id, device);
    }
}
/**
 * Singleton instance of the device store.
 */
const deviceStore = new DeviceStore();

/**
 * Provides information about an instance of a Stream Deck action.
 */
class ActionContext {
    /**
     * Device the action is associated with.
     */
    #device;
    /**
     * Source of the action.
     */
    #source;
    /**
     * Initializes a new instance of the {@link ActionContext} class.
     * @param source Source of the action.
     */
    constructor(source) {
        this.#source = source;
        const device = deviceStore.getDeviceById(source.device);
        if (!device) {
            throw new Error(`Failed to initialize action; device ${source.device} not found`);
        }
        this.#device = device;
    }
    /**
     * Type of the action.
     * - `Keypad` is a key.
     * - `Encoder` is a dial and portion of the touch strip.
     * @returns Controller type.
     */
    get controllerType() {
        return this.#source.payload.controller;
    }
    /**
     * Stream Deck device the action is positioned on.
     * @returns Stream Deck device.
     */
    get device() {
        return this.#device;
    }
    /**
     * Action instance identifier.
     * @returns Identifier.
     */
    get id() {
        return this.#source.context;
    }
    /**
     * Manifest identifier (UUID) for this action type.
     * @returns Manifest identifier.
     */
    get manifestId() {
        return this.#source.action;
    }
    /**
     * Converts this instance to a serializable object.
     * @returns The serializable object.
     */
    toJSON() {
        return {
            controllerType: this.controllerType,
            device: this.device,
            id: this.id,
            manifestId: this.manifestId,
        };
    }
}

/**
 * Provides a contextualized instance of an {@link Action}, allowing for direct communication with the Stream Deck.
 * @template T The type of settings associated with the action.
 */
class Action extends ActionContext {
    /**
     * Gets the settings associated this action instance.
     * @template U The type of settings associated with the action.
     * @returns Promise containing the action instance's settings.
     */
    getSettings() {
        return new Promise((resolve) => {
            const callback = (ev) => {
                if (ev.context == this.id) {
                    resolve(ev.payload.settings);
                    connection.removeListener("didReceiveSettings", callback);
                }
            };
            connection.on("didReceiveSettings", callback);
            connection.send({
                event: "getSettings",
                context: this.id,
            });
        });
    }
    /**
     * Determines whether this instance is a dial.
     * @returns `true` when this instance is a dial; otherwise `false`.
     */
    isDial() {
        return this.controllerType === "Encoder";
    }
    /**
     * Determines whether this instance is a key.
     * @returns `true` when this instance is a key; otherwise `false`.
     */
    isKey() {
        return this.controllerType === "Keypad";
    }
    /**
     * Sets the {@link settings} associated with this action instance. Use in conjunction with {@link Action.getSettings}.
     * @param settings Settings to persist.
     * @returns `Promise` resolved when the {@link settings} are sent to Stream Deck.
     */
    setSettings(settings) {
        return connection.send({
            event: "setSettings",
            context: this.id,
            payload: settings,
        });
    }
    /**
     * Temporarily shows an alert (i.e. warning), in the form of an exclamation mark in a yellow triangle, on this action instance. Used to provide visual feedback when an action failed.
     * @returns `Promise` resolved when the request to show an alert has been sent to Stream Deck.
     */
    showAlert() {
        return connection.send({
            event: "showAlert",
            context: this.id,
        });
    }
}

/**
 * Provides a contextualized instance of a dial action.
 * @template T The type of settings associated with the action.
 */
class DialAction extends Action {
    /**
     * Private backing field for {@link DialAction.coordinates}.
     */
    #coordinates;
    /**
     * Initializes a new instance of the {@see DialAction} class.
     * @param source Source of the action.
     */
    constructor(source) {
        super(source);
        if (source.payload.controller !== "Encoder") {
            throw new Error("Unable to create DialAction; source event is not a Encoder");
        }
        this.#coordinates = Object.freeze(source.payload.coordinates);
    }
    /**
     * Coordinates of the dial.
     * @returns The coordinates.
     */
    get coordinates() {
        return this.#coordinates;
    }
    /**
     * Sets the feedback for the current layout associated with this action instance, allowing for the visual items to be updated. Layouts are a powerful way to provide dynamic information
     * to users, and can be assigned in the manifest, or dynamically via {@link Action.setFeedbackLayout}.
     *
     * The {@link feedback} payload defines which items within the layout will be updated, and are identified by their property name (defined as the `key` in the layout's definition).
     * The values can either by a complete new definition, a `string` for layout item types of `text` and `pixmap`, or a `number` for layout item types of `bar` and `gbar`.
     * @param feedback Object containing information about the layout items to be updated.
     * @returns `Promise` resolved when the request to set the {@link feedback} has been sent to Stream Deck.
     */
    setFeedback(feedback) {
        return connection.send({
            event: "setFeedback",
            context: this.id,
            payload: feedback,
        });
    }
    /**
     * Sets the layout associated with this action instance. The layout must be either a built-in layout identifier, or path to a local layout JSON file within the plugin's folder.
     * Use in conjunction with {@link Action.setFeedback} to update the layout's current items' settings.
     * @param layout Name of a pre-defined layout, or relative path to a custom one.
     * @returns `Promise` resolved when the new layout has been sent to Stream Deck.
     */
    setFeedbackLayout(layout) {
        return connection.send({
            event: "setFeedbackLayout",
            context: this.id,
            payload: {
                layout,
            },
        });
    }
    /**
     * Sets the {@link image} to be display for this action instance within Stream Deck app.
     *
     * NB: The image can only be set by the plugin when the the user has not specified a custom image.
     * @param image Image to display; this can be either a path to a local file within the plugin's folder, a base64 encoded `string` with the mime type declared (e.g. PNG, JPEG, etc.),
     * or an SVG `string`. When `undefined`, the image from the manifest will be used.
     * @returns `Promise` resolved when the request to set the {@link image} has been sent to Stream Deck.
     */
    setImage(image) {
        return connection.send({
            event: "setImage",
            context: this.id,
            payload: {
                image,
            },
        });
    }
    /**
     * Sets the {@link title} displayed for this action instance.
     *
     * NB: The title can only be set by the plugin when the the user has not specified a custom title.
     * @param title Title to display.
     * @returns `Promise` resolved when the request to set the {@link title} has been sent to Stream Deck.
     */
    setTitle(title) {
        return this.setFeedback({ title });
    }
    /**
     * Sets the trigger (interaction) {@link descriptions} associated with this action instance. Descriptions are shown within the Stream Deck application, and informs the user what
     * will happen when they interact with the action, e.g. rotate, touch, etc. When {@link descriptions} is `undefined`, the descriptions will be reset to the values provided as part
     * of the manifest.
     *
     * NB: Applies to encoders (dials / touchscreens) found on Stream Deck + devices.
     * @param descriptions Descriptions that detail the action's interaction.
     * @returns `Promise` resolved when the request to set the {@link descriptions} has been sent to Stream Deck.
     */
    setTriggerDescription(descriptions) {
        return connection.send({
            event: "setTriggerDescription",
            context: this.id,
            payload: descriptions || {},
        });
    }
    /**
     * @inheritdoc
     */
    toJSON() {
        return {
            ...super.toJSON(),
            coordinates: this.coordinates,
        };
    }
}

/**
 * Provides a contextualized instance of a key action.
 * @template T The type of settings associated with the action.
 */
class KeyAction extends Action {
    /**
     * Private backing field for {@link KeyAction.coordinates}.
     */
    #coordinates;
    /**
     * Source of the action.
     */
    #source;
    /**
     * Initializes a new instance of the {@see KeyAction} class.
     * @param source Source of the action.
     */
    constructor(source) {
        super(source);
        if (source.payload.controller !== "Keypad") {
            throw new Error("Unable to create KeyAction; source event is not a Keypad");
        }
        this.#coordinates = !source.payload.isInMultiAction ? Object.freeze(source.payload.coordinates) : undefined;
        this.#source = source;
    }
    /**
     * Coordinates of the key; otherwise `undefined` when the action is part of a multi-action.
     * @returns The coordinates.
     */
    get coordinates() {
        return this.#coordinates;
    }
    /**
     * Determines whether the key is part of a multi-action.
     * @returns `true` when in a multi-action; otherwise `false`.
     */
    isInMultiAction() {
        return this.#source.payload.isInMultiAction;
    }
    /**
     * Sets the {@link image} to be display for this action instance.
     *
     * NB: The image can only be set by the plugin when the the user has not specified a custom image.
     * @param image Image to display; this can be either a path to a local file within the plugin's folder, a base64 encoded `string` with the mime type declared (e.g. PNG, JPEG, etc.),
     * or an SVG `string`. When `undefined`, the image from the manifest will be used.
     * @param options Additional options that define where and how the image should be rendered.
     * @returns `Promise` resolved when the request to set the {@link image} has been sent to Stream Deck.
     */
    setImage(image, options) {
        return connection.send({
            event: "setImage",
            context: this.id,
            payload: {
                image,
                ...options,
            },
        });
    }
    /**
     * Sets the current {@link state} of this action instance; only applies to actions that have multiple states defined within the manifest.
     * @param state State to set; this be either 0, or 1.
     * @returns `Promise` resolved when the request to set the state of an action instance has been sent to Stream Deck.
     */
    setState(state) {
        return connection.send({
            event: "setState",
            context: this.id,
            payload: {
                state,
            },
        });
    }
    /**
     * Sets the {@link title} displayed for this action instance.
     *
     * NB: The title can only be set by the plugin when the the user has not specified a custom title.
     * @param title Title to display; when `undefined` the title within the manifest will be used.
     * @param options Additional options that define where and how the title should be rendered.
     * @returns `Promise` resolved when the request to set the {@link title} has been sent to Stream Deck.
     */
    setTitle(title, options) {
        return connection.send({
            event: "setTitle",
            context: this.id,
            payload: {
                title,
                ...options,
            },
        });
    }
    /**
     * Temporarily shows an "OK" (i.e. success), in the form of a check-mark in a green circle, on this action instance. Used to provide visual feedback when an action successfully
     * executed.
     * @returns `Promise` resolved when the request to show an "OK" has been sent to Stream Deck.
     */
    showOk() {
        return connection.send({
            event: "showOk",
            context: this.id,
        });
    }
    /**
     * @inheritdoc
     */
    toJSON() {
        return {
            ...super.toJSON(),
            coordinates: this.coordinates,
            isInMultiAction: this.isInMultiAction(),
        };
    }
}

const manifest = new Lazy(() => getManifest());
/**
 * Provides functions, and information, for interacting with Stream Deck actions.
 */
class ActionService extends ReadOnlyActionStore {
    /**
     * Initializes a new instance of the {@link ActionService} class.
     */
    constructor() {
        super();
        // Adds the action to the store.
        connection.prependListener("willAppear", (ev) => {
            const action = ev.payload.controller === "Encoder" ? new DialAction(ev) : new KeyAction(ev);
            actionStore.set(action);
        });
        // Remove the action from the store.
        connection.prependListener("willDisappear", (ev) => actionStore.delete(ev.context));
    }
    /**
     * Occurs when the user presses a dial (Stream Deck +).
     * @template T The type of settings associated with the action.
     * @param listener Function to be invoked when the event occurs.
     * @returns A disposable that, when disposed, removes the listener.
     */
    onDialDown(listener) {
        return connection.disposableOn("dialDown", (ev) => {
            const action = actionStore.getActionById(ev.context);
            if (action?.isDial()) {
                listener(new ActionEvent(action, ev));
            }
        });
    }
    /**
     * Occurs when the user rotates a dial (Stream Deck +).
     * @template T The type of settings associated with the action.
     * @param listener Function to be invoked when the event occurs.
     * @returns A disposable that, when disposed, removes the listener.
     */
    onDialRotate(listener) {
        return connection.disposableOn("dialRotate", (ev) => {
            const action = actionStore.getActionById(ev.context);
            if (action?.isDial()) {
                listener(new ActionEvent(action, ev));
            }
        });
    }
    /**
     * Occurs when the user releases a pressed dial (Stream Deck +).
     * @template T The type of settings associated with the action.
     * @param listener Function to be invoked when the event occurs.
     * @returns A disposable that, when disposed, removes the listener.
     */
    onDialUp(listener) {
        return connection.disposableOn("dialUp", (ev) => {
            const action = actionStore.getActionById(ev.context);
            if (action?.isDial()) {
                listener(new ActionEvent(action, ev));
            }
        });
    }
    /**
     * Occurs when the user presses a action down.
     * @template T The type of settings associated with the action.
     * @param listener Function to be invoked when the event occurs.
     * @returns A disposable that, when disposed, removes the listener.
     */
    onKeyDown(listener) {
        return connection.disposableOn("keyDown", (ev) => {
            const action = actionStore.getActionById(ev.context);
            if (action?.isKey()) {
                listener(new ActionEvent(action, ev));
            }
        });
    }
    /**
     * Occurs when the user releases a pressed action.
     * @template T The type of settings associated with the action.
     * @param listener Function to be invoked when the event occurs.
     * @returns A disposable that, when disposed, removes the listener.
     */
    onKeyUp(listener) {
        return connection.disposableOn("keyUp", (ev) => {
            const action = actionStore.getActionById(ev.context);
            if (action?.isKey()) {
                listener(new ActionEvent(action, ev));
            }
        });
    }
    /**
     * Occurs when the user updates an action's title settings in the Stream Deck application. See also {@link Action.setTitle}.
     * @template T The type of settings associated with the action.
     * @param listener Function to be invoked when the event occurs.
     * @returns A disposable that, when disposed, removes the listener.
     */
    onTitleParametersDidChange(listener) {
        return connection.disposableOn("titleParametersDidChange", (ev) => {
            const action = actionStore.getActionById(ev.context);
            if (action) {
                listener(new ActionEvent(action, ev));
            }
        });
    }
    /**
     * Occurs when the user taps the touchscreen (Stream Deck +).
     * @template T The type of settings associated with the action.
     * @param listener Function to be invoked when the event occurs.
     * @returns A disposable that, when disposed, removes the listener.
     */
    onTouchTap(listener) {
        return connection.disposableOn("touchTap", (ev) => {
            const action = actionStore.getActionById(ev.context);
            if (action?.isDial()) {
                listener(new ActionEvent(action, ev));
            }
        });
    }
    /**
     * Occurs when an action appears on the Stream Deck due to the user navigating to another page, profile, folder, etc. This also occurs during startup if the action is on the "front
     * page". An action refers to _all_ types of actions, e.g. keys, dials,
     * @template T The type of settings associated with the action.
     * @param listener Function to be invoked when the event occurs.
     * @returns A disposable that, when disposed, removes the listener.
     */
    onWillAppear(listener) {
        return connection.disposableOn("willAppear", (ev) => {
            const action = actionStore.getActionById(ev.context);
            if (action) {
                listener(new ActionEvent(action, ev));
            }
        });
    }
    /**
     * Occurs when an action disappears from the Stream Deck due to the user navigating to another page, profile, folder, etc. An action refers to _all_ types of actions, e.g. keys,
     * dials, touchscreens, pedals, etc.
     * @template T The type of settings associated with the action.
     * @param listener Function to be invoked when the event occurs.
     * @returns A disposable that, when disposed, removes the listener.
     */
    onWillDisappear(listener) {
        return connection.disposableOn("willDisappear", (ev) => listener(new ActionEvent(new ActionContext(ev), ev)));
    }
    /**
     * Registers the action with the Stream Deck, routing all events associated with the {@link SingletonAction.manifestId} to the specified {@link action}.
     * @param action The action to register.
     * @example
     * ＠action({ UUID: "com.elgato.test.action" })
     * class MyCustomAction extends SingletonAction {
     *     export function onKeyDown(ev: KeyDownEvent) {
     *         // Do some awesome thing.
     *     }
     * }
     *
     * streamDeck.actions.registerAction(new MyCustomAction());
     */
    registerAction(action) {
        if (action.manifestId === undefined) {
            throw new Error("The action's manifestId cannot be undefined.");
        }
        if (!manifest.value.Actions.some((a) => a.UUID === action.manifestId)) {
            throw new Error(`The action's manifestId was not found within the manifest: ${action.manifestId}`);
        }
        // Routes an event to the action, when the applicable listener is defined on the action.
        const { manifestId } = action;
        const route = (fn, listener) => {
            const boundedListener = listener?.bind(action);
            if (boundedListener === undefined) {
                return;
            }
            fn.bind(action)(async (ev) => {
                if (ev.action.manifestId == manifestId) {
                    await boundedListener(ev);
                }
            });
        };
        // Route each of the action events.
        route(this.onDialDown, action.onDialDown);
        route(this.onDialUp, action.onDialUp);
        route(this.onDialRotate, action.onDialRotate);
        route(ui.onSendToPlugin, action.onSendToPlugin);
        route(onDidReceiveSettings, action.onDidReceiveSettings);
        route(this.onKeyDown, action.onKeyDown);
        route(this.onKeyUp, action.onKeyUp);
        route(ui.onDidAppear, action.onPropertyInspectorDidAppear);
        route(ui.onDidDisappear, action.onPropertyInspectorDidDisappear);
        route(this.onTitleParametersDidChange, action.onTitleParametersDidChange);
        route(this.onTouchTap, action.onTouchTap);
        route(this.onWillAppear, action.onWillAppear);
        route(this.onWillDisappear, action.onWillDisappear);
    }
}
/**
 * Service for interacting with Stream Deck actions.
 */
const actionService = new ActionService();

/**
 * Validates the {@link streamDeckVersion} and manifest's `Software.MinimumVersion` are at least the {@link minimumVersion}; when the version is not fulfilled, an error is thrown with the
 * {@link feature} formatted into the message.
 * @param minimumVersion Minimum required version.
 * @param streamDeckVersion Actual application version.
 * @param feature Feature that requires the version.
 */
function requiresVersion(minimumVersion, streamDeckVersion, feature) {
    const required = {
        major: Math.floor(minimumVersion),
        minor: Number(minimumVersion.toString().split(".").at(1) ?? 0), // Account for JavaScript's floating point precision.
        patch: 0,
        build: 0,
    };
    if (streamDeckVersion.compareTo(required) === -1) {
        throw new Error(`[ERR_NOT_SUPPORTED]: ${feature} requires Stream Deck version ${required.major}.${required.minor} or higher, but current version is ${streamDeckVersion.major}.${streamDeckVersion.minor}; please update Stream Deck and the "Software.MinimumVersion" in the plugin's manifest to "${required.major}.${required.minor}" or higher.`);
    }
    else if (getSoftwareMinimumVersion().compareTo(required) === -1) {
        throw new Error(`[ERR_NOT_SUPPORTED]: ${feature} requires Stream Deck version ${required.major}.${required.minor} or higher; please update the "Software.MinimumVersion" in the plugin's manifest to "${required.major}.${required.minor}" or higher.`);
    }
}

/**
 * Provides information about a device.
 */
class Device {
    /**
     * Private backing field for {@link Device.isConnected}.
     */
    #isConnected = false;
    /**
     * Private backing field for the device's information.
     */
    #info;
    /**
     * Unique identifier of the device.
     */
    id;
    /**
     * Initializes a new instance of the {@link Device} class.
     * @param id Device identifier.
     * @param info Information about the device.
     * @param isConnected Determines whether the device is connected.
     */
    constructor(id, info, isConnected) {
        this.id = id;
        this.#info = info;
        this.#isConnected = isConnected;
        // Set connected.
        connection.prependListener("deviceDidConnect", (ev) => {
            if (ev.device === this.id) {
                this.#info = ev.deviceInfo;
                this.#isConnected = true;
            }
        });
        // Track changes.
        connection.prependListener("deviceDidChange", (ev) => {
            if (ev.device === this.id) {
                this.#info = ev.deviceInfo;
            }
        });
        // Set disconnected.
        connection.prependListener("deviceDidDisconnect", (ev) => {
            if (ev.device === this.id) {
                this.#isConnected = false;
            }
        });
    }
    /**
     * Actions currently visible on the device.
     * @returns Collection of visible actions.
     */
    get actions() {
        return actionStore.filter((a) => a.device.id === this.id);
    }
    /**
     * Determines whether the device is currently connected.
     * @returns `true` when the device is connected; otherwise `false`.
     */
    get isConnected() {
        return this.#isConnected;
    }
    /**
     * Name of the device, as specified by the user in the Stream Deck application.
     * @returns Name of the device.
     */
    get name() {
        return this.#info.name;
    }
    /**
     * Number of action slots, excluding dials / touchscreens, available to the device.
     * @returns Size of the device.
     */
    get size() {
        return this.#info.size;
    }
    /**
     * Type of the device that was connected, e.g. Stream Deck +, Stream Deck Pedal, etc. See {@link DeviceType}.
     * @returns Type of the device.
     */
    get type() {
        return this.#info.type;
    }
}

/**
 * Provides functions, and information, for interacting with Stream Deck actions.
 */
class DeviceService extends ReadOnlyDeviceStore {
    /**
     * Initializes a new instance of the {@link DeviceService}.
     */
    constructor() {
        super();
        // Add the devices from registration parameters.
        connection.once("connected", (info) => {
            info.devices.forEach((dev) => deviceStore.set(new Device(dev.id, dev, false)));
        });
        // Add new devices that were connected.
        connection.on("deviceDidConnect", ({ device: id, deviceInfo }) => {
            if (!deviceStore.getDeviceById(id)) {
                deviceStore.set(new Device(id, deviceInfo, true));
            }
        });
        // Add new devices that were changed (Virtual Stream Deck event race).
        connection.on("deviceDidChange", ({ device: id, deviceInfo }) => {
            if (!deviceStore.getDeviceById(id)) {
                deviceStore.set(new Device(id, deviceInfo, false));
            }
        });
    }
    /**
     * Occurs when a Stream Deck device changed, for example its name or size.
     *
     * Available from Stream Deck 7.0.
     * @param listener Function to be invoked when the event occurs.
     * @returns A disposable that, when disposed, removes the listener.
     */
    onDeviceDidChange(listener) {
        requiresVersion(7.0, connection.version, "onDeviceDidChange");
        return connection.disposableOn("deviceDidChange", (ev) => listener(new DeviceEvent(ev, this.getDeviceById(ev.device))));
    }
    /**
     * Occurs when a Stream Deck device is connected. See also {@link DeviceService.onDeviceDidConnect}.
     * @param listener Function to be invoked when the event occurs.
     * @returns A disposable that, when disposed, removes the listener.
     */
    onDeviceDidConnect(listener) {
        return connection.disposableOn("deviceDidConnect", (ev) => listener(new DeviceEvent(ev, this.getDeviceById(ev.device))));
    }
    /**
     * Occurs when a Stream Deck device is disconnected. See also {@link DeviceService.onDeviceDidDisconnect}.
     * @param listener Function to be invoked when the event occurs.
     * @returns A disposable that, when disposed, removes the listener.
     */
    onDeviceDidDisconnect(listener) {
        return connection.disposableOn("deviceDidDisconnect", (ev) => listener(new DeviceEvent(ev, this.getDeviceById(ev.device))));
    }
}
/**
 * Provides functions, and information, for interacting with Stream Deck actions.
 */
const deviceService = new DeviceService();

/**
 * Loads a locale from the file system.
 * @param language Language to load.
 * @returns Contents of the locale.
 */
function fileSystemLocaleProvider(language) {
    const filePath = path.join(process.cwd(), `${language}.json`);
    if (!fs.existsSync(filePath)) {
        return null;
    }
    try {
        // Parse the translations from the file.
        const contents = fs.readFileSync(filePath, { flag: "r" })?.toString();
        return parseLocalizations(contents);
    }
    catch (err) {
        logger.error(`Failed to load translations from ${filePath}`, err);
        return null;
    }
}

/**
 * Collection of error codes.
 */
const errorCode = {
    /**
     * Indicates the current Node.js SDK is not compatible with the SDK Version specified within the manifest.
     */
    incompatibleSdkVersion: 652025,
};

/**
 * Requests the Stream Deck switches the current profile of the specified {@link deviceId} to the {@link profile}; when no {@link profile} is provided the previously active profile
 * is activated.
 *
 * NB: Plugins may only switch to profiles distributed with the plugin, as defined within the manifest, and cannot access user-defined profiles.
 * @param deviceId Unique identifier of the device where the profile should be set.
 * @param profile Optional name of the profile to switch to; when `undefined` the previous profile will be activated. Name must be identical to the one provided in the manifest.
 * @param page Optional page to show when switching to the {@link profile}, indexed from 0. When `undefined`, the page that was previously visible (when switching away from the
 * profile) will be made visible.
 * @returns `Promise` resolved when the request to switch the `profile` has been sent to Stream Deck.
 */
function switchToProfile(deviceId, profile, page) {
    if (page !== undefined) {
        requiresVersion(6.5, connection.version, "Switching to a profile page");
    }
    return connection.send({
        event: "switchToProfile",
        context: connection.registrationParameters.pluginUUID,
        device: deviceId,
        payload: {
            page,
            profile,
        },
    });
}

var profiles = /*#__PURE__*/Object.freeze({
    __proto__: null,
    switchToProfile: switchToProfile
});

/**
 * Occurs when a monitored application is launched. Monitored applications can be defined in the manifest via the {@link Manifest.ApplicationsToMonitor} property.
 * See also {@link onApplicationDidTerminate}.
 * @param listener Function to be invoked when the event occurs.
 * @returns A disposable that, when disposed, removes the listener.
 */
function onApplicationDidLaunch(listener) {
    return connection.disposableOn("applicationDidLaunch", (ev) => listener(new ApplicationEvent(ev)));
}
/**
 * Occurs when a monitored application terminates. Monitored applications can be defined in the manifest via the {@link Manifest.ApplicationsToMonitor} property.
 * See also {@link onApplicationDidLaunch}.
 * @param listener Function to be invoked when the event occurs.
 * @returns A disposable that, when disposed, removes the listener.
 */
function onApplicationDidTerminate(listener) {
    return connection.disposableOn("applicationDidTerminate", (ev) => listener(new ApplicationEvent(ev)));
}
/**
 * Occurs when a deep-link message is routed to the plugin from Stream Deck. One-way deep-link messages can be sent to plugins from external applications using the URL format
 * `streamdeck://plugins/message/<PLUGIN_UUID>/{MESSAGE}`.
 * @param listener Function to be invoked when the event occurs.
 * @returns A disposable that, when disposed, removes the listener.
 */
function onDidReceiveDeepLink(listener) {
    requiresVersion(6.5, connection.version, "Receiving deep-link messages");
    return connection.disposableOn("didReceiveDeepLink", (ev) => listener(new DidReceiveDeepLinkEvent(ev)));
}
/**
 * Occurs when the computer wakes up.
 * @param listener Function to be invoked when the event occurs.
 * @returns A disposable that, when disposed, removes the listener.
 */
function onSystemDidWakeUp(listener) {
    return connection.disposableOn("systemDidWakeUp", (ev) => listener(new Event(ev)));
}
/**
 * Opens the specified `url` in the user's default browser.
 * @param url URL to open.
 * @returns `Promise` resolved when the request to open the `url` has been sent to Stream Deck.
 */
function openUrl(url) {
    return connection.send({
        event: "openUrl",
        payload: {
            url,
        },
    });
}

var system = /*#__PURE__*/Object.freeze({
    __proto__: null,
    onApplicationDidLaunch: onApplicationDidLaunch,
    onApplicationDidTerminate: onApplicationDidTerminate,
    onDidReceiveDeepLink: onDidReceiveDeepLink,
    onSystemDidWakeUp: onSystemDidWakeUp,
    openUrl: openUrl
});

/**
 * Defines a Stream Deck action associated with the plugin.
 * @param definition The definition of the action, e.g. it's identifier, name, etc.
 * @returns The definition decorator.
 */
function action(definition) {
    const manifestId = definition.UUID;
    // eslint-disable-next-line @typescript-eslint/explicit-function-return-type, @typescript-eslint/no-unused-vars
    return function (target, context) {
        return class extends target {
            /**
             * The universally-unique value that identifies the action within the manifest.
             */
            manifestId = manifestId;
        };
    };
}

/**
 * Provides the main bridge between the plugin and the Stream Deck allowing the plugin to send requests and receive events, e.g. when the user presses an action.
 * @template T The type of settings associated with the action.
 */
class SingletonAction {
    /**
     * The universally-unique value that identifies the action within the manifest.
     */
    manifestId;
    /**
     * Gets the visible actions with the `manifestId` that match this instance's.
     * @returns The visible actions.
     */
    get actions() {
        return actionStore.filter((a) => a.manifestId === this.manifestId);
    }
}

let i18n;
const streamDeck = {
    /**
     * Namespace for event listeners and functionality relating to Stream Deck actions.
     * @returns Actions namespace.
     */
    get actions() {
        return actionService;
    },
    /**
     * Namespace for interacting with Stream Deck devices.
     * @returns Devices namespace.
     */
    get devices() {
        return deviceService;
    },
    /**
     * Internalization provider, responsible for managing localizations and translating resources.
     * @returns Internalization provider.
     */
    get i18n() {
        return (i18n ??= new I18nProvider(this.info.application.language, fileSystemLocaleProvider));
    },
    /**
     * Registration and application information provided by Stream Deck during initialization.
     * @returns Registration information.
     */
    get info() {
        return connection.registrationParameters.info;
    },
    /**
     * Logger responsible for capturing log messages.
     * @returns The logger.
     */
    get logger() {
        return logger;
    },
    /**
     * Manifest associated with the plugin, as defined within the `manifest.json` file.
     * @returns The manifest.
     */
    get manifest() {
        return getManifest();
    },
    /**
     * Namespace for Stream Deck profiles.
     * @returns Profiles namespace.
     */
    get profiles() {
        return profiles;
    },
    /**
     * Namespace for persisting settings within Stream Deck.
     * @returns Settings namespace.
     */
    get settings() {
        return settings;
    },
    /**
     * Namespace for interacting with, and receiving events from, the system the plugin is running on.
     * @returns System namespace.
     */
    get system() {
        return system;
    },
    /**
     * Namespace for interacting with UI (property inspector) associated with the plugin.
     * @returns UI namespace.
     */
    get ui() {
        return ui;
    },
    /**
     * Connects the plugin to the Stream Deck.
     * @returns A promise resolved when a connection has been established.
     */
    connect() {
        return connection.connect();
    },
};
registerCreateLogEntryRoute(router, logger);
/**
 * Validate compatibility with manifest `SDKVersion`.
 */
if (streamDeck.manifest.SDKVersion >= 3) {
    logger.error("[ERR_NOT_SUPPORTED]: Manifest SDKVersion 3 requires @elgato/streamdeck 2.0 or higher.");
    process.exit(errorCode.incompatibleSdkVersion);
}

const haDomainOf = (entityId) => entityId.split('.')[0] ?? '';
/** Construit le catalogue à partir des états et des registres (optionnels). */
function buildCatalog(states, reg = {}) {
    const floors = (reg.floors ?? []).map((f) => ({ id: f.floor_id, name: f.name, level: f.level ?? undefined }));
    const floorName = new Map(floors.map((f) => [f.id, f.name]));
    const areas = (reg.areas ?? []).map((a) => ({ id: a.area_id, name: a.name, floor: a.floor_id ?? undefined }));
    const areaById = new Map(areas.map((a) => [a.id, a]));
    const devById = new Map((reg.devices ?? []).map((d) => [d.id, d]));
    const entReg = new Map((reg.entities ?? []).map((e) => [e.entity_id, e]));
    const entities = [];
    for (const s of states) {
        const r = entReg.get(s.entity_id);
        if (r?.disabled_by)
            continue;
        const attrs = s.attributes ?? {};
        const areaId = r?.area_id ?? (r?.device_id ? devById.get(r.device_id)?.area_id : undefined) ?? undefined;
        const area = areaId ? areaById.get(areaId) : undefined;
        const name = (typeof attrs.friendly_name === 'string' && attrs.friendly_name) ||
            r?.name ||
            r?.original_name ||
            s.entity_id.split('.')[1]?.replace(/_/g, ' ') ||
            s.entity_id;
        entities.push({
            id: s.entity_id,
            name,
            domain: haDomainOf(s.entity_id),
            state: s.state,
            area: area?.id,
            areaName: area?.name,
            floorName: area?.floor ? floorName.get(area.floor) : undefined,
            icon: (typeof attrs.icon === 'string' && attrs.icon) || r?.icon || undefined,
            unit: typeof attrs.unit_of_measurement === 'string' ? attrs.unit_of_measurement : undefined,
            deviceClass: typeof attrs.device_class === 'string' ? attrs.device_class : undefined
        });
    }
    entities.sort((a, b) => a.name.localeCompare(b.name, 'fr'));
    return { entities, areas: areas.sort((a, b) => a.name.localeCompare(b.name, 'fr')), floors };
}
const norm = (s) => s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '');
/** Recherche « salon lampe » dans nom, id, pièce et étage. */
function searchEntities(list, query, filter = {}, limit = 60) {
    const words = norm(query).split(/\s+/).filter(Boolean);
    const out = [];
    for (const e of list) {
        if (filter.area && e.area !== filter.area)
            continue;
        if (filter.floor && e.floorName !== filter.floor)
            continue;
        if (filter.domain && e.domain !== filter.domain)
            continue;
        const hay = norm(`${e.name} ${e.id} ${e.areaName ?? ''} ${e.floorName ?? ''}`);
        if (!words.every((w) => hay.includes(w)))
            continue;
        const n = norm(e.name);
        const score = words.length === 0 ? 0 : (n.startsWith(words[0]) ? 0 : 1) + (n.includes(words.join(' ')) ? 0 : 1);
        out.push({ e, score });
    }
    out.sort((a, b) => a.score - b.score || a.e.name.localeCompare(b.e.name, 'fr'));
    return out.slice(0, limit).map((x) => x.e);
}
/* ───────── états ───────── */
const ON_STATES = new Set([
    'on',
    'open',
    'opening',
    'playing',
    'unlocked',
    'unlocking',
    'cleaning',
    'heat',
    'cool',
    'auto',
    'heat_cool',
    'dry',
    'fan_only',
    'home',
    'armed_home',
    'armed_away',
    'armed_night',
    'armed_vacation',
    'armed_custom_bypass',
    'triggered',
    'active',
    'detected'
]);
const isUnavailable = (s) => !s || s.state === 'unavailable' || s.state === 'unknown';
function isOnState(s) {
    if (!s)
        return false;
    const d = haDomainOf(s.entity_id);
    if (d === 'cover')
        return s.state === 'open' || s.state === 'opening';
    if (d === 'lock')
        return s.state === 'unlocked' || s.state === 'unlocking' || s.state === 'open';
    if (d === 'media_player')
        return s.state === 'playing';
    if (d === 'climate')
        return s.state !== 'off' && !isUnavailable(s);
    if (d === 'alarm_control_panel')
        return s.state !== 'disarmed' && !isUnavailable(s);
    return ON_STATES.has(s.state);
}
/** Domaines qu'on bascule d'un appui. */
const TOGGLE_DOMAINS = new Set([
    'light',
    'switch',
    'fan',
    'input_boolean',
    'automation',
    'cover',
    'lock',
    'media_player',
    'climate',
    'humidifier',
    'siren',
    'vacuum',
    'remote',
    'water_heater',
    'valve',
    'group'
]);
/** Service appelé par un appui « automatique » sur une entité. */
function defaultPress(s, entityId) {
    const d = haDomainOf(entityId);
    const target = { entity_id: entityId };
    const on = isOnState(s);
    switch (d) {
        case 'scene':
        case 'script':
            return { kind: 'service', domain: d, service: 'turn_on', target };
        case 'button':
        case 'input_button':
            return { kind: 'service', domain: d, service: 'press', target };
        case 'automation':
            return { kind: 'service', domain: d, service: 'trigger', target };
        case 'cover':
            return { kind: 'service', domain: 'cover', service: 'toggle', target };
        case 'valve':
            return { kind: 'service', domain: 'valve', service: 'toggle', target };
        case 'lock':
            return { kind: 'service', domain: 'lock', service: on ? 'lock' : 'unlock', target };
        case 'media_player':
            return { kind: 'service', domain: 'media_player', service: 'media_play_pause', target };
        case 'vacuum':
            return { kind: 'service', domain: 'vacuum', service: s?.state === 'cleaning' ? 'return_to_base' : 'start', target };
        case 'input_select':
        case 'select':
            return { kind: 'service', domain: d, service: 'select_next', data: { cycle: true }, target };
        case 'alarm_control_panel':
            return { kind: 'none' };
        default:
            return TOGGLE_DOMAINS.has(d) ? { kind: 'service', domain: 'homeassistant', service: 'toggle', target } : { kind: 'none' };
    }
}
/** Formate la valeur d'un état : « 21,5 °C », « 340 W », « Allumé »… */
function formatState(s, decimals, lang = 'fr') {
    if (!s)
        return '—';
    if (s.state === 'unavailable')
        return 'Indisponible';
    if (s.state === 'unknown')
        return '?';
    const unit = typeof s.attributes?.unit_of_measurement === 'string' ? s.attributes.unit_of_measurement : '';
    const num = Number(s.state);
    if (s.state.trim() !== '' && Number.isFinite(num)) {
        const fmt = new Intl.NumberFormat(lang, decimals == null ? { maximumFractionDigits: 2 } : { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
        const v = fmt.format(num);
        if (!unit)
            return v;
        return unit === '%' ? `${v} %` : `${v} ${unit}`;
    }
    const d = haDomainOf(s.entity_id);
    if (d === 'climate') {
        const cur = s.attributes?.current_temperature;
        if (typeof cur === 'number')
            return `${new Intl.NumberFormat(lang, { maximumFractionDigits: 1 }).format(cur)} °`;
    }
    if (d === 'binary_sensor' && (s.state === 'on' || s.state === 'off')) {
        const pair = BINARY_FR[String(s.attributes?.device_class ?? '')];
        if (pair)
            return s.state === 'on' ? pair[0] : pair[1];
    }
    return STATE_FR[s.state] ?? s.state;
}
/** Capteurs binaires : « actif / inactif » selon leur type (comme Home Assistant). */
const BINARY_FR = {
    door: ['Ouvert', 'Fermé'],
    window: ['Ouvert', 'Fermé'],
    opening: ['Ouvert', 'Fermé'],
    garage_door: ['Ouvert', 'Fermé'],
    lock: ['Déverrouillé', 'Verrouillé'],
    motion: ['Mouvement', 'Calme'],
    occupancy: ['Occupé', 'Libre'],
    presence: ['Présent', 'Absent'],
    moisture: ['Humide', 'Sec'],
    smoke: ['Fumée', 'OK'],
    gas: ['Gaz', 'OK'],
    carbon_monoxide: ['CO', 'OK'],
    plug: ['Branché', 'Débranché'],
    power: ['Alimenté', 'Coupé'],
    connectivity: ['Connecté', 'Déconnecté'],
    battery: ['Faible', 'Normale'],
    battery_charging: ['En charge', 'Pas en charge'],
    problem: ['Problème', 'OK'],
    vibration: ['Vibration', 'Calme'],
    sound: ['Son', 'Calme']
};
const STATE_FR = {
    on: 'Allumé',
    off: 'Éteint',
    open: 'Ouvert',
    closed: 'Fermé',
    opening: 'Ouverture',
    closing: 'Fermeture',
    locked: 'Verrouillé',
    unlocked: 'Ouvert',
    playing: 'Lecture',
    paused: 'Pause',
    idle: 'Inactif',
    standby: 'Veille',
    home: 'Maison',
    not_home: 'Absent',
    heat: 'Chauffe',
    cool: 'Clim',
    auto: 'Auto',
    cleaning: 'Nettoie',
    docked: 'Base',
    returning: 'Retour',
    disarmed: 'Désarmée',
    armed_home: 'Armée',
    armed_away: 'Armée',
    armed_night: 'Nuit',
    triggered: 'Alarme',
    above_horizon: 'Jour',
    below_horizon: 'Nuit',
    sunny: 'Soleil',
    cloudy: 'Nuageux',
    partlycloudy: 'Éclaircies',
    rainy: 'Pluie',
    pouring: 'Averses',
    snowy: 'Neige',
    fog: 'Brouillard',
    'clear-night': 'Nuit claire',
    windy: 'Vent',
    lightning: 'Orage'
};
/** Valeur en pourcentage pour la jauge (luminosité, position, batterie…). */
function gaugePercent(s, range) {
    if (!s || isUnavailable(s))
        return null;
    const a = s.attributes ?? {};
    const d = haDomainOf(s.entity_id);
    if (d === 'light')
        return s.state === 'on' && typeof a.brightness === 'number' ? Math.round(a.brightness / 2.55) : s.state === 'on' ? 100 : 0;
    if (d === 'cover' && typeof a.current_position === 'number')
        return a.current_position;
    if (d === 'media_player' && typeof a.volume_level === 'number')
        return Math.round(a.volume_level * 100);
    if (d === 'fan' && typeof a.percentage === 'number')
        return a.percentage;
    const n = Number(s.state);
    if (!Number.isFinite(n))
        return null;
    const min = (typeof a.min === 'number' ? a.min : 0);
    const max = (typeof a.max === 'number' ? a.max : a.unit_of_measurement === '%' ? 100 : NaN);
    if (!Number.isFinite(max) || max === min)
        return null;
    return Math.max(0, Math.min(100, ((n - min) / (max - min)) * 100));
}
/** Couleur réelle d'une lumière allumée (#rrggbb), si connue. */
function lightColor(s) {
    if (!s || haDomainOf(s.entity_id) !== 'light' || s.state !== 'on')
        return null;
    const rgb = s.attributes?.rgb_color;
    if (Array.isArray(rgb) && rgb.length >= 3 && rgb.every((x) => typeof x === 'number')) {
        return '#' + rgb.slice(0, 3).map((x) => Math.max(0, Math.min(255, Math.round(x))).toString(16).padStart(2, '0')).join('');
    }
    const k = s.attributes?.color_temp_kelvin;
    if (typeof k === 'number')
        return kelvinToHex(k);
    return null;
}
/** Approximation de la couleur d'un blanc (2000 K à 6500 K). */
function kelvinToHex(k) {
    const t = Math.max(1000, Math.min(40000, k)) / 100;
    const r = t <= 66 ? 255 : 329.698727446 * Math.pow(t - 60, -0.1332047592);
    const g = t <= 66 ? 99.4708025861 * Math.log(t) - 161.1195681661 : 288.1221695283 * Math.pow(t - 60, -0.0755148492);
    const b = t >= 66 ? 255 : t <= 19 ? 0 : 138.5177312231 * Math.log(t - 10) - 305.0447927307;
    const c = (x) => Math.max(0, Math.min(255, Math.round(x))).toString(16).padStart(2, '0');
    return `#${c(r)}${c(g)}${c(b)}`;
}
/* ───────── icônes par défaut (noms Material Design Icons) ───────── */
const DOMAIN_ICONS = {
    light: ['mdi:lightbulb', 'mdi:lightbulb-outline'],
    switch: ['mdi:toggle-switch-variant', 'mdi:toggle-switch-variant-off'],
    input_boolean: ['mdi:toggle-switch', 'mdi:toggle-switch-off-outline'],
    fan: ['mdi:fan', 'mdi:fan-off'],
    cover: ['mdi:window-shutter-open', 'mdi:window-shutter'],
    lock: ['mdi:lock-open-variant', 'mdi:lock'],
    media_player: ['mdi:play-circle', 'mdi:speaker'],
    climate: ['mdi:thermostat', 'mdi:thermostat'],
    scene: ['mdi:palette'],
    script: ['mdi:script-text-play'],
    automation: ['mdi:robot', 'mdi:robot-off'],
    button: ['mdi:gesture-tap-button'],
    input_button: ['mdi:gesture-tap-button'],
    input_select: ['mdi:format-list-bulleted'],
    select: ['mdi:format-list-bulleted'],
    input_number: ['mdi:ray-vertex'],
    number: ['mdi:ray-vertex'],
    vacuum: ['mdi:robot-vacuum'],
    camera: ['mdi:cctv'],
    person: ['mdi:account', 'mdi:account-outline'],
    device_tracker: ['mdi:account', 'mdi:account-outline'],
    sun: ['mdi:white-balance-sunny', 'mdi:weather-night'],
    weather: ['mdi:weather-partly-cloudy'],
    alarm_control_panel: ['mdi:shield-lock', 'mdi:shield-off'],
    siren: ['mdi:bullhorn', 'mdi:bullhorn-outline'],
    humidifier: ['mdi:air-humidifier', 'mdi:air-humidifier-off'],
    water_heater: ['mdi:water-boiler', 'mdi:water-boiler-off'],
    remote: ['mdi:remote', 'mdi:remote-off'],
    valve: ['mdi:valve-open', 'mdi:valve-closed'],
    update: ['mdi:package-up', 'mdi:package'],
    calendar: ['mdi:calendar'],
    sensor: ['mdi:eye'],
    binary_sensor: ['mdi:checkbox-marked-circle', 'mdi:checkbox-blank-circle-outline'],
    zone: ['mdi:map-marker-radius'],
    group: ['mdi:google-circles-communities']
};
const SENSOR_ICONS = {
    temperature: 'mdi:thermometer',
    humidity: 'mdi:water-percent',
    power: 'mdi:flash',
    energy: 'mdi:lightning-bolt',
    battery: 'mdi:battery',
    illuminance: 'mdi:brightness-5',
    pressure: 'mdi:gauge',
    voltage: 'mdi:sine-wave',
    current: 'mdi:current-ac',
    carbon_dioxide: 'mdi:molecule-co2',
    pm25: 'mdi:blur',
    signal_strength: 'mdi:wifi',
    timestamp: 'mdi:clock-outline',
    monetary: 'mdi:cash',
    gas: 'mdi:meter-gas',
    water: 'mdi:water',
    speed: 'mdi:speedometer',
    distance: 'mdi:arrow-left-right',
    duration: 'mdi:timer-outline'
};
const BINARY_ICONS = {
    door: ['mdi:door-open', 'mdi:door-closed'],
    garage_door: ['mdi:garage-open', 'mdi:garage'],
    window: ['mdi:window-open', 'mdi:window-closed'],
    motion: ['mdi:motion-sensor', 'mdi:motion-sensor-off'],
    occupancy: ['mdi:home-account', 'mdi:home-outline'],
    presence: ['mdi:home', 'mdi:home-outline'],
    moisture: ['mdi:water-alert', 'mdi:water-off'],
    smoke: ['mdi:smoke-detector-alert', 'mdi:smoke-detector'],
    plug: ['mdi:power-plug', 'mdi:power-plug-off'],
    connectivity: ['mdi:check-network', 'mdi:close-network'],
    battery: ['mdi:battery-alert', 'mdi:battery'],
    lock: ['mdi:lock-open-variant', 'mdi:lock'],
    light: ['mdi:brightness-7', 'mdi:brightness-5'],
    sound: ['mdi:music-note', 'mdi:music-note-off'],
    vibration: ['mdi:vibrate', 'mdi:crop-portrait']
};
const COVER_ICONS = {
    garage: ['mdi:garage-open', 'mdi:garage'],
    door: ['mdi:door-open', 'mdi:door-closed'],
    gate: ['mdi:gate-open', 'mdi:gate'],
    blind: ['mdi:blinds-open', 'mdi:blinds'],
    curtain: ['mdi:curtains', 'mdi:curtains-closed'],
    window: ['mdi:window-open', 'mdi:window-closed'],
    awning: ['mdi:awning-outline', 'mdi:awning-outline']
};
/** Icône à afficher : celle de l'entité dans HA, sinon celle de son type. */
function defaultIcon(s, entityId, on) {
    const own = s?.attributes?.icon;
    if (typeof own === 'string' && own.includes(':'))
        return own;
    const d = haDomainOf(entityId);
    const dc = typeof s?.attributes?.device_class === 'string' ? s.attributes.device_class : '';
    const isOn = on ?? isOnState(s);
    if (d === 'sensor' && SENSOR_ICONS[dc])
        return SENSOR_ICONS[dc];
    if (d === 'binary_sensor' && BINARY_ICONS[dc])
        return BINARY_ICONS[dc][isOn ? 0 : 1];
    if (d === 'cover' && COVER_ICONS[dc])
        return COVER_ICONS[dc][isOn ? 0 : 1];
    const pair = DOMAIN_ICONS[d];
    if (!pair)
        return 'mdi:home-assistant';
    return isOn || !pair[1] ? pair[0] : pair[1];
}
/** Normalise la réponse de get_services en une liste triée. */
function normalizeServices(raw) {
    const out = [];
    if (!raw || typeof raw !== 'object')
        return out;
    for (const [domain, services] of Object.entries(raw)) {
        if (!services || typeof services !== 'object')
            continue;
        for (const [service, def] of Object.entries(services)) {
            const d = (def ?? {});
            const ent = d.target?.entity;
            const entList = Array.isArray(ent) ? ent : ent ? [ent] : [];
            const targetDomains = entList.flatMap((e) => (Array.isArray(e.domain) ? e.domain : e.domain ? [e.domain] : []));
            out.push({
                domain,
                service,
                name: d.name || service.replace(/_/g, ' '),
                description: d.description,
                target: !!d.target,
                targetDomains,
                fields: normalizeFields(d.fields ?? {})
            });
        }
    }
    return out.sort((a, b) => `${a.domain}.${a.service}`.localeCompare(`${b.domain}.${b.service}`));
}
function normalizeFields(fields, advanced = false) {
    const out = [];
    for (const [key, raw] of Object.entries(fields)) {
        const f = (raw ?? {});
        // sections repliables (« advanced_fields ») : on aplatit
        if (f.fields && !f.selector) {
            out.push(...normalizeFields(f.fields, advanced || !!f.collapsed));
            continue;
        }
        const sel = f.selector ?? {};
        const kind = Object.keys(sel)[0] ?? 'text';
        const cfg = (sel[kind] ?? {});
        const base = { key, name: f.name || key.replace(/_/g, ' '), description: f.description, required: !!f.required, example: f.example, advanced: advanced || !!f.advanced };
        if (kind === 'number') {
            out.push({ ...base, kind: 'number', min: num$1(cfg.min), max: num$1(cfg.max), step: typeof cfg.step === 'number' ? cfg.step : undefined, unit: typeof cfg.unit_of_measurement === 'string' ? cfg.unit_of_measurement : undefined });
        }
        else if (kind === 'boolean' || kind === 'constant') {
            out.push({ ...base, kind: 'boolean' });
        }
        else if (kind === 'select') {
            const opts = Array.isArray(cfg.options) ? cfg.options : [];
            out.push({
                ...base,
                kind: 'select',
                options: opts.map((o) => (typeof o === 'string' ? { value: o, label: o } : { value: String(o.value), label: String(o.label ?? o.value) }))
            });
        }
        else if (kind === 'color_rgb') {
            out.push({ ...base, kind: 'color' });
        }
        else if (kind === 'color_temp') {
            out.push({ ...base, kind: 'kelvin', min: num$1(cfg.min) ?? num$1(cfg.min_mireds) ?? 2000, max: num$1(cfg.max) ?? 6500, unit: 'K' });
        }
        else if (kind === 'entity') {
            out.push({ ...base, kind: 'entity' });
        }
        else if (kind === 'time' || kind === 'duration') {
            out.push({ ...base, kind: 'time' });
        }
        else if (kind === 'text' || kind === 'icon' || kind === 'template') {
            out.push({ ...base, kind: 'text' });
        }
        else {
            out.push({ ...base, kind: 'object' });
        }
    }
    return out;
}
const num$1 = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : undefined);
/* ───────── données de service saisies à la main ───────── */
/**
 * Lit les données d'un service écrites en JSON ou en YAML simple
 * (« brightness_pct: 40 » une clé par ligne, listes [1, 2, 3]).
 */
function parseServiceData(text) {
    const t = text.trim();
    if (!t)
        return {};
    if (t.startsWith('{')) {
        const v = JSON.parse(t);
        if (!v || typeof v !== 'object' || Array.isArray(v))
            throw new Error('Il faut un objet { … }');
        return v;
    }
    const out = {};
    for (const line of t.split(/\r?\n/)) {
        if (!line.trim() || line.trim().startsWith('#'))
            continue;
        const m = /^\s*([A-Za-z0-9_]+)\s*:\s*(.*)$/.exec(line);
        if (!m)
            throw new Error(`Ligne non comprise : « ${line.trim()} »`);
        out[m[1]] = yamlScalar(m[2]);
    }
    return out;
}
function yamlScalar(raw) {
    const v = raw.trim();
    if (v === '')
        return null;
    if (/^(true|yes|on)$/i.test(v))
        return true;
    if (/^(false|no|off)$/i.test(v))
        return false;
    if (/^-?\d+(\.\d+)?$/.test(v))
        return Number(v);
    if (v.startsWith('[') || v.startsWith('{')) {
        try {
            return JSON.parse(v);
        }
        catch {
            if (v.startsWith('[') && v.endsWith(']'))
                return v
                    .slice(1, -1)
                    .split(',')
                    .map((x) => yamlScalar(x));
        }
    }
    if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'")))
        return v.slice(1, -1);
    return v;
}

/**
 * Client WebSocket Home Assistant, sans dépendance : le constructeur WebSocket
 * est fourni par l'appelant (`ws` dans l'app Electron et dans le plugin
 * Stream Deck). Utilisé par le pont Stream Deck de l'app et par la connexion
 * directe de secours du plugin.
 *
 *  - authentification par jeton longue durée ;
 *  - états en direct (abonnement state_changed) ;
 *  - reconnexion automatique avec attente croissante (veille du PC,
 *    redémarrage de HA, coupure Wi-Fi) ;
 *  - adresse locale puis adresse distante si la première ne répond pas.
 */
class HaError extends Error {
    code;
    constructor(message, code) {
        super(message);
        this.code = code;
    }
}
/** ws://hôte/api/websocket depuis http(s)://hôte. */
function haSocketUrl(base) {
    return base.replace(/^http/i, 'ws').replace(/\/+$/, '') + '/api/websocket';
}
/** Adresse de base nettoyée (« homeassistant.local:8123 » → http://…). */
function cleanHaUrl(raw) {
    let v = (raw ?? '').trim().replace(/\/+$/, '');
    if (!v)
        return null;
    if (!/^https?:\/\//i.test(v))
        v = `http://${v}`;
    try {
        const u = new URL(v);
        return `${u.protocol}//${u.host}${u.pathname.replace(/\/+$/, '')}`;
    }
    catch {
        return null;
    }
}
const OPEN = 1;
/** Un signe de vie de temps en temps : après une veille, une connexion morte peut rester « ouverte ». */
const PING_EVERY_MS = 30_000;
const PING_WAIT_MS = 5000;
class HaSocket {
    opts;
    ws = null;
    seq = 0;
    pending = new Map();
    subs = new Map();
    states = new Map();
    readyWaiters = [];
    retry = 0;
    retryTimer = null;
    urlIndex = 0;
    pingTimer = null;
    pinging = false;
    urlCount = 1;
    wanted = false;
    listeners = new Set();
    statusListeners = new Set();
    _state = 'off';
    /** Adresse effectivement connectée. */
    base = null;
    /** Incrémenté à chaque changement d'état reçu (pour l'attente longue). */
    version = 0;
    constructor(opts) {
        this.opts = opts;
    }
    get state() {
        return this._state;
    }
    setState(s) {
        if (this._state === s)
            return;
        this._state = s;
        for (const l of this.statusListeners)
            l(s);
    }
    onStatus(fn) {
        this.statusListeners.add(fn);
        return () => this.statusListeners.delete(fn);
    }
    /** Changements d'états (déjà appliqués au cache). */
    onChange(fn) {
        this.listeners.add(fn);
        return () => this.listeners.delete(fn);
    }
    /** Démarre (ou garde) la connexion. */
    start() {
        this.wanted = true;
        if (this.ws || this.retryTimer)
            return;
        this.open();
    }
    /** Coupe et oublie tout (réglages changés). */
    stop() {
        this.wanted = false;
        if (this.retryTimer)
            clearTimeout(this.retryTimer);
        this.retryTimer = null;
        this.detach();
        this.failAll(new HaError('Connexion fermée', 'closed'));
        this.states.clear();
        this.subs.clear();
        this.base = null;
        this.setState('off');
    }
    /** Oublie la connexion en cours sans attendre que l'autre côté réponde. */
    detach() {
        if (this.pingTimer)
            clearInterval(this.pingTimer);
        this.pingTimer = null;
        const ws = this.ws;
        this.ws = null;
        if (!ws)
            return;
        ws.onopen = null;
        ws.onclose = null;
        ws.onmessage = null;
        // `ws` signale une fermeture avant l'ouverture par une erreur : il faut l'écouter
        ws.onerror = () => undefined;
        try {
            ws.close();
        }
        catch {
            /* déjà fermé */
        }
    }
    /** Connexion qui ne répond plus : on la remplace. */
    drop() {
        this.detach();
        this.failAll(new HaError('Connexion perdue', 'closed'));
        this.subs.clear();
        if (!this.wanted)
            return;
        this.setState('error');
        this.scheduleRetry(this.urlCount);
    }
    async ping() {
        const ws = this.ws;
        if (this.pinging || !ws || this._state !== 'connected')
            return;
        this.pinging = true;
        try {
            await this.send({ type: 'ping' }, PING_WAIT_MS);
        }
        catch {
            if (this.ws === ws)
                this.drop();
        }
        finally {
            this.pinging = false;
        }
    }
    /** Reconnexion immédiate (sortie de veille). */
    nudge() {
        if (!this.wanted)
            return;
        if (this._state === 'connected' && this.ws?.readyState === OPEN) {
            void this.ping();
            return;
        }
        if (this.retryTimer)
            clearTimeout(this.retryTimer);
        this.retryTimer = null;
        this.retry = 0;
        if (!this.ws)
            this.open();
    }
    /** Attend la connexion (et le chargement des états). */
    ready(timeoutMs = 8000) {
        if (this._state === 'connected')
            return Promise.resolve();
        this.start();
        return new Promise((resolve, reject) => {
            const w = { resolve: () => (clearTimeout(t), resolve()), reject: (e) => (clearTimeout(t), reject(e)) };
            const t = setTimeout(() => {
                this.readyWaiters = this.readyWaiters.filter((x) => x !== w);
                reject(new HaError(this._state === 'auth_failed' ? 'Jeton refusé par Home Assistant' : 'Home Assistant ne répond pas', this._state === 'auth_failed' ? 'auth' : 'timeout'));
            }, timeoutMs);
            this.readyWaiters.push(w);
        });
    }
    allStates() {
        return [...this.states.values()];
    }
    getState(id) {
        return this.states.get(id);
    }
    /** Commande WebSocket brute (type + champs). */
    async command(msg) {
        await this.ready();
        return this.send(msg);
    }
    callService(domain, service, data, target) {
        const msg = { type: 'call_service', domain, service };
        if (data && Object.keys(data).length)
            msg.service_data = data;
        if (target && Object.keys(target).length)
            msg.target = target;
        return this.command(msg);
    }
    fireEvent(eventType, data) {
        return this.command({ type: 'fire_event', event_type: eventType, ...(data ? { event_data: data } : {}) });
    }
    /** Rend un modèle une fois (abonnement puis désabonnement). */
    async renderTemplate(template, timeoutMs = 6000) {
        await this.ready();
        return new Promise((resolve, reject) => {
            const id = ++this.seq;
            const done = (fn) => {
                clearTimeout(timer);
                this.subs.delete(id);
                this.pending.delete(id);
                if (this.ws?.readyState === OPEN)
                    this.raw({ id: ++this.seq, type: 'unsubscribe_events', subscription: id });
                fn();
            };
            const timer = setTimeout(() => done(() => reject(new HaError('Modèle sans réponse', 'timeout'))), timeoutMs);
            this.pending.set(id, {
                resolve: () => undefined,
                reject: (e) => done(() => reject(e)),
                timer
            });
            this.subs.set(id, (ev) => {
                const e = ev;
                if (e && typeof e.error === 'string')
                    done(() => reject(new HaError(e.error, 'template')));
                else
                    done(() => resolve(e?.result == null ? '' : typeof e.result === 'string' ? e.result : JSON.stringify(e.result)));
            });
            this.raw({ id, type: 'render_template', template, report_errors: true });
        });
    }
    /**
     * Abonnement à une commande qui répond par une suite d'événements (ex. la
     * négociation WebRTC d'une caméra). Rend une fonction qui l'arrête ; un refus
     * de HA arrive dans onError.
     */
    async subscribe(msg, onEvent, onError) {
        await this.ready();
        if (!this.ws || this.ws.readyState !== OPEN)
            throw new HaError('Home Assistant non connecté', 'offline');
        const id = ++this.seq;
        let open = true;
        const stop = () => {
            if (!open)
                return;
            open = false;
            this.subs.delete(id);
            const p = this.pending.get(id);
            if (p)
                clearTimeout(p.timer);
            this.pending.delete(id);
            if (this.ws?.readyState === OPEN)
                this.raw({ id: ++this.seq, type: 'unsubscribe_events', subscription: id });
        };
        this.subs.set(id, (ev) => {
            if (open)
                onEvent(ev);
        });
        this.pending.set(id, {
            resolve: () => undefined,
            reject: (e) => {
                if (!open)
                    return;
                open = false;
                this.subs.delete(id);
                this.pending.delete(id);
                onError?.(e);
            },
            timer: setTimeout(() => undefined, 0)
        });
        this.raw({ id, ...msg });
        return stop;
    }
    /* ───────── interne ───────── */
    raw(msg) {
        if (this.ws?.readyState === OPEN)
            this.ws.send(JSON.stringify(msg));
    }
    send(msg, timeout = this.opts.timeout ?? 10_000) {
        return new Promise((resolve, reject) => {
            if (!this.ws || this.ws.readyState !== OPEN)
                return reject(new HaError('Home Assistant non connecté', 'offline'));
            const id = ++this.seq;
            const timer = setTimeout(() => {
                this.pending.delete(id);
                reject(new HaError('Home Assistant ne répond pas', 'timeout'));
            }, timeout);
            this.pending.set(id, { resolve: resolve, reject, timer });
            this.ws.send(JSON.stringify({ id, ...msg }));
        });
    }
    failAll(err) {
        for (const p of this.pending.values()) {
            clearTimeout(p.timer);
            p.reject(err);
        }
        this.pending.clear();
    }
    open() {
        const urls = this.opts.urls().map(cleanHaUrl).filter((u) => !!u);
        const token = this.opts.token();
        if (!urls.length || !token) {
            this.setState('off');
            for (const w of this.readyWaiters.splice(0))
                w.reject(new HaError('Home Assistant n’est pas configuré', 'not_configured'));
            return;
        }
        this.urlCount = urls.length;
        const base = urls[this.urlIndex % urls.length];
        this.setState('connecting');
        let ws;
        try {
            ws = new this.opts.WebSocket(haSocketUrl(base));
        }
        catch (e) {
            this.opts.log?.('[ha] ouverture impossible', e);
            this.scheduleRetry(urls.length);
            return;
        }
        this.ws = ws;
        let authed = false;
        ws.onmessage = (ev) => {
            let msg;
            try {
                msg = JSON.parse(typeof ev.data === 'string' ? ev.data : String(ev.data));
            }
            catch {
                return;
            }
            const type = msg.type;
            if (type === 'auth_required') {
                ws.send(JSON.stringify({ type: 'auth', access_token: token }));
            }
            else if (type === 'auth_invalid') {
                this.setState('auth_failed');
                this.wanted = false;
                for (const w of this.readyWaiters.splice(0))
                    w.reject(new HaError('Jeton refusé par Home Assistant', 'auth'));
                try {
                    ws.close();
                }
                catch {
                    /* rien */
                }
            }
            else if (type === 'auth_ok') {
                authed = true;
                this.base = base;
                void this.afterAuth();
            }
            else if (type === 'result') {
                const p = this.pending.get(msg.id);
                if (!p)
                    return;
                if (this.subs.has(msg.id)) {
                    // abonnement : on attend l'événement, l'échec seul compte ici
                    if (!msg.success) {
                        const err = msg.error;
                        p.reject(new HaError(err?.message ?? 'Erreur Home Assistant', err?.code ?? 'error'));
                    }
                    return;
                }
                clearTimeout(p.timer);
                this.pending.delete(msg.id);
                if (msg.success)
                    p.resolve(msg.result);
                else {
                    const err = msg.error;
                    p.reject(new HaError(err?.message ?? 'Erreur Home Assistant', err?.code ?? 'error'));
                }
            }
            else if (type === 'pong') {
                const p = this.pending.get(msg.id);
                if (!p)
                    return;
                clearTimeout(p.timer);
                this.pending.delete(msg.id);
                p.resolve(null);
            }
            else if (type === 'event') {
                const sub = this.subs.get(msg.id);
                if (sub)
                    sub(msg.event);
            }
        };
        ws.onclose = () => {
            if (this.ws !== ws)
                return;
            this.detach();
            this.failAll(new HaError('Connexion perdue', 'closed'));
            this.subs.clear();
            if (!this.wanted)
                return;
            if (this._state !== 'auth_failed')
                this.setState('error');
            // la locale n'a jamais répondu : on essaie l'adresse suivante
            if (!authed)
                this.urlIndex++;
            this.scheduleRetry(urls.length);
        };
        ws.onerror = () => {
            /* onclose suit */
        };
    }
    scheduleRetry(urlCount) {
        if (!this.wanted || this.retryTimer)
            return;
        // essai rapide de l'autre adresse, puis attente croissante (max 60 s)
        const quick = urlCount > 1 && this.urlIndex % urlCount !== 0;
        const delay = quick ? 300 : Math.min(60_000, 1000 * 2 ** Math.min(this.retry++, 6));
        this.retryTimer = setTimeout(() => {
            this.retryTimer = null;
            if (this.wanted && !this.ws)
                this.open();
        }, delay);
    }
    async afterAuth() {
        const ws = this.ws;
        try {
            const subId = ++this.seq;
            this.subs.set(subId, (ev) => this.onStateChanged(ev));
            this.pending.set(subId, {
                resolve: () => undefined,
                reject: (e) => this.opts.log?.('[ha] abonnement refusé', e),
                timer: setTimeout(() => undefined, 0)
            });
            this.raw({ id: subId, type: 'subscribe_events', event_type: 'state_changed' });
            const list = await this.send({ type: 'get_states' });
            this.states = new Map((Array.isArray(list) ? list : []).filter((s) => s && typeof s.entity_id === 'string').map((s) => [s.entity_id, s]));
            this.version++;
            this.retry = 0;
            this.setState('connected');
            this.pingTimer ??= setInterval(() => void this.ping(), this.opts.pingEvery ?? PING_EVERY_MS);
            for (const w of this.readyWaiters.splice(0))
                w.resolve();
            const all = [...this.states.values()];
            for (const l of this.listeners)
                l(all);
        }
        catch (e) {
            this.opts.log?.('[ha] chargement des états', e);
            // Sans les états, la connexion ne sert à rien : on recommence au lieu de rester « en connexion ».
            if (ws && this.ws === ws)
                this.drop();
        }
    }
    onStateChanged(ev) {
        const data = ev?.data;
        if (!data?.entity_id)
            return;
        if (data.new_state)
            this.states.set(data.entity_id, data.new_state);
        else
            this.states.delete(data.entity_id);
        this.version++;
        const changed = data.new_state ? [data.new_state] : [];
        for (const l of this.listeners)
            l(changed);
    }
}

/**
 * Accès à Home Assistant depuis le plugin.
 *
 *  1. Par MultiOutils (recommandé) : l'app garde la connexion et le jeton
 *     chiffré ; le plugin lui parle sur 127.0.0.1:41320 (attente longue des
 *     changements d'état).
 *  2. En secours, si l'app n'est pas lancée : connexion directe du plugin à
 *     HA, avec l'adresse et le jeton saisis dans le panneau « Connexion »
 *     (réglages globaux du plugin, gardés par le logiciel Stream Deck).
 */
const APP$1 = 'http://127.0.0.1:41320';
async function appFetch(path, init = {}) {
    const res = await fetch(APP$1 + path, {
        ...init,
        headers: init.body ? { 'Content-Type': 'application/json' } : undefined,
        signal: init.signal ?? AbortSignal.timeout(init.timeout ?? 5000)
    });
    const data = (await res.json().catch(() => null));
    if (!res.ok)
        throw new Error((data && typeof data.error === 'string' && data.error) || `HTTP ${res.status}`);
    return data;
}
/** Repère pendant une attente : reste tel quel si aucune touche n'a été ajoutée. */
const NOT_ASKED = -2;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
class HaHub {
    log;
    states = new Map();
    watched = new Map();
    version = -1;
    direct = null;
    directCfg = {};
    listeners = new Set();
    iconCache = new Map();
    iconWaiting = new Set();
    iconTimer = null;
    status = { mode: 'off', state: 'off', app: false };
    running = false;
    /** Attente longue en cours : coupée quand une nouvelle entité doit être suivie. */
    waiting = null;
    wakeTimer = null;
    constructor(log = () => undefined) {
        this.log = log;
    }
    /** Changement d'état (ids) ou de connexion (null). */
    onChange(fn) {
        this.listeners.add(fn);
        return () => this.listeners.delete(fn);
    }
    emit(ids) {
        for (const l of this.listeners)
            l(ids);
    }
    get(id) {
        return this.states.get(id);
    }
    watch(id) {
        if (!id)
            return;
        const n = this.watched.get(id) ?? 0;
        this.watched.set(id, n + 1);
        if (n === 0) {
            if (this.status.mode === 'direct')
                this.readDirect([id]);
            else
                this.askAgain();
        }
        this.start();
    }
    unwatch(id) {
        const n = this.watched.get(id) ?? 0;
        if (n <= 1)
            this.watched.delete(id);
        else
            this.watched.set(id, n - 1);
    }
    setDirect(cfg) {
        const same = cfg.url === this.directCfg.url && cfg.remoteUrl === this.directCfg.remoteUrl && cfg.token === this.directCfg.token;
        this.directCfg = { url: cfg.url ?? '', remoteUrl: cfg.remoteUrl ?? '', token: cfg.token ?? '' };
        if (!same && this.direct) {
            this.direct.stop();
            this.direct = null;
        }
    }
    directConfigured() {
        return !!(cleanHaUrl(this.directCfg.url) || cleanHaUrl(this.directCfg.remoteUrl)) && !!this.directCfg.token;
    }
    start() {
        if (this.running)
            return;
        this.running = true;
        void this.loop();
    }
    setStatus(next) {
        const changed = next.mode !== this.status.mode || next.state !== this.status.state || next.app !== this.status.app;
        this.status = next;
        if (changed)
            this.emit(null);
    }
    /** Redemande tous les états suivis ; un changement de page (15 touches) fait une seule demande. */
    askAgain() {
        this.version = -1;
        if (this.wakeTimer)
            return;
        this.wakeTimer = setTimeout(() => {
            this.wakeTimer = null;
            this.version = -1;
            this.waiting?.abort();
        }, 30);
    }
    async loop() {
        // Vrai tant que l'app répond aux attentes : inutile de redemander son état entre deux.
        let linked = false;
        for (;;) {
            let app = linked ? { configured: true, state: this.status.state } : null;
            if (!linked) {
                try {
                    app = await appFetch('/ha/status', { timeout: 2500 });
                }
                catch {
                    app = null;
                }
            }
            linked = false;
            if (app && app.configured) {
                this.stopDirect();
                this.setStatus({ mode: 'app', state: app.state, app: true });
                const waiting = new AbortController();
                const timer = setTimeout(() => waiting.abort(), 30_000);
                this.waiting = waiting;
                // Cette demande part avec toutes les touches connues : le rappel prévu ferait doublon.
                if (this.wakeTimer)
                    clearTimeout(this.wakeTimer);
                this.wakeTimer = null;
                const since = this.version;
                this.version = NOT_ASKED;
                try {
                    const ids = [...this.watched.keys()].join(',');
                    const r = await appFetch(`/ha/wait?since=${since}&only=1&ids=${encodeURIComponent(ids)}`, { signal: waiting.signal });
                    // une touche ajoutée entre-temps a remis le repère à -1 : on le garde
                    if (this.version === NOT_ASKED)
                        this.version = r.version;
                    linked = r.state === 'connected';
                    this.setStatus({ mode: 'app', state: r.state, app: true });
                    this.applyStates(r.states);
                    if (r.state !== 'connected')
                        await sleep(1500);
                }
                catch (e) {
                    const asked = this.version !== NOT_ASKED;
                    // App fermée ou relancée : son compteur repart de zéro, on redemande tout.
                    this.version = -1;
                    if (asked && waiting.signal.aborted)
                        linked = true;
                    else {
                        this.log('[ha] attente', e);
                        await sleep(1500);
                    }
                }
                finally {
                    clearTimeout(timer);
                    this.waiting = null;
                }
                continue;
            }
            if (this.directConfigured()) {
                const s = this.ensureDirect();
                this.setStatus({ mode: 'direct', state: s.state, app: !!app });
                await sleep(4000); // on revérifie régulièrement si l'app est revenue
                continue;
            }
            this.stopDirect();
            this.setStatus({ mode: 'off', state: app ? 'not_configured' : 'off', app: !!app });
            await sleep(3000);
        }
    }
    applyStates(states) {
        if (!states)
            return;
        const changed = [];
        for (const [id, s] of Object.entries(states)) {
            const prev = this.states.get(id);
            if (!prev || prev.last_updated !== s.last_updated || prev.state !== s.state)
                changed.push(id);
            this.states.set(id, s);
        }
        if (changed.length)
            this.emit(changed);
    }
    /** Connexion directe : les états sont déjà là. */
    readDirect(ids) {
        const out = {};
        for (const id of ids) {
            const s = this.direct?.getState(id);
            if (s)
                out[id] = s;
        }
        this.applyStates(out);
    }
    ensureDirect() {
        if (!this.direct) {
            const cfg = this.directCfg;
            this.direct = new HaSocket({
                urls: () => [cfg.url ?? '', cfg.remoteUrl ?? ''],
                token: () => cfg.token || null,
                WebSocket: WebSocket,
                log: this.log
            });
            this.direct.onChange((changed) => {
                const watchedChanged = changed.filter((s) => this.watched.has(s.entity_id));
                for (const s of watchedChanged)
                    this.states.set(s.entity_id, s);
                if (changed.length > 50) {
                    // premier chargement : tout ce qui est suivi
                    for (const id of this.watched.keys()) {
                        const s = this.direct?.getState(id);
                        if (s)
                            this.states.set(id, s);
                    }
                    this.emit([...this.watched.keys()]);
                }
                else if (watchedChanged.length)
                    this.emit(watchedChanged.map((s) => s.entity_id));
            });
            this.direct.onStatus((st) => this.setStatus({ mode: 'direct', state: st, app: this.status.app }));
        }
        this.direct.start();
        return this.direct;
    }
    stopDirect() {
        if (this.direct) {
            this.direct.stop();
            this.direct = null;
        }
    }
    /** Sortie de veille, réglages changés : on repart tout de suite. */
    nudge() {
        this.direct?.nudge();
    }
    /* ───────── appels ───────── */
    async call(domain, service, data, target) {
        if (this.status.mode === 'direct' && this.direct) {
            await this.direct.callService(domain, service, data, target);
            return;
        }
        await appFetch('/ha/call', { method: 'POST', body: JSON.stringify({ domain, service, data, target }), timeout: 12_000 });
    }
    async event(type, data) {
        if (this.status.mode === 'direct' && this.direct) {
            await this.direct.fireEvent(type, data);
            return;
        }
        await appFetch('/ha/event', { method: 'POST', body: JSON.stringify({ type, data }) });
    }
    async template(template) {
        if (this.status.mode === 'direct' && this.direct)
            return this.direct.renderTemplate(template);
        const r = await appFetch('/ha/template', { method: 'POST', body: JSON.stringify({ template }), timeout: 8000 });
        return r.result;
    }
    async catalog() {
        if (this.status.mode === 'direct' && this.direct) {
            await this.direct.ready();
            const soft = (p) => p.catch(() => undefined);
            const [entities, devices, areas, floors] = await Promise.all([
                soft(this.direct.command({ type: 'config/entity_registry/list' })),
                soft(this.direct.command({ type: 'config/device_registry/list' })),
                soft(this.direct.command({ type: 'config/area_registry/list' })),
                soft(this.direct.command({ type: 'config/floor_registry/list' }))
            ]);
            return buildCatalog(this.direct.allStates(), { entities, devices, areas, floors });
        }
        return appFetch('/ha/catalog', { timeout: 12_000 });
    }
    async services() {
        if (this.status.mode === 'direct' && this.direct)
            return normalizeServices(await this.direct.command({ type: 'get_services' }));
        return appFetch('/ha/services', { timeout: 12_000 });
    }
    /** Image de caméra ou pochette (data URL), via l'app uniquement. */
    async image(src, size = 144) {
        if (this.status.mode !== 'app')
            return null;
        try {
            const r = await appFetch(`/ha/image?src=${encodeURIComponent(src)}&size=${size}`, { timeout: 15_000 });
            return r.image ?? null;
        }
        catch {
            return null;
        }
    }
    /** Grand sélecteur d'entités dans une fenêtre MultiOutils ; null = annulé. */
    async pick(current, domains = [], title = '') {
        const r = await appFetch('/ha/pick', { method: 'POST', body: JSON.stringify({ current: current ?? '', domains, title }), timeout: 15 * 60_000 });
        return typeof r?.id === 'string' && r.id ? r.id : null;
    }
    async openCamera(id) {
        await appFetch('/ha/camera/open', { method: 'POST', body: JSON.stringify({ id }) });
    }
    /* ───────── icônes Material Design (fournies par l'app) ───────── */
    /** Tracé SVG d'une icône mdi:… ; undefined = en cours de chargement. */
    icon(name) {
        if (this.iconCache.has(name))
            return this.iconCache.get(name);
        this.iconWaiting.add(name);
        if (!this.iconTimer)
            this.iconTimer = setTimeout(() => void this.loadIcons(), 30);
        return undefined;
    }
    async loadIcons() {
        this.iconTimer = null;
        const names = [...this.iconWaiting].slice(0, 100);
        for (const n of names)
            this.iconWaiting.delete(n);
        try {
            const r = await appFetch(`/ha/icons?names=${encodeURIComponent(names.join(','))}`);
            for (const n of names)
                this.iconCache.set(n, r[n] ?? null);
        }
        catch {
            // app absente : glyphe de secours ; on réessaiera plus tard
            setTimeout(() => {
                for (const n of names)
                    if (this.iconCache.get(n) === null)
                        this.iconCache.delete(n);
            }, 30_000);
            for (const n of names)
                this.iconCache.set(n, null);
        }
        this.emit(null);
        if (this.iconWaiting.size)
            this.iconTimer = setTimeout(() => void this.loadIcons(), 30);
    }
}

const U = 'com.supernon0.multioutils.ha';
const HA_KINDS = [
    { id: 'light', uuid: `${U}.light`, domains: ['light'], defaults: { mode: 'toggle', gauge: true } },
    { id: 'switch', uuid: `${U}.switch`, domains: ['switch', 'input_boolean', 'fan', 'humidifier', 'siren', 'valve', 'lock', 'vacuum'], defaults: { mode: 'toggle' } },
    { id: 'cover', uuid: `${U}.cover`, domains: ['cover'], defaults: { mode: 'toggle', gauge: true } },
    { id: 'climate', uuid: `${U}.climate`, domains: ['climate', 'water_heater'], defaults: { mode: 'auto', valueMode: 'show' } },
    { id: 'sensor', uuid: `${U}.sensor`, domains: ['sensor', 'binary_sensor', 'weather', 'person', 'device_tracker', 'input_number', 'number'], defaults: { mode: 'display', valueMode: 'show' } },
    { id: 'media', uuid: `${U}.media`, domains: ['media_player'], defaults: { mode: 'media', media: 'play_pause', art: true } },
    { id: 'scene', uuid: `${U}.scene`, domains: ['scene', 'script', 'automation', 'button', 'input_button'], defaults: { mode: 'auto', style: 'plein' } },
    { id: 'camera', uuid: `${U}.camera`, domains: ['camera'], defaults: { mode: 'camera', refresh: 5, titleMode: 'none' } },
    // l'action d'origine reste : tous les types, tous les modes (service libre, événement…)
    { id: 'all', uuid: U, domains: [], defaults: {} }
];

/**
 * Dessin des touches Home Assistant (SVG 144×144) : icône, couleur selon
 * l'état, nom, valeur, jauge, indicateur de connexion, image (caméra,
 * pochette). Même allure que les autres touches MultiOutils.
 */
const esc$2 = (s) => s.replace(/[<>&"']/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&#39;' })[c]);
function hexToRgb$1(hex) {
    const n = parseInt(hex.slice(1, 7), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
const alpha = (hex, a) => {
    const [r, g, b] = hexToRgb$1(hex);
    return `rgba(${r},${g},${b},${a})`;
};
function luminance(hex) {
    const [r, g, b] = hexToRgb$1(hex);
    return (0.299 * r + 0.587 * g + 0.114 * b) / 255;
}
/** Texte tronqué pour tenir sur la touche. */
function fit$2(text, max) {
    const t = text.trim();
    return t.length > max ? t.slice(0, max - 1).trimEnd() + '…' : t;
}
function renderKey(k) {
    // Fond choisi : textes et symbole atténué suivent sa clarté plutôt que le thème.
    const dark = k.bgColor ? luminance(k.bgColor) < 0.55 : k.dark;
    const fg0 = dark ? '#f0ede6' : '#1b1d22';
    const muted = dark ? '#8a94aa' : '#666b77';
    let bg = k.bgColor ?? k.background;
    const active = k.on && !k.unavailable;
    // Couleur du moment : active, ou celle choisie pour l'arrêt.
    const off = !active && !k.unavailable ? k.offColor : undefined;
    const tint = off ?? k.color;
    let glyph = k.color;
    let text = fg0;
    let bgExtra = '';
    switch (k.style) {
        case 'plein':
            bg = active ? k.color : off ?? k.bgColor ?? alpha(k.color, dark ? 0.28 : 0.22);
            glyph = active || off ? (luminance(active ? k.color : off) > 0.62 ? '#15161a' : '#ffffff') : dark ? '#ffffff' : '#1b1d22';
            text = glyph;
            break;
        case 'teinte':
            bgExtra = `<rect width="144" height="144" rx="22" fill="url(#t)"/>`;
            glyph = active || off ? tint : alpha(k.color, 0.7);
            break;
        case 'symbole':
            bg = k.bgColor ?? (k.dark ? '#0c0d10' : '#ffffff');
            glyph = active || off ? tint : alpha(k.color, 0.5);
            break;
        default:
            // « comme l'app » : fond de l'app, symbole coloré, atténué à l'arrêt
            glyph = active ? k.color : off ?? muted;
    }
    if (k.unavailable)
        glyph = muted;
    const hasTitle = !!k.title;
    const hasValue = !!k.value;
    // place de l'icône selon le texte autour
    const iconSize = hasTitle && hasValue ? 52 : hasTitle || hasValue ? 62 : 76;
    const iconY = hasValue && !k.image ? 44 : 22;
    const iconTop = hasTitle ? Math.min(iconY, 104 - iconSize - 4) : (144 - iconSize) / 2;
    const scale = iconSize / 24;
    const ix = (144 - iconSize) / 2;
    let icon = '';
    if (!k.image) {
        if (k.iconPath)
            icon = `<path transform="translate(${ix} ${iconTop}) scale(${scale})" d="${esc$2(k.iconPath)}" fill="${glyph}"/>`;
        else if (k.fallback)
            icon = `<g transform="translate(${ix} ${iconTop}) scale(${scale})" fill="none" stroke="${glyph}" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${k.fallback}</g>`;
    }
    const parts = [];
    parts.push(`<defs><linearGradient id="t" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${alpha(tint, active || off ? 0.5 : 0.22)}"/><stop offset="1" stop-color="${alpha(tint, active || off ? 0.16 : 0.06)}"/></linearGradient>` +
        `<linearGradient id="s" x1="0" y1="0" x2="0" y2="1"><stop offset=".45" stop-color="rgba(0,0,0,0)"/><stop offset="1" stop-color="rgba(0,0,0,.78)"/></linearGradient>` +
        `<clipPath id="c"><rect width="144" height="144" rx="22"/></clipPath></defs>`);
    parts.push(`<rect width="144" height="144" rx="22" fill="${bg}"/>`);
    if (bgExtra)
        parts.push(bgExtra);
    if (k.image) {
        parts.push(`<image href="${k.image}" width="144" height="144" preserveAspectRatio="xMidYMid slice" clip-path="url(#c)"/>`);
        parts.push(`<rect width="144" height="144" rx="22" fill="url(#s)"/>`);
        text = '#ffffff';
    }
    if (k.textColor && /^#[0-9a-f]{6}$/i.test(k.textColor))
        text = k.textColor;
    if (active && (k.style === 'symbole' || k.style === 'teinte'))
        parts.push(`<rect x="2" y="2" width="140" height="140" rx="20" fill="none" stroke="${alpha(k.color, 0.75)}" stroke-width="3"/>`);
    parts.push(icon);
    if (hasValue) {
        const v = fit$2(k.value, 11);
        const size = v.length <= 5 ? 30 : v.length <= 8 ? 24 : 19;
        const y = k.image ? 30 : 34;
        parts.push(`<text x="72" y="${y}" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="${size}" font-weight="700" fill="${text}">${esc$2(v)}</text>`);
    }
    if (hasTitle) {
        const t = fit$2(k.title, 14);
        const size = t.length <= 9 ? 21 : t.length <= 12 ? 18 : 16;
        parts.push(`<text x="72" y="${k.gauge != null ? 122 : 128}" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="${size}" font-weight="600" fill="${text}" opacity="${k.unavailable ? 0.6 : 0.95}">${esc$2(t)}</text>`);
    }
    if (k.gauge != null && Number.isFinite(k.gauge)) {
        const w = Math.round((Math.max(0, Math.min(100, k.gauge)) / 100) * 104);
        const track = k.style === 'plein' && active ? 'rgba(255,255,255,.3)' : alpha(k.color, 0.22);
        const fill = k.style === 'plein' && active ? glyph : k.color;
        parts.push(`<rect x="20" y="131" width="104" height="6" rx="3" fill="${track}"/><rect x="20" y="131" width="${w}" height="6" rx="3" fill="${fill}"/>`);
    }
    if (k.offline)
        parts.push(`<circle cx="18" cy="18" r="8" fill="#efb36b" stroke="${bg}" stroke-width="3"/>`);
    else if (k.unavailable)
        parts.push(`<circle cx="18" cy="18" r="8" fill="#ef7d6b" stroke="${bg}" stroke-width="3"/>`);
    if (k.confirm) {
        parts.push(`<rect width="144" height="144" rx="22" fill="rgba(191,63,44,.92)"/>`);
        parts.push(`<text x="72" y="66" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="22" font-weight="700" fill="${k.textColor && /^#[0-9a-f]{6}$/i.test(k.textColor) ? k.textColor : '#ffffff'}">${esc$2(fit$2(k.confirm, 12))}</text>`);
        parts.push(`<text x="72" y="96" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="17" fill="${k.textColor && /^#[0-9a-f]{6}$/i.test(k.textColor) ? k.textColor : '#ffffff'}" opacity=".9">Rappuie</text>`);
    }
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="144" height="144" viewBox="0 0 144 144"${k.dimmed ? ' opacity="0.35"' : ''}>${parts.join('')}</svg>`;
    return `data:image/svg+xml;charset=utf8,${encodeURIComponent(svg)}`;
}
/** Glyphes de secours (traits 24×24) quand l'icône Material Design n'est pas disponible. */
const FALLBACK = {
    light: '<path d="M9 18h6M10 21h4"/><path d="M12 3a6 6 0 0 0-3.6 10.8c.7.6 1.1 1.3 1.1 2.2h5c0-.9.4-1.6 1.1-2.2A6 6 0 0 0 12 3z"/>',
    switch: '<path d="M12 3v8"/><path d="M6.6 6.6a7.5 7.5 0 1 0 10.8 0"/>',
    cover: '<rect x="4" y="3.5" width="16" height="17" rx="1.5"/><path d="M4 8h16M4 12h16M4 16h16"/>',
    scene: '<path d="M12 3c.6 4.2 2.8 6.4 7 7-4.2.6-6.4 2.8-7 7-.6-4.2-2.8-6.4-7-7 4.2-.6 6.4-2.8 7-7z"/>',
    sensor: '<path d="M10 14.5V5a2 2 0 1 1 4 0v9.5a4 4 0 1 1-4 0z"/>',
    media_player: '<path d="M8 5.5v13l10.5-6.5z"/>',
    lock: '<rect x="5" y="10.5" width="14" height="10" rx="2"/><path d="M8 10.5V7.5a4 4 0 0 1 8 0v3"/>',
    camera: '<path d="M4 7.5h3l1.6-2.5h6.8L17 7.5h3a1.5 1.5 0 0 1 1.5 1.5v9A1.5 1.5 0 0 1 20 19.5H4A1.5 1.5 0 0 1 2.5 18V9A1.5 1.5 0 0 1 4 7.5z"/><circle cx="12" cy="13" r="3.5"/>',
    home: '<path d="M3.5 11 12 4l8.5 7"/><path d="M6 9.5V20h12V9.5"/>',
    sleep: '<path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/>',
    pclock: '<rect x="5" y="10.5" width="14" height="10" rx="2"/><path d="M8 10.5V7.5a4 4 0 0 1 8 0v3"/>',
    shutdown: '<path d="M12 3v8"/><path d="M6.6 6.6a7.5 7.5 0 1 0 10.8 0"/>',
    restart: '<path d="M20 12a8 8 0 1 1-2.3-5.6"/><path d="M20 4v5h-5"/>',
    template: '<path d="M8 4H6a2 2 0 0 0-2 2v4l-2 2 2 2v4a2 2 0 0 0 2 2h2M16 4h2a2 2 0 0 1 2 2v4l2 2-2 2v4a2 2 0 0 1-2 2h-2"/>',
    event: '<path d="M13 2.5 4.5 13.5H12l-1 8 8.5-11H12z"/>'
};
function fallbackFor(domain) {
    if (FALLBACK[domain])
        return FALLBACK[domain];
    if (['input_boolean', 'fan', 'automation', 'siren', 'humidifier'].includes(domain))
        return FALLBACK.switch;
    if (['script', 'button', 'input_button'].includes(domain))
        return FALLBACK.scene;
    if (['binary_sensor', 'number', 'input_number', 'weather'].includes(domain))
        return FALLBACK.sensor;
    return FALLBACK.home;
}

/**
 * Réglages d'une touche Home Assistant et traduction en appel de service.
 * Fonctions pures (testées par vitest).
 */
const hexToRgb = (hex) => {
    if (!/^#[0-9a-f]{6}$/i.test(hex))
        return null;
    const n = parseInt(hex.slice(1), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
const finite$1 = (v) => typeof v === 'number' && Number.isFinite(v);
/** Valeurs d'un cycle « 100, 50, 10 » ou « Film, Lecture ». */
function cycleItems(text) {
    return (text ?? '')
        .split(/[,;\n]/)
        .map((x) => x.trim())
        .filter(Boolean);
}
/** Prochaine valeur du cycle après l'état actuel. */
function nextCycle(items, current) {
    if (!items.length)
        return undefined;
    const cur = current == null ? '' : String(current);
    const curNum = Number(cur);
    let i = items.indexOf(cur);
    if (i < 0 && cur !== '' && Number.isFinite(curNum)) {
        // La valeur lue n'est pas toujours celle demandée (49,8 % pour 50 %) : on prend
        // la plus proche, sinon « 19, 20, 21 » resterait bloqué sur deux valeurs voisines.
        let best = 1.5;
        items.forEach((x, at) => {
            const gap = Math.abs(Number(x.replace(',', '.')) - curNum);
            if (gap < best) {
                best = gap;
                i = at;
            }
        });
    }
    return items[(i + 1) % items.length];
}
/** Ce que fait un appui, selon les réglages et l'état actuel. */
function planPress(s, state) {
    const id = s.entity ?? '';
    const domain = haDomainOf(id);
    const target = id ? { entity_id: id } : undefined;
    const mode = s.mode ?? 'auto';
    const attrs = state?.attributes ?? {};
    switch (mode) {
        case 'auto': {
            if (!id)
                return { kind: 'none', reason: 'Aucune entité' };
            if (domain === 'camera')
                return { kind: 'camera', id };
            const p = defaultPress(state, id);
            return p.kind === 'service' ? p : { kind: 'none', reason: 'Affichage seul' };
        }
        case 'toggle':
            if (!id)
                return { kind: 'none', reason: 'Aucune entité' };
            if (['scene', 'script', 'button', 'input_button', 'automation'].includes(domain))
                return defaultPress(state, id);
            if (domain === 'lock')
                return { kind: 'service', domain, service: isOnState(state) ? 'lock' : 'unlock', target };
            return { kind: 'service', domain: 'homeassistant', service: 'toggle', target };
        case 'on':
        case 'off': {
            const on = mode === 'on';
            if (domain === 'cover')
                return { kind: 'service', domain, service: on ? 'open_cover' : 'close_cover', target };
            if (domain === 'valve')
                return { kind: 'service', domain, service: on ? 'open_valve' : 'close_valve', target };
            if (domain === 'lock')
                return { kind: 'service', domain, service: on ? 'unlock' : 'lock', target };
            if (domain === 'vacuum')
                return { kind: 'service', domain, service: on ? 'start' : 'return_to_base', target };
            return { kind: 'service', domain: 'homeassistant', service: on ? 'turn_on' : 'turn_off', target };
        }
        case 'preset':
            return presetPlan(s, domain, target);
        case 'cycle': {
            const items = cycleItems(s.cycle);
            if (!items.length)
                return { kind: 'none', reason: 'Liste vide' };
            if (domain === 'light') {
                const cur = state?.state === 'on' && finite$1(attrs.brightness) ? Math.round(attrs.brightness / 2.55) : 0;
                const next = Number(nextCycle(items, cur));
                return next <= 0
                    ? { kind: 'service', domain: 'light', service: 'turn_off', target }
                    : { kind: 'service', domain: 'light', service: 'turn_on', data: { brightness_pct: next }, target };
            }
            if (domain === 'cover')
                return { kind: 'service', domain, service: 'set_cover_position', data: { position: Number(nextCycle(items, attrs.current_position)) }, target };
            if (domain === 'fan')
                return { kind: 'service', domain, service: 'set_percentage', data: { percentage: Number(nextCycle(items, attrs.percentage)) }, target };
            if (domain === 'climate')
                return { kind: 'service', domain, service: 'set_temperature', data: { temperature: Number(nextCycle(items, attrs.temperature)?.replace(',', '.')) }, target };
            if (domain === 'input_select' || domain === 'select')
                return { kind: 'service', domain, service: 'select_option', data: { option: nextCycle(items, state?.state) }, target };
            if (domain === 'input_number' || domain === 'number')
                return { kind: 'service', domain, service: 'set_value', data: { value: Number(nextCycle(items, state?.state)?.replace(',', '.')) }, target };
            if (domain === 'media_player')
                return { kind: 'service', domain, service: 'select_source', data: { source: nextCycle(items, attrs.source) }, target };
            return { kind: 'none', reason: 'Cycle non géré pour ce type' };
        }
        case 'adjust': {
            const step = finite$1(s.step) && s.step !== 0 ? s.step : 10;
            if (domain === 'light')
                return { kind: 'service', domain, service: 'turn_on', data: { brightness_step_pct: step }, target };
            if (domain === 'climate') {
                const cur = finite$1(attrs.temperature) ? attrs.temperature : 20;
                return { kind: 'service', domain, service: 'set_temperature', data: { temperature: Math.round((cur + step) * 10) / 10 }, target };
            }
            if (domain === 'cover') {
                const cur = finite$1(attrs.current_position) ? attrs.current_position : 0;
                return { kind: 'service', domain, service: 'set_cover_position', data: { position: Math.max(0, Math.min(100, cur + step)) }, target };
            }
            if (domain === 'fan')
                return { kind: 'service', domain, service: step > 0 ? 'increase_speed' : 'decrease_speed', data: { percentage_step: Math.abs(step) }, target };
            if (domain === 'media_player') {
                const cur = finite$1(attrs.volume_level) ? attrs.volume_level : 0.3;
                return { kind: 'service', domain, service: 'volume_set', data: { volume_level: Math.max(0, Math.min(1, Math.round((cur + step / 100) * 100) / 100)) }, target };
            }
            if (domain === 'input_number' || domain === 'number') {
                const cur = Number(state?.state);
                const max = finite$1(attrs.max) ? attrs.max : Infinity;
                const min = finite$1(attrs.min) ? attrs.min : -Infinity;
                return { kind: 'service', domain, service: 'set_value', data: { value: Math.max(min, Math.min(max, (Number.isFinite(cur) ? cur : 0) + step)) }, target };
            }
            return { kind: 'none', reason: 'Réglage non géré pour ce type' };
        }
        case 'media': {
            const map = { play_pause: 'media_play_pause', next: 'media_next_track', previous: 'media_previous_track', volume_up: 'volume_up', volume_down: 'volume_down', stop: 'media_stop' };
            if (s.media === 'mute')
                return { kind: 'service', domain: 'media_player', service: 'volume_mute', data: { is_volume_muted: !attrs.is_volume_muted }, target };
            return { kind: 'service', domain: 'media_player', service: map[s.media ?? 'play_pause'] ?? 'media_play_pause', target };
        }
        case 'service': {
            const m = /^([a-z0-9_]+)\.([a-z0-9_]+)$/.exec((s.service ?? '').trim());
            if (!m)
                return { kind: 'none', reason: 'Service à choisir' };
            const data = parseServiceData(s.data ?? '');
            // une cible écrite dans les données prime
            const own = {};
            for (const k of ['entity_id', 'device_id', 'area_id', 'floor_id', 'label_id']) {
                if (k in data) {
                    own[k] = data[k];
                    delete data[k];
                }
            }
            const t = Object.keys(own).length ? own : s.targetSelf !== false && id ? target : undefined;
            return { kind: 'service', domain: m[1], service: m[2], data, target: t };
        }
        case 'event':
            if (!s.eventType?.trim())
                return { kind: 'none', reason: 'Événement à nommer' };
            return { kind: 'event', type: s.eventType.trim(), data: parseServiceData(s.eventData ?? '') };
        case 'camera':
            return id ? { kind: 'camera', id } : { kind: 'none', reason: 'Aucune caméra' };
        default:
            return { kind: 'none' };
    }
}
function presetPlan(s, domain, target) {
    const p = s.preset ?? {};
    switch (domain) {
        case 'light': {
            const data = {};
            if (finite$1(p.brightness))
                data.brightness_pct = p.brightness;
            const rgb = p.color ? hexToRgb(p.color) : null;
            if (rgb)
                data.rgb_color = rgb;
            else if (finite$1(p.kelvin))
                data.color_temp_kelvin = p.kelvin;
            if (data.brightness_pct === 0)
                return { kind: 'service', domain, service: 'turn_off', target };
            return { kind: 'service', domain, service: 'turn_on', data, target };
        }
        case 'cover':
            return { kind: 'service', domain, service: 'set_cover_position', data: { position: finite$1(p.position) ? p.position : 50 }, target };
        case 'climate': {
            if (p.hvac)
                return { kind: 'service', domain, service: 'set_hvac_mode', data: { hvac_mode: p.hvac }, target };
            return { kind: 'service', domain, service: 'set_temperature', data: { temperature: finite$1(p.temperature) ? p.temperature : 20 }, target };
        }
        case 'fan':
            return { kind: 'service', domain, service: 'set_percentage', data: { percentage: finite$1(p.percentage) ? p.percentage : 50 }, target };
        case 'media_player':
            return { kind: 'service', domain, service: 'volume_set', data: { volume_level: finite$1(p.volume) ? p.volume / 100 : 0.3 }, target };
        case 'input_select':
        case 'select':
            return p.option ? { kind: 'service', domain, service: 'select_option', data: { option: p.option }, target } : { kind: 'none', reason: 'Option à choisir' };
        case 'input_number':
        case 'number':
            return { kind: 'service', domain, service: 'set_value', data: { value: finite$1(p.value) ? p.value : 0 }, target };
        default:
            return { kind: 'none', reason: 'Préréglage non géré pour ce type' };
    }
}
/** La touche montre-t-elle une valeur par défaut ? (capteurs, thermostat…) */
function showsValueByDefault(entity, mode) {
    const d = haDomainOf(entity);
    if (mode === 'display' || mode === 'template')
        return true;
    return ['sensor', 'climate', 'input_number', 'number', 'weather', 'input_select', 'select', 'input_text', 'text'].includes(d);
}
/** Jauge par défaut. */
function gaugeByDefault(entity) {
    return ['light', 'cover', 'media_player', 'fan'].includes(haDomainOf(entity));
}

/**
 * Panneau lumière : un appui long sur une touche « HA : Lumière » ouvre un
 * profil Stream Deck fourni avec le plugin, réglé sur la lampe de la touche.
 *
 *   ┌────────┬────────┬────────┬────────┬────────┐
 *   │ Retour │ teinte │ teinte │ teinte │ teinte │
 *   ├────────┼────────┼────────┼────────┼────────┤
 *   │ Page   │ teinte │ teinte │ teinte │ teinte │
 *   ├────────┼────────┼────────┼────────┼────────┤
 *   │ lum. 1 │ lum. 2 │ lum. 3 │ lum. 4 │ lum. 5 │
 *   └────────┴────────┴────────┴────────┴────────┘
 *
 * Deux pages de 8 teintes (16 en tout). Une teinte est soit une couleur
 * (ampoule RVB), soit un blanc en kelvins (ampoule à nuances de blanc).
 * Fonctions pures (testées par vitest).
 */
const PANEL_PROFILE = 'profiles/multioutils-lumiere';
const PANEL_ACTION = 'com.supernon0.multioutils.ha.light-panel';
const LONG_PRESS_MS$1 = 450;
const SLOTS_PER_PAGE = 8;
const PAGES = 2;
const SLOT_COUNT = SLOTS_PER_PAGE * PAGES;
const LEVEL_COUNT = 5;
const DEFAULT_LEVELS = [10, 25, 50, 75, 100];
const HEX$1 = /^#[0-9a-f]{6}$/i;
const COLOR_MODES = ['hs', 'xy', 'rgb', 'rgbw', 'rgbww'];
const finite = (v) => typeof v === 'number' && Number.isFinite(v);
function lightCaps(st) {
    const a = st?.attributes ?? {};
    const modes = Array.isArray(a.supported_color_modes) ? a.supported_color_modes : [];
    const minK = finite(a.min_color_temp_kelvin) ? Math.round(a.min_color_temp_kelvin) : 2200;
    const maxK = finite(a.max_color_temp_kelvin) ? Math.round(a.max_color_temp_kelvin) : 6500;
    return {
        color: modes.some((m) => COLOR_MODES.includes(m)),
        white: modes.includes('color_temp'),
        minK: Math.min(minK, maxK),
        maxK: Math.max(minK, maxK)
    };
}
/** Type d'ampoule, en mots. */
function capsLabel(c) {
    if (c.color && c.white)
        return 'couleurs et blancs';
    if (c.color)
        return 'couleurs';
    if (c.white)
        return 'nuances de blanc';
    return 'luminosité seule';
}
const BASE_COLORS = ['#ff3b30', '#ff9500', '#ffcc00', '#34c759', '#00c7be', '#007aff', '#5856d6', '#ff2d92'];
const MORE_COLORS = ['#ff6f61', '#ffb340', '#c6f432', '#7ee8a2', '#64d2ff', '#a0c4ff', '#bf5af2', '#ff9ec7'];
const BASE_WHITES = [2200, 2700, 3000, 3500, 4000, 4500, 5000, 6500];
/** Blancs répartis sur la plage de l'ampoule. */
function spreadWhites(c, n) {
    return Array.from({ length: n }, (_, i) => Math.round((c.minK + ((c.maxK - c.minK) * i) / (n - 1)) / 50) * 50);
}
/** Teintes de départ selon l'ampoule. */
function defaultSlots(c) {
    if (c.color && c.white)
        return [...BASE_COLORS.map((x) => ({ c: x })), ...BASE_WHITES.map((k) => ({ k: clampK(k, c) }))];
    if (c.color)
        return [...BASE_COLORS, ...MORE_COLORS].map((x) => ({ c: x }));
    if (c.white)
        return spreadWhites(c, SLOT_COUNT).map((k) => ({ k }));
    return [];
}
const clampK = (k, c) => Math.max(c.minK, Math.min(c.maxK, Math.round(k)));
function cleanSlot(s) {
    if (!s || typeof s !== 'object')
        return null;
    const o = s;
    if (typeof o.c === 'string' && HEX$1.test(o.c))
        return { c: o.c.toLowerCase() };
    if (finite(o.k) && o.k >= 1000 && o.k <= 12000)
        return { k: Math.round(o.k) };
    return null;
}
/** Teintes affichées : celles réglées sur la touche, sinon celles de départ. */
function resolveSlots(custom, c) {
    const base = defaultSlots(c);
    const list = Array.isArray(custom) ? custom : [];
    return Array.from({ length: SLOT_COUNT }, (_, i) => (list.length ? cleanSlot(list[i]) : base[i] ?? null));
}
function resolveLevels(custom) {
    const list = Array.isArray(custom) ? custom : [];
    return DEFAULT_LEVELS.map((d, i) => {
        const v = list[i];
        return finite(v) ? Math.max(1, Math.min(100, Math.round(v))) : d;
    });
}
/** Blanc le plus proche d'une couleur (pour une ampoule sans couleurs). */
function hexToKelvin(hex) {
    const n = parseInt(hex.slice(1), 16);
    const r = (n >> 16) & 255;
    const b = n & 255;
    // plus c'est bleu, plus c'est froid
    const warm = (r - b + 255) / 510;
    return Math.round((6500 - warm * 4300) / 50) * 50;
}
/** Couleur affichée sur la touche. */
function slotHex(s) {
    return s.c ?? kelvinToHex(s.k ?? 4000);
}
/** Appel Home Assistant pour une teinte, adapté à l'ampoule. */
function slotPlan(entity, s, c) {
    if (!entity)
        return { kind: 'none', reason: 'Aucune lampe' };
    if (!s)
        return { kind: 'none', reason: 'Emplacement vide' };
    const target = { entity_id: entity };
    if (s.c) {
        if (c.color || !c.white)
            return { kind: 'service', domain: 'light', service: 'turn_on', data: { rgb_color: hexRgb(s.c) }, target };
        return { kind: 'service', domain: 'light', service: 'turn_on', data: { color_temp_kelvin: clampK(hexToKelvin(s.c), c) }, target };
    }
    const k = s.k;
    // Home Assistant convertit un blanc en couleur pour une ampoule RVB sans blancs.
    return { kind: 'service', domain: 'light', service: 'turn_on', data: { color_temp_kelvin: c.white ? clampK(k, c) : k }, target };
}
function levelPlan(entity, pct) {
    if (!entity)
        return { kind: 'none', reason: 'Aucune lampe' };
    return { kind: 'service', domain: 'light', service: 'turn_on', data: { brightness_pct: pct }, target: { entity_id: entity } };
}
const hexRgb = (hex) => {
    const n = parseInt(hex.slice(1), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
/** Luminosité actuelle en % (0 si éteinte). */
function currentLevel(st) {
    if (st?.state !== 'on')
        return 0;
    const b = st.attributes?.brightness;
    return finite(b) ? Math.round(b / 2.55) : 100;
}
/** La teinte correspond-elle à l'état actuel de la lampe ? */
function slotActive(s, st) {
    if (!s || st?.state !== 'on')
        return false;
    const a = st.attributes ?? {};
    if (s.c && a.color_mode !== 'color_temp' && Array.isArray(a.rgb_color)) {
        const [r, g, b] = hexRgb(s.c);
        const [r2, g2, b2] = a.rgb_color;
        return Math.abs(r - r2) + Math.abs(g - g2) + Math.abs(b - b2) < 24;
    }
    if (s.k && a.color_mode === 'color_temp' && finite(a.color_temp_kelvin))
        return Math.abs(s.k - a.color_temp_kelvin) <= 60;
    return false;
}
const esc$1 = (s) => s.replace(/[<>&"']/g, (ch) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&#39;' })[ch]);
const fit$1 = (t, max) => (t.length > max ? t.slice(0, max - 1).trimEnd() + '…' : t);
const lum = (hex) => {
    const [r, g, b] = hexRgb(hex);
    return (0.299 * r + 0.587 * g + 0.114 * b) / 255;
};
const FONT$2 = 'font-family="Segoe UI, Arial, sans-serif"';
const wrap = (body, dim = false) => `data:image/svg+xml;charset=utf8,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="144" height="144" viewBox="0 0 144 144"${dim ? ' opacity="0.4"' : ''}>${body}</svg>`)}`;
function textOn(bg) {
    return lum(bg) > 0.6 ? '#15161a' : '#ffffff';
}
/** Touche « teinte » : pastille pleine, coche si c'est la teinte actuelle. */
function renderSlot(look, s, active) {
    const fg = look.dark ? '#f0ede6' : '#1b1d22';
    if (!s) {
        return wrap(`<rect width="144" height="144" rx="22" fill="${look.background}"/><rect x="34" y="34" width="76" height="76" rx="38" fill="none" stroke="${fg}" stroke-opacity=".25" stroke-width="3" stroke-dasharray="7 7"/>`);
    }
    const hex = slotHex(s);
    const ink = textOn(hex);
    const label = s.k ? `<text x="72" y="124" text-anchor="middle" ${FONT$2} font-size="21" font-weight="700" fill="${ink}" opacity=".85">${s.k} K</text>` : '';
    const ring = active ? `<rect x="5" y="5" width="134" height="134" rx="19" fill="none" stroke="${ink}" stroke-width="6"/>` : '';
    const check = active ? `<path d="M50 70l15 15 30-32" fill="none" stroke="${ink}" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"/>` : '';
    return wrap(`<rect width="144" height="144" rx="22" fill="${hex}"/>${ring}${check}${label}`);
}
/** Touche « luminosité » : barres et pourcentage, en surbrillance si c'est le niveau actuel. */
function renderLevel(look, pct, index, active, lampHex) {
    const color = lampHex ?? look.accent;
    const fg = look.dark ? '#f0ede6' : '#1b1d22';
    const bg = active ? color : look.background;
    const ink = active ? textOn(color) : fg;
    const bars = Array.from({ length: LEVEL_COUNT }, (_, i) => {
        const h = 10 + i * 9;
        const on = i <= index;
        return `<rect x="${31 + i * 17}" y="${74 - h}" width="12" height="${h}" rx="3" fill="${on ? (active ? ink : color) : ink}" opacity="${on ? 1 : 0.22}"/>`;
    }).join('');
    return wrap(`<rect width="144" height="144" rx="22" fill="${bg}"/>${bars}<text x="72" y="118" text-anchor="middle" ${FONT$2} font-size="32" font-weight="700" fill="${ink}">${pct} %</text>`);
}
/** Touche « Retour ». */
function renderBack(look, name) {
    const fg = look.dark ? '#f0ede6' : '#1b1d22';
    return wrap(`<rect width="144" height="144" rx="22" fill="${look.background}"/>` +
        `<path d="M62 34 38 56l24 22M40 56h44a22 22 0 0 1 0 44h-8" fill="none" stroke="${look.accent}" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/>` +
        `<text x="72" y="130" text-anchor="middle" ${FONT$2} font-size="19" font-weight="600" fill="${fg}">${esc$1(fit$1(name || 'Retour', 13))}</text>`);
}
/** Touche « Page » : 1/2 ou 2/2, avec ce que contient la page suivante. */
function renderPage(look, page, caps, lampHex, offline) {
    const fg = look.dark ? '#f0ede6' : '#1b1d22';
    const dot = lampHex ? `<circle cx="72" cy="40" r="16" fill="${lampHex}"/>` : `<circle cx="72" cy="40" r="15" fill="none" stroke="${fg}" stroke-opacity=".35" stroke-width="3"/>`;
    const warn = offline ? `<circle cx="18" cy="18" r="8" fill="#efb36b" stroke="${look.background}" stroke-width="3"/>` : '';
    return wrap(`<rect width="144" height="144" rx="22" fill="${look.background}"/>${dot}` +
        `<text x="72" y="94" text-anchor="middle" ${FONT$2} font-size="30" font-weight="700" fill="${fg}">${page + 1} / ${PAGES}</text>` +
        `<text x="72" y="124" text-anchor="middle" ${FONT$2} font-size="17" fill="${fg}" opacity=".7">${esc$1(capsLabel(caps) === 'luminosité seule' ? 'Page' : 'Teintes')}</text>${warn}`);
}

/**
 * Touches Home Assistant du plugin : une seule action « Home Assistant » qui
 * s'adapte à l'entité choisie, plus les touches PC (veille, verrouiller,
 * éteindre, redémarrer). Les réglages se font dans le panneau de la touche
 * (ui/ha.html), qui parle au plugin par sendToPlugin.
 */
const HEX = /^#[0-9a-f]{6}$/i;
const CONFIRM_MS = 3000;
function registerHaActions(env) {
    const hub = new HaHub((...a) => streamDeck.logger.debug(a.map(String).join(' ')));
    const entries = new Map();
    let globals = {};
    const applyGlobals = (g) => {
        globals = g ?? {};
        const d = (globals.direct ?? {});
        hub.setDirect({ url: d.url ?? '', remoteUrl: d.remoteUrl ?? '', token: d.token ?? '' });
    };
    streamDeck.settings.onDidReceiveGlobalSettings((ev) => applyGlobals(ev.settings));
    void streamDeck.settings.getGlobalSettings().then(applyGlobals).catch(() => undefined);
    /** Dessin d'une icône de l'atelier MultiOutils, version allumée ou éteinte. */
    const libraryImage = async (id, on, color) => {
        const q = new URLSearchParams({ id, on: on ? '1' : '0' });
        if (color)
            q.set('color', color);
        const res = await fetch(`http://127.0.0.1:41320/icons/render?${q}`, { signal: AbortSignal.timeout(2500) });
        if (!res.ok)
            throw new Error('Icône indisponible');
        const data = await res.json();
        if (!data.image?.startsWith('data:image/svg+xml'))
            throw new Error('Icône invalide');
        return data.image;
    };
    const savedColors = async () => {
        const res = await fetch('http://127.0.0.1:41320/colorpicker/colors', { signal: AbortSignal.timeout(2500) });
        if (!res.ok)
            throw new Error('Ouvre MultiOutils pour retrouver tes couleurs.');
        const data = await res.json();
        const colors = Array.isArray(data.colors) ? data.colors.filter((c) => typeof c === 'string' && HEX.test(c)) : [];
        // « Mes couleurs » : couleurs nommées et leurs dossiers (pipette de MultiOutils).
        const lib = data.library ?? {};
        const named = (Array.isArray(lib.colors) ? lib.colors : [])
            .map((c) => c)
            .filter((c) => typeof c?.hex === 'string' && HEX.test(c.hex))
            .map((c) => ({ hex: String(c.hex), name: typeof c.name === 'string' ? c.name.slice(0, 40) : String(c.hex), folder: typeof c.folder === 'string' ? c.folder : null }));
        const folders = (Array.isArray(lib.folders) ? lib.folders : [])
            .map((f) => f)
            .filter((f) => typeof f?.id === 'string' && typeof f?.name === 'string')
            .map((f) => ({ id: String(f.id), name: String(f.name).slice(0, 40) }));
        return { colors, last: typeof data.last === 'string' ? data.last : null, library: { colors: named, folders } };
    };
    /* ───────── dessin ───────── */
    /** N'envoie le titre que s'il a changé. */
    const sendTitle = async (e, text) => {
        if (e.lastTitle && e.lastTitle.text === text)
            return;
        e.lastTitle = { text };
        await e.key.setTitle(text);
    };
    const draw = async (e) => {
        const revision = e.drawRevision = (e.drawRevision ?? 0) + 1;
        const t = env.theme();
        const s = e.s;
        const id = s.entity ?? '';
        const domain = haDomainOf(id);
        const st = id ? hub.get(id) : undefined;
        const offline = hub.status.state !== 'connected';
        const mode = s.mode ?? 'auto';
        const on = mode === 'template' || mode === 'event' || mode === 'service' ? true : isOnState(st) || ['scene', 'button', 'input_button'].includes(domain);
        const state = on ? 1 : 0;
        if (e.lastState !== state) {
            e.lastState = state;
            await e.key.setState(state);
        }
        // icône
        let iconName = (on ? s.icon : s.iconOff || s.icon) || '';
        if (!iconName) {
            if (mode === 'template')
                iconName = 'mdi:code-braces';
            else if (mode === 'event')
                iconName = 'mdi:lightning-bolt';
            else if (id)
                iconName = defaultIcon(st, id, on);
            else
                iconName = 'mdi:home-assistant';
        }
        const iconPath = iconName.startsWith('mdi:') ? hub.icon(iconName) : null;
        // couleur
        let color = HEX.test(s.color ?? '') ? s.color : t.accent;
        if (s.lightColor !== false)
            color = lightColor(st) ?? color;
        // Couleur « éteint » choisie : appliquée telle quelle (sinon le symbole est simplement atténué).
        const offColor = HEX.test(s.colorOff ?? '') ? s.colorOff : undefined;
        // textes
        const title = s.titleMode === 'none' ? '' : s.titleMode === 'custom' ? (s.titleText ?? '') : (st?.attributes?.friendly_name ?? (id ? id.split('.')[1] : 'Home Assistant'));
        let value = '';
        const customState = (st && !isUnavailable(st) && !Number.isFinite(Number(st.state))
            ? (isOnState(st) ? s.stateOnText : s.stateOffText) : undefined)?.trim();
        const hasStateText = !!(s.stateOnText?.trim() || s.stateOffText?.trim());
        const wantValue = s.valueMode === 'show' || (s.valueMode !== 'hide' && (hasStateText || showsValueByDefault(id, mode)));
        if (mode === 'template')
            value = e.templateValue ?? '…';
        else if (wantValue && st)
            value = customState || formatState(st, s.decimals ?? null);
        const gauge = (s.gauge ?? gaugeByDefault(id)) ? gaugePercent(st) : null;
        // image (caméra, pochette)
        let image = null;
        if (mode === 'camera' || (mode === 'auto' && domain === 'camera'))
            image = e.image ?? null;
        if (domain === 'media_player' && s.art !== false && st?.state === 'playing' && e.image)
            image = e.image;
        const confirming = !!e.confirmUntil && e.confirmUntil > Date.now();
        await sendTitle(e, confirming ? 'Confirmer ?' : s.customIcon ? [title, value].filter(Boolean).join('\n') : undefined);
        if (s.customIcon) {
            if (confirming)
                await e.key.showAlert();
            return;
        }
        if (s.libraryIcon && !confirming) {
            try {
                // Les deux états dessinés dans l'atelier (onglet « Éteint ») : on suit l'entité,
                // sauf si la touche est réglée sur une version fixe.
                const libOn = s.libraryState === 'on' ? true : s.libraryState === 'off' ? false : on;
                const lamp = s.libraryLampColor ? lightColor(st) : null;
                const img = await libraryImage(s.libraryIcon, libOn, lamp);
                if (revision !== e.drawRevision)
                    return;
                e.libraryFailed = false;
                await sendTitle(e, [title, value].filter(Boolean).join('\n'));
                if (img !== e.lastSvg) {
                    e.lastSvg = img;
                    await e.key.setImage(img);
                }
                return;
            }
            catch {
                if (revision !== e.drawRevision)
                    return;
                // Une seule alerte par panne (app fermée…), pas à chaque changement d'état HA ;
                // la touche retombe sur le dessin normal ci-dessous.
                if (!e.libraryFailed)
                    await e.key.showAlert();
                e.libraryFailed = true;
            }
        }
        const svg = renderKey({
            style: (s.style ?? 'accent'),
            background: t.background,
            dark: t.theme === 'dark',
            color,
            offColor,
            bgColor: HEX.test(s.bgColor ?? '') ? s.bgColor : undefined,
            on,
            iconPath: iconPath ?? null,
            fallback: mode === 'template' ? FALLBACK.template : mode === 'event' ? FALLBACK.event : fallbackFor(domain),
            title: title ? String(title) : '',
            value,
            textColor: HEX.test(s.textColor ?? '') ? s.textColor : undefined,
            gauge: gauge ?? null,
            unavailable: !!id && mode !== 'event' && mode !== 'template' && isUnavailable(st) && !offline,
            offline,
            image,
            confirm: e.confirmUntil && e.confirmUntil > Date.now() ? 'Confirmer ?' : undefined
        });
        if (revision !== e.drawRevision)
            return;
        if (svg !== e.lastSvg) {
            e.lastSvg = svg;
            await e.key.setImage(svg);
        }
    };
    hub.onChange((ids) => {
        for (const e of entries.values()) {
            if (!ids || (e.watching && ids.includes(e.watching))) {
                void refreshImage(e);
                void draw(e);
            }
        }
        for (const [device, p] of panels)
            if (!ids || ids.includes(p.entity))
                drawPanel(device);
    });
    /* ───────── panneau lumière (appui long) ───────── */
    const panels = new Map();
    const panelKeys = new Map();
    const drawPanelKey = async (k) => {
        const t = env.theme();
        const look = { dark: t.theme === 'dark', background: t.background, accent: t.accent };
        const p = panels.get(k.device);
        const st = p ? hub.get(p.entity) : undefined;
        const caps = lightCaps(st);
        const lamp = lightColor(st);
        const role = k.s.role;
        const i = Number(k.s.index) || 0;
        let svg;
        if (role === 'back')
            svg = renderBack(look, p ? p.name : 'Retour');
        else if (role === 'page')
            svg = renderPage(look, p?.page ?? 0, caps, lamp, hub.status.state !== 'connected');
        else if (role === 'slot') {
            const slot = p ? resolveSlots(p.slots, caps)[(p.page * SLOTS_PER_PAGE) + i] ?? null : null;
            svg = renderSlot(look, slot, slotActive(slot, st));
        }
        else if (role === 'level') {
            const levels = resolveLevels(p?.levels);
            const cur = currentLevel(st);
            svg = renderLevel(look, levels[i], i, !!p && cur > 0 && Math.abs(cur - levels[i]) <= 2, lamp);
        }
        else
            return;
        if (svg === k.lastSvg)
            return;
        k.lastSvg = svg;
        await k.key.setTitle('');
        await k.key.setImage(svg);
    };
    const drawPanel = (device) => {
        for (const k of panelKeys.values())
            if (k.device === device)
                void drawPanelKey(k);
    };
    const openPanel = async (e) => {
        const device = e.key.device?.id;
        const entity = e.s.entity ?? '';
        if (!device || !entity)
            return void e.key.showAlert();
        const prev = panels.get(device);
        if (prev)
            hub.unwatch(prev.entity);
        hub.watch(entity);
        const st = hub.get(entity);
        const name = e.s.titleMode === 'custom' && e.s.titleText ? e.s.titleText : (st?.attributes?.friendly_name ?? entity.split('.')[1]);
        panels.set(device, { entity, name, slots: e.s.panelSlots, levels: e.s.panelLevels, page: 0 });
        for (const k of panelKeys.values())
            if (k.device === device)
                k.lastSvg = undefined;
        try {
            await streamDeck.profiles.switchToProfile(device, PANEL_PROFILE);
        }
        catch (err) {
            streamDeck.logger.warn('[ha] panneau lumière', err);
            await e.key.showAlert();
        }
        drawPanel(device);
    };
    const closePanel = async (device) => {
        const p = panels.get(device);
        if (p)
            hub.unwatch(p.entity);
        panels.delete(device);
        await streamDeck.profiles.switchToProfile(device);
    };
    const pressPanelKey = async (k) => {
        const p = panels.get(k.device);
        if (k.s.role === 'back')
            return closePanel(k.device);
        if (!p)
            return k.key.showAlert();
        if (k.s.role === 'page') {
            p.page = (p.page + 1) % PAGES;
            drawPanel(k.device);
            return;
        }
        const st = hub.get(p.entity);
        const caps = lightCaps(st);
        const i = Number(k.s.index) || 0;
        let plan;
        if (k.s.role === 'slot')
            plan = slotPlan(p.entity, resolveSlots(p.slots, caps)[p.page * SLOTS_PER_PAGE + i] ?? null, caps);
        else if (k.s.role === 'level')
            plan = levelPlan(p.entity, resolveLevels(p.levels)[i]);
        else
            return;
        if (plan.kind !== 'service')
            return k.key.showAlert();
        try {
            await hub.call(plan.domain, plan.service, plan.data, plan.target);
        }
        catch (err) {
            streamDeck.logger.warn('[ha] panneau lumière', err);
            await k.key.showAlert();
        }
    };
    class LightPanelKey extends SingletonAction {
        manifestId = PANEL_ACTION;
        onWillAppear(ev) {
            const key = ev.action;
            const k = { key, s: (ev.payload.settings ?? {}), device: key.device?.id ?? '' };
            panelKeys.set(key.id, k);
            hub.start();
            void drawPanelKey(k);
        }
        onWillDisappear(ev) {
            panelKeys.delete(ev.action.id);
        }
        onDidReceiveSettings(ev) {
            const k = panelKeys.get(ev.action.id);
            if (!k)
                return;
            k.s = (ev.payload.settings ?? {});
            k.lastSvg = undefined;
            void drawPanelKey(k);
        }
        async onKeyDown(ev) {
            const k = panelKeys.get(ev.action.id);
            if (k)
                await pressPanelKey(k);
        }
    }
    streamDeck.actions.registerAction(new LightPanelKey());
    /** Image de caméra / pochette, rafraîchie à intervalle. */
    const refreshImage = async (e, force = false) => {
        const id = e.s.entity ?? '';
        const d = haDomainOf(id);
        const mode = e.s.mode ?? 'auto';
        let src = '';
        if (d === 'camera' && (mode === 'camera' || mode === 'auto'))
            src = id;
        else if (d === 'media_player' && e.s.art !== false) {
            const st = hub.get(id);
            const pic = st?.attributes?.entity_picture;
            if (st?.state === 'playing' && typeof pic === 'string')
                src = pic;
        }
        if (!src) {
            if (e.image) {
                e.image = null;
                void draw(e);
            }
            return;
        }
        const every = d === 'camera' ? Math.max(2, Number(e.s.refresh) || 10) * 1000 : 0;
        if (e.imageBusy && e.imageSrc === src)
            return;
        if (!force && e.imageSrc === src && (!every || Date.now() - (e.imageAt ?? 0) < every))
            return;
        e.imageSrc = src;
        e.imageAt = Date.now();
        e.imageBusy = true;
        let img = null;
        try {
            img = await hub.image(src, 144);
        }
        finally {
            e.imageBusy = false;
        }
        // l'entité a pu changer pendant l'attente
        if (img && e.imageSrc === src) {
            e.image = img;
            void draw(e);
        }
    };
    const refreshTemplate = async (e, force = false) => {
        if (e.s.mode !== 'template' || !e.s.template?.trim())
            return;
        const every = Math.max(2, Number(e.s.refresh) || 10) * 1000;
        if (!force && Date.now() - (e.templateAt ?? 0) < every)
            return;
        e.templateAt = Date.now();
        try {
            e.templateValue = (await hub.template(e.s.template)).trim();
        }
        catch (err) {
            e.templateValue = '⚠';
            streamDeck.logger.warn('modèle', err);
        }
        void draw(e);
    };
    const setSettings = (e, s) => {
        if (e.editorToken)
            void editorRequest('reply', { token: e.editorToken, settings: s }).catch(() => undefined);
        if (s.customIcon && !e.s.customIcon) {
            void e.key.setImage(undefined, { state: 0 });
            void e.key.setImage(undefined, { state: 1 });
        }
        const nextId = s.entity ?? '';
        if (nextId !== e.watching) {
            if (e.watching)
                hub.unwatch(e.watching);
            if (nextId)
                hub.watch(nextId);
            e.watching = nextId;
            e.image = null;
            e.imageSrc = undefined;
        }
        e.s = s;
        e.lastSvg = undefined;
        e.lastTitle = undefined;
        e.libraryFailed = false;
        e.confirmUntil = 0;
        e.templateAt = 0;
        void refreshImage(e, true);
        void refreshTemplate(e, true);
        void draw(e);
    };
    // Rafraîchissements périodiques : confirmation, caméras, modèles.
    setInterval(() => {
        for (const e of entries.values()) {
            if (e.confirmUntil && e.confirmUntil < Date.now()) {
                e.confirmUntil = 0;
                void draw(e);
            }
        }
    }, 600);
    setInterval(() => {
        for (const e of entries.values()) {
            void refreshImage(e);
            void refreshTemplate(e);
        }
    }, 2000);
    /* ───────── appui ───────── */
    const usesPanel = (e) => e.s.panel === true && haDomainOf(e.s.entity ?? '') === 'light';
    const press = async (e) => {
        const s = e.s;
        if (s.confirm) {
            if (!e.confirmUntil || e.confirmUntil < Date.now()) {
                e.confirmUntil = Date.now() + CONFIRM_MS;
                await draw(e);
                await e.key.showAlert();
                return;
            }
            e.confirmUntil = 0;
            await draw(e);
        }
        const st = s.entity ? hub.get(s.entity) : undefined;
        try {
            const plan = planPress(s, st);
            if (plan.kind === 'service')
                await hub.call(plan.domain, plan.service, plan.data, plan.target);
            else if (plan.kind === 'event')
                await hub.event(plan.type, plan.data);
            else if (plan.kind === 'camera') {
                if (s.cameraOpen === false)
                    await refreshImage(e, true);
                else
                    await hub.openCamera(plan.id);
            }
            else if (s.mode === 'template') {
                await refreshTemplate(e, true);
                return;
            }
            else {
                await e.key.showAlert();
                return;
            }
            await e.key.showOk();
        }
        catch (err) {
            streamDeck.logger.warn('[ha] appui', err);
            await e.key.showAlert();
        }
    };
    /* ───────── panneau de réglages ───────── */
    const reply = (payload) => {
        void streamDeck.ui.current?.sendToPropertyInspector(payload);
    };
    const editorRequest = async (path, body) => {
        const res = await fetch(`http://127.0.0.1:41320/ha/editor/${path}`, {
            method: body === undefined ? 'GET' : 'POST',
            ...(body === undefined ? {} : { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }),
            signal: AbortSignal.timeout(path === 'open' ? 15000 : 5000)
        });
        if (!res.ok)
            throw new Error('Ouvre MultiOutils pour utiliser la grande fenêtre.');
        return await res.json();
    };
    const pollEditor = (e, kind, token) => {
        if (e.editorPolling === token)
            return;
        e.editorPolling = token;
        const run = async () => {
            if (e.editorToken !== token)
                return;
            try {
                const data = await editorRequest(`messages?token=${encodeURIComponent(token)}`);
                for (const raw of (Array.isArray(data.messages) ? data.messages : [])) {
                    const message = raw;
                    if (message.event === 'setSettings' && message.payload) {
                        await e.key.setSettings(message.payload);
                        setSettings(e, message.payload);
                    }
                    else if (message.event === 'sendToPlugin' && message.payload) {
                        // Le grand sélecteur peut rester ouvert sans bloquer les autres réglages.
                        void onMessage(e, message.payload, kind, (payload) => {
                            void editorRequest('reply', { token, payload }).catch(() => undefined);
                        });
                    }
                }
                if (data.closed) {
                    e.editorToken = undefined;
                    e.editorPolling = undefined;
                    return;
                }
            }
            catch {
                e.editorToken = undefined;
                e.editorPolling = undefined;
                return;
            }
            setTimeout(() => void run(), 350);
        };
        void run();
    };
    const onMessage = async (e, msg, kind, respond = reply) => {
        const reply = respond;
        const cmd = msg.cmd;
        try {
            if (cmd === 'editor' && e) {
                const data = await editorRequest('open', { context: e.key.id, action: kind.uuid, settings: e.s });
                if (typeof data.token !== 'string')
                    throw new Error('Éditeur indisponible');
                if (entries.get(e.key.id) !== e) {
                    void editorRequest('close', { token: data.token }).catch(() => undefined);
                    return;
                }
                e.editorToken = data.token;
                pollEditor(e, kind, data.token);
                reply({ cmd, ok: true });
            }
            else if (cmd === 'iconPair') {
                // Aperçu des deux versions (allumée / éteinte) d'une icône de l'atelier.
                const id = String(msg.id ?? '');
                const [onImg, offImg] = await Promise.all([libraryImage(id, true, null), libraryImage(id, false, null)]);
                reply({ cmd, id, on: onImg, off: offImg });
            }
            else if (cmd === 'savedColors') {
                // App fermée : pas d'erreur, simplement aucune couleur proposée.
                const saved = await savedColors().catch(() => null);
                reply({ cmd, colors: saved?.colors ?? [], library: saved?.library ?? { colors: [], folders: [] } });
            }
            else if (cmd === 'pickColor') {
                // Lance la pipette de MultiOutils et attend la couleur prise (1 min au plus).
                const before = (await savedColors()).last;
                const res = await fetch('http://127.0.0.1:41320/command/colorpicker.start', { method: 'POST', signal: AbortSignal.timeout(3000) });
                if (!res.ok)
                    throw new Error('Ouvre MultiOutils pour utiliser la pipette.');
                const target = String(msg.target ?? '');
                for (let waited = 0; waited < 60_000; waited += 700) {
                    await new Promise((r) => setTimeout(r, 700));
                    const now = await savedColors().catch(() => null);
                    if (now && now.last && now.last !== before)
                        return reply({ cmd: 'savedColors', colors: now.colors, library: now.library, picked: now.colors[0] ?? '', target });
                }
                const end = await savedColors();
                reply({ cmd: 'savedColors', colors: end.colors, library: end.library });
            }
            else if (cmd === 'iconLibrary') {
                const res = await fetch('http://127.0.0.1:41320/icons/library', { signal: AbortSignal.timeout(2500) });
                if (!res.ok)
                    throw new Error('Ouvre MultiOutils pour accéder à l’atelier.');
                const data = await res.json();
                reply({ cmd, designs: data.designs ?? [] });
            }
            else if (cmd === 'status') {
                reply({ cmd, status: hub.status, direct: { url: globals.direct?.url ?? '', remoteUrl: globals.direct?.remoteUrl ?? '', hasToken: !!globals.direct?.token }, hasClip: !!globals.clip });
            }
            else if (cmd === 'catalog') {
                const cat = await hub.catalog();
                reply({ cmd, catalog: cat });
            }
            else if (cmd === 'search') {
                const cat = await hub.catalog();
                const list = searchEntities(cat.entities, String(msg.q ?? ''), { area: msg.area || undefined, floor: msg.floor || undefined, domain: msg.domain || undefined });
                reply({ cmd, results: list });
            }
            else if (cmd === 'services') {
                reply({ cmd, services: (await hub.services()) });
            }
            else if (cmd === 'openPanel' && e) {
                await openPanel(e);
                reply({ cmd, ok: true });
            }
            else if (cmd === 'state') {
                const id = String(msg.id ?? '');
                reply({ cmd, id, state: (hub.get(id) ?? null) });
            }
            else if (cmd === 'test' && e) {
                await press({ ...e, s: { ...e.s, confirm: false } });
                reply({ cmd, ok: true });
            }
            else if (cmd === 'preview' && e) {
                reply({ cmd, image: e.lastSvg ?? '' });
            }
            else if (cmd === 'direct') {
                const d = (msg.direct ?? {});
                const cur = globals.direct ?? {};
                const next = { ...globals, direct: { url: d.url ?? cur.url ?? '', remoteUrl: d.remoteUrl ?? cur.remoteUrl ?? '', token: d.token === undefined ? (cur.token ?? '') : d.token } };
                await streamDeck.settings.setGlobalSettings(next);
                applyGlobals(next);
                reply({ cmd, ok: true });
            }
            else if (cmd === 'pick' && e) {
                if (hub.status.mode !== 'app')
                    return reply({ cmd, error: 'Le grand sélecteur a besoin de MultiOutils ouvert.' });
                const id = await hub.pick(e.s.entity, kind.domains, String(msg.title ?? ''));
                if (!id)
                    return reply({ cmd, ok: false });
                const same = (e.s.entity ?? '').split('.')[0] === id.split('.')[0];
                const { mode: _m, preset: _p, ...rest } = e.s;
                const s = same ? { ...e.s, entity: id } : { ...rest, entity: id };
                await e.key.setSettings(s);
                setSettings(e, s);
                reply({ cmd, ok: true, settings: s });
            }
            else if (cmd === 'copy' && e) {
                const { entity: _ent, ...rest } = e.s;
                const next = { ...globals, clip: rest };
                await streamDeck.settings.setGlobalSettings(next);
                applyGlobals(next);
                reply({ cmd, ok: true });
            }
            else if (cmd === 'paste' && e) {
                if (!globals.clip)
                    return reply({ cmd, ok: false });
                const s = { ...globals.clip, entity: e.s.entity };
                await e.key.setSettings(s);
                setSettings(e, s);
                reply({ cmd, ok: true, settings: s });
            }
        }
        catch (err) {
            reply({ cmd: String(cmd), error: err instanceof Error ? err.message : String(err) });
        }
    };
    // une action par modèle de touche (lumière, volet, capteur…), même code
    for (const kind of HA_KINDS) {
        class HaKey extends SingletonAction {
            manifestId = kind.uuid;
            async onWillAppear(ev) {
                const key = ev.action;
                const e = { key, s: {}, watching: '' };
                entries.set(key.id, e);
                let s = (ev.payload.settings ?? {});
                // touche neuve : réglages de départ du modèle
                if (!Object.keys(s).length && Object.keys(kind.defaults).length) {
                    s = { ...kind.defaults };
                    await key.setSettings(s);
                }
                setSettings(e, s);
                hub.start();
            }
            onWillDisappear(ev) {
                const id = ev.action.id;
                const e = entries.get(id);
                if (e?.watching)
                    hub.unwatch(e.watching);
                if (e)
                    e.drawRevision = (e.drawRevision ?? 0) + 1;
                // Page changée pendant l'appui : l'appui long ne doit plus ouvrir le panneau.
                clearTimeout(e?.holdTimer);
                if (e?.editorToken) {
                    void editorRequest('close', { token: e.editorToken }).catch(() => undefined);
                    e.editorToken = undefined;
                }
                entries.delete(id);
            }
            onDidReceiveSettings(ev) {
                const e = entries.get(ev.action.id);
                if (e)
                    setSettings(e, (ev.payload.settings ?? {}));
            }
            async onKeyDown(ev) {
                const e = entries.get(ev.action.id);
                if (!e)
                    return;
                // Panneau lumière : l'appui court agit au relâchement, l'appui long ouvre le panneau.
                if (usesPanel(e)) {
                    clearTimeout(e.holdTimer);
                    e.held = false;
                    e.holdTimer = setTimeout(() => {
                        e.holdTimer = undefined;
                        e.held = true;
                        void openPanel(e);
                    }, LONG_PRESS_MS$1);
                    return;
                }
                await press(e);
            }
            async onKeyUp(ev) {
                const e = entries.get(ev.action.id);
                if (!e || !e.holdTimer)
                    return;
                clearTimeout(e.holdTimer);
                e.holdTimer = undefined;
                if (!e.held)
                    await press(e);
            }
            async onSendToPlugin(ev) {
                const e = entries.get(ev.action.id);
                await onMessage(e, (ev.payload ?? {}), kind);
            }
        }
        streamDeck.actions.registerAction(new HaKey());
    }
    registerPcActions();
}
/* ───────── touches PC ───────── */
const PC = [
    { uuid: 'com.supernon0.multioutils.pc-sleep', command: 'pc.sleep', glyph: 'sleep', label: 'Veille', confirm: false },
    { uuid: 'com.supernon0.multioutils.pc-lock', command: 'pc.lock', glyph: 'pclock', label: 'Verrouiller', confirm: false },
    { uuid: 'com.supernon0.multioutils.pc-shutdown', command: 'pc.shutdown', glyph: 'shutdown', label: 'Éteindre', confirm: true },
    { uuid: 'com.supernon0.multioutils.pc-restart', command: 'pc.restart', glyph: 'restart', label: 'Redémarrer', confirm: true }
];
/** Touches PC : l'image reste celle du manifeste (ou celle choisie dans
 *  Stream Deck) ; la confirmation s'affiche dans le titre. */
function registerPcActions() {
    for (const def of PC) {
        const keys = new Map();
        const draw = (k) => k.until > Date.now() ? k.key.setTitle('Confirmer ?') : k.key.setTitle();
        class PcKey extends SingletonAction {
            manifestId = def.uuid;
            onWillAppear(ev) {
                const key = ev.action;
                const k = { key, s: ev.payload.settings ?? {}, until: 0 };
                keys.set(key.id, k);
                return Promise.resolve();
            }
            onWillDisappear(ev) {
                keys.delete(ev.action.id);
            }
            onDidReceiveSettings(ev) {
                const k = keys.get(ev.action.id);
                if (!k)
                    return;
                k.s = ev.payload.settings ?? {};
            }
            async onKeyDown(ev) {
                const k = keys.get(ev.action.id);
                if (!k)
                    return;
                const needConfirm = k.s.confirm ?? def.confirm;
                if (needConfirm && k.until < Date.now()) {
                    k.until = Date.now() + CONFIRM_MS;
                    await draw(k);
                    setTimeout(() => void draw(k), CONFIRM_MS + 50);
                    return;
                }
                if (needConfirm) {
                    k.until = 0;
                    await draw(k);
                }
                try {
                    const res = await fetch(`http://127.0.0.1:41320/command/${def.command}`, { method: 'POST', signal: AbortSignal.timeout(3000) });
                    if (!res.ok)
                        throw new Error(`HTTP ${res.status}`);
                    await k.key.showOk();
                }
                catch {
                    await k.key.showAlert();
                }
            }
        }
        streamDeck.actions.registerAction(new PcKey());
    }
}

/**
 * Pistes du mixeur Stream Deck : toutes les applications ouvertes qu'on entend,
 * même silencieuses (les sons de Windows en dernier). Les épinglées
 * d'abord, puis par nom, pour que chaque appli garde sa place sur les touches.
 */
function deckTracks(tracks) {
    return tracks
        .filter((track) => track.heard !== false)
        .sort((a, b) => Number(b.pinned) - Number(a.pinned)
        || Number(a.id === 'system') - Number(b.id === 'system')
        || a.name.localeCompare(b.name, 'fr', { sensitivity: 'base' }));
}

const AUDIO_PROFILE = 'profiles/multioutils-son';
const AUDIO_KEY = 'com.supernon0.multioutils.audio-panel';
const CONTENT = [1, 2, 3, 4, 6, 7, 8, 9, 11, 12, 13];
function column(slots, col, target, id, title, step) {
    const track = 'active' in target ? target : undefined;
    const { muted, volume } = target;
    slots[col] = { title, icon: track?.icon, muted, locked: track?.locked, track, command: { action: 'mute', target: id } };
    for (const [index, gauge, direction] of [[col + 5, 'upper', 1], [col + 10, 'lower', -1]]) {
        slots[index] = { gauge, volume, muted, locked: track?.locked, command: { action: 'step', target: id, value: direction * step } };
    }
}
function paginate(slots, page, count, capacity) {
    const last = Math.max(0, Math.ceil(count / capacity) - 1);
    page.number = Math.min(page.number, last);
    if (page.number < last)
        slots[5] = { title: 'Suivante', nav: 'next' };
    if (page.number > 0)
        slots[10] = { title: 'Précédente', nav: 'previous' };
    return page.number * capacity;
}
function audioSlots(state, page) {
    const slots = Array.from({ length: 15 }, () => ({}));
    slots[0] = { title: 'Retour', nav: 'back', backTo: 'profile' };
    if (!state) {
        slots[2] = { title: 'MultiOutils', icon: '!' };
        return slots;
    }
    if (page.routing) {
        const track = state.tracks.find((item) => item.id === page.routing?.id) ?? page.routing;
        slots[0] = { title: 'Annuler', nav: 'back', backTo: 'mix' };
        slots[7] = { title: page.routeAll ? 'Toutes les pistes' : track.name, icon: page.routeAll ? '≡' : track.icon };
        if (state.status !== 'ready')
            return slots;
        if (!state.canRoute) {
            // Windows ne permet pas le changement direct : on ouvre son mixeur.
            slots[1] = { title: 'Sortie dans Windows', command: { action: 'windows-mixer' }, icon: '↗', closeRouting: true };
            return slots;
        }
        if (track.locked && !page.routeAll) {
            slots[2] = { title: 'Piste verrouillée', icon: '🔒' };
        }
        else {
            state.routes.forEach((route, index) => {
                const ready = route.device !== null && route.connected;
                slots[1 + index] = {
                    title: route.name,
                    icon: ready ? String(index + 1) : '–',
                    active: !page.routeAll && ready && track.assigned === route.device,
                    disabled: !ready,
                    command: ready ? { action: 'route', target: page.routeAll ? 'visible' : track.id, route: index } : undefined,
                    closeRouting: ready
                };
                if (!ready)
                    slots[1 + index].title = route.name + (route.device ? ' débranchée' : ' à régler');
            });
            slots[3] = { title: 'Les deux · bientôt', icon: '⇉', disabled: true };
        }
        slots[14] = { title: 'Toutes les pistes', icon: page.routeAll ? '✓' : '≡', active: page.routeAll, toggleAll: true };
        return slots;
    }
    if (page.mode === 'soundboards') {
        const bank = state.banks.find((item) => item.id === page.bank);
        if (bank)
            slots[0] = { title: 'Banques', nav: 'back', backTo: 'banks' };
        const entries = bank?.clips ?? state.banks;
        const from = paginate(slots, page, entries.length, CONTENT.length);
        entries.slice(from, from + CONTENT.length).forEach((entry, index) => {
            if ('volume' in entry) {
                const clip = entry;
                slots[CONTENT[index]] = {
                    title: clip.name, icon: clip.icon || '▶', design: clip.design, active: clip.id === state.playing,
                    command: { action: 'play', target: clip.id }
                };
            }
            else {
                slots[CONTENT[index]] = { title: entry.name, bank: entry.id, icon: '▤' };
            }
        });
        slots[14] = { title: 'Arrêt', icon: '■', command: { action: 'stop' } };
        return slots;
    }
    const master = state.outputs.find((item) => item.id === state.master);
    if (state.status !== 'ready') {
        slots[2] = { title: 'Son indisponible', icon: '!' };
        return slots;
    }
    let col = 1;
    if (master && page.masterColumn)
        column(slots, col++, master, 'master', 'Volume général', page.step);
    // Toutes les applis ouvertes qu'on entend, même silencieuses, à place fixe.
    const tracks = deckTracks(state.tracks);
    const capacity = 5 - col;
    const from = paginate(slots, page, tracks.length, capacity);
    tracks.slice(from, from + capacity).forEach((track) => column(slots, col++, track, track.id, track.name, page.step));
    return slots;
}

const AUDIO_DARK = { theme: 'dark', accent: '#a99bff', background: '#141b28', live: '#4fc0ad' };
function escape(value) {
    return value.replace(/[<>&"'\u0000-\u001f]/g, (char) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&apos;' }[char] ?? ' '));
}
function validImage(value) {
    return typeof value === 'string' && value.length < 140000 && /^data:image\/png;base64,[a-zA-Z0-9+/=]+$/.test(value);
}
function compact(value) {
    const chars = Array.from(value);
    if (chars.length <= 14)
        return [value];
    const index = chars.slice(0, 15).lastIndexOf(' ');
    const split = index > 2 ? index : 14;
    return [
        chars.slice(0, split).join(''),
        chars.slice(split).join('').trim().length <= 14
            ? chars.slice(split).join('').trim() : chars.slice(split, split + 13).join('').trim() + '…'
    ];
}
/**
 * Contenu d'une icône de l'atelier (SVG 144×144 dessiné par MultiOutils),
 * sans la balise <svg> pour l'inclure dans la touche. null si invalide.
 */
function designMarkup(dataUrl) {
    if (typeof dataUrl !== 'string' || dataUrl.length > 400000)
        return null;
    const match = /^data:image\/svg\+xml;charset=utf-8,(.*)$/s.exec(dataUrl);
    if (!match)
        return null;
    let svg;
    try {
        svg = decodeURIComponent(match[1]);
    }
    catch {
        return null;
    }
    const open = /^<svg\b[^>]*viewBox="0 0 (\d+) \1"[^>]*>/.exec(svg);
    if (!open || !svg.endsWith('</svg>'))
        return null;
    const body = svg.slice(open[0].length, -'</svg>'.length);
    if (/<script|<foreignObject|\son[a-z]+\s*=/i.test(body))
        return null;
    const scale = 144 / Number(open[1]);
    return scale === 1 ? body : '<g transform="scale(' + scale + ')">' + body + '</g>';
}
function renderAudioSlot(slot, look, custom, design) {
    if (slot.nav && design) {
        // icône de navigation choisie dans l'atelier : elle occupe toute la touche
        const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 144 144" width="144" height="144">' + design + '</svg>';
        return 'data:image/svg+xml;charset=utf8,' + encodeURIComponent(svg);
    }
    if (slot.nav && validImage(custom))
        return custom;
    const foreground = look.theme === 'dark' ? '#f0ede6' : '#1b1d22';
    const accent = slot.muted ? (look.theme === 'dark' ? '#ff9882' : '#bf3f2c') : look.accent;
    const text = (x, y, size, value, fill = foreground) => '<text x="' + x + '" y="' + y + '" font-size="' + size + '" fill="' + fill + '">' + escape(value) + '</text>';
    let content = '';
    if (slot.gauge) {
        const volume = slot.volume ?? 0;
        const upper = slot.gauge === 'upper';
        const height = Math.round(volume * 2.4);
        const rail = upper ? 24 : -12;
        const top = (upper ? 264 : 120) - height;
        content = '<rect x="90" y="' + rail + '" width="18" height="132" rx="9" fill="' + foreground + '" opacity=".25"/>'
            + '<rect x="90" y="' + top + '" width="18" height="' + height + '" rx="8" fill="' + accent + '"/>'
            + text(48, 67, 40, upper ? '+' : '−', accent)
            + (upper ? text(48, 107, 20, volume + ' %') : '');
    }
    else if (slot.title) {
        const { nav, icon } = slot;
        // icône de l'atelier : 64 px en haut de la touche (contenu 144 réduit)
        if (design)
            content += '<g transform="translate(40 10) scale(' + (64 / 144).toFixed(4) + ')">' + design + '</g>';
        else if (validImage(icon))
            content += '<image x="46" y="16" width="52" height="52" href="' + icon + '"/>';
        else
            content += text(72, 65, 40, nav === 'back' ? '↩' : nav === 'previous' ? '‹' : nav === 'next' ? '›' : icon || '♪', accent);
        if (slot.locked)
            content += text(122, 28, 14, '🔒');
        if (slot.muted)
            content += text(72, 84, 16, 'Muet', accent);
        if (slot.active)
            content += '<circle cx="125" cy="20" r="6" fill="' + look.live + '"/>';
        compact(slot.title).forEach((line, index) => { content += text(72, 107 + index * 21, 17, line); });
    }
    const background = slot.title || slot.gauge ? look.background : '#080a0d';
    const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 144 144" width="144" height="144">'
        + '<rect width="144" height="144" fill="' + background + '"/>'
        + '<g font-family="system-ui,Segoe UI,sans-serif" font-weight="600" text-anchor="middle"'
        + (slot.disabled ? ' opacity=".4"' : '') + '>'
        + content + '</g></svg>';
    return 'data:image/svg+xml;charset=utf8,' + encodeURIComponent(svg);
}

const BASE = 'http://127.0.0.1:41320';
const pages = new Map();
const keys$1 = new Map();
/** Touches « Volume général » posées sur n'importe quel profil. */
const masterKeys = new Map();
const watched = () => keys$1.size + masterKeys.size > 0;
const held = new Map();
let snapshot = null;
let look = AUDIO_DARK;
let listening = false;
let mutations = Promise.resolve();
/** Icônes de l'atelier déjà dessinées (null : introuvable), vidées quand l'atelier change. */
const designs = new Map();
const loadingDesigns = new Set();
let designsVersion = -1;
function designFor(id) {
    if (!id)
        return null;
    if (snapshot && snapshot.icons !== designsVersion) {
        designsVersion = snapshot.icons;
        designs.clear();
    }
    if (designs.has(id))
        return designs.get(id) ?? null;
    if (!loadingDesigns.has(id)) {
        loadingDesigns.add(id);
        void get$1('/icons/render?id=' + encodeURIComponent(id))
            .then((data) => designs.set(id, designMarkup(data.image)))
            // MultiOutils fermé : on réessaiera dans 10 s, sans boucle de requêtes
            .catch(() => { designs.set(id, null); setTimeout(() => designs.get(id) === null && designs.delete(id), 10000); })
            .finally(() => { loadingDesigns.delete(id); draw(); });
    }
    return null;
}
const text$2 = (value) => typeof value === 'string' && value ? value : undefined;
function newPage(settings = {}, forced) {
    const { mode, bank, step, masterColumn } = settings;
    const icon = (nav) => ({ design: text$2(settings[nav + 'Design']), image: text$2(settings[nav + 'Icon']) });
    return {
        mode: forced ?? (mode === 'soundboards' ? mode : 'mix'),
        bank: typeof bank === 'string' ? bank : undefined,
        step: typeof step === 'number' && [2, 5, 10].includes(step) ? step : 5,
        masterColumn: masterColumn === true,
        number: 0,
        icons: { back: icon('back'), next: icon('next'), previous: icon('previous') }
    };
}
function pageFor(device) {
    let page = pages.get(device);
    if (!page) {
        page = newPage();
        pages.set(device, page);
    }
    return page;
}
/** Image d'une touche « Volume général » (pourcentage en direct). */
function masterSlot(state, mode) {
    const master = state?.outputs.find((item) => item.id === state.master);
    if (!master)
        return { title: 'Volume général', icon: '!' };
    const percent = master.volume + ' %';
    if (mode === 'up')
        return { title: 'Monter · ' + percent, icon: '+', muted: master.muted };
    if (mode === 'down')
        return { title: 'Baisser · ' + percent, icon: '−', muted: master.muted };
    return { title: 'Général · ' + percent, icon: master.muted ? '🔇' : '🔊', muted: master.muted };
}
function draw() {
    for (const key of masterKeys.values()) {
        const image = renderAudioSlot(masterSlot(snapshot, key.mode), look);
        if (image === key.last)
            continue;
        key.last = image;
        void key.draw(image).catch(() => { key.last = undefined; });
    }
    const available = new Map();
    for (const key of keys$1.values()) {
        const page = pageFor(key.device);
        if (!available.has(key.device))
            available.set(key.device, audioSlots(snapshot, page));
        const slot = available.get(key.device)[key.slot];
        const custom = slot.nav ? page.icons[slot.nav] : undefined;
        const image = renderAudioSlot(slot, look, custom?.image, designFor(custom?.design ?? slot.design));
        if (image === key.last)
            continue;
        key.last = image;
        void key.draw(image).catch((error) => {
            if (key.last === image)
                key.last = undefined;
            streamDeck.logger.warn('[audio] dessin', error);
        });
    }
}
async function get$1(path, timeout = 2200) {
    const response = await fetch(BASE + path, { signal: AbortSignal.timeout(timeout) });
    if (!response.ok)
        throw new Error('HTTP ' + response.status);
    return response.json();
}
function accept(next, since) {
    if (!Array.isArray(next.tracks))
        throw new Error('format');
    // since > révision reçue : MultiOutils a redémarré, son compteur repart de zéro.
    const restarted = since !== undefined && next.revision < since;
    if (restarted || !snapshot || next.revision >= snapshot.revision)
        snapshot = next;
}
/**
 * Tant que des touches du profil Son sont affichées, le plugin attend le
 * prochain changement (la requête reste ouverte côté MultiOutils jusqu'à ce que
 * quelque chose bouge). Aucune requête en boucle quand rien ne change.
 */
async function listen() {
    if (listening)
        return;
    listening = true;
    let since = -1;
    while (watched()) {
        try {
            const next = await get$1('/audio/state?since=' + since, 30000);
            accept(next, since);
            since = next.revision;
        }
        catch {
            snapshot = null;
            since = -1;
            draw();
            await new Promise((resolve) => setTimeout(resolve, 2000));
            continue;
        }
        draw();
    }
    listening = false;
}
async function refreshTheme() {
    if (!watched())
        return;
    const next = await get$1('/theme').catch(() => null);
    if (!next || ![next.accent, next.background, next.live].every((value) => /^#[0-9a-f]{6}$/i.test(value)))
        return;
    if (JSON.stringify(next) === JSON.stringify(look))
        return;
    look = next;
    draw();
}
/** Envoie une commande à MultiOutils ; renvoie false (et un ⚠ sur la touche) en cas d'échec. */
function send(command, key) {
    const result = mutations.then(async () => {
        try {
            const response = await fetch(BASE + '/audio/control', {
                method: 'POST', headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(command), signal: AbortSignal.timeout(3000)
            });
            if (!response.ok)
                throw new Error('HTTP ' + response.status);
            accept(await response.json());
            draw();
            return true;
        }
        catch (error) {
            streamDeck.logger.warn('[audio]', error);
            await key.showAlert().catch(() => undefined);
            return false;
        }
    });
    mutations = result.then(() => undefined);
    return result;
}
/** Touche qui ouvre le profil Son : « Son : mixeur », « Son : soundboards » (ou l'ancienne touche à choix). */
class AudioProfileOpener extends SingletonAction {
    mode;
    manifestId;
    constructor(id, mode) {
        super();
        this.mode = mode;
        this.manifestId = 'com.supernon0.multioutils.' + id;
    }
    async onKeyDown(event) {
        const device = event.action.device.id;
        pages.set(device, newPage(event.payload.settings, this.mode));
        try {
            await streamDeck.profiles.switchToProfile(device, AUDIO_PROFILE);
        }
        catch (error) {
            pages.delete(device);
            streamDeck.logger.warn('[audio] profil', error);
            await event.action.showAlert();
        }
    }
}
class AudioMasterKey extends SingletonAction {
    manifestId = 'com.supernon0.multioutils.audio-master';
    onWillAppear(event) {
        if (event.action.isKey())
            this.register(event.action, event.payload.settings);
    }
    onDidReceiveSettings(event) {
        if (event.action.isKey())
            this.register(event.action, event.payload.settings);
    }
    onWillDisappear(event) {
        masterKeys.delete(event.action.id);
    }
    register(key, settings) {
        const mode = settings.masterMode === 'up' || settings.masterMode === 'down' ? settings.masterMode : 'mute';
        const step = typeof settings.step === 'number' && [2, 5, 10].includes(settings.step) ? settings.step : 5;
        masterKeys.set(key.id, { draw: (image) => key.setImage(image), mode, step });
        draw();
        void listen();
        void refreshTheme();
    }
    async onKeyDown(event) {
        const key = masterKeys.get(event.action.id);
        const mode = key?.mode ?? 'mute';
        await send(mode === 'mute' ? { action: 'mute', target: 'master' }
            : { action: 'step', target: 'master', value: (mode === 'up' ? 1 : -1) * (key?.step ?? 5) }, event.action);
    }
}
class AudioPanelKey extends SingletonAction {
    manifestId = AUDIO_KEY;
    onWillAppear(event) {
        if (event.action.isKey())
            this.addKey(event.action, event.payload.settings.slot);
    }
    onDidReceiveSettings(event) {
        if (event.action.isKey())
            this.addKey(event.action, event.payload.settings.slot);
    }
    addKey(key, slot) {
        if (slot === undefined || !Number.isInteger(slot) || slot < 0 || slot > 14)
            return;
        keys$1.set(key.id, { draw: (image) => key.setImage(image), device: key.device.id, slot });
        draw();
        void listen();
        void refreshTheme();
    }
    onWillDisappear(event) {
        const id = event.action.id;
        clearTimeout(held.get(id)?.timer);
        held.delete(id);
        keys$1.delete(id);
    }
    onKeyDown(event) {
        const key = keys$1.get(event.action.id);
        if (!key || held.has(event.action.id))
            return;
        const page = pageFor(key.device);
        const slot = audioSlots(snapshot, page)[key.slot];
        const press = {
            slot, long: false, timer: setTimeout(() => {
                if (!slot.track || page.mode !== 'mix' || page.routing)
                    return;
                press.long = true;
                page.routing = slot.track;
                draw();
            }, 500)
        };
        held.set(event.action.id, press);
    }
    async onKeyUp(event) {
        const id = event.action.id;
        const press = held.get(id);
        if (!press)
            return;
        clearTimeout(press.timer);
        held.delete(id);
        const key = keys$1.get(id);
        if (!key || press.long)
            return;
        const page = pageFor(key.device);
        const { slot } = press;
        if (slot.backTo === 'profile') {
            pages.delete(key.device);
            await streamDeck.profiles.switchToProfile(key.device).catch(() => event.action.showAlert());
            return;
        }
        if (slot.backTo === 'banks') {
            page.bank = undefined;
            page.number = 0;
        }
        if (slot.backTo === 'mix') {
            page.routing = undefined;
            page.routeAll = false;
        }
        if (slot.toggleAll)
            page.routeAll = !page.routeAll;
        if (slot.nav === 'next')
            page.number++;
        if (slot.nav === 'previous')
            page.number = Math.max(0, page.number - 1);
        if (slot.bank) {
            page.bank = slot.bank;
            page.number = 0;
        }
        if (slot.command) {
            if (slot.locked)
                await event.action.showAlert();
            else if (await send(slot.command, event.action) && slot.closeRouting) {
                page.routing = undefined;
                page.routeAll = false;
            }
        }
        draw();
    }
}
function registerAudioActions() {
    streamDeck.actions.registerAction(new AudioProfileOpener('audio-mixer', 'mix'));
    streamDeck.actions.registerAction(new AudioProfileOpener('audio-soundboards', 'soundboards'));
    streamDeck.actions.registerAction(new AudioProfileOpener('audio-profile'));
    streamDeck.actions.registerAction(new AudioMasterKey());
    streamDeck.actions.registerAction(new AudioPanelKey());
    setInterval(() => void refreshTheme(), 5000);
}

const BASE_URL$1 = 'http://127.0.0.1:41320';
/** Deux états du manifeste, pilotés par l'app et personnalisables dans Stream Deck. */
class DesktopVisibilitySwitch extends SingletonAction {
    keys = new Map();
    /** Dernier état envoyé à chaque touche : rien ne repart au Deck tant qu'il ne change pas. */
    shown = new Map();
    timer = null;
    reading = null;
    pressing = false;
    /** Dernier problème signalé : le triangle d'alerte ne clignote qu'une fois par panne. */
    lastProblem = null;
    async alertOnce(problem) {
        if (this.lastProblem === problem)
            return;
        this.lastProblem = problem;
        await Promise.all([...this.keys.values()].map((key) => key.showAlert()));
    }
    async onWillAppear(ev) {
        if (!ev.action.isKey())
            return;
        this.keys.set(ev.action.id, ev.action);
        this.shown.delete(ev.action.id);
        this.lastProblem = null; // une touche qui (ré)apparaît signale à nouveau un souci
        if (!this.timer)
            this.timer = setInterval(() => void this.refresh(), 1000);
        await this.refresh();
    }
    onWillDisappear(ev) {
        this.keys.delete(ev.action.id);
        this.shown.delete(ev.action.id);
        if (this.keys.size === 0 && this.timer) {
            clearInterval(this.timer);
            this.timer = null;
        }
    }
    async draw() {
        try {
            const res = await fetch(`${BASE_URL$1}/desktop/visibility`, { signal: AbortSignal.timeout(2500) });
            if (!res.ok)
                throw new Error(`HTTP ${res.status}`);
            const state = await res.json();
            if (typeof state[this.field] !== 'boolean' || typeof state.enabled !== 'boolean')
                throw new Error('état inconnu');
            if (!state.enabled) {
                await this.alertOnce('disabled');
                return;
            }
            this.lastProblem = null;
            const wanted = state[this.field] ? 1 : 0;
            await Promise.all([...this.keys.values()].map(async (key) => {
                if (this.shown.get(key.id) === wanted)
                    return;
                await key.setState(wanted);
                this.shown.set(key.id, wanted);
            }));
        }
        catch {
            // App fermée : un seul avertissement, pas un clignotement chaque seconde.
            await this.alertOnce('offline');
        }
    }
    async refresh() {
        if (this.pressing)
            return;
        if (!this.reading)
            this.reading = this.draw().finally(() => { this.reading = null; });
        await this.reading;
    }
    async onKeyDown(ev) {
        // Une seule opération à la fois : aucune réponse de lecture périmée après l'appui.
        if (this.pressing)
            return;
        this.pressing = true;
        try {
            await this.reading;
            this.shown.delete(ev.action.id); // après un appui, l'état est toujours renvoyé
            const res = await fetch(`${BASE_URL$1}/command/${this.command}`, {
                method: 'POST', signal: AbortSignal.timeout(3000)
            });
            if (!res.ok)
                throw new Error(`HTTP ${res.status}`);
            await this.draw();
        }
        catch {
            await ev.action.showAlert();
        }
        finally {
            this.pressing = false;
        }
    }
}
let DesktopToggleHide = (() => {
    let _classDecorators = [action({ UUID: 'com.supernon0.multioutils.desktop-hide' })];
    let _classDescriptor;
    let _classExtraInitializers = [];
    let _classThis;
    let _classSuper = DesktopVisibilitySwitch;
    (class extends _classSuper {
        static { _classThis = this; }
        static {
            const _metadata = typeof Symbol === "function" && Symbol.metadata ? Object.create(_classSuper[Symbol.metadata] ?? null) : void 0;
            __esDecorate(null, _classDescriptor = { value: _classThis }, _classDecorators, { kind: "class", name: _classThis.name, metadata: _metadata }, null, _classExtraInitializers);
            _classThis = _classDescriptor.value;
            if (_metadata) Object.defineProperty(_classThis, Symbol.metadata, { enumerable: true, configurable: true, writable: true, value: _metadata });
            __runInitializers(_classThis, _classExtraInitializers);
        }
        command = 'desktop.toggleHide';
        field = 'hidden';
    });
    return _classThis;
})();
let DesktopPeek = (() => {
    let _classDecorators = [action({ UUID: 'com.supernon0.multioutils.desktop-peek' })];
    let _classDescriptor;
    let _classExtraInitializers = [];
    let _classThis;
    let _classSuper = DesktopVisibilitySwitch;
    (class extends _classSuper {
        static { _classThis = this; }
        static {
            const _metadata = typeof Symbol === "function" && Symbol.metadata ? Object.create(_classSuper[Symbol.metadata] ?? null) : void 0;
            __esDecorate(null, _classDescriptor = { value: _classThis }, _classDecorators, { kind: "class", name: _classThis.name, metadata: _metadata }, null, _classExtraInitializers);
            _classThis = _classDescriptor.value;
            if (_metadata) Object.defineProperty(_classThis, Symbol.metadata, { enumerable: true, configurable: true, writable: true, value: _metadata });
            __runInitializers(_classThis, _classExtraInitializers);
        }
        command = 'desktop.peek';
        field = 'peek';
    });
    return _classThis;
})();

function progressTitle(kind, state) {
    if (kind === 'count')
        return `${state.done} / ${state.target ?? '∞'}`;
    const seconds = Math.max(0, Math.floor(state.elapsedMs / 1000));
    const h = Math.floor(seconds / 3600), m = Math.floor(seconds / 60) % 60, s = seconds % 60;
    return h ? `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}` : `${m}:${String(s).padStart(2, '0')}`;
}
class ProgressAction extends SingletonAction {
    keys = new Map();
    /** Dernier titre envoyé à chaque touche : rien ne repart au Deck tant qu'il ne change pas. */
    shown = new Map();
    timer = null;
    reading = false;
    async show(title) {
        await Promise.all([...this.keys.values()].map(async (key) => {
            if (this.shown.get(key.id) === title)
                return;
            await key.setTitle(title);
            this.shown.set(key.id, title);
        }));
    }
    async refresh() {
        if (this.reading)
            return;
        this.reading = true;
        try {
            const res = await fetch('http://127.0.0.1:41320/autoclick/progress', { signal: AbortSignal.timeout(2500) });
            if (!res.ok)
                throw new Error('unavailable');
            const data = await res.json();
            await this.show(progressTitle(this.kind, data));
        }
        catch {
            await this.show('—');
        }
        finally {
            this.reading = false;
        }
    }
    async onWillAppear(ev) {
        if (!ev.action.isKey())
            return;
        this.keys.set(ev.action.id, ev.action);
        this.shown.delete(ev.action.id);
        if (!this.timer)
            this.timer = setInterval(() => void this.refresh(), 1000);
        await this.refresh();
    }
    onWillDisappear(ev) {
        this.keys.delete(ev.action.id);
        this.shown.delete(ev.action.id);
        if (!this.keys.size && this.timer) {
            clearInterval(this.timer);
            this.timer = null;
        }
    }
}
let AutoclickTime = (() => {
    let _classDecorators = [action({ UUID: 'com.supernon0.multioutils.autoclick-time' })];
    let _classDescriptor;
    let _classExtraInitializers = [];
    let _classThis;
    let _classSuper = ProgressAction;
    (class extends _classSuper {
        static { _classThis = this; }
        static {
            const _metadata = typeof Symbol === "function" && Symbol.metadata ? Object.create(_classSuper[Symbol.metadata] ?? null) : void 0;
            __esDecorate(null, _classDescriptor = { value: _classThis }, _classDecorators, { kind: "class", name: _classThis.name, metadata: _metadata }, null, _classExtraInitializers);
            _classThis = _classDescriptor.value;
            if (_metadata) Object.defineProperty(_classThis, Symbol.metadata, { enumerable: true, configurable: true, writable: true, value: _metadata });
            __runInitializers(_classThis, _classExtraInitializers);
        }
        kind = 'time';
    });
    return _classThis;
})();
let AutoclickCount = (() => {
    let _classDecorators = [action({ UUID: 'com.supernon0.multioutils.autoclick-count' })];
    let _classDescriptor;
    let _classExtraInitializers = [];
    let _classThis;
    let _classSuper = ProgressAction;
    (class extends _classSuper {
        static { _classThis = this; }
        static {
            const _metadata = typeof Symbol === "function" && Symbol.metadata ? Object.create(_classSuper[Symbol.metadata] ?? null) : void 0;
            __esDecorate(null, _classDescriptor = { value: _classThis }, _classDecorators, { kind: "class", name: _classThis.name, metadata: _metadata }, null, _classExtraInitializers);
            _classThis = _classDescriptor.value;
            if (_metadata) Object.defineProperty(_classThis, Symbol.metadata, { enumerable: true, configurable: true, writable: true, value: _metadata });
            __runInitializers(_classThis, _classExtraInitializers);
        }
        kind = 'count';
    });
    return _classThis;
})();

/**
 * Dessins des touches « Minuteur », « État d'un site », « Dernière couleur »,
 * « PC : rester allumé » et « Minuteurs et rappels ».
 * Fonctions pures (testées) : elles rendent une image data:image/svg+xml.
 */
const LOOK = {
    background: '#16181c',
    accent: '#e8c547',
    text: '#f0ede6',
    muted: '#9aa0a6',
    live: '#4fc3a1',
    warn: '#f0a04b',
    danger: '#e85c47'
};
const FONT$1 = 'Segoe UI, Arial, sans-serif';
function esc(value) {
    return value.replace(/[<>&"'\u0000-\u001f]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&apos;' })[c] ?? ' ');
}
/** Coupe un texte trop long pour une touche (avec « … »). */
function fit(value, max) {
    const chars = Array.from(value.trim());
    return chars.length <= max ? chars.join('') : chars.slice(0, max - 1).join('').trimEnd() + '…';
}
function svg$1(inner, background = LOOK.background) {
    const s = '<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="144" height="144" viewBox="0 0 144 144">' +
        `<rect width="144" height="144" rx="20" fill="${background}"/>` +
        inner +
        '</svg>';
    return `data:image/svg+xml;charset=utf8,${encodeURIComponent(s)}`;
}
function text$1(x, y, size, value, fill, weight = 600, opacity = 1) {
    return `<text x="${x}" y="${y}" text-anchor="middle" font-family="${FONT$1}" font-size="${size}" font-weight="${weight}" fill="${fill}"${opacity < 1 ? ` opacity="${opacity}"` : ''}>${esc(value)}</text>`;
}
// ── Minuteur ────────────────────────────────────────────────────────────
/** 65 s → « 1:05 », 3725 s → « 1:02:05 ». Arrondi à la seconde supérieure. */
function clock(ms) {
    const total = Math.max(0, Math.ceil(ms / 1000));
    const h = Math.floor(total / 3600);
    const m = Math.floor(total / 60) % 60;
    const s = total % 60;
    return h
        ? `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
        : `${m}:${String(s).padStart(2, '0')}`;
}
function timerImage(v) {
    if (v.state === 'done') {
        const bg = v.flash ? LOOK.accent : LOOK.background;
        const fg = v.flash ? '#16181c' : LOOK.accent;
        return svg$1(text$1(72, 70, 30, 'Fini', fg, 700) +
            text$1(72, 98, 14, 'Appuie : arrêter', fg, 500, 0.85) +
            (v.name ? text$1(72, 128, 17, fit(v.name, 13), fg, 600) : ''), bg);
    }
    // Anneau : la part qui reste.
    const r = 46;
    const c = 2 * Math.PI * r;
    const part = v.durationMs > 0 ? Math.min(1, Math.max(0, v.remainingMs / v.durationMs)) : 0;
    const color = v.state === 'running' ? LOOK.accent : v.state === 'paused' ? LOOK.muted : LOOK.accent;
    const ring = `<circle cx="72" cy="60" r="${r}" fill="none" stroke="#2a2d35" stroke-width="7"/>` +
        (part > 0
            ? `<circle cx="72" cy="60" r="${r}" fill="none" stroke="${color}" stroke-width="7" stroke-linecap="round" ` +
                `stroke-dasharray="${(c * part).toFixed(1)} ${c.toFixed(1)}" transform="rotate(-90 72 60)"/>`
            : '');
    const label = clock(v.state === 'idle' ? v.durationMs : v.remainingMs);
    const size = label.length > 5 ? 21 : 29;
    const sub = v.state === 'paused' ? 'En pause' : v.state === 'idle' ? 'Prêt' : '';
    return svg$1(ring +
        text$1(72, 60 + size * 0.35, size, label, LOOK.text, 700) +
        (sub ? text$1(72, 84, 12, sub, LOOK.muted, 500) : '') +
        (v.name ? text$1(72, 136, 16, fit(v.name, 13), LOOK.text, 600, 0.95) : ''));
}
/** Logo utilisable dans la touche : une image matricielle en data: seulement. */
function rasterLogo(logo) {
    return /^data:image\/(png|jpeg|webp);base64,[a-zA-Z0-9+/=]+$/.test(logo) && logo.length < 280_000 ? logo : null;
}
function siteStatus(v) {
    switch (v.kind) {
        case 'site':
            return v.site.etat === 'panne'
                ? { label: 'En panne', color: LOOK.danger }
                : v.site.etat === 'maintenance'
                    ? { label: 'Maintenance', color: LOOK.warn }
                    : { label: 'En ligne', color: LOOK.live };
        case 'offline':
            return { label: 'Hors ligne', color: LOOK.muted };
        case 'login':
            return { label: 'À reconnecter', color: LOOK.warn };
        case 'app':
            return { label: 'Logiciel fermé', color: LOOK.muted };
        case 'missing':
            return { label: 'Site retiré', color: LOOK.muted };
        default:
            return { label: 'Choisir un site', color: LOOK.muted };
    }
}
function hasUpdate(site) {
    return !!site.nouvelleVersion && site.nouvelleVersion !== site.version;
}
function siteImage(v) {
    const { label, color } = siteStatus(v);
    const site = 'site' in v ? v.site : undefined;
    const name = site ? fit(site.nom, 12) : 'Site';
    const logo = site ? rasterLogo(site.logo) : null;
    const mark = logo
        ? `<image x="46" y="18" width="52" height="52" xlink:href="${logo}" href="${logo}" preserveAspectRatio="xMidYMid meet"/>`
        : `<circle cx="72" cy="44" r="26" fill="#2a2d35"/>` +
            text$1(72, 54, 28, Array.from(site?.nom.trim() || '?')[0].toUpperCase(), LOOK.text, 700);
    const dot = `<circle cx="112" cy="22" r="10" fill="${color}" stroke="${LOOK.background}" stroke-width="4"/>`;
    const update = site && hasUpdate(site)
        ? `<rect x="10" y="12" width="38" height="20" rx="10" fill="${LOOK.accent}"/>` + text$1(29, 27, 13, 'MAJ', '#16181c', 700)
        : '';
    return svg$1(mark + dot + update + text$1(72, 98, 19, name, LOOK.text, 700) + text$1(72, 124, 15, label, color, 600));
}
// ── Dernière couleur ────────────────────────────────────────────────────
/** Texte lisible (noir ou blanc) sur une couleur #rrggbb. */
function inkOn(hex) {
    const n = parseInt(hex.slice(1), 16);
    const lin = (v) => {
        const c = v / 255;
        return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    };
    const l = 0.2126 * lin((n >> 16) & 255) + 0.7152 * lin((n >> 8) & 255) + 0.0722 * lin(n & 255);
    return l > 0.179 ? '#16181c' : '#ffffff';
}
function colorImage(hex) {
    if (!hex || !/^#[0-9a-f]{6}$/i.test(hex)) {
        // Pas encore de couleur : une pipette, appuyer en prend une.
        return svg$1(`<g fill="none" stroke="${LOOK.accent}" stroke-width="7" stroke-linecap="round" stroke-linejoin="round">` +
            '<path d="M84 34 l26 26"/><path d="M96 48 L54 90 l-14 4 4 -14 L86 38"/></g>' +
            `<circle cx="104" cy="40" r="13" fill="${LOOK.accent}"/>` +
            text$1(72, 128, 15, 'Aucune couleur', LOOK.muted, 600));
    }
    const value = hex.toUpperCase();
    return svg$1(`<rect x="10" y="10" width="124" height="124" rx="16" fill="${value}"/>` +
        text$1(72, 82, 24, value, inkOn(hex), 700), LOOK.background);
}
/** Une tasse : pleine et fumante quand le PC reste allumé. */
function cup(color, on) {
    return (`<g fill="none" stroke="${color}" stroke-width="6" stroke-linecap="round" stroke-linejoin="round">` +
        `<path d="M42 46h48v20a20 20 0 0 1-20 20h-8a20 20 0 0 1-20-20z"${on ? ` fill="${color}"` : ''}/>` +
        '<path d="M90 52h7a9 9 0 0 1 0 18h-8"/>' +
        (on ? '<path d="M56 36v-10"/><path d="M76 36v-10"/>' : '') +
        '</g>');
}
/** `info` null = le logiciel ne répond pas. */
function awakeImage(info, now) {
    const on = !!info?.active && (info.until === null || info.until > now);
    const label = !info ? 'Logiciel fermé' : !on ? 'Veille normale' : info.until === null ? 'Reste allumé' : clock(info.until - now);
    const timed = on && info.until !== null;
    return svg$1(cup(on ? LOOK.accent : LOOK.muted, on) + text$1(72, 122, timed ? 24 : 15, label, on ? LOOK.text : LOOK.muted, timed ? 700 : 600));
}
/** Le prochain à sonner, ou null. */
function nextReminder(items, now) {
    return items.filter((r) => r.at > now).sort((a, b) => a.at - b.at)[0] ?? null;
}
/** `items` null = le logiciel ne répond pas. */
function remindersImage(items, now) {
    const next = items ? nextReminder(items, now) : null;
    if (!next) {
        return svg$1(`<g fill="none" stroke="${LOOK.muted}" stroke-width="6" stroke-linecap="round" stroke-linejoin="round">` +
            '<path d="M46 76h52l-7-10V50a19 19 0 0 0-38 0v16z"/><path d="M65 88a8 8 0 0 0 14 0"/></g>' +
            text$1(72, 122, 15, items ? 'Aucun rappel' : 'Logiciel fermé', LOOK.muted, 600));
    }
    const left = next.at - now;
    const label = clock(left);
    const others = (items ?? []).filter((r) => r.at > now).length - 1;
    const part = next.durationMs ? Math.min(1, left / next.durationMs) : 0;
    return svg$1((others > 0 ? text$1(72, 28, 14, `et ${others} de plus`, LOOK.muted, 600) : '') +
        text$1(72, 78, label.length > 5 ? 32 : 42, label, LOOK.text, 700) +
        (part > 0
            ? `<rect x="22" y="92" width="100" height="6" rx="3" fill="#2a2d35"/><rect x="22" y="92" width="${(100 * part).toFixed(1)}" height="6" rx="3" fill="${LOOK.accent}"/>`
            : '') +
        text$1(72, 126, 17, fit(next.label || 'Minuteur', 13), LOOK.accent, 600));
}

/** Outils communs aux touches qui dessinent leur image et parlent au logiciel. */
const APP = 'http://127.0.0.1:41320';
const LONG_PRESS_MS = 450;
async function get(path, ms = 2500) {
    try {
        const r = await fetch(APP + path, { signal: AbortSignal.timeout(ms) });
        return r.ok ? (await r.json()) : null;
    }
    catch {
        return null;
    }
}
async function post(path) {
    try {
        const r = await fetch(APP + path, { method: 'POST', signal: AbortSignal.timeout(3000) });
        return r.ok ? (await r.json().catch(() => ({}))) : null;
    }
    catch {
        return null;
    }
}
/** N'envoie l'image au Deck que si elle a changé. */
class Painter {
    last = new Map();
    async paint(key, image) {
        if (this.last.get(key.id) === image)
            return;
        this.last.set(key.id, image);
        await key.setImage(image);
    }
    forget(id) {
        this.last.delete(id);
    }
}
/** Appui court / appui long sur une touche. */
class Hold {
    timers = new Map();
    down(id, onLong) {
        const h = { held: false, timer: undefined };
        h.timer = setTimeout(() => {
            h.timer = undefined;
            h.held = true;
            onLong();
        }, LONG_PRESS_MS);
        this.timers.set(id, h);
    }
    /** true si c'était un appui court. */
    up(id) {
        const h = this.timers.get(id);
        this.timers.delete(id);
        if (!h)
            return false;
        if (h.timer)
            clearTimeout(h.timer);
        return !h.held;
    }
}

const REDRAW_MS = 1000;
/** Relit l'état du logiciel une fois sur trois. */
const READ_EVERY = 3;
/** Touches affichées d'un même genre : lecture commune, dessin chaque seconde. */
class Board {
    path;
    image;
    keys = new Map();
    paint = new Painter();
    loop = null;
    ticks = 0;
    turn = 0;
    data = null;
    /** Décalage d'horloge entre le logiciel et le plugin. */
    shift = 0;
    constructor(path, image) {
        this.path = path;
        this.image = image;
    }
    get value() {
        return this.data;
    }
    get now() {
        return Date.now() + this.shift;
    }
    async show(key) {
        this.keys.set(key.id, key);
        this.paint.forget(key.id);
        await key.setTitle('');
        this.loop ??= setInterval(() => {
            if (!this.keys.size) {
                if (this.loop)
                    clearInterval(this.loop);
                this.loop = null;
                return;
            }
            this.ticks = (this.ticks + 1) % READ_EVERY;
            if (this.ticks === 0)
                void this.read();
            else
                void this.draw();
        }, REDRAW_MS);
        await this.read();
    }
    hide(id) {
        this.keys.delete(id);
    }
    async read() {
        const turn = ++this.turn;
        const data = await get(this.path);
        if (turn !== this.turn)
            return;
        this.data = data;
        if (data)
            this.shift = data.now - Date.now();
        await this.draw();
    }
    async draw() {
        const image = this.image(this.data, this.now);
        for (const key of this.keys.values())
            await this.paint.paint(key, image);
    }
}
// ── PC : rester allumé ──────────────────────────────────────────────────
const awake = new Board('/veille', awakeImage);
/** Touches réglées sur « jusqu'à ce que je rappuie ». */
const endless = new Set();
function rememberMode(id, settings) {
    if (settings?.duree === 'sans-fin')
        endless.add(id);
    else
        endless.delete(id);
}
let AwakeKey = (() => {
    let _classDecorators = [action({ UUID: 'com.supernon0.multioutils.awake' })];
    let _classDescriptor;
    let _classExtraInitializers = [];
    let _classThis;
    let _classSuper = SingletonAction;
    (class extends _classSuper {
        static { _classThis = this; }
        static {
            const _metadata = typeof Symbol === "function" && Symbol.metadata ? Object.create(_classSuper[Symbol.metadata] ?? null) : void 0;
            __esDecorate(null, _classDescriptor = { value: _classThis }, _classDecorators, { kind: "class", name: _classThis.name, metadata: _metadata }, null, _classExtraInitializers);
            _classThis = _classDescriptor.value;
            if (_metadata) Object.defineProperty(_classThis, Symbol.metadata, { enumerable: true, configurable: true, writable: true, value: _metadata });
            __runInitializers(_classThis, _classExtraInitializers);
        }
        async onWillAppear(ev) {
            const key = ev.action;
            rememberMode(key.id, ev.payload.settings);
            await awake.show(key);
        }
        onWillDisappear(ev) {
            awake.hide(ev.action.id);
        }
        onDidReceiveSettings(ev) {
            rememberMode(ev.action.id, ev.payload.settings);
        }
        async onKeyDown(ev) {
            const key = ev.action;
            if (!(await post(`/veille?mode=${endless.has(key.id) ? 'bascule' : 'bascule-heure'}`)))
                await key.showAlert();
            await awake.read();
        }
    });
    return _classThis;
})();
// ── Minuteurs et rappels ────────────────────────────────────────────────
const reminders = new Board('/rappels', (data, now) => remindersImage(data ? data.items : null, now));
const reminderHold = new Hold();
async function stopNext(key) {
    // relu juste avant : on n'arrête que ce qui est vraiment le prochain
    await reminders.read();
    const next = nextReminder(reminders.value?.items ?? [], reminders.now);
    const done = next && (await post(`/rappels/arreter?id=${encodeURIComponent(next.id)}`));
    if (!done || !done.ok)
        return key.showAlert();
    await key.showOk();
    await reminders.read();
}
let RemindersKey = (() => {
    let _classDecorators = [action({ UUID: 'com.supernon0.multioutils.reminders' })];
    let _classDescriptor;
    let _classExtraInitializers = [];
    let _classThis;
    let _classSuper = SingletonAction;
    (class extends _classSuper {
        static { _classThis = this; }
        static {
            const _metadata = typeof Symbol === "function" && Symbol.metadata ? Object.create(_classSuper[Symbol.metadata] ?? null) : void 0;
            __esDecorate(null, _classDescriptor = { value: _classThis }, _classDecorators, { kind: "class", name: _classThis.name, metadata: _metadata }, null, _classExtraInitializers);
            _classThis = _classDescriptor.value;
            if (_metadata) Object.defineProperty(_classThis, Symbol.metadata, { enumerable: true, configurable: true, writable: true, value: _metadata });
            __runInitializers(_classThis, _classExtraInitializers);
        }
        onWillAppear(ev) {
            return reminders.show(ev.action);
        }
        onWillDisappear(ev) {
            reminders.hide(ev.action.id);
        }
        onKeyDown(ev) {
            const key = ev.action;
            reminderHold.down(key.id, () => void stopNext(key));
        }
        async onKeyUp(ev) {
            const key = ev.action;
            if (reminderHold.up(key.id) && !(await post('/command/launcher.open')))
                await key.showAlert();
        }
    });
    return _classThis;
})();

/**
 * Logique du minuteur (sans Stream Deck, testée).
 * Appui court : démarre, met en pause, reprend, ou arrête la sonnerie.
 * Appui long : remet à zéro.
 */
const MAX_MS = 24 * 3600_000;
const DEFAULT_MS = 5 * 60_000;
function num(value) {
    const n = typeof value === 'string' ? Number(value.replace(',', '.')) : typeof value === 'number' ? value : NaN;
    return Number.isFinite(n) && n > 0 ? n : 0;
}
/** Durée réglée, entre 1 s et 24 h (5 min si rien n'est réglé). */
function durationOf(s) {
    const ms = Math.round((num(s.minutes) * 60 + num(s.secondes)) * 1000);
    if (ms <= 0)
        return DEFAULT_MS;
    return Math.min(MAX_MS, Math.max(1000, ms));
}
function newTimer(durationMs) {
    return { state: 'idle', durationMs, endsAt: 0, leftMs: durationMs };
}
function remaining(t, now) {
    if (t.state === 'running')
        return Math.max(0, t.endsAt - now);
    if (t.state === 'done')
        return 0;
    return t.leftMs;
}
/** Appui court. */
function press(t, now) {
    switch (t.state) {
        case 'idle':
            return { ...t, state: 'running', endsAt: now + t.durationMs };
        case 'running':
            return { ...t, state: 'paused', leftMs: Math.max(0, t.endsAt - now) };
        case 'paused':
            return { ...t, state: 'running', endsAt: now + t.leftMs };
        default:
            return newTimer(t.durationMs);
    }
}
/** Appui long. */
function reset(t) {
    return newTimer(t.durationMs);
}
/** Avance le temps : true si le minuteur vient de sonner. */
function tick(t, now) {
    if (t.state === 'running' && now >= t.endsAt)
        return { timer: { ...t, state: 'done', leftMs: 0 }, rang: true };
    return { timer: t, rang: false };
}
/** Nouvelle durée réglée : prise en compte tout de suite si le minuteur est arrêté. */
function withDuration(t, durationMs) {
    if (t.durationMs === durationMs)
        return t;
    return t.state === 'idle' ? newTimer(durationMs) : { ...t, durationMs };
}

const timers = new Map();
/** Gardé quand la touche disparaît (changement de page) : le minuteur continue. */
const timerMemory = new Map();
const timerPaint = new Painter();
const timerHold = new Hold();
let flash = false;
let timerLoop = null;
function timerName(s) {
    return typeof s.nom === 'string' ? s.nom.slice(0, 40) : '';
}
function remember(e) {
    timerMemory.set(e.key.id, { timer: e.timer, settings: e.settings });
}
async function drawTimer(e) {
    const now = Date.now();
    await timerPaint.paint(e.key, timerImage({
        state: e.timer.state,
        remainingMs: remaining(e.timer, now),
        durationMs: e.timer.durationMs,
        name: timerName(e.settings),
        flash
    }));
}
function onRang(settings) {
    if (settings.prevenir === false)
        return;
    const nom = timerName(settings);
    void post(`/streamdeck/minuteur?nom=${encodeURIComponent(nom)}`);
}
/** Boucle des minuteurs : tourne tant qu'un minuteur est en marche ou sonne. */
function ensureLoop() {
    if (timerLoop)
        return;
    timerLoop = setInterval(() => {
        const now = Date.now();
        flash = !flash;
        let active = false;
        // minuteurs dont la touche n'est pas affichée : ils sonnent quand même
        for (const [id, m] of timerMemory) {
            if (timers.has(id))
                continue;
            const r = tick(m.timer, now);
            if (r.rang) {
                m.timer = r.timer;
                onRang(m.settings);
            }
            if (r.timer.state === 'running')
                active = true;
        }
        for (const e of timers.values()) {
            const r = tick(e.timer, now);
            if (r.rang) {
                e.timer = r.timer;
                remember(e);
                onRang(e.settings);
            }
            if (e.timer.state === 'running' || e.timer.state === 'done')
                active = true;
            void drawTimer(e);
        }
        if (!active && timerLoop) {
            clearInterval(timerLoop);
            timerLoop = null;
        }
    }, 500);
}
let TimerKey = (() => {
    let _classDecorators = [action({ UUID: 'com.supernon0.multioutils.timer' })];
    let _classDescriptor;
    let _classExtraInitializers = [];
    let _classThis;
    let _classSuper = SingletonAction;
    (class extends _classSuper {
        static { _classThis = this; }
        static {
            const _metadata = typeof Symbol === "function" && Symbol.metadata ? Object.create(_classSuper[Symbol.metadata] ?? null) : void 0;
            __esDecorate(null, _classDescriptor = { value: _classThis }, _classDecorators, { kind: "class", name: _classThis.name, metadata: _metadata }, null, _classExtraInitializers);
            _classThis = _classDescriptor.value;
            if (_metadata) Object.defineProperty(_classThis, Symbol.metadata, { enumerable: true, configurable: true, writable: true, value: _metadata });
            __runInitializers(_classThis, _classExtraInitializers);
        }
        async onWillAppear(ev) {
            const key = ev.action;
            const settings = (ev.payload.settings ?? {});
            const known = timerMemory.get(key.id)?.timer;
            const timer = known ? withDuration(known, durationOf(settings)) : newTimer(durationOf(settings));
            const e = { key, settings, timer };
            timers.set(key.id, e);
            timerPaint.forget(key.id);
            await key.setTitle('');
            await drawTimer(e);
            if (timer.state === 'running' || timer.state === 'done')
                ensureLoop();
        }
        onWillDisappear(ev) {
            const id = ev.action.id;
            const e = timers.get(id);
            if (e)
                remember(e);
            timers.delete(id);
        }
        async onDidReceiveSettings(ev) {
            const e = timers.get(ev.action.id);
            if (!e)
                return;
            e.settings = (ev.payload.settings ?? {});
            e.timer = withDuration(e.timer, durationOf(e.settings));
            remember(e);
            await drawTimer(e);
        }
        onKeyDown(ev) {
            const id = ev.action.id;
            timerHold.down(id, () => {
                const e = timers.get(id);
                if (!e)
                    return;
                e.timer = reset(e.timer);
                remember(e);
                void drawTimer(e);
            });
        }
        async onKeyUp(ev) {
            const id = ev.action.id;
            if (!timerHold.up(id))
                return;
            const e = timers.get(id);
            if (!e)
                return;
            e.timer = press(e.timer, Date.now());
            remember(e);
            await drawTimer(e);
            if (e.timer.state === 'running')
                ensureLoop();
        }
    });
    return _classThis;
})();
const siteKeys = new Map();
const sitePaint = new Painter();
const siteHold = new Hold();
let sitesData = null;
let sitesLoop = null;
let sitesTurn = 0;
function siteIdOf(settings) {
    const v = settings?.siteId;
    const n = typeof v === 'string' ? Number(v) : v;
    return typeof n === 'number' && Number.isInteger(n) && n >= 0 && v !== '' ? n : null;
}
function siteView(data, siteId) {
    if (siteId == null)
        return { kind: 'none' };
    if (!data)
        return { kind: 'app' };
    const site = data.sites.find((s) => s.id === siteId);
    if (data.connexion)
        return { kind: 'login', site };
    if (data.horsLigne)
        return { kind: 'offline', site };
    return site ? { kind: 'site', site } : { kind: 'missing' };
}
async function drawSites() {
    for (const s of siteKeys.values())
        await sitePaint.paint(s.key, siteImage(siteView(sitesData, s.siteId)));
}
async function readSites(relire = false) {
    const turn = ++sitesTurn;
    const data = await get(`/passerelle/sites${relire ? '?relire=1' : ''}`, relire ? 12000 : 2500);
    if (turn !== sitesTurn)
        return;
    sitesData = data && Array.isArray(data.sites) ? data : null;
    await drawSites();
}
let sitesTicks = 0;
function startSitesLoop() {
    if (sitesLoop)
        return;
    // Toutes les 15 s ; une fois par minute, le logiciel relit la liste du hub.
    sitesLoop = setInterval(() => {
        if (!siteKeys.size) {
            if (sitesLoop)
                clearInterval(sitesLoop);
            sitesLoop = null;
            return;
        }
        sitesTicks = (sitesTicks + 1) % 4;
        void readSites(sitesTicks === 0);
    }, 15_000);
}
let SiteStatusKey = (() => {
    let _classDecorators = [action({ UUID: 'com.supernon0.multioutils.site-status' })];
    let _classDescriptor;
    let _classExtraInitializers = [];
    let _classThis;
    let _classSuper = SingletonAction;
    (class extends _classSuper {
        static { _classThis = this; }
        static {
            const _metadata = typeof Symbol === "function" && Symbol.metadata ? Object.create(_classSuper[Symbol.metadata] ?? null) : void 0;
            __esDecorate(null, _classDescriptor = { value: _classThis }, _classDecorators, { kind: "class", name: _classThis.name, metadata: _metadata }, null, _classExtraInitializers);
            _classThis = _classDescriptor.value;
            if (_metadata) Object.defineProperty(_classThis, Symbol.metadata, { enumerable: true, configurable: true, writable: true, value: _metadata });
            __runInitializers(_classThis, _classExtraInitializers);
        }
        async onWillAppear(ev) {
            const key = ev.action;
            siteKeys.set(key.id, { key, siteId: siteIdOf(ev.payload.settings) });
            sitePaint.forget(key.id);
            await key.setTitle('');
            await drawSites();
            startSitesLoop();
            void readSites();
        }
        onWillDisappear(ev) {
            siteKeys.delete(ev.action.id);
        }
        async onDidReceiveSettings(ev) {
            const s = siteKeys.get(ev.action.id);
            if (!s)
                return;
            s.siteId = siteIdOf(ev.payload.settings);
            await drawSites();
        }
        onKeyDown(ev) {
            const key = ev.action;
            // appui long : relire l'état tout de suite
            siteHold.down(key.id, () => {
                void readSites(true).then(() => (sitesData ? key.showOk() : key.showAlert()));
            });
        }
        async onKeyUp(ev) {
            const key = ev.action;
            if (!siteHold.up(key.id))
                return;
            const id = siteKeys.get(key.id)?.siteId;
            if (id == null)
                return key.showAlert();
            const r = await post(`/passerelle/ouvrir?id=${id}`);
            if (!r?.ok)
                await key.showAlert();
        }
    });
    return _classThis;
})();
// ── Dernière couleur prise ──────────────────────────────────────────────
const colorKeys = new Map();
const colorPaint = new Painter();
const colorHold = new Hold();
let lastHex = null;
let colorLoop = null;
let colorsRead = false;
async function readColor() {
    const data = await get('/colorpicker/colors');
    colorsRead = data != null;
    lastHex = data?.colors?.[0] ?? null;
    for (const key of colorKeys.values())
        await colorPaint.paint(key, colorImage(lastHex));
}
async function startPipette(key) {
    if (!(await post('/command/colorpicker.start')))
        await key.showAlert();
}
let ColorLastKey = (() => {
    let _classDecorators = [action({ UUID: 'com.supernon0.multioutils.color-last' })];
    let _classDescriptor;
    let _classExtraInitializers = [];
    let _classThis;
    let _classSuper = SingletonAction;
    (class extends _classSuper {
        static { _classThis = this; }
        static {
            const _metadata = typeof Symbol === "function" && Symbol.metadata ? Object.create(_classSuper[Symbol.metadata] ?? null) : void 0;
            __esDecorate(null, _classDescriptor = { value: _classThis }, _classDecorators, { kind: "class", name: _classThis.name, metadata: _metadata }, null, _classExtraInitializers);
            _classThis = _classDescriptor.value;
            if (_metadata) Object.defineProperty(_classThis, Symbol.metadata, { enumerable: true, configurable: true, writable: true, value: _metadata });
            __runInitializers(_classThis, _classExtraInitializers);
        }
        async onWillAppear(ev) {
            const key = ev.action;
            colorKeys.set(key.id, key);
            colorPaint.forget(key.id);
            await colorPaint.paint(key, colorImage(lastHex));
            if (!colorLoop) {
                colorLoop = setInterval(() => {
                    if (!colorKeys.size) {
                        if (colorLoop)
                            clearInterval(colorLoop);
                        colorLoop = null;
                        return;
                    }
                    void readColor();
                }, 2000);
            }
            void readColor();
        }
        onWillDisappear(ev) {
            colorKeys.delete(ev.action.id);
        }
        onKeyDown(ev) {
            const key = ev.action;
            // appui long : prendre une nouvelle couleur
            colorHold.down(key.id, () => void startPipette(key));
        }
        async onKeyUp(ev) {
            const key = ev.action;
            if (!colorHold.up(key.id))
                return;
            if (colorsRead && !lastHex)
                return startPipette(key);
            const r = await post('/colorpicker/copy-last');
            if (r?.ok) {
                await key.showOk();
                void readColor();
            }
            else if (r) {
                await startPipette(key); // aucune couleur encore : on en prend une
            }
            else {
                await key.showAlert(); // logiciel fermé
            }
        }
    });
    return _classThis;
})();
function registerExtraActions() {
    streamDeck.actions.registerAction(new TimerKey());
    streamDeck.actions.registerAction(new SiteStatusKey());
    streamDeck.actions.registerAction(new ColorLastKey());
    streamDeck.actions.registerAction(new AwakeKey());
    streamDeck.actions.registerAction(new RemindersKey());
}

const GHUB_URL = 'ws://localhost:9010';
function typeOf(raw) {
    const v = String(raw ?? '').toLowerCase();
    if (v.includes('headset') || v.includes('audio'))
        return 'headset';
    if (v.includes('mouse'))
        return 'mouse';
    if (v.includes('keyboard'))
        return 'keyboard';
    return 'other';
}
function str(v, max = 80) {
    return typeof v === 'string' ? v.replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, max) : '';
}
/** Appareils avec batterie dans la réponse de GET /devices/list. */
function parseDeviceList(payload) {
    const infos = payload?.deviceInfos;
    if (!Array.isArray(infos))
        return [];
    const out = [];
    for (const d of infos) {
        if (!d || typeof d !== 'object')
            continue;
        const r = d;
        const id = str(r.id, 64);
        if (!id || !/^[\w.-]+$/.test(id))
            continue;
        const caps = (r.capabilities ?? {});
        if (caps.hasBatteryStatus === false)
            continue;
        const name = str(r.extendedDisplayName) || str(r.displayName) || str(r.name) || id;
        out.push({ id, name, type: typeOf(r.deviceType) });
    }
    return out;
}
/** Batterie lue dans GET /battery/<id>/state ou /battery/state/changed. */
function parseBatteryState(payload) {
    if (!payload || typeof payload !== 'object')
        return null;
    const r = payload;
    const id = str(r.deviceId, 64);
    const n = typeof r.percentage === 'number' ? r.percentage : Number(r.percentage);
    if (!id || !Number.isFinite(n))
        return null;
    return { id, level: Math.min(100, Math.max(0, Math.round(n))), charging: r.charging === true || r.charging === 'true' };
}
const RETRY_MIN = 5_000;
const RETRY_MAX = 60_000;
class GhubBatteries {
    opts;
    ws = null;
    state = 'off';
    devices = new Map();
    retry = RETRY_MIN;
    retryTimer = null;
    pollTimer = null;
    running = false;
    constructor(opts) {
        this.opts = opts;
    }
    snapshot() {
        return { state: this.state, devices: [...this.devices.values()].map((d) => ({ ...d })) };
    }
    start() {
        if (this.running)
            return;
        this.running = true;
        this.connect();
        this.pollTimer = setInterval(() => this.readAll(), this.opts.pollMs ?? 60_000);
    }
    stop() {
        this.running = false;
        if (this.retryTimer)
            clearTimeout(this.retryTimer);
        if (this.pollTimer)
            clearInterval(this.pollTimer);
        this.retryTimer = null;
        this.pollTimer = null;
        const ws = this.ws;
        this.ws = null;
        if (ws) {
            ws.onclose = ws.onerror = ws.onmessage = ws.onopen = null;
            try {
                ws.close();
            }
            catch {
                /* déjà fermé */
            }
        }
        this.set('off');
    }
    /** Redemande la liste et toutes les batteries (appui sur la touche). */
    refresh() {
        if (this.state === 'connected')
            this.send('GET', '/devices/list');
        else if (this.running && !this.ws) {
            if (this.retryTimer)
                clearTimeout(this.retryTimer);
            this.retryTimer = null;
            this.retry = RETRY_MIN;
            this.connect();
        }
    }
    now() {
        return this.opts.now ? this.opts.now() : Date.now();
    }
    set(state) {
        if (this.state === state)
            return;
        this.state = state;
        this.emit();
    }
    emit() {
        try {
            this.opts.onChange?.(this.snapshot());
        }
        catch (e) {
            this.opts.log?.('ghub onChange', e);
        }
    }
    connect() {
        if (!this.running)
            return;
        if (this.state !== 'absent')
            this.set('connecting');
        let ws;
        try {
            ws = this.opts.open(this.opts.url ?? GHUB_URL);
        }
        catch (e) {
            this.opts.log?.('ghub open', e);
            this.lost();
            return;
        }
        this.ws = ws;
        ws.onopen = () => {
            this.retry = RETRY_MIN;
            this.set('connected');
            this.send('SUBSCRIBE', '/devices/state/changed');
            this.send('SUBSCRIBE', '/battery/state/changed');
            this.send('GET', '/devices/list');
        };
        ws.onmessage = (ev) => this.onMessage(ev.data);
        ws.onerror = () => {
            /* la fermeture suit */
        };
        ws.onclose = () => {
            if (this.ws !== ws)
                return;
            this.ws = null;
            this.lost();
        };
    }
    lost() {
        if (!this.running)
            return;
        this.set('absent');
        if (this.retryTimer)
            clearTimeout(this.retryTimer);
        this.retryTimer = setTimeout(() => {
            this.retryTimer = null;
            this.connect();
        }, this.retry);
        this.retry = Math.min(RETRY_MAX, this.retry * 2);
    }
    send(verb, path) {
        const ws = this.ws;
        if (!ws || ws.readyState !== 1)
            return;
        try {
            ws.send(JSON.stringify({ msgId: '', verb, path }));
        }
        catch (e) {
            this.opts.log?.('ghub send', e);
        }
    }
    readAll() {
        for (const id of this.devices.keys())
            this.send('GET', `/battery/${id}/state`);
    }
    /** Message de G HUB (public pour les essais). */
    onMessage(data) {
        let m;
        try {
            m = JSON.parse(typeof data === 'string' ? data : String(data));
        }
        catch {
            return;
        }
        const path = typeof m.path === 'string' ? m.path : '';
        if (path === '/devices/list') {
            if (m.result?.code && m.result.code !== 'SUCCESS')
                return; // G HUB démarre encore
            const list = parseDeviceList(m.payload);
            const next = new Map();
            for (const d of list) {
                const old = this.devices.get(d.id);
                next.set(d.id, { ...d, level: old?.level ?? null, charging: old?.charging ?? false, at: old?.at ?? null });
            }
            this.devices = next;
            this.emit();
            this.readAll();
            return;
        }
        if (path === '/devices/state/changed') {
            // appareil branché, allumé ou éteint : on relit tout
            this.send('GET', '/devices/list');
            return;
        }
        const one = /^\/battery\/([\w.-]+)\/state$/.exec(path);
        if (path === '/battery/state/changed' || one) {
            const b = parseBatteryState(m.payload);
            if (!b) {
                // appareil éteint ou hors de portée : niveau inconnu
                const d = one ? this.devices.get(one[1]) : undefined;
                if (d && d.level !== null) {
                    d.level = null;
                    d.charging = false;
                    this.emit();
                }
                return;
            }
            const d = this.devices.get(b.id);
            if (!d) {
                // batterie d'un appareil pas encore dans la liste
                this.send('GET', '/devices/list');
                return;
            }
            const changed = d.level !== b.level || d.charging !== b.charging;
            d.level = b.level;
            d.charging = b.charging;
            d.at = this.now();
            if (changed)
                this.emit();
        }
    }
}

/**
 * Dessin de la touche « Batterie » (casque, souris Logitech) : une batterie
 * qui se remplit du rouge au vert selon le niveau, un éclair quand elle
 * charge (la jauge monte alors en boucle), le pourcentage, le nom, et le
 * fond de la couleur choisie. Fonctions pures (testées) : elles rendent une
 * image data:image/svg+xml.
 */
const FONT = 'Segoe UI, Arial, sans-serif';
const BATTERY_BG = '#16181c';
/** Étapes de l'animation de charge (la jauge monte jusqu'à plein, puis repart). */
const CHARGE_FRAMES = 5;
/** « #abc » ou « #aabbcc » → « #aabbcc », sinon la couleur par défaut. */
function cleanHex(v, d = BATTERY_BG) {
    if (typeof v !== 'string')
        return d;
    const s = v.trim().toLowerCase();
    if (/^#[0-9a-f]{6}$/.test(s))
        return s;
    if (/^#[0-9a-f]{3}$/.test(s))
        return '#' + [...s.slice(1)].map((c) => c + c).join('');
    return d;
}
function rgb(hex) {
    const n = parseInt(hex.slice(1), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
/** Texte sombre sur un fond clair, clair sur un fond sombre. */
function inkFor(background) {
    const [r, g, b] = rgb(cleanHex(background)).map((c) => {
        const x = c / 255;
        return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4;
    });
    const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    return lum > 0.35 ? '#16181c' : '#f4f1ea';
}
/** 0 % rouge → 50 % orange-jaune → 100 % vert (en hexadécimal, lu partout). */
function levelColor(level) {
    const h = (Math.min(100, Math.max(0, level)) * 1.2) / 360;
    const s = 0.78;
    const l = 0.5;
    const q = l + s - l * s;
    const p = 2 * l - q;
    const f = (t) => {
        let x = t;
        if (x < 0)
            x += 1;
        if (x > 1)
            x -= 1;
        if (x < 1 / 6)
            return p + (q - p) * 6 * x;
        if (x < 1 / 2)
            return q;
        if (x < 2 / 3)
            return p + (q - p) * (2 / 3 - x) * 6;
        return p;
    };
    return '#' + [f(h + 1 / 3), f(h), f(h - 1 / 3)].map((c) => Math.round(c * 255).toString(16).padStart(2, '0')).join('');
}
/** Niveau affiché par la jauge : le vrai, ou une étape de la montée en charge. */
function shownLevel(level, charging, frame) {
    if (!charging || frame <= 0)
        return level;
    const step = Math.min(CHARGE_FRAMES - 1, frame);
    return Math.round(level + ((100 - level) * step) / (CHARGE_FRAMES - 1));
}
function text(x, y, size, value, fill, weight = 600, opacity = 1) {
    return `<text x="${x}" y="${y}" text-anchor="middle" font-family="${FONT}" font-size="${size}" font-weight="${weight}" fill="${fill}"${opacity < 1 ? ` opacity="${opacity}"` : ''}>${esc(value)}</text>`;
}
function svg(inner, background) {
    const s = '<svg xmlns="http://www.w3.org/2000/svg" width="144" height="144" viewBox="0 0 144 144">' +
        `<rect width="144" height="144" rx="20" fill="${cleanHex(background)}"/>` +
        inner +
        '</svg>';
    return `data:image/svg+xml;charset=utf8,${encodeURIComponent(s)}`;
}
/** Corps de la batterie (contour + borne), centré, décalé si le nom est absent. */
function body(outline, y) {
    return (`<rect x="24" y="${y}" width="88" height="48" rx="11" fill="none" stroke="${outline}" stroke-width="5"/>` +
        `<rect x="115" y="${y + 15}" width="8" height="18" rx="3" fill="${outline}"/>`);
}
const BOLT = 'M76 -22 L58 3 L70 3 L65 24 L85 -5 L73 -5 L79 -22 Z';
function batteryImage(v) {
    const ink = v.ink ?? inkFor(v.background);
    const line = v.outline ?? ink;
    if (v.kind === 'none') {
        return svg(body(line, 38) + text(72, 116, 17, 'Choisir', ink, 600) + text(72, 134, 13, 'un appareil', ink, 500, 0.75), v.background);
    }
    if (v.kind === 'app') {
        return svg(body(line, 38) + text(72, 70, 26, '?', ink, 700, 0.8) + text(72, 116, 15, 'G HUB', ink, 700) + text(72, 134, 12, 'ne répond pas', ink, 500, 0.75), v.background);
    }
    const hasName = v.name.length > 0;
    const percentShown = v.kind === 'level' ? v.showPercent : true;
    const top = hasName ? (percentShown ? 36 : 56) : percentShown ? 28 : 48;
    const name = hasName ? text(72, percentShown ? 24 : 40, 17, fit(v.name, 12), ink, 600, 0.95) : '';
    if (v.kind === 'off') {
        return svg(name + body(line, top) + text(72, top + 33, 24, '—', ink, 700, 0.55) + text(72, top + 80, 16, 'Éteint', ink, 600, 0.8), v.background);
    }
    const shown = shownLevel(v.level, v.charging, v.frame);
    const color = levelColor(shown);
    const w = Math.max(shown > 0 ? 6 : 0, Math.round((74 * shown) / 100));
    const low = !v.charging && v.level <= 10;
    const outline = low ? levelColor(0) : line;
    const fill = w > 0 ? `<rect x="31" y="${top + 7}" width="${w}" height="34" rx="6" fill="${color}"/>` : '';
    const bolt = v.charging
        ? `<path d="${BOLT}" transform="translate(-4 ${top + 24})" fill="#ffffff" stroke="#16181c" stroke-width="3" stroke-linejoin="round"/>`
        : '';
    const percent = v.showPercent ? text(72, top + 86, 30, `${v.level} %`, ink, 700) : '';
    return svg(name + body(outline, top) + fill + bolt + percent, v.background);
}

const keys = new Map();
const paint = new Painter();
let snap = null;
let fromApp = false;
let frame = 0;
let readLoop = null;
let animLoop = null;
let direct = null;
/** Nom court par défaut : « Casque », « Souris », sinon le nom G HUB. */
function defaultName(d) {
    if (d.type === 'headset')
        return 'Casque';
    if (d.type === 'mouse')
        return 'Souris';
    if (d.type === 'keyboard')
        return 'Clavier';
    return d.name;
}
function batteryView(data, s, f) {
    const colors = {
        background: cleanHex(s.fond),
        ...(s.texte ? { ink: cleanHex(s.texte) } : {}),
        ...(s.contour ? { outline: cleanHex(s.contour) } : {})
    };
    if (!s.deviceId)
        return { kind: 'none', ...colors };
    if (!data || data.state !== 'connected')
        return { kind: 'app', ...colors };
    const d = data.devices.find((x) => x.id === s.deviceId);
    const custom = typeof s.nom === 'string' ? s.nom.trim().slice(0, 30) : '';
    const name = s.afficherNom === false ? '' : custom || (d ? defaultName(d) : '');
    if (!d || d.level === null)
        return { kind: 'off', ...colors, name };
    return {
        kind: 'level',
        ...colors,
        name,
        level: d.level,
        charging: d.charging,
        showPercent: s.pourcentage !== false,
        frame: s.animation === false ? 0 : f
    };
}
async function drawAll() {
    for (const k of keys.values())
        await paint.paint(k.key, batteryImage(batteryView(snap, k.settings, frame)));
    syncAnimation();
}
/** L'animation ne tourne que si une touche montre un appareil en charge. */
function syncAnimation() {
    const needed = [...keys.values()].some((k) => {
        const v = batteryView(snap, k.settings, 1);
        return v.kind === 'level' && v.charging && k.settings.animation !== false;
    });
    if (needed && !animLoop) {
        animLoop = setInterval(() => {
            frame = (frame + 1) % CHARGE_FRAMES;
            void drawAll();
        }, 700);
    }
    else if (!needed && animLoop) {
        clearInterval(animLoop);
        animLoop = null;
        frame = 0;
    }
}
function startDirect() {
    if (direct)
        return;
    direct = new GhubBatteries({
        open: (url) => new WebSocket(url, 'json', { origin: 'file://', handshakeTimeout: 4000 }),
        onChange: (s) => {
            if (fromApp)
                return;
            snap = s;
            void drawAll();
        }
    });
    direct.start();
}
function stopDirect() {
    direct?.stop();
    direct = null;
}
async function read(relire = false) {
    const data = await get(`/batteries${relire ? '?relire=1' : ''}`);
    if (data && Array.isArray(data.devices)) {
        fromApp = true;
        stopDirect();
        snap = data;
    }
    else {
        // logiciel fermé : le plugin lit G HUB lui-même
        fromApp = false;
        startDirect();
        if (relire)
            direct?.refresh();
        snap = direct?.snapshot() ?? null;
    }
    await drawAll();
}
function startLoop() {
    if (readLoop)
        return;
    readLoop = setInterval(() => {
        if (!keys.size) {
            if (readLoop)
                clearInterval(readLoop);
            readLoop = null;
            stopDirect();
            syncAnimation();
            return;
        }
        void read();
    }, 10_000);
}
let BatteryKey = (() => {
    let _classDecorators = [action({ UUID: 'com.supernon0.multioutils.battery' })];
    let _classDescriptor;
    let _classExtraInitializers = [];
    let _classThis;
    let _classSuper = SingletonAction;
    (class extends _classSuper {
        static { _classThis = this; }
        static {
            const _metadata = typeof Symbol === "function" && Symbol.metadata ? Object.create(_classSuper[Symbol.metadata] ?? null) : void 0;
            __esDecorate(null, _classDescriptor = { value: _classThis }, _classDecorators, { kind: "class", name: _classThis.name, metadata: _metadata }, null, _classExtraInitializers);
            _classThis = _classDescriptor.value;
            if (_metadata) Object.defineProperty(_classThis, Symbol.metadata, { enumerable: true, configurable: true, writable: true, value: _metadata });
            __runInitializers(_classThis, _classExtraInitializers);
        }
        async onWillAppear(ev) {
            const key = ev.action;
            keys.set(key.id, { key, settings: (ev.payload.settings ?? {}) });
            paint.forget(key.id);
            await key.setTitle('');
            await drawAll();
            startLoop();
            void read();
        }
        onWillDisappear(ev) {
            keys.delete(ev.action.id);
            syncAnimation();
        }
        async onDidReceiveSettings(ev) {
            const k = keys.get(ev.action.id);
            if (!k)
                return;
            k.settings = (ev.payload.settings ?? {});
            await drawAll();
        }
        async onKeyDown(ev) {
            const key = ev.action;
            await read(true);
            // G HUB répond en une fraction de seconde : on redessine juste après
            setTimeout(() => void read(), 1200);
            const v = batteryView(snap, keys.get(key.id)?.settings ?? {}, 0);
            if (v.kind === 'app')
                await key.showAlert();
        }
        async onSendToPlugin(ev) {
            const p = ev.payload;
            if (p?.cmd !== 'devices')
                return;
            if (!snap)
                await read();
            await streamDeck.ui.current?.sendToPropertyInspector({
                cmd: 'devices',
                state: snap?.state ?? 'off',
                devices: (snap?.devices ?? []).map((d) => ({ id: d.id, name: d.name, type: d.type, level: d.level, charging: d.charging }))
            });
        }
    });
    return _classThis;
})();
function registerBatteryActions() {
    streamDeck.actions.registerAction(new BatteryKey());
}

/**
 * Plugin Stream Deck MultiOutils (docs/00 §8) : chaque touche appelle le
 * service localhost de l'app (127.0.0.1:41320). Le plugin ne parle JAMAIS au
 * serveur distant — seulement à l'app locale.
 */
const BASE_URL = 'http://127.0.0.1:41320';
async function sendCommand(command, ev) {
    try {
        const res = await fetch(`${BASE_URL}/command/${command}`, {
            method: 'POST',
            signal: AbortSignal.timeout(3000)
        });
        if (!res.ok)
            throw new Error(`HTTP ${res.status}`);
        await ev.action.showOk();
    }
    catch (error) {
        streamDeck.logger.warn(`MultiOutils injoignable (${command})`, error);
        await ev.action.showAlert(); // l'app n'est probablement pas lancée
    }
}
/** Palette fixe des touches dessinées (le doré historique). */
const theme = { theme: 'dark', accent: '#e8c547', background: '#16181c', live: '#4fc3a1' };
/** Touche simple : une commande de l'app ; l'image reste celle du manifeste
 *  ou celle choisie dans Stream Deck. */
class IconKey extends SingletonAction {
    onKeyDown(ev) {
        return sendCommand(this.command, ev);
    }
}
let CaptureFullscreen = (() => {
    let _classDecorators = [action({ UUID: 'com.supernon0.multioutils.capture-fullscreen' })];
    let _classDescriptor;
    let _classExtraInitializers = [];
    let _classThis;
    let _classSuper = IconKey;
    (class extends _classSuper {
        static { _classThis = this; }
        static {
            const _metadata = typeof Symbol === "function" && Symbol.metadata ? Object.create(_classSuper[Symbol.metadata] ?? null) : void 0;
            __esDecorate(null, _classDescriptor = { value: _classThis }, _classDecorators, { kind: "class", name: _classThis.name, metadata: _metadata }, null, _classExtraInitializers);
            _classThis = _classDescriptor.value;
            if (_metadata) Object.defineProperty(_classThis, Symbol.metadata, { enumerable: true, configurable: true, writable: true, value: _metadata });
            __runInitializers(_classThis, _classExtraInitializers);
        }
        command = 'capture.fullscreen';
    });
    return _classThis;
})();
let CaptureRegion = (() => {
    let _classDecorators = [action({ UUID: 'com.supernon0.multioutils.capture-region' })];
    let _classDescriptor;
    let _classExtraInitializers = [];
    let _classThis;
    let _classSuper = IconKey;
    (class extends _classSuper {
        static { _classThis = this; }
        static {
            const _metadata = typeof Symbol === "function" && Symbol.metadata ? Object.create(_classSuper[Symbol.metadata] ?? null) : void 0;
            __esDecorate(null, _classDescriptor = { value: _classThis }, _classDecorators, { kind: "class", name: _classThis.name, metadata: _metadata }, null, _classExtraInitializers);
            _classThis = _classDescriptor.value;
            if (_metadata) Object.defineProperty(_classThis, Symbol.metadata, { enumerable: true, configurable: true, writable: true, value: _metadata });
            __runInitializers(_classThis, _classExtraInitializers);
        }
        command = 'capture.region';
    });
    return _classThis;
})();
let CaptureWindow = (() => {
    let _classDecorators = [action({ UUID: 'com.supernon0.multioutils.capture-window' })];
    let _classDescriptor;
    let _classExtraInitializers = [];
    let _classThis;
    let _classSuper = IconKey;
    (class extends _classSuper {
        static { _classThis = this; }
        static {
            const _metadata = typeof Symbol === "function" && Symbol.metadata ? Object.create(_classSuper[Symbol.metadata] ?? null) : void 0;
            __esDecorate(null, _classDescriptor = { value: _classThis }, _classDecorators, { kind: "class", name: _classThis.name, metadata: _metadata }, null, _classExtraInitializers);
            _classThis = _classDescriptor.value;
            if (_metadata) Object.defineProperty(_classThis, Symbol.metadata, { enumerable: true, configurable: true, writable: true, value: _metadata });
            __runInitializers(_classThis, _classExtraInitializers);
        }
        command = 'capture.window';
    });
    return _classThis;
})();
let CaptureDelayed = (() => {
    let _classDecorators = [action({ UUID: 'com.supernon0.multioutils.capture-delayed' })];
    let _classDescriptor;
    let _classExtraInitializers = [];
    let _classThis;
    let _classSuper = IconKey;
    (class extends _classSuper {
        static { _classThis = this; }
        static {
            const _metadata = typeof Symbol === "function" && Symbol.metadata ? Object.create(_classSuper[Symbol.metadata] ?? null) : void 0;
            __esDecorate(null, _classDescriptor = { value: _classThis }, _classDecorators, { kind: "class", name: _classThis.name, metadata: _metadata }, null, _classExtraInitializers);
            _classThis = _classDescriptor.value;
            if (_metadata) Object.defineProperty(_classThis, Symbol.metadata, { enumerable: true, configurable: true, writable: true, value: _metadata });
            __runInitializers(_classThis, _classExtraInitializers);
        }
        command = 'capture.delayed';
    });
    return _classThis;
})();
let CaptureLastRegion = (() => {
    let _classDecorators = [action({ UUID: 'com.supernon0.multioutils.capture-last-region' })];
    let _classDescriptor;
    let _classExtraInitializers = [];
    let _classThis;
    let _classSuper = IconKey;
    (class extends _classSuper {
        static { _classThis = this; }
        static {
            const _metadata = typeof Symbol === "function" && Symbol.metadata ? Object.create(_classSuper[Symbol.metadata] ?? null) : void 0;
            __esDecorate(null, _classDescriptor = { value: _classThis }, _classDecorators, { kind: "class", name: _classThis.name, metadata: _metadata }, null, _classExtraInitializers);
            _classThis = _classDescriptor.value;
            if (_metadata) Object.defineProperty(_classThis, Symbol.metadata, { enumerable: true, configurable: true, writable: true, value: _metadata });
            __runInitializers(_classThis, _classExtraInitializers);
        }
        command = 'capture.lastRegion';
    });
    return _classThis;
})();
let CaptureScrolling = (() => {
    let _classDecorators = [action({ UUID: 'com.supernon0.multioutils.capture-scrolling' })];
    let _classDescriptor;
    let _classExtraInitializers = [];
    let _classThis;
    let _classSuper = IconKey;
    (class extends _classSuper {
        static { _classThis = this; }
        static {
            const _metadata = typeof Symbol === "function" && Symbol.metadata ? Object.create(_classSuper[Symbol.metadata] ?? null) : void 0;
            __esDecorate(null, _classDescriptor = { value: _classThis }, _classDecorators, { kind: "class", name: _classThis.name, metadata: _metadata }, null, _classExtraInitializers);
            _classThis = _classDescriptor.value;
            if (_metadata) Object.defineProperty(_classThis, Symbol.metadata, { enumerable: true, configurable: true, writable: true, value: _metadata });
            __runInitializers(_classThis, _classExtraInitializers);
        }
        command = 'capture.scrolling';
    });
    return _classThis;
})();
let RecordGif = (() => {
    let _classDecorators = [action({ UUID: 'com.supernon0.multioutils.record-gif' })];
    let _classDescriptor;
    let _classExtraInitializers = [];
    let _classThis;
    let _classSuper = IconKey;
    (class extends _classSuper {
        static { _classThis = this; }
        static {
            const _metadata = typeof Symbol === "function" && Symbol.metadata ? Object.create(_classSuper[Symbol.metadata] ?? null) : void 0;
            __esDecorate(null, _classDescriptor = { value: _classThis }, _classDecorators, { kind: "class", name: _classThis.name, metadata: _metadata }, null, _classExtraInitializers);
            _classThis = _classDescriptor.value;
            if (_metadata) Object.defineProperty(_classThis, Symbol.metadata, { enumerable: true, configurable: true, writable: true, value: _metadata });
            __runInitializers(_classThis, _classExtraInitializers);
        }
        command = 'capture.recordGif';
    });
    return _classThis;
})();
let RecordVideo = (() => {
    let _classDecorators = [action({ UUID: 'com.supernon0.multioutils.record-video' })];
    let _classDescriptor;
    let _classExtraInitializers = [];
    let _classThis;
    let _classSuper = IconKey;
    (class extends _classSuper {
        static { _classThis = this; }
        static {
            const _metadata = typeof Symbol === "function" && Symbol.metadata ? Object.create(_classSuper[Symbol.metadata] ?? null) : void 0;
            __esDecorate(null, _classDescriptor = { value: _classThis }, _classDecorators, { kind: "class", name: _classThis.name, metadata: _metadata }, null, _classExtraInitializers);
            _classThis = _classDescriptor.value;
            if (_metadata) Object.defineProperty(_classThis, Symbol.metadata, { enumerable: true, configurable: true, writable: true, value: _metadata });
            __runInitializers(_classThis, _classExtraInitializers);
        }
        command = 'capture.recordVideo';
    });
    return _classThis;
})();
let CaptureText = (() => {
    let _classDecorators = [action({ UUID: 'com.supernon0.multioutils.capture-text' })];
    let _classDescriptor;
    let _classExtraInitializers = [];
    let _classThis;
    let _classSuper = IconKey;
    (class extends _classSuper {
        static { _classThis = this; }
        static {
            const _metadata = typeof Symbol === "function" && Symbol.metadata ? Object.create(_classSuper[Symbol.metadata] ?? null) : void 0;
            __esDecorate(null, _classDescriptor = { value: _classThis }, _classDecorators, { kind: "class", name: _classThis.name, metadata: _metadata }, null, _classExtraInitializers);
            _classThis = _classDescriptor.value;
            if (_metadata) Object.defineProperty(_classThis, Symbol.metadata, { enumerable: true, configurable: true, writable: true, value: _metadata });
            __runInitializers(_classThis, _classExtraInitializers);
        }
        command = 'capture.text';
    });
    return _classThis;
})();
let CapturePin = (() => {
    let _classDecorators = [action({ UUID: 'com.supernon0.multioutils.capture-pin' })];
    let _classDescriptor;
    let _classExtraInitializers = [];
    let _classThis;
    let _classSuper = IconKey;
    (class extends _classSuper {
        static { _classThis = this; }
        static {
            const _metadata = typeof Symbol === "function" && Symbol.metadata ? Object.create(_classSuper[Symbol.metadata] ?? null) : void 0;
            __esDecorate(null, _classDescriptor = { value: _classThis }, _classDecorators, { kind: "class", name: _classThis.name, metadata: _metadata }, null, _classExtraInitializers);
            _classThis = _classDescriptor.value;
            if (_metadata) Object.defineProperty(_classThis, Symbol.metadata, { enumerable: true, configurable: true, writable: true, value: _metadata });
            __runInitializers(_classThis, _classExtraInitializers);
        }
        command = 'capture.pin';
    });
    return _classThis;
})();
let CaptureLivePin = (() => {
    let _classDecorators = [action({ UUID: 'com.supernon0.multioutils.capture-live-pin' })];
    let _classDescriptor;
    let _classExtraInitializers = [];
    let _classThis;
    let _classSuper = IconKey;
    (class extends _classSuper {
        static { _classThis = this; }
        static {
            const _metadata = typeof Symbol === "function" && Symbol.metadata ? Object.create(_classSuper[Symbol.metadata] ?? null) : void 0;
            __esDecorate(null, _classDescriptor = { value: _classThis }, _classDecorators, { kind: "class", name: _classThis.name, metadata: _metadata }, null, _classExtraInitializers);
            _classThis = _classDescriptor.value;
            if (_metadata) Object.defineProperty(_classThis, Symbol.metadata, { enumerable: true, configurable: true, writable: true, value: _metadata });
            __runInitializers(_classThis, _classExtraInitializers);
        }
        command = 'capture.livePin';
    });
    return _classThis;
})();
let OpenLibrary = (() => {
    let _classDecorators = [action({ UUID: 'com.supernon0.multioutils.open-library' })];
    let _classDescriptor;
    let _classExtraInitializers = [];
    let _classThis;
    let _classSuper = IconKey;
    (class extends _classSuper {
        static { _classThis = this; }
        static {
            const _metadata = typeof Symbol === "function" && Symbol.metadata ? Object.create(_classSuper[Symbol.metadata] ?? null) : void 0;
            __esDecorate(null, _classDescriptor = { value: _classThis }, _classDecorators, { kind: "class", name: _classThis.name, metadata: _metadata }, null, _classExtraInitializers);
            _classThis = _classDescriptor.value;
            if (_metadata) Object.defineProperty(_classThis, Symbol.metadata, { enumerable: true, configurable: true, writable: true, value: _metadata });
            __runInitializers(_classThis, _classExtraInitializers);
        }
        command = 'library.open';
    });
    return _classThis;
})();
let CopyLast = (() => {
    let _classDecorators = [action({ UUID: 'com.supernon0.multioutils.copy-last' })];
    let _classDescriptor;
    let _classExtraInitializers = [];
    let _classThis;
    let _classSuper = IconKey;
    (class extends _classSuper {
        static { _classThis = this; }
        static {
            const _metadata = typeof Symbol === "function" && Symbol.metadata ? Object.create(_classSuper[Symbol.metadata] ?? null) : void 0;
            __esDecorate(null, _classDescriptor = { value: _classThis }, _classDecorators, { kind: "class", name: _classThis.name, metadata: _metadata }, null, _classExtraInitializers);
            _classThis = _classDescriptor.value;
            if (_metadata) Object.defineProperty(_classThis, Symbol.metadata, { enumerable: true, configurable: true, writable: true, value: _metadata });
            __runInitializers(_classThis, _classExtraInitializers);
        }
        command = 'clipboard.last';
    });
    return _classThis;
})();
let ClipsOpen = (() => {
    let _classDecorators = [action({ UUID: 'com.supernon0.multioutils.clips-open' })];
    let _classDescriptor;
    let _classExtraInitializers = [];
    let _classThis;
    let _classSuper = IconKey;
    (class extends _classSuper {
        static { _classThis = this; }
        static {
            const _metadata = typeof Symbol === "function" && Symbol.metadata ? Object.create(_classSuper[Symbol.metadata] ?? null) : void 0;
            __esDecorate(null, _classDescriptor = { value: _classThis }, _classDecorators, { kind: "class", name: _classThis.name, metadata: _metadata }, null, _classExtraInitializers);
            _classThis = _classDescriptor.value;
            if (_metadata) Object.defineProperty(_classThis, Symbol.metadata, { enumerable: true, configurable: true, writable: true, value: _metadata });
            __runInitializers(_classThis, _classExtraInitializers);
        }
        command = 'clips.open';
    });
    return _classThis;
})();
let ClipsCopyLast = (() => {
    let _classDecorators = [action({ UUID: 'com.supernon0.multioutils.clips-copy-last' })];
    let _classDescriptor;
    let _classExtraInitializers = [];
    let _classThis;
    let _classSuper = IconKey;
    (class extends _classSuper {
        static { _classThis = this; }
        static {
            const _metadata = typeof Symbol === "function" && Symbol.metadata ? Object.create(_classSuper[Symbol.metadata] ?? null) : void 0;
            __esDecorate(null, _classDescriptor = { value: _classThis }, _classDecorators, { kind: "class", name: _classThis.name, metadata: _metadata }, null, _classExtraInitializers);
            _classThis = _classDescriptor.value;
            if (_metadata) Object.defineProperty(_classThis, Symbol.metadata, { enumerable: true, configurable: true, writable: true, value: _metadata });
            __runInitializers(_classThis, _classExtraInitializers);
        }
        command = 'clips.copyLast';
    });
    return _classThis;
})();
let ClipsPinCurrent = (() => {
    let _classDecorators = [action({ UUID: 'com.supernon0.multioutils.clips-pin-current' })];
    let _classDescriptor;
    let _classExtraInitializers = [];
    let _classThis;
    let _classSuper = IconKey;
    (class extends _classSuper {
        static { _classThis = this; }
        static {
            const _metadata = typeof Symbol === "function" && Symbol.metadata ? Object.create(_classSuper[Symbol.metadata] ?? null) : void 0;
            __esDecorate(null, _classDescriptor = { value: _classThis }, _classDecorators, { kind: "class", name: _classThis.name, metadata: _metadata }, null, _classExtraInitializers);
            _classThis = _classDescriptor.value;
            if (_metadata) Object.defineProperty(_classThis, Symbol.metadata, { enumerable: true, configurable: true, writable: true, value: _metadata });
            __runInitializers(_classThis, _classExtraInitializers);
        }
        command = 'clips.pinCurrent';
    });
    return _classThis;
})();
let ColorPickerStart = (() => {
    let _classDecorators = [action({ UUID: 'com.supernon0.multioutils.colorpicker-start' })];
    let _classDescriptor;
    let _classExtraInitializers = [];
    let _classThis;
    let _classSuper = IconKey;
    (class extends _classSuper {
        static { _classThis = this; }
        static {
            const _metadata = typeof Symbol === "function" && Symbol.metadata ? Object.create(_classSuper[Symbol.metadata] ?? null) : void 0;
            __esDecorate(null, _classDescriptor = { value: _classThis }, _classDecorators, { kind: "class", name: _classThis.name, metadata: _metadata }, null, _classExtraInitializers);
            _classThis = _classDescriptor.value;
            if (_metadata) Object.defineProperty(_classThis, Symbol.metadata, { enumerable: true, configurable: true, writable: true, value: _metadata });
            __runInitializers(_classThis, _classExtraInitializers);
        }
        command = 'colorpicker.start';
    });
    return _classThis;
})();
const entries = new Map();
let names = new Map();
let selectedId = null;
let runningId = null;
let glow = false; // alternance pour l'animation des touches « en cours »
function svgUrl(inner) {
    // Style maison des touches : fond gris arrondi #16181c plein + glyphe plus
    // petit (inséré à 72 % autour du centre), comme les icônes existantes.
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="144" height="144" viewBox="0 0 144 144">` +
        `<rect width="144" height="144" rx="20" fill="${theme.background}"/>` +
        `<g transform="translate(72 72) scale(0.72) translate(-72 -72)">${inner}</g>` +
        `</svg>`;
    return `data:image/svg+xml;charset=utf8,${encodeURIComponent(svg)}`;
}
/** Image d'une touche « profil » selon son état. */
function mouseImage(state, on, accent) {
    const live = theme.live;
    const color = state === 'running' ? live : accent;
    const body = state === 'classic' ? 'none' : state === 'running' ? `${live}33` : `${accent}22`;
    const wheel = state === 'classic' ? 'none' : color;
    const halo = state === 'running' && on
        ? `<rect x="34" y="16" width="76" height="112" rx="38" fill="none" stroke="${live}" stroke-width="5" opacity="0.55"/>`
        : '';
    return svgUrl(halo +
        `<rect x="46" y="26" width="52" height="92" rx="26" fill="${body}" stroke="${color}" stroke-width="7" stroke-linejoin="round"/>` +
        `<rect x="68" y="44" width="8" height="20" rx="4" fill="${wheel}" stroke="${color}" stroke-width="6"/>`);
}
/** Image de la touche « marche/arrêt » : lecture à la couleur de la touche (arrêt) / carré « en cours »
 *  animé (en marche). */
function toggleImage(running, on, accent) {
    const live = theme.live;
    if (!running) {
        return svgUrl(`<path d="M58 42 L58 102 L104 72 Z" fill="none" stroke="${accent}" stroke-width="7" stroke-linejoin="round"/>`);
    }
    const halo = on
        ? `<circle cx="72" cy="72" r="52" fill="none" stroke="${live}" stroke-width="5" opacity="0.55"/>`
        : '';
    return svgUrl(halo +
        `<rect x="50" y="50" width="44" height="44" rx="8" fill="${live}33" stroke="${live}" stroke-width="7"/>`);
}
async function appGet(path) {
    try {
        const res = await fetch(`${BASE_URL}${path}`, { signal: AbortSignal.timeout(2500) });
        if (!res.ok)
            throw new Error(`HTTP ${res.status}`);
        return (await res.json());
    }
    catch {
        return null;
    }
}
async function appPost(path) {
    try {
        const res = await fetch(`${BASE_URL}${path}`, {
            method: 'POST',
            signal: AbortSignal.timeout(3000)
        });
        return res.ok;
    }
    catch {
        return false;
    }
}
async function sendTitle(e, title) {
    if (title === e.lastTitle)
        return;
    e.lastTitle = title;
    await e.action.setTitle(title);
}
async function sendImage(e, image) {
    if (e.customIcon) {
        e.lastImage = undefined; // l'image est celle de Stream Deck
        return;
    }
    if (image === e.lastImage)
        return;
    e.lastImage = image;
    await e.action.setImage(image);
}
/** Efface seulement les anciens dessins du plugin, pour chacun des deux états. */
async function resetCustomImages(key) {
    await key.setImage(undefined, { state: 0 });
    await key.setImage(undefined, { state: 1 });
}
/** Rafraîchit le libellé + l'image d'une touche selon l'état connu. */
async function renderEntry(e) {
    const live = isLive(e) ? 1 : 0;
    if (e.lastState !== live) {
        await e.action.setState(live);
        e.lastState = live;
    }
    if (e.kind === 'toggle') {
        await sendTitle(e, selectedId ? (names.get(selectedId) ?? '') : '');
        await sendImage(e, toggleImage(runningId != null, glow, theme.accent));
        return;
    }
    await sendTitle(e, e.profileId ? (names.get(e.profileId) ?? '?') : '—');
    const state = e.profileId != null && runningId === e.profileId
        ? 'running'
        : e.profileId != null && selectedId === e.profileId
            ? 'selected'
            : 'classic';
    await sendImage(e, mouseImage(state, glow, theme.accent));
}
/** Interroge l'app : profils (liste live), profil sélectionné et profil en
 *  cours, puis rafraîchit toutes les touches. */
let polls = 0;
let missed = 0;
async function poll() {
    const turn = ++polls;
    const data = await appGet('/autoclick/profiles');
    if (turn !== polls)
        return; // une lecture plus récente est partie
    if (!data) {
        // App fermée : au 2e échec, la touche n'est plus « en cours ».
        if (++missed < 2 || runningId === null)
            return;
        runningId = null;
        for (const e of entries.values())
            await renderEntry(e);
        return;
    }
    missed = 0;
    names = new Map(data.profiles.map((p) => [p.id, p.name]));
    selectedId = data.selectedId;
    runningId = data.runningProfileId;
    for (const e of entries.values())
        await renderEntry(e);
}
function isLive(e) {
    return e.kind === 'toggle'
        ? runningId != null
        : e.profileId != null && runningId === e.profileId;
}
// ── Touche « marche/arrêt » : lance / stoppe le profil sélectionné ────────
let AutoclickToggle = (() => {
    let _classDecorators = [action({ UUID: 'com.supernon0.multioutils.autoclick-toggle' })];
    let _classDescriptor;
    let _classExtraInitializers = [];
    let _classThis;
    let _classSuper = SingletonAction;
    (class extends _classSuper {
        static { _classThis = this; }
        static {
            const _metadata = typeof Symbol === "function" && Symbol.metadata ? Object.create(_classSuper[Symbol.metadata] ?? null) : void 0;
            __esDecorate(null, _classDescriptor = { value: _classThis }, _classDecorators, { kind: "class", name: _classThis.name, metadata: _metadata }, null, _classExtraInitializers);
            _classThis = _classDescriptor.value;
            if (_metadata) Object.defineProperty(_classThis, Symbol.metadata, { enumerable: true, configurable: true, writable: true, value: _metadata });
            __runInitializers(_classThis, _classExtraInitializers);
        }
        async onWillAppear(ev) {
            const key = ev.action;
            entries.set(key.id, { action: key, kind: 'toggle', customIcon: ev.payload.settings?.customIcon === true });
            if (ev.payload.settings?.customIcon === true)
                await resetCustomImages(key);
            await renderEntry(entries.get(key.id));
            void poll();
        }
        onWillDisappear(ev) {
            entries.delete(ev.action.id);
            return Promise.resolve();
        }
        async onDidReceiveSettings(ev) {
            const entry = entries.get(ev.action.id);
            if (entry) {
                const customIcon = ev.payload.settings?.customIcon === true;
                if (customIcon && !entry.customIcon)
                    await resetCustomImages(entry.action);
                entry.customIcon = customIcon;
                await renderEntry(entry);
            }
        }
        async onKeyDown(ev) {
            const key = ev.action;
            if (!(await appPost('/autoclick/toggle')))
                await key.showAlert();
            await poll();
        }
    });
    return _classThis;
})();
// ── Touche « profil » : SÉLECTIONNE un profil (liste live depuis l'app) ────
let AutoclickProfile = (() => {
    let _classDecorators = [action({ UUID: 'com.supernon0.multioutils.autoclick-profile' })];
    let _classDescriptor;
    let _classExtraInitializers = [];
    let _classThis;
    let _classSuper = SingletonAction;
    (class extends _classSuper {
        static { _classThis = this; }
        static {
            const _metadata = typeof Symbol === "function" && Symbol.metadata ? Object.create(_classSuper[Symbol.metadata] ?? null) : void 0;
            __esDecorate(null, _classDescriptor = { value: _classThis }, _classDecorators, { kind: "class", name: _classThis.name, metadata: _metadata }, null, _classExtraInitializers);
            _classThis = _classDescriptor.value;
            if (_metadata) Object.defineProperty(_classThis, Symbol.metadata, { enumerable: true, configurable: true, writable: true, value: _metadata });
            __runInitializers(_classThis, _classExtraInitializers);
        }
        async onWillAppear(ev) {
            const key = ev.action;
            entries.set(key.id, {
                action: key,
                kind: 'profile',
                profileId: ev.payload.settings?.profileId,
                customIcon: ev.payload.settings?.customIcon === true
            });
            if (ev.payload.settings?.customIcon === true)
                await resetCustomImages(key);
            await renderEntry(entries.get(key.id));
            void poll();
        }
        onWillDisappear(ev) {
            entries.delete(ev.action.id);
            return Promise.resolve();
        }
        async onDidReceiveSettings(ev) {
            const entry = entries.get(ev.action.id);
            if (entry) {
                entry.profileId = ev.payload.settings?.profileId;
                const customIcon = ev.payload.settings?.customIcon === true;
                if (customIcon && !entry.customIcon)
                    await resetCustomImages(entry.action);
                entry.customIcon = customIcon;
                await renderEntry(entry);
            }
            void poll();
        }
        async onKeyDown(ev) {
            const key = ev.action;
            const profileId = ev.payload.settings?.profileId;
            if (!profileId) {
                await key.showAlert(); // aucun profil choisi dans le panneau
                return;
            }
            if (!(await appPost(`/autoclick/select?id=${encodeURIComponent(profileId)}`))) {
                await key.showAlert();
            }
            await poll();
        }
    });
    return _classThis;
})();
// ── Module Bureau (zones du bureau) ────────────────────────────────────
let DesktopSortNow = (() => {
    let _classDecorators = [action({ UUID: 'com.supernon0.multioutils.desktop-sort' })];
    let _classDescriptor;
    let _classExtraInitializers = [];
    let _classThis;
    let _classSuper = IconKey;
    (class extends _classSuper {
        static { _classThis = this; }
        static {
            const _metadata = typeof Symbol === "function" && Symbol.metadata ? Object.create(_classSuper[Symbol.metadata] ?? null) : void 0;
            __esDecorate(null, _classDescriptor = { value: _classThis }, _classDecorators, { kind: "class", name: _classThis.name, metadata: _metadata }, null, _classExtraInitializers);
            _classThis = _classDescriptor.value;
            if (_metadata) Object.defineProperty(_classThis, Symbol.metadata, { enumerable: true, configurable: true, writable: true, value: _metadata });
            __runInitializers(_classThis, _classExtraInitializers);
        }
        command = 'desktop.sortNow';
    });
    return _classThis;
})();
let DesktopPageNext = (() => {
    let _classDecorators = [action({ UUID: 'com.supernon0.multioutils.desktop-page-next' })];
    let _classDescriptor;
    let _classExtraInitializers = [];
    let _classThis;
    let _classSuper = IconKey;
    (class extends _classSuper {
        static { _classThis = this; }
        static {
            const _metadata = typeof Symbol === "function" && Symbol.metadata ? Object.create(_classSuper[Symbol.metadata] ?? null) : void 0;
            __esDecorate(null, _classDescriptor = { value: _classThis }, _classDecorators, { kind: "class", name: _classThis.name, metadata: _metadata }, null, _classExtraInitializers);
            _classThis = _classDescriptor.value;
            if (_metadata) Object.defineProperty(_classThis, Symbol.metadata, { enumerable: true, configurable: true, writable: true, value: _metadata });
            __runInitializers(_classThis, _classExtraInitializers);
        }
        command = 'desktop.pageNext';
    });
    return _classThis;
})();
let DesktopPagePrev = (() => {
    let _classDecorators = [action({ UUID: 'com.supernon0.multioutils.desktop-page-prev' })];
    let _classDescriptor;
    let _classExtraInitializers = [];
    let _classThis;
    let _classSuper = IconKey;
    (class extends _classSuper {
        static { _classThis = this; }
        static {
            const _metadata = typeof Symbol === "function" && Symbol.metadata ? Object.create(_classSuper[Symbol.metadata] ?? null) : void 0;
            __esDecorate(null, _classDescriptor = { value: _classThis }, _classDecorators, { kind: "class", name: _classThis.name, metadata: _metadata }, null, _classExtraInitializers);
            _classThis = _classDescriptor.value;
            if (_metadata) Object.defineProperty(_classThis, Symbol.metadata, { enumerable: true, configurable: true, writable: true, value: _metadata });
            __runInitializers(_classThis, _classExtraInitializers);
        }
        command = 'desktop.pagePrev';
    });
    return _classThis;
})();
let DesktopShow = (() => {
    let _classDecorators = [action({ UUID: 'com.supernon0.multioutils.desktop-show' })];
    let _classDescriptor;
    let _classExtraInitializers = [];
    let _classThis;
    let _classSuper = IconKey;
    (class extends _classSuper {
        static { _classThis = this; }
        static {
            const _metadata = typeof Symbol === "function" && Symbol.metadata ? Object.create(_classSuper[Symbol.metadata] ?? null) : void 0;
            __esDecorate(null, _classDescriptor = { value: _classThis }, _classDecorators, { kind: "class", name: _classThis.name, metadata: _metadata }, null, _classExtraInitializers);
            _classThis = _classDescriptor.value;
            if (_metadata) Object.defineProperty(_classThis, Symbol.metadata, { enumerable: true, configurable: true, writable: true, value: _metadata });
            __runInitializers(_classThis, _classExtraInitializers);
        }
        command = 'desktop.showDesktop';
    });
    return _classThis;
})();
streamDeck.actions.registerAction(new CaptureFullscreen());
streamDeck.actions.registerAction(new CaptureRegion());
streamDeck.actions.registerAction(new CaptureWindow());
streamDeck.actions.registerAction(new CaptureDelayed());
streamDeck.actions.registerAction(new CaptureLastRegion());
streamDeck.actions.registerAction(new CaptureScrolling());
streamDeck.actions.registerAction(new RecordGif());
streamDeck.actions.registerAction(new RecordVideo());
streamDeck.actions.registerAction(new CaptureText());
streamDeck.actions.registerAction(new CapturePin());
streamDeck.actions.registerAction(new CaptureLivePin());
streamDeck.actions.registerAction(new OpenLibrary());
streamDeck.actions.registerAction(new CopyLast());
streamDeck.actions.registerAction(new ClipsOpen());
streamDeck.actions.registerAction(new ClipsCopyLast());
streamDeck.actions.registerAction(new ClipsPinCurrent());
streamDeck.actions.registerAction(new ColorPickerStart());
streamDeck.actions.registerAction(new AutoclickToggle());
streamDeck.actions.registerAction(new AutoclickProfile());
streamDeck.actions.registerAction(new AutoclickTime());
streamDeck.actions.registerAction(new AutoclickCount());
streamDeck.actions.registerAction(new DesktopPeek());
streamDeck.actions.registerAction(new DesktopToggleHide());
streamDeck.actions.registerAction(new DesktopSortNow());
streamDeck.actions.registerAction(new DesktopPageNext());
streamDeck.actions.registerAction(new DesktopPagePrev());
streamDeck.actions.registerAction(new DesktopShow());
// Home Assistant (une touche par modèle) + touches PC.
registerHaActions({ theme: () => theme });
registerAudioActions();
// Minuteur, état d'un site de la Passerelle, dernière couleur prise.
registerExtraActions();
registerBatteryActions();
void streamDeck.connect();
// Animation des touches « en cours » : alterne le halo ~toutes les 500 ms.
setInterval(() => {
    glow = !glow;
    for (const e of entries.values())
        if (!e.customIcon && isLive(e))
            void renderEntry(e);
}, 500);
// Sondage régulier : état + nouveaux profils, même si le changement vient de
// l'app ou d'une autre touche.
setInterval(() => {
    if (entries.size > 0)
        void poll();
}, 1200);
