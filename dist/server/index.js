// node_modules/@opencode/plugin/dist/effect/plugin.js
function define(plugin) {
  return plugin;
}
// node_modules/effect/dist/Pipeable.js
var pipeArguments = (self, args) => {
  switch (args.length) {
    case 0:
      return self;
    case 1:
      return args[0](self);
    case 2:
      return args[1](args[0](self));
    case 3:
      return args[2](args[1](args[0](self)));
    case 4:
      return args[3](args[2](args[1](args[0](self))));
    case 5:
      return args[4](args[3](args[2](args[1](args[0](self)))));
    case 6:
      return args[5](args[4](args[3](args[2](args[1](args[0](self))))));
    case 7:
      return args[6](args[5](args[4](args[3](args[2](args[1](args[0](self)))))));
    case 8:
      return args[7](args[6](args[5](args[4](args[3](args[2](args[1](args[0](self))))))));
    case 9:
      return args[8](args[7](args[6](args[5](args[4](args[3](args[2](args[1](args[0](self)))))))));
    default: {
      let ret = self;
      for (let i = 0, len = args.length;i < len; i++) {
        ret = args[i](ret);
      }
      return ret;
    }
  }
};
var Prototype = {
  pipe() {
    return pipeArguments(this, arguments);
  }
};
var Class = /* @__PURE__ */ function() {
  function PipeableBase() {}
  PipeableBase.prototype = Prototype;
  return PipeableBase;
}();

// node_modules/effect/dist/Function.js
var dual = function(arity, body) {
  if (typeof arity === "function") {
    return function() {
      return arity(arguments) ? body.apply(this, arguments) : (self) => body(self, ...arguments);
    };
  }
  switch (arity) {
    case 0:
    case 1:
      throw new RangeError(`Invalid arity ${arity}`);
    case 2:
      return function(a, b) {
        if (arguments.length >= 2) {
          return body(a, b);
        }
        return function(self) {
          return body(self, a);
        };
      };
    case 3:
      return function(a, b, c) {
        if (arguments.length >= 3) {
          return body(a, b, c);
        }
        return function(self) {
          return body(self, a, b);
        };
      };
    default:
      return function() {
        if (arguments.length >= arity) {
          return body.apply(this, arguments);
        }
        const args = arguments;
        return function(self) {
          return body(self, ...args);
        };
      };
  }
};
var identity = (a) => a;
var constant = (value) => () => value;
var constTrue = /* @__PURE__ */ constant(true);
var constFalse = /* @__PURE__ */ constant(false);
var constUndefined = /* @__PURE__ */ constant(undefined);
var constVoid = constUndefined;
function memoize(f) {
  const cache = new WeakMap;
  return (a) => {
    const cached = cache.get(a);
    if (cached !== undefined)
      return cached;
    const result = f(a);
    cache.set(a, result);
    return result;
  };
}
function memoizeIdempotent(f) {
  const cache = new WeakMap;
  return (a) => {
    const cached = cache.get(a);
    if (cached !== undefined)
      return cached;
    const result = f(a);
    cache.set(a, result);
    if (result !== a) {
      cache.set(result, result);
    }
    return result;
  };
}

// node_modules/effect/dist/internal/equal.js
var getAllObjectKeys = (obj) => {
  const keys = new Set(Reflect.ownKeys(obj));
  if (obj.constructor === Object)
    return keys;
  if (obj instanceof Error) {
    keys.delete("stack");
  }
  const proto = Object.getPrototypeOf(obj);
  let current = proto;
  while (current !== null && current !== Object.prototype) {
    const ownKeys = Reflect.ownKeys(current);
    for (let i = 0;i < ownKeys.length; i++) {
      keys.add(ownKeys[i]);
    }
    current = Object.getPrototypeOf(current);
  }
  if (keys.has("constructor") && typeof obj.constructor === "function" && proto === obj.constructor.prototype) {
    keys.delete("constructor");
  }
  return keys;
};
var byReferenceInstances = /* @__PURE__ */ new WeakSet;
var viewBytes = (view) => new Uint8Array(view.buffer, view.byteOffset, view.byteLength);
var isArrayBufferLike = (u) => u instanceof ArrayBuffer || typeof SharedArrayBuffer !== "undefined" && u instanceof SharedArrayBuffer;
var bufferBytes = (buffer) => {
  try {
    return new Uint8Array(buffer);
  } catch {
    return;
  }
};

// node_modules/effect/dist/internal/hash.js
var backEdges = 0;
var addBackEdge = () => {
  backEdges++;
};

// node_modules/effect/dist/Predicate.js
function isString(input) {
  return typeof input === "string";
}
function isNumber(input) {
  return typeof input === "number";
}
function isBoolean(input) {
  return typeof input === "boolean";
}
function isSymbol(input) {
  return typeof input === "symbol";
}
function isPropertyKey(u) {
  return isString(u) || isNumber(u) || isSymbol(u);
}
function isFunction(input) {
  return typeof input === "function";
}
function isNotNullish(input) {
  return input != null;
}
function isUnknown(_) {
  return true;
}
function isObject(input) {
  return typeof input === "object" && input !== null && !Array.isArray(input);
}
function isObjectKeyword(input) {
  return typeof input === "object" && input !== null || isFunction(input);
}
var hasProperty = /* @__PURE__ */ dual(2, (self, property) => isObjectKeyword(self) && (property in self));
function isError(input) {
  return input instanceof Error;
}

// node_modules/effect/dist/Hash.js
var symbol = "~effect/Hash";
var hash = (self) => {
  switch (typeof self) {
    case "number":
      return number(self);
    case "bigint":
      return string(self.toString(10));
    case "string":
      return string(self);
    case "function":
    case "object": {
      if (self === null) {
        break;
      } else if (self instanceof Date) {
        if (Number.isNaN(self.getTime())) {
          return string("Invalid Date");
        }
        return string(self.toISOString());
      } else if (self instanceof RegExp) {
        return string(self.toString());
      } else {
        if (byReferenceInstances.has(self)) {
          return random(self);
        }
        const cached = hashCache.get(self);
        if (cached !== undefined) {
          return cached;
        }
        if (visitedObjects.has(self)) {
          addBackEdge();
          return string("[Circular]");
        }
        visitedObjects.add(self);
        const seen = backEdges;
        let h;
        try {
          if (symbol in self) {
            h = self[symbol]();
          } else if (typeof self === "function") {
            h = random(self);
          } else if (isArrayBufferLike(self)) {
            const bytes = bufferBytes(self);
            h = bytes === undefined ? random(self) : array(bytes);
          } else if (self instanceof DataView) {
            h = array(viewBytes(self));
          } else if (Array.isArray(self) || ArrayBuffer.isView(self)) {
            h = array(self);
          } else if (self instanceof Map) {
            h = hashMap(self);
          } else if (self instanceof Set) {
            h = hashSet(self);
          } else {
            h = structure(self);
          }
        } finally {
          visitedObjects.delete(self);
        }
        if (seen === backEdges) {
          hashCache.set(self, h);
        }
        return h;
      }
    }
  }
  return optimize(mix(string(String(self))));
};
var random = (self) => {
  if (!randomHashCache.has(self)) {
    randomHashCache.set(self, optimize(Math.random() * 4294967296 | 0));
  }
  return randomHashCache.get(self);
};
var mix = (h) => {
  h ^= h >>> 16;
  h = Math.imul(h, 2246822507);
  h ^= h >>> 13;
  h = Math.imul(h, 3266489909);
  return h ^ h >>> 16;
};
var combine = /* @__PURE__ */ dual(2, (self, b) => mix(Math.imul(self, 2654435761) + Math.imul(b, 2246822507)));
var optimize = (n) => n & 3221225471 | n >>> 1 & 1073741824;
var float64 = /* @__PURE__ */ new DataView(/* @__PURE__ */ new ArrayBuffer(8));
var number = (n) => {
  const h = n | 0;
  if (h === n) {
    return optimize(h);
  }
  float64.setFloat64(0, n !== n ? NaN : n);
  return optimize(combine(float64.getInt32(0), float64.getInt32(4)));
};
var string = (str) => {
  let h = 5381, i = str.length;
  while (i) {
    h = h * 33 ^ str.charCodeAt(--i);
  }
  return optimize(h);
};
var structureKeys = (o, keys) => {
  let h = 12289;
  for (const key of keys) {
    h ^= combine(hash(key), hash(o[key]));
  }
  return optimize(h);
};
var structure = (o) => structureKeys(o, getAllObjectKeys(o));
var unordered = (seed, f) => (iter) => {
  let h = seed;
  for (const element of iter) {
    h ^= f(element);
  }
  return optimize(h);
};
var array = (arr) => {
  let h = 6151;
  for (const element of arr) {
    h = combine(h, hash(element));
  }
  return optimize(h);
};
var hashMap = /* @__PURE__ */ unordered(/* @__PURE__ */ string("Map"), ([k, v]) => combine(hash(k), hash(v)));
var setSeed = /* @__PURE__ */ string("Set");
var hashSet = /* @__PURE__ */ unordered(setSeed, (element) => combine(setSeed, hash(element)));
var randomHashCache = /* @__PURE__ */ new WeakMap;
var hashCache = /* @__PURE__ */ new WeakMap;
var visitedObjects = /* @__PURE__ */ new WeakSet;

// node_modules/effect/dist/Equal.js
var symbol2 = "~effect/Equal";
function equals() {
  if (arguments.length === 1) {
    return (self) => compareBoth(self, arguments[0]);
  }
  return compareBoth(arguments[0], arguments[1]);
}
function compareBoth(self, that) {
  if (self === that)
    return true;
  if (self == null || that == null)
    return false;
  const selfType = typeof self;
  if (selfType !== typeof that) {
    return false;
  }
  if (selfType === "number" && self !== self && that !== that) {
    return true;
  }
  if (selfType !== "object" && selfType !== "function") {
    return false;
  }
  if (byReferenceInstances.has(self) || byReferenceInstances.has(that)) {
    return false;
  }
  return compareObjects(self, that);
}
function compareObjects(self, that) {
  const depth = pathLeft.length;
  for (let i = depth;i-- > 0; ) {
    if (pathLeft[i] === self && pathRight[i] === that)
      return true;
  }
  if (depth)
    return compareOnPath(self, that);
  let known = results.get(self);
  if (!known)
    results.set(self, known = new WeakMap);
  let result = known.get(that);
  if (result === undefined)
    known.set(that, result = compareOnPath(self, that));
  return result;
}
function compareOnPath(self, that) {
  pathLeft.push(self);
  pathRight.push(that);
  try {
    return compareStructure(self, that);
  } finally {
    pathLeft.pop();
    pathRight.pop();
  }
}
var pathLeft = [];
var pathRight = [];
var results = /* @__PURE__ */ new WeakMap;
function compareStructure(self, that) {
  if (hash(self) !== hash(that)) {
    return false;
  } else if (self instanceof Date) {
    if (!(that instanceof Date))
      return false;
    const selfTime = self.getTime();
    const thatTime = that.getTime();
    return selfTime === thatTime || Number.isNaN(selfTime) && Number.isNaN(thatTime);
  } else if (self instanceof RegExp) {
    return that instanceof RegExp && self.toString() === that.toString();
  }
  const bothEquals = isEqual(self);
  if (bothEquals !== isEqual(that) || typeof self === "function" && !bothEquals) {
    return false;
  } else if (bothEquals) {
    return self[symbol2](that);
  } else if (Array.isArray(self)) {
    if (!Array.isArray(that) || self.length !== that.length) {
      return false;
    }
    return compareArrays(self, that);
  } else if (isArrayBufferLike(self)) {
    if (!isArrayBufferLike(that) || self instanceof ArrayBuffer !== that instanceof ArrayBuffer) {
      return false;
    }
    const selfBytes = bufferBytes(self);
    const thatBytes = bufferBytes(that);
    return selfBytes !== undefined && thatBytes !== undefined && compareTypedArrays(selfBytes, thatBytes);
  } else if (ArrayBuffer.isView(self)) {
    const selfIsDataView = self instanceof DataView;
    if (!ArrayBuffer.isView(that) || self.byteLength !== that.byteLength || selfIsDataView !== that instanceof DataView) {
      return false;
    }
    if (selfIsDataView) {
      return compareTypedArrays(viewBytes(self), viewBytes(that));
    }
    return compareTypedArrays(self, that);
  } else if (self instanceof Map) {
    if (!(that instanceof Map) || self.size !== that.size) {
      return false;
    }
    return compareHashed(self, that, entryHash, equalEntries);
  } else if (self instanceof Set) {
    if (!(that instanceof Set) || self.size !== that.size) {
      return false;
    }
    return compareHashed(self, that, hash, compareBoth);
  }
  return compareRecords(self, that);
}
function compareArrays(self, that) {
  for (let i = 0;i < self.length; i++) {
    if (!compareBoth(self[i], that[i])) {
      return false;
    }
  }
  return true;
}
function compareTypedArrays(self, that) {
  if (self.length !== that.length) {
    return false;
  }
  for (let i = 0;i < self.length; i++) {
    if (self[i] !== that[i]) {
      return false;
    }
  }
  return true;
}
function compareRecords(self, that) {
  const selfKeys = getAllObjectKeys(self);
  const thatKeys = getAllObjectKeys(that);
  if (selfKeys.size !== thatKeys.size) {
    return false;
  }
  for (const key of selfKeys) {
    if (!thatKeys.has(key) || !compareBoth(self[key], that[key])) {
      return false;
    }
  }
  return true;
}
function compareHashed(self, that, hashOf, equivalent) {
  const groups = new Map;
  let remaining = 0;
  for (const item of that) {
    const h = hashOf(item);
    const group = groups.get(h);
    if (group)
      group.push(item);
    else
      groups.set(h, [item]);
    remaining++;
  }
  outer:
    for (const item of self) {
      const group = groups.get(hashOf(item));
      if (group) {
        for (let i = 0;i < group.length; i++) {
          if (equivalent(item, group[i])) {
            group[i] = group[group.length - 1];
            group.pop();
            remaining--;
            continue outer;
          }
        }
      }
      return false;
    }
  return remaining === 0;
}
var entryHash = (entry) => hash(entry[0]);
var equalEntries = (self, that) => compareBoth(self[0], that[0]) && compareBoth(self[1], that[1]);
var sameGroup = () => 0;
function makeCompareMap(keyEquivalence, valueEquivalence) {
  return makeCompareSet((self, that) => keyEquivalence(self[0], that[0]) && valueEquivalence(self[1], that[1]));
}
function makeCompareSet(equivalence) {
  return function compareSets(self, that) {
    return compareHashed(self, that, sameGroup, equivalence);
  };
}
var isEqual = (u) => hasProperty(u, symbol2);

// node_modules/effect/dist/Redactable.js
var symbolRedactable = /* @__PURE__ */ Symbol.for("~effect/Redactable");
var isRedactable = (u) => hasProperty(u, symbolRedactable);
function redact(u) {
  if (isRedactable(u))
    return getRedacted(u);
  return u;
}
function getRedacted(redactable) {
  return redactable[symbolRedactable](globalThis[currentFiberTypeId]?.context ?? emptyContext);
}
var currentFiberTypeId = "~effect/Fiber/currentFiber";
var emptyMap = /* @__PURE__ */ new Map;
var emptyContext = {
  "~effect/Context": {},
  base: emptyMap,
  depth: 0,
  mapUnsafe: emptyMap,
  pipe() {
    return pipeArguments(this, arguments);
  }
};

// node_modules/effect/dist/Formatter.js
function format(input, options) {
  const space = options?.space ?? 0;
  const ancestors = new WeakSet;
  const gap = !space ? "" : typeof space === "number" ? " ".repeat(space) : space;
  const ind = (d) => gap.repeat(d);
  const wrap = (v, body) => {
    const ctor = v?.constructor;
    return ctor && ctor !== Object.prototype.constructor && ctor.name ? `${ctor.name}(${body})` : body;
  };
  const ownKeys = (o) => {
    try {
      return Reflect.ownKeys(o);
    } catch {
      return ["[ownKeys threw]"];
    }
  };
  function recur(v, d = 0) {
    try {
      return recurUnsafe(v, d);
    } catch {
      if (typeof v === "object" && v !== null || typeof v === "function")
        ancestors.delete(v);
      return "[inspection threw]";
    }
  }
  function recurUnsafe(v, d = 0) {
    if (typeof v === "string")
      return JSON.stringify(v);
    if (typeof v === "number" || v == null || typeof v === "boolean" || typeof v === "symbol")
      return String(v);
    if (typeof v === "bigint")
      return String(v) + "n";
    if (typeof v === "object" || typeof v === "function") {
      if (ancestors.has(v))
        return CIRCULAR;
      ancestors.add(v);
      let output;
      if (symbolRedactable in v) {
        output = recur(getRedacted(v), d);
      } else if (Array.isArray(v)) {
        output = !gap || v.length <= 1 ? `[${v.map((x) => recur(x, d)).join(",")}]` : `[
${ind(d + 1)}${v.map((x) => recur(x, d + 1)).join(`,
` + ind(d + 1))}
${ind(d)}]`;
      } else if (v instanceof Date) {
        output = formatDate(v);
      } else if (!options?.ignoreToString && hasProperty(v, "toString") && typeof v["toString"] === "function" && v["toString"] !== Object.prototype.toString && v["toString"] !== Array.prototype.toString) {
        const s = safeToString(v);
        output = v instanceof Error && v.cause !== undefined ? `${s} (cause: ${recur(v.cause, d)})` : s;
      } else if (Symbol.iterator in v) {
        output = `${v.constructor.name}(${recur(Array.from(v), d)})`;
      } else {
        const keys = ownKeys(v);
        if (!gap || keys.length <= 1) {
          const body = `{${keys.map((k) => `${formatPropertyKey(k)}:${recur(safeGet(v, k), d)}`).join(",")}}`;
          output = wrap(v, body);
        } else {
          const body = `{
${keys.map((k) => `${ind(d + 1)}${formatPropertyKey(k)}: ${recur(safeGet(v, k), d + 1)}`).join(`,
`)}
${ind(d)}}`;
          output = wrap(v, body);
        }
      }
      ancestors.delete(v);
      return output;
    }
    return String(v);
  }
  return recur(input, 0);
}
var CIRCULAR = "[Circular]";
function formatPropertyKey(name) {
  return typeof name === "string" ? JSON.stringify(name) : String(name);
}
function formatPath(path) {
  return path.map((key) => `[${formatPropertyKey(key)}]`).join("");
}
function formatDate(date) {
  try {
    return date.toISOString();
  } catch {
    return "Invalid Date";
  }
}
function safeToString(input) {
  try {
    const s = input.toString();
    return typeof s === "string" ? s : String(s);
  } catch {
    return "[toString threw]";
  }
}
function safeGet(input, key) {
  try {
    return input[key];
  } catch {
    return "[property access threw]";
  }
}
function formatJson(input, options) {
  const ancestors = [];
  const sources = new WeakMap;
  return JSON.stringify(input, function(key, value) {
    const original = Object.getOwnPropertyDescriptor(sources.get(this) ?? this, key)?.value;
    const redacted = hasProperty(original, symbolRedactable) ? redact(original) : redact(value);
    if (typeof redacted === "bigint") {
      return format(redacted);
    }
    if (typeof redacted !== "object" || redacted === null) {
      return redacted;
    }
    const current = redacted instanceof Error && !hasProperty(redacted, "toJSON") ? {
      ...redacted,
      name: redacted.name,
      message: redacted.message
    } : redacted;
    while (ancestors.length > 0 && ancestors[ancestors.length - 1] !== this) {
      ancestors.pop();
    }
    if (ancestors.includes(redacted)) {
      return;
    }
    ancestors.push(redacted);
    if (current !== redacted) {
      ancestors.push(current);
    }
    if (!hasGetter(current) || isJsonPrimitiveWrapper(current)) {
      return current;
    }
    const view = redactingView(current);
    sources.set(view, current);
    ancestors.push(view);
    return view;
  }, options?.space) ?? "null";
}
function hasGetter(object) {
  for (const key of Object.getOwnPropertyNames(object)) {
    if (Object.getOwnPropertyDescriptor(object, key)?.get !== undefined) {
      return true;
    }
  }
  return false;
}
function redactingView(object) {
  const view = Array.isArray(object) ? [] : {};
  const keys = Array.isArray(object) ? Array.from({
    length: object.length
  }, (_, i) => String(i)) : Object.keys(object);
  for (const key of keys) {
    Object.defineProperty(view, key, {
      enumerable: true,
      get: () => {
        const value = Reflect.get(object, key);
        return Object.getOwnPropertyDescriptor(object, key)?.get !== undefined ? redact(value) : value;
      }
    });
  }
  return view;
}
function isJsonPrimitiveWrapper(object) {
  for (const valueOf of [Number.prototype.valueOf, Boolean.prototype.valueOf, String.prototype.valueOf]) {
    try {
      Reflect.apply(valueOf, object, []);
      return true;
    } catch {}
  }
  return false;
}

// node_modules/effect/dist/Inspectable.js
var NodeInspectSymbol = /* @__PURE__ */ Symbol.for("nodejs.util.inspect.custom");
var toJson = (input) => {
  try {
    input = redact(input);
    if (hasProperty(input, "toJSON") && isFunction(input["toJSON"]) && input["toJSON"].length === 0) {
      return input.toJSON();
    } else if (Array.isArray(input)) {
      return input.map(toJson);
    }
    return input;
  } catch {
    return "[toJSON threw]";
  }
};
var toStringUnknown = (u, whitespace = 2) => {
  if (typeof u === "string") {
    return u;
  }
  try {
    return typeof u === "object" ? formatJson(u, {
      space: whitespace
    }) : format(u, {
      space: whitespace
    });
  } catch {
    return String(u);
  }
};
var BaseProto = {
  toJSON() {
    return toJson(this);
  },
  [NodeInspectSymbol]() {
    return this.toJSON();
  },
  toString() {
    return format(this.toJSON());
  }
};

// node_modules/effect/dist/internal/stackTraceLimit.js
var isStackTraceLimitWritable = () => {
  const desc = Object.getOwnPropertyDescriptor(Error, "stackTraceLimit");
  if (desc === undefined) {
    return Object.isExtensible(Error);
  }
  return Object.hasOwn(desc, "writable") ? desc.writable === true : desc.set !== undefined;
};
var canWriteStackTraceLimit = /* @__PURE__ */ isStackTraceLimitWritable();
var getStackTraceLimit = () => Error.stackTraceLimit;
var setStackTraceLimit = (value) => {
  if (canWriteStackTraceLimit) {
    Error.stackTraceLimit = value;
  }
};

// node_modules/effect/dist/Utils.js
class SingleShotGen {
  constructor(self) {
    this.value = self;
    this.done = false;
  }
  next(a) {
    if (this.done) {
      this.value = a;
      return this;
    }
    this.done = true;
    return {
      value: this.value,
      done: false
    };
  }
}
var pickInternalCall = () => {
  const InternalTypeId = "~effect/Utils/internal";
  const standard = {
    [InternalTypeId]: (body) => {
      return body();
    }
  };
  const forced = {
    [InternalTypeId]: (body) => {
      try {
        return body();
      } finally {}
    }
  };
  const limit = getStackTraceLimit();
  if (limit === 0)
    return forced[InternalTypeId];
  setStackTraceLimit(2);
  const error = standard[InternalTypeId](() => new Error);
  setStackTraceLimit(limit);
  return error.stack?.includes(InternalTypeId) === true ? standard[InternalTypeId] : forced[InternalTypeId];
};
var internalCall = /* @__PURE__ */ pickInternalCall();

// node_modules/effect/dist/internal/record.js
function assignProperty(self, key, value) {
  if (key === "__proto__") {
    Object.defineProperty(self, key, {
      value,
      writable: true,
      enumerable: true,
      configurable: true
    });
  } else {
    self[key] = value;
  }
}
function assignProperties(self, source) {
  if (!Object.hasOwn(source, "__proto__")) {
    Object.assign(self, source);
    return;
  }
  for (const key of Reflect.ownKeys(source)) {
    if (Object.prototype.propertyIsEnumerable.call(source, key)) {
      assignProperty(self, key, source[key]);
    }
  }
}

// node_modules/effect/dist/internal/core.js
var EffectTypeId = `~effect/Effect`;
var ExitTypeId = `~effect/Exit`;
var effectVariance = {
  _A: identity,
  _E: identity,
  _R: identity
};
var identifier = `${EffectTypeId}/identifier`;
var args = `${EffectTypeId}/args`;
var evaluate = `${EffectTypeId}/evaluate`;
var contA = `${EffectTypeId}/successCont`;
var contE = `${EffectTypeId}/failureCont`;
var contAll = `${EffectTypeId}/ensureCont`;
var Yield = /* @__PURE__ */ Symbol.for("effect/Effect/Yield");
var PipeInspectableProto = {
  pipe() {
    return pipeArguments(this, arguments);
  },
  toJSON() {
    return {
      ...this
    };
  },
  toString() {
    return format(this.toJSON(), {
      ignoreToString: true,
      space: 2
    });
  },
  [NodeInspectSymbol]() {
    return this.toJSON();
  }
};
var StructuralProto = {
  [symbol]() {
    return structureKeys(this, Object.keys(this));
  },
  [symbol2](that) {
    const selfKeys = Object.keys(this);
    const thatKeys = Object.keys(that);
    if (selfKeys.length !== thatKeys.length)
      return false;
    for (let i = 0;i < selfKeys.length; i++) {
      if (selfKeys[i] !== thatKeys[i] || !equals(this[selfKeys[i]], that[selfKeys[i]])) {
        return false;
      }
    }
    return true;
  }
};
var EffectProto = {
  [EffectTypeId]: effectVariance,
  ...PipeInspectableProto,
  [Symbol.iterator]() {
    return new SingleShotGen(this);
  },
  toJSON() {
    return {
      _id: "Effect",
      op: this[identifier],
      ...args in this ? {
        args: this[args]
      } : undefined
    };
  }
};
var isEffect = (u) => hasProperty(u, EffectTypeId);
var isExit = (u) => hasProperty(u, ExitTypeId);
var CauseTypeId = "~effect/Cause";
var CauseReasonTypeId = "~effect/Cause/Reason";
var isCause = (self) => hasProperty(self, CauseTypeId);
class CauseImpl {
  constructor(failures) {
    this[CauseTypeId] = CauseTypeId;
    this.reasons = failures;
  }
  pipe() {
    return pipeArguments(this, arguments);
  }
  toJSON() {
    return {
      _id: "Cause",
      reasons: this.reasons.map((f) => f.toJSON())
    };
  }
  toString() {
    return `Cause(${format(this.reasons)})`;
  }
  [NodeInspectSymbol]() {
    return this.toJSON();
  }
  [symbol2](that) {
    return isCause(that) && this.reasons.length === that.reasons.length && this.reasons.every((e, i) => equals(e, that.reasons[i]));
  }
  [symbol]() {
    return array(this.reasons);
  }
}
var annotationsMap = /* @__PURE__ */ new WeakMap;

class ReasonBase {
  [CauseReasonTypeId];
  annotations;
  _tag;
  constructor(_tag, annotations, originalError) {
    this[CauseReasonTypeId] = CauseReasonTypeId;
    this._tag = _tag;
    if (annotations !== constEmptyAnnotations && typeof originalError === "object" && originalError !== null && annotations.size > 0) {
      const prevAnnotations = annotationsMap.get(originalError);
      if (prevAnnotations) {
        annotations = new Map([...prevAnnotations, ...annotations]);
      }
      annotationsMap.set(originalError, annotations);
    }
    this.annotations = annotations;
  }
  annotate(annotations, options) {
    if (annotations.mapUnsafe.size === 0)
      return this;
    const newAnnotations = new Map(this.annotations);
    annotations.mapUnsafe.forEach((value, key) => {
      if (options?.overwrite !== true && newAnnotations.has(key))
        return;
      newAnnotations.set(key, value);
    });
    if (options?.overwrite !== true && newAnnotations.size === this.annotations.size)
      return this;
    const self = Object.assign(Object.create(Object.getPrototypeOf(this)), this);
    self.annotations = newAnnotations;
    return self;
  }
  pipe() {
    return pipeArguments(this, arguments);
  }
  toString() {
    return format(this);
  }
  [NodeInspectSymbol]() {
    return this.toString();
  }
}
var constEmptyAnnotations = /* @__PURE__ */ new Map;

class Fail extends ReasonBase {
  constructor(error, annotations = constEmptyAnnotations) {
    super("Fail", annotations, error);
    this.error = error;
  }
  toString() {
    return `Fail(${format(this.error)})`;
  }
  toJSON() {
    return {
      _tag: "Fail",
      error: this.error
    };
  }
  [symbol2](that) {
    return isFailReason(that) && equals(this.error, that.error) && equals(this.annotations, that.annotations);
  }
  [symbol]() {
    return combine(string(this._tag))(combine(hash(this.error))(hash(this.annotations)));
  }
}
var causeFromReasons = (reasons) => new CauseImpl(reasons);
var dedupeReasons = (self, that) => {
  const buckets = new Map;
  const out = [];
  for (const reason of self.concat(that)) {
    const hash2 = hash(reason);
    const bucket = buckets.get(hash2);
    if (bucket === undefined) {
      buckets.set(hash2, [reason]);
    } else if (bucket.some((previous) => equals(previous, reason))) {
      continue;
    } else {
      bucket.push(reason);
    }
    out.push(reason);
  }
  return out;
};
var causeCombine = /* @__PURE__ */ dual(2, (self, that) => {
  if (self.reasons.length === 0) {
    return that;
  } else if (that.reasons.length === 0) {
    return self;
  }
  const newCause = new CauseImpl(dedupeReasons(self.reasons, that.reasons));
  return equals(self, newCause) ? self : newCause;
});
var causeAddInterrupts = (self, interrupts) => {
  const reasons = self.reasons.slice();
  for (const reason of interrupts.reasons) {
    if (isInterruptReason(reason) && !reasons.some((r) => isInterruptReason(r) && r.fiberId === reason.fiberId && r.annotations === reason.annotations)) {
      reasons.push(reason);
    }
  }
  return reasons.length === self.reasons.length ? self : new CauseImpl(reasons);
};
var causeEmpty = /* @__PURE__ */ new CauseImpl([]);
var causeFail = (error) => new CauseImpl([new Fail(error)]);

class Die extends ReasonBase {
  constructor(defect, annotations = constEmptyAnnotations) {
    super("Die", annotations, defect);
    this.defect = defect;
  }
  toString() {
    return `Die(${format(this.defect)})`;
  }
  toJSON() {
    return {
      _tag: "Die",
      defect: this.defect
    };
  }
  [symbol2](that) {
    return isDieReason(that) && equals(this.defect, that.defect) && equals(this.annotations, that.annotations);
  }
  [symbol]() {
    return combine(string(this._tag))(combine(hash(this.defect))(hash(this.annotations)));
  }
}
var causeDie = (defect) => new CauseImpl([new Die(defect)]);
var causeAnnotate = /* @__PURE__ */ dual((args) => isCause(args[0]), (self, annotations, options) => {
  if (annotations.mapUnsafe.size === 0)
    return self;
  return new CauseImpl(self.reasons.map((f) => f.annotate(annotations, options)));
});
var isFailReason = (self) => self._tag === "Fail";
var isDieReason = (self) => self._tag === "Die";
var isInterruptReason = (self) => self._tag === "Interrupt";
function defaultEvaluate(_fiber) {
  return exitDie(`Effect.evaluate: Not implemented`);
}
var makePrimitiveProto = (options) => ({
  ...EffectProto,
  [identifier]: options.op,
  [evaluate]: options[evaluate] ?? defaultEvaluate,
  [contA]: options[contA],
  [contE]: options[contE],
  [contAll]: options[contAll]
});
var makePrimitive = (options) => {
  const Proto = makePrimitiveProto(options);
  const PrimitiveImpl = function(value) {
    this[args] = value;
  };
  PrimitiveImpl.prototype = Proto;
  return function(value) {
    return new PrimitiveImpl(value);
  };
};
var makeExit = (options) => {
  const Proto = {
    [ExitTypeId]: ExitTypeId,
    _tag: options.op,
    get [options.prop]() {
      return this[args];
    },
    ...makePrimitiveProto(options),
    toString() {
      return `${options.op}(${format(this[args])})`;
    },
    toJSON() {
      return {
        _id: "Exit",
        _tag: options.op,
        [options.prop]: this[args]
      };
    },
    [symbol2](that) {
      return isExit(that) && that._tag === this._tag && equals(this[args], that[args]);
    },
    [symbol]() {
      return combine(string(options.op), hash(this[args]));
    }
  };
  const ExitPrimitive = function(value) {
    this[args] = value;
  };
  ExitPrimitive.prototype = Proto;
  return function(value) {
    return new ExitPrimitive(value);
  };
};
var exitSucceed = /* @__PURE__ */ makeExit({
  op: "Success",
  prop: "value",
  [evaluate](fiber) {
    const cont = fiber.getCont(contA);
    return cont ? cont[contA](this[args], fiber, this) : fiber.yieldWith(this);
  }
});
var StackTraceKey = {
  key: "effect/Cause/StackTrace"
};
var InterruptorStackTrace = {
  key: "effect/Cause/InterruptorStackTrace"
};
var exitFailCause = /* @__PURE__ */ makeExit({
  op: "Failure",
  prop: "cause",
  [evaluate](fiber) {
    let cause = this[args];
    let annotated = false;
    if (fiber.cache.stackFrame) {
      cause = causeAnnotate(cause, {
        mapUnsafe: new Map([[StackTraceKey.key, fiber.cache.stackFrame]])
      });
      annotated = true;
    }
    let cont = fiber.getCont(contE);
    const interruptedCause = fiber._interruptedCause;
    if (interruptedCause && fiber.interruptible) {
      let skippedHandler = false;
      while (cont && fiber.interruptible) {
        skippedHandler ||= identifier in cont;
        cont = fiber.getCont(contE);
      }
      if (skippedHandler) {
        cause = causeFromReasons(cause.reasons.filter((reason) => reason._tag !== "Fail"));
      }
      cause = causeAddInterrupts(cause, interruptedCause);
      annotated = true;
    }
    return cont ? cont[contE](cause, fiber, annotated ? undefined : this) : fiber.yieldWith(annotated ? exitFailCause(cause) : this);
  }
});
var exitFail = (e) => exitFailCause(causeFail(e));
var exitDie = (defect) => exitFailCause(causeDie(defect));
var withFiber = /* @__PURE__ */ makePrimitive({
  op: "WithFiber",
  [evaluate](fiber) {
    return this[args](fiber);
  }
});
var withFiberSucceed = /* @__PURE__ */ makePrimitive({
  op: "WithFiberSucceed",
  [evaluate](fiber) {
    const value = this[args](fiber);
    const cont = fiber.getCont(contA);
    return cont ? cont[contA](value, fiber) : fiber.yieldWith(exitSucceed(value));
  }
});
var YieldableError = /* @__PURE__ */ function() {

  class YieldableError extends globalThis.Error {
  }
  const proto = /* @__PURE__ */ makePrimitiveProto({
    op: "YieldableError",
    [evaluate]() {
      return exitFail(this);
    }
  });
  delete proto.toString;
  Object.assign(YieldableError.prototype, proto);
  return YieldableError;
}();
var Error2 = /* @__PURE__ */ function() {
  const plainArgsSymbol = /* @__PURE__ */ Symbol.for("effect/Data/Error/plainArgs");
  return class Base extends YieldableError {
    constructor(args) {
      super(args?.message, args?.cause ? {
        cause: args.cause
      } : undefined);
      if (args) {
        assignProperties(this, args);
        Object.defineProperty(this, plainArgsSymbol, {
          value: args,
          enumerable: false
        });
      }
    }
    toJSON() {
      return {
        ...this[plainArgsSymbol],
        ...this
      };
    }
  };
}();
var TaggedError = (tag) => {

  class Base extends Error2 {
    _tag = tag;
  }
  Base.prototype.name = tag;
  return Base;
};
var DoneTypeId = "~effect/Cause/Done";
var isDone = (u) => hasProperty(u, DoneTypeId);
var DoneVoid = {
  [DoneTypeId]: DoneTypeId,
  _tag: "Done",
  value: undefined
};
var Done = (value) => {
  if (value === undefined)
    return DoneVoid;
  return {
    [DoneTypeId]: DoneTypeId,
    _tag: "Done",
    value
  };
};
var doneVoid = /* @__PURE__ */ exitFail(DoneVoid);
var done = (value) => {
  if (value === undefined)
    return doneVoid;
  return exitFail(Done(value));
};

// node_modules/effect/dist/Effectable.js
var Prototype2 = (options) => makePrimitiveProto({
  op: options.label,
  [evaluate]: options.evaluate
});

// node_modules/effect/dist/Equivalence.js
var make = (isEquivalent) => (self, that) => self === that || isEquivalent(self, that);
var isStrictEquivalent = (x, y) => x === y;
var strictEqual = () => isStrictEquivalent;
function Array_(item) {
  return make((self, that) => {
    if (self.length !== that.length)
      return false;
    for (let i = 0;i < self.length; i++) {
      if (!item(self[i], that[i]))
        return false;
    }
    return true;
  });
}

// node_modules/effect/dist/internal/option.js
var TypeId = "~effect/Option";
var CommonProto = {
  [TypeId]: {
    _A: (_) => _
  },
  ...PipeInspectableProto,
  [Symbol.iterator]() {
    return new SingleShotGen(this);
  }
};
var SomeProto = /* @__PURE__ */ Object.defineProperty(/* @__PURE__ */ Object.assign(/* @__PURE__ */ Object.create(CommonProto), {
  _tag: "Some",
  _op: "Some",
  [symbol2](that) {
    return isOption(that) && isSome(that) && equals(this.value, that.value);
  },
  [symbol]() {
    return combine(hash(this._tag))(hash(this.value));
  },
  toString() {
    return `some(${format(this.value)})`;
  },
  toJSON() {
    return {
      _id: "Option",
      _tag: this._tag,
      value: toJson(this.value)
    };
  }
}), "valueOrUndefined", {
  get() {
    return this.value;
  }
});
var NoneHash = /* @__PURE__ */ hash("None");
var NoneProto = /* @__PURE__ */ Object.assign(/* @__PURE__ */ Object.create(CommonProto), {
  _tag: "None",
  _op: "None",
  valueOrUndefined: undefined,
  [symbol2](that) {
    return isOption(that) && isNone(that);
  },
  [symbol]() {
    return NoneHash;
  },
  toString() {
    return `none()`;
  },
  toJSON() {
    return {
      _id: "Option",
      _tag: this._tag
    };
  }
});
var isOption = (input) => hasProperty(input, TypeId);
var isNone = (fa) => fa._tag === "None";
var isSome = (fa) => fa._tag === "Some";
var none = /* @__PURE__ */ Object.create(NoneProto);
var SomeImpl = function(value) {
  this.value = value;
};
SomeImpl.prototype = SomeProto;
var some = (value) => new SomeImpl(value);

// node_modules/effect/dist/internal/result.js
var TypeId2 = "~effect/Result";
var CommonProto2 = {
  [TypeId2]: {
    _A: (_) => _,
    _E: (_) => _
  },
  ...PipeInspectableProto,
  [Symbol.iterator]() {
    return new SingleShotGen(this);
  }
};
var SuccessProto = /* @__PURE__ */ Object.assign(/* @__PURE__ */ Object.create(CommonProto2), {
  _tag: "Success",
  _op: "Success",
  [symbol2](that) {
    return isResult(that) && isSuccess(that) && equals(this.success, that.success);
  },
  [symbol]() {
    return combine(hash(this._tag))(hash(this.success));
  },
  toString() {
    return `success(${format(this.success)})`;
  },
  toJSON() {
    return {
      _id: "Result",
      _tag: this._tag,
      value: toJson(this.success)
    };
  }
});
var FailureProto = /* @__PURE__ */ Object.assign(/* @__PURE__ */ Object.create(CommonProto2), {
  _tag: "Failure",
  _op: "Failure",
  [symbol2](that) {
    return isResult(that) && isFailure(that) && equals(this.failure, that.failure);
  },
  [symbol]() {
    return combine(hash(this._tag))(hash(this.failure));
  },
  toString() {
    return `failure(${format(this.failure)})`;
  },
  toJSON() {
    return {
      _id: "Result",
      _tag: this._tag,
      failure: toJson(this.failure)
    };
  }
});
var isResult = (input) => hasProperty(input, TypeId2);
var isFailure = (result) => result._tag === "Failure";
var isSuccess = (result) => result._tag === "Success";
var FailureImpl = function(failure) {
  this.failure = failure;
};
FailureImpl.prototype = FailureProto;
var fail = (failure) => new FailureImpl(failure);
var SuccessImpl = function(success) {
  this.success = success;
};
SuccessImpl.prototype = SuccessProto;
var succeed = (success) => new SuccessImpl(success);

// node_modules/effect/dist/Order.js
function make2(compare) {
  return (self, that) => self === that ? 0 : compare(self, that);
}
var Number2 = /* @__PURE__ */ make2((self, that) => {
  if (globalThis.Number.isNaN(self) && globalThis.Number.isNaN(that))
    return 0;
  if (globalThis.Number.isNaN(self))
    return -1;
  if (globalThis.Number.isNaN(that))
    return 1;
  return self < that ? -1 : 1;
});
var mapInput = /* @__PURE__ */ dual(2, (self, f) => make2((b1, b2) => self(f(b1), f(b2))));
var isLessThan = (O) => dual(2, (self, that) => O(self, that) === -1);
var isGreaterThan = (O) => dual(2, (self, that) => O(self, that) === 1);
var isLessThanOrEqualTo = (O) => dual(2, (self, that) => O(self, that) !== 1);
var isGreaterThanOrEqualTo = (O) => dual(2, (self, that) => O(self, that) !== -1);

// node_modules/effect/dist/Option.js
var none2 = () => none;
var some2 = some;
var isNone2 = isNone;
var isSome2 = isSome;
var match = /* @__PURE__ */ dual(2, (self, {
  onNone,
  onSome
}) => isNone2(self) ? onNone() : onSome(self.value));
var liftThrowable = (f) => (...a) => {
  try {
    return some2(f(...a));
  } catch {
    return none2();
  }
};
var filter = /* @__PURE__ */ dual(2, (self, predicate) => isNone2(self) ? none2() : predicate(self.value) ? some2(self.value) : none2());

// node_modules/effect/dist/Context.js
var ServiceTypeId = "~effect/Context/Service";
var Service = function() {
  function KeyClass() {}
  const self = KeyClass;
  Object.setPrototypeOf(self, ServiceProto);
  const init = (key, options) => {
    self.key = key;
    if (options?.defaultValue) {
      self[ReferenceTypeId] = ReferenceTypeId;
      self.defaultValue = options.defaultValue;
    }
    if (options?.make) {
      self.make = options.make;
    }
    if (options?.fiberCached) {
      cacheKeys.add(key);
    }
    return self;
  };
  return arguments.length > 0 ? init(arguments[0], arguments[1]) : init;
};
var ServiceProto = {
  [ServiceTypeId]: ServiceTypeId,
  .../* @__PURE__ */ Prototype2({
    label: "Service",
    evaluate(fiber) {
      return exitSucceed(get(fiber.context, this));
    }
  }),
  toJSON() {
    return {
      _id: "Service",
      key: this.key
    };
  },
  of(self) {
    return self;
  },
  context(self) {
    return make3(this, self);
  },
  use(f) {
    return withFiber((fiber) => f(get(fiber.context, this)));
  },
  useSync(f) {
    return withFiber((fiber) => exitSucceed(f(get(fiber.context, this))));
  }
};
var cacheKeys = /* @__PURE__ */ new Set;
var ReferenceTypeId = "~effect/Context/Reference";
var TypeId3 = "~effect/Context";
var FlattenAfterBaseHits = 8;
var makeImpl = (cacheRoot, base, overlay, depth, maxDepth) => {
  const self = Object.create(Proto);
  self.cacheRoot = cacheRoot ?? self;
  self.base = base;
  self.overlay = overlay;
  self.depth = depth;
  self._flat = undefined;
  self.baseHits = 0;
  self.maxDepth = maxDepth;
  return self;
};
var applyOverlays = (map, overlay) => {
  if (!overlay)
    return;
  applyOverlays(map, overlay.parent);
  map.set(overlay.key, overlay.value);
};
var flatten = (self) => {
  if (self._flat)
    return self._flat;
  if (!self.overlay)
    return self._flat = self.base;
  const map = new Map(self.base);
  applyOverlays(map, self.overlay);
  return self._flat = map;
};
var withFlat = (self, f) => {
  const map = new Map(self.mapUnsafe);
  f(map);
  return makeImpl(undefined, map, undefined, 0, self.maxDepth);
};
var notFound = /* @__PURE__ */ Symbol();
var lookup = (self, key) => {
  const impl = self;
  for (let overlay = impl.overlay;overlay; overlay = overlay.parent) {
    if (overlay.key === key)
      return overlay.value;
  }
  const value = impl.base.get(key);
  if (value === undefined && !impl.base.has(key))
    return notFound;
  if (impl.overlay && ++impl.baseHits >= impl.base.size && impl.baseHits >= FlattenAfterBaseHits) {
    impl.base = flatten(impl);
    impl.overlay = undefined;
    impl.depth = 0;
  }
  return value;
};
var makeUnsafe = (mapUnsafe, options) => {
  const maxDepth = options?.maxDepth;
  return makeImpl(undefined, mapUnsafe, undefined, 0, Number.isInteger(maxDepth) && maxDepth >= 0 ? maxDepth : 8);
};
var Proto = {
  get mapUnsafe() {
    return flatten(this);
  },
  ...PipeInspectableProto,
  [TypeId3]: {
    _Services: (_) => _
  },
  toJSON() {
    return {
      _id: "Context",
      services: Array.from(this.mapUnsafe).map(([key, value]) => ({
        key,
        value
      }))
    };
  },
  [symbol2](that) {
    if (!isContext(that))
      return false;
    const self = this.mapUnsafe;
    const other = that.mapUnsafe;
    if (self.size !== other.size)
      return false;
    for (const [key, value] of self) {
      if (!other.has(key) || !equals(value, other.get(key)))
        return false;
    }
    return true;
  },
  [symbol]() {
    return number(this.mapUnsafe.size);
  }
};
var hasSameCache = (self, that) => self.cacheRoot === that.cacheRoot;
var isContext = (u) => hasProperty(u, TypeId3);
var isReference = (u) => !!u[ReferenceTypeId];
var empty = () => emptyContext2;
var emptyContext2 = /* @__PURE__ */ makeUnsafe(/* @__PURE__ */ new Map);
var make3 = (key, service) => makeUnsafe(new Map([[key.key, service]]));
var add = /* @__PURE__ */ dual(3, (self, key, service) => addUnsafe(self, key.key, service));
var addUnsafe = (self, key, service) => {
  const impl = self;
  const cacheRoot = cacheKeys.has(key) ? undefined : impl.cacheRoot;
  if (impl.depth >= impl.maxDepth) {
    const map = new Map(impl._flat ?? impl.base);
    if (!impl._flat)
      applyOverlays(map, impl.overlay);
    map.set(key, service);
    return makeImpl(cacheRoot, map, undefined, 0, impl.maxDepth);
  }
  return makeImpl(cacheRoot, impl.base, {
    key,
    value: service,
    parent: impl.overlay
  }, impl.depth + 1, impl.maxDepth);
};
var getOrUndefinedUnsafe = (self, key) => {
  const value = lookup(self, key);
  return value === notFound ? undefined : value;
};
var getUnsafe = /* @__PURE__ */ dual(2, (self, service) => {
  const value = lookup(self, service.key);
  if (value === notFound) {
    if (isReference(service))
      return getDefaultValue(service);
    throw serviceNotFoundError(service);
  }
  return value;
});
var get = getUnsafe;
var defaultValueCacheKey = "~effect/Context/defaultValue";
var getDefaultValue = (ref) => {
  if (defaultValueCacheKey in ref) {
    return ref[defaultValueCacheKey];
  }
  return ref[defaultValueCacheKey] = ref.defaultValue();
};
var serviceNotFoundError = (service) => {
  const error = new Error(`Service not found${service.key ? `: ${String(service.key)}` : ""}`);
  if (error.stack) {
    const lines = error.stack.split(`
`);
    lines.splice(1, 3);
    error.stack = lines.join(`
`);
  }
  return error;
};
var merge = /* @__PURE__ */ dual(2, (self, that) => {
  if (self.mapUnsafe.size === 0)
    return that;
  if (that.mapUnsafe.size === 0)
    return self;
  return withFlat(self, (map) => that.mapUnsafe.forEach((value, key) => map.set(key, value)));
});
var Reference = Service;

// node_modules/effect/dist/internal/array.js
var isArrayNonEmpty = (self) => self.length > 0;

// node_modules/effect/dist/Result.js
var succeed2 = succeed;
var fail2 = fail;
var isFailure2 = isFailure;
var isSuccess2 = isSuccess;
var map = /* @__PURE__ */ dual(2, (self, f) => isSuccess2(self) ? succeed2(f(self.success)) : self);
var match2 = /* @__PURE__ */ dual(2, (self, {
  onFailure,
  onSuccess
}) => isFailure2(self) ? onFailure(self.failure) : onSuccess(self.success));

// node_modules/effect/dist/Array.js
var Array2 = globalThis.Array;
var append = /* @__PURE__ */ dual(2, (self, last) => [...self, last]);
var isArray = Array2.isArray;
var isArrayNonEmpty2 = isArrayNonEmpty;
var isReadonlyArrayNonEmpty = isArrayNonEmpty;
var empty2 = () => [];
var map2 = /* @__PURE__ */ dual(2, (self, f) => self.map(f));

// node_modules/effect/dist/Duration.js
var TypeId4 = "~effect/Duration";
var bigint0 = /* @__PURE__ */ BigInt(0);
var bigint1 = /* @__PURE__ */ BigInt(1);
var bigint2 = /* @__PURE__ */ BigInt(2);
var bigint10 = /* @__PURE__ */ BigInt(10);
var bigint1e3 = /* @__PURE__ */ BigInt(1000);
var bigint1e6 = /* @__PURE__ */ BigInt(1e6);
var bigint1e9 = /* @__PURE__ */ BigInt(1e9);
var bigintNanosPerMinute = /* @__PURE__ */ BigInt(60000000000);
var bigintNanosPerHour = /* @__PURE__ */ BigInt(3600000000000);
var bigintNanosPerDay = /* @__PURE__ */ BigInt(86400000000000);
var bigintNanosPerWeek = /* @__PURE__ */ BigInt(604800000000000);
var roundTiesAwayFromZero = (input) => BigInt(Math.sign(input) * Math.round(Math.abs(input)));
var roundMillisToNanos = (millis) => Number.isInteger(millis) ? BigInt(millis) * bigint1e6 : roundTiesAwayFromZero(millis * 1e6);
var fromNanosNumber = (nanos) => make4(Number.isFinite(nanos) ? roundTiesAwayFromZero(nanos) : nanos);
var nanosToUnit = (nanos, divisor) => {
  const value = Number(nanos);
  if (Number.isFinite(value))
    return value / divisor;
  const scale = BigInt(divisor);
  return Number(nanos / scale) + Number(nanos % scale) / divisor;
};
var parseNanos = (input, scale) => {
  const decimalIndex = input.indexOf(".");
  if (decimalIndex === -1)
    return BigInt(input) * scale;
  const isNegative = input[0] === "-";
  const fractional = input.slice(decimalIndex + 1);
  const fractionalScale = bigint10 ** BigInt(fractional.length);
  const scaled = (BigInt(input.slice(isNegative ? 1 : 0, decimalIndex)) * fractionalScale + BigInt(fractional)) * scale;
  return divideTiesAwayFromZero(isNegative ? -scaled : scaled, fractionalScale);
};
var divideTiesAwayFromZero = (numerator, denominator) => {
  const absolute = numerator < bigint0 ? -numerator : numerator;
  const rounded = absolute / denominator + (absolute % denominator * bigint2 >= denominator ? bigint1 : bigint0);
  return numerator < bigint0 ? -rounded : rounded;
};
var fromMillisString = (input, scale) => {
  const millis = Number(input) * scale;
  if (!Number.isFinite(millis))
    return make4(millis);
  const nanos = parseNanos(input, BigInt(scale) * bigint1e6);
  return make4(Number.isInteger(millis) && BigInt(millis) * bigint1e6 === nanos ? millis : nanos);
};
var DURATION_REGEXP = /^(-?\d+(?:\.\d+)?)\s+(nanos?|micros?|millis?|seconds?|minutes?|hours?|days?|weeks?)$/;
var fromInputUnsafe = (input) => {
  switch (typeof input) {
    case "number":
      return millis(input);
    case "bigint":
      return nanos(input);
    case "string": {
      if (input === "Infinity") {
        return infinity;
      }
      if (input === "-Infinity") {
        return negativeInfinity;
      }
      const match = DURATION_REGEXP.exec(input);
      if (!match)
        break;
      const [_, valueStr, unit] = match;
      if (unit === "nano" || unit === "nanos") {
        return nanos(parseNanos(valueStr, bigint1));
      }
      if (unit === "micro" || unit === "micros") {
        return nanos(parseNanos(valueStr, bigint1e3));
      }
      switch (unit) {
        case "milli":
        case "millis":
          return fromMillisString(valueStr, 1);
        case "second":
        case "seconds":
          return fromMillisString(valueStr, 1000);
        case "minute":
        case "minutes":
          return fromMillisString(valueStr, 60000);
        case "hour":
        case "hours":
          return fromMillisString(valueStr, 3600000);
        case "day":
        case "days":
          return fromMillisString(valueStr, 86400000);
        case "week":
        case "weeks":
          return fromMillisString(valueStr, 604800000);
      }
      break;
    }
    case "object": {
      if (input === null)
        break;
      if (TypeId4 in input)
        return input;
      if (Array.isArray(input)) {
        if (input.length !== 2 || !input.every(isNumber)) {
          return invalid(input);
        }
        if (Number.isNaN(input[0]) || Number.isNaN(input[1])) {
          return zero;
        }
        if (input[0] === -Infinity || input[1] === -Infinity) {
          return negativeInfinity;
        }
        if (input[0] === Infinity || input[1] === Infinity) {
          return infinity;
        }
        const nanos = input[0] * 1e9 + input[1];
        return Number.isFinite(nanos) && Number.isInteger(input[0]) && Number.isInteger(input[1]) ? make4(BigInt(input[0]) * bigint1e9 + BigInt(input[1])) : fromNanosNumber(nanos);
      }
      const obj = input;
      let millis = 0;
      if (obj.weeks)
        millis += obj.weeks * 604800000;
      if (obj.days)
        millis += obj.days * 86400000;
      if (obj.hours)
        millis += obj.hours * 3600000;
      if (obj.minutes)
        millis += obj.minutes * 60000;
      if (obj.seconds)
        millis += obj.seconds * 1000;
      if (obj.milliseconds)
        millis += obj.milliseconds;
      if (!obj.microseconds && !obj.nanoseconds) {
        if (!Number.isFinite(millis))
          return make4(millis);
        const exact = sumObjectNanos(obj);
        return exact === undefined || BigInt(millis) * bigint1e6 === exact ? make4(millis) : make4(exact);
      }
      const nanos = millis * 1e6 + (obj.microseconds ?? 0) * 1000 + (obj.nanoseconds ?? 0);
      const exact = Number.isFinite(nanos) ? sumObjectNanos(obj) : undefined;
      return exact === undefined ? fromNanosNumber(nanos) : make4(exact);
    }
  }
  return invalid(input);
};
var isIntegerOrUnset = (n) => !n || Number.isInteger(n);
var sumObjectNanos = (obj) => {
  if (!isIntegerOrUnset(obj.weeks) || !isIntegerOrUnset(obj.days) || !isIntegerOrUnset(obj.hours) || !isIntegerOrUnset(obj.minutes) || !isIntegerOrUnset(obj.seconds) || !isIntegerOrUnset(obj.milliseconds) || !isIntegerOrUnset(obj.microseconds) || !isIntegerOrUnset(obj.nanoseconds))
    return;
  let nanos = bigint0;
  if (obj.weeks)
    nanos += BigInt(obj.weeks) * bigintNanosPerWeek;
  if (obj.days)
    nanos += BigInt(obj.days) * bigintNanosPerDay;
  if (obj.hours)
    nanos += BigInt(obj.hours) * bigintNanosPerHour;
  if (obj.minutes)
    nanos += BigInt(obj.minutes) * bigintNanosPerMinute;
  if (obj.seconds)
    nanos += BigInt(obj.seconds) * bigint1e9;
  if (obj.milliseconds)
    nanos += BigInt(obj.milliseconds) * bigint1e6;
  if (obj.microseconds)
    nanos += BigInt(obj.microseconds) * bigint1e3;
  if (obj.nanoseconds)
    nanos += BigInt(obj.nanoseconds);
  return nanos;
};
var invalid = (input) => {
  throw new Error(`Invalid Input: ${input}`);
};
var zeroDurationValue = {
  _tag: "Millis",
  millis: 0
};
var infinityDurationValue = {
  _tag: "Infinity"
};
var negativeInfinityDurationValue = {
  _tag: "NegativeInfinity"
};
var DurationProto = {
  [TypeId4]: TypeId4,
  [symbol]() {
    switch (this.value._tag) {
      case "Millis":
        return hash(roundMillisToNanos(this.value.millis));
      case "Nanos":
        return hash(this.value.nanos);
      default:
        return structure(this.value);
    }
  },
  [symbol2](that) {
    return isDuration(that) && equals2(this, that);
  },
  toString() {
    switch (this.value._tag) {
      case "Infinity":
        return "Infinity";
      case "NegativeInfinity":
        return "-Infinity";
      case "Nanos":
        return `${this.value.nanos} nanos`;
      case "Millis":
        return `${this.value.millis} millis`;
    }
  },
  toJSON() {
    switch (this.value._tag) {
      case "Millis":
        return {
          _id: "Duration",
          _tag: "Millis",
          millis: this.value.millis
        };
      case "Nanos":
        return {
          _id: "Duration",
          _tag: "Nanos",
          nanos: String(this.value.nanos)
        };
      case "Infinity":
        return {
          _id: "Duration",
          _tag: "Infinity"
        };
      case "NegativeInfinity":
        return {
          _id: "Duration",
          _tag: "NegativeInfinity"
        };
    }
  },
  [NodeInspectSymbol]() {
    return this.toJSON();
  },
  pipe() {
    return pipeArguments(this, arguments);
  }
};
var make4 = (input) => {
  const duration = Object.create(DurationProto);
  if (typeof input === "number") {
    if (isNaN(input) || input === 0 || Object.is(input, -0)) {
      duration.value = zeroDurationValue;
    } else if (!Number.isFinite(input)) {
      duration.value = input > 0 ? infinityDurationValue : negativeInfinityDurationValue;
    } else if (!Number.isInteger(input)) {
      duration.value = {
        _tag: "Nanos",
        nanos: roundMillisToNanos(input)
      };
    } else {
      duration.value = {
        _tag: "Millis",
        millis: input
      };
    }
  } else if (input === bigint0) {
    duration.value = zeroDurationValue;
  } else {
    duration.value = {
      _tag: "Nanos",
      nanos: input
    };
  }
  return duration;
};
var isDuration = (u) => hasProperty(u, TypeId4);
var zero = /* @__PURE__ */ make4(0);
var infinity = /* @__PURE__ */ make4(Infinity);
var negativeInfinity = /* @__PURE__ */ make4(-Infinity);
var nanos = (nanos) => make4(nanos);
var millis = (millis) => make4(millis);
var toMillis = (self) => match3(fromInputUnsafe(self), {
  onMillis: identity,
  onNanos: (nanos) => nanosToUnit(nanos, 1e6),
  onInfinity: () => Infinity,
  onNegativeInfinity: () => -Infinity
});
var toNanosUnsafe = (input) => {
  const self = fromInputUnsafe(input);
  switch (self.value._tag) {
    case "Infinity":
    case "NegativeInfinity":
      throw new Error("Cannot convert infinite duration to nanos");
    case "Nanos":
      return self.value.nanos;
    case "Millis":
      return roundMillisToNanos(self.value.millis);
  }
};
var match3 = /* @__PURE__ */ dual(2, (self, options) => {
  switch (self.value._tag) {
    case "Millis":
      return options.onMillis(self.value.millis);
    case "Nanos":
      return options.onNanos(self.value.nanos);
    case "Infinity":
      return options.onInfinity();
    case "NegativeInfinity":
      return (options.onNegativeInfinity ?? options.onInfinity)();
  }
});
var matchPair = /* @__PURE__ */ dual(3, (self, that, options) => {
  if (self.value._tag === "Infinity" || self.value._tag === "NegativeInfinity" || that.value._tag === "Infinity" || that.value._tag === "NegativeInfinity")
    return options.onInfinity(self, that);
  if (self.value._tag === "Millis") {
    return that.value._tag === "Millis" ? options.onMillis(self.value.millis, that.value.millis) : options.onNanos(toNanosUnsafe(self), that.value.nanos);
  } else {
    return options.onNanos(self.value.nanos, toNanosUnsafe(that));
  }
});
var Equivalence = (self, that) => matchPair(self, that, {
  onMillis: (self, that) => self === that,
  onNanos: (self, that) => self === that,
  onInfinity: (self, that) => self.value._tag === that.value._tag
});
var equals2 = /* @__PURE__ */ dual(2, (self, that) => Equivalence(self, that));

// node_modules/effect/dist/Scheduler.js
var Scheduler = /* @__PURE__ */ Reference("effect/Scheduler", {
  fiberCached: true,
  defaultValue: () => new MixedScheduler
});
var setMicrotask = (f) => {
  let cancelled = false;
  Promise.resolve().then(() => {
    if (!cancelled)
      f();
  });
  return () => {
    cancelled = true;
  };
};
var setTimer = "setImmediate" in globalThis ? (f) => {
  const timer = globalThis.setImmediate(f);
  return () => globalThis.clearImmediate(timer);
} : (f) => {
  const timer = setTimeout(f, 0);
  return () => clearTimeout(timer);
};
var setImmediate = (f) => {
  try {
    return setTimer(f);
  } catch {
    return setMicrotask(f);
  }
};

class PriorityBuckets {
  buckets = [];
  scheduleTask(task, priority) {
    const buckets = this.buckets;
    const len = buckets.length;
    let bucket;
    let index = 0;
    for (;index < len; index++) {
      if (buckets[index][0] > priority)
        break;
      bucket = buckets[index];
    }
    if (bucket && bucket[0] === priority) {
      bucket[1].push(task);
    } else if (index === len) {
      buckets.push([priority, [task]]);
    } else {
      buckets.splice(index, 0, [priority, [task]]);
    }
  }
  drain() {
    const buckets = this.buckets;
    this.buckets = [];
    return buckets;
  }
}

class MixedScheduler {
  executionMode;
  setImmediate;
  constructor(executionMode = "async", setImmediateFn) {
    this.executionMode = executionMode;
    this.setImmediate = setImmediateFn ?? (executionMode === "sync" ? setMicrotask : setImmediate);
  }
  shouldYield(fiber) {
    return fiber.currentOpCount >= fiber.cache.maxOpsBeforeYield;
  }
  makeDispatcher() {
    return new MixedSchedulerDispatcher(this.setImmediate);
  }
}

class MixedSchedulerDispatcher {
  tasks = /* @__PURE__ */ new PriorityBuckets;
  running = undefined;
  setImmediate;
  constructor(setImmediateFn = setImmediate) {
    this.setImmediate = setImmediateFn;
  }
  scheduleTask(task, priority) {
    this.tasks.scheduleTask(task, priority);
    if (this.running === undefined) {
      this.running = this.setImmediate(this.afterScheduled);
    }
  }
  afterScheduled = () => {
    this.running = undefined;
    this.runTasks();
  };
  runTasks() {
    const buckets = this.tasks.drain();
    for (let i = 0;i < buckets.length; i++) {
      const toRun = buckets[i][1];
      for (let j = 0;j < toRun.length; j++) {
        toRun[j]();
      }
    }
  }
  flush() {
    while (this.tasks.buckets.length > 0) {
      if (this.running !== undefined) {
        this.running();
        this.running = undefined;
      }
      this.runTasks();
    }
  }
}
var MaxOpsBeforeYield = /* @__PURE__ */ Reference("effect/Scheduler/MaxOpsBeforeYield", {
  fiberCached: true,
  defaultValue: () => 2048
});
var PreventSchedulerYield = /* @__PURE__ */ Reference("effect/Scheduler/PreventSchedulerYield", {
  fiberCached: true,
  defaultValue: () => false
});

// node_modules/effect/dist/Data.js
var Class2 = class extends Class {
  constructor(props) {
    super();
    if (props) {
      assignProperties(this, props);
    }
  }
};
var TaggedError2 = TaggedError;

// node_modules/effect/dist/encoding/EncodingError.js
var EncodingErrorTypeId = "~effect/encoding/EncodingError";

class EncodingError extends (/* @__PURE__ */ TaggedError2("EncodingError")) {
  [EncodingErrorTypeId] = EncodingErrorTypeId;
}

// node_modules/effect/dist/Tracer.js
var ParentSpanKey = "effect/Tracer/ParentSpan";
var TracerKey = "effect/Tracer";

// node_modules/effect/dist/internal/metric.js
var FiberRuntimeMetricsKey = "effect/Metric/FiberRuntimeMetrics";

// node_modules/effect/dist/internal/references.js
var CurrentStackFrame = /* @__PURE__ */ Reference("effect/References/CurrentStackFrame", {
  fiberCached: true,
  defaultValue: constUndefined
});
var TracerEnabled = /* @__PURE__ */ Reference("effect/References/TracerEnabled", {
  fiberCached: true,
  defaultValue: constTrue
});
var CurrentLogAnnotations = /* @__PURE__ */ Reference("effect/References/CurrentLogAnnotations", {
  defaultValue: () => ({})
});
var CurrentLogLevel = /* @__PURE__ */ Reference("effect/References/CurrentLogLevel", {
  fiberCached: true,
  defaultValue: () => "Info"
});
var MinimumLogLevel = /* @__PURE__ */ Reference("effect/References/MinimumLogLevel", {
  fiberCached: true,
  defaultValue: () => "Info"
});
var CurrentLogSpans = /* @__PURE__ */ Reference("effect/References/CurrentLogSpans", {
  defaultValue: () => []
});

// node_modules/effect/dist/internal/effect.js
class Interrupt extends ReasonBase {
  constructor(fiberId, annotations = constEmptyAnnotations) {
    super("Interrupt", annotations, "Interrupted");
    this.fiberId = fiberId;
  }
  toString() {
    return `Interrupt(${this.fiberId})`;
  }
  toJSON() {
    return {
      _tag: "Interrupt",
      fiberId: this.fiberId
    };
  }
  [symbol2](that) {
    return isInterruptReason(that) && this.fiberId === that.fiberId && this.annotations === that.annotations;
  }
  [symbol]() {
    return string(`${this._tag}:${this.fiberId}`);
  }
}
var causeInterrupt = (fiberId) => new CauseImpl([new Interrupt(fiberId)]);
var hasFails = (self) => self.reasons.some(isFailReason);
var findError = (self) => {
  for (let i = 0;i < self.reasons.length; i++) {
    const reason = self.reasons[i];
    if (reason._tag === "Fail") {
      return succeed2(reason.error);
    }
  }
  return fail2(self);
};
var hasDies = (self) => self.reasons.some(isDieReason);
var causeElectDefects = (self) => hasDies(self) && hasFails(self) ? causeFromReasons(self.reasons.map((reason) => reason._tag === "Fail" && !isDone(reason.error) ? new Die(reason.error, reason.annotations) : reason)) : self;
var findRecoverableError = (self) => hasDies(self) ? fail2(causeElectDefects(self)) : findError(self);
var hasInterrupts = (self) => self.reasons.some(isInterruptReason);
var causeMap = /* @__PURE__ */ dual(2, (self, f) => {
  let hasFail = false;
  const failures = self.reasons.map((failure) => {
    if (isFailReason(failure)) {
      hasFail = true;
      return new Fail(f(failure.error), failure.annotations);
    }
    return failure;
  });
  return hasFail ? causeFromReasons(failures) : self;
});
var causeSquash = (self) => {
  let die;
  for (const reason of self.reasons) {
    if (reason._tag === "Fail")
      return reason.error;
    if (reason._tag === "Die")
      die ??= reason;
  }
  if (die !== undefined)
    return die.defect;
  if (self.reasons.length > 0)
    return new globalThis.Error("All fibers interrupted without error");
  return new globalThis.Error("Empty cause");
};
var causePrettyErrors = (self, options) => {
  const errors = [];
  const interrupts = [];
  if (self.reasons.length === 0)
    return errors;
  const prevStackLimit = getStackTraceLimit();
  if (prevStackLimit !== 0)
    setStackTraceLimit(1);
  try {
    for (const failure of self.reasons) {
      if (failure._tag === "Interrupt") {
        interrupts.push(failure);
        continue;
      }
      errors.push(causePrettyError(failure._tag === "Die" ? failure.defect : failure.error, failure.annotations, options));
    }
    if (errors.length === 0) {
      const cause = new Error("The fiber was interrupted by:");
      cause.name = "InterruptCause";
      cause.stack = interruptCauseStack(cause, interrupts);
      const error = new globalThis.Error("All fibers interrupted without error", {
        cause
      });
      error.name = "InterruptError";
      error.stack = `${error.name}: ${error.message}`;
      errors.push(causePrettyError(error, interrupts[0].annotations, options));
    }
  } finally {
    if (prevStackLimit !== 0)
      setStackTraceLimit(prevStackLimit);
  }
  return errors;
};
var causePrettyError = (original, annotations, options, seen = new Set) => {
  const kind = typeof original;
  let error;
  if (original && kind === "object") {
    seen.add(original);
    const cause = original.cause;
    error = new globalThis.Error(causePrettyMessage(original), {
      cause: cause !== undefined && !seen.has(cause) ? causePrettyError(cause, undefined, undefined, seen) : undefined
    });
    if (typeof original.name === "string") {
      error.name = original.name;
    }
    if (typeof original.stack === "string") {
      error.stack = cleanErrorStack(original.stack, error, annotations);
    } else {
      const stack = `${error.name}: ${error.message}`;
      error.stack = annotations ? addStackAnnotations(stack, annotations) : stack;
    }
    if (options?.includeCauseInStack) {
      error.stack = renderPrettyError(error);
    }
    for (const key of Object.keys(original)) {
      if (!(key in error)) {
        error[key] = original[key];
      }
    }
  } else {
    error = new globalThis.Error(!original ? `Unknown error: ${original}` : kind === "string" ? original : formatJson(original));
    const stack = `${error.name}: ${error.message}`;
    error.stack = annotations ? addStackAnnotations(stack, annotations) : stack;
  }
  return error;
};
var causePrettyMessage = (u) => {
  if (typeof u.message === "string") {
    return u.message;
  } else if (typeof u.toString === "function" && u.toString !== Object.prototype.toString && u.toString !== Array.prototype.toString) {
    try {
      return u.toString();
    } catch {}
  }
  return formatJson(u);
};
var locationRegExp = /\((.*)\)/g;
var cleanErrorStack = (stack, error, annotations) => {
  const message = `${error.name}: ${error.message}`;
  const lines = (stack.startsWith(message) ? stack.slice(message.length) : stack).split(`
`);
  const out = [message];
  for (let i = 1;i < lines.length; i++) {
    if (/Generator\.next|~effect\/(?:Effect|Utils)/.test(lines[i])) {
      break;
    }
    out.push(lines[i]);
  }
  return annotations ? addStackAnnotations(out.join(`
`), annotations) : out.join(`
`);
};
var addStackAnnotations = (stack, annotations) => {
  const frame = annotations?.get(StackTraceKey.key);
  if (frame) {
    stack = `${stack}
${currentStackTrace(frame)}`;
  }
  return stack;
};
var interruptCauseStack = (error, interrupts) => {
  const out = [`${error.name}: ${error.message}`];
  for (const current of interrupts) {
    const fiberId = current.fiberId !== undefined ? `#${current.fiberId}` : "unknown";
    const frame = current.annotations.get(InterruptorStackTrace.key);
    out.push(`    at fiber (${fiberId})`);
    if (frame)
      out.push(currentStackTrace(frame));
  }
  return out.join(`
`);
};
var currentStackTrace = (frame) => {
  const out = [];
  let current = frame;
  let i = 0;
  while (current && i < 10) {
    const stack = current.stack();
    if (stack) {
      const locationMatchAll = stack.matchAll(locationRegExp);
      let match = false;
      for (const [, location] of locationMatchAll) {
        match = true;
        out.push(`    at ${current.name} (${location})`);
      }
      if (!match) {
        out.push(`    at ${current.name} (${stack.replace(/^at /, "")})`);
      }
    } else {
      out.push(`    at ${current.name}`);
    }
    current = current.parent;
    i++;
  }
  return out.join(`
`);
};
var causePretty = (cause) => causePrettyErrors(cause).map(renderPrettyError).join(`
`);
var renderPrettyError = (e) => e.cause ? `${e.stack} {
${renderErrorCause(e.cause, "  ")}
}` : e.stack;
var renderErrorCause = (cause, prefix) => {
  const lines = cause.stack.split(`
`);
  let stack = `${prefix}[cause]: ${lines[0]}`;
  for (let i = 1, len = lines.length;i < len; i++) {
    stack += `
${prefix}${lines[i]}`;
  }
  if (cause.cause) {
    stack += ` {
${renderErrorCause(cause.cause, `${prefix}  `)}
${prefix}}`;
  }
  return stack;
};
var FiberTypeId = "~effect/Fiber";
var fiberVariance = {
  _A: identity,
  _E: identity
};
var fiberIdStore = {
  id: 0
};
var AsyncResource = /* @__PURE__ */ (() => {
  try {
    return globalThis.process?.getBuiltinModule?.("node:async_hooks")?.AsyncResource;
  } catch {
    return;
  }
})();
var captureAsyncContext = () => AsyncResource === undefined ? undefined : new AsyncResource("effect/Fiber");
var getCurrentFiber = () => globalThis[currentFiberTypeId];

class FiberImpl {
  constructor(context, interruptible = true) {
    this.setContext(context);
    this.id = ++fiberIdStore.id;
    this.currentOpCount = 0;
    this.interruptible = interruptible;
    this._stack = [];
    this._observers = undefined;
    this._exit = undefined;
    this._children = undefined;
    this._interruptedCause = undefined;
    this._yielded = undefined;
    this._running = false;
    this._deferredInterrupt = false;
    this._parent = undefined;
    this._asyncContext = undefined;
    this.cache.runtimeMetrics?.recordFiberStart(this.context);
  }
  get [FiberTypeId]() {
    return fiberVariance;
  }
  get currentDispatcher() {
    return this._dispatcher ??= this.cache.scheduler.makeDispatcher();
  }
  getRef(ref) {
    return get(this.context, ref);
  }
  addObserver(cb) {
    if (this._exit) {
      cb(this._exit);
      return constVoid;
    }
    if (this._observers === undefined) {
      this._observers = [cb];
    } else {
      this._observers.push(cb);
    }
    return () => this.removeObserver(cb);
  }
  removeObserver(cb) {
    if (this._exit || this._observers === undefined)
      return;
    const index = this._observers.indexOf(cb);
    if (index >= 0) {
      this._observers.splice(index, 1);
    }
  }
  interruptUnsafe(fiberId, annotations) {
    if (this._exit) {
      return;
    }
    let cause = causeInterrupt(fiberId);
    if (this.cache.stackFrame) {
      cause = causeAnnotate(cause, make3(StackTraceKey, this.cache.stackFrame));
    }
    if (annotations) {
      cause = causeAnnotate(cause, annotations);
    }
    this._interruptedCause = this._interruptedCause ? causeAddInterrupts(this._interruptedCause, cause) : cause;
    if (this.interruptible) {
      if (this._running) {
        this._deferredInterrupt = true;
      } else {
        this.evaluate(failCause(this._interruptedCause));
      }
    }
  }
  pollUnsafe() {
    return this._exit;
  }
  evaluate(effect) {
    if (this._exit) {
      return;
    } else if (this._asyncContext !== undefined) {
      const asyncContext = this._asyncContext;
      this._asyncContext = undefined;
      try {
        return asyncContext.runInAsyncScope(this.evaluate, this, effect);
      } finally {
        asyncContext.emitDestroy();
      }
    } else if (this._yielded !== undefined) {
      const yielded = this._yielded;
      this._yielded = undefined;
      yielded();
    }
    const exit = this.runLoop(effect);
    if (exit === Yield) {
      this._asyncContext = captureAsyncContext();
      return;
    }
    const interruptChildren = fiberMiddleware.interruptChildren && fiberMiddleware.interruptChildren(this);
    if (interruptChildren !== undefined) {
      return this.evaluate(flatMap(interruptChildren, () => exit));
    }
    this._exit = exit;
    this.cache.runtimeMetrics?.recordFiberEnd(this.context, this._exit);
    if (this._parent) {
      this._parent._children?.delete(this);
      this._parent = undefined;
    }
    if (this._observers !== undefined) {
      const observers = this._observers;
      this._observers = undefined;
      for (let i = 0;i < observers.length; i++) {
        observers[i](exit);
      }
    }
    this._stack.length = 0;
    this._children = undefined;
    this.context = empty();
  }
  runLoop(effect) {
    const prevFiber = globalThis[currentFiberTypeId];
    globalThis[currentFiberTypeId] = this;
    const prevRunning = this._running;
    this._running = true;
    let yielding = false;
    let current = effect;
    this.currentOpCount = 0;
    try {
      while (true) {
        try {
          if (this._deferredInterrupt) {
            this._deferredInterrupt = false;
            current = failCause(this._interruptedCause);
          }
          this.currentOpCount++;
          const cache = this.cache;
          if (!yielding && !cache.preventYield && cache.scheduler.shouldYield(this)) {
            yielding = true;
            const prev = current;
            current = flatMap(yieldNow, () => prev);
          }
          current = cache.tracerContext ? cache.tracerContext(current, this) : current[evaluate](this);
          if (current === Yield) {
            const yielded = this._yielded;
            if (ExitTypeId in yielded) {
              this._deferredInterrupt = false;
              this._yielded = undefined;
              return yielded;
            } else if (this._deferredInterrupt) {
              this._yielded = undefined;
              yielded();
              continue;
            }
            return Yield;
          }
        } catch (error) {
          if (!hasProperty(current, evaluate)) {
            return exitDie(`Fiber.runLoop: Not a valid effect: ${String(current)}`);
          }
          current = exitDie(error);
        }
      }
    } finally {
      this._running = prevRunning;
      globalThis[currentFiberTypeId] = prevFiber;
    }
  }
  getCont(symbol) {
    if (this._deferredInterrupt) {
      this._deferredInterrupt = false;
      return deferredInterruptCont;
    }
    while (true) {
      const op = this._stack.pop();
      if (!op)
        return;
      const all = op[contAll];
      if (all !== undefined) {
        const cont = all.call(op, this);
        if (cont) {
          cont[symbol] = cont;
          return cont;
        }
      }
      if (op[symbol])
        return op;
    }
  }
  succeedWith(value) {
    if ((++this.currentOpCount & maxInlineSteps - 1) === 0) {
      return exitSucceed(value);
    }
    const cont = this.getCont(contA);
    return cont ? cont[contA](value, this) : this.yieldWith(exitSucceed(value));
  }
  yieldWith(value) {
    this._yielded = value;
    return Yield;
  }
  children() {
    return this._children ??= new Set;
  }
  pipe() {
    return pipeArguments(this, arguments);
  }
  setContext(context) {
    const previous = this.context;
    this.context = context;
    if (previous !== undefined && hasSameCache(previous, context))
      return;
    const root = context.cacheRoot;
    const cache = root._fiberCache ??= makeFiberContextCache(context);
    if (this.cache?.scheduler !== cache.scheduler) {
      this._dispatcher = undefined;
    }
    this.cache = cache;
  }
  get currentSpanLocal() {
    const span = this.cache.span;
    return span?._tag === "Span" ? span : undefined;
  }
}
var makeFiberContextCache = (context) => {
  const currentTracer = getOrUndefinedUnsafe(context, TracerKey);
  return {
    scheduler: get(context, Scheduler),
    tracer: currentTracer,
    tracerContext: currentTracer ? currentTracer["context"] : undefined,
    tracerEnabled: get(context, TracerEnabled),
    span: getOrUndefinedUnsafe(context, ParentSpanKey),
    logLevel: get(context, CurrentLogLevel),
    minimumLogLevel: get(context, MinimumLogLevel),
    stackFrame: get(context, CurrentStackFrame),
    runtimeMetrics: getOrUndefinedUnsafe(context, FiberRuntimeMetricsKey),
    maxOpsBeforeYield: get(context, MaxOpsBeforeYield),
    preventYield: get(context, PreventSchedulerYield)
  };
};
var deferredInterruptCont = {
  [contA](_value, fiber) {
    return failCause(fiber._interruptedCause);
  },
  [contE](_cause, fiber) {
    return failCause(fiber._interruptedCause);
  }
};
var maxInlineSteps = 32;
var fiberMiddleware = {
  interruptChildren: undefined
};
var fiberStackAnnotations = (fiber) => {
  if (!fiber.cache.stackFrame)
    return;
  const annotations = new Map;
  annotations.set(InterruptorStackTrace.key, fiber.cache.stackFrame);
  return makeUnsafe(annotations);
};
var fiberAwait = (self) => {
  const impl = self;
  if (impl._exit)
    return succeed3(impl._exit);
  return callback((resume) => {
    if (impl._exit)
      return resume(succeed3(impl._exit));
    return sync(self.addObserver((exit) => resume(succeed3(exit))));
  });
};
var fiberAwaitAll = (self) => callback((resume) => {
  const iter = self[Symbol.iterator]();
  const exits = [];
  let cancel = undefined;
  function loop() {
    let result = iter.next();
    while (!result.done) {
      if (result.value._exit) {
        exits.push(result.value._exit);
        result = iter.next();
        continue;
      }
      cancel = result.value.addObserver((exit) => {
        exits.push(exit);
        loop();
      });
      return;
    }
    resume(succeed3(exits));
  }
  loop();
  return sync(() => cancel?.());
});
var fiberInterrupt = (self) => withFiber((fiber) => fiberInterruptAs(self, fiber.id));
var fiberInterruptAs = /* @__PURE__ */ dual((args) => hasProperty(args[0], FiberTypeId), (self, fiberId, annotations) => withFiber((parent) => {
  let ann = fiberStackAnnotations(parent);
  ann = ann && annotations ? merge(ann, annotations) : ann ?? annotations;
  self.interruptUnsafe(fiberId, ann);
  return asVoid(fiberAwait(self));
}));
var fiberInterruptAll = (fibers) => withFiber((parent) => {
  const annotations = fiberStackAnnotations(parent);
  let fiberArr = empty2();
  for (const fiber of fibers) {
    fiber.interruptUnsafe(parent.id, annotations);
    fiberArr.push(fiber);
  }
  return asVoid(fiberAwaitAll(fiberArr));
});
var succeed3 = exitSucceed;
var failCause = exitFailCause;
var fail3 = exitFail;
var sync = /* @__PURE__ */ makePrimitive({
  op: "Sync",
  [evaluate](fiber) {
    const thunk = this[args];
    const value = thunk();
    const cont = fiber.getCont(contA);
    return cont ? cont[contA](value, fiber) : fiber.yieldWith(exitSucceed(value));
  }
});
var suspend = /* @__PURE__ */ makePrimitive({
  op: "Suspend",
  [evaluate](_fiber) {
    const thunk = this[args];
    return thunk();
  }
});
var fromResult = /* @__PURE__ */ match2({
  onFailure: fail3,
  onSuccess: succeed3
});
var yieldNowWith = /* @__PURE__ */ makePrimitive({
  op: "Yield",
  [evaluate](fiber) {
    let resumed = false;
    fiber.currentDispatcher.scheduleTask(() => {
      if (resumed)
        return;
      fiber.evaluate(exitVoid);
    }, this[args] ?? 0);
    return fiber.yieldWith(() => {
      resumed = true;
    });
  }
});
var yieldNow = /* @__PURE__ */ yieldNowWith(0);
var failCauseSync = (evaluate) => suspend(() => failCause(evaluate()));
var die = (defect) => exitDie(defect);
var void_ = /* @__PURE__ */ succeed3(undefined);
var try_ = (options) => {
  const evaluate = typeof options === "function" ? options : options.try;
  const catcher = typeof options === "function" ? (cause) => new UnknownError(cause, "An error occurred in Effect.try") : options.catch;
  return suspend(() => {
    try {
      return succeed3(evaluate());
    } catch (err) {
      return fail3(catcher(err));
    }
  });
};
var promise = (evaluate) => callbackOptions(function(resume, signal) {
  evaluate(signal).then((a) => resume(succeed3(a)), (e) => resume(die(e)));
}, evaluate.length !== 0);
var tryPromise = (options) => {
  const f = typeof options === "function" ? options : options.try;
  const catcher = typeof options === "function" ? (cause) => new UnknownError(cause, "An error occurred in Effect.tryPromise") : options.catch;
  return callbackOptions(function(resume, signal) {
    const failWithCatch = (cause) => suspend(() => {
      try {
        return fail3(internalCall(() => catcher(cause)));
      } catch (err) {
        return die(err);
      }
    });
    try {
      f(signal).then((a) => resume(succeed3(a)), (e) => resume(failWithCatch(e)));
    } catch (err) {
      resume(failWithCatch(err));
    }
  }, f.length !== 0);
};
var callbackOptions = /* @__PURE__ */ function() {
  const Proto = /* @__PURE__ */ makePrimitiveProto({
    op: "Async",
    [evaluate](fiber) {
      let resumed = false;
      let yielded = false;
      const controller = this.withSignal ? new AbortController : undefined;
      const onCancel = this.register.call(fiber.cache.scheduler, (effect) => {
        if (resumed)
          return;
        resumed = true;
        if (yielded) {
          fiber.evaluate(effect);
        } else {
          yielded = effect;
        }
      }, controller?.signal);
      if (yielded !== false)
        return yielded;
      yielded = true;
      fiber.yieldWith(() => {
        resumed = true;
      });
      if (controller === undefined && onCancel === undefined) {
        return Yield;
      }
      fiber._stack.push(asyncFinalizer(() => {
        resumed = true;
        controller?.abort();
        return onCancel ?? exitVoid;
      }));
      return Yield;
    }
  });
  const AsyncImpl = function(register, withSignal) {
    this.register = register;
    this.withSignal = withSignal;
  };
  AsyncImpl.prototype = Proto;
  return function(register, withSignal) {
    return new AsyncImpl(register, withSignal);
  };
}();
var asyncFinalizer = /* @__PURE__ */ makePrimitive({
  op: "AsyncFinalizer",
  [contAll](fiber) {
    if (fiber.interruptible) {
      fiber.interruptible = false;
      fiber._stack.push(setInterruptibleTrue);
    }
  },
  [contE](cause, _fiber) {
    return hasInterrupts(cause) ? flatMap(combineFinalizerCause(exitFailCause(cause), this[args]()), () => failCause(cause)) : failCause(cause);
  }
});
var callback = (register) => callbackOptions(register, register.length >= 2);
var never = /* @__PURE__ */ callback(constVoid);
var gen = (...args) => {
  if (args.length === 1) {
    const body = args[0];
    return suspend(() => fromIteratorUnsafe(body()));
  }
  const [options, body] = args;
  return suspend(() => fromIteratorUnsafe(body.call(options.self)));
};
var fnBody = (bodyOrOptions, pipeables) => typeof bodyOrOptions === "function" ? bodyOrOptions : pipeables.shift().bind(bodyOrOptions.self);
var fnUntraced = (bodyOrOptions, ...pipeables) => {
  const body = fnBody(bodyOrOptions, pipeables);
  const fn = pipeables.length === 0 ? function() {
    return suspend(() => fromIteratorUnsafe(body.apply(this, arguments)));
  } : function() {
    let effect = suspend(() => fromIteratorUnsafe(body.apply(this, arguments)));
    for (let i = 0;i < pipeables.length; i++) {
      effect = pipeables[i](effect, ...arguments);
    }
    return effect;
  };
  return defineFunctionLength(body.length, fn);
};
var defineFunctionLength = (length, fn) => Object.defineProperty(fn, "length", {
  value: length,
  configurable: true
});
var fnUntracedEager = (bodyOrOptions, ...pipeables) => {
  const body = fnBody(bodyOrOptions, pipeables);
  return defineFunctionLength(body.length, pipeables.length === 0 ? function() {
    return fromIteratorEagerUnsafe(() => body.apply(this, arguments));
  } : function() {
    let effect = fromIteratorEagerUnsafe(() => body.apply(this, arguments));
    for (const pipeable of pipeables) {
      effect = pipeable(effect, ...arguments);
    }
    return effect;
  });
};
var fromIteratorEagerUnsafe = (evaluate) => {
  try {
    const iterator = evaluate();
    let value = undefined;
    while (true) {
      const state = iterator.next(value);
      if (state.done) {
        return succeed3(state.value);
      }
      const primitive = state.value;
      if (primitive && primitive._tag === "Success") {
        value = primitive.value;
        continue;
      } else if (primitive && primitive._tag === "Failure") {
        return state.value;
      } else {
        let isFirstExecution = true;
        return suspend(() => {
          if (isFirstExecution) {
            isFirstExecution = false;
            return flatMap(state.value, (value) => fromIteratorUnsafe(iterator, value));
          } else {
            return suspend(() => fromIteratorUnsafe(evaluate()));
          }
        });
      }
    }
  } catch (error) {
    return die(error);
  }
};
var fromIteratorUnsafe = /* @__PURE__ */ function() {
  const Proto = /* @__PURE__ */ makePrimitiveProto({
    op: "Iterator",
    [contA](value, fiber) {
      const iter = this.iterator;
      while (true) {
        const state = iter.next(value);
        if (state.done)
          return succeed3(state.value);
        if (!effectIsExit(state.value)) {
          fiber._stack.push(this);
          return state.value;
        } else if (state.value._tag === "Failure") {
          return state.value;
        }
        value = state.value.value;
      }
    },
    [evaluate](fiber) {
      return this[contA](this.initial, fiber);
    }
  });
  const IteratorImpl = function(iterator, initial) {
    this.iterator = iterator;
    this.initial = initial;
  };
  IteratorImpl.prototype = Proto;
  return function(iterator, initial) {
    return new IteratorImpl(iterator, initial);
  };
}();
var evaluateCont = function(fiber) {
  fiber._stack.push(this);
  return this[args];
};
var OnSuccessProto = /* @__PURE__ */ makePrimitiveProto({
  op: "OnSuccess",
  [evaluate]: evaluateCont
});
var ContImpl = function(self, cont, payload) {
  this[args] = self;
  this[contA] = cont;
  this.payload = payload;
};
ContImpl.prototype = OnSuccessProto;
var returnPayload = function() {
  return this.payload;
};
var continuationMarksStack = /* @__PURE__ */ (() => {
  const limit = /* @__PURE__ */ getStackTraceLimit();
  if (limit === 0)
    return false;
  const marker = "~effect/Effect/stackProbe";
  const probe = {
    [marker]: function stackProbe() {
      return new Error;
    }
  };
  setStackTraceLimit(1);
  const error = /* @__PURE__ */ probe[marker]();
  setStackTraceLimit(limit);
  return error.stack?.includes("[as " + marker + "]") === true;
})();
var mapCont = function(value, fiber) {
  const f = this.payload;
  return fiber.succeedWith(continuationMarksStack ? f(value) : internalCall(() => f(value)));
};
var andThenCont = function(value) {
  const f = this.payload;
  return f(value);
};
var asVoid = (self) => new ContImpl(self, returnPayload, exitVoid);
var flatMap = /* @__PURE__ */ dual(2, (self, f) => new ContImpl(self, andThenCont, f));
var effectIsExit = (effect) => effect[ExitTypeId] !== undefined;
var flatMapEager = /* @__PURE__ */ dual(2, (self, f) => {
  if (effectIsExit(self)) {
    return self._tag === "Success" ? f(self.value) : self;
  }
  return flatMap(self, f);
});
var map3 = /* @__PURE__ */ dual(2, (self, f) => new ContImpl(self, mapCont, f));
var mapEager = /* @__PURE__ */ dual(2, (self, f) => effectIsExit(self) ? exitMap(self, f) : map3(self, f));
var mapErrorEager = /* @__PURE__ */ dual(2, (self, f) => effectIsExit(self) ? exitMapError(self, f) : mapError(self, f));
var mapBothEager = /* @__PURE__ */ dual(2, (self, options) => effectIsExit(self) ? exitMapBoth(self, options) : mapBoth(self, options));
var exitIsSuccess = (self) => self._tag === "Success";
var exitVoid = /* @__PURE__ */ exitSucceed(undefined);
var exitMap = /* @__PURE__ */ dual(2, (self, f) => self._tag === "Success" ? exitSucceed(f(self.value)) : self);
var exitMapError = /* @__PURE__ */ dual(2, (self, f) => {
  if (self._tag === "Success")
    return self;
  return exitFailCause(causeMap(self.cause, f));
});
var exitMapBoth = /* @__PURE__ */ dual(2, (self, options) => {
  if (self._tag === "Success")
    return exitSucceed(options.onSuccess(self.value));
  return exitFailCause(causeMap(self.cause, options.onFailure));
});
var exitAsVoidAll = (exits) => {
  const failures = [];
  for (const exit of exits) {
    if (exit._tag === "Failure") {
      failures.push(...exit.cause.reasons);
    }
  }
  return failures.length === 0 ? exitVoid : exitFailCause(causeFromReasons(failures));
};
var updateContext = /* @__PURE__ */ dual(2, (self, f) => withFiber((fiber) => {
  const prevContext = fiber.context;
  const nextContext = f(prevContext);
  if (prevContext === nextContext)
    return self;
  fiber.setContext(nextContext);
  onExitUnsafe(fiber, () => {
    fiber.setContext(prevContext);
    return;
  });
  return self;
}));
var contextWith = (f) => withFiber((fiber) => f(fiber.context));
var provideContext = /* @__PURE__ */ dual(2, (self, context) => {
  if (effectIsExit(self))
    return self;
  return updateContext(self, merge(context));
});
var forever = /* @__PURE__ */ dual((args) => isEffect(args[0]), (self, options) => whileLoop({
  while: constTrue,
  body: constant(options?.disableYield ? self : flatMap(self, (_) => yieldNow)),
  step: constVoid
}));
var catchCause = /* @__PURE__ */ dual(2, (self, f) => new OnFailureImpl(self, f.length !== 1 ? (cause) => f(cause) : f));
var OnFailureProto = /* @__PURE__ */ makePrimitiveProto({
  op: "OnFailure",
  [evaluate]: evaluateCont
});
var OnFailureImpl = function(self, f) {
  this[args] = self;
  this[contE] = f;
};
OnFailureImpl.prototype = OnFailureProto;
var catchCauseFilter = /* @__PURE__ */ dual(3, (self, filter, f) => catchCause(self, (cause) => {
  const eb = filter(cause);
  return isFailure2(eb) ? failCause(eb.failure) : f(eb.success, cause);
}));
var catch_ = /* @__PURE__ */ dual(2, (self, f) => catchCauseFilter(self, findRecoverableError, (e) => f(e)));
var mapError = /* @__PURE__ */ dual(2, (self, f) => catchCause(self, (cause) => failCause(causeMap(cause, f))));
var mapBoth = /* @__PURE__ */ dual(2, (self, options) => matchCauseEffect(self, {
  onFailure: (cause) => failCause(causeMap(cause, options.onFailure)),
  onSuccess: (a) => sync(() => options.onSuccess(a))
}));
var orDie = (self) => catch_(self, die);
var matchCauseEffect = /* @__PURE__ */ dual(2, (self, options) => new OnSuccessAndFailureImpl(self, options.onSuccess.length !== 1 ? (a) => options.onSuccess(a) : options.onSuccess, options.onFailure.length !== 1 ? (cause) => options.onFailure(cause) : options.onFailure));
var OnSuccessAndFailureProto = /* @__PURE__ */ makePrimitiveProto({
  op: "OnSuccessAndFailure",
  [evaluate]: evaluateCont
});
var OnSuccessAndFailureImpl = function(self, onSuccess, onFailure) {
  this[args] = self;
  this[contA] = onSuccess;
  this[contE] = onFailure;
};
OnSuccessAndFailureImpl.prototype = OnSuccessAndFailureProto;
var exit = (self) => effectIsExit(self) ? exitSucceed(self) : exitPrimitive(self);
var exitPrimitive = /* @__PURE__ */ makePrimitive({
  op: "Exit",
  [evaluate](fiber) {
    fiber._stack.push(this);
    return this[args];
  },
  [contA](value, fiber, exit) {
    return fiber.succeedWith(exit ?? exitSucceed(value));
  },
  [contE](cause, fiber, exit) {
    return fiber.succeedWith(exit ?? exitFailCause(cause));
  }
});
var ScopeTypeId = "~effect/Scope";
var ScopeCloseableTypeId = "~effect/Scope/Closeable";
var scopeTag = /* @__PURE__ */ Service("effect/Scope");
var scopeClose = (self, exit_) => withFiber((fiber) => {
  fiberEnterUninterruptibleUnsafe(fiber);
  return scopeCloseUnsafe(self, exit_) ?? void_;
});
var scopeCloseUnsafe = (self, exit_) => {
  const state = self.state;
  if (state._tag === "Closed")
    return;
  self.state = {
    _tag: "Closed",
    exit: exit_
  };
  if (self.parent !== undefined) {
    scopeRemoveFinalizerUnsafe(self.parent, self);
  }
  if (state._tag === "Empty")
    return;
  if (state.finalizer !== undefined) {
    return runFinalizer(state.finalizer, exit_);
  }
  const finalizers = state.finalizers;
  if (finalizers.size === 1) {
    return runFinalizer(finalizers.values().next().value, exit_);
  }
  return scopeCloseFinalizers(self, finalizers, exit_);
};
var runFinalizer = (finalizer, exit_) => {
  try {
    return finalizer(exit_);
  } catch (defect) {
    return exitDie(defect);
  }
};
var combineFinalizerCause = (exit_, finalizer) => exitIsSuccess(exit_) ? finalizer : catchCause(finalizer, (cause) => failCause(causeElectDefects(causeCombine(exit_.cause, cause))));
var scopeCloseFinalizers = /* @__PURE__ */ fnUntraced(function* (self, finalizers, exit_) {
  let exits = [];
  const fibers = [];
  const arr = Array.from(finalizers);
  const parent = getCurrentFiber();
  for (let i = arr.length - 1;i >= 0; i--) {
    const [key, finalizer] = arr[i];
    if (self.strategy === "sequential") {
      exits.push(yield* exit(runFinalizer(finalizer, exit_)));
    } else if (key !== parent) {
      fibers.push(forkUnsafe(parent, runFinalizer(finalizer, exit_), true, true, "inherit"));
    }
  }
  if (fibers.length > 0) {
    exits = yield* fiberAwaitAll(fibers);
  }
  return yield* exitAsVoidAll(exits);
});
var scopeAddFinalizerExit = (scope, finalizer) => {
  return suspend(() => {
    if (scope.state._tag === "Closed") {
      return finalizer(scope.state.exit);
    }
    scopeAddFinalizerUnsafe(scope, {}, finalizer);
    return void_;
  });
};
var scopeAddFinalizerUnsafe = (scope, key, finalizer) => {
  if (scope.state._tag === "Empty") {
    scope.state = {
      _tag: "Open",
      finalizerKey: key,
      finalizer,
      finalizers: undefined
    };
  } else if (scope.state._tag === "Open") {
    const state = scope.state;
    if (state.finalizer !== undefined) {
      state.finalizers = new Map([[state.finalizerKey, state.finalizer]]);
      state.finalizerKey = undefined;
      state.finalizer = undefined;
      state.finalizers.set(key, finalizer);
    } else {
      state.finalizers.set(key, finalizer);
    }
  }
};
var scopeRemoveFinalizerUnsafe = (scope, key) => {
  if (scope.state._tag !== "Open")
    return;
  const state = scope.state;
  if (state.finalizerKey === key) {
    scope.state = constScopeEmpty;
  } else if (state.finalizers !== undefined) {
    state.finalizers.delete(key);
    if (state.finalizers.size === 0) {
      scope.state = constScopeEmpty;
    }
  }
};
var scopeMakeUnsafe = (finalizerStrategy) => makeScope(finalizerStrategy, undefined);
var makeScope = (finalizerStrategy = "sequential", parent) => ({
  [ScopeCloseableTypeId]: ScopeCloseableTypeId,
  [ScopeTypeId]: ScopeTypeId,
  strategy: finalizerStrategy,
  parent,
  state: constScopeEmpty
});
var constScopeEmpty = {
  _tag: "Empty"
};
var scope = scopeTag;
var addFinalizer = (finalizer) => flatMap(scope, (scope) => contextWith((context) => scopeAddFinalizerExit(scope, (exit) => provideContext(finalizer(exit), context))));
var OnExitImpl = /* @__PURE__ */ function() {
  const Proto = /* @__PURE__ */ makePrimitiveProto({
    op: "OnExit",
    [evaluate](fiber) {
      fiber._stack.push(this);
      return this.effect;
    },
    [contAll](fiber) {
      if (fiber.interruptible && this.interruptible !== true) {
        fiber._stack.push(setInterruptibleTrue);
        fiber.interruptible = false;
      }
    },
    [contA](value, _, exit) {
      exit ??= exitSucceed(value);
      let eff;
      try {
        eff = this.onExit(exit);
      } catch (defect) {
        eff = exitDie(defect);
      }
      return eff ? flatMap(eff, (_) => exit) : exit;
    },
    [contE](cause, _, exit) {
      exit ??= exitFailCause(cause);
      let eff;
      try {
        eff = this.onExit(exit);
      } catch (defect) {
        eff = exitDie(defect);
      }
      return eff ? flatMap(combineFinalizerCause(exit, eff), (_) => exit) : exit;
    }
  });
  const OnExitImpl = function(effect, onExit, interruptible) {
    this.effect = effect;
    this.onExit = onExit;
    this.interruptible = interruptible;
  };
  OnExitImpl.prototype = Proto;
  return OnExitImpl;
}();
var onExitPrimitive = (effect, onExit, interruptible) => new OnExitImpl(effect, onExit, interruptible);
var onExitUnsafe = (fiber, f) => {
  fiber._stack.push(new OnExitImpl(undefined, f, undefined));
};
var onExit = /* @__PURE__ */ dual(2, onExitPrimitive);
var uninterruptible = (self) => withFiber((fiber) => {
  if (!fiber.interruptible)
    return self;
  fiber.interruptible = false;
  fiber._stack.push(setInterruptibleTrue);
  return self;
});
var setInterruptible = /* @__PURE__ */ makePrimitive({
  op: "SetInterruptible",
  [contAll](fiber) {
    fiber.interruptible = this[args];
    if (fiber._interruptedCause && fiber.interruptible) {
      return () => failCause(fiber._interruptedCause);
    }
  }
});
var setInterruptibleTrue = /* @__PURE__ */ setInterruptible(true);
var fiberEnterUninterruptibleUnsafe = (fiber) => {
  const impl = fiber;
  if (!impl.interruptible)
    return;
  impl.interruptible = false;
  impl._stack.push(setInterruptibleTrue);
};
var whileLoop = /* @__PURE__ */ makePrimitive({
  op: "While",
  [contA](value, fiber) {
    this[args].step(value);
    if (this[args].while()) {
      fiber._stack.push(this);
      return this[args].body();
    }
    return exitVoid;
  },
  [evaluate](fiber) {
    if (this[args].while()) {
      fiber._stack.push(this);
      return this[args].body();
    }
    return exitVoid;
  }
});
var resolveConcurrency = (concurrency) => concurrency === "unbounded" ? Number.POSITIVE_INFINITY : Math.max(1, concurrency ?? 1);
var iterateEager = () => (options) => {
  const onItem = options.onItem;
  const step = options.step;
  const resumeSequential = (state, items, index, end, effect) => flatMap(exit(effect), (itemExit) => step(state, items[index], itemExit, index) ?? runSequential(state, items, index + 1, end) ?? void_);
  const runSequential = (state, items, index = 0, end = items.length) => {
    for (;index < end; index++) {
      const item = items[index];
      const effect = onItem(state, item, index);
      if (!effectIsExit(effect)) {
        return resumeSequential(state, items, index, end, effect);
      }
      const terminal = step(state, item, effect, index);
      if (terminal)
        return terminal._tag === "Failure" ? terminal : undefined;
    }
  };
  return runSequential;
};
var iterateConcurrentImpl = (options) => {
  const onItem = options.onItem;
  const step = options.step;
  return (state, items, opts) => {
    let index = 0;
    const end = opts.end ?? items.length;
    const concurrency = opts.concurrency;
    let done = false;
    let parentFiber;
    let fibers;
    let resume;
    let terminal;
    let effect;
    const failDefect = (error) => {
      const defect = exitDie(error);
      terminal = defect;
      done = true;
      return fibers && fibers.size > 0 ? flatMap(uninterruptible(fiberInterruptAll(Array.from(fibers))), () => terminal ?? defect) : defect;
    };
    const go = () => {
      let paused = false;
      for (;!terminal && index < end; index++) {
        const item = items[index];
        const eff = effect ?? onItem(state, item, index);
        if (effectIsExit(eff)) {
          terminal = step(state, item, eff, index);
          if (terminal)
            break;
        } else if (!parentFiber) {
          return callback((cb) => {
            parentFiber = getCurrentFiber();
            fibers = new Set;
            effect = eff;
            resume = cb;
            let result;
            try {
              result = go();
            } catch (error) {
              return cb(failDefect(error));
            }
            if (result)
              return cb(result);
            return suspend(() => {
              terminal ??= exitVoid;
              return flatMap(fibers ? fiberInterruptAll(fibers) : void_, () => terminal?._tag === "Failure" ? terminal : void_);
            });
          });
        } else {
          effect = undefined;
          const fiber = forkUnsafe(parentFiber, eff, true, true, "inherit");
          if (fiber._exit) {
            terminal = step(state, item, fiber._exit, index);
            if (terminal)
              break;
            continue;
          }
          fibers.add(fiber);
          const currentIndex = index;
          fiber.addObserver((exit) => {
            fibers.delete(fiber);
            try {
              if (terminal) {
                if (exit._tag === "Failure") {
                  const reasons = exit.cause.reasons.filter((reason) => reason._tag !== "Interrupt");
                  if (reasons.length > 0) {
                    const cause = causeFromReasons(reasons);
                    terminal = exitFailCause(terminal._tag === "Failure" ? causeElectDefects(causeCombine(terminal.cause, cause)) : cause);
                  }
                }
              } else {
                const result = step(state, item, exit, currentIndex);
                if (result) {
                  terminal = result;
                  go();
                }
              }
              if (paused) {
                const eff = go();
                if (eff)
                  resume(eff);
              } else if (done && fibers.size === 0) {
                resume(terminal ?? void_);
              }
            } catch (error) {
              resume(failDefect(error));
            }
          });
          if (fibers.size < concurrency)
            continue;
          paused = true;
          index++;
          return;
        }
      }
      done = true;
      if (terminal) {
        if (fibers && fibers.size > 0) {
          const annotations = fiberStackAnnotations(parentFiber);
          fibers.forEach((f) => f.interruptUnsafe(parentFiber.id, annotations));
          return;
        }
        if (resume || terminal._tag === "Failure") {
          return terminal;
        }
      } else if (resume) {
        if (!fibers) {
          return exitVoid;
        } else if (fibers.size === 0) {
          resume(void_);
        }
      }
    };
    return go();
  };
};
var iterateConcurrent = () => (options) => iterateConcurrentImpl(options);
var forkUnsafe = (parent, effect, immediate = false, daemon = false, uninterruptible = false) => {
  const parentRuntime = parent;
  const interruptible = uninterruptible === "inherit" ? parentRuntime.interruptible : !uninterruptible;
  const child = new FiberImpl(parentRuntime.context, interruptible);
  if (!daemon) {
    parentRuntime.children().add(child);
    child._parent = parentRuntime;
  }
  if (immediate) {
    child.evaluate(effect);
  } else {
    child._asyncContext = captureAsyncContext();
    parentRuntime.currentDispatcher.scheduleTask(() => child.evaluate(effect), 0);
  }
  return child;
};
var fiberScopeFinalizer = (fiber) => () => withFiber((current) => current === fiber ? void_ : fiberInterrupt(fiber));
var forkIn = /* @__PURE__ */ dual((args) => isEffect(args[0]), (self, scope, options) => withFiber((parent) => {
  const fiber = scope.state._tag === "Closed" ? new FiberImpl(parent.context) : forkUnsafe(parent, self, options?.startImmediately, true, options?.uninterruptible);
  if (!fiber._exit) {
    if (scope.state._tag !== "Closed") {
      scopeAddFinalizerUnsafe(scope, fiber, fiberScopeFinalizer(fiber));
      fiber.addObserver(() => scopeRemoveFinalizerUnsafe(scope, fiber));
    } else {
      fiber.interruptUnsafe(parent.id, fiberStackAnnotations(parent));
    }
  }
  return succeed3(fiber);
}));
var forkScoped = /* @__PURE__ */ dual((args) => isEffect(args[0]), (self, options) => flatMap(scope, (scope) => forkIn(self, scope, options)));
var runForkWith = (context) => (effect, options) => {
  const fiber = new FiberImpl(options?.scheduler ? add(context, Scheduler, options.scheduler) : context, options?.uninterruptible !== true);
  fiber.evaluate(effect);
  if (fiber._exit)
    return fiber;
  if (options?.signal) {
    if (options.signal.aborted) {
      fiber.interruptUnsafe();
    } else {
      const abort = () => fiber.interruptUnsafe();
      options.signal.addEventListener("abort", abort, {
        once: true
      });
      fiber.addObserver(() => options.signal.removeEventListener("abort", abort));
    }
  }
  if (options?.onFiberStart) {
    options.onFiberStart(fiber);
  }
  return fiber;
};
var runFork = /* @__PURE__ */ runForkWith(/* @__PURE__ */ empty());
var runPromiseExitWith = (context) => {
  const runFork = runForkWith(context);
  return (effect, options) => {
    const fiber = runFork(effect, options);
    return new Promise((resolve) => {
      fiber.addObserver((exit) => resolve(exit));
    });
  };
};
var runPromiseWith = (context) => {
  const runPromiseExit = runPromiseExitWith(context);
  return (effect, options) => runPromiseExit(effect, options).then((exit) => {
    if (exit._tag === "Failure") {
      throw causeSquash(exit.cause);
    }
    return exit.value;
  });
};
var runPromise = /* @__PURE__ */ runPromiseWith(/* @__PURE__ */ empty());
var runSyncExitWith = (context) => {
  const runFork = runForkWith(context);
  return (effect) => {
    if (effectIsExit(effect))
      return effect;
    const scheduler = new MixedScheduler("sync");
    const fiber = runFork(effect, {
      scheduler
    });
    fiber._dispatcher?.flush();
    return fiber._exit ?? exitDie(new AsyncFiberError(fiber));
  };
};
var runSyncExit = /* @__PURE__ */ runSyncExitWith(/* @__PURE__ */ empty());
var ClockRef = /* @__PURE__ */ Reference("effect/Clock", {
  defaultValue: () => new ClockImpl
});
var MAX_TIMER_MILLIS = 2 ** 31 - 1;

class ClockImpl {
  currentTimeMillisUnsafe() {
    return Date.now();
  }
  currentTimeMillis = /* @__PURE__ */ sync(() => this.currentTimeMillisUnsafe());
  currentTimeNanosUnsafe() {
    return wallTimeNanos();
  }
  currentTimeNanos = /* @__PURE__ */ sync(() => this.currentTimeNanosUnsafe());
  monotonicTimeNanosUnsafe() {
    return monotonicNowNanos();
  }
  monotonicTimeNanos = /* @__PURE__ */ sync(() => this.monotonicTimeNanosUnsafe());
  sleep(duration) {
    return this.sleepMillis(toMillis(duration));
  }
  sleepMillis(millis) {
    if (millis <= 0)
      return yieldNow;
    else if (!Number.isFinite(millis))
      return never;
    return callback((resume) => {
      const continuation = millis > MAX_TIMER_MILLIS ? this.sleepMillis(millis - MAX_TIMER_MILLIS) : void_;
      const handle = setTimeout(() => resume(continuation), Math.min(millis, MAX_TIMER_MILLIS));
      return sync(() => clearTimeout(handle));
    });
  }
}
var nanosPerMilli = /* @__PURE__ */ BigInt(1e6);
var monotonicNowNanos = /* @__PURE__ */ function() {
  const processHrtime = globalThis.process?.hrtime;
  if (typeof processHrtime?.bigint === "function") {
    return () => processHrtime.bigint();
  }
  if (typeof performance !== "undefined" && typeof performance.now === "function") {
    return () => BigInt(Math.round(performance.now() * 1e6));
  }
  let previous = /* @__PURE__ */ BigInt(0);
  return () => {
    const current = BigInt(Date.now()) * nanosPerMilli;
    if (current > previous) {
      previous = current;
    }
    return previous;
  };
}();
var wallTimeNanos = /* @__PURE__ */ function() {
  const reanchorThresholdNanos = /* @__PURE__ */ BigInt(1e9);
  let origin;
  return () => {
    const monotonic = monotonicNowNanos();
    const wall = BigInt(Date.now()) * nanosPerMilli;
    if (origin === undefined) {
      origin = wall - monotonic;
    } else {
      const projected = origin + monotonic;
      const skew = wall > projected ? wall - projected : projected - wall;
      if (skew > reanchorThresholdNanos) {
        origin = wall - monotonic;
      }
    }
    return origin + monotonic;
  };
}();
var IllegalArgumentErrorTypeId = "~effect/Cause/IllegalArgumentError";
class IllegalArgumentError extends (/* @__PURE__ */ TaggedError("IllegalArgumentError")) {
  [IllegalArgumentErrorTypeId] = IllegalArgumentErrorTypeId;
  constructor(message) {
    super({
      message
    });
  }
}
var AsyncFiberErrorTypeId = "~effect/Cause/AsyncFiberError";
class AsyncFiberError extends (/* @__PURE__ */ TaggedError("AsyncFiberError")) {
  [AsyncFiberErrorTypeId] = AsyncFiberErrorTypeId;
  constructor(fiber) {
    super({
      message: "An asynchronous Effect was executed with Effect.runSync",
      fiber
    });
  }
}
var UnknownErrorTypeId = "~effect/Cause/UnknownError";
class UnknownError extends (/* @__PURE__ */ TaggedError("UnknownError")) {
  [UnknownErrorTypeId] = UnknownErrorTypeId;
  constructor(cause, message) {
    super({
      message,
      cause
    });
  }
}
var ConsoleRef = /* @__PURE__ */ Reference("effect/Console", {
  defaultValue: () => globalThis.console
});
var logLevelToOrder = (level) => {
  switch (level) {
    case "All":
      return Number.MIN_SAFE_INTEGER;
    case "Fatal":
      return 50000;
    case "Error":
      return 40000;
    case "Warn":
      return 30000;
    case "Info":
      return 20000;
    case "Debug":
      return 1e4;
    case "Trace":
      return 0;
    case "None":
      return Number.MAX_SAFE_INTEGER;
  }
};
var LogLevelOrder = /* @__PURE__ */ mapInput(Number2, logLevelToOrder);
var isLogLevelGreaterThan = /* @__PURE__ */ isGreaterThan(LogLevelOrder);
var CurrentLoggers = /* @__PURE__ */ Reference("effect/Logger/CurrentLoggers", {
  defaultValue: () => new Set([defaultLogger, tracerLogger])
});
var LogToStderr = /* @__PURE__ */ Reference("effect/Logger/LogToStderr", {
  defaultValue: constFalse
});
var LoggerTypeId = "~effect/Logger";
var LoggerProto = {
  [LoggerTypeId]: {
    _Message: identity,
    _Output: identity
  },
  pipe() {
    return pipeArguments(this, arguments);
  }
};
var loggerMake = (log) => {
  const self = Object.create(LoggerProto);
  self.log = log;
  return self;
};
var formatLabel = (key) => key.replace(/[\s="]/g, "_");
var formatLogSpan = (self, now) => {
  const label = formatLabel(self[0]);
  return `${label}=${now - self[1]}ms`;
};
var logWithLevel = (level) => (...message) => {
  let cause = undefined;
  for (let i = 0, len = message.length;i < len; i++) {
    const msg = message[i];
    if (isCause(msg)) {
      if (cause) {
        message.splice(i, 1);
      } else {
        message = message.slice(0, i).concat(message.slice(i + 1));
      }
      cause = cause ? causeFromReasons(cause.reasons.concat(msg.reasons)) : msg;
      i--;
    }
  }
  if (cause === undefined) {
    cause = causeEmpty;
  }
  return withFiber((fiber) => {
    const logLevel = level ?? fiber.cache.logLevel;
    if (isLogLevelGreaterThan(fiber.cache.minimumLogLevel, logLevel)) {
      return void_;
    }
    const clock = fiber.getRef(ClockRef);
    const loggers = fiber.getRef(CurrentLoggers);
    if (loggers.size > 0) {
      const date = new Date(clock.currentTimeMillisUnsafe());
      for (const logger of loggers) {
        logger.log({
          cause,
          fiber,
          date,
          logLevel,
          message
        });
      }
    }
    return void_;
  });
};
var colors = {
  bold: "1",
  red: "31",
  green: "32",
  yellow: "33",
  blue: "34",
  cyan: "36",
  white: "37",
  gray: "90",
  black: "30",
  bgBrightRed: "101"
};
var logLevelColors = {
  None: [],
  All: [],
  Trace: [colors.gray],
  Debug: [colors.blue],
  Info: [colors.green],
  Warn: [colors.yellow],
  Error: [colors.red],
  Fatal: [colors.bgBrightRed, colors.black]
};
var defaultDateFormat = (date) => `${date.getHours().toString().padStart(2, "0")}:${date.getMinutes().toString().padStart(2, "0")}:${date.getSeconds().toString().padStart(2, "0")}.${date.getMilliseconds().toString().padStart(3, "0")}`;
var defaultLogger = /* @__PURE__ */ loggerMake(({
  cause,
  date,
  fiber,
  logLevel,
  message
}) => {
  const message_ = Array.isArray(message) ? message.slice() : [message];
  if (cause.reasons.length > 0) {
    message_.push(causePretty(cause));
  }
  const now = date.getTime();
  const spans = fiber.getRef(CurrentLogSpans);
  let spanString = "";
  for (const span of spans) {
    spanString += ` ${formatLogSpan(span, now)}`;
  }
  const annotations = fiber.getRef(CurrentLogAnnotations);
  if (Object.keys(annotations).length > 0) {
    message_.push(annotations);
  }
  const console2 = fiber.getRef(ConsoleRef);
  const log = fiber.getRef(LogToStderr) ? console2.error : console2.log;
  log(`[${defaultDateFormat(date)}] ${logLevel.toUpperCase()} (#${fiber.id})${spanString}:`, ...message_);
});
var tracerLogger = /* @__PURE__ */ loggerMake(({
  cause,
  fiber,
  logLevel,
  message
}) => {
  const clock = fiber.getRef(ClockRef);
  const annotations = fiber.getRef(CurrentLogAnnotations);
  const span = fiber.cache.span;
  if (span === undefined || span._tag === "ExternalSpan" || span.status._tag === "Ended")
    return;
  const attributes = {};
  for (const [key, value] of Object.entries(annotations)) {
    assignProperty(attributes, key, value);
  }
  attributes["effect.fiberId"] = fiber.id;
  attributes["effect.logLevel"] = logLevel.toUpperCase();
  if (cause.reasons.length > 0) {
    attributes["effect.cause"] = causePretty(cause);
  }
  span.event(toStringUnknown(Array.isArray(message) && message.length === 1 ? message[0] : message), clock.currentTimeNanosUnsafe(), attributes);
});

// node_modules/effect/dist/Cause.js
var isFailReason2 = isFailReason;
var fromReasons = causeFromReasons;
var die2 = causeDie;
var map4 = causeMap;
var isDone2 = isDone;
var done2 = done;
var IllegalArgumentError2 = IllegalArgumentError;

// node_modules/effect/dist/Exit.js
var succeed4 = exitSucceed;
var failCause2 = exitFailCause;
var fail4 = exitFail;
var void_2 = exitVoid;
var isSuccess3 = exitIsSuccess;

// node_modules/effect/dist/Scope.js
var makeUnsafe2 = scopeMakeUnsafe;
var close = scopeClose;

// node_modules/effect/dist/internal/dateTime.js
var TypeId5 = "~effect/DateTime";
var TimeZoneTypeId = "~effect/DateTime/TimeZone";
var Proto2 = {
  [TypeId5]: TypeId5,
  pipe() {
    return pipeArguments(this, arguments);
  },
  [NodeInspectSymbol]() {
    return this.toString();
  },
  toJSON() {
    return toDateUtc(this).toJSON();
  }
};
var ProtoUtc = {
  ...Proto2,
  _tag: "Utc",
  [symbol]() {
    return number(this.epochMilliseconds);
  },
  [symbol2](that) {
    return isDateTime(that) && that._tag === "Utc" && this.epochMilliseconds === that.epochMilliseconds;
  },
  toString() {
    return `DateTime.Utc(${toDateUtc(this).toJSON()})`;
  }
};
var ProtoZoned = {
  ...Proto2,
  _tag: "Zoned",
  [symbol]() {
    return combine(number(this.epochMilliseconds))(hash(this.zone));
  },
  [symbol2](that) {
    return isDateTime(that) && that._tag === "Zoned" && this.epochMilliseconds === that.epochMilliseconds && equals(this.zone, that.zone);
  },
  toString() {
    return `DateTime.Zoned(${formatIsoZoned(this)})`;
  }
};
var ProtoTimeZone = {
  [TimeZoneTypeId]: TimeZoneTypeId,
  [NodeInspectSymbol]() {
    return this.toString();
  }
};
var ProtoTimeZoneNamed = {
  ...ProtoTimeZone,
  _tag: "Named",
  [symbol]() {
    return string(`Named:${this.id}`);
  },
  [symbol2](that) {
    return isTimeZone(that) && that._tag === "Named" && this.id === that.id;
  },
  toString() {
    return `TimeZone.Named(${this.id})`;
  },
  toJSON() {
    return {
      _id: "TimeZone",
      _tag: "Named",
      id: this.id
    };
  }
};
var ProtoTimeZoneOffset = {
  ...ProtoTimeZone,
  _tag: "Offset",
  [symbol]() {
    return string(`Offset:${this.offset}`);
  },
  [symbol2](that) {
    return isTimeZone(that) && that._tag === "Offset" && this.offset === that.offset;
  },
  toString() {
    return `TimeZone.Offset(${offsetToString(this.offset)})`;
  },
  toJSON() {
    return {
      _id: "TimeZone",
      _tag: "Offset",
      offset: this.offset
    };
  }
};
var isDateTime = (u) => hasProperty(u, TypeId5);
var isTimeZone = (u) => hasProperty(u, TimeZoneTypeId);
var isUtc = (self) => self._tag === "Utc";
var makeUtc = (epochMillis) => {
  const self = Object.create(ProtoUtc);
  self.epochMilliseconds = epochMillis;
  Object.defineProperty(self, "partsUtc", {
    value: undefined,
    enumerable: false,
    writable: true
  });
  return self;
};
var fromDateUnsafe = (date) => {
  const epochMillis = date.getTime();
  if (Number.isNaN(epochMillis)) {
    throw new IllegalArgumentError2("Invalid date");
  }
  return makeUtc(epochMillis);
};
var makeUnsafe3 = (input) => {
  if (isDateTime(input)) {
    return input;
  } else if (input instanceof Date) {
    return fromDateUnsafe(input);
  } else if (typeof input === "object") {
    if ("epochMilliseconds" in input) {
      return fromDateUnsafe(new Date(input.epochMilliseconds));
    }
    const date = new Date(0);
    setPartsDate(date, input);
    return fromDateUnsafe(date);
  } else if (typeof input === "string" && !hasZone(input)) {
    return fromDateUnsafe(new Date(input + "Z"));
  }
  return fromDateUnsafe(new Date(input));
};
var hasZone = (input) => /Z|GMT|[+-]\d{2}$|[+-]\d{2}:?\d{2}$|\]$/.test(input) || /z$|gmt$/i.test(input);
var minEpochMillis = -8640000000000000 + 12 * 60 * 60 * 1000;
var maxEpochMillis = 8640000000000000 - 14 * 60 * 60 * 1000;
var make5 = /* @__PURE__ */ liftThrowable(makeUnsafe3);
var toUtc = (self) => makeUtc(self.epochMilliseconds);
var toDateUtc = (self) => new Date(self.epochMilliseconds);
var toDate = (self) => {
  if (self._tag === "Utc") {
    return new Date(self.epochMilliseconds);
  } else if (self.zone._tag === "Offset") {
    return new Date(self.epochMilliseconds + self.zone.offset);
  } else if (self.adjustedEpochMilliseconds !== undefined) {
    return new Date(self.adjustedEpochMilliseconds);
  }
  let bc = false;
  const parts = self.zone.format.formatToParts(self.epochMilliseconds).filter((_) => {
    if (_.type === "era") {
      bc = _.value === "BC";
      return false;
    }
    return _.type !== "literal";
  });
  const year = Number(parts[2].value);
  const date = new Date(0);
  date.setUTCFullYear(bc ? 1 - year : year, Number(parts[0].value) - 1, Number(parts[1].value));
  date.setUTCHours(Number(parts[3].value), Number(parts[4].value), Number(parts[5].value), parts[6]?.type === "fractionalSecond" ? Number(parts[6].value) : (self.epochMilliseconds % 1000 + 1000) % 1000);
  self.adjustedEpochMilliseconds = date.getTime();
  return date;
};
var zonedOffset = (self) => {
  const date = toDate(self);
  return date.getTime() - toEpochMillis(self);
};
var offsetToString = (offset) => {
  const abs = Math.abs(offset);
  let hours = Math.floor(abs / (60 * 60 * 1000));
  let minutes = Math.round(abs % (60 * 60 * 1000) / (60 * 1000));
  if (minutes === 60) {
    hours += 1;
    minutes = 0;
  }
  return `${offset < 0 ? "-" : "+"}${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`;
};
var zonedOffsetIso = (self) => offsetToString(zonedOffset(self));
var toEpochMillis = (self) => self.epochMilliseconds;
var setPartsDate = (date, parts) => {
  if (parts.year !== undefined || parts.month !== undefined || parts.day !== undefined) {
    date.setUTCFullYear(parts.year ?? date.getUTCFullYear(), parts.month !== undefined ? parts.month - 1 : date.getUTCMonth(), parts.day ?? date.getUTCDate());
  }
  if (parts.weekDay !== undefined) {
    const diff = parts.weekDay - date.getUTCDay();
    date.setUTCDate(date.getUTCDate() + diff);
  }
  if (parts.hour !== undefined) {
    date.setUTCHours(parts.hour);
  }
  if (parts.minute !== undefined) {
    date.setUTCMinutes(parts.minute);
  }
  if (parts.second !== undefined) {
    date.setUTCSeconds(parts.second);
  }
  if (parts.millisecond !== undefined) {
    date.setUTCMilliseconds(parts.millisecond);
  }
};
var constDayMillis = 24 * 60 * 60 * 1000;
var formatIso = (self) => toDateUtc(self).toISOString();
var formatIsoOffset = (self) => {
  const date = toDate(self);
  return self._tag === "Utc" ? date.toISOString() : `${date.toISOString().slice(0, -1)}${zonedOffsetIso(self)}`;
};
var formatIsoZoned = (self) => self.zone._tag === "Offset" ? formatIsoOffset(self) : `${formatIsoOffset(self)}[${self.zone.id}]`;

// node_modules/effect/dist/String.js
var String2 = globalThis.String;
var trim = (self) => self.trim();

// node_modules/effect/dist/Pull.js
var catchDone = /* @__PURE__ */ dual(2, (effect, f) => catchCauseFilter(effect, filterDoneLeftover, (l) => f(l)));
var isDoneFailure = (failure) => failure._tag === "Fail" && isDone2(failure.error);
var filterDone = (cause) => {
  let done;
  let hasFailure = false;
  for (const reason of cause.reasons) {
    if (isDoneFailure(reason)) {
      done ??= reason.error;
    } else if (reason._tag !== "Interrupt") {
      hasFailure = true;
    }
  }
  if (done === undefined)
    return fail2(cause);
  return hasFailure ? fail2(fromReasons(cause.reasons.filter((reason) => !isDoneFailure(reason)))) : succeed2(done);
};
var filterDoneLeftover = (cause) => {
  const done = filterDone(cause);
  return isFailure2(done) ? done : succeed2(done.success.value);
};

// node_modules/effect/dist/Effect.js
var whileLoop2 = whileLoop;
var promise2 = promise;
var tryPromise2 = tryPromise;
var succeed5 = succeed3;
var suspend2 = suspend;
var sync2 = sync;
var void_3 = void_;
var gen2 = gen;
var fail5 = fail3;
var failCauseSync2 = failCauseSync;
var die3 = die;
var try_2 = try_;
var fromResult2 = fromResult;
var flatMap2 = flatMap;
var exit2 = exit;
var catch_2 = catch_;
var catchCause2 = catchCause;
var mapError2 = mapError;
var orDie2 = orDie;
var addFinalizer2 = addFinalizer;
var onExit2 = onExit;
var forever2 = forever;
var forkScoped2 = forkScoped;
var runFork2 = runFork;
var runPromise2 = runPromise;
var runSyncExit2 = runSyncExit;
var logWarning = /* @__PURE__ */ logWithLevel("Warn");
var logInfo = /* @__PURE__ */ logWithLevel("Info");
var mapEager2 = mapEager;
var mapErrorEager2 = mapErrorEager;
var mapBothEager2 = mapBothEager;
var flatMapEager2 = flatMapEager;
var fnUntracedEager2 = fnUntracedEager;

// node_modules/effect/dist/encoding/Base64.js
var encode = (input) => encodeBytes(typeof input === "string" ? encoder.encode(input) : input);
var decode = (str) => {
  const stripped = stripCrlf(str);
  const length = stripped.length;
  if (length % 4 !== 0) {
    return fail2(new EncodingError({
      kind: "Decode",
      module: "Base64",
      input: stripped,
      message: `Length must be a multiple of 4, but is ${length}`
    }));
  }
  const index = stripped.indexOf("=");
  if (index !== -1 && (index < length - 2 || index === length - 2 && stripped[length - 1] !== "=")) {
    return fail2(new EncodingError({
      kind: "Decode",
      module: "Base64",
      input: stripped,
      message: "Found a '=' character, but it is not at the end"
    }));
  }
  try {
    const missingOctets = stripped.endsWith("==") ? 2 : stripped.endsWith("=") ? 1 : 0;
    const result = new Uint8Array(3 * (length / 4) - missingOctets);
    for (let i = 0, j = 0;i < length; i += 4, j += 3) {
      const buffer = getCode(stripped.charCodeAt(i)) << 18 | getCode(stripped.charCodeAt(i + 1)) << 12 | getCode(stripped.charCodeAt(i + 2)) << 6 | getCode(stripped.charCodeAt(i + 3));
      result[j] = buffer >> 16;
      result[j + 1] = buffer >> 8 & 255;
      result[j + 2] = buffer & 255;
    }
    return succeed2(result);
  } catch (cause) {
    return fail2(new EncodingError({
      kind: "Decode",
      module: "Base64",
      input: stripped,
      message: cause instanceof Error ? cause.message : "Invalid input"
    }));
  }
};
var encodeBytes = (bytes) => {
  const length = bytes.length;
  const toBase64 = Uint8Array.prototype.toBase64;
  if (length >= 32 && typeof toBase64 === "function")
    return toBase64.call(bytes);
  return length < 128 ? encodeShort(bytes) : encodeLong(bytes);
};
var encodeShort = (bytes) => {
  const length = bytes.length;
  let result = "";
  let i;
  for (i = 2;i < length; i += 3) {
    result += alphabet[bytes[i - 2] >> 2];
    result += alphabet[(bytes[i - 2] & 3) << 4 | bytes[i - 1] >> 4];
    result += alphabet[(bytes[i - 1] & 15) << 2 | bytes[i] >> 6];
    result += alphabet[bytes[i] & 63];
  }
  if (i === length + 1) {
    result += alphabet[bytes[i - 2] >> 2];
    result += alphabet[(bytes[i - 2] & 3) << 4];
    result += "==";
  }
  if (i === length) {
    result += alphabet[bytes[i - 2] >> 2];
    result += alphabet[(bytes[i - 2] & 3) << 4 | bytes[i - 1] >> 4];
    result += alphabet[(bytes[i - 1] & 15) << 2];
    result += "=";
  }
  return result;
};
var encodeLong = (bytes) => {
  const length = bytes.length;
  const result = new Uint8Array(Math.ceil(length / 3) * 4);
  let i;
  let j = 0;
  for (i = 2;i < length; i += 3, j += 4) {
    result[j] = alphabetCodes[bytes[i - 2] >> 2];
    result[j + 1] = alphabetCodes[(bytes[i - 2] & 3) << 4 | bytes[i - 1] >> 4];
    result[j + 2] = alphabetCodes[(bytes[i - 1] & 15) << 2 | bytes[i] >> 6];
    result[j + 3] = alphabetCodes[bytes[i] & 63];
  }
  if (i === length + 1) {
    result[j] = alphabetCodes[bytes[i - 2] >> 2];
    result[j + 1] = alphabetCodes[(bytes[i - 2] & 3) << 4];
    result[j + 2] = paddingCode;
    result[j + 3] = paddingCode;
  }
  if (i === length) {
    result[j] = alphabetCodes[bytes[i - 2] >> 2];
    result[j + 1] = alphabetCodes[(bytes[i - 2] & 3) << 4 | bytes[i - 1] >> 4];
    result[j + 2] = alphabetCodes[(bytes[i - 1] & 15) << 2];
    result[j + 3] = paddingCode;
  }
  return decoder.decode(result);
};
var encoder = /* @__PURE__ */ new TextEncoder;
var decoder = /* @__PURE__ */ new TextDecoder;
var stripCrlf = (str) => str.replace(/[\n\r]/g, "");
var alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
var alphabetCodes = /* @__PURE__ */ encoder.encode(alphabet);
var paddingCode = 61;
var codes = /* @__PURE__ */ new Uint8Array(123).fill(255);
for (let i = 0;i < alphabet.length; i++)
  codes[/* @__PURE__ */ alphabet.charCodeAt(i)] = i;
codes[61] = 0;
var getCode = (charCode) => {
  if (charCode >= codes.length || codes[charCode] === 255) {
    throw new TypeError(`Invalid character ${String.fromCharCode(charCode)}`);
  }
  return codes[charCode];
};

// node_modules/effect/dist/encoding/Base64Url.js
var encode2 = (input) => encode(input).replace(/=/g, "").replace(/\+/g, "-").replace(/\//g, "_");
var decode2 = (str) => {
  const stripped = str.replace(/[\n\r]/g, "");
  const length = stripped.length;
  const padded = stripped.endsWith("=");
  if (padded ? length % 4 !== 0 : length % 4 === 1) {
    return fail2(new EncodingError({
      module: "Base64Url",
      kind: "Decode",
      input: stripped,
      message: padded ? `Padded length should be a multiple of 4, but is ${length}` : `Unpadded length should not be 1 more than a multiple of 4, but is ${length}`
    }));
  }
  if (!/^[-_A-Z0-9]*?={0,2}$/i.test(stripped)) {
    return fail2(new EncodingError({
      module: "Base64Url",
      kind: "Decode",
      input: stripped,
      message: "Invalid input"
    }));
  }
  let sanitized = length % 4 === 2 ? `${stripped}==` : length % 4 === 3 ? `${stripped}=` : stripped;
  sanitized = sanitized.replace(/-/g, "+").replace(/_/g, "/");
  return decode(sanitized);
};
var decodeString = (str) => map(decode2(str), (_) => decoder2.decode(_));
var decoder2 = /* @__PURE__ */ new TextDecoder;

// node_modules/effect/dist/DateTime.js
var isDateTime2 = isDateTime;
var isUtc2 = isUtc;
var makeUnsafe4 = makeUnsafe3;
var make6 = make5;
var toUtc2 = toUtc;
var toEpochMillis2 = toEpochMillis;
var formatIso2 = formatIso;

// node_modules/effect/dist/internal/schema/annotations.js
function resolve(ast) {
  return ast.checks ? ast.checks[ast.checks.length - 1].annotations : ast.annotations;
}
var STRUCTURAL_ANNOTATION_KEY = "~structural";
var SENTINELS_ANNOTATION_KEY = "~sentinels";
var CONSTRUCTOR_ANNOTATION_KEY = "~constructor";
var getExpected = /* @__PURE__ */ memoize((ast) => {
  const identifier = resolve(ast)?.identifier;
  if (typeof identifier === "string")
    return identifier;
  return ast.getExpected(getExpected);
});

// node_modules/effect/dist/internal/schema/parser.js
var missing = /* @__PURE__ */ Symbol();
var succeed6 = succeed4;
var missingExit = /* @__PURE__ */ succeed6(missing);
var sameExit = /* @__PURE__ */ succeed6(missing);
var toOption = (value) => value === missing ? none2() : some2(value);
var fromOptionExit = (option) => option._tag === "None" ? missingExit : succeed6(option.value);

// node_modules/effect/dist/SchemaIssue.js
var TypeId6 = "~effect/SchemaIssue/Issue";
function isIssue(u) {
  return hasProperty(u, TypeId6) && u[TypeId6] === TypeId6;
}
function hasInput(issue) {
  return Object.hasOwn(issue, "input");
}

class IssueNodeImpl {
  [TypeId6] = TypeId6;
  constructor(input, options) {
    if (options?.reportInput === true && input !== missing) {
      this.input = input;
    }
  }
}
var Filter = class extends IssueNodeImpl {
  _tag = "Filter";
  filter;
  issue;
  constructor(filter, issue, input, options) {
    super(input, options);
    this.filter = filter;
    this.issue = issue;
  }
};
var Encoding = class extends IssueNodeImpl {
  _tag = "Encoding";
  ast;
  issue;
  constructor(ast, issue, input, options) {
    super(input, options);
    this.ast = ast;
    this.issue = issue;
  }
};
var Pointer = class extends IssueNodeImpl {
  _tag = "Pointer";
  path;
  issue;
  constructor(path, issue) {
    super();
    this.path = path;
    this.issue = issue;
  }
};
var MissingKey = class extends IssueNodeImpl {
  _tag = "MissingKey";
  annotations;
  constructor(annotations) {
    super();
    this.annotations = annotations;
  }
};
var UnexpectedKey = class extends IssueNodeImpl {
  _tag = "UnexpectedKey";
  ast;
  constructor(ast, input, options) {
    super(input, options);
    this.ast = ast;
  }
};
var Composite = class extends IssueNodeImpl {
  _tag = "Composite";
  ast;
  issues;
  constructor(ast, issues, input, options) {
    super(input, options);
    this.ast = ast;
    this.issues = issues;
  }
};
var InvalidType = class extends IssueNodeImpl {
  _tag = "InvalidType";
  ast;
  constructor(ast, input, options) {
    super(input, options);
    this.ast = ast;
  }
};
var InvalidValue = class extends IssueNodeImpl {
  _tag = "InvalidValue";
  annotations;
  constructor(annotations, input, options) {
    super(input, options);
    this.annotations = annotations;
  }
};
var Forbidden = class extends IssueNodeImpl {
  _tag = "Forbidden";
  annotations;
  constructor(annotations, input, options) {
    super(input, options);
    this.annotations = annotations;
  }
};
var AnyOf = class extends IssueNodeImpl {
  _tag = "AnyOf";
  ast;
  issues;
  constructor(ast, issues, input, options) {
    super(input, options);
    this.ast = ast;
    this.issues = issues;
  }
};
var OneOf = class extends IssueNodeImpl {
  _tag = "OneOf";
  ast;
  successes;
  constructor(ast, successes, input, options) {
    super(input, options);
    this.ast = ast;
    this.successes = successes;
  }
};
function makeFilterIssue(entry, input, options) {
  if (isIssue(entry)) {
    return entry;
  }
  if (typeof entry === "string") {
    return new InvalidValue({
      message: entry
    }, input, options);
  }
  const inner = typeof entry.issue === "string" ? new InvalidValue({
    message: entry.issue
  }, input, options) : entry.issue;
  return new Pointer(entry.path, inner);
}
function makeSingle(out, input, options) {
  if (out === undefined) {
    return;
  }
  if (typeof out === "boolean") {
    return out ? undefined : new InvalidValue(undefined, input, options);
  }
  return makeFilterIssue(out, input, options);
}
function normalizeFilterOutput(ast, out, input, options) {
  if (Array.isArray(out)) {
    if (!isReadonlyArrayNonEmpty(out)) {
      return;
    }
    return out.length === 1 ? makeFilterIssue(out[0], input, options) : new Composite(ast, map2(out, (entry) => makeFilterIssue(entry, input, options)), input, options);
  }
  return makeSingle(out, input, options);
}
var defaultLeafHook = (issue) => {
  const message = findMessage(issue);
  if (message !== undefined)
    return message;
  switch (issue._tag) {
    case "InvalidType":
      return getExpectedMessage(getExpected(issue.ast), issue);
    case "InvalidValue": {
      const expected = findExpected(issue);
      if (expected !== undefined)
        return getExpectedMessage(expected, issue);
      const input = formatInput(issue);
      return input === undefined ? "Expected a valid value" : `Invalid data ${input}`;
    }
    case "MissingKey":
      return "Missing key";
    case "UnexpectedKey": {
      const input = formatInput(issue);
      return input === undefined ? "Expected no excess property" : `Unexpected key with value ${input}`;
    }
    case "Forbidden":
      return "Forbidden operation";
    case "OneOf": {
      const input = formatInput(issue);
      return input === undefined ? "Expected exactly one member to match" : `Expected exactly one member to match the input ${input}`;
    }
  }
};
var defaultCheckHook = (issue) => findMessage(issue) ?? findMessage(issue.issue);
function formatInput(issue) {
  return hasInput(issue) ? format(issue.input) : undefined;
}
function findExpected(issue) {
  const expected = issue.annotations?.expected;
  return typeof expected === "string" ? expected : undefined;
}
function getExpectedMessage(expected, issue) {
  const input = formatInput(issue);
  return input === undefined ? `Expected ${expected}` : `Expected ${expected}, got ${input}`;
}
function getFilterMessage(issue, checkHook) {
  const message = checkHook(issue);
  if (message !== undefined || issue.issue._tag !== "InvalidValue")
    return message;
  const expected = findExpected(issue.issue);
  return expected === undefined ? getExpectedMessage(formatCheck(issue.filter), issue) : getExpectedMessage(expected, issue.issue);
}
function formatCheck(check) {
  const expected = check.annotations?.expected;
  if (typeof expected === "string")
    return expected;
  switch (check._tag) {
    case "Filter":
      return "<filter>";
    case "FilterGroup":
      return check.checks.map((check) => formatCheck(check)).join(" & ");
  }
}
function makeFormatterDefault() {
  return (issue) => formatIssue(issue, "");
}
var defaultFormatter = /* @__PURE__ */ makeFormatterDefault();
function formatIssue(issue, path, messageOverride) {
  let message;
  switch (issue._tag) {
    case "Filter":
      return formatIssue(issue.issue, path, messageOverride ?? getFilterMessage(issue, defaultCheckHook));
    case "Encoding":
      return formatIssue(issue.issue, path, messageOverride);
    case "Pointer":
      return formatIssue(issue.issue, path + formatPath(issue.path), messageOverride);
    case "Composite":
    case "AnyOf": {
      if (issue._tag === "Composite" || issue.issues.length > 0) {
        return issue.issues.map((issue) => formatIssue(issue, path, messageOverride)).join(`
`);
      }
      message = messageOverride ?? findMessage(issue) ?? getExpectedMessage(getExpected(issue.ast), issue);
      break;
    }
    default:
      message = messageOverride ?? defaultLeafHook(issue);
      break;
  }
  return path ? `${message}
  at ${path}` : message;
}
function findMessage(issue) {
  if (issue._tag === "Pointer" || issue._tag === "Composite")
    return;
  if (issue._tag === "Encoding")
    return findMessage(issue.issue);
  const annotations = issue._tag === "Filter" ? issue.filter.annotations : ("annotations" in issue) ? issue.annotations : issue.ast.annotations;
  const message = annotations?.[issue._tag === "MissingKey" ? "messageMissingKey" : issue._tag === "UnexpectedKey" ? "messageUnexpectedKey" : "message"];
  if (typeof message === "string")
    return message;
}

// node_modules/effect/dist/internal/schema/cause.js
function getSchemaIssue(cause) {
  let issue;
  for (const reason of cause.reasons) {
    if (!isFailReason2(reason) || !isIssue(reason.error)) {
      return;
    }
    issue ??= reason.error;
  }
  return issue;
}
function getSchemaIssueOrThrow(cause, message) {
  const issue = getSchemaIssue(cause);
  if (issue === undefined) {
    throw new Error(message, {
      cause
    });
  }
  return issue;
}

// node_modules/effect/dist/SchemaGetter.js
var makeGetter = (fields) => Object.assign(Object.create(Prototype), fields);
function fail6(f) {
  return transformOptionalEffect((oe, options) => fail5(f(oe, options)));
}
function forbidden(message) {
  return fail6((oe, options) => {
    const annotations = {
      message: message(oe)
    };
    return isSome2(oe) ? new Forbidden(annotations, oe.value, options) : new Forbidden(annotations);
  });
}
var forbiddenEncoding = /* @__PURE__ */ forbidden(() => "Encoding is not supported");
var passthrough_ = /* @__PURE__ */ makeGetter({
  _tag: "Passthrough"
});
function passthrough() {
  return passthrough_;
}
function transform(f) {
  return makeGetter({
    _tag: "Transform",
    transform: f
  });
}
function transformEffect(f) {
  return makeGetter({
    _tag: "TransformEffect",
    transform: f
  });
}
function transformOptional(f) {
  return makeGetter({
    _tag: "TransformOptional",
    transform: f
  });
}
function transformOptionalEffect(f) {
  return makeGetter({
    _tag: "TransformOptionalEffect",
    transform: f
  });
}
function String3() {
  return transform(globalThis.String);
}
function Number3() {
  return transform(globalThis.Number);
}
function trim2() {
  return transform(trim);
}
function parseJson(options) {
  return transformEffect((input, parseOptions) => try_2({
    try: () => JSON.parse(input, options?.reviver),
    catch: () => new InvalidValue({
      expected: "a valid JSON string"
    }, input, parseOptions)
  }));
}
function stringifyJson(options) {
  return transformEffect((input, parseOptions) => try_2({
    try: () => {
      const output = JSON.stringify(input, options?.replacer, options?.space);
      if (output === undefined) {
        throw new TypeError("Value cannot be represented as JSON");
      }
      return output;
    },
    catch: () => new InvalidValue({
      expected: "a JSON-serializable value"
    }, input, parseOptions)
  }));
}
function encodeBase64() {
  return transform(encode);
}
function decodeBase64() {
  return transformEffect((input, options) => mapErrorEager2(fromResult2(decode(input)), () => new InvalidValue({
    expected: "a valid Base64 string"
  }, input, options)));
}

// node_modules/effect/dist/internal/schema/content.js
var ContentTypeId = /* @__PURE__ */ Symbol.for("~effect/Schema/content");
function setContent(operation, content) {
  Object.defineProperty(operation, ContentTypeId, {
    value: content
  });
  return operation;
}

// node_modules/effect/dist/SchemaTransformation.js
var TypeId7 = "~effect/SchemaTransformation/Transformation";
var Transformation = class extends Class {
  [TypeId7] = TypeId7;
  _tag = "Transformation";
  decode;
  encode;
  constructor(decode, encode) {
    super();
    this.decode = decode;
    this.encode = encode;
  }
  flip() {
    return new Transformation(this.encode, this.decode);
  }
};
function isTransformation(u) {
  return hasProperty(u, TypeId7) && u[TypeId7] === TypeId7;
}
var makeTransformation = (options) => {
  if (isTransformation(options)) {
    return options;
  }
  return new Transformation(options.decode, options.encode);
};
function transformEffect2(options) {
  return new Transformation(transformEffect(options.decode), transformEffect(options.encode));
}
function transform2(options) {
  return new Transformation(transform(options.decode), transform(options.encode));
}
function trim3() {
  return new Transformation(trim2(), passthrough());
}
var passthrough_2 = /* @__PURE__ */ new Transformation(/* @__PURE__ */ passthrough(), /* @__PURE__ */ passthrough());
function passthrough2() {
  return passthrough_2;
}
var numberFromString = /* @__PURE__ */ new Transformation(/* @__PURE__ */ Number3(), /* @__PURE__ */ String3());
var isJsonError = (input) => isObject(input) && typeof input["message"] === "string";
var decodeJsonError = (input) => {
  const hasCause = Object.hasOwn(input, "cause");
  const err = hasCause ? new Error(input.message, {
    cause: decodeDefect(input.cause)
  }) : new Error(input.message);
  if (typeof input.name === "string" && input.name !== "Error")
    err.name = input.name;
  if (typeof input.stack === "string")
    err.stack = input.stack;
  return err;
};
var encodeUnknownAsJson = (input) => {
  try {
    const json = formatJson(input);
    return json === undefined ? format(input) : JSON.parse(json);
  } catch {
    return format(input);
  }
};
var encodeJsonError = (input, options, encodeDefect) => {
  const encoded = {
    name: input.name,
    message: typeof input.message === "string" ? input.message : ""
  };
  if (options?.includeStack && typeof input.stack === "string") {
    encoded.stack = input.stack;
  }
  if (!options?.excludeCause && input.cause !== undefined) {
    encoded.cause = encodeDefect(input.cause);
  }
  return encoded;
};
var makeEncodeDefect = (options) => {
  const seen = new WeakSet;
  const encode = (input) => {
    if (isError(input)) {
      if (seen.has(input)) {
        return "[Circular]";
      }
      seen.add(input);
      const encoded = encodeJsonError(input, options, encode);
      seen.delete(input);
      return encoded;
    }
    return encodeUnknownAsJson(input);
  };
  return encode;
};
var decodeDefect = (input) => isJsonError(input) ? decodeJsonError(input) : input;
var defectFromJson = (options) => transform2({
  decode: decodeDefect,
  encode: makeEncodeDefect(options)
});
var urlFromString = /* @__PURE__ */ transformEffect2({
  decode: (s, options) => URL.canParse(s) ? succeed5(new URL(s)) : fail5(new InvalidValue({
    expected: "a valid URL string"
  }, s, options)),
  encode: (url) => succeed5(url.href)
});
var uint8ArrayFromBase64String = /* @__PURE__ */ new Transformation(/* @__PURE__ */ decodeBase64(), /* @__PURE__ */ encodeBase64());
function fromJsonString(options) {
  return new Transformation(parseJson(options ?? {}), setContent(stringifyJson(options), {
    mediaType: "application/json",
    preserveSchema: options?.reviver === undefined && options?.replacer === undefined
  }));
}

// node_modules/effect/dist/SchemaAST.js
function makeGuard(tag) {
  return (ast) => ast._tag === tag;
}
var isDeclaration = /* @__PURE__ */ makeGuard("Declaration");
var isNever2 = /* @__PURE__ */ makeGuard("Never");
var isLiteral = /* @__PURE__ */ makeGuard("Literal");
var isUniqueSymbol = /* @__PURE__ */ makeGuard("UniqueSymbol");
var isArrays = /* @__PURE__ */ makeGuard("Arrays");
var isObjects = /* @__PURE__ */ makeGuard("Objects");
var isUnion = /* @__PURE__ */ makeGuard("Union");
var isSuspend = /* @__PURE__ */ makeGuard("Suspend");
var Link = class {
  to;
  transformation;
  constructor(to, transformation) {
    this.to = to;
    this.transformation = transformation;
  }
};
var defaultParseOptions = {};
var Context = class {
  isOptional;
  isMutable;
  constructorDefault;
  annotations;
  constructor(isOptional, isMutable, constructorDefault = undefined, annotations = undefined) {
    this.isOptional = isOptional;
    this.isMutable = isMutable;
    this.constructorDefault = constructorDefault;
    this.annotations = annotations;
  }
};
var TypeId8 = "~effect/Schema";

class ASTNodeImpl {
  [TypeId8] = TypeId8;
  annotations;
  checks;
  encoding;
  context;
  constructor(annotations = undefined, checks = undefined, encoding = undefined, context = undefined) {
    this.annotations = annotations;
    this.checks = checks;
    this.encoding = encoding;
    this.context = context;
  }
  toString() {
    return `<${this._tag}>`;
  }
}
var Declaration = class extends ASTNodeImpl {
  _tag = "Declaration";
  typeParameters;
  run;
  encodingChecks;
  encodingRun;
  constructor(typeParameters, run, annotations, checks, encoding, context, encodingChecks, encodingRun) {
    super(annotations, checks, encoding, context);
    this.typeParameters = typeParameters;
    this.run = run;
    this.encodingChecks = encodingChecks;
    this.encodingRun = encodingRun;
  }
  getParser() {
    let run;
    return (input, options) => {
      if (input === missing)
        return missingExit;
      run ??= this.run(this.typeParameters);
      try {
        return run(input, this, options);
      } catch (error) {
        return die3(error);
      }
    };
  }
  _rebuild(recur, checks, encodingChecks, run, encodingRun) {
    const tps = mapOrSame(this.typeParameters, recur);
    return tps === this.typeParameters && checks === this.checks && encodingChecks === this.encodingChecks && run === this.run && encodingRun === this.encodingRun ? this : new Declaration(tps, run, this.annotations, checks, undefined, this.context, encodingChecks, encodingRun);
  }
  recur(recur) {
    return this._rebuild(recur, this.checks, this.encodingChecks, this.run, this.encodingRun);
  }
  flip(recur) {
    return this._rebuild(recur, this.encodingChecks, this.checks, this.encodingRun ?? this.run, this.run);
  }
  getExpected() {
    const expected = this.annotations?.expected;
    if (typeof expected === "string")
      return expected;
    return "<Declaration>";
  }
};
var Null = class extends ASTNodeImpl {
  _tag = "Null";
  getParser() {
    return fromConst(this, null);
  }
  getExpected() {
    return "null";
  }
};
var null_ = /* @__PURE__ */ new Null;
var Undefined = class extends ASTNodeImpl {
  _tag = "Undefined";
  getParser() {
    return fromConst(this, undefined);
  }
  toCodecJson() {
    return replaceEncoding(this, [undefinedToNull]);
  }
  getExpected() {
    return "undefined";
  }
};
var undefinedToNull = /* @__PURE__ */ new Link(null_, /* @__PURE__ */ new Transformation(/* @__PURE__ */ transform(() => {
  return;
}), /* @__PURE__ */ transform(() => null)));
var undefined_2 = /* @__PURE__ */ new Undefined;
var Any = class extends ASTNodeImpl {
  _tag = "Any";
  getParser() {
    return fromRefinement(this, isUnknown);
  }
  getExpected() {
    return "any";
  }
};
var any = /* @__PURE__ */ new Any;
var Unknown = class extends ASTNodeImpl {
  _tag = "Unknown";
  getParser() {
    return fromRefinement(this, isUnknown);
  }
  getExpected() {
    return "unknown";
  }
};
var unknown = /* @__PURE__ */ new Unknown;
function formatTemplateLiteralPath(path) {
  return typeof path === "number" ? `parts[${path}]` : path;
}
function isTemplateLiteralPart(ast, path, validated) {
  if (validated.has(ast))
    return true;
  if (ast.encoding) {
    throw new Error(`TemplateLiteral parts cannot have an encoding at ${formatTemplateLiteralPath(path)}`);
  }
  let valid;
  switch (ast._tag) {
    case "String":
    case "Number":
    case "BigInt":
      valid = true;
      break;
    case "Literal":
      valid = !ast.checks;
      break;
    case "TemplateLiteral": {
      const currentPath = formatTemplateLiteralPath(path);
      valid = !ast.checks && ast.parts.every((part, index) => isTemplateLiteralPart(part, `${currentPath}.parts[${index}]`, validated));
      break;
    }
    case "Union": {
      const currentPath = formatTemplateLiteralPath(path);
      valid = !ast.checks && ast.types.every((part, index) => isTemplateLiteralPart(part, `${currentPath}.types[${index}]`, validated));
      break;
    }
    default:
      return false;
  }
  if (valid)
    validated.add(ast);
  return valid;
}
var TemplateLiteral = class extends ASTNodeImpl {
  _tag = "TemplateLiteral";
  parts;
  encodedParts;
  literals;
  suffixLengths;
  constructor(parts, annotations, checks, encoding, context) {
    super(annotations, checks, encoding, context);
    const encodedParts = [];
    const literals = [];
    const validated = new Set;
    for (let index = 0;index < parts.length; index++) {
      const part = parts[index];
      if (!isTemplateLiteralPart(part, index, validated)) {
        throw new Error(`Invalid TemplateLiteral part ${part._tag}`);
      }
      encodedParts.push(part);
      literals.push(part._tag === "Literal" ? globalThis.String(part.literal) : undefined);
    }
    const suffixLengths = new Array(encodedParts.length + 1);
    suffixLengths[encodedParts.length] = 0;
    for (let i = encodedParts.length - 1;i >= 0; i--) {
      suffixLengths[i] = suffixLengths[i + 1] + (literals[i]?.length ?? 0);
    }
    this.parts = parts;
    this.encodedParts = encodedParts;
    this.literals = literals;
    this.suffixLengths = suffixLengths;
  }
  getParser(compile) {
    const tuple = new Arrays(false, this.parts.map(partFromString), []);
    const parser = compile(decodeTo(string2, tuple, templateLiteralTransformation(this)));
    return (input, options) => {
      if (input === missing)
        return missingExit;
      const result = parser(input, options);
      if (result._tag === "Success") {
        return sameExit;
      }
      return mapBothEager2(result, {
        onSuccess: () => input,
        onFailure: (issue) => new Composite(this, [issue], input, options)
      });
    };
  }
  getExpected() {
    return "string";
  }
  matchPart(s, options) {
    return segmentTemplateLiteralParts(this, s, options) === undefined ? undefined : s;
  }
};
function templateLiteralTransformation(template) {
  return new Transformation(transformEffect((s, options) => {
    const segments = segmentTemplateLiteralParts(template, s, options);
    if (segments)
      return succeed5(segments);
    return fail5(new InvalidValue({
      expected: "a string matching template literal parts"
    }, s, options));
  }), transform((parts) => parts.join("")));
}
var Literal = class extends ASTNodeImpl {
  _tag = "Literal";
  literal;
  constructor(literal, annotations, checks, encoding, context) {
    super(annotations, checks, encoding, context);
    if (typeof literal === "number" && !globalThis.Number.isFinite(literal)) {
      throw new Error(`A numeric literal must be finite, got ${format(literal)}`);
    }
    this.literal = literal;
  }
  getParser() {
    return fromConst(this, this.literal);
  }
  matchPart(s, _options) {
    return s === globalThis.String(this.literal) ? this.literal : undefined;
  }
  toCodecJson() {
    return typeof this.literal === "bigint" ? literalToString(this) : this;
  }
  toCodecStringTree() {
    return typeof this.literal === "string" ? this : literalToString(this);
  }
  getExpected() {
    return typeof this.literal === "string" ? JSON.stringify(this.literal) : globalThis.String(this.literal);
  }
};
function literalToString(ast) {
  const literalAsString = globalThis.String(ast.literal);
  return replaceEncoding(ast, [new Link(new Literal(literalAsString), new Transformation(transform(() => ast.literal), transform(() => literalAsString)))]);
}
var String4 = class extends ASTNodeImpl {
  _tag = "String";
  getParser() {
    return fromRefinement(this, isString);
  }
  matchPart(s, options) {
    const checks = this.checks;
    return checks && !options.disableChecks && collectIssues(checks, s, undefined, this, options) ? undefined : s;
  }
  getExpected() {
    return "string";
  }
};
var string2 = /* @__PURE__ */ new String4;
var Number4 = class extends ASTNodeImpl {
  _tag = "Number";
  getParser() {
    return fromRefinement(this, isNumber);
  }
  matchKey(s, options) {
    return this._match(isStringNumberRegExp, s, options);
  }
  matchPart(s, options) {
    return this._match(isStringFiniteRegExp, s, options);
  }
  _match(regexp, s, options) {
    if (!regexp.test(s))
      return;
    const value = globalThis.Number(s);
    if (options.disableChecks || !this.checks)
      return value;
    return collectIssues(this.checks, value, undefined, this, options) ? undefined : value;
  }
  toCodecJson() {
    if (this.checks && (hasCheck(this.checks, "effect/schema/isFinite") || hasCheck(this.checks, "effect/schema/isInt"))) {
      return this;
    }
    return replaceEncoding(this, [numberToJson]);
  }
  toCodecStringTree() {
    if (this.toCodecJson() === this) {
      return replaceEncoding(this, [finiteToString]);
    }
    return replaceEncoding(this, [numberToString]);
  }
  getExpected() {
    return "number";
  }
};
function hasCheck(checks, id) {
  return checks.some((check) => check.annotations?.representation?.id === id || check._tag === "FilterGroup" && hasCheck(check.checks, id));
}
var number2 = /* @__PURE__ */ new Number4;
var Boolean2 = class extends ASTNodeImpl {
  _tag = "Boolean";
  getParser() {
    return fromRefinement(this, isBoolean);
  }
  getExpected() {
    return "boolean";
  }
};
var boolean = /* @__PURE__ */ new Boolean2;
var Arrays = class extends ASTNodeImpl {
  _tag = "Arrays";
  isMutable;
  elements;
  rest;
  encodingChecks;
  constructor(isMutable, elements, rest, annotations, checks, encoding, context, encodingChecks) {
    super(annotations, checks, encoding, context);
    this.isMutable = isMutable;
    this.elements = elements;
    this.rest = rest;
    this.encodingChecks = encodingChecks;
    let hasOptional = false;
    for (let i = 0;i < elements.length; i++) {
      if (isOptional(elements[i])) {
        hasOptional = true;
      } else if (hasOptional) {
        throw new Error("A required element cannot follow an optional element. ts(1257)");
      }
    }
    if (hasOptional && rest.length > 1) {
      throw new Error("A required element cannot follow an optional element. ts(1257)");
    }
    for (let i = 1;i < rest.length; i++) {
      if (isOptional(rest[i])) {
        throw new Error("An optional element cannot follow a rest element. ts(1266)");
      }
    }
  }
  getParser(compile, compileField = compile) {
    const ast = this;
    let elements;
    let rest;
    const elementLen = ast.elements.length;
    const tailLen = Math.max(0, ast.rest.length - 1);
    function getParser(tailThreshold, index) {
      if (index < elementLen) {
        return elements[index];
      } else if (index >= tailThreshold) {
        return rest[index - tailThreshold + 1];
      }
      return rest[0];
    }
    const finish = (state) => {
      const {
        input,
        len,
        options
      } = state;
      if (ast.rest.length === 0 && len > elementLen) {
        for (let i = elementLen;i < len; i++) {
          const unexpected = new UnexpectedKey(ast, input[i], options);
          const issue = new Pointer([i], unexpected);
          if (options.errors === "all") {
            if (state.issues)
              state.issues.push(issue);
            else
              state.issues = [issue];
          } else {
            return fail5(new Composite(ast, [issue], input, options));
          }
        }
      }
      if (state.issues) {
        return fail5(new Composite(ast, state.issues, input, options));
      }
      return succeed6(state.output);
    };
    const parse = (input, options) => {
      const len = input.length;
      const state = {
        ast,
        getParser,
        input,
        len,
        tailThreshold: Math.max(elementLen, len - tailLen),
        output: [],
        issues: undefined,
        options
      };
      const end = ast.rest.length === 0 ? elementLen : Math.max(len, elementLen + tailLen);
      const concurrency = options.concurrency === undefined ? 1 : resolveConcurrency(options.concurrency);
      const eff = concurrency === 1 ? parseArray(state, input, 0, end) : parseArrayConcurrent(state, input, {
        concurrency,
        end
      });
      if (!eff)
        return finish(state);
      if (effectIsExit(eff))
        return flatMapEager2(eff, () => finish(state));
      let first = true;
      return suspend2(() => {
        if (!first)
          return parse(input, options);
        first = false;
        return flatMap2(eff, () => finish(state));
      });
    };
    return (input, options) => {
      if (input === missing)
        return missingExit;
      try {
        if (!Array.isArray(input)) {
          return fail5(new InvalidType(ast, input, options));
        }
        if (!elements) {
          elements = ast.elements.map((ast) => ({
            ast,
            parser: compileField(ast)
          }));
          rest = ast.rest.map((ast) => ({
            ast,
            parser: compileField(ast)
          }));
        }
        return parse(input, options);
      } catch (error) {
        return die3(error);
      }
    };
  }
  _rebuild(recur, checks, encodingChecks) {
    const elements = mapOrSame(this.elements, recur);
    const rest = mapOrSame(this.rest, recur);
    return elements === this.elements && rest === this.rest && checks === this.checks && encodingChecks === this.encodingChecks ? this : new Arrays(this.isMutable, elements, rest, this.annotations, checks, undefined, this.context, encodingChecks);
  }
  recur(recur) {
    return this._rebuild(recur, this.checks, this.encodingChecks);
  }
  flip(recur) {
    return this._rebuild(recur, this.encodingChecks, this.checks);
  }
  getExpected() {
    return "array";
  }
};
function stepArray(s, item, exit, i) {
  if (exit._tag === "Failure") {
    return wrapPropertyKeyIssue(s, s.ast, i, exit);
  }
  const value = exit === sameExit ? item : exit[args];
  if (value !== missing) {
    s.output[i] = value;
  } else {
    const p = s.getParser(s.tailThreshold, i);
    if (isOptional(p.ast))
      return;
    const issue = new Pointer([i], new MissingKey(p.ast.context?.annotations));
    if (s.options.errors === "all") {
      if (s.issues)
        s.issues.push(issue);
      else
        s.issues = [issue];
    } else {
      return fail4(new Composite(s.ast, [issue], s.input, s.options));
    }
  }
}
var parseArrayOptions = {
  onItem(s, item, i) {
    const value = i < s.len ? item : missing;
    return s.getParser(s.tailThreshold, i).parser(value, s.options);
  },
  step: stepArray
};
var parseArray = /* @__PURE__ */ iterateEager()(parseArrayOptions);
var parseArrayConcurrent = /* @__PURE__ */ iterateConcurrent()(parseArrayOptions);
var wrapPropertyKeyIssue = (s, ast, key, exit) => {
  if (exit.cause.reasons.length === 0) {
    return exit;
  }
  const issue = getSchemaIssue(exit.cause);
  if (issue === undefined) {
    return failCause2(map4(exit.cause, (issue) => new Composite(ast, [new Pointer([key], issue)], s.input, s.options)));
  }
  const pointer = new Pointer([key], issue);
  if (s.options.errors === "all") {
    if (s.issues)
      s.issues.push(pointer);
    else
      s.issues = [pointer];
  } else {
    return fail4(new Composite(ast, [pointer], s.input, s.options));
  }
};
var FINITE_PATTERN = "[+-]?(?:\\d+(?:\\.\\d+)?|\\.\\d+)(?:[Ee][+-]?\\d+)?";
function getIndexSignatureKeys(input, parameter, options = defaultParseOptions) {
  let stringKeys;
  let symbolKeys;
  function go(parameter) {
    switch (parameter._tag) {
      case "String":
      case "TemplateLiteral":
        return (stringKeys ??= Object.keys(input)).filter((k) => parameter.matchPart(k, options) !== undefined);
      case "Number":
        return (stringKeys ??= Object.keys(input)).filter((k) => parameter.matchKey(k, options) !== undefined);
      case "Symbol":
        return (symbolKeys ??= Object.getOwnPropertySymbols(input)).filter((k) => Object.prototype.propertyIsEnumerable.call(input, k) && parameter.matchKey(k, options) !== undefined);
      case "Union":
        return [...new Set(parameter.types.flatMap(go))];
      default:
        return [];
    }
  }
  return go(parameterFromPropertyKey(toEncoded(parameter)));
}
var PropertySignature = class {
  name;
  type;
  constructor(name, type) {
    this.name = name;
    this.type = type;
  }
};
function isIndexSignatureParameterSide(ast) {
  switch (ast._tag) {
    case "String":
    case "Number":
    case "Symbol":
    case "TemplateLiteral":
      return true;
    case "Union":
      return ast.types.every(isIndexSignatureParameterSide);
    default:
      return false;
  }
}
function isIndexSignatureParameterEncodedSide(ast) {
  const encoded = getLastEncoding(ast);
  switch (encoded._tag) {
    case "String":
    case "Number":
    case "Symbol":
    case "TemplateLiteral":
      return true;
    case "Union":
      return encoded.types.every(isIndexSignatureParameterEncodedSide);
    default:
      return false;
  }
}
function isIndexSignatureParameter(ast) {
  return isIndexSignatureParameterSide(ast) && isIndexSignatureParameterEncodedSide(ast);
}
var IndexSignature = class {
  parameter;
  type;
  constructor(parameter, type) {
    if (!isIndexSignatureParameter(parameter)) {
      throw new Error(`Invalid index signature parameter ${parameter._tag}`);
    }
    this.parameter = parameter;
    this.type = type;
    if (isOptional(type) || type.encoding !== undefined && isOptional(toEncoded(type))) {
      throw new Error("Cannot use `Schema.optionalKey` or `Schema.optional` with index signatures. Index signatures already allow keys to be absent; use `Schema.UndefinedOr` to allow `undefined` values.");
    }
  }
};
var Objects = class extends ASTNodeImpl {
  _tag = "Objects";
  propertySignatures;
  indexSignatures;
  encodingChecks;
  constructor(propertySignatures, indexSignatures, annotations, checks, encoding, context, encodingChecks) {
    super(annotations, checks, encoding, context);
    this.propertySignatures = propertySignatures;
    this.indexSignatures = indexSignatures;
    this.encodingChecks = encodingChecks;
  }
  getParser(compile, compileField = compile) {
    const ast = this;
    const hasProperties = ast.propertySignatures.length;
    const indexCount = ast.indexSignatures.length;
    if (!hasProperties && !indexCount) {
      return fromRefinement(ast, isNotNullish);
    }
    let properties;
    let indexes;
    const compileMembers = () => {
      if (!properties) {
        properties = ast.propertySignatures.map((ps) => ({
          parser: compileField(ps.type),
          name: ps.name,
          type: ps.type
        }));
        indexes = indexCount ? ast.indexSignatures.map((is) => ({
          is,
          parserKey: compile(parameterFromPropertyKey(is.parameter)),
          parserValue: compileField(is.type)
        })) : undefined;
      }
      return properties;
    };
    const makeFallback = () => {
      const expectedKeys = new Set(ast.propertySignatures.map((ps) => typeof ps.name === "number" ? globalThis.String(ps.name) : ps.name));
      const finishIndex = (s, key, k2, inputValue, exitValue) => {
        if (exitValue._tag === "Failure") {
          return wrapPropertyKeyIssue(s, ast, key, exitValue) ?? void_2;
        }
        const value = exitValue === sameExit ? inputValue : exitValue[args];
        if (k2 !== missing && value !== missing) {
          if (hasProperties && (expectedKeys.has(key) || expectedKeys.has(typeof k2 === "number" ? globalThis.String(k2) : k2)))
            return void_2;
          assignProperty(s.out, k2, value);
        }
        return void_2;
      };
      const parseIndex = (s, key, index, exitKey) => {
        if (!exitKey) {
          const eff = index.parserKey(key, s.options);
          if (!effectIsExit(eff)) {
            return flatMap2(exit2(eff), (exit) => parseIndex(s, key, index, exit));
          }
          exitKey = eff;
        }
        if (exitKey._tag === "Failure") {
          return wrapPropertyKeyIssue(s, ast, key, exitKey) ?? void_2;
        }
        const k2 = exitKey === sameExit ? key : exitKey[args];
        const inputValue = s.input[key];
        const result = index.parserValue(inputValue, s.options);
        return effectIsExit(result) ? finishIndex(s, key, k2, inputValue, result) : flatMap2(exit2(result), (exit) => finishIndex(s, key, k2, inputValue, exit));
      };
      const parseStringIndex = (s, key, index) => {
        const inputValue = s.input[key];
        const result = index.parserValue(inputValue, s.options);
        return effectIsExit(result) ? finishIndex(s, key, key, inputValue, result) : flatMap2(exit2(result), (exit) => finishIndex(s, key, key, inputValue, exit));
      };
      const parseIndexes = indexCount ? iterateConcurrent()({
        onItem: (s, [key, index]) => index.is.parameter === string2 ? parseStringIndex(s, key, index) : parseIndex(s, key, index),
        step: (_s, _item, exit) => exit._tag === "Failure" ? exit : undefined
      }) : undefined;
      return fnUntracedEager2(function* (input, options) {
        if (input === missing) {
          return missing;
        }
        if (!(typeof input === "object" && input !== null && !Array.isArray(input))) {
          return yield* fail5(new InvalidType(ast, input, options));
        }
        compileMembers();
        const record = input;
        const out = {};
        const state = {
          ast,
          input: record,
          out,
          issues: undefined,
          options
        };
        const errorsAllOption = options.errors === "all";
        const onExcessPropertyError = options.onExcessProperty === "error";
        const concurrency = options.concurrency === undefined ? 1 : resolveConcurrency(options.concurrency);
        const indexKeys = indexCount && onExcessPropertyError ? ast.indexSignatures.map((index) => getIndexSignatureKeys(record, index.parameter, options)) : undefined;
        if (onExcessPropertyError) {
          const coveredKeys = indexKeys ? new Set(expectedKeys) : expectedKeys;
          if (indexKeys) {
            for (const keys of indexKeys) {
              for (const key of keys)
                coveredKeys.add(key);
            }
          }
          const inputKeys = Reflect.ownKeys(record);
          for (let i = 0;i < inputKeys.length; i++) {
            const key = inputKeys[i];
            if (!coveredKeys.has(key) && Object.prototype.propertyIsEnumerable.call(record, key)) {
              const unexpected = new UnexpectedKey(ast, record[key], options);
              const issue = new Pointer([key], unexpected);
              if (errorsAllOption) {
                if (state.issues) {
                  state.issues.push(issue);
                } else {
                  state.issues = [issue];
                }
                continue;
              } else {
                return yield* fail5(new Composite(ast, [issue], input, options));
              }
            }
          }
        }
        if (hasProperties) {
          const eff = concurrency === 1 ? parseProperties(state, properties) : parsePropertiesConcurrent(state, properties, {
            concurrency
          });
          if (eff)
            yield* eff;
        }
        if (indexCount && concurrency === 1) {
          for (let i = 0;i < indexCount; i++) {
            const index = indexes[i];
            const parse = index.is.parameter === string2 ? parseStringIndex : parseIndex;
            const keys = indexKeys?.[i] ?? (index.is.parameter === string2 ? Object.keys(record) : getIndexSignatureKeys(record, index.is.parameter, options));
            for (let j = 0;j < keys.length; j++) {
              const eff = parse(state, keys[j], index);
              if (!effectIsExit(eff))
                yield* eff;
              else if (eff._tag === "Failure")
                return yield* eff;
            }
          }
        } else if (parseIndexes) {
          const keyPairs = empty2();
          for (let i = 0;i < indexCount; i++) {
            const index = indexes[i];
            const keys = indexKeys?.[i] ?? (index.is.parameter === string2 ? Object.keys(record) : getIndexSignatureKeys(record, index.is.parameter, options));
            for (let j = 0;j < keys.length; j++) {
              keyPairs.push([keys[j], index]);
            }
          }
          const eff = parseIndexes(state, keyPairs, {
            concurrency
          });
          if (eff)
            yield* eff;
        }
        if (state.issues) {
          return yield* fail5(new Composite(ast, state.issues, input, options));
        }
        return out;
      });
    };
    if (indexCount)
      return makeFallback();
    let fallback;
    const resume = (snapshot, index, pending) => {
      const property = properties[index];
      return flatMap2(exit2(pending), (exit) => {
        const state = {
          ...snapshot,
          out: {
            ...snapshot.out
          }
        };
        const terminal = stepProperty(state, property, exit);
        if (terminal)
          return terminal;
        const done = () => succeed6(state.out);
        const eff = parseProperties(state, properties.slice(index + 1));
        return eff ? flatMapEager2(eff, done) : done();
      });
    };
    return (input, options) => {
      if (input === missing)
        return missingExit;
      if (options.errors === "all" || options.onExcessProperty !== undefined || options.concurrency !== undefined && resolveConcurrency(options.concurrency) !== 1) {
        return (fallback ??= makeFallback())(input, options);
      }
      if (!(typeof input === "object" && input !== null && !Array.isArray(input))) {
        return fail5(new InvalidType(ast, input, options));
      }
      const props = compileMembers();
      const record = input;
      const out = {};
      const state = {
        ast,
        input: record,
        out,
        issues: undefined,
        options
      };
      try {
        for (let index = 0;index < props.length; index++) {
          const property = props[index];
          const name = property.name;
          const hasKey = hasPropertySignature(record, name);
          const value = hasKey ? record[name] : missing;
          const exit = property.parser(value, options);
          if (!effectIsExit(exit)) {
            return resume(state, index, exit);
          }
          if (exit === sameExit) {
            if (hasKey)
              assignProperty(out, name, value);
            continue;
          }
          const terminal = stepProperty(state, property, exit);
          if (terminal)
            return terminal;
        }
      } catch (error) {
        return die3(error);
      }
      return succeed6(out);
    };
  }
  _rebuild(recur, recurParameter, checks, encodingChecks) {
    const props = mapOrSame(this.propertySignatures, (ps) => {
      const t = recur(ps.type);
      return t === ps.type ? ps : new PropertySignature(ps.name, t);
    });
    const indexes = mapOrSame(this.indexSignatures, (is) => {
      const p = recurParameter(is.parameter);
      const t = recur(is.type);
      return p === is.parameter && t === is.type ? is : new IndexSignature(p, t);
    });
    return props === this.propertySignatures && indexes === this.indexSignatures && checks === this.checks && encodingChecks === this.encodingChecks ? this : new Objects(props, indexes, this.annotations, checks, undefined, this.context, encodingChecks);
  }
  flip(recur) {
    return this._rebuild(recur, recur, this.encodingChecks, this.checks);
  }
  recur(recur, recurParameter = recur) {
    return this._rebuild(recur, recurParameter, this.checks, this.encodingChecks);
  }
  getExpected() {
    if (this.propertySignatures.length === 0 && this.indexSignatures.length === 0)
      return "object | array";
    return "object";
  }
};
function stepProperty(s, p, exit) {
  if (exit._tag === "Failure") {
    return wrapPropertyKeyIssue(s, s.ast, p.name, exit);
  }
  if (exit === sameExit)
    return;
  const value = exit[args];
  if (value !== missing) {
    assignProperty(s.out, p.name, value);
    return;
  }
  delete s.out[p.name];
  if (!isOptional(p.type)) {
    const issue = new Pointer([p.name], new MissingKey(p.type.context?.annotations));
    if (s.options.errors === "all") {
      if (s.issues)
        s.issues.push(issue);
      else
        s.issues = [issue];
      return;
    } else {
      return fail4(new Composite(s.ast, [issue], s.input, s.options));
    }
  }
}
var parsePropertiesOptions = {
  onItem(s, p) {
    if (!hasPropertySignature(s.input, p.name)) {
      return p.parser(missing, s.options);
    }
    const value = s.input[p.name];
    assignProperty(s.out, p.name, value);
    return p.parser(value, s.options);
  },
  step: stepProperty
};
var parseProperties = /* @__PURE__ */ iterateEager()(parsePropertiesOptions);
var parsePropertiesConcurrent = /* @__PURE__ */ iterateConcurrent()(parsePropertiesOptions);
function combineChecks(a, b) {
  if (!a)
    return b;
  if (!b)
    return a;
  return [...a, ...b];
}
function struct(fields, checks, annotations) {
  return new Objects(Reflect.ownKeys(fields).map((key) => {
    return new PropertySignature(key, fields[key].ast);
  }), [], annotations, checks);
}
function getAST(self) {
  return self.ast;
}
function union(members, options, checks) {
  return new Union(members.map(getAST), options, undefined, checks);
}
function structWithRest(ast, records) {
  if (ast.encoding || records.some((r) => r.encoding)) {
    throw new Error("StructWithRest does not support encodings");
  }
  let propertySignatures = ast.propertySignatures;
  let indexSignatures = ast.indexSignatures;
  let checks = ast.checks;
  for (const record of records) {
    for (const propertySignature of record.propertySignatures) {
      if (propertySignatures.some((ps) => ps.name === propertySignature.name)) {
        throw new Error(`Duplicate identifier: ${JSON.stringify(propertySignature.name)}. ts(2300)`);
      }
    }
    propertySignatures = propertySignatures.concat(record.propertySignatures);
    indexSignatures = indexSignatures.concat(record.indexSignatures);
    checks = combineChecks(checks, record.checks);
  }
  return new Objects(propertySignatures, indexSignatures, undefined, checks);
}
var toCandidate = /* @__PURE__ */ memoizeIdempotent((ast) => {
  while (true) {
    if (isSuspend(ast))
      return unknown;
    const encoding = ast.encoding;
    if (!encoding) {
      return ast.recur?.(toCandidate, identity) ?? ast;
    }
    if (encoding.some((link) => link.transformation._tag === "Middleware" && link.transformation.decode !== identity))
      return unknown;
    ast = encoding[encoding.length - 1].to;
  }
});
function getCandidateTypes(ast) {
  switch (ast._tag) {
    case "Null":
      return ["null"];
    case "Undefined":
      return ["undefined"];
    case "String":
    case "TemplateLiteral":
      return ["string"];
    case "Number":
      return ["number"];
    case "Boolean":
      return ["boolean"];
    case "Symbol":
    case "UniqueSymbol":
      return ["symbol"];
    case "BigInt":
      return ["bigint"];
    case "Arrays":
      return ["array"];
    case "ObjectKeyword":
      return ["object", "array", "function"];
    case "Objects":
      return ast.propertySignatures.length || ast.indexSignatures.length ? ["object"] : ["string", "number", "boolean", "symbol", "bigint", "object", "array", "function"];
    case "Enum":
      return Array.from(new Set(ast.enums.map(([, v]) => typeof v)));
    case "Literal":
      return [typeof ast.literal];
    case "Union":
      return Array.from(new Set(ast.types.flatMap(getCandidateTypes)));
    default:
      return ["null", "undefined", "string", "number", "boolean", "symbol", "bigint", "object", "array", "function"];
  }
}
function collectSentinels(ast) {
  switch (ast._tag) {
    default:
      return [];
    case "Declaration": {
      const s = ast.annotations?.[SENTINELS_ANNOTATION_KEY];
      return Array.isArray(s) ? s : [];
    }
    case "Objects":
      return ast.propertySignatures.flatMap((ps) => {
        const type = ps.type;
        if (!isOptional(type)) {
          if (isLiteral(type)) {
            return [{
              key: ps.name,
              literal: type.literal
            }];
          }
          if (isUniqueSymbol(type)) {
            return [{
              key: ps.name,
              literal: type.symbol
            }];
          }
        }
        return [];
      });
    case "Arrays":
      return ast.elements.flatMap((e, i) => {
        if (!isOptional(e)) {
          if (isLiteral(e)) {
            return [{
              key: i,
              literal: e.literal
            }];
          }
          if (isUniqueSymbol(e)) {
            return [{
              key: i,
              literal: e.symbol
            }];
          }
        }
        return [];
      });
    case "Union": {
      if (ast.types.length === 0)
        return [];
      const members = ast.types.map((type) => collectSentinels(toCandidate(type)));
      return members[0].filter((s) => members.every((sentinels) => sentinels.some((o) => o.key === s.key && o.literal === s.literal)));
    }
    case "Suspend":
      return collectSentinels(ast.thunk());
  }
}
var candidateIndexCache = /* @__PURE__ */ new WeakMap;
var emptyCandidates = /* @__PURE__ */ Object.freeze([]);
var getRuntimeType = (input) => input === null ? "null" : Array.isArray(input) ? "array" : typeof input;
var hasPropertySignature = (input, key) => key === "__proto__" ? Object.hasOwn(input, key) : (key in input);
function getCandidateIndex(types) {
  let index = candidateIndexCache.get(types);
  if (index)
    return index;
  let bySentinel;
  let sentinelCandidateCount = 0;
  let otherwise;
  let literalCandidates;
  let onlyLiterals = true;
  const literalOf = [];
  for (let i = 0;i < types.length; i++) {
    const a = types[i];
    const encoded = toCandidate(a);
    if (isNever2(encoded))
      continue;
    if (isLiteral(encoded) || isUniqueSymbol(encoded)) {
      literalCandidates ??= new Map;
      const literal = isLiteral(encoded) ? encoded.literal : encoded.symbol;
      literalOf[i] = literal;
      let arr = literalCandidates.get(literal);
      if (!arr)
        literalCandidates.set(literal, arr = []);
      arr.push(i);
    } else {
      onlyLiterals = false;
    }
    const sentinels = collectSentinels(encoded);
    if (sentinels.length) {
      bySentinel ??= new Map;
      sentinelCandidateCount++;
      for (const {
        key,
        literal
      } of sentinels) {
        let entry = bySentinel.get(key);
        if (!entry)
          bySentinel.set(key, entry = [new Map, new Set]);
        entry[1].add(i);
        let indexes = entry[0].get(literal);
        if (!indexes)
          entry[0].set(literal, indexes = new Set);
        indexes.add(i);
      }
    } else {
      otherwise ??= {};
      const candidateTypes = getCandidateTypes(encoded);
      for (const t of candidateTypes)
        (otherwise[t] ??= []).push(i);
    }
  }
  const fallbacks = {};
  const getFallback = (type) => fallbacks[type] ??= Object.freeze(otherwise?.[type] ?? emptyCandidates);
  if (onlyLiterals && literalCandidates) {
    literalCandidates.forEach(Object.freeze);
    index = (input) => literalCandidates.get(input) ?? emptyCandidates;
  } else if (bySentinel?.size === 1 && !otherwise) {
    const [key, [byValue]] = bySentinel.entries().next().value;
    const candidates = new Map;
    for (const [literal, indexes] of byValue) {
      candidates.set(literal, Object.freeze(Array.from(indexes)));
    }
    const all = Object.freeze(types.map((_, i) => i));
    index = (input, isConstructor) => {
      if (isObjectKeyword(input)) {
        const value = hasPropertySignature(input, key) ? input[key] : undefined;
        if (value !== undefined)
          return candidates.get(value) ?? emptyCandidates;
        if (isConstructor)
          return all;
      }
      return emptyCandidates;
    };
  } else if (bySentinel) {
    let commonSentinel;
    for (const entry of bySentinel) {
      if ((!commonSentinel || entry[1][0].size > commonSentinel[1][0].size) && entry[1][1].size === sentinelCandidateCount) {
        commonSentinel = entry;
      }
    }
    index = (input, isConstructor) => {
      const runtimeType = getRuntimeType(input);
      if (!isObjectKeyword(input))
        return getFallback(runtimeType);
      const selected = new Set(otherwise?.[runtimeType]);
      let directKey;
      if (commonSentinel) {
        const [key, [byValue]] = commonSentinel;
        const hasKey = hasPropertySignature(input, key);
        const value = hasKey ? input[key] : undefined;
        if (hasKey && (!isConstructor || value !== undefined)) {
          const match = byValue.get(value);
          if (!match)
            return getFallback(runtimeType);
          for (const i of match)
            selected.add(i);
          directKey = key;
        }
      }
      if (directKey === undefined) {
        for (const [key, [byValue, all]] of bySentinel) {
          const hasKey = hasPropertySignature(input, key);
          const value = hasKey ? input[key] : undefined;
          if (hasKey && (!isConstructor || value !== undefined)) {
            const match = byValue.get(value);
            if (match) {
              for (const i of match)
                selected.add(i);
            }
          } else if (isConstructor) {
            for (const i of all)
              selected.add(i);
          }
        }
      }
      for (const [key, [byValue, all]] of bySentinel) {
        if (key === directKey)
          continue;
        const hasKey = hasPropertySignature(input, key);
        const value = hasKey ? input[key] : undefined;
        if (hasKey && (!isConstructor || value !== undefined)) {
          const match = byValue.get(value);
          for (const i of selected) {
            if (all.has(i) && !match?.has(i))
              selected.delete(i);
          }
        }
      }
      return Array.from(selected).sort((a, b) => a - b);
    };
  } else {
    index = (input) => {
      const fallback = getFallback(getRuntimeType(input));
      return literalCandidates ? fallback.filter((i) => literalOf[i] === undefined || literalOf[i] === input) : fallback;
    };
  }
  candidateIndexCache.set(types, index);
  return index;
}
var Union = class extends ASTNodeImpl {
  _tag = "Union";
  types;
  options;
  encodingChecks;
  constructor(types, options, annotations, checks, encoding, context, encodingChecks) {
    super(annotations, checks, encoding, context);
    this.types = types;
    this.options = options;
    this.encodingChecks = encodingChecks;
  }
  getParser(compile, compileField) {
    const ast = this;
    const isConstructor = compileField !== undefined;
    const parsers = [];
    const parser = (i) => parsers[i] ??= compile(ast.types[i]);
    let index;
    return (input, options) => {
      if (input === missing) {
        return missingExit;
      }
      const candidates = (index ??= getCandidateIndex(ast.types))(input, isConstructor);
      if (candidates.length === 0) {
        return fail5(new AnyOf(ast, [], input, options));
      }
      if (candidates.length === 1) {
        const result = parser(candidates[0])(input, options);
        if (result._tag === "Success")
          return result;
        return effectIsExit(result) ? failSingleUnionCandidate(ast, result.cause, input, options) : catchSingleUnionCandidate(ast, result, input, options);
      }
      return parseUnionCandidates(ast, parser, candidates, input, options);
    };
  }
  _rebuild(recur, checks, encodingChecks) {
    const types = mapOrSame(this.types, recur);
    return types === this.types && checks === this.checks && encodingChecks === this.encodingChecks ? this : new Union(types, this.options, this.annotations, checks, undefined, this.context, encodingChecks);
  }
  recur(recur) {
    return this._rebuild(recur, this.checks, this.encodingChecks);
  }
  flip(recur) {
    return this._rebuild(recur, this.encodingChecks, this.checks);
  }
  matchPart(s, options) {
    for (const type of this.types) {
      const out = type.matchPart(s, options);
      if (out !== undefined)
        return out;
    }
    return;
  }
  getExpected(getExpected) {
    const expected = this.annotations?.expected;
    if (typeof expected === "string")
      return expected;
    if (this.types.length === 0)
      return "never";
    const types = this.types.map((type) => {
      const encoded = toEncoded(type);
      switch (encoded._tag) {
        case "Arrays": {
          const literals = encoded.elements.filter(isLiteral);
          if (literals.length > 0) {
            return `${formatIsMutable(encoded.isMutable)}[ ${literals.map((e) => getExpected(e) + formatIsOptional(e.context?.isOptional)).join(", ")}, ... ]`;
          }
          break;
        }
        case "Objects": {
          const literals = encoded.propertySignatures.filter((ps) => isLiteral(ps.type));
          if (literals.length > 0) {
            return `{ ${literals.map((ps) => `${formatIsMutable(ps.type.context?.isMutable)}${formatPropertyKey(ps.name)}${formatIsOptional(ps.type.context?.isOptional)}: ${getExpected(ps.type)}`).join(", ")}, ... }`;
          }
          break;
        }
      }
      return getExpected(encoded);
    });
    return Array.from(new Set(types)).join(" | ");
  }
};
function failSingleUnionCandidate(ast, cause, input, options) {
  const issue = getSchemaIssue(cause);
  if (!issue)
    return failCause2(cause);
  return fail4(new AnyOf(ast, [issue], input, options));
}
function catchSingleUnionCandidate(ast, result, input, options) {
  return catchCause2(result, (cause) => failSingleUnionCandidate(ast, cause, input, options));
}
function parseUnionCandidates(ast, parser, candidates, input, options) {
  const state = {
    ast,
    parser,
    input,
    out: undefined,
    successes: ast.options?.mode === "oneOf" ? [] : undefined,
    issues: undefined,
    options
  };
  const eff = parseUnion(state, candidates);
  if (!eff) {
    if (state.out)
      return state.out;
    return fail5(new AnyOf(ast, state.issues ?? [], input, options));
  }
  if (effectIsExit(eff))
    return resumeUnion(eff, state);
  let first = true;
  return suspend2(() => {
    if (!first)
      return parseUnionCandidates(ast, parser, candidates, input, options);
    first = false;
    return resumeUnion(eff, state);
  });
}
function resumeUnion(eff, state) {
  return flatMapEager2(eff, (_) => {
    if (state.out === sameExit)
      return succeed5(state.input);
    if (state.out)
      return state.out;
    return fail5(new AnyOf(state.ast, state.issues ?? [], state.input, state.options));
  });
}
var parseUnion = /* @__PURE__ */ iterateEager()({
  onItem(s, i) {
    return s.parser(i)(s.input, s.options);
  },
  step(s, i, exit) {
    if (exit._tag === "Failure") {
      const issue = getSchemaIssue(exit.cause);
      if (issue === undefined) {
        return exit;
      }
      if (s.issues)
        s.issues.push(issue);
      else
        s.issues = [issue];
    } else {
      if (s.out && s.successes) {
        s.successes.push(s.ast.types[i]);
        return fail4(new OneOf(s.ast, s.successes, s.input, s.options));
      }
      s.out = exit;
      if (s.successes) {
        s.successes.push(s.ast.types[i]);
      } else {
        return void_2;
      }
    }
  }
});
var nonFiniteLiterals = /* @__PURE__ */ new Union([/* @__PURE__ */ new Literal("Infinity"), /* @__PURE__ */ new Literal("-Infinity"), /* @__PURE__ */ new Literal("NaN")]);
function formatIsMutable(isMutable) {
  return isMutable ? "" : "readonly ";
}
function formatIsOptional(isOptional) {
  return isOptional ? "?" : "";
}
var Suspend = class extends ASTNodeImpl {
  _tag = "Suspend";
  thunk;
  constructor(thunk, annotations, checks, encoding, context) {
    if (checks) {
      throw new Error("Cannot add checks to Suspend");
    }
    super(annotations, undefined, encoding, context);
    let ast;
    this.thunk = () => ast ??= thunk();
  }
  getParser(compile) {
    let parser;
    return (input, options) => (parser ??= compile(this.thunk()))(input, options);
  }
  recur(recur) {
    return new Suspend(() => recur(this.thunk()), this.annotations, undefined, undefined, this.context);
  }
  getExpected(getExpected) {
    return getExpected(this.thunk());
  }
};
var Filter2 = class extends Class {
  _tag = "Filter";
  run;
  annotations;
  aborted;
  constructor(run, annotations = undefined, aborted = false) {
    super();
    this.run = run;
    this.annotations = annotations;
    this.aborted = aborted;
  }
  annotate(annotations) {
    return new Filter2(this.run, {
      ...this.annotations,
      ...annotations
    }, this.aborted);
  }
  abort() {
    return new Filter2(this.run, this.annotations, true);
  }
  and(other, annotations) {
    return new FilterGroup([this, other], annotations);
  }
};
var FilterGroup = class extends Class {
  _tag = "FilterGroup";
  checks;
  annotations;
  constructor(checks, annotations = undefined) {
    super();
    this.checks = checks;
    this.annotations = annotations;
  }
  annotate(annotations) {
    return new FilterGroup(this.checks, {
      ...this.annotations,
      ...annotations
    });
  }
  and(other, annotations) {
    return new FilterGroup([this, other], annotations);
  }
};
function makeFilter(filter, annotations, aborted = false) {
  return new Filter2((input, ast, options) => normalizeFilterOutput(ast, filter(input, ast, options), input, options), annotations, aborted);
}
function isFinite(annotations) {
  return makeFilter((n) => globalThis.Number.isFinite(n), {
    expected: "a finite number",
    representation: {
      id: "effect/schema/isFinite",
      payload: null
    },
    toJsonSchema: () => ({
      type: "number"
    }),
    toCode: () => ({
      runtime: "Schema.isFinite()"
    }),
    arbitraryConstraint: {
      number: "finite"
    },
    ...annotations
  });
}
var finite = /* @__PURE__ */ appendChecks(number2, [/* @__PURE__ */ isFinite()]);
var numberToJson = /* @__PURE__ */ new Link(/* @__PURE__ */ new Union([finite, nonFiniteLiterals]), /* @__PURE__ */ new Transformation(/* @__PURE__ */ Number3(), /* @__PURE__ */ transform((n) => globalThis.Number.isFinite(n) ? n : globalThis.String(n))));
function isPattern(regExp, annotations) {
  const copy = new globalThis.RegExp(regExp);
  const payload = {
    source: copy.source,
    flags: copy.flags
  };
  return makeFilter((s) => {
    copy.lastIndex = 0;
    return copy.test(s);
  }, {
    expected: `a string matching the RegExp ${payload.source}`,
    representation: {
      id: "effect/schema/isPattern",
      payload
    },
    toJsonSchema: () => [{}, true],
    arbitraryConstraint: {
      patterns: [payload]
    },
    ...annotations
  });
}
var bodyOwners = /* @__PURE__ */ new WeakMap;
function copy(ast, changes) {
  const out = Object.assign(Object.create(Object.getPrototypeOf(ast)), ast, changes);
  if (Reflect.ownKeys(changes).every((key) => key === "context" || key === "encoding")) {
    bodyOwners.set(out, getContextOwner(ast));
  }
  return out;
}
function getContextOwner(ast) {
  const existing = bodyOwners.get(ast);
  if (existing !== undefined)
    return existing;
  if (ast.encoding === undefined)
    return ast;
  const owner = Object.assign(Object.create(Object.getPrototypeOf(ast)), ast, {
    encoding: undefined
  });
  bodyOwners.set(ast, owner);
  return owner;
}
function replaceEncoding(ast, encoding) {
  return ast.encoding === encoding ? ast : copy(ast, {
    encoding
  });
}
function replaceContext(ast, context) {
  if (ast.context === context) {
    return ast;
  }
  const owner = getContextOwner(ast);
  if (owner.context === context && owner.encoding === ast.encoding) {
    return owner;
  }
  return copy(ast, {
    context
  });
}
function getLastEncoding(ast) {
  return ast.encoding ? getLastEncoding(ast.encoding[ast.encoding.length - 1].to) : ast;
}
function annotate(ast, annotations) {
  if (ast.checks) {
    const last = ast.checks[ast.checks.length - 1];
    return replaceChecks(ast, append(ast.checks.slice(0, -1), last.annotate(annotations)));
  }
  return copy(ast, {
    annotations: {
      ...ast.annotations,
      ...annotations
    }
  });
}
function replaceChecks(ast, checks) {
  if (ast._tag === "Suspend" && checks) {
    throw new Error("Cannot add checks to Suspend");
  }
  if (ast.checks === checks) {
    return ast;
  }
  return copy(ast, {
    checks
  });
}
function appendChecks(ast, checks) {
  return replaceChecks(ast, combineChecks(ast.checks, checks));
}
function mapLink(link, f) {
  const to = f(link.to);
  return to === link.to ? link : new Link(to, link.transformation);
}
function updateLastLink(encoding, f) {
  const links = encoding;
  const last = links[links.length - 1];
  const out = mapLink(last, f);
  return out === last ? encoding : append(encoding.slice(0, encoding.length - 1), out);
}
function applyToLastLink(f) {
  return (ast) => ast.encoding ? replaceEncoding(ast, updateLastLink(ast.encoding, f)) : ast;
}
function applyToSelfOrLastLinkEncodingIdempotent(f, options) {
  function out(ast) {
    if (ast.encoding) {
      const last = ast.encoding[ast.encoding.length - 1];
      return options?.stopAt?.(last) ? ast : replaceEncoding(ast, updateLastLink(ast.encoding, out));
    }
    return f(ast);
  }
  return memoizeIdempotent(out);
}
function appendTransformation(from, transformation, to) {
  const link = new Link(from, transformation);
  return replaceEncoding(to, to.encoding ? [...to.encoding, link] : [link]);
}
function mapOrSame(as, f) {
  let out;
  for (let i = 0;i < as.length; i++) {
    const a = as[i];
    const fa = f(a);
    if (out) {
      out[i] = fa;
    } else if (fa !== a) {
      out = new Array(as.length);
      for (let j = 0;j < i; j++) {
        out[j] = as[j];
      }
      out[i] = fa;
    }
  }
  return out ?? as;
}
function annotateKey(ast, annotations) {
  const context = ast.context ? new Context(ast.context.isOptional, ast.context.isMutable, ast.context.constructorDefault, {
    ...ast.context.annotations,
    ...annotations
  }) : new Context(false, false, undefined, annotations);
  return replaceContext(ast, context);
}
var optionalKey = /* @__PURE__ */ memoizeIdempotent((ast) => {
  const context = ast.context ? ast.context.isOptional === false ? new Context(true, ast.context.isMutable, ast.context.constructorDefault, ast.context.annotations) : ast.context : new Context(true, false);
  return optionalKeyLastLink(replaceContext(ast, context));
});
var optionalKeyLastLink = /* @__PURE__ */ applyToLastLink(optionalKey);
var optional = /* @__PURE__ */ memoize((ast) => optionalKey(new Union([ast, undefined_2])));
function withConstructorDefault(ast, defaultValue) {
  const context = ast.context ? new Context(ast.context.isOptional, ast.context.isMutable, defaultValue, ast.context.annotations) : new Context(false, false, defaultValue);
  return replaceContext(ast, context);
}
function decodeTo(from, to, transformation) {
  return appendTransformation(from, transformation, to);
}
function parseParameter(ast) {
  const literals = [];
  const parameters = [];
  function addLiteral(literal) {
    if (!literals.includes(literal)) {
      literals.push(literal);
    }
  }
  function go(ast) {
    switch (ast._tag) {
      case "Literal":
        if (isPropertyKey(ast.literal)) {
          addLiteral(ast.literal);
        }
        return;
      case "UniqueSymbol":
        addLiteral(ast.symbol);
        return;
      case "Enum":
        for (const [, value] of ast.enums) {
          addLiteral(value);
        }
        return;
      case "Never":
        return;
      case "Union":
        for (let i = 0;i < ast.types.length; i++) {
          go(ast.types[i]);
        }
        return;
      default:
        parameters.push(ast);
    }
  }
  go(ast);
  return {
    literals,
    parameters
  };
}
function record(key, value) {
  const {
    literals,
    parameters: indexSignatures
  } = parseParameter(key);
  return new Objects(literals.map((literal) => new PropertySignature(literal, value)), indexSignatures.map((parameter) => new IndexSignature(parameter, value)));
}
function isOptional(ast) {
  return ast.context?.isOptional ?? false;
}
function isStructuralCheck(check) {
  return check.annotations?.[STRUCTURAL_ANNOTATION_KEY] === true || check._tag === "FilterGroup" && check.checks.every(isStructuralCheck);
}
function extractStructuralChecks(checks) {
  function extract(check) {
    if (isStructuralCheck(check))
      return [check];
    return check._tag === "FilterGroup" ? check.checks.flatMap(extract) : [];
  }
  const out = checks.flatMap(extract);
  return isArrayNonEmpty2(out) ? out : undefined;
}
function canPreserveEncodingChecks(ast) {
  let preserve = true;
  function visit(child) {
    preserve = preserve && !child.encoding && !isSuspend(child);
    if (preserve && "recur" in child)
      child.recur(visit);
    return child;
  }
  if ("recur" in ast)
    ast.recur(visit);
  return preserve;
}
var toType = /* @__PURE__ */ memoizeIdempotent((ast) => {
  const owner = getContextOwner(ast);
  if (owner !== ast) {
    const type = toType(owner);
    return type === owner && ast.encoding === undefined ? ast : replaceContext(type, ast.context);
  }
  const type = "recur" in ast ? ast.recur(toType) : ast;
  if ("encodingChecks" in type && type.encodingChecks) {
    const checks = canPreserveEncodingChecks(ast) ? type.encodingChecks : isArrays(type) || isObjects(type) || isDeclaration(type) && type.typeParameters.length > 0 ? extractStructuralChecks(type.encodingChecks) : undefined;
    return copy(type, {
      encodingChecks: undefined,
      checks: combineChecks(type.checks, checks)
    });
  }
  return type;
});
var toEncoded = /* @__PURE__ */ memoizeIdempotent((ast) => {
  return toType(flip2(ast));
});
function flipEncoding(ast, encoding) {
  const links = encoding;
  const len = links.length;
  const last = links[len - 1];
  const ls = [new Link(flip2(replaceEncoding(ast, undefined)), links[0].transformation.flip())];
  for (let i = 1;i < len; i++) {
    ls.unshift(new Link(flip2(links[i - 1].to), links[i].transformation.flip()));
  }
  const to = flip2(last.to);
  if (to.encoding) {
    return replaceEncoding(to, [...to.encoding, ...ls]);
  } else {
    return replaceEncoding(to, ls);
  }
}
var flip2 = /* @__PURE__ */ memoize((ast) => {
  if (ast.encoding) {
    return flipEncoding(ast, ast.encoding);
  }
  const owner = getContextOwner(ast);
  if (owner !== ast) {
    const flipped = flip2(owner);
    return flipped === owner ? ast : replaceContext(flipped, ast.context);
  }
  return "flip" in ast ? ast.flip(flip2) : ("recur" in ast) ? ast.recur(flip2) : ast;
});
function fromConst(ast, value) {
  const succeed = value === 0 ? sameExit : succeed6(value);
  return (input, options) => {
    if (input === missing)
      return missingExit;
    if (input === value)
      return succeed;
    return fail5(new InvalidType(ast, input, options));
  };
}
function fromRefinement(ast, refinement) {
  return (input, options) => {
    if (input === missing)
      return missingExit;
    if (refinement(input))
      return sameExit;
    return fail5(new InvalidType(ast, input, options));
  };
}
function segmentTemplateLiteralParts(ast, input, options) {
  const parts = ast.encodedParts;
  const literals = ast.literals;
  const inputLength = input.length;
  for (let i = 0;i < literals.length; i++) {
    const literal = literals[i];
    if (literal && !input.includes(literal))
      return;
  }
  if (ast.suffixLengths[0] > inputLength)
    return;
  const out = new Array(parts.length);
  let failures;
  function go(i, pos) {
    if (i === parts.length)
      return pos === inputLength;
    if (failures?.has(i * (inputLength + 1) + pos))
      return false;
    const part = parts[i];
    if (i === parts.length - 1) {
      const s = input.slice(pos);
      if (part.matchPart(s, options) !== undefined) {
        out[i] = s;
        return true;
      }
    } else if (part._tag === "Literal") {
      const s = literals[i];
      if (input.startsWith(s, pos) && go(i + 1, pos + s.length)) {
        out[i] = s;
        return true;
      }
    } else {
      const maximumEnd = inputLength - ast.suffixLengths[i + 1];
      const anchor = literals[i + 1];
      let end = anchor === undefined ? maximumEnd : input.lastIndexOf(anchor, maximumEnd);
      while (end >= pos) {
        const s = input.slice(pos, end);
        if (part.matchPart(s, options) !== undefined && go(i + 1, end)) {
          out[i] = s;
          return true;
        }
        if (end === 0)
          break;
        end = anchor === undefined ? end - 1 : input.lastIndexOf(anchor, end - 1);
      }
    }
    failures ??= new Set;
    failures.add(i * (inputLength + 1) + pos);
    return false;
  }
  return go(0, 0) ? out : undefined;
}
var parameterFromPropertyKey = /* @__PURE__ */ applyToSelfOrLastLinkEncodingIdempotent((ast) => {
  switch (ast._tag) {
    default:
      return ast;
    case "Number":
      return ast.toCodecStringTree();
    case "Union":
      return ast.recur(parameterFromPropertyKey);
  }
});
var partFromString = /* @__PURE__ */ applyToSelfOrLastLinkEncodingIdempotent((ast) => {
  switch (ast._tag) {
    default:
      return ast;
    case "Number":
    case "Literal":
    case "BigInt":
      return ast.toCodecStringTree();
    case "Union":
      return ast.recur(partFromString);
  }
});
var isStringFiniteRegExp = /* @__PURE__ */ new globalThis.RegExp(`^${FINITE_PATTERN}$`);
var isStringNumberRegExp = /* @__PURE__ */ new globalThis.RegExp(`^(?:${FINITE_PATTERN}|Infinity|-Infinity|NaN)$`);
function isStringFinite(annotations) {
  return isPattern(isStringFiniteRegExp, {
    expected: "a string representing a finite number",
    representation: {
      id: "effect/schema/isStringFinite",
      payload: null
    },
    toJsonSchema: () => ({
      pattern: isStringFiniteRegExp.source
    }),
    ...annotations
  });
}
var finiteString = /* @__PURE__ */ appendChecks(string2, [/* @__PURE__ */ isStringFinite()]);
var finiteToString = /* @__PURE__ */ new Link(finiteString, numberFromString);
var numberToString = /* @__PURE__ */ new Link(/* @__PURE__ */ new Union([finiteString, nonFiniteLiterals]), numberFromString);
var BIGINT_PATTERN = "-?\\d+";
var isStringBigIntRegExp = /* @__PURE__ */ new globalThis.RegExp(`^${BIGINT_PATTERN}$`);
var REGEXP_PATTERN = "Symbol\\(([\\s\\S]*)\\)";
var isStringSymbolRegExp = /* @__PURE__ */ new globalThis.RegExp(`^${REGEXP_PATTERN}$`);
function collectIssues(checks, value, issues, ast, options) {
  for (let i = 0;i < checks.length; i++) {
    const check = checks[i];
    if (check._tag === "FilterGroup") {
      issues = collectIssues(check.checks, value, issues, ast, options);
      if (issues && (options.errors !== "all" || issues[issues.length - 1].filter.aborted)) {
        return issues;
      }
    } else {
      const issue = check.run(value, ast, options);
      if (issue) {
        const filter = new Filter(check, issue, value, options);
        if (issues)
          issues.push(filter);
        else
          issues = [filter];
        if (options.errors !== "all" || check.aborted) {
          return issues;
        }
      }
    }
  }
  return issues;
}
function getConstructorDescriptor(ast) {
  if (!isDeclaration(ast))
    return;
  const getDescriptor = ast.annotations?.[CONSTRUCTOR_ANNOTATION_KEY];
  return isFunction(getDescriptor) ? getDescriptor(ast.typeParameters) : undefined;
}
function isJsonLeaf(u) {
  return u === null || typeof u === "string" || typeof u === "boolean" || typeof u === "number" && globalThis.Number.isFinite(u);
}
function isStringTreeLeaf(u) {
  return u === undefined || typeof u === "string";
}
function isTree(u, isLeaf) {
  const cache = new WeakMap;
  const stack = [];
  outer:
    while (true) {
      if (typeof u !== "object" || u === null) {
        if (!isLeaf(u)) {
          return false;
        }
      } else {
        const value = u;
        const cached = cache.get(value);
        if (cached === false) {
          return false;
        }
        if (cached === undefined) {
          const isArray = Array.isArray(value);
          if (!isArray) {
            const prototype = Object.getPrototypeOf(value);
            if (prototype !== null && prototype !== Object.prototype && Object.getPrototypeOf(prototype) !== null) {
              return false;
            }
          }
          cache.set(value, false);
          stack.push({
            value,
            keys: isArray ? value.length : Object.keys(value),
            index: 0
          });
        }
      }
      while (stack.length > 0) {
        const frame = stack[stack.length - 1];
        const keys = frame.keys;
        if (typeof keys === "number") {
          if (frame.index < keys) {
            u = frame.value[frame.index++];
            continue outer;
          }
        } else if (frame.index < keys.length) {
          u = frame.value[keys[frame.index++]];
          continue outer;
        }
        cache.set(frame.value, true);
        stack.pop();
      }
      return true;
    }
}
function isJson(u) {
  return isTree(u, isJsonLeaf);
}
var Json = /* @__PURE__ */ new Declaration([], () => (input, ast, options) => isJson(input) ? sameExit : fail5(new InvalidType(ast, input, options)), {
  representation: {
    id: "effect/schema/Json",
    payload: null
  },
  expected: "JSON value",
  toCodecJson: () => {
    return;
  },
  toCodecStringTree: () => unknownToStringTree
});
function isStringTree(u) {
  return isTree(u, isStringTreeLeaf);
}
var StringTree = /* @__PURE__ */ new Declaration([], () => (input, ast, options) => isStringTree(input) ? sameExit : fail5(new InvalidType(ast, input, options)), {
  expected: "StringTree",
  toCodecStringTree: () => {
    return;
  }
});
var unknownToStringTree = /* @__PURE__ */ new Link(StringTree, /* @__PURE__ */ passthrough2());

// node_modules/effect/dist/internal/schema/interpreter.js
var flatMapTransformation = (result, current, f) => result === sameExit ? f(current) : flatMapEager2(result, f);
function compileTransformation(transformation) {
  const apply = compileTransformationUnsafe(transformation);
  return (result, current, options) => {
    try {
      return apply(result, current, options);
    } catch (error) {
      return die3(error);
    }
  };
}
function compileTransformationUnsafe(transformation) {
  if (transformation._tag === "Middleware") {
    return (result, current, options) => {
      const transformed = result === sameExit ? transformation.decode(succeed6(toOption(current)), options) : transformation.decode(mapEager2(result, toOption), options);
      return fromOptionalEffect(transformed);
    };
  }
  const getter = transformation.decode;
  switch (getter._tag) {
    case "Passthrough":
      return (result, current) => result === sameExit ? succeed6(current) : result;
    case "Transform": {
      const transform = (value) => value === missing ? missingExit : succeed6(getter.transform(value));
      return (result, current) => flatMapTransformation(result, current, transform);
    }
    case "TransformOptional": {
      const transform = (value) => fromOptionExit(getter.transform(toOption(value)));
      return (result, current) => flatMapTransformation(result, current, transform);
    }
    case "TransformEffect":
      return (result, current, options) => flatMapTransformation(result, current, (value) => value === missing ? missingExit : getter.transform(value, options));
    case "TransformOptionalEffect":
      return (result, current, options) => flatMapTransformation(result, current, (value) => fromOptionalEffect(getter.transform(toOption(value), options)));
  }
}
var fromOptionalEffect = (effect) => flatMapEager2(effect, fromOptionExit);
var wrapEncoding = (ast, input, options, effect) => catchCause2(effect, (cause) => failCauseSync2(() => map4(cause, (issue) => new Encoding(ast, issue, input, options))));
function makeConstructorParser(descriptor, compile) {
  const transform = compileTransformation(descriptor.link.transformation);
  let sourceParser;
  return (input, options) => {
    if (input === missing)
      return missingExit;
    if (descriptor.isConstructed(input))
      return sameExit;
    const result = (sourceParser ??= compile(descriptor.link.to))(input, options);
    return transform(result, input, options);
  };
}
function withDefault(ast, parser) {
  const defaultValue = ast.context.constructorDefault;
  return (input, options) => {
    if (input !== missing && input !== undefined)
      return parser(input, options);
    const result = defaultValue;
    if (effectIsExit(result) && result._tag === "Success") {
      const local = parser(result[args], options);
      return local === sameExit ? result : local;
    }
    return flatMapEager2(wrapEncoding(ast, input, options, result), (value) => {
      const local = parser(value, options);
      return local === sameExit ? succeed6(value) : local;
    });
  };
}
function compileField(ast, compile) {
  const parser = compile(ast);
  return ast.context?.constructorDefault === undefined ? parser : withDefault(ast, parser);
}
function compile(ast, compile, compileField, base, specialize) {
  if (ast._tag === "Declaration") {
    for (const parameter of ast.typeParameters)
      compile(parameter);
  }
  const descriptor = compileField ? getConstructorDescriptor(ast) : undefined;
  const parser = descriptor ? makeConstructorParser(descriptor, compile) : base ?? ast.getParser(compile, compileField);
  const checks = ast.checks;
  const links = ast.encoding;
  const transformations = links?.map((link) => compileTransformation(link.transformation));
  const encodingChecks = ast.encodingChecks;
  if (!links && !checks && !encodingChecks) {
    return parser;
  }
  let encodingParsers;
  const parseChecks = (input, options) => {
    let result = parser(input, options);
    try {
      if (encodingChecks && !options.disableChecks) {
        if (effectIsExit(result)) {
          if (result._tag === "Success") {
            const output = result === sameExit ? input : result[args];
            if (input !== missing && output !== missing) {
              const issues = collectIssues(encodingChecks, input, undefined, ast, options);
              if (issues) {
                result = fail5(new Composite(ast, issues, input, options));
              }
            }
          }
        } else {
          result = flatMap2(result, (value) => {
            if (input !== missing && value !== missing) {
              const issues = collectIssues(encodingChecks, input, undefined, ast, options);
              if (issues) {
                return fail5(new Composite(ast, issues, input, options));
              }
            }
            return succeed5(value);
          });
        }
      }
      if (checks && !options.disableChecks) {
        if (effectIsExit(result)) {
          if (result._tag === "Success") {
            const value = result === sameExit ? input : result[args];
            if (value === missing)
              return result;
            const issues = collectIssues(checks, value, undefined, ast, options);
            if (issues) {
              result = fail5(new Composite(ast, issues, value, options));
            }
          }
        } else {
          result = flatMap2(result, (value) => {
            if (value !== missing) {
              const issues = collectIssues(checks, value, undefined, ast, options);
              if (issues) {
                return fail5(new Composite(ast, issues, value, options));
              }
            }
            return succeed5(value);
          });
        }
      }
      return result;
    } catch (error) {
      return die3(error);
    }
  };
  const parseLocal = specialize === undefined ? parseChecks : specialize(parseChecks);
  if (!links) {
    return parseLocal;
  }
  return (input, options) => {
    const parsers = encodingParsers ??= links.map((link) => compile(link.to));
    let current = input;
    let result = parsers[parsers.length - 1](input, options);
    for (let i = links.length - 1;i >= 0; i--) {
      result = transformations[i](result, current, options);
      if (i !== 0) {
        const next = parsers[i - 1];
        if (result._tag === "Success") {
          current = result[args];
          result = next(current, options);
        } else {
          result = flatMapEager2(result, (value) => {
            const nextResult = next(value, options);
            return nextResult === sameExit ? succeed6(value) : nextResult;
          });
        }
      }
    }
    if (result._tag === "Success") {
      const value = result[args];
      const local = parseLocal(value, options);
      return local === sameExit ? result : local;
    }
    result = wrapEncoding(ast, input, options, result);
    return flatMapEager2(result, (value) => {
      const local = parseLocal(value, options);
      return local === sameExit ? succeed6(value) : local;
    });
  };
}

// node_modules/effect/dist/internal/schema/compilerRegistry.js
var invalid2 = /* @__PURE__ */ Symbol();
var cache = /* @__PURE__ */ new WeakMap;
var compiler;
var compilerAdaptersEnabled = false;
var decodeChild = (ast) => compilerAdaptersEnabled ? lazyParser(resolve2, ast, "parser") : resolve2(ast).parser;
var makeChild = (ast) => compilerAdaptersEnabled ? lazyParser(resolve2, ast, "makeEffect") : resolve2(ast).makeEffect;
var makeField = (ast) => compileField(ast, makeChild);

class InterpretedEntry {
  ast;
  constructor(ast) {
    this.ast = ast;
  }
  get decodeEffect() {
    return this.cachedDecodeEffect ??= compile(this.ast, decodeChild);
  }
  get parser() {
    return this.decodeEffect;
  }
  get makeEffect() {
    return this.cachedMakeEffect ??= compile(this.ast, makeChild, makeField);
  }
}

class CompilerEntry extends InterpretedEntry {
  compiled;
  resolve;
  constructor(ast, compiled, resolve) {
    super(ast);
    this.compiled = compiled;
    this.resolve = resolve;
  }
  save(key, value) {
    Object.defineProperty(this, key, {
      value
    });
    return value;
  }
  operation(key) {
    const compiled = this.compiled;
    return typeof compiled === "function" ? compiled(this.ast, this.resolve, key) : compiled?.[key];
  }
  get is() {
    return this.save("is", this.operation("is"));
  }
  get decode() {
    return this.save("decode", this.operation("decode"));
  }
  get make() {
    return this.save("make", this.operation("make"));
  }
  get compiledMakeEffect() {
    return this.save("compiledMakeEffect", this.operation("makeEffect"));
  }
  get decodeEffect() {
    return this.save("decodeEffect", this.operation("decodeEffect") ?? compile(this.ast, (ast) => lazyParser(this.resolve, ast, "parser")));
  }
  get parser() {
    const decode = this.decode;
    return decode === undefined ? this.decodeEffect : this.save("parser", withDecode(decode, () => this.decodeEffect));
  }
  get makeEffect() {
    const makeEffect = this.compiledMakeEffect;
    if (makeEffect !== undefined)
      return this.save("makeEffect", makeEffect);
    const child = (ast) => lazyParser(this.resolve, ast, "makeEffect");
    return this.save("makeEffect", compile(this.ast, child, (ast) => compileField(ast, child)));
  }
}
function withDecode(fastDecode, decodeEffect) {
  let detailed;
  return (input, options) => {
    if (input !== missing) {
      try {
        const value = fastDecode(input, options);
        if (value !== invalid2)
          return value === input ? sameExit : succeed6(value);
      } catch (error) {
        return die3(error);
      }
    }
    return (detailed ??= decodeEffect())(input, options);
  };
}
function lazyParser(resolve, ast, operation) {
  const entry = resolve(ast);
  if (entry.compiled === undefined || Object.hasOwn(entry, operation)) {
    return entry[operation];
  }
  let parser;
  return (input, options) => (parser ??= entry[operation])(input, options);
}
function resolve2(ast) {
  const cached = cache.get(ast);
  if (cached !== undefined)
    return cached;
  const entry = compiler === undefined ? new InterpretedEntry(ast) : new CompilerEntry(ast, compiler(ast, resolve2), resolve2);
  cache.set(ast, entry);
  return entry;
}

// node_modules/effect/dist/SchemaParser.js
function makeEffect(schema) {
  const ast = schema.ast;
  let parser;
  return (input, options) => {
    return (parser ??= runWithCompiler(constructorCompiler, toType(ast)))(input, options?.disableChecks ? options?.parseOptions ? {
      ...options.parseOptions,
      disableChecks: true
    } : {
      disableChecks: true
    } : options?.parseOptions);
  };
}
function makeOption(schema) {
  const parser = makeEffect(schema);
  return (input, options) => {
    const exit = runSyncExit2(parser(input, options));
    if (isSuccess3(exit)) {
      return some2(exit.value);
    }
    getSchemaIssueOrThrow(exit.cause, "Option adapter can only return none for schema issues");
    return none2();
  };
}
function make7(schema) {
  return makeConstructorSync(toType(schema.ast));
}
function is(schema) {
  return _is(schema.ast);
}
function makeIs(ast) {
  if (!compilerAdaptersEnabled) {
    const parser = asExit(run(ast));
    return (input) => {
      const exit = parser(input, defaultParseOptions);
      if (isSuccess3(exit))
        return true;
      getSchemaIssueOrThrow(exit.cause, "Type guard adapter can only return false for schema issues");
      return false;
    };
  }
  const entry = resolve2(ast);
  const guard = entry.is;
  if (guard !== undefined) {
    return (input) => {
      try {
        return guard(input, defaultParseOptions);
      } catch (error) {
        getSchemaIssueOrThrow(die2(error), "Type guard adapter can only return false for schema issues");
        return false;
      }
    };
  }
  const parser = entry.parser;
  return (input) => {
    const exit = runSyncExit2(parserResult(parser(input, defaultParseOptions), input));
    if (isSuccess3(exit))
      return true;
    getSchemaIssueOrThrow(exit.cause, "Type guard adapter can only return false for schema issues");
    return false;
  };
}
function _is(ast) {
  const typeAST = toType(ast);
  let guard = (input) => {
    guard = makeIs(typeAST);
    return guard(input);
  };
  return (input) => {
    return guard(input);
  };
}
function decodeUnknownEffect(schema, options) {
  const parser = run(schema.ast);
  return options === undefined ? parser : (input, overrideOptions) => parser(input, mergeParseOptions(options, overrideOptions));
}
function encodeUnknownEffect(schema, options) {
  const parser = run(flip2(schema.ast));
  return options === undefined ? parser : (input, overrideOptions) => parser(input, mergeParseOptions(options, overrideOptions));
}
var mergeParseOptions = (options, overrideOptions) => overrideOptions ? {
  ...options,
  ...overrideOptions
} : options;
var getValue = (value) => {
  if (value === missing) {
    return fail5(new InvalidValue);
  }
  return succeed5(value);
};
function run(ast) {
  return runWithCompiler(normalCompiler, ast);
}
function parserResult(result, input) {
  if (result === sameExit) {
    return succeed5(input);
  }
  if (!effectIsExit(result)) {
    return flatMapEager2(result, getValue);
  }
  return result[args] === missing ? getValue(missing) : result;
}
function runWithCompiler(compiler, ast) {
  let parser;
  return (input, options) => {
    const result = (parser ??= compiler(ast))(input, options ?? defaultParseOptions);
    if (result === sameExit) {
      return succeed5(input);
    }
    if (!effectIsExit(result)) {
      return flatMapEager2(result, getValue);
    }
    return result[args] === missing ? getValue(missing) : result;
  };
}
function asExit(parser) {
  return (input, options) => runSyncExit2(parser(input, options));
}
function runSync2(effect, message) {
  const exit = runSyncExit2(effect);
  if (isSuccess3(exit)) {
    return exit.value;
  }
  const issue = getSchemaIssueOrThrow(exit.cause, message);
  throw new Error("Schema validation failed", {
    cause: issue
  });
}
var constructorDefectMessage = "Constructor adapter can only throw schema issues";
function throwConstructorDefect(error) {
  throw new Error(constructorDefectMessage, {
    cause: die2(error)
  });
}
function makeConstructorSync(ast) {
  let entry;
  return (input, options) => constructSync(entry ??= resolve2(ast), input, options);
}
function constructSync(entry, input, options) {
  const parseOptions = options?.disableChecks ? options.parseOptions ? {
    ...options.parseOptions,
    disableChecks: true
  } : {
    disableChecks: true
  } : options?.parseOptions ?? defaultParseOptions;
  const make = entry.make;
  if (make !== undefined && input !== missing) {
    let output;
    try {
      output = make(input, parseOptions);
    } catch (error) {
      throwConstructorDefect(error);
    }
    if (output !== invalid2 && output !== missing)
      return output;
  }
  return runSync2(parserResult(entry.makeEffect(input, parseOptions), input), constructorDefectMessage);
}
function makeClassSync(ast, input, options, construct) {
  const entry = resolve2(ast);
  const descriptor = getConstructorDescriptor(ast);
  if (descriptor === undefined || entry.make !== undefined || entry.compiledMakeEffect !== undefined) {
    return constructSync(entry, input, options);
  }
  if (descriptor.isConstructed(input))
    return input;
  const fields = constructSync((entry.resolve ?? resolve2)(descriptor.link.to), input, options);
  try {
    return construct(fields);
  } catch (error) {
    throwConstructorDefect(error);
  }
}
var normalCompiler = (ast) => resolve2(ast).parser;
var constructorCompiler = (ast) => resolve2(ast).makeEffect;

// node_modules/effect/dist/internal/schema/make.js
var TypeId9 = "~effect/Schema/Schema";
var RebuildOptions = /* @__PURE__ */ Symbol();
var SchemaProto = {
  [TypeId9]: TypeId9,
  get make() {
    const value = make7(this);
    Object.defineProperty(this, "make", {
      value,
      enumerable: true
    });
    return value;
  },
  get makeEffect() {
    const value = makeEffect(this);
    Object.defineProperty(this, "makeEffect", {
      value,
      enumerable: true
    });
    return value;
  },
  get makeOption() {
    const value = makeOption(this);
    Object.defineProperty(this, "makeOption", {
      value,
      enumerable: true
    });
    return value;
  },
  pipe() {
    return pipeArguments(this, arguments);
  },
  annotate(annotations) {
    return this.rebuild(annotate(this.ast, annotations));
  },
  annotateKey(annotations) {
    return this.rebuild(annotateKey(this.ast, annotations));
  },
  check(...checks) {
    return this.rebuild(appendChecks(this.ast, checks));
  },
  rebuild(ast) {
    return make8(ast, this[RebuildOptions]);
  }
};
function make8(ast, options) {
  function Schema() {}
  const self = Object.setPrototypeOf(Schema, SchemaProto);
  if (options && (Object.hasOwn(options, "name") || Object.hasOwn(options, "length") || Object.hasOwn(options, "__proto__"))) {
    Object.defineProperties(self, Object.getOwnPropertyDescriptors({
      ...options
    }));
  } else {
    Object.assign(self, options);
  }
  self[RebuildOptions] = options;
  self.ast = ast;
  return self;
}

// node_modules/effect/dist/RegExp.js
var RegExp2 = globalThis.RegExp;
var escape = (string) => string.replace(/[/\\^$*+?.()|[\]{}]/g, "\\$&");

// node_modules/effect/dist/internal/schema/toEquivalence.js
var toEquivalence = /* @__PURE__ */ memoize((ast) => {
  return recur(ast);
});
function recur(ast) {
  const annotation = resolve(ast)?.["toEquivalence"];
  if (annotation) {
    return annotation(isDeclaration(ast) ? ast.typeParameters.map(recur) : []);
  }
  switch (ast._tag) {
    case "Never":
      return strictEqual();
    case "Declaration":
      return declarationEquivalence(ast);
    case "Null":
    case "Undefined":
    case "Void":
    case "Unknown":
    case "Any":
    case "String":
    case "Number":
    case "Boolean":
    case "BigInt":
    case "Symbol":
    case "Literal":
    case "UniqueSymbol":
    case "ObjectKeyword":
    case "Enum":
    case "TemplateLiteral":
      return equals;
    case "Arrays": {
      const elements = ast.elements.map(recur);
      const rest = ast.rest.map(recur);
      const [head, ...tail] = rest;
      const tailLength = tail.length;
      return make((a, b) => {
        if (!Array.isArray(a) || !Array.isArray(b)) {
          return false;
        }
        const len = a.length;
        if (len !== b.length) {
          return false;
        }
        let i = 0;
        for (;i < Math.min(len, ast.elements.length); i++) {
          if (!elements[i](a[i], b[i])) {
            return false;
          }
        }
        if (rest.length > 0) {
          for (;i < len - tailLength; i++) {
            if (!head(a[i], b[i])) {
              return false;
            }
          }
          for (let j = 0;j < tailLength; j++) {
            if (!tail[j](a[i + j], b[i + j])) {
              return false;
            }
          }
        }
        return true;
      });
    }
    case "Objects": {
      if (ast.propertySignatures.length === 0 && ast.indexSignatures.length === 0) {
        return equals;
      }
      const propertySignatures = ast.propertySignatures.map((ps) => recur(ps.type));
      const indexSignatures = ast.indexSignatures.map((is) => recur(is.type));
      return make((a, b) => {
        if (!isObject(a) || !isObject(b)) {
          return false;
        }
        for (let i = 0;i < propertySignatures.length; i++) {
          const ps = ast.propertySignatures[i];
          const name = ps.name;
          const aHas = Object.hasOwn(a, name);
          const bHas = Object.hasOwn(b, name);
          if (isOptional(ps.type)) {
            if (aHas !== bHas) {
              return false;
            }
          }
          if (aHas && bHas && !propertySignatures[i](a[name], b[name])) {
            return false;
          }
        }
        for (let i = 0;i < indexSignatures.length; i++) {
          const is = ast.indexSignatures[i];
          const aKeys = getIndexSignatureKeys(a, is.parameter);
          const bKeys = getIndexSignatureKeys(b, is.parameter);
          if (aKeys.length !== bKeys.length)
            return false;
          for (let j = 0;j < aKeys.length; j++) {
            const key = aKeys[j];
            if (!Object.hasOwn(b, key) || !indexSignatures[i](a[key], b[key])) {
              return false;
            }
          }
        }
        return true;
      });
    }
    case "Union": {
      const types = toType(ast).types;
      const index = getCandidateIndex(types);
      const compiled = types.map((candidate, i) => [_is(candidate), recur(ast.types[i])]);
      return make((a, b) => {
        const candidates = index(a, false);
        for (let i = 0;i < candidates.length; i++) {
          const [is, equivalence] = compiled[candidates[i]];
          if (is(a) && is(b)) {
            return equivalence(a, b);
          }
        }
        return false;
      });
    }
    case "Suspend": {
      let equivalence;
      return make((a, b) => (equivalence ??= toEquivalence(ast.thunk()))(a, b));
    }
  }
}
function declarationEquivalence(ast) {
  const representation = ast.annotations?.representation;
  if (representation === undefined)
    return equals;
  switch (representation.id) {
    case "effect/schema/Option": {
      const [value] = declarationTypeParameters(ast);
      return (a, b) => a._tag === b._tag && (a._tag === "None" || value(a.value, b.value));
    }
    case "effect/schema/Result": {
      const [success, failure] = declarationTypeParameters(ast);
      return (a, b) => a._tag === b._tag && (a._tag === "Success" ? success(a.success, b.success) : failure(a.failure, b.failure));
    }
    case "effect/schema/CauseReason": {
      const [error, defect] = declarationTypeParameters(ast);
      return causeReasonEquivalence(error, defect);
    }
    case "effect/schema/Cause": {
      const [error, defect] = declarationTypeParameters(ast);
      return causeEquivalence(error, defect);
    }
    case "effect/schema/Exit": {
      const [value, error, defect] = declarationTypeParameters(ast);
      const cause = causeEquivalence(error, defect);
      return (a, b) => a._tag === b._tag && (a._tag === "Success" ? value(a.value, b.value) : cause(a.cause, b.cause));
    }
    case "effect/schema/ReadonlyMap": {
      const [key, value] = declarationTypeParameters(ast);
      return makeCompareMap(key, value);
    }
    case "effect/schema/ReadonlySet":
      return makeCompareSet(declarationTypeParameters(ast)[0]);
    case "effect/schema/RegExp":
      return (a, b) => a.source === b.source && a.flags === b.flags;
    case "effect/schema/URL":
      return (a, b) => a.toString() === b.toString();
    default:
      return equals;
  }
}
function declarationTypeParameters(ast) {
  return ast.typeParameters.map(recur);
}
function causeReasonEquivalence(error, defect) {
  return (a, b) => {
    if (a._tag !== b._tag)
      return false;
    switch (a._tag) {
      case "Fail":
        return error(a.error, b.error);
      case "Die":
        return defect(a.defect, b.defect);
      case "Interrupt":
        return a.fiberId === b.fiberId;
    }
  };
}
function causeEquivalence(error, defect) {
  const reasons = Array_(causeReasonEquivalence(error, defect));
  return (a, b) => reasons(a.reasons, b.reasons);
}

// node_modules/effect/dist/Struct.js
var pick = /* @__PURE__ */ dual(2, (self, keys) => {
  return buildStruct(self, (k, v) => hasPropertyKey(keys, k) ? [k, v] : undefined);
});
var omit = /* @__PURE__ */ dual(2, (self, keys) => {
  return buildStruct(self, (k, v) => !hasPropertyKey(keys, k) ? [k, v] : undefined);
});
var lambda = (f) => f;
function hasPropertyKey(keys, key) {
  return keys.some((candidate) => candidate === key || typeof candidate === "number" && String(candidate) === key);
}
function buildStruct(source, f) {
  const out = {};
  for (const k of Reflect.ownKeys(source)) {
    if (!Object.prototype.propertyIsEnumerable.call(source, k))
      continue;
    const res = f(k, source[k]);
    if (res) {
      const [nk, nv] = res;
      assignProperty(out, nk, nv);
    }
  }
  return out;
}

// node_modules/effect/dist/internal/schemaError.js
var SchemaErrorTypeId = "~effect/Schema/SchemaError";
function isSchemaError(u) {
  return hasProperty(u, SchemaErrorTypeId) && u[SchemaErrorTypeId] === SchemaErrorTypeId;
}

// node_modules/effect/dist/Schema.js
var TypeId10 = TypeId9;
function declareConstructor() {
  return (typeParameters, run, annotations) => {
    return make9(new Declaration(typeParameters.map(getAST), (typeParameters) => run(typeParameters.map((ast) => make9(ast))), annotations));
  };
}
function declare(is, annotations) {
  return declareConstructor()([], () => (input, ast, options) => is(input) ? succeed5(input) : fail5(new InvalidType(ast, input, options)), annotations);
}
function annotate2(annotations) {
  return (self) => self.annotate(annotations);
}
class SchemaError extends (/* @__PURE__ */ TaggedError2("SchemaError")) {
  [SchemaErrorTypeId] = SchemaErrorTypeId;
  constructor(issue) {
    const stackTraceLimit = getStackTraceLimit();
    setStackTraceLimit(0);
    try {
      super({
        issue
      });
    } finally {
      setStackTraceLimit(stackTraceLimit);
    }
  }
  get message() {
    return defaultFormatter(this.issue);
  }
  toJSON() {
    return {
      _tag: this._tag,
      message: this.message
    };
  }
  [NodeInspectSymbol]() {
    return this.toJSON();
  }
  toString() {
    return `SchemaError(${this.message})`;
  }
}
function isSchemaError2(u) {
  return isSchemaError(u);
}
function fromIssueEffect(self) {
  if (effectIsExit(self)) {
    return fromIssueExit(self);
  }
  return catchCause2(self, (cause) => failCauseSync2(() => map4(cause, (issue) => new SchemaError(issue))));
}
function fromIssueExit(exit) {
  return isSuccess3(exit) ? exit : failCause2(map4(exit.cause, (issue) => new SchemaError(issue)));
}
function getSchemaErrorOrThrow(cause, message) {
  let schemaError;
  for (const reason of cause.reasons) {
    if (!isFailReason2(reason) || !isSchemaError2(reason.error)) {
      throw new globalThis.Error(message, {
        cause
      });
    }
    schemaError ??= reason.error;
  }
  if (schemaError === undefined) {
    throw new globalThis.Error(message, {
      cause
    });
  }
  return schemaError;
}
function runSchemaErrorSync(self) {
  const exit = runSyncExit2(self);
  if (isSuccess3(exit)) {
    return exit.value;
  }
  throw getSchemaErrorOrThrow(exit.cause, "Sync adapter can only throw schema errors");
}
function decodeUnknownEffect2(schema, options) {
  const parser = decodeUnknownEffect(schema, options);
  return (input, options) => {
    return fromIssueEffect(parser(input, options));
  };
}
function encodeUnknownEffect2(schema, options) {
  const parser = encodeUnknownEffect(schema, options);
  return (input, options) => {
    return fromIssueEffect(parser(input, options));
  };
}
function encodeUnknownSync(schema, options) {
  const parser = encodeUnknownEffect2(schema, options);
  return (input, options) => {
    return runSchemaErrorSync(parser(input, options));
  };
}
var encodeSync = encodeUnknownSync;
var make9 = make8;
function isSchema(u) {
  return hasProperty(u, TypeId10) && u[TypeId10] === TypeId10;
}
var optionalKey2 = /* @__PURE__ */ lambda((schema) => make9(optionalKey(schema.ast), {
  schema
}));
var optional2 = /* @__PURE__ */ lambda((self) => {
  const schema = UndefinedOr(self);
  return make9(optional(self.ast), {
    schema
  });
});
var toType2 = /* @__PURE__ */ lambda((schema) => make9(toType(schema.ast), {
  schema
}));
var toEncoded2 = /* @__PURE__ */ lambda((schema) => make9(toEncoded(schema.ast), {
  schema
}));
function Literal2(literal) {
  const out = make9(new Literal(literal), {
    literal,
    transform(to) {
      return out.pipe(decodeTo2(Literal2(to), {
        decode: transform(() => to),
        encode: transform(() => literal)
      }));
    }
  });
  return out;
}
function templateLiteralParts(parts) {
  return parts.map((part) => isSchema(part) ? part.ast : new Literal(part));
}
function TemplateLiteral2(parts) {
  return make9(new TemplateLiteral(templateLiteralParts(parts)), {
    parts
  });
}
var Any2 = /* @__PURE__ */ make9(any);
var Unknown2 = /* @__PURE__ */ make9(unknown);
var Null2 = /* @__PURE__ */ make9(null_);
var Undefined2 = /* @__PURE__ */ make9(undefined_2);
var String5 = /* @__PURE__ */ make9(string2);
var Number5 = /* @__PURE__ */ make9(number2);
var Boolean3 = /* @__PURE__ */ make9(boolean);
function makeStruct(ast, fields) {
  return make9(ast, {
    fields,
    mapFields(f, options) {
      const fields = f(this.fields);
      return makeStruct(struct(fields, options?.unsafePreserveChecks ? this.ast.checks : undefined), fields);
    }
  });
}
function Struct(fields) {
  return makeStruct(struct(fields, undefined), fields);
}
function Record(key, value) {
  return make9(record(key.ast, value.ast), {
    key,
    value
  });
}
function StructWithRest(schema, records) {
  return make9(structWithRest(schema.ast, records.map(getAST)), {
    schema,
    records
  });
}
var ArraySchema = /* @__PURE__ */ lambda((schema) => make9(new Arrays(false, [], [schema.ast]), {
  value: schema
}));
var NonEmptyArray = /* @__PURE__ */ lambda((schema) => make9(new Arrays(false, [schema.ast], [schema.ast]), {
  value: schema
}));
function makeUnion(ast, members) {
  return make9(ast, {
    members,
    mapMembers(f, options) {
      const members = f(this.members);
      return makeUnion(union(members, this.ast.options, options?.unsafePreserveChecks ? this.ast.checks : undefined), members);
    }
  });
}
function Union2(members, options) {
  return makeUnion(union(members, options, undefined), members);
}
function Literals(literals) {
  const members = literals.map(Literal2);
  return make9(union(members, undefined, undefined), {
    literals,
    members,
    mapMembers(f) {
      return Union2(f(this.members));
    },
    pick(literals) {
      return Literals(literals);
    },
    transform(to) {
      return Union2(members.map((member, index) => member.transform(to[index])));
    }
  });
}
var NullOr = /* @__PURE__ */ lambda((self) => Union2([self, Null2]));
var UndefinedOr = /* @__PURE__ */ lambda((self) => Union2([self, Undefined2]));
function suspend3(f) {
  return make9(new Suspend(() => f().ast));
}
function check(...checks) {
  return (self) => self.check(...checks);
}
function brand(identifier) {
  return (schema) => make9(schema.ast, {
    schema,
    identifier
  });
}
function decodeTo2(to, transformation) {
  return (from) => {
    return make9(decodeTo(from.ast, to.ast, transformation ? makeTransformation(transformation) : passthrough2()), {
      from,
      to
    });
  };
}
function linkDecoding() {
  return (to, decode) => link()(to, {
    decode,
    encode: forbiddenEncoding
  });
}
function encodeTo(to, transformation) {
  return (from) => {
    return transformation ? decodeTo2(from, transformation)(to) : decodeTo2(from)(to);
  };
}
function withConstructorDefault2(defaultValue) {
  return (schema) => make9(withConstructorDefault(schema.ast, defaultValue), {
    schema
  });
}
function tag(literal) {
  return Literal2(literal).pipe(withConstructorDefault2(succeed5(literal)));
}
function TaggedStruct(value, fields) {
  return Struct({
    _tag: tag(value),
    ...fields
  });
}
function toTaggedUnion(tag) {
  return (self) => {
    const cases = {};
    const discriminants = [];
    const discriminantKeys = new Set;
    const guards = {};
    const isAnyOf = (keys) => (value) => keys.includes(value[tag]);
    walk(self);
    return Object.assign(self, {
      tag,
      cases,
      discriminants,
      isAnyOf,
      guards,
      match,
      matchOrElse
    });
    function walk(schema) {
      const ast = schema.ast;
      if (isUnion(ast) && "members" in schema && globalThis.Array.isArray(schema.members) && schema.members.every(isSchema)) {
        return schema.members.forEach(walk);
      }
      const sentinels = collectSentinels(ast);
      if (sentinels.length > 0) {
        const literal = sentinels.find((s) => s.key === tag)?.literal;
        if (isPropertyKey(literal)) {
          const key = typeof literal === "number" ? globalThis.String(literal) : literal;
          if (discriminantKeys.has(key)) {
            throw new globalThis.Error(`Duplicate discriminant: ${globalThis.String(literal)}`);
          }
          discriminantKeys.add(key);
          discriminants.push(literal);
          assignProperty(cases, literal, schema);
          assignProperty(guards, literal, is(toType2(schema)));
          return;
        }
      }
      throw new globalThis.Error("No literal or unique symbol found");
    }
    function match() {
      if (arguments.length === 1) {
        const cases = arguments[0];
        return function(value) {
          const key = value[tag];
          const handler = Object.hasOwn(cases, key) ? cases[key] : undefined;
          return handler(value);
        };
      }
      const value = arguments[0];
      const cases = arguments[1];
      const key = value[tag];
      const handler = Object.hasOwn(cases, key) ? cases[key] : undefined;
      return handler(value);
    }
    function matchOrElse() {
      if (arguments.length === 2) {
        const cases = arguments[0];
        const orElse = arguments[1];
        return function(value) {
          const key = value[tag];
          const handler = Object.hasOwn(cases, key) ? cases[key] ?? orElse : orElse;
          return handler(value);
        };
      }
      const value = arguments[0];
      const cases = arguments[1];
      const orElse = arguments[2];
      const key = value[tag];
      const handler = Object.hasOwn(cases, key) ? cases[key] ?? orElse : orElse;
      return handler(value);
    }
  };
}
function instanceOf(constructor, annotations) {
  return declare((u) => u instanceof constructor, annotations);
}
function link() {
  return (encodeTo, transformation) => {
    return new Link(encodeTo.ast, makeTransformation(transformation));
  };
}
var makeFilter2 = makeFilter;
var TRIMMED_PATTERN = "^\\S[\\s\\S]*\\S$|^\\S$|^$";
function isTrimmed(annotations) {
  const regExp = new globalThis.RegExp(TRIMMED_PATTERN);
  return makeFilter2((s) => s.trim() === s, {
    expected: "a string with no leading or trailing whitespace",
    representation: {
      id: "effect/schema/isTrimmed",
      payload: null
    },
    toJsonSchema: () => ({
      pattern: regExp.source
    }),
    toCode: () => ({
      runtime: "Schema.isTrimmed()"
    }),
    arbitraryConstraint: {
      patterns: [{
        source: TRIMMED_PATTERN,
        flags: ""
      }]
    },
    ...annotations
  });
}
function isPattern2(regExp, annotations) {
  const source = regExp.source;
  const flags = regExp.flags;
  const canExport = /^[dg]*uy?$/.test(flags);
  const runtimeRegExp = flags === "" ? `new globalThis.RegExp(${format(source)})` : `new globalThis.RegExp(${format(source)}, ${format(flags)})`;
  return isPattern(regExp, {
    toJsonSchema: () => canExport ? {
      pattern: flags.endsWith("y") ? `^(?:${source})` : source
    } : [{}, true],
    toCode: () => ({
      runtime: `Schema.isPattern(${runtimeRegExp})`
    }),
    ...annotations
  });
}
function isBase64(annotations) {
  const pattern = "^([0-9a-zA-Z+/]{4})*(([0-9a-zA-Z+/]{2}==)|([0-9a-zA-Z+/]{3}=))?$";
  const regExp = /^[0-9a-zA-Z+/]*={0,2}$/;
  return makeFilter2((s) => s.length % 4 === 0 && regExp.test(s), {
    expected: "a base64 encoded string",
    representation: {
      id: "effect/schema/isBase64",
      payload: null
    },
    toJsonSchema: () => ({
      pattern
    }),
    arbitraryConstraint: {
      patterns: [{
        source: pattern,
        flags: ""
      }]
    },
    toCode: () => ({
      runtime: "Schema.isBase64()"
    }),
    ...annotations
  });
}
function literalToJsonSchema(literal, original, pattern) {
  if (literal.length === 0)
    return original.length === 0 ? {} : [{}, true];
  const constraint = {
    pattern: new globalThis.RegExp(pattern).source
  };
  return literal === original ? constraint : [constraint, true];
}
function isStartingWith(startsWith, annotations) {
  const formatted = JSON.stringify(startsWith);
  const regExp = new globalThis.RegExp(`^${escape(startsWith)}`);
  const jsonSchemaLiteral = startsWith.replace(/[\uD800-\uDBFF]$/, "");
  return makeFilter2((s) => s.startsWith(startsWith), {
    expected: `a string starting with ${formatted}`,
    representation: {
      id: "effect/schema/isStartingWith",
      payload: {
        startsWith
      }
    },
    toJsonSchema: () => literalToJsonSchema(jsonSchemaLiteral, startsWith, `^${escape(jsonSchemaLiteral)}`),
    toCode: () => ({
      runtime: `Schema.isStartingWith(${format(startsWith)})`
    }),
    arbitraryConstraint: {
      patterns: [{
        source: regExp.source,
        flags: regExp.flags
      }]
    },
    ...annotations
  });
}
var Finite = /* @__PURE__ */ make9(finite);
function makeIsGreaterThan(options) {
  const gt = isGreaterThan(options.order);
  const formatter = options.formatter ?? format;
  return (exclusiveMinimum, annotations) => {
    return makeFilter2((input) => gt(input, exclusiveMinimum), {
      expected: `a value greater than ${formatter(exclusiveMinimum)}`,
      arbitraryConstraint: {
        order: options.order,
        minimum: exclusiveMinimum,
        exclusiveMinimum: true
      },
      ...options.annotate?.(exclusiveMinimum),
      ...annotations
    });
  };
}
function makeIsGreaterThanOrEqualTo(options) {
  const gte = isGreaterThanOrEqualTo(options.order);
  const formatter = options.formatter ?? format;
  return (minimum, annotations) => {
    return makeFilter2((input) => gte(input, minimum), {
      expected: `a value greater than or equal to ${formatter(minimum)}`,
      arbitraryConstraint: {
        order: options.order,
        minimum
      },
      ...options.annotate?.(minimum),
      ...annotations
    });
  };
}
function makeIsLessThanOrEqualTo(options) {
  const lte = isLessThanOrEqualTo(options.order);
  const formatter = options.formatter ?? format;
  return (maximum, annotations) => {
    return makeFilter2((input) => lte(input, maximum), {
      expected: `a value less than or equal to ${formatter(maximum)}`,
      arbitraryConstraint: {
        order: options.order,
        maximum
      },
      ...options.annotate?.(maximum),
      ...annotations
    });
  };
}
function makeIsBetween(deriveOptions) {
  const greaterThanOrEqualTo = isGreaterThanOrEqualTo(deriveOptions.order);
  const greaterThan = isGreaterThan(deriveOptions.order);
  const lessThanOrEqualTo = isLessThanOrEqualTo(deriveOptions.order);
  const lessThan = isLessThan(deriveOptions.order);
  const formatter = deriveOptions.formatter ?? format;
  return (options, annotations) => {
    const gte = options.exclusiveMinimum ? greaterThan : greaterThanOrEqualTo;
    const lte = options.exclusiveMaximum ? lessThan : lessThanOrEqualTo;
    return makeFilter2((input) => gte(input, options.minimum) && lte(input, options.maximum), {
      expected: `a value between ${formatter(options.minimum)}${options.exclusiveMinimum ? " (excluded)" : ""} and ${formatter(options.maximum)}${options.exclusiveMaximum ? " (excluded)" : ""}`,
      arbitraryConstraint: {
        order: deriveOptions.order,
        minimum: options.minimum,
        maximum: options.maximum,
        ...options.exclusiveMinimum && {
          exclusiveMinimum: true
        },
        ...options.exclusiveMaximum && {
          exclusiveMaximum: true
        }
      },
      ...deriveOptions.annotate?.(options),
      ...annotations
    });
  };
}
function encodeNumberPayload(number) {
  if (!globalThis.Number.isFinite(number)) {
    throw new globalThis.RangeError(`Expected a finite number, got ${format(number)}`);
  }
  return number;
}
var isGreaterThan3 = /* @__PURE__ */ makeIsGreaterThan({
  order: Number2,
  annotate: (exclusiveMinimum) => ({
    representation: {
      id: "effect/schema/isGreaterThan",
      payload: {
        exclusiveMinimum: encodeNumberPayload(exclusiveMinimum)
      }
    },
    toJsonSchema: () => ({
      exclusiveMinimum
    }),
    toCode: () => ({
      runtime: `Schema.isGreaterThan(${format(exclusiveMinimum)})`
    })
  })
});
var isGreaterThanOrEqualTo3 = /* @__PURE__ */ makeIsGreaterThanOrEqualTo({
  order: Number2,
  annotate: (minimum) => ({
    representation: {
      id: "effect/schema/isGreaterThanOrEqualTo",
      payload: {
        minimum: encodeNumberPayload(minimum)
      }
    },
    toJsonSchema: () => ({
      minimum
    }),
    toCode: () => ({
      runtime: `Schema.isGreaterThanOrEqualTo(${format(minimum)})`
    })
  })
});
var isLessThanOrEqualTo3 = /* @__PURE__ */ makeIsLessThanOrEqualTo({
  order: Number2,
  annotate: (maximum) => ({
    representation: {
      id: "effect/schema/isLessThanOrEqualTo",
      payload: {
        maximum: encodeNumberPayload(maximum)
      }
    },
    toJsonSchema: () => ({
      maximum
    }),
    toCode: () => ({
      runtime: `Schema.isLessThanOrEqualTo(${format(maximum)})`
    })
  })
});
var isBetween = /* @__PURE__ */ makeIsBetween({
  order: Number2,
  annotate: (options) => {
    const exclusiveMinimum = options.exclusiveMinimum ? true : undefined;
    const exclusiveMaximum = options.exclusiveMaximum ? true : undefined;
    const payload = {
      minimum: encodeNumberPayload(options.minimum),
      maximum: encodeNumberPayload(options.maximum),
      ...exclusiveMinimum && {
        exclusiveMinimum
      },
      ...exclusiveMaximum && {
        exclusiveMaximum
      }
    };
    return {
      representation: {
        id: "effect/schema/isBetween",
        payload
      },
      toJsonSchema: () => ({
        [exclusiveMinimum ? "exclusiveMinimum" : "minimum"]: options.minimum,
        [exclusiveMaximum ? "exclusiveMaximum" : "maximum"]: options.maximum
      }),
      toCode: () => ({
        runtime: `Schema.isBetween({ minimum: ${format(options.minimum)}, maximum: ${format(options.maximum)}, exclusiveMinimum: ${format(exclusiveMinimum)}, exclusiveMaximum: ${format(exclusiveMaximum)} })`
      })
    };
  }
});
function isInt(annotations) {
  return makeFilter2((n) => globalThis.Number.isSafeInteger(n), {
    expected: "an integer",
    representation: {
      id: "effect/schema/isInt",
      payload: null
    },
    toJsonSchema: () => ({
      type: "integer",
      minimum: globalThis.Number.MIN_SAFE_INTEGER,
      maximum: globalThis.Number.MAX_SAFE_INTEGER
    }),
    toCode: () => ({
      runtime: "Schema.isInt()"
    }),
    arbitraryConstraint: {
      number: "integer"
    },
    ...annotations
  });
}
var Int = /* @__PURE__ */ Number5.check(/* @__PURE__ */ isInt());
function makeIsMinLength(minLength, minCodePoints, annotations) {
  return makeFilter2((input) => input.length >= minLength, {
    expected: `a value with a length of at least ${minLength}`,
    representation: {
      id: "effect/schema/isMinLength",
      payload: {
        minLength
      }
    },
    toJsonSchema: ({
      type
    }) => type === "string" ? minLength <= 1 ? {
      minLength: minCodePoints
    } : [{
      minLength: minCodePoints
    }, true] : type === "array" ? {
      minItems: minLength
    } : type === undefined ? [{
      minLength: minCodePoints,
      minItems: minLength
    }, true] : [{}, true],
    toCode: () => ({
      runtime: `Schema.isMinLength(${minLength})`
    }),
    [STRUCTURAL_ANNOTATION_KEY]: true,
    arbitraryConstraint: {
      minLength
    },
    ...annotations
  });
}
function isNonEmpty(annotations) {
  return makeIsMinLength(1, 1, annotations);
}
var getErrorOptionsKey = (options) => (options?.includeStack === true ? 1 : 0) | (options?.excludeCause === true ? 2 : 0);
var getErrorOptions = (key) => {
  switch (key) {
    case 0:
      return;
    case 1:
      return {
        includeStack: true
      };
    case 2:
      return {
        excludeCause: true
      };
    case 3:
      return {
        includeStack: true,
        excludeCause: true
      };
  }
};
var defectSchemaCache = [];
function Defect(options) {
  const key = getErrorOptionsKey(options);
  const cached = defectSchemaCache[key];
  if (cached !== undefined) {
    return cached;
  }
  const schema = Json2.pipe(decodeTo2(Unknown2, defectFromJson(getErrorOptions(key))));
  defectSchemaCache[key] = schema;
  return schema;
}
var RegExp3 = /* @__PURE__ */ instanceOf(globalThis.RegExp, {
  representation: {
    id: "effect/schema/RegExp",
    payload: null
  },
  toCode: () => ({
    runtime: `Schema.RegExp`,
    Type: `globalThis.RegExp`
  }),
  expected: "RegExp",
  toCodecJson: () => link()(Struct({
    source: String5,
    flags: String5
  }), transformEffect2({
    decode: (e, options) => try_2({
      try: () => new globalThis.RegExp(e.source, e.flags),
      catch: () => new InvalidValue({
        expected: "valid RegExp source and flags"
      }, e, options)
    }),
    encode: (regExp) => succeed5({
      source: regExp.source,
      flags: regExp.flags
    })
  }))
});
var URLString = /* @__PURE__ */ String5.annotate({
  expected: "a string that will be decoded as a URL"
});
var URL2 = /* @__PURE__ */ instanceOf(globalThis.URL, {
  representation: {
    id: "effect/schema/URL",
    payload: null
  },
  toCode: () => ({
    runtime: `Schema.URL`,
    Type: `globalThis.URL`
  }),
  expected: "URL",
  toCodecJson: () => link()(URLString, urlFromString)
});
var JsonString = /* @__PURE__ */ String5.annotate({
  expected: "a string that will be decoded as JSON"
});
function fromJsonString2(schema, options) {
  return JsonString.pipe(decodeTo2(schema, fromJsonString(options)));
}
var File = /* @__PURE__ */ instanceOf(globalThis.File, {
  representation: {
    id: "effect/schema/File",
    payload: null
  },
  toCode: () => ({
    runtime: `Schema.File`,
    Type: `globalThis.File`
  }),
  expected: "File",
  toCodecJson: () => link()(Struct({
    data: String5.check(isBase64()),
    type: String5,
    name: String5,
    lastModified: Int
  }), transformEffect2({
    decode: (e, options) => match2(decode(e.data), {
      onFailure: () => fail5(new InvalidValue({
        expected: "a valid Base64 string"
      }, e.data, options)),
      onSuccess: (bytes) => {
        const buffer = new globalThis.Uint8Array(bytes);
        return succeed5(new globalThis.File([buffer], e.name, {
          type: e.type,
          lastModified: e.lastModified
        }));
      }
    }),
    encode: (file, options) => tryPromise2({
      try: async () => {
        const bytes = new globalThis.Uint8Array(await file.arrayBuffer());
        return {
          data: encode(bytes),
          type: file.type,
          name: file.name,
          lastModified: file.lastModified
        };
      },
      catch: () => new InvalidValue({
        expected: "a readable File"
      }, file, options)
    })
  }))
});
var URLSearchParams2 = /* @__PURE__ */ instanceOf(globalThis.URLSearchParams, {
  representation: {
    id: "effect/schema/URLSearchParams",
    payload: null
  },
  toCode: () => ({
    runtime: `Schema.URLSearchParams`,
    Type: `globalThis.URLSearchParams`
  }),
  expected: "URLSearchParams",
  toCodecJson: () => link()(String5.annotate({
    expected: "a query string that will be decoded as URLSearchParams"
  }), transform2({
    decode: (e) => new globalThis.URLSearchParams(e),
    encode: (params) => params.toString()
  }))
});
var Trimmed = /* @__PURE__ */ String5.check(/* @__PURE__ */ isTrimmed());
var Trim = /* @__PURE__ */ String5.annotate({
  expected: "a string that will be decoded as a trimmed string"
}).pipe(/* @__PURE__ */ decodeTo2(Trimmed, /* @__PURE__ */ trim3()));
var Base64String = /* @__PURE__ */ String5.annotate({
  expected: "a base64 encoded string that will be decoded as Uint8Array",
  format: "byte",
  contentEncoding: "base64"
});
var Uint8Array2 = /* @__PURE__ */ instanceOf(globalThis.Uint8Array, {
  representation: {
    id: "effect/schema/Uint8Array",
    payload: null
  },
  toCode: () => ({
    runtime: `Schema.Uint8Array`,
    Type: `globalThis.Uint8Array`
  }),
  expected: "Uint8Array",
  toCodecJson: () => link()(Base64String, uint8ArrayFromBase64String)
});
var dateTimeUtcFromString = /* @__PURE__ */ transformEffect2({
  decode: (s, options) => {
    return match(make6(s), {
      onNone: () => fail5(new InvalidValue({
        expected: "a valid UTC DateTime string"
      }, s, options)),
      onSome: (result) => succeed5(toUtc2(result))
    });
  },
  encode: (utc) => succeed5(formatIso2(utc))
});
var arbitraryMinimumDateTimestamp = -8640000000000000;
var arbitraryMaximumDateTimestamp = 8640000000000000;
var arbitraryMinimumZonedDateTimeTimestamp = arbitraryMinimumDateTimestamp + 14 * 60 * 60 * 1000;
var arbitraryMaximumZonedDateTimeTimestamp = arbitraryMaximumDateTimestamp - 14 * 60 * 60 * 1000;
var arbitraryMinimumTimeZoneOffset = -12 * 60 * 60 * 1000;
var arbitraryMaximumTimeZoneOffset = 14 * 60 * 60 * 1000;
function dateTimeArbitraryBounds(constraint, domainMinimum, domainMaximum) {
  const minimum = Math.max(domainMinimum, constraint?.minimum === undefined ? domainMinimum : constraint.minimum.epochMilliseconds + (constraint.exclusiveMinimum === true ? 1 : 0));
  const maximum = Math.min(domainMaximum, constraint?.maximum === undefined ? domainMaximum : constraint.maximum.epochMilliseconds - (constraint.exclusiveMaximum === true ? 1 : 0));
  return minimum <= maximum ? [minimum, maximum] : [domainMinimum, domainMaximum];
}
function dateTimeArbitraryInteger(minimum, maximum) {
  return Int.check(isBetween({
    minimum,
    maximum
  }));
}
var DateTimeUtc = /* @__PURE__ */ declare((u) => isDateTime2(u) && isUtc2(u), {
  representation: {
    id: "effect/schema/DateTimeUtc",
    payload: null
  },
  toCode: () => ({
    runtime: `Schema.DateTimeUtc`,
    Type: `DateTime.Utc`,
    importDeclarations: [`import * as DateTime from "effect/DateTime"`]
  }),
  expected: "DateTime.Utc",
  toCodecArbitrary: ({
    constraint
  }) => {
    const [minimum, maximum] = dateTimeArbitraryBounds(constraint, arbitraryMinimumDateTimestamp, arbitraryMaximumDateTimestamp);
    return linkDecoding()(dateTimeArbitraryInteger(minimum, maximum), transform(makeUnsafe4));
  },
  toCodecJson: () => link()(String5, dateTimeUtcFromString),
  toFormatter: () => (utc) => utc.toString()
});
var immerable = /* @__PURE__ */ globalThis.Symbol.for("immer-draftable");
var payloadToken = {};
function makeClass(Inherited, identifier, struct2, annotations, proto) {
  const getClassSchema = getClassSchemaFactory(struct2, identifier, annotations);
  const ClassTypeId = getClassTypeId(identifier);
  const out = class extends Inherited {
    constructor(...[input, options]) {
      const internalOptions = options;
      const payload = internalOptions?.["~payload"];
      const value = payload?.token === payloadToken ? payload.value : struct2.make(input ?? {}, options);
      super(value, {
        ...options,
        disableChecks: true,
        "~payload": {
          token: payloadToken,
          value
        }
      });
    }
    static [TypeId10] = TypeId10;
    get [ClassTypeId]() {
      return ClassTypeId;
    }
    static [immerable] = true;
    static identifier = identifier;
    static fields = struct2.fields;
    static get ast() {
      return getClassSchema(this).ast;
    }
    static pipe() {
      return pipeArguments(this, arguments);
    }
    static rebuild(ast) {
      return getClassSchema(this).rebuild(ast);
    }
    static make(input, options) {
      return makeClassSync(toType(getClassSchema(this).ast), input ?? {}, options, (fields) => makeClassTrusted(this, fields));
    }
    static makeOption(input, options) {
      return makeOption(getClassSchema(this))(input ?? {}, options);
    }
    static makeEffect(input, options) {
      return getClassSchema(this).makeEffect(input ?? {}, options);
    }
    static annotate(annotations) {
      return this.rebuild(annotate(this.ast, annotations));
    }
    static annotateKey(annotations) {
      return this.rebuild(annotateKey(this.ast, annotations));
    }
    static check(...checks) {
      return this.rebuild(appendChecks(this.ast, checks));
    }
    static extend(identifier2) {
      return (schema, annotations) => {
        const extension = isStruct(schema) ? schema : Struct(schema);
        const fields = {
          ...struct2.fields,
          ...extension.fields
        };
        const ast = struct(fields, struct2.ast.checks, {
          identifier: identifier2
        });
        return makeClass(this, identifier2, makeStruct(appendChecks(ast, extension.ast.checks), fields), annotations, proto);
      };
    }
    static mapFields(f, options) {
      return struct2.mapFields(f, options);
    }
  };
  if (proto !== undefined) {
    Object.assign(out.prototype, proto(identifier));
  }
  return out;
}
function makeClassTrusted(self, fields) {
  return new self(fields, {
    "~payload": {
      token: payloadToken,
      value: fields
    }
  });
}
function getClassTransformation(self) {
  return new Transformation(transform((input) => makeClassTrusted(self, input)), passthrough());
}
function getClassTypeId(identifier) {
  return `~effect/Schema/Class/${identifier}`;
}
function getClassSchemaFactory(from, identifier, annotations) {
  let memo;
  return (self) => {
    if (memo !== undefined) {
      return memo;
    }
    const ClassTypeId = getClassTypeId(identifier);
    const isClassValue = (input) => input instanceof self || hasProperty(input, ClassTypeId);
    const transformation = getClassTransformation(self);
    const to = make9(new Declaration([from.ast], () => (input, ast, options) => {
      return isClassValue(input) ? succeed5(input) : fail5(new InvalidType(ast, input, options));
    }, {
      identifier,
      [CONSTRUCTOR_ANNOTATION_KEY]: ([from]) => ({
        isConstructed: isClassValue,
        link: new Link(from, transformation)
      }),
      toCodec: ([from]) => new Link(from.ast, transformation),
      toEquivalence: ([from]) => from,
      toFormatter: ([from]) => (t) => `${self.identifier}(${from(t)})`,
      [SENTINELS_ANNOTATION_KEY]: collectSentinels(from.ast),
      ...annotations
    }));
    return memo = decodeTo2(to, transformation)(from);
  };
}
function isStruct(schema) {
  return isSchema(schema);
}
var Class3 = (identifier) => (schema, annotations) => {
  const struct = isStruct(schema) ? schema : Struct(schema);
  return makeClass(Class2, identifier, struct, annotations, (identifier) => ({
    toString() {
      return `${identifier}(${format({
        ...this
      })})`;
    }
  }));
};
var Error3 = (identifier) => (schema, annotations) => {
  const struct = isStruct(schema) ? schema : Struct(schema);
  const self = makeClass(Error2, identifier, struct, annotations, (identifier) => ({
    name: identifier
  }));
  return self;
};
var TaggedError3 = (identifier) => {
  return (tagValue, schema, annotations) => {
    const struct = isStruct(schema) ? schema.mapFields((fields) => ({
      _tag: tag(tagValue),
      ...fields
    }), {
      unsafePreserveChecks: true
    }) : TaggedStruct(tagValue, schema);
    return Error3(identifier ?? tagValue)(struct, annotations);
  };
};
function toEquivalence2(schema) {
  return toEquivalence(schema.ast);
}
var Json2 = /* @__PURE__ */ make9(/* @__PURE__ */ annotate(Json, {
  toCode: () => ({
    runtime: "Schema.Json",
    Type: "Schema.Json"
  })
}));
// node_modules/effect/dist/Channel.js
var TypeId11 = "~effect/Channel";
var ChannelProto = {
  [TypeId11]: {
    _Env: identity,
    _InErr: identity,
    _InElem: identity,
    _OutErr: identity,
    _OutElem: identity
  },
  pipe() {
    return pipeArguments(this, arguments);
  }
};
var toTransform = (channel) => channel.transform;
var runWith = (self, f, onHalt) => suspend2(() => {
  const scope = makeUnsafe2();
  const makePull = toTransform(self)(done2(), scope);
  return catchDone(flatMap2(makePull, f), onHalt ? onHalt : succeed5).pipe(onExit2((exit) => close(scope, exit)));
});
var runForEach = /* @__PURE__ */ dual(2, (self, f) => runWith(self, (pull) => forever2(flatMap2(pull, f), {
  disableYield: true
})));
// node_modules/effect/dist/Stream.js
var runForEach2 = /* @__PURE__ */ dual(2, (self, f) => runForEach(self.channel, (arr) => {
  let i = 0;
  return whileLoop2({
    while: () => i < arr.length,
    body: () => f(arr[i++]),
    step: constVoid
  });
}));
// node_modules/@opencode/schema/dist/schema.js
var PositiveInt = Int.check(isGreaterThan3(0));
var NonNegativeInt = Int.check(isGreaterThanOrEqualTo3(0));
var RelativePath = String5.pipe(brand("RelativePath"), annotate2({ identifier: "RelativePath" }));
var AbsolutePath = String5.pipe(brand("AbsolutePath"), annotate2({ identifier: "AbsolutePath" }));
var optional3 = (schema) => optionalKey2(schema).pipe(decodeTo2(optional2(toType2(schema)), {
  decode: passthrough({ strict: false }),
  encode: transformOptional(filter((value) => value !== undefined))
}));
var withStatics = (schema, methods) => Object.defineProperties(schema, Object.getOwnPropertyDescriptors(methods));
var statics = (methods) => (schema) => withStatics(schema, methods(schema));
var DateTimeUtcFromMillis = Finite.pipe(decodeTo2(DateTimeUtc, {
  decode: transform((value) => makeUnsafe4(value)),
  encode: transform((value) => toEpochMillis2(value))
}));

// node_modules/@opencode/schema/dist/identifier.js
var length = 26;
var chars = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz";
var lastTimestamp = 0;
var counter = 0;
function ascending() {
  return create(false);
}
function descending() {
  return create(true);
}
function create(descending, timestamp = Date.now()) {
  if (timestamp !== lastTimestamp) {
    lastTimestamp = timestamp;
    counter = 0;
  }
  counter++;
  const current = BigInt(timestamp) * 0x1000n + BigInt(counter);
  const value = descending ? ~current : current;
  const time = Array.from({ length: 6 }, (_, index) => Number(value >> BigInt(40 - 8 * index) & 0xffn).toString(16).padStart(2, "0")).join("");
  const bytes = crypto.getRandomValues(new Uint8Array(length - 12));
  return time + Array.from(bytes, (byte) => chars[byte % 62]).join("");
}
// node_modules/@opencode/schema/dist/project-id.js
var ProjectID = String5.pipe(brand("Project.ID"), annotate2({ identifier: "Project.ID" }), statics((schema) => ({ global: schema.make("global") })));

// node_modules/@opencode/schema/dist/workspace-id.js
var WorkspaceID = String5.check(isStartingWith("wrk")).pipe(brand("Workspace.ID"), annotate2({ identifier: "Workspace.ID" }), statics((schema) => {
  const create = () => schema.make("wrk_" + ascending());
  return {
    ascending: (id) => {
      if (!id)
        return create();
      return schema.make(id);
    },
    create
  };
}));

// node_modules/@opencode/schema/dist/location.js
var Ref = Struct({
  directory: AbsolutePath,
  workspaceID: optional3(WorkspaceID)
}).annotate({ identifier: "Location.Ref" });
var PublicRef = Struct(omit(Ref.fields, ["workspaceID"])).annotate({
  identifier: "Location.PublicRef"
});

class Info extends Class3("Location.Info")({
  directory: AbsolutePath,
  workspaceID: optional3(WorkspaceID),
  project: Struct({
    id: ProjectID,
    directory: AbsolutePath,
    canonical: AbsolutePath
  })
}) {
}
var PublicInfo = Struct(omit(Info.fields, ["workspaceID"])).annotate({
  identifier: "Location.PublicInfo"
});

// node_modules/@opencode/schema/dist/event.js
var ID = String5.check(isStartingWith("evt_")).pipe(brand("Event.ID"), annotate2({ identifier: "Event.ID" }), statics((schema) => ({ create: () => schema.make("evt_" + ascending()) })));
var Seq = Int.check(isGreaterThanOrEqualTo3(0)).pipe(brand("Event.Seq"), annotate2({ identifier: "Event.Seq" }));
var Version = Int.check(isGreaterThanOrEqualTo3(1)).pipe(brand("Event.Version"), annotate2({ identifier: "Event.Version" }));
var DurableEnvelope = Struct({ aggregateID: String5, seq: Seq, version: Version });
function durable(input) {
  const data = Struct(input.schema);
  const durable = Struct({
    aggregateID: DurableEnvelope.fields.aggregateID,
    seq: DurableEnvelope.fields.seq,
    version: Literal2(input.durable.version).pipe(decodeTo2(toType2(Version), transform2({
      decode: () => Version.make(input.durable.version),
      encode: () => input.durable.version
    })))
  });
  return Struct({
    id: ID,
    created: Finite,
    metadata: optional3(Record(String5, Unknown2)),
    type: Literal2(input.type),
    durable,
    location: optional3(Ref),
    data
  }).annotate({ identifier: input.identifier ?? input.type }).pipe(statics(() => ({
    type: input.type,
    durability: "durable",
    durable: input.durable,
    data
  })));
}
function ephemeral(input) {
  const data = Struct(input.schema);
  return Struct({
    id: ID,
    created: Finite,
    metadata: optional3(Record(String5, Unknown2)),
    type: Literal2(input.type),
    location: optional3(Ref),
    data
  }).annotate({ identifier: input.identifier ?? input.type }).pipe(statics(() => ({
    type: input.type,
    durability: "ephemeral",
    durable: undefined,
    data
  })));
}
function inventory(...definitions) {
  return Object.freeze(definitions);
}
// node_modules/@opencode/schema/dist/integration-id.js
var IntegrationID = String5.pipe(brand("Integration.ID"), annotate2({ identifier: "Integration.ID" }));
var IntegrationMethodID = String5.pipe(brand("Integration.MethodID"), annotate2({ identifier: "Integration.MethodID" }));

// node_modules/@opencode/schema/dist/credential.js
var ID2 = String5.pipe(brand("Credential.ID"), annotate2({ identifier: "Credential.ID" }), statics((schema) => ({ create: () => schema.make("cred_" + ascending()) })));
var Updated = ephemeral({
  type: "credential.updated",
  schema: { integrationID: IntegrationID, credentialID: ID2 }
});
var Switched = ephemeral({
  type: "credential.switched",
  schema: { integrationID: IntegrationID, credentialID: NullOr(ID2) }
});
var Event = {
  Updated,
  Switched,
  Definitions: inventory(Updated, Switched)
};
var OAuth = Struct({
  type: Literal2("oauth"),
  methodID: IntegrationMethodID,
  refresh: String5,
  access: String5,
  expires: NonNegativeInt,
  metadata: optional3(Record(String5, Unknown2))
}).annotate({ identifier: "Credential.OAuth" });
var Key = Struct({
  type: Literal2("key"),
  key: String5,
  metadata: optional3(Record(String5, Unknown2))
}).annotate({ identifier: "Credential.Key" });
var External = Struct({
  type: Literal2("external"),
  methodID: IntegrationMethodID,
  metadata: optional3(Record(String5, Unknown2))
}).annotate({ identifier: "Credential.External" });
var Value = Union2([OAuth, Key, External]).pipe(toTaggedUnion("type")).annotate({ identifier: "Credential.Value" });
var Entry = Struct({
  id: ID2,
  integrationID: IntegrationID,
  label: String5,
  active: Boolean3,
  value: Value
}).annotate({ identifier: "Credential.Entry" });
var CreateInput = Struct({
  id: optional3(ID2),
  integrationID: IntegrationID,
  label: optional3(String5),
  value: Value,
  activate: optional3(Boolean3)
}).annotate({ identifier: "Credential.CreateInput" });

// node_modules/@opencode/schema/dist/connection.js
var Status = Struct({
  status: Literals(["needs_auth"]),
  message: String5,
  url: optional3(String5)
}).annotate({ identifier: "Connection.Status" });
var CredentialInfo = Struct({
  type: Literal2("credential"),
  id: ID2,
  label: String5,
  method: Literals(["key", "oauth", "external"]),
  status: optional3(Status)
}).annotate({ identifier: "Connection.CredentialInfo" });
var EnvInfo = Struct({
  type: Literal2("env"),
  name: String5,
  status: optional3(Status)
}).annotate({ identifier: "Connection.EnvInfo" });
var Info2 = Union2([CredentialInfo, EnvInfo]).pipe(toTaggedUnion("type")).annotate({ identifier: "Connection.Info" });
// node_modules/@opencode/schema/dist/form.js
var IDSchema = String5.check(isStartingWith("frm_")).pipe(brand("Form.ID"), annotate2({ identifier: "Form.ID" }));
var ID3 = IDSchema.pipe(statics((schema) => ({ create: (id) => schema.make(id ?? "frm_" + ascending()) })));
var Metadata = Record(String5, Unknown2).annotate({ identifier: "Form.Metadata" });
var Option = Struct({
  value: String5,
  label: String5,
  description: String5.pipe(optional3)
}).annotate({ identifier: "Form.Option" });
var When = Struct({
  key: String5,
  op: Literals(["eq", "neq"]),
  value: Union2([String5, Number5, Boolean3])
}).annotate({ identifier: "Form.When" });
var FieldBase = {
  key: String5,
  title: String5.pipe(optional3),
  description: String5.pipe(optional3),
  required: Boolean3.pipe(optional3),
  hidden: Boolean3.pipe(optional3).annotate({
    description: "Skip the interactive authentication prompt and use the default unless an answer is supplied"
  }),
  when: ArraySchema(When).pipe(optional3)
};
var StringField = Struct({
  ...FieldBase,
  type: Literal2("string"),
  format: Literals(["email", "uri", "date", "date-time"]).pipe(optional3),
  minLength: NonNegativeInt.pipe(optional3),
  maxLength: NonNegativeInt.pipe(optional3),
  pattern: String5.pipe(optional3),
  placeholder: String5.pipe(optional3),
  default: String5.pipe(optional3),
  options: ArraySchema(Option).pipe(optional3),
  custom: Boolean3.pipe(optional3)
}).annotate({ identifier: "Form.StringField" });
var NumberField = Struct({
  ...FieldBase,
  type: Literal2("number"),
  minimum: Number5.pipe(optional3),
  maximum: Number5.pipe(optional3),
  default: Number5.pipe(optional3)
}).annotate({ identifier: "Form.NumberField" });
var IntegerField = Struct({
  ...FieldBase,
  type: Literal2("integer"),
  minimum: Number5.pipe(optional3),
  maximum: Number5.pipe(optional3),
  default: Number5.pipe(optional3)
}).annotate({ identifier: "Form.IntegerField" });
var BooleanField = Struct({
  ...FieldBase,
  type: Literal2("boolean"),
  default: Boolean3.pipe(optional3)
}).annotate({ identifier: "Form.BooleanField" });
var MultiselectField = Struct({
  ...FieldBase,
  type: Literal2("multiselect"),
  options: ArraySchema(Option),
  minItems: NonNegativeInt.pipe(optional3),
  maxItems: NonNegativeInt.pipe(optional3),
  custom: Boolean3.pipe(optional3),
  default: ArraySchema(String5).pipe(optional3)
}).annotate({ identifier: "Form.MultiselectField" });
var ExternalField = Struct({
  key: String5,
  type: Literal2("external"),
  url: String5,
  title: String5.pipe(optional3),
  description: String5.pipe(optional3)
}).annotate({ identifier: "Form.ExternalField" });
var Field = Union2([
  StringField,
  NumberField,
  IntegerField,
  BooleanField,
  MultiselectField,
  ExternalField
]).pipe(toTaggedUnion("type"), annotate2({ identifier: "Form.Field" }));
var Fields = NonEmptyArray(Field).annotate({ identifier: "Form.Fields" });
var InfoBase = {
  id: ID3,
  sessionID: String5,
  title: String5,
  metadata: Metadata.pipe(optional3)
};
var Info3 = Struct({
  ...InfoBase,
  fields: Fields
}).annotate({ identifier: "Form.Info" });
var Value2 = Union2([String5, Number5, Boolean3, ArraySchema(String5)]).annotate({
  identifier: "Form.Value"
});
var Answer = Record(String5, Value2).annotate({ identifier: "Form.Answer" });
var State = Union2([
  Struct({ status: Literal2("pending") }),
  Struct({ status: Literal2("answered"), answer: Answer }),
  Struct({ status: Literal2("cancelled"), message: String5.pipe(optional3) })
]).pipe(toTaggedUnion("status")).annotate({ identifier: "Form.State" });
var Detail = Struct({
  ...Info3.fields,
  state: State
}).annotate({ identifier: "Form.Detail" });
var Reply = Struct({
  answer: Answer
}).annotate({ identifier: "Form.Reply" });
var Created = ephemeral({ type: "form.created", schema: { form: Info3 } });
var Replied = ephemeral({ type: "form.replied", schema: { id: ID3, sessionID: String5, answer: Answer } });
var Cancelled = ephemeral({ type: "form.cancelled", schema: { id: ID3, sessionID: String5 } });
var Event2 = { Created, Replied, Cancelled, Definitions: inventory(Created, Replied, Cancelled) };

// node_modules/@opencode/schema/dist/integration.js
var ID4 = IntegrationID;
var MethodID = IntegrationMethodID;
var OAuthMethod = Struct({
  id: MethodID,
  type: Literal2("oauth"),
  label: String5,
  form: optional3(Fields)
}).annotate({ identifier: "Integration.OAuthMethod" });
var CommandMethod = Struct({
  id: MethodID,
  type: Literal2("command"),
  label: String5,
  command: ArraySchema(String5)
}).annotate({ identifier: "Integration.CommandMethod" });
var KeyMethod = Struct({
  type: Literal2("key"),
  label: optional3(String5),
  form: optional3(Fields)
}).annotate({ identifier: "Integration.KeyMethod" });
var ExternalMethod = Struct({
  id: MethodID,
  type: Literal2("external"),
  label: String5,
  form: optional3(Fields)
}).annotate({ identifier: "Integration.ExternalMethod" });
var EnvMethod = Struct({
  type: Literal2("env"),
  names: ArraySchema(String5)
}).annotate({ identifier: "Integration.EnvMethod" });
var Method = Union2([OAuthMethod, CommandMethod, KeyMethod, ExternalMethod, EnvMethod]).pipe(toTaggedUnion("type")).annotate({ identifier: "Integration.Method" });
var Updated2 = ephemeral({
  type: "integration.updated",
  schema: {}
});
var Event3 = { Updated: Updated2, Definitions: inventory(Updated2) };
var Ref2 = Struct({
  id: ID4,
  name: String5,
  metadata: optional3(Record(String5, Any2))
}).annotate({ identifier: "Integration.Ref" });
var Info4 = Struct({
  id: ID4,
  name: String5,
  metadata: optional3(Record(String5, Any2)),
  methods: ArraySchema(Method),
  connections: ArraySchema(Info2)
}).annotate({ identifier: "Integration.Info" });
var AttemptID = String5.pipe(brand("Integration.AttemptID"), annotate2({ identifier: "Integration.AttemptID" }), statics((schema) => ({ create: () => schema.make("con_" + ascending()) })));
var AttemptTime = Struct({
  created: Number5,
  expires: Number5
});

class Attempt extends Class3("Integration.Attempt")({
  attemptID: AttemptID,
  url: String5,
  instructions: String5,
  mode: Literals(["auto", "code"]),
  paste: optionalKey2(Literal2(true)),
  time: AttemptTime
}) {
}
var AttemptStatus = Union2([
  Struct({ status: Literal2("pending"), time: AttemptTime }),
  Struct({ status: Literal2("complete"), time: AttemptTime }),
  Struct({ status: Literal2("failed"), message: String5, time: AttemptTime }),
  Struct({ status: Literal2("expired"), time: AttemptTime })
]).pipe(toTaggedUnion("status")).annotate({ identifier: "Integration.AttemptStatus" });
var CommandAttempt = Struct({
  attemptID: AttemptID,
  time: AttemptTime
}).annotate({ identifier: "Integration.CommandAttempt" });
var CommandAttemptStatus = Union2([
  Struct({ status: Literal2("pending"), message: optional3(String5), time: AttemptTime }),
  Struct({ status: Literal2("complete"), time: AttemptTime }),
  Struct({ status: Literal2("failed"), message: String5, time: AttemptTime }),
  Struct({ status: Literal2("expired"), time: AttemptTime })
]).pipe(toTaggedUnion("status")).annotate({ identifier: "Integration.CommandAttemptStatus" });

// node_modules/@opencode/schema/dist/model-compatibility.js
var ReasoningField = Union2([
  Literals(["reasoning", "reasoning_content", "reasoning_text"]),
  String5
]).annotate({ identifier: "Model.ReasoningField" });
var MaxTokensField = Literals(["max_completion_tokens", "max_tokens"]).annotate({
  identifier: "Model.MaxTokensField"
});
var MediaInput = Literals(["assets", "state", "root"]).annotate({
  identifier: "Model.MediaInput"
});
var CacheFormat = Literals(["anthropic", "alibaba"]).annotate({ identifier: "Model.CacheFormat" });
var Compatibility = Struct({
  reasoningField: ReasoningField.pipe(optional3),
  requireReasoning: Boolean3.pipe(optional3),
  maxTokensField: MaxTokensField.pipe(optional3),
  requireFinishReason: Boolean3.pipe(optional3),
  requireAssistantAfterTool: Boolean3.pipe(optional3),
  supportsPromptCacheKey: Boolean3.pipe(optional3),
  streamUsage: Boolean3.pipe(optional3),
  cacheFormat: CacheFormat.pipe(optional3),
  supportsThinkingBlockBinding: Boolean3.pipe(optional3),
  supportsEffortUpdates: Boolean3.pipe(optional3),
  mediaInput: MediaInput.pipe(optional3)
}).annotate({ identifier: "Model.Compatibility" });
var ProviderCompatibility = Struct(omit(Compatibility.fields, ["supportsThinkingBlockBinding", "supportsEffortUpdates"])).annotate({ identifier: "Provider.Compatibility" });

// node_modules/@opencode/schema/dist/provider.js
var ID5 = String5.pipe(brand("Provider.ID"), annotate2({ identifier: "Provider.ID" }), statics((schema) => ({
  opencode: schema.make("opencode"),
  anthropic: schema.make("anthropic"),
  openai: schema.make("openai"),
  google: schema.make("google"),
  googleVertex: schema.make("google-vertex"),
  githubCopilot: schema.make("github-copilot"),
  claudeAgent: schema.make("claude-agent"),
  amazonBedrock: schema.make("amazon-bedrock"),
  azure: schema.make("azure"),
  openrouter: schema.make("openrouter"),
  mistral: schema.make("mistral"),
  gitlab: schema.make("gitlab")
})));
var Updated3 = ephemeral({ type: "provider.updated", schema: {} });
var Event4 = { Updated: Updated3, Definitions: inventory(Updated3) };
var Package = String5;
var Activation = Literals(["auto", "enabled", "disabled"]);
var Compaction = Union2([
  Struct({ type: Literal2("summary") }),
  Struct({ type: Literal2("native") })
]).pipe(toTaggedUnion("type")).annotate({ identifier: "Provider.Compaction" });
var Transport = Literals(["http", "websocket"]).annotate({ identifier: "Provider.Transport" });
var CacheTTL = TemplateLiteral2([Number5, Literals(["ms", "s", "m", "h", "d"])]).check(isPattern2(/^\d+(ms|s|m|h|d)$/)).annotate({ identifier: "Provider.CacheTTL" });
var CacheWarming = Union2([
  Boolean3,
  Struct({
    interval: Union2([Literal2("auto"), String5]).pipe(optional3).annotate({ description: `Duration such as "4 minutes", or "auto" (default) for 90% of the model's cache.ttl` }),
    duration: String5.pipe(optional3).annotate({ description: 'Duration such as "30 minutes"' })
  })
]).annotate({ identifier: "Provider.CacheWarming" });
var Cache = Struct({
  ttl: CacheTTL.pipe(optional3),
  warming: CacheWarming.pipe(optional3)
}).annotate({ identifier: "Provider.Cache" });
var Encoding2 = Literals(["zstd", "gzip", "none"]).annotate({ identifier: "Provider.Encoding" });
var Timeout = Union2([Finite, Literal2(false)]).pipe(optional3);
var Tls = Struct({
  cert: String5.annotate({ description: "PEM client certificate, usually `{file:/path/to/client.pem}`" }),
  key: String5.annotate({ description: "PEM private key, usually `{file:/path/to/client.key}`" }),
  passphrase: String5.pipe(optional3).annotate({ description: "Passphrase for an encrypted private key" })
}).annotate({ identifier: "Provider.Tls" });
var Settings = StructWithRest(Struct({
  timeout: Timeout,
  headerTimeout: Timeout,
  chunkTimeout: Timeout,
  compaction: Compaction.pipe(optional3),
  cache: Cache.pipe(optional3),
  transport: Transport.pipe(optional3),
  encoding: Encoding2.pipe(optional3),
  tls: Tls.pipe(optional3)
}), [Record(String5, Any2)]).annotate({ identifier: "Provider.Settings" });
var Overlays = {
  settings: Settings.pipe(optional3),
  headers: Record(String5, String5).pipe(optional3),
  body: Record(String5, Any2).pipe(optional3)
};
var Request = Struct({
  settings: Settings.pipe(withConstructorDefault2(succeed5({}))),
  headers: Record(String5, String5),
  body: Record(String5, Any2)
}).annotate({ identifier: "Provider.Request" });
var Info5 = Struct({
  id: ID5,
  canonical: ID5.pipe(optional3),
  integrationID: ID4.pipe(optional3),
  name: String5,
  activation: Activation,
  package: Package,
  compatibility: ProviderCompatibility.pipe(optional3),
  ...Overlays
}).annotate({ identifier: "Provider.Info" }).pipe(statics(() => ({
  empty: (id) => ({ id, name: id, activation: "auto", package: "" })
})));
// node_modules/@opencode/schema/dist/money.js
var USD = Finite.pipe(brand("Money.USD"), annotate2({ identifier: "Money.USD" }), statics((schema) => ({ zero: schema.make(0) })));
var USDPerMillionTokens = Finite.pipe(brand("Money.USDPerMillionTokens"), annotate2({ identifier: "Money.USDPerMillionTokens" }), statics((schema) => ({ zero: schema.make(0) })));
// node_modules/@opencode/schema/dist/tool.js
var Freeform = Union2([
  Struct({ type: Literal2("text") }),
  Struct({ type: Literal2("regex"), pattern: String5 }),
  Struct({ type: Literal2("lark"), grammar: String5 })
]).annotate({ identifier: "Tool.Freeform" });
var FreeformFormat = Literals(Freeform.members.map((member) => member.fields.type.literal)).annotate({
  identifier: "Tool.FreeformFormat"
});
var CallID = String5.pipe(brand("Tool.CallID"));

class Error4 extends TaggedError3()("Tool.Error", {
  message: String5,
  error: optional2(Defect()),
  metadata: optional2(Record(String5, Unknown2))
}) {
}
var TextContent = Struct({
  type: Literal2("text"),
  text: String5
}).annotate({ identifier: "Tool.TextContent" });
var FileContent = Struct({
  type: Literal2("file"),
  uri: String5,
  mime: String5,
  name: optional2(String5)
}).annotate({ identifier: "Tool.FileContent" });
var Content = Union2([TextContent, FileContent]).pipe(toTaggedUnion("type")).annotate({ identifier: "Tool.Content" });

// node_modules/@opencode/schema/dist/model.js
var ID6 = String5.pipe(brand("Model.ID"));
var Updated4 = ephemeral({ type: "model.updated", schema: {} });
var Event5 = { Updated: Updated4, Definitions: inventory(Updated4) };
var VariantID = String5.pipe(brand("Model.VariantID"));
var Ref3 = Struct({
  id: ID6,
  providerID: ID5,
  variant: VariantID.pipe(optional3)
}).annotate({ identifier: "Model.Ref" }).pipe(statics((schema) => ({
  parse: (input) => {
    const providerEnd = input.indexOf("/");
    if (providerEnd <= 0)
      throw new Error(`Invalid model reference: ${input}`);
    const providerID = input.slice(0, providerEnd);
    const variantStart = input.indexOf("#", providerEnd + 1);
    const id = input.slice(providerEnd + 1, variantStart === -1 ? undefined : variantStart);
    const variant = variantStart === -1 ? undefined : input.slice(variantStart + 1);
    if (!id || providerID.includes("#") || variant !== undefined && (!variant || variant.includes("#")))
      throw new Error(`Invalid model reference: ${input}`);
    return schema.make({
      providerID: ID5.make(providerID),
      id: ID6.make(id),
      ...variant ? { variant: VariantID.make(variant) } : {}
    });
  }
})));
var Family = String5.pipe(brand("Model.Family"));
var Type = Union2([
  Literals(["chat", "decision", "image", "video"]),
  String5
]).annotate({ identifier: "Model.Type" });
var Settings2 = StructWithRest(Struct(pick(Settings.schema.fields, ["compaction", "cache", "encoding"])), [Record(String5, Any2)]).annotate({ identifier: "Model.Settings" });
var VariantSettings = StructWithRest(Struct(omit(Settings2.schema.fields, ["cache"])), Settings2.records).annotate({ identifier: "Model.VariantSettings" });
var Overlays2 = {
  settings: Settings2.pipe(optional3),
  headers: Record(String5, String5).pipe(optional3),
  body: Record(String5, Any2).pipe(optional3)
};
var Capabilities = Struct({
  tools: Boolean3,
  freeform: ArraySchema(FreeformFormat).pipe(optional3),
  input: ArraySchema(String5),
  output: ArraySchema(String5),
  temperature: Boolean3.pipe(optional3)
}).annotate({ identifier: "Model.Capabilities" }).pipe(statics(() => ({
  default: () => ({ tools: true, input: ["text", "image"], output: ["text"] })
})));
var Cost = Struct({
  tier: Struct({
    type: tag("context"),
    size: Int
  }).pipe(optional3),
  input: USDPerMillionTokens,
  output: USDPerMillionTokens,
  cache: Struct({
    read: USDPerMillionTokens,
    write: USDPerMillionTokens
  })
}).annotate({ identifier: "Model.Cost" });
var Variant = Struct({
  id: VariantID,
  ...Overlays2,
  settings: VariantSettings.pipe(optional3)
}).annotate({ identifier: "Model.Variant" });
var Speed = Struct({
  base: ID6,
  id: String5,
  faster: Boolean3
}).annotate({ identifier: "Model.Speed" });
var Info6 = Struct({
  id: ID6,
  modelID: ID6,
  providerID: ID5,
  canonical: ID5.pipe(optional3),
  type: Type.pipe(optional3),
  family: Family.pipe(optional3),
  name: String5,
  compatibility: Compatibility.pipe(optional3),
  package: Package.pipe(optional3),
  ...Overlays2,
  capabilities: Capabilities,
  variants: ArraySchema(Variant),
  experimental: Struct({ speed: Speed.pipe(optional3) }).pipe(optional3),
  time: Struct({
    released: Finite
  }),
  cost: ArraySchema(Cost),
  status: Literals(["alpha", "beta", "deprecated", "active"]),
  enabled: Boolean3,
  limit: Struct({
    context: Int,
    input: Int.pipe(optional3),
    output: Int
  })
}).annotate({ identifier: "Model.Info" }).pipe(statics(() => ({
  default: (providerID, id) => ({
    id,
    modelID: id,
    providerID,
    name: id,
    capabilities: Capabilities.default(),
    variants: [],
    time: { released: 0 },
    cost: [],
    status: "active",
    enabled: true,
    limit: { context: 200000, output: 32000 }
  })
})));
// node_modules/@opencode/schema/dist/session-id.js
var SessionID = String5.check(isStartingWith("ses")).pipe(brand("SessionID"), annotate2({ identifier: "Session.ID" }), statics((schema) => ({
  create: () => schema.make("ses_" + descending())
})));

// node_modules/@opencode/schema/dist/permission.js
var ID7 = String5.check(isStartingWith("per")).pipe(brand("Permission.ID"), annotate2({ identifier: "Permission.ID" }), statics((schema) => ({ create: (id) => schema.make(id ?? "per_" + ascending()) })));
var Source = Union2([
  Struct({
    type: Literal2("tool"),
    messageID: String5,
    id: String5
  })
]).annotate({ identifier: "Permission.Source" });
var RequestFields = {
  sessionID: SessionID,
  action: String5,
  resources: ArraySchema(String5),
  save: ArraySchema(String5).pipe(optional3),
  metadata: Record(String5, Unknown2).pipe(optional3),
  source: Source.pipe(optional3),
  message: String5.pipe(optional3)
};
var Request2 = Struct({
  id: ID7,
  ...RequestFields
}).annotate({ identifier: "Permission.Request" });
var Reply2 = Literals(["once", "always", "reject"]).annotate({ identifier: "Permission.Reply" });
var Asked = ephemeral({ type: "permission.asked", schema: Request2.fields });
var Replied2 = ephemeral({
  type: "permission.replied",
  schema: {
    sessionID: SessionID,
    requestID: ID7,
    reply: Reply2
  }
});
var Event6 = { Asked, Replied: Replied2, Definitions: inventory(Asked, Replied2) };
var Effect = Literals(["allow", "deny", "ask"]).annotate({ identifier: "Permission.Effect" });
var Rule = Struct({
  action: String5,
  resource: String5,
  effect: Effect
}).annotate({ identifier: "Permission.Rule" });
var Ruleset = ArraySchema(Rule).annotate({ identifier: "Permission.Ruleset" });

// node_modules/@opencode/schema/dist/agent.js
var Updated5 = ephemeral({ type: "agent.updated", schema: {} });
var ID8 = String5.pipe(brand("Agent.ID"), annotate2({ identifier: "Agent.ID" }));
var Name = String5.pipe(brand("Agent.Name"));
var Color = String5.annotate({ identifier: "Agent.Color" });
var Info7 = Struct({
  id: ID8,
  name: Name,
  model: Ref3.pipe(optional3),
  request: Request,
  system: String5.pipe(optional3),
  description: String5.pipe(optional3),
  mode: Literals(["subagent", "primary", "all"]),
  hidden: Boolean3,
  color: Color.pipe(optional3),
  steps: PositiveInt.pipe(optional3),
  permissions: Ruleset
}).annotate({ identifier: "Agent.Info" }).pipe(statics(() => ({
  default: (id) => ({
    id,
    name: Name.make(id),
    request: { settings: {}, headers: {}, body: {} },
    mode: "primary",
    hidden: false,
    permissions: [
      { action: "*", resource: "*", effect: "allow" },
      { action: "read", resource: "*.env", effect: "ask" },
      { action: "read", resource: "*.env.*", effect: "ask" },
      { action: "read", resource: "*.env.example", effect: "allow" }
    ]
  })
})));
var Event7 = {
  Updated: Updated5,
  Definitions: inventory(Updated5)
};
// node_modules/@opencode/schema/dist/artifact.js
var ID9 = String5.check(isStartingWith("art_")).pipe(brand("Artifact.ID"), annotate2({ identifier: "Artifact.ID" }), statics((schema) => ({
  create: () => schema.make("art_" + ascending())
})));
var ProviderID = Trim.check(isNonEmpty()).pipe(brand("Artifact.ProviderID"), annotate2({ identifier: "Artifact.ProviderID" }));
var Capability = Literals(["static", "server-code", "sqlite", "durable-objects"]).annotate({
  identifier: "Artifact.Capability"
});
var Provider = Struct({
  id: ProviderID,
  name: String5,
  capabilities: ArraySchema(Capability),
  default: Boolean3
}).annotate({ identifier: "Artifact.Provider" });
var Time = Struct({
  created: Finite,
  updated: Finite
}).annotate({ identifier: "Artifact.Time" });
var Info8 = Struct({
  id: ID9,
  provider: ProviderID,
  sessionID: SessionID.pipe(optional3),
  title: String5,
  entry: String5,
  url: String5,
  time: Time
}).annotate({ identifier: "Artifact.Info" });
var Content2 = Struct({
  info: Info8,
  files: Record(String5, String5)
}).annotate({ identifier: "Artifact.Content" });
var CreateInput2 = Struct({
  title: String5,
  files: Record(String5, String5),
  entry: String5.pipe(optional3),
  provider: ProviderID.pipe(optional3),
  sessionID: SessionID.pipe(optional3)
}).annotate({ identifier: "Artifact.CreateInput" });
var UpdateInput = Struct({
  title: String5.pipe(optional3),
  files: Record(String5, String5),
  entry: String5.pipe(optional3),
  sessionID: SessionID.pipe(optional3)
}).annotate({ identifier: "Artifact.UpdateInput" });
var Updated6 = ephemeral({
  type: "artifact.updated",
  schema: {}
});
var Event8 = { Updated: Updated6, Definitions: inventory(Updated6) };
// node_modules/@opencode/schema/dist/command.js
var Updated7 = ephemeral({ type: "command.updated", schema: {} });
var Info9 = Struct({
  name: String5,
  description: String5.pipe(optional3)
}).annotate({ identifier: "Command.Info" });
var Event9 = {
  Updated: Updated7,
  Definitions: inventory(Updated7)
};
// node_modules/@opencode/schema/dist/mcp.js
class TimeoutConfig extends Class3("Mcp.TimeoutConfig")({
  startup: PositiveInt.pipe(optional3).annotate({
    description: "Maximum time in milliseconds to establish and initialize the MCP server."
  }),
  catalog: PositiveInt.pipe(optional3).annotate({
    description: "Maximum time in milliseconds to wait for MCP discovery requests such as tools/list and prompts/list."
  }),
  execution: PositiveInt.pipe(optional3).annotate({
    description: "Maximum time in milliseconds to wait for MCP tool and prompt execution."
  })
}) {
}
var Protocol = Literals(["legacy", "auto", "2026-07-28"]).annotate({
  identifier: "Mcp.Protocol",
  description: 'MCP protocol negotiation. "auto" (default) probes for the 2026-07-28 revision and falls back to legacy when the server does not support it. "legacy" opens with the initialize handshake and speaks protocol revisions up to 2025-11-25. "2026-07-28" requires that revision and fails otherwise.'
});

class LocalConfig extends Class3("Mcp.LocalConfig")({
  type: Literal2("local"),
  command: String5.pipe(ArraySchema),
  cwd: String5.pipe(optional3).annotate({
    description: "Working directory for the MCP server process. Relative paths resolve from the workspace directory."
  }),
  environment: Record(String5, String5).pipe(optional3),
  disabled: Boolean3.pipe(optional3),
  codemode: Boolean3.pipe(optional3).annotate({
    description: "Expose this server's tools through Code Mode. Defaults to true."
  }),
  timeout: TimeoutConfig.pipe(optional3),
  protocol: Protocol.pipe(optional3),
  pool: Boolean3.pipe(optional3).annotate({
    description: 'Share one connection to this server across every directory that configures it identically, instead of one per directory. Only connections that negotiate the 2026-07-28 revision are shared; an unset "protocol" becomes "auto", and "legacy" never shares. Defaults to false.'
  })
}) {
}

class OAuthConfig extends Class3("Mcp.OAuthConfig")({
  client_id: String5.pipe(optional3),
  client_secret: String5.pipe(optional3),
  scope: String5.pipe(optional3),
  callback_port: Int.check(isBetween({ minimum: 1, maximum: 65535 })).pipe(optional3),
  redirect_uri: String5.pipe(optional3),
  auth_server_metadata_url: String5.pipe(optional3).annotate({
    description: "URL of the OAuth or OpenID Connect authorization server metadata document. Set when the MCP server does not publish protected resource metadata that names its authorization server."
  })
}) {
}

class RemoteConfig extends Class3("Mcp.RemoteConfig")({
  type: Literal2("remote"),
  url: String5,
  headers: Record(String5, String5).pipe(optional3),
  oauth: Union2([OAuthConfig, Literal2(false)]).pipe(optional3),
  disabled: Boolean3.pipe(optional3),
  codemode: Boolean3.pipe(optional3).annotate({
    description: "Expose this server's tools through Code Mode. Defaults to true."
  }),
  timeout: TimeoutConfig.pipe(optional3),
  protocol: Protocol.pipe(optional3),
  pool: Boolean3.pipe(optional3).annotate({
    description: 'Share one connection to this server across every directory that configures it identically, instead of one per directory. Only connections that negotiate the 2026-07-28 revision are shared; an unset "protocol" becomes "auto", and "legacy" never shares. Defaults to false.'
  })
}) {
}
var ServerConfig = Union2([LocalConfig, RemoteConfig]).pipe(toTaggedUnion("type"));
var Connected = Struct({ status: Literal2("connected") }).annotate({
  identifier: "Mcp.Status.Connected"
});
var Pending = Struct({ status: Literal2("pending") }).annotate({
  identifier: "Mcp.Status.Pending"
});
var Disabled = Struct({ status: Literal2("disabled") }).annotate({
  identifier: "Mcp.Status.Disabled"
});
var Failed = Struct({ status: Literal2("failed"), error: String5 }).annotate({
  identifier: "Mcp.Status.Failed"
});
var NeedsAuth = Struct({ status: Literal2("needs_auth"), error: String5 }).annotate({
  identifier: "Mcp.Status.NeedsAuth"
});
var Status2 = Union2([Connected, Pending, Disabled, Failed, NeedsAuth]).pipe(toTaggedUnion("status"));
var SubscriptionStatus = Union2([
  Struct({ status: Literal2("pending") }),
  Struct({ status: Literal2("active") }),
  Struct({ status: Literal2("ended"), reason: Literal2("unavailable") }),
  Struct({
    status: Literal2("ended"),
    reason: Literals(["terminated", "rejected"]),
    error: Struct({ code: Number5, message: String5 })
  })
]).annotate({ identifier: "Mcp.SubscriptionStatus" });
var Server = Struct({
  name: String5,
  status: Status2,
  title: optional3(String5),
  integrationID: optional3(IntegrationID)
}).annotate({ identifier: "Mcp.Server" });
var Resource = Struct({
  server: String5,
  name: String5,
  uri: String5,
  description: optional3(String5),
  mimeType: optional3(String5)
}).annotate({ identifier: "Mcp.Resource" });
var ResourceTemplate = Struct({
  server: String5,
  name: String5,
  uriTemplate: String5,
  description: optional3(String5),
  mimeType: optional3(String5)
}).annotate({ identifier: "Mcp.ResourceTemplate" });
var ResourceCatalog = Struct({
  resources: ArraySchema(Resource),
  templates: ArraySchema(ResourceTemplate)
}).annotate({ identifier: "Mcp.ResourceCatalog" });
var ResourceContentPart = Union2([
  Struct({
    type: Literal2("text"),
    uri: String5,
    text: String5,
    mimeType: optional3(String5)
  }),
  Struct({
    type: Literal2("blob"),
    uri: String5,
    blob: String5,
    mimeType: optional3(String5)
  })
]).pipe(toTaggedUnion("type"), annotate2({ identifier: "Mcp.ResourceContentPart" }));
var ResourceContent = Struct({
  server: String5,
  uri: String5,
  contents: ArraySchema(ResourceContentPart)
}).annotate({ identifier: "Mcp.ResourceContent" });
// node_modules/@opencode/schema/dist/pty.js
var IDSchema2 = String5.check(isStartingWith("pty")).pipe(brand("PtyID"), annotate2({ identifier: "Pty.ID" }));
var ID10 = IDSchema2.pipe(statics((schema) => {
  const create = () => schema.make("pty_" + ascending());
  return {
    create,
    ascending: (id) => id === undefined ? create() : schema.make(id)
  };
}));
var Info10 = Struct({
  id: ID10,
  title: String5,
  command: String5,
  args: ArraySchema(String5),
  cwd: String5,
  status: Literals(["running", "exited"]),
  pid: NonNegativeInt,
  exitCode: optional3(NonNegativeInt)
}).annotate({ identifier: "Pty" });
var Created2 = ephemeral({ type: "pty.created", schema: { info: Info10 } });
var Updated8 = ephemeral({ type: "pty.updated", schema: { info: Info10 } });
var Exited = ephemeral({ type: "pty.exited", schema: { id: ID10, exitCode: NonNegativeInt } });
var Deleted = ephemeral({ type: "pty.deleted", schema: { id: ID10 } });
var Event10 = { Created: Created2, Updated: Updated8, Exited, Deleted, Definitions: inventory(Created2, Updated8, Exited, Deleted) };
var CreateInput3 = Struct({
  command: optional3(String5),
  args: optional3(ArraySchema(String5)),
  cwd: optional3(String5),
  title: optional3(String5),
  env: optional3(Record(String5, String5))
});
var UpdateInput2 = Struct({
  title: optional3(String5),
  size: optional3(Struct({
    rows: PositiveInt,
    cols: PositiveInt
  }))
});
// node_modules/@opencode/schema/dist/project.js
var ID11 = ProjectID;
var Vcs = String5.check(isPattern2(/^[a-z][a-z0-9._-]*$/u)).annotate({
  identifier: "Project.Vcs"
});
var Current = Struct({
  id: ID11,
  directory: AbsolutePath,
  canonical: AbsolutePath
}).annotate({ identifier: "Project.Current" });
var Icon = Struct({
  url: optional3(String5),
  override: optional3(String5),
  color: optional3(String5)
}).annotate({ identifier: "Project.Icon" });
var Commands = Struct({
  start: optional3(String5.annotate({ description: "Startup script to run when creating a new workspace (worktree)" }))
}).annotate({ identifier: "Project.Commands" });
var Time2 = Struct({
  created: NonNegativeInt,
  updated: NonNegativeInt,
  active: NonNegativeInt,
  archived: optional3(NonNegativeInt)
}).annotate({ identifier: "Project.Time" });
var Info11 = Struct({
  id: ID11,
  canonical: AbsolutePath,
  vcs: optional3(Vcs),
  name: optional3(String5),
  icon: optional3(Icon),
  commands: optional3(Commands),
  time: Time2,
  sandboxes: ArraySchema(String5)
}).annotate({ identifier: "Project" });
var UpdateInput3 = Struct({
  projectID: ID11,
  canonical: optional3(AbsolutePath),
  name: optional3(String5),
  icon: optional3(Icon),
  commands: optional3(Commands)
}).annotate({ identifier: "Project.UpdateInput" });
var Updated9 = ephemeral({ type: "project.updated", schema: Info11.fields });
var Event11 = { Updated: Updated9, Definitions: inventory(Updated9) };
// node_modules/@opencode/schema/dist/llm.js
var FinishReason = Literals(["stop", "length", "tool-calls", "content-filter", "error", "unknown"]);

// node_modules/@opencode/schema/dist/session-metadata.js
var SessionMetadata = Record(String5, Json2).annotate({
  identifier: "Session.Metadata"
});
// node_modules/@opencode/schema/dist/skill.js
var ID12 = String5.pipe(brand("Skill.ID"), annotate2({ identifier: "Skill.ID" }));
var Name2 = String5.pipe(brand("Skill.Name"), annotate2({ identifier: "Skill.Name" }));
var DirectorySource = Struct({
  type: tag("directory"),
  path: AbsolutePath
}).annotate({ identifier: "Skill.DirectorySource" });
var UrlSource = Struct({
  type: tag("url"),
  url: String5
}).annotate({ identifier: "Skill.UrlSource" });
var Info12 = Struct({
  id: ID12,
  name: Name2,
  description: String5.pipe(optional3),
  autoinvoke: Boolean3.pipe(optional3),
  path: AbsolutePath,
  content: String5
}).annotate({ identifier: "Skill.Info" });
var Updated10 = ephemeral({ type: "skill.updated", schema: {} });
var Event12 = { Updated: Updated10, Definitions: inventory(Updated10) };
var EmbeddedSource = Struct({
  type: tag("embedded"),
  skill: suspend3(() => Info12)
}).annotate({ identifier: "Skill.EmbeddedSource" });
var Source2 = Object.assign(Union2([DirectorySource, UrlSource, EmbeddedSource]).pipe(toTaggedUnion("type"), annotate2({ identifier: "Skill.Source" })), {
  equals: (a, b) => {
    if (a.type !== b.type)
      return false;
    if (a.type === "directory" && b.type === "directory")
      return a.path === b.path;
    if (a.type === "url" && b.type === "url")
      return a.url === b.url;
    if (a.type === "embedded" && b.type === "embedded")
      return a.skill.id === b.skill.id;
    return false;
  },
  key: (source) => source.type === "directory" ? `directory:${source.path}` : source.type === "url" ? `url:${source.url}` : `embedded:${source.skill.id}`
});

// node_modules/@opencode/schema/dist/prompt.js
var PromptMention = Struct({
  start: Finite,
  end: Finite,
  text: String5
}).annotate({ identifier: "Prompt.Mention" });
var FileSource = Union2([
  Struct({ type: Literal2("inline") }),
  Struct({ type: Literal2("uri"), uri: String5 })
]).pipe(toTaggedUnion("type")).annotate({ identifier: "Prompt.FileSource" });
var Base64 = String5.check(makeFilter2((value) => value.length % 4 === 0 && /^[A-Za-z0-9+/]*={0,2}$/u.test(value), isPattern2(/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/u).annotations)).annotate({ identifier: "Prompt.Base64" });
var FileAttachment = Struct({
  data: Base64,
  mime: String5,
  source: FileSource,
  name: String5.pipe(optional3),
  description: String5.pipe(optional3),
  mention: PromptMention.pipe(optional3)
}).annotate({ identifier: "Prompt.FileAttachment" }).pipe(statics((schema) => ({
  create: (input) => schema.make({
    data: input.data,
    mime: input.mime,
    source: input.source,
    name: input.name,
    description: input.description,
    mention: input.mention
  })
})));
var MediaRef = String5.check(isPattern2(/^media:[0-9a-f]{64}$/)).annotate({
  identifier: "Prompt.MediaRef"
});
var { data: _, ...fileAttachmentFields } = FileAttachment.fields;
var MediaFileAttachment = Struct({
  ...fileAttachmentFields,
  uri: MediaRef,
  bytes: Int.pipe(optional3),
  width: Int.pipe(optional3),
  height: Int.pipe(optional3)
}).annotate({ identifier: "Prompt.MediaFileAttachment" });
var Attachment = Union2([FileAttachment, MediaFileAttachment]).annotate({
  identifier: "Prompt.Attachment"
});
var AgentAttachment = Struct({
  name: String5,
  mention: PromptMention.pipe(optional3)
}).annotate({ identifier: "Prompt.AgentAttachment" });
var SkillAttachment = Struct({
  id: ID12,
  name: Name2,
  text: String5.pipe(optional3),
  mention: PromptMention.pipe(optional3)
}).annotate({ identifier: "Prompt.SkillAttachment" });
var Prompt = Struct({
  text: String5,
  files: ArraySchema(FileAttachment).pipe(optional3),
  agents: ArraySchema(AgentAttachment).pipe(optional3),
  skills: ArraySchema(SkillAttachment).pipe(optional3)
}).annotate({ identifier: "Prompt" }).pipe(statics((schema) => ({
  equivalence: toEquivalence2(schema),
  fromUserMessage: (input) => schema.make({
    text: input.text,
    ...input.files === undefined ? {} : { files: input.files },
    ...input.agents === undefined ? {} : { agents: input.agents },
    ...input.skills === undefined ? {} : { skills: input.skills }
  })
})));
// node_modules/@opencode/schema/dist/shell.js
var IDSchema3 = String5.check(isStartingWith("sh_")).pipe(brand("Shell.ID"), annotate2({ identifier: "Shell.ID" }));
var ID13 = IDSchema3.pipe(statics((schema) => {
  const create = () => schema.make("sh_" + ascending());
  return {
    create,
    ascending: (id) => id === undefined ? create() : schema.make(id)
  };
}));
var Status3 = Literals(["running", "exited", "timeout", "killed"]);
var Time3 = Struct({
  started: Finite.annotate({ description: "Start time in milliseconds since the Unix epoch" }),
  completed: optional3(Finite).annotate({
    description: "Completion time in milliseconds since the Unix epoch"
  })
});
var Metadata2 = Record(String5, Unknown2);
var Info13 = Struct({
  id: ID13,
  status: Status3,
  command: String5,
  cwd: String5,
  shell: String5,
  file: String5,
  pid: optional3(NonNegativeInt),
  exit: optional3(Finite),
  signal: optional3(String5),
  metadata: Metadata2,
  time: Time3
}).annotate({ identifier: "Shell.Info" });
var Created3 = ephemeral({ type: "shell.created", schema: { info: Info13 } });
var Exited2 = ephemeral({ type: "shell.exited", schema: { id: ID13, exit: optional3(Finite), status: Status3 } });
var Deleted2 = ephemeral({ type: "shell.deleted", schema: { id: ID13 } });
var Event13 = { Created: Created3, Exited: Exited2, Deleted: Deleted2, Definitions: inventory(Created3, Exited2, Deleted2) };
var CreateInput4 = Struct({
  command: String5,
  cwd: optional3(String5),
  timeout: optional3(NonNegativeInt),
  metadata: optional3(Metadata2)
});
var OutputInput = Struct({
  cursor: optional3(NonNegativeInt),
  limit: optional3(NonNegativeInt)
});
var Output = Struct({
  output: String5,
  cursor: NonNegativeInt,
  size: NonNegativeInt,
  truncated: Boolean3
});
// node_modules/@opencode/schema/dist/session-error.js
var Error5 = Struct({
  type: String5,
  message: String5,
  status: Int.check(isBetween({ minimum: 100, maximum: 599 })).pipe(optional3),
  response: Struct({ body: String5 }).pipe(optional3),
  retryAfterMs: NonNegativeInt.pipe(optional3)
}).annotate({ identifier: "Session.StructuredError" });
// node_modules/@opencode/schema/dist/snapshot.js
var ID14 = String5.pipe(brand("Snapshot.ID"), annotate2({ identifier: "Snapshot.ID" }));
// node_modules/@opencode/schema/dist/token-usage.js
var Info14 = Struct({
  input: Finite,
  output: Finite,
  reasoning: Finite,
  cache: Struct({
    read: Finite,
    write: Finite
  })
}).annotate({ identifier: "TokenUsage.Info" });

// node_modules/@opencode/schema/dist/session-message.js
var ID15 = String5.check(isStartingWith("msg_")).pipe(brand("Session.Message.ID"), annotate2({ identifier: "Session.Message.ID" }), statics((schema) => ({
  create: () => schema.make("msg_" + ascending()),
  fromEvent: (eventID) => schema.make(eventID.replace(/^evt_/, "msg_"))
})));
var Base = {
  id: ID15,
  metadata: Record(String5, Unknown2).pipe(optional3),
  time: Struct({ created: DateTimeUtcFromMillis })
};
var Native = Record(String5, Unknown2).annotate({
  identifier: "Session.Message.Native"
});
var AgentSelected = Struct({
  ...Base,
  type: tag("agent-switched"),
  agent: ID8,
  previous: ID8.pipe(optional3)
}).annotate({ identifier: "Session.Message.AgentSelected" });
var ModelSelected = Struct({
  ...Base,
  type: tag("model-switched"),
  model: Ref3,
  previous: Ref3.pipe(optional3)
}).annotate({ identifier: "Session.Message.ModelSelected" });
var LocationSwitched = Struct({
  ...Base,
  type: tag("location-switched"),
  location: Ref,
  projectID: ID11.pipe(optional3),
  subpath: RelativePath.pipe(optional3),
  previous: Struct({
    location: Ref,
    projectID: ID11.pipe(optional3),
    subpath: RelativePath.pipe(optional3)
  }).pipe(optional3)
}).annotate({ identifier: "Session.Message.LocationSwitched" });
var User = Struct({
  ...Base,
  text: Prompt.fields.text,
  files: Prompt.fields.files,
  agents: Prompt.fields.agents,
  skills: Prompt.fields.skills,
  type: tag("user")
}).annotate({ identifier: "Session.Message.User" });
var MediaUser = Struct({
  ...User.fields,
  files: ArraySchema(Attachment).pipe(optional3)
}).annotate({ identifier: "Session.Message.MediaUser" });
var Synthetic = Struct({
  ...Base,
  text: String5,
  description: String5.pipe(optional3),
  type: tag("synthetic")
}).annotate({ identifier: "Session.Message.Synthetic" });
var System = Struct({
  ...Base,
  type: tag("system"),
  text: String5,
  description: String5.pipe(optional3)
}).annotate({ identifier: "Session.Message.System" });
var Skill = Struct({
  ...Base,
  type: tag("skill"),
  skill: ID12,
  name: Name2,
  text: String5
}).annotate({ identifier: "Session.Message.Skill" });
var Shell = Struct({
  ...Base,
  type: tag("shell"),
  shellID: ID13,
  command: String5,
  status: Status3,
  exit: Number5.pipe(optional3),
  output: Output.pipe(optional3),
  time: Struct({
    created: DateTimeUtcFromMillis,
    completed: DateTimeUtcFromMillis.pipe(optional3)
  })
}).annotate({ identifier: "Session.Message.Shell" });
var ToolStateStreaming = Struct({
  status: tag("streaming"),
  input: String5
}).annotate({ identifier: "Session.Message.ToolState.Streaming" });
var ToolStateRunning = Struct({
  status: tag("running"),
  input: Record(String5, Unknown2),
  metadata: Record(String5, Json2)
}).annotate({ identifier: "Session.Message.ToolState.Running" });
var ToolStateCompleted = Struct({
  status: tag("completed"),
  input: Record(String5, Unknown2),
  content: NonEmptyArray(Content),
  metadata: Record(String5, Json2).pipe(optional3)
}).annotate({ identifier: "Session.Message.ToolState.Completed" });
var ToolStateError = Struct({
  status: tag("error"),
  input: Record(String5, Unknown2),
  error: Error5,
  content: NonEmptyArray(Content).pipe(optional3),
  metadata: Record(String5, Json2).pipe(optional3)
}).annotate({ identifier: "Session.Message.ToolState.Error" });
var ToolState = Union2([ToolStateStreaming, ToolStateRunning, ToolStateCompleted, ToolStateError]).pipe(toTaggedUnion("status"));
var AssistantTool = Struct({
  type: tag("tool"),
  id: String5,
  name: String5,
  executed: Boolean3.pipe(optional3),
  native: Native.pipe(optional3),
  state: ToolState,
  time: Struct({
    created: DateTimeUtcFromMillis,
    ran: DateTimeUtcFromMillis.pipe(optional3),
    completed: DateTimeUtcFromMillis.pipe(optional3)
  })
}).annotate({ identifier: "Session.Message.Assistant.Tool" });
var AssistantText = Struct({
  type: tag("text"),
  text: String5,
  native: Native.pipe(optional3)
}).annotate({ identifier: "Session.Message.Assistant.Text" });
var AssistantReasoning = Struct({
  type: tag("reasoning"),
  text: String5,
  native: Native.pipe(optional3),
  time: Struct({
    created: DateTimeUtcFromMillis,
    completed: DateTimeUtcFromMillis.pipe(optional3)
  }).pipe(optional3)
}).annotate({ identifier: "Session.Message.Assistant.Reasoning" });
var AssistantContent = Union2([AssistantText, AssistantReasoning, AssistantTool]).pipe(toTaggedUnion("type"));
var AssistantContentEncoded = toEncoded2(AssistantContent).annotate({
  identifier: "Session.Message.AssistantContent.Encoded"
});
var AssistantRetry = Struct({
  attempt: PositiveInt,
  at: DateTimeUtcFromMillis,
  error: Error5
}).annotate({ identifier: "Session.Message.Assistant.Retry" });
var Assistant = Struct({
  ...Base,
  type: tag("assistant"),
  agent: ID8,
  model: Ref3,
  content: AssistantContent.pipe(ArraySchema),
  snapshot: Struct({
    start: ID14.pipe(optional3),
    end: ID14.pipe(optional3),
    files: ArraySchema(RelativePath).pipe(optional3)
  }).pipe(optional3),
  finish: FinishReason.pipe(optional3),
  rawFinish: String5.pipe(optional3),
  native: Native.pipe(optional3),
  cost: USD.pipe(optional3),
  tokens: Info14.pipe(optional3),
  error: Error5.pipe(optional3),
  retry: AssistantRetry.pipe(optional3),
  time: Struct({
    created: DateTimeUtcFromMillis,
    firstToken: DateTimeUtcFromMillis.pipe(optional3),
    streamed: DateTimeUtcFromMillis.pipe(optional3),
    completed: DateTimeUtcFromMillis.pipe(optional3)
  })
}).annotate({ identifier: "Session.Message.Assistant" });
var CompactionBase = { type: tag("compaction"), ...Base };
var CompactionUsage = {
  cost: USD.pipe(optional3),
  tokens: Info14.pipe(optional3)
};
var CompactionRunning = Struct({
  ...CompactionBase,
  status: tag("running"),
  reason: Literals(["auto", "manual"]),
  summary: String5
}).annotate({ identifier: "Session.Message.Compaction.Running" });
var CompactionCompleted = Struct({
  ...CompactionBase,
  status: tag("completed"),
  reason: Literals(["auto", "manual"]),
  model: Ref3.pipe(optional3),
  native: Native.pipe(optional3),
  summary: String5,
  ...CompactionUsage
}).annotate({ identifier: "Session.Message.Compaction.Completed" });
var CompactionFailed = Struct({
  ...CompactionBase,
  status: tag("failed"),
  reason: Literals(["auto", "manual"]),
  error: Error5,
  ...CompactionUsage
}).annotate({ identifier: "Session.Message.Compaction.Failed" });
var Compaction2 = Union2([CompactionRunning, CompactionCompleted, CompactionFailed]).pipe(toTaggedUnion("status"), annotate2({ identifier: "Session.Message.Compaction" }));
var Idle = Struct({
  ...Base,
  type: tag("idle"),
  outcome: Literals(["succeeded", "failed", "interrupted"]),
  error: Error5.pipe(optional3)
}).annotate({ identifier: "Session.Message.Idle" });
var Info15 = Union2([
  AgentSelected,
  ModelSelected,
  LocationSwitched,
  User,
  Synthetic,
  System,
  Skill,
  Shell,
  Assistant,
  Compaction2,
  Idle
]).annotate({ identifier: "Session.Message.Info" });
var MediaInfo = Union2([
  AgentSelected,
  ModelSelected,
  LocationSwitched,
  MediaUser,
  Synthetic,
  System,
  Skill,
  Shell,
  Assistant,
  Compaction2,
  Idle
]).annotate({ identifier: "Session.Message.MediaInfo" });
// node_modules/@opencode/schema/dist/file-diff.js
var Info16 = Struct({
  file: String5,
  patch: String5,
  additions: NonNegativeInt,
  deletions: NonNegativeInt,
  status: Literals(["added", "deleted", "modified"]),
  more: Literal2(true).pipe(optional3)
}).annotate({ identifier: "FileDiff.Info" });
var LegacyInfo = Struct({
  file: String5.pipe(optional3),
  patch: String5.pipe(optional3),
  additions: Finite,
  deletions: Finite,
  status: Literals(["added", "deleted", "modified"]).pipe(optional3)
}).annotate({ identifier: "FileDiff.LegacyInfo" });

// node_modules/@opencode/schema/dist/session-revert.js
var Revert = Struct({
  messageID: ID15,
  partID: String5.pipe(optional3),
  snapshot: ID14.pipe(optional3),
  files: ArraySchema(Info16).pipe(optional3)
}).annotate({ identifier: "Session.Revert" });
var FileDiffV1 = Struct({
  path: String5,
  status: Literals(["added", "modified", "deleted"]),
  additions: Finite,
  deletions: Finite,
  patch: String5
});
var RevertV1 = Struct({
  messageID: ID15,
  partID: String5.pipe(optional3),
  snapshot: String5.pipe(optional3),
  diff: String5.pipe(optional3),
  files: ArraySchema(FileDiffV1).pipe(optional3)
}).annotate({ identifier: "Session.RevertV1" });
var PersistedCurrent = Revert.pipe(decodeTo2(Struct({ source: tag("current"), revert: toType2(Revert) }), transform2({
  decode: (revert) => ({
    source: "current",
    revert
  }),
  encode: (value) => value.revert
})));
var PersistedLegacy = RevertV1.pipe(decodeTo2(Struct({ source: tag("legacy"), revert: toType2(RevertV1) }), transform2({
  decode: (revert) => ({
    source: "legacy",
    revert
  }),
  encode: (value) => value.revert
})));
var PersistedRevert = Union2([PersistedCurrent, PersistedLegacy]).pipe(toTaggedUnion("source"), decodeTo2(toType2(Revert), transform2({
  decode: (persisted) => {
    if (persisted.source === "current")
      return persisted.revert;
    return Revert.make({
      messageID: persisted.revert.messageID,
      partID: persisted.revert.partID,
      snapshot: persisted.revert.snapshot ? ID14.make(persisted.revert.snapshot) : undefined,
      files: persisted.revert.files?.map((file) => ({
        file: file.path,
        status: file.status,
        additions: file.additions,
        deletions: file.deletions,
        patch: file.patch
      }))
    });
  },
  encode: (revert) => ({
    source: "current",
    revert
  })
})), annotate2({ identifier: "Session.Revert.Persisted" }));
// node_modules/@opencode/schema/dist/instruction.js
var Key2 = String5.check(isPattern2(/^[a-z0-9][a-z0-9._-]*\/[a-z0-9][a-z0-9._/-]*$/u)).pipe(brand("Instruction.Key"), annotate2({ identifier: "Instruction.Key" }));
var Hash = String5.check(isPattern2(/^[a-f0-9]{64}$/u)).pipe(brand("Instruction.Hash"), annotate2({ identifier: "Instruction.Hash" }));
var Values = Record(Key2, Hash);
var Removed = Literal2("removed");
var removed = Removed.make("removed");
var Delta = Record(String5, Union2([Hash, Removed]));
// node_modules/@opencode/schema/dist/instruction-entry.js
var Key3 = String5.check(isPattern2(/^[a-z0-9][a-z0-9._-]*$/u)).annotate({
  identifier: "InstructionEntry.Key",
  description: "Instruction entry key (lowercase alphanumerics plus . _ -)"
});
var Info17 = Struct({
  key: Key3,
  value: Json2.annotate({ description: "JSON value attached to the session's instructions" })
}).annotate({ identifier: "InstructionEntry.Info" });
var Snapshot = ArraySchema(Struct({
  ...Info17.fields,
  removed: Boolean3
})).annotate({ identifier: "InstructionEntry.Snapshot" });
var MaxValueBytes = 256 * 1024;

class ValueTooLargeError extends TaggedError3()("InstructionEntryValueTooLargeError", {
  actualBytes: Int,
  maxBytes: Int,
  message: String5
}, { httpApiStatus: 413 }) {
}
// node_modules/@opencode/schema/dist/session-inbox.js
var Delivery = Literals(["steer", "queue"]).annotate({ identifier: "Session.Inbox.Delivery" });
var UserPayload = Struct({
  ...Prompt.fields,
  metadata: Record(String5, Unknown2).pipe(optional3)
}).annotate({ identifier: "Session.Inbox.UserPayload" });
var MediaUserPayload = Struct({
  ...UserPayload.fields,
  files: ArraySchema(Attachment).pipe(optional3)
}).annotate({ identifier: "Session.Inbox.MediaUserPayload" });
var SyntheticPayload = Struct({
  text: String5,
  description: String5.pipe(optional3),
  metadata: Record(String5, Unknown2).pipe(optional3)
}).annotate({ identifier: "Session.Inbox.SyntheticPayload" });
var CompactionPayload = Struct({}).annotate({ identifier: "Session.Inbox.CompactionPayload" });
var MovePayload = Struct({
  location: Ref,
  projectID: ID11,
  subpath: RelativePath.pipe(optional3)
}).annotate({ identifier: "Session.Inbox.MovePayload" });
var UserItem = Struct({ type: tag("user"), payload: UserPayload, delivery: Delivery });
var SyntheticItem = Struct({ type: tag("synthetic"), payload: SyntheticPayload, delivery: Delivery });
var CompactionItem = Struct({
  type: tag("compaction"),
  payload: CompactionPayload,
  delivery: Delivery
});
var MoveItem = Struct({ type: tag("move"), payload: MovePayload, delivery: Delivery });
var Item = Union2([UserItem, SyntheticItem, CompactionItem, MoveItem]).pipe(toTaggedUnion("type"), annotate2({ identifier: "Session.Inbox.Item" }));
var Enqueued = {
  id: ID15,
  sessionID: SessionID,
  time: Struct({ created: DateTimeUtcFromMillis })
};
var User2 = Struct({ ...Enqueued, ...UserItem.fields }).annotate({ identifier: "Session.Inbox.User" });
var MediaUser2 = Struct({ ...User2.fields, payload: MediaUserPayload }).annotate({
  identifier: "Session.Inbox.MediaUser"
});
var Synthetic2 = Struct({ ...Enqueued, ...SyntheticItem.fields }).annotate({
  identifier: "Session.Inbox.Synthetic"
});
var Compaction3 = Struct({ ...Enqueued, ...CompactionItem.fields }).annotate({
  identifier: "Session.Inbox.Compaction"
});
var Move = Struct({ ...Enqueued, ...MoveItem.fields }).annotate({ identifier: "Session.Inbox.Move" });
var Info18 = Union2([User2, Synthetic2, Compaction3, Move]).pipe(toTaggedUnion("type"), annotate2({ identifier: "Session.Inbox.Info" }));
var MediaInfo2 = Union2([MediaUser2, Synthetic2, Compaction3, Move]).pipe(toTaggedUnion("type"), annotate2({ identifier: "Session.Inbox.MediaInfo" }));
// node_modules/@opencode/schema/dist/session-fork.js
var Boundary = Union2([
  Struct({ type: Literal2("before"), messageID: ID15 }),
  Struct({ type: Literal2("through"), messageID: ID15 })
]).annotate({ identifier: "Session.ForkBoundary" });

// node_modules/@opencode/schema/dist/session-event.js
var Base2 = {
  sessionID: SessionID
};
var options = {
  durable: {
    aggregate: "sessionID",
    version: 1
  }
};
var Created4 = durable({
  type: "session.created",
  ...options,
  schema: {
    ...Base2,
    projectID: ID11,
    location: Ref,
    subpath: RelativePath.pipe(optional3),
    parentID: SessionID.pipe(optional3),
    slug: String5,
    title: String5.pipe(optional3),
    agent: ID8.pipe(optional3),
    model: Ref3.pipe(optional3),
    metadata: SessionMetadata.pipe(optional3),
    permissions: Ruleset.pipe(optional3),
    version: String5
  }
});
var AgentSelected2 = durable({
  type: "session.agent.selected",
  ...options,
  schema: {
    ...Base2,
    agent: ID8,
    previous: ID8.pipe(optional3)
  }
});
var ModelSelected2 = durable({
  type: "session.model.selected",
  ...options,
  schema: {
    ...Base2,
    model: Ref3,
    previous: Ref3.pipe(optional3)
  }
});
var Moved = durable({
  type: "session.moved",
  ...options,
  schema: {
    ...Base2,
    ...MovePayload.fields
  }
});
var Renamed = durable({
  type: "session.renamed",
  ...options,
  schema: {
    ...Base2,
    title: String5
  }
});
var MetadataUpdated = durable({
  type: "session.metadata.updated",
  ...options,
  schema: {
    ...Base2,
    metadata: SessionMetadata
  }
});
var Permissions = durable({
  type: "session.permissions",
  ...options,
  schema: {
    ...Base2,
    permissions: Ruleset
  }
});
var Viewed = durable({
  type: "session.viewed",
  ...options,
  schema: {
    ...Base2,
    idle: Finite
  }
});
var Archived = durable({
  type: "session.archived",
  ...options,
  schema: Base2
});
var Unarchived = durable({
  type: "session.unarchived",
  ...options,
  schema: Base2
});
var MessageContentUpdated = durable({
  type: "session.message.content.updated",
  ...options,
  schema: {
    ...Base2,
    messageID: ID15,
    content: ArraySchema(AssistantContentEncoded)
  }
});
var UsageRecorded = durable({
  type: "session.usage.recorded",
  ...options,
  schema: {
    ...Base2,
    source: Literals(["title", "compaction", "generate"]),
    cost: USD,
    tokens: Info14
  }
});
var UsageUpdated = ephemeral({
  type: "session.usage.updated",
  schema: {
    ...Base2,
    cost: USD,
    tokens: Info14
  }
});
var Deleted3 = durable({
  type: "session.deleted",
  durable: {
    aggregate: "sessionID",
    version: 2
  },
  schema: Base2
});
var Forked = durable({
  type: "session.forked",
  durable: {
    aggregate: "sessionID",
    version: 2
  },
  schema: {
    ...Base2,
    parentID: SessionID,
    boundary: Boundary,
    instructions: Values.pipe(optional3),
    instructionEntries: Snapshot.pipe(optional3)
  }
});
var InboxRef = {
  ...Base2,
  inboxID: ID15
};
var InboxDelivered = durable({
  type: "session.inbox.delivered",
  ...options,
  schema: InboxRef
});
var InboxEnqueued = durable({
  type: "session.inbox.enqueued",
  ...options,
  schema: {
    ...InboxRef,
    item: Item
  }
});
var InboxCancelled = durable({
  type: "session.inbox.cancelled",
  ...options,
  schema: InboxRef
});
var InboxDeliveryChanged = durable({
  type: "session.inbox.delivery.changed",
  ...options,
  schema: { ...InboxRef, delivery: Delivery }
});
var Execution;
(function(Execution) {
  Execution.Started = durable({ type: "session.execution.started", ...options, schema: Base2 });
  Execution.Succeeded = durable({ type: "session.execution.succeeded", ...options, schema: Base2 });
  Execution.Failed = durable({
    type: "session.execution.failed",
    ...options,
    schema: { ...Base2, error: Error5 }
  });
  Execution.Interrupted = durable({
    type: "session.execution.interrupted",
    ...options,
    schema: { ...Base2, reason: Literals(["user", "shutdown", "superseded", "inactivity"]) }
  });
})(Execution || (Execution = {}));
var InstructionsUpdated = durable({
  type: "session.instructions.updated",
  durable: {
    aggregate: "sessionID",
    version: 2
  },
  schema: {
    ...Base2,
    delta: Delta,
    text: String5.pipe(optional3)
  }
});
var Synthetic3 = durable({
  type: "session.synthetic",
  ...options,
  schema: {
    ...Base2,
    text: String5,
    description: String5.pipe(optional3),
    metadata: Record(String5, Unknown2).pipe(optional3)
  }
});
var Skill2;
(function(Skill) {
  Skill.Activated = durable({
    type: "session.skill.activated",
    ...options,
    schema: {
      ...Base2,
      id: ID12,
      name: Name2,
      text: String5
    }
  });
})(Skill2 || (Skill2 = {}));
var Shell2;
(function(Shell) {
  Shell.Started = durable({
    type: "session.shell.started",
    ...options,
    schema: {
      ...Base2,
      shell: Info13
    }
  });
  Shell.Ended = durable({
    type: "session.shell.ended",
    ...options,
    schema: {
      ...Base2,
      shell: Info13,
      output: Output
    }
  });
})(Shell2 || (Shell2 = {}));
var Step;
(function(Step) {
  Step.Started = durable({
    type: "session.step.started",
    ...options,
    schema: {
      ...Base2,
      assistantMessageID: ID15,
      agent: ID8,
      model: Ref3,
      snapshot: ID14.pipe(optional3),
      started: NonNegativeInt
    }
  });
  Step.FirstToken = durable({
    type: "session.step.first-token",
    ...options,
    schema: {
      ...Base2,
      assistantMessageID: ID15
    }
  });
  Step.Streamed = durable({
    type: "session.step.streamed",
    ...options,
    schema: {
      ...Base2,
      assistantMessageID: ID15
    }
  });
  Step.Ended = durable({
    type: "session.step.ended",
    ...options,
    schema: {
      ...Base2,
      assistantMessageID: ID15,
      finish: FinishReason,
      rawFinish: String5.pipe(optional3),
      native: Native.pipe(optional3),
      cost: USD,
      tokens: Info14,
      snapshot: ID14.pipe(optional3),
      files: ArraySchema(RelativePath).pipe(optional3)
    }
  });
  Step.Failed = durable({
    type: "session.step.failed",
    ...options,
    schema: {
      ...Base2,
      assistantMessageID: ID15,
      error: Error5,
      finish: Literals(["content-filter"]).pipe(optional3),
      rawFinish: String5.pipe(optional3),
      native: Native.pipe(optional3),
      cost: USD.pipe(optional3),
      tokens: Info14.pipe(optional3),
      snapshot: ID14.pipe(optional3),
      files: ArraySchema(RelativePath).pipe(optional3)
    }
  });
})(Step || (Step = {}));
var Text;
(function(Text) {
  Text.Started = durable({
    type: "session.text.started",
    ...options,
    schema: {
      ...Base2,
      assistantMessageID: ID15,
      ordinal: NonNegativeInt
    }
  });
  Text.Delta = ephemeral({
    type: "session.text.delta",
    schema: {
      ...Base2,
      assistantMessageID: ID15,
      ordinal: NonNegativeInt,
      delta: String5
    }
  });
  Text.Ended = durable({
    type: "session.text.ended",
    ...options,
    schema: {
      ...Base2,
      assistantMessageID: ID15,
      ordinal: NonNegativeInt,
      text: String5,
      native: Native.pipe(optional3)
    }
  });
})(Text || (Text = {}));
var Reasoning;
(function(Reasoning) {
  Reasoning.Started = durable({
    type: "session.reasoning.started",
    ...options,
    schema: {
      ...Base2,
      assistantMessageID: ID15,
      ordinal: NonNegativeInt,
      native: Native.pipe(optional3)
    }
  });
  Reasoning.Delta = ephemeral({
    type: "session.reasoning.delta",
    schema: {
      ...Base2,
      assistantMessageID: ID15,
      ordinal: NonNegativeInt,
      delta: String5
    }
  });
  Reasoning.Ended = durable({
    type: "session.reasoning.ended",
    ...options,
    schema: {
      ...Base2,
      assistantMessageID: ID15,
      ordinal: NonNegativeInt,
      text: String5,
      native: Native.pipe(optional3)
    }
  });
})(Reasoning || (Reasoning = {}));
var Tool;
(function(Tool) {
  const ToolBase = {
    ...Base2,
    assistantMessageID: ID15,
    id: String5
  };
  let Input;
  (function(Input) {
    Input.Started = durable({
      type: "session.tool.input.started",
      ...options,
      schema: {
        ...ToolBase,
        name: String5
      }
    });
    Input.Delta = ephemeral({
      type: "session.tool.input.delta",
      schema: {
        ...ToolBase,
        delta: String5
      }
    });
    Input.Ended = durable({
      type: "session.tool.input.ended",
      ...options,
      schema: {
        ...ToolBase,
        text: String5
      }
    });
  })(Input = Tool.Input || (Tool.Input = {}));
  Tool.Called = durable({
    type: "session.tool.called",
    ...options,
    schema: {
      ...ToolBase,
      input: Record(String5, Unknown2),
      executed: Boolean3,
      native: Native.pipe(optional3)
    }
  });
  Tool.Progress = ephemeral({
    type: "session.tool.progress",
    schema: {
      ...ToolBase,
      metadata: Record(String5, Json2)
    }
  });
  Tool.Success = durable({
    type: "session.tool.success",
    durable: {
      aggregate: "sessionID",
      version: 2
    },
    schema: {
      ...ToolBase,
      content: NonEmptyArray(Content),
      metadata: Record(String5, Json2).pipe(optional3),
      executed: Boolean3,
      native: Native.pipe(optional3)
    }
  });
  Tool.Failed = durable({
    type: "session.tool.failed",
    durable: {
      aggregate: "sessionID",
      version: 2
    },
    schema: {
      ...ToolBase,
      error: Error5,
      content: NonEmptyArray(Content).pipe(optional3),
      metadata: Record(String5, Json2).pipe(optional3),
      executed: Boolean3,
      native: Native.pipe(optional3)
    }
  });
})(Tool || (Tool = {}));
var RetryScheduled = durable({
  type: "session.retry.scheduled",
  ...options,
  schema: {
    ...Base2,
    assistantMessageID: ID15,
    attempt: PositiveInt,
    at: NonNegativeInt,
    error: Error5
  }
});
var Compaction4;
(function(Compaction) {
  Compaction.Started = durable({
    type: "session.compaction.started",
    ...options,
    schema: {
      ...Base2,
      reason: Literals(["auto", "manual"]),
      inputID: ID15.pipe(optional3)
    }
  });
  Compaction.Delta = ephemeral({
    type: "session.compaction.delta",
    schema: {
      ...Base2,
      text: String5
    }
  });
  Compaction.Ended = durable({
    type: "session.compaction.ended",
    ...options,
    schema: {
      ...Base2,
      reason: Compaction.Started.data.fields.reason,
      model: CompactionCompleted.fields.model,
      native: CompactionCompleted.fields.native,
      text: String5,
      cost: CompactionCompleted.fields.cost,
      tokens: CompactionCompleted.fields.tokens
    }
  });
  Compaction.Failed = durable({
    type: "session.compaction.failed",
    ...options,
    schema: {
      ...Base2,
      reason: Compaction.Started.data.fields.reason,
      error: Error5,
      inputID: ID15.pipe(optional3),
      cost: CompactionFailed.fields.cost,
      tokens: CompactionFailed.fields.tokens
    }
  });
})(Compaction4 || (Compaction4 = {}));
var RevertEvent;
(function(RevertEvent) {
  RevertEvent.Staged = durable({
    type: "session.revert.staged",
    ...options,
    schema: { ...Base2, revert: Revert }
  });
  RevertEvent.Cleared = durable({ type: "session.revert.cleared", ...options, schema: Base2 });
  RevertEvent.Committed = durable({
    type: "session.revert.committed",
    ...options,
    schema: { ...Base2, to: ID15 }
  });
})(RevertEvent || (RevertEvent = {}));
var Definitions = inventory(Created4, AgentSelected2, ModelSelected2, Moved, Renamed, MetadataUpdated, Permissions, Viewed, Archived, Unarchived, UsageUpdated, Deleted3, Forked, InboxDelivered, InboxEnqueued, InboxCancelled, InboxDeliveryChanged, Execution.Started, Execution.Succeeded, Execution.Failed, Execution.Interrupted, InstructionsUpdated, Synthetic3, Skill2.Activated, Shell2.Started, Shell2.Ended, Step.Started, Step.FirstToken, Step.Streamed, Step.Ended, Step.Failed, Text.Started, Text.Delta, Text.Ended, Reasoning.Started, Reasoning.Delta, Reasoning.Ended, Tool.Input.Started, Tool.Input.Delta, Tool.Input.Ended, Tool.Called, Tool.Progress, Tool.Success, Tool.Failed, RetryScheduled, Compaction4.Started, Compaction4.Delta, Compaction4.Ended, Compaction4.Failed, RevertEvent.Staged, RevertEvent.Cleared, RevertEvent.Committed);
var DurableDefinitions = inventory(...Definitions.filter((definition) => definition.durability === "durable"), UsageRecorded, MessageContentUpdated);
var EphemeralDefinitions = inventory(...Definitions.filter((definition) => definition.durability === "ephemeral"));
var Durable = Union2(DurableDefinitions, { mode: "oneOf" }).annotate({ identifier: "Session.Event.Durable" }).pipe(toTaggedUnion("type"));
var All = Union2([Durable, ...EphemeralDefinitions], { mode: "oneOf" }).pipe(toTaggedUnion("type"));

// node_modules/@opencode/schema/dist/session.js
var ID16 = SessionID;
var Metadata3 = SessionMetadata;
var ForkBoundary = Boundary;
var Info19 = Struct({
  id: ID16,
  parentID: ID16.pipe(optional3),
  fork: Struct({
    sessionID: ID16,
    boundary: ForkBoundary
  }).pipe(optional3),
  projectID: ID11,
  agent: ID8.pipe(optional3),
  model: Ref3.pipe(optional3),
  cost: USD,
  tokens: Info14,
  outcome: Literals(["succeeded", "failed", "interrupted"]).pipe(optional3),
  time: Struct({
    created: DateTimeUtcFromMillis,
    updated: DateTimeUtcFromMillis,
    busy: DateTimeUtcFromMillis.pipe(optional3),
    idle: DateTimeUtcFromMillis.pipe(optional3),
    viewed: DateTimeUtcFromMillis.pipe(optional3),
    archived: DateTimeUtcFromMillis.pipe(optional3)
  }),
  title: String5.pipe(optional3),
  location: Ref,
  subpath: RelativePath.pipe(optional3),
  metadata: Metadata3.pipe(optional3),
  permissions: Ruleset.pipe(optional3),
  revert: Revert.pipe(optional3)
}).annotate({ identifier: "Session.Info" });
var ListAnchor = Struct({
  id: ID16,
  time: Finite,
  direction: Literals(["previous", "next"])
}).annotate({ identifier: "Session.ListAnchor" });
var ListFilterFields = {
  order: Literals(["asc", "desc"]).pipe(optional2).annotate({
    description: "Session order for the first page. Use desc for newest first or asc for oldest first."
  }),
  search: String5.pipe(optional2),
  parentID: Union2([
    ID16,
    Null2.pipe(encodeTo(Literal2("null"), {
      decode: transform(() => null),
      encode: transform(() => "null")
    }))
  ]).annotate({ description: "Filter by parent session. Use null to return only root sessions." }).pipe(optional2),
  archived: Literals(["true", "false"]).pipe(decodeTo2(Boolean3, {
    decode: transform((value) => value === "true"),
    encode: transform((value) => value ? "true" : "false")
  })).annotate({
    description: "Filter by archive state. Use true to return only archived sessions or false to exclude them. Omit to include both."
  }).pipe(optional2)
};
var ListFilter = Struct({
  ...ListFilterFields,
  directory: AbsolutePath.pipe(optional2),
  project: ID11.pipe(optional2),
  subpath: RelativePath.pipe(optional2)
}).annotate({ identifier: "Session.ListFilter" });
var ListCursorInput = Union2([
  Struct({ ...ListFilterFields, directory: AbsolutePath, anchor: ListAnchor }),
  Struct({
    ...ListFilterFields,
    project: ID11,
    subpath: RelativePath.pipe(optional2),
    anchor: ListAnchor
  }),
  Struct({ ...ListFilterFields, anchor: ListAnchor })
]);
var ListCursorJson = fromJsonString2(ListCursorInput);
var encodeListCursor = encodeSync(ListCursorJson);
var decodeListCursor = decodeUnknownEffect2(ListCursorJson);
var ListCursor = String5.pipe(brand("SessionsCursor"), annotate2({
  identifier: "SessionsCursor",
  description: "Opaque pagination cursor returned as cursor.previous or cursor.next in the previous response."
}), statics((schema) => {
  const make = make7(schema);
  return {
    make: (input) => make(encode2(encodeListCursor(input))),
    parse: (input) => suspend2(() => {
      const result = decodeString(input);
      return isFailure2(result) ? fail5("Invalid cursor") : decodeListCursor(result.success).pipe(mapError2(() => "Invalid cursor"));
    })
  };
}));

// node_modules/@opencode/schema/dist/persistent-pty.js
var Info20 = Struct({
  ...Info10.fields,
  sessionID: ID16,
  userTitle: NullOr(String5),
  foregroundProcess: NullOr(String5),
  size: Struct({ cols: PositiveInt, rows: PositiveInt }),
  output: Struct({ head: NonNegativeInt, tail: NonNegativeInt })
}).annotate({ identifier: "PersistentPty.Info" });
var Handoff = Struct({
  directory: String5,
  instanceID: String5,
  ticket: String5,
  expiresAt: Number5
}).annotate({ identifier: "PersistentPty.Handoff" });
var CreateInput5 = Struct({
  command: optional3(String5),
  args: ArraySchema(String5),
  cwd: optional3(String5),
  title: String5,
  env: Record(String5, String5),
  size: optional3(Struct({ cols: PositiveInt, rows: PositiveInt }))
}).annotate({ identifier: "PersistentPty.CreateInput" });
var UpdateInput4 = Struct({
  attachmentID: optional3(String5),
  size: optional3(Struct({ cols: PositiveInt, rows: PositiveInt })),
  title: optional3(NullOr(String5))
}).annotate({ identifier: "PersistentPty.UpdateInput" });
var Snapshot2 = Struct({
  info: Info20,
  text: String5,
  checkpoint: Uint8Array2,
  cursor: Struct({ x: NonNegativeInt, y: NonNegativeInt })
}).annotate({ identifier: "PersistentPty.Snapshot" });
var ReadLines = PositiveInt.check(isLessThanOrEqualTo3(65535)).annotate({
  identifier: "PersistentPty.ReadLines"
});
var ReadResult = Struct({
  ptyID: ID10,
  title: String5,
  cwd: String5,
  foregroundProcess: NullOr(String5),
  screen: Struct({
    text: String5,
    cols: PositiveInt,
    rows: PositiveInt,
    cursor: Snapshot2.fields.cursor
  })
}).annotate({ identifier: "PersistentPty.ReadResult" });
var Added = ephemeral({ type: "persistent-pty.added", schema: { sessionID: ID16, terminal: Info20 } });
var Removed2 = ephemeral({ type: "persistent-pty.removed", schema: { sessionID: ID16, ptyID: ID10 } });
var Updated11 = ephemeral({ type: "persistent-pty.updated", schema: { sessionID: ID16, terminal: Info20 } });
var Event14 = { Added, Removed: Removed2, Updated: Updated11, Definitions: inventory(Added, Removed2, Updated11) };
// node_modules/@opencode/schema/dist/reference.js
var Updated12 = ephemeral({ type: "reference.updated", schema: {} });
var Event15 = { Updated: Updated12, Definitions: inventory(Updated12) };
var LocalSource = Struct({
  type: Literal2("local"),
  path: AbsolutePath,
  description: String5.pipe(optional3),
  hidden: Boolean3.pipe(optional3)
}).annotate({ identifier: "Reference.LocalSource" });
var GitSource = Struct({
  type: Literal2("git"),
  repository: String5,
  branch: String5.pipe(optional3),
  description: String5.pipe(optional3),
  hidden: Boolean3.pipe(optional3)
}).annotate({ identifier: "Reference.GitSource" });
var Source3 = Union2([LocalSource, GitSource]).pipe(toTaggedUnion("type")).annotate({ identifier: "Reference.Source" });
var Info21 = Struct({
  name: String5,
  path: AbsolutePath,
  description: String5.pipe(optional3),
  hidden: Boolean3.pipe(optional3),
  source: Source3
}).annotate({ identifier: "Reference.Info" });
// node_modules/@opencode/schema/dist/rpc.js
function define2(definition) {
  const reserved = Object.values(definition.methods).flatMap((method) => Object.keys(method.errors ?? {})).find((name) => name.startsWith("rpc."));
  if (reserved)
    throw new Error(`RPC error names starting with "rpc." are reserved: ${reserved}`);
  return definition;
}
// node_modules/@opencode/schema/dist/vcs.js
var Branch = Struct({
  current: optional3(String5),
  default: optional3(String5)
}).annotate({ identifier: "Vcs.Branch" });
var Info22 = Struct({
  provider: optional3(String5),
  branch: Branch
}).annotate({ identifier: "Vcs.Info" });
var BranchList = ArraySchema(String5).annotate({ identifier: "Vcs.BranchList" });
var Base3 = Struct({
  name: String5,
  ref: String5,
  source: Literals(["reflog", "default"])
}).annotate({ identifier: "Vcs.Base" });
var Mode = Literals(["working", "branch", "committed"]).annotate({ identifier: "Vcs.Mode" });
var Untracked = Literals(["files", "folders"]).annotate({ identifier: "Vcs.Untracked" });
var FileStatus = Struct({
  file: String5,
  additions: NonNegativeInt,
  deletions: NonNegativeInt,
  status: Literals(["added", "deleted", "modified"])
}).annotate({ identifier: "Vcs.FileStatus" });
// node_modules/@opencode/schema/dist/websearch.js
var ID17 = String5.pipe(brand("WebSearch.ID"), annotate2({ identifier: "WebSearch.ID" }));
var Provider2 = Struct({
  id: ID17,
  name: String5
}).annotate({ identifier: "WebSearch.Provider" });
var Input = Struct({
  query: String5,
  providerID: ID17.pipe(optional3)
}).annotate({ identifier: "WebSearch.Input" });
var Result = Struct({
  url: String5,
  title: String5.pipe(optional3),
  content: String5.pipe(optional3),
  time: Struct({
    published: Finite.pipe(optional3).annotate({
      description: "Publication time in milliseconds since the Unix epoch"
    })
  })
}).annotate({ identifier: "WebSearch.Result" });

class Response extends Class3("WebSearch.Response")({
  providerID: ID17,
  results: ArraySchema(Result)
}) {
}
var Updated13 = ephemeral({
  type: "websearch.updated",
  schema: {}
});
var Event16 = { Updated: Updated13, Definitions: inventory(Updated13) };
// node_modules/@opencode/schema/dist/worktree.js
var StrategyID = Trim.pipe(check(isNonEmpty()), brand("Worktree.StrategyID"));
var CreateInput6 = Struct({
  projectID: ID11,
  from: optional3(AbsolutePath),
  branch: optional3(Trim.pipe(check(isNonEmpty()))),
  directory: optional3(AbsolutePath).annotate({
    description: "Parent directory for the new worktree. Uses the project's canonical configuration, then defaults to the server's data directory under worktree/<first six project ID characters>."
  }),
  name: optional3(String5)
}).annotate({ identifier: "Worktree.CreateInput" });
var RemoveInput = Struct({
  projectID: ID11,
  directory: AbsolutePath,
  force: Boolean3
}).annotate({ identifier: "Worktree.RemoveInput" });
var Info23 = Struct({
  directory: AbsolutePath
}).annotate({ identifier: "Worktree.Info" });
var Directory = Struct({
  directory: AbsolutePath,
  strategy: optional3(String5)
}).annotate({ identifier: "Worktree.Directory" });
var ListEntry = Struct({
  directory: AbsolutePath,
  type: Literals(["root", "worktree"])
}).annotate({ identifier: "Worktree.ListEntry" });

class OperationError extends TaggedError3()("Worktree.OperationError", {
  message: String5,
  forceRequired: optional3(Boolean3)
}) {
}
var List = ArraySchema(Directory).annotate({ identifier: "Worktree.List" });
var Updated14 = ephemeral({
  type: "worktree.updated",
  schema: { projectID: ID11 }
});
var Resolved = durable({
  type: "worktree.resolved",
  durable: { aggregate: "projectID", version: 1 },
  schema: {
    projectID: ID11,
    directory: AbsolutePath,
    previous: ID11,
    adopted: optional3(ArraySchema(ID11))
  }
});
var Event17 = { Updated: Updated14, Resolved, Definitions: inventory(Updated14, Resolved) };
// src/acp-client.ts
import { execFile, spawn } from "node:child_process";
import fs2 from "node:fs";
import os2 from "node:os";
import path2 from "node:path";
import { StringDecoder } from "node:string_decoder";

// src/accounts.ts
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

// src/account-ids.ts
var MAIN_PROVIDER_ID = "oc-agy";
var OLD_PROVIDER_ID = "oc-agy-acp";
var MAIN_ACCOUNT_ID = "main";
var STORAGE_PLUGIN_ID = "antigravity-acp";
function isExtraAccountId(id) {
  return typeof id === "string" && /^[a-z0-9][a-z0-9-]{0,31}$/.test(id) && id !== MAIN_ACCOUNT_ID;
}
function isAntigravityProvider(providerID) {
  return accountIdOfProvider(providerID) !== null;
}
function accountProviderID(accountId) {
  if (accountId === MAIN_ACCOUNT_ID)
    return MAIN_PROVIDER_ID;
  const base = /^acp(-|$)/.test(accountId) ? OLD_PROVIDER_ID : MAIN_PROVIDER_ID;
  return `${base}-${accountId}`;
}
function oldProviderIDs(accountId) {
  return [OLD_PROVIDER_ID, STORAGE_PLUGIN_ID].map((base) => accountId === MAIN_ACCOUNT_ID ? base : `${base}-${accountId}`);
}
function accountIdOfProvider(providerID) {
  if (typeof providerID !== "string")
    return null;
  for (const base of [OLD_PROVIDER_ID, MAIN_PROVIDER_ID, STORAGE_PLUGIN_ID]) {
    if (providerID === base)
      return MAIN_ACCOUNT_ID;
    if (providerID.startsWith(`${base}-`)) {
      const id = providerID.slice(base.length + 1);
      return isExtraAccountId(id) ? id : null;
    }
  }
  return null;
}

// src/accounts.ts
var ACCOUNT_APP_DATA_DIR = "antigravity-acp";
var REGISTRY_FILE = "accounts.json";
var NAME_MAX = 40;
function stateDir(env = process.env) {
  const override = env.ANTIGRAVITY_ACP_STATE_DIR?.trim();
  if (override)
    return path.resolve(override);
  const home = process.platform === "win32" && env.USERPROFILE || env.HOME || os.homedir();
  const stateHome = env.XDG_STATE_HOME?.trim() || path.join(home, ".local", "state");
  return path.resolve(stateHome, "opencode-antigravity-acp");
}
function registryPath(env = process.env) {
  return path.join(stateDir(env), REGISTRY_FILE);
}
function accountHome(accountId, env = process.env) {
  if (!isExtraAccountId(accountId))
    throw new Error("Invalid Antigravity account ID");
  const root = path.join(stateDir(env), "accounts");
  const home = path.join(root, accountId);
  for (const dir of [root, home, path.join(home, ACCOUNT_APP_DATA_DIR)]) {
    const existing = fs.lstatSync(dir, { throwIfNoEntry: false });
    if (existing && !existing.isDirectory())
      throw new Error("Invalid Antigravity account folder.");
  }
  return home;
}
function readRegistry(env = process.env) {
  const file = registryPath(env);
  let raw;
  try {
    raw = JSON.parse(fs.readFileSync(file, "utf8"));
  } catch (error) {
    if (error.code !== "ENOENT")
      throw new Error(`Cannot read account registry: ${file}`);
    raw = { accounts: [] };
  }
  if (!Array.isArray(raw?.accounts) || raw.version !== undefined && raw.version !== 1 || raw.main !== undefined && typeof raw.main?.enabled !== "boolean" || raw.retired !== undefined && (!Array.isArray(raw.retired) || !raw.retired.every(isExtraAccountId))) {
    throw new Error(`Invalid account registry: ${file}`);
  }
  const retired = raw.retired ?? [];
  const seen = new Set(retired);
  const accounts = [];
  for (const item of raw.accounts) {
    const id = item?.id;
    const name = item?.name;
    if (!isExtraAccountId(id) || seen.has(id) || typeof name !== "string" || !name.trim())
      continue;
    seen.add(id);
    const createdAt = item.createdAt;
    accounts.push({ id, name: name.trim().slice(0, NAME_MAX), createdAt: typeof createdAt === "number" ? createdAt : 0 });
  }
  return { accounts, retired, mainEnabled: raw.main?.enabled !== false };
}
function accountAgyArgs(home) {
  return ["--gemini_dir", home, "--app_data_dir", ACCOUNT_APP_DATA_DIR];
}
var AMBIENT_CREDENTIAL_ENV_KEYS = [
  "GEMINI_HOME",
  "AGY_CLI_FORCE_FILE_TOKEN_STORAGE",
  "GEMINI_API_KEY",
  "GOOGLE_API_KEY",
  "GOOGLE_APPLICATION_CREDENTIALS",
  "GOOGLE_CLOUD_PROJECT",
  "GOOGLE_CLOUD_LOCATION",
  "GOOGLE_CLOUD_QUOTA_PROJECT",
  "GOOGLE_GENAI_USE_VERTEXAI",
  "GCLOUD_PROJECT",
  "CLOUDSDK_CORE_PROJECT"
];
function withoutAmbientCredentials(base, keep = [], platform = process.platform) {
  const doomed = new Set(AMBIENT_CREDENTIAL_ENV_KEYS.filter((k) => !keep.includes(k)));
  const env = {};
  for (const [key, value] of Object.entries(base)) {
    const name = platform === "win32" ? key.toUpperCase() : key;
    if (doomed.has(name) || name.startsWith("ANTIGRAVITY_ACP_") || name.startsWith("OPENCHAMBER_SERVICE_"))
      continue;
    if (platform === "win32" && name === "AGY_CLI_DISABLE_AUTO_UPDATE")
      continue;
    env[key] = value;
  }
  if (platform === "win32")
    env.AGY_CLI_DISABLE_AUTO_UPDATE = "true";
  return env;
}
function accountAgyEnv(home, base = process.env, platform = process.platform) {
  const env = withoutAmbientCredentials(base, [], platform);
  env.GEMINI_HOME = home;
  env.AGY_CLI_FORCE_FILE_TOKEN_STORAGE = "1";
  return env;
}
var SHARED_USER_CONFIG = [
  ["AGENTS.md"],
  ["GEMINI.md"],
  ["config", "skills.json"],
  ["config", "skills"],
  ["antigravity-cli", "skills"],
  [ACCOUNT_APP_DATA_DIR, "skills"]
];
function prepareAccountHome(accountId, env = process.env) {
  const home = accountHome(accountId, env);
  fs.mkdirSync(path.join(home, ACCOUNT_APP_DATA_DIR), { recursive: true, mode: 448 });
  if (process.platform === "win32")
    return home;
  const userGemini = path.join(env.HOME || os.homedir(), ".gemini");
  for (const segments of SHARED_USER_CONFIG) {
    const target = segments[0] === ACCOUNT_APP_DATA_DIR ? path.join(userGemini, "antigravity-cli", ...segments.slice(1)) : path.join(userGemini, ...segments);
    const link = path.join(home, ...segments);
    try {
      if (!fs.existsSync(target))
        continue;
      fs.lstatSync(link);
      continue;
    } catch {}
    try {
      fs.mkdirSync(path.dirname(link), { recursive: true, mode: 448 });
      fs.symlinkSync(target, link);
    } catch {}
  }
  return home;
}
function isLoginFile(name) {
  return name.endsWith("oauth-token") || name === "acp_token.json";
}
function savedLoginFiles(home) {
  const files = [];
  for (const dir of [home, path.join(home, ACCOUNT_APP_DATA_DIR)]) {
    let names = [];
    try {
      names = fs.readdirSync(dir);
    } catch {
      continue;
    }
    for (const name of names) {
      const file = path.join(dir, name);
      try {
        if (isLoginFile(name) && fs.lstatSync(file).isFile())
          files.push(file);
      } catch {}
    }
  }
  return files;
}
function hasSavedLogin(home) {
  return savedLoginFiles(home).length > 0;
}

// src/acp-client.ts
class AgyNotFoundError extends Error {
  constructor(binary) {
    super(`Antigravity CLI ("${binary}") was not found. Install Antigravity CLI, sign in with "agy", and ensure "agy" is in PATH (or set AGY_BIN=/path/to/agy).`);
    this.name = "AgyNotFoundError";
  }
}
function isExecutableFile(filePath) {
  try {
    const stat = fs2.statSync(filePath);
    if (!stat.isFile())
      return false;
    fs2.accessSync(filePath, process.platform === "win32" ? fs2.constants.F_OK : fs2.constants.X_OK);
    return true;
  } catch {
    return false;
  }
}
function resolveAgyBinary(env = process.env, platform = process.platform) {
  const windows = platform === "win32";
  const unquote = (value) => windows ? value.replace(/^"(.*)"$/, "$1") : value;
  const override = unquote(env.AGY_BIN?.trim() ?? "");
  if (override) {
    if (windows && /\.(cmd|bat)$/i.test(override)) {
      throw new Error("Set AGY_BIN to the native agy.exe, not a batch script.");
    }
    return override.includes(path2.sep) || override.includes("/") ? path2.resolve(override) : override;
  }
  const searchPath = env.PATH ?? (windows ? env.Path : undefined) ?? "";
  for (const dir of searchPath.split(windows ? ";" : ":").map(unquote)) {
    if (!dir)
      continue;
    const candidate = path2.resolve(dir, windows ? "agy.exe" : "agy");
    if (isExecutableFile(candidate))
      return candidate;
  }
  const home = windows && env.USERPROFILE || env.HOME || os2.homedir();
  const fallbackPaths = windows ? [
    ...env.LOCALAPPDATA ? [
      path2.join(env.LOCALAPPDATA, "agy", "bin", "agy.exe"),
      path2.join(env.LOCALAPPDATA, "Programs", "Antigravity", "bin", "agy.exe")
    ] : [],
    ...home ? [path2.join(home, ".local", "bin", "agy.exe")] : []
  ] : [
    ...home ? [path2.join(home, ".local", "bin", "agy"), path2.join(home, "bin", "agy")] : [],
    "/opt/homebrew/bin/agy",
    "/usr/local/bin/agy",
    "/opt/Antigravity/bin/agy",
    "/usr/bin/agy"
  ];
  for (const candidate of fallbackPaths) {
    if (isExecutableFile(candidate))
      return path2.resolve(candidate);
  }
  if (windows)
    throw new AgyNotFoundError("agy.exe");
  return "agy";
}
var FALLBACK_MODELS = [
  {
    id: "gemini-4-neon",
    name: "Gemini 4 Neon",
    family: "gemini-4-neon",
    defaultAcpModelId: "gemini-4-neon-high",
    variants: [
      { id: "low", acpModelId: "gemini-4-neon-low", thoughtLevel: "low" },
      { id: "medium", acpModelId: "gemini-4-neon-medium", thoughtLevel: "medium" },
      { id: "high", acpModelId: "gemini-4-neon-high", thoughtLevel: "high" },
      { id: "xhigh", acpModelId: "gemini-4-neon-xhigh", thoughtLevel: "xhigh" }
    ]
  },
  {
    id: "gemini-4-argon",
    name: "Gemini 4 Argon",
    family: "gemini-4-argon",
    defaultAcpModelId: "gemini-4-argon-high",
    variants: [
      { id: "low", acpModelId: "gemini-4-argon-low", thoughtLevel: "low" },
      { id: "medium", acpModelId: "gemini-4-argon-medium", thoughtLevel: "medium" },
      { id: "high", acpModelId: "gemini-4-argon-high", thoughtLevel: "high" }
    ]
  },
  {
    id: "gemini-4-hydrogen",
    name: "Gemini 4 Hydrogen",
    family: "gemini-4-hydrogen",
    defaultAcpModelId: "gemini-4-hydrogen-high",
    variants: [
      { id: "low", acpModelId: "gemini-4-hydrogen-low", thoughtLevel: "low" },
      { id: "medium", acpModelId: "gemini-4-hydrogen-medium", thoughtLevel: "medium" },
      { id: "high", acpModelId: "gemini-4-hydrogen-high", thoughtLevel: "high" },
      { id: "xhigh", acpModelId: "gemini-4-hydrogen-xhigh", thoughtLevel: "xhigh" }
    ]
  },
  {
    id: "gemini-pro-orchestrator-neon",
    name: "Orchestrator (Neon)",
    family: "gemini-pro-orchestrator-neon",
    defaultAcpModelId: "gemini-pro-orchestrator-neon",
    variants: []
  },
  {
    id: "gemini-pro-orchestrator-g1-pro",
    name: "Orchestrator (Argon)",
    family: "gemini-pro-orchestrator-g1-pro",
    defaultAcpModelId: "gemini-pro-orchestrator-g1-pro",
    variants: []
  },
  {
    id: "gemini-3.8-flash",
    name: "Gemini 3.8 Flash",
    family: "gemini-3.8-flash",
    defaultAcpModelId: "gemini-3.8-flash-high",
    variants: [
      { id: "low", acpModelId: "gemini-3.8-flash-low", thoughtLevel: "low" },
      { id: "medium", acpModelId: "gemini-3.8-flash-medium", thoughtLevel: "medium" },
      { id: "high", acpModelId: "gemini-3.8-flash-high", thoughtLevel: "high" }
    ]
  },
  {
    id: "claude-opus-5-5",
    name: "Claude Opus 5.5",
    family: "claude-opus-5-5",
    defaultAcpModelId: "claude-opus-5-5-high",
    variants: [
      { id: "low", acpModelId: "claude-opus-5-5-low", thoughtLevel: "low" },
      { id: "medium", acpModelId: "claude-opus-5-5-medium", thoughtLevel: "medium" },
      { id: "high", acpModelId: "claude-opus-5-5-high", thoughtLevel: "high" }
    ]
  },
  {
    id: "claude-sonnet-5-5",
    name: "Claude Sonnet 5.5",
    family: "claude-sonnet-5-5",
    defaultAcpModelId: "claude-sonnet-5-5-high",
    variants: [
      { id: "low", acpModelId: "claude-sonnet-5-5-low", thoughtLevel: "low" },
      { id: "medium", acpModelId: "claude-sonnet-5-5-medium", thoughtLevel: "medium" },
      { id: "high", acpModelId: "claude-sonnet-5-5-high", thoughtLevel: "high" }
    ]
  },
  {
    id: "gpt-oss-120b-medium",
    name: "GPT-OSS 120B (Medium)",
    family: "gpt-oss-120b-medium",
    defaultAcpModelId: "gpt-oss-120b-medium",
    variants: []
  }
];
var LEGACY_MODEL_PREFIXES = ["gemini-3.7-flash", "gemini-3.6-flash", "gemini-pro-agent", "gemini-3.1-pro"];
function isLegacyAcpModel(id) {
  return LEGACY_MODEL_PREFIXES.some((prefix) => id === prefix || id.startsWith(`${prefix}-`));
}
function cleanDisplayName(raw, fallback) {
  return (raw ?? fallback).replace(/\s*\(ACP\)\s*$/i, "").trim() || fallback;
}
function buildModelCatalog(sessionResult) {
  const availableModels = sessionResult?.models?.availableModels ?? [];
  const configOptions = sessionResult?.configOptions ?? [];
  const modelOpt = configOptions.find((c) => c?.id === "model");
  const thoughtOpt = configOptions.find((c) => c?.id === "thought_level");
  const thoughtOrder = Array.isArray(thoughtOpt?.options) ? thoughtOpt.options.map((o) => String(o.value)) : ["low", "medium", "high", "xhigh"];
  const defaultLevel = typeof thoughtOpt?.currentValue === "string" ? thoughtOpt.currentValue : "high";
  const baseList = Array.isArray(modelOpt?.options) ? modelOpt.options.map((o) => ({ value: String(o.value), name: String(o.name ?? o.value) })) : [];
  if (baseList.length === 0) {
    return availableModels.map((m) => ({
      id: m.modelId,
      name: cleanDisplayName(m.name, m.modelId),
      family: m.modelId,
      defaultAcpModelId: m.modelId,
      variants: []
    }));
  }
  const availIds = new Set(availableModels.map((m) => m.modelId));
  const baseIds = new Set(baseList.map((b) => b.value));
  const matchedAvailIds = new Set;
  const catalog = baseList.map((base) => {
    const variants = [];
    if (availIds.has(base.value)) {
      matchedAvailIds.add(base.value);
    }
    for (const level of thoughtOrder) {
      const candidate = `${base.value}-${level}`;
      if (availIds.has(candidate) && !baseIds.has(candidate)) {
        variants.push({ id: level, acpModelId: candidate, thoughtLevel: level });
        matchedAvailIds.add(candidate);
      }
    }
    const prefix = `${base.value}-`;
    for (const m of availableModels) {
      if (!m.modelId.startsWith(prefix) || matchedAvailIds.has(m.modelId) || baseIds.has(m.modelId)) {
        continue;
      }
      const suffix = m.modelId.slice(prefix.length);
      if (!suffix)
        continue;
      variants.push({ id: suffix, acpModelId: m.modelId, thoughtLevel: suffix });
      matchedAvailIds.add(m.modelId);
    }
    const defaultAcpModelId = availIds.has(base.value) ? base.value : variants.find((v) => v.id === defaultLevel)?.acpModelId ?? variants.find((v) => v.id === "high")?.acpModelId ?? variants.find((v) => v.id === "medium")?.acpModelId ?? variants[0]?.acpModelId ?? base.value;
    return {
      id: base.value,
      name: cleanDisplayName(base.name, base.value),
      family: base.value,
      variants,
      defaultAcpModelId
    };
  });
  for (const m of availableModels) {
    if (matchedAvailIds.has(m.modelId) || baseIds.has(m.modelId))
      continue;
    catalog.push({
      id: m.modelId,
      name: cleanDisplayName(m.name, m.modelId),
      family: m.modelId,
      defaultAcpModelId: m.modelId,
      variants: []
    });
  }
  return catalog;
}

class UnavailableModelError extends Error {
  constructor(message) {
    super(message);
    this.name = "UnavailableModelError";
  }
}
function resolveAcpModelTarget(models, baseModelId, variant) {
  const found = models.find((m) => m.id === baseModelId);
  if (!found) {
    throw new UnavailableModelError(`Antigravity no longer offers the model "${baseModelId}". Pick another Antigravity model; reload the model list if it is missing.`);
  }
  if (variant && variant !== "default") {
    const matched = found.variants.find((v) => v.id === variant);
    if (matched) {
      return {
        baseModelId: found.id,
        acpModelId: matched.acpModelId,
        thoughtLevel: matched.thoughtLevel
      };
    }
    throw new UnavailableModelError(found.variants.length > 0 ? `${found.name} has no "${variant}" thinking level in Antigravity. Pick one of: ${found.variants.map((v) => v.id).join(", ")}.` : `${found.name} has no thinking levels in Antigravity. Clear the "${variant}" variant.`);
  }
  return {
    baseModelId: found.id,
    acpModelId: found.defaultAcpModelId,
    thoughtLevel: found.variants.find((v) => v.acpModelId === found.defaultAcpModelId)?.thoughtLevel
  };
}
var MAX_STDOUT_BUFFER_BYTES = 16 * 1024 * 1024;
var MAX_STDERR_LINES = 200;
var KNOWN_AUTH_METHODS = [
  "oauth-personal",
  "oauth-business",
  "gemini-api-key",
  "agent-platform"
];

class AcpAuthConfigError extends Error {
  constructor(message) {
    super(message);
    this.name = "AcpAuthConfigError";
  }
}
function optionString(value) {
  return typeof value === "string" && value.trim() ? value.trim() : undefined;
}
function resolveAcpAuthConfig(options = {}, env = process.env) {
  const raw = optionString(options.authMethod) ?? optionString(env.ANTIGRAVITY_ACP_AUTH_METHOD);
  if (raw !== undefined && !KNOWN_AUTH_METHODS.includes(raw)) {
    throw new AcpAuthConfigError(`Unknown Antigravity sign-in method "${raw}". Use one of: ${KNOWN_AUTH_METHODS.join(", ")}.`);
  }
  const method = raw ?? "oauth-personal";
  const apiKey = optionString(options.apiKey) ?? optionString(env.ANTIGRAVITY_ACP_API_KEY);
  const gcpProject = optionString(options.gcpProject) ?? optionString(env.ANTIGRAVITY_ACP_GCP_PROJECT);
  const gcpLocation = optionString(options.gcpLocation) ?? optionString(env.ANTIGRAVITY_ACP_GCP_LOCATION);
  switch (method) {
    case "oauth-personal":
      return { method };
    case "oauth-business":
      return { method, gcpProject, gcpLocation };
    case "gemini-api-key":
      if (!apiKey) {
        throw new AcpAuthConfigError('Sign-in method "gemini-api-key" needs an API key: set the plugin option "apiKey" or ANTIGRAVITY_ACP_API_KEY.');
      }
      return { method, apiKey };
    case "agent-platform":
      if (!apiKey && !(gcpProject && gcpLocation)) {
        throw new AcpAuthConfigError('Sign-in method "agent-platform" needs an API key, or a GCP project and location (plugin options "gcpProject" and "gcpLocation") with Application Default Credentials.');
      }
      return { method, apiKey, gcpProject, gcpLocation };
  }
}
function authMethodLabel(method) {
  switch (method) {
    case "oauth-personal":
      return "Google account";
    case "oauth-business":
      return "Gemini Enterprise";
    case "gemini-api-key":
      return "Gemini API key";
    case "agent-platform":
      return "Agent Platform";
  }
}
function buildAgySpawnEnv(auth, source = process.env, platform = process.platform) {
  const keepAdc = auth.method === "agent-platform" && !auth.apiKey;
  const env = withoutAmbientCredentials(source, keepAdc ? ["GOOGLE_APPLICATION_CREDENTIALS"] : [], platform);
  if (auth.method === "gemini-api-key" && auth.apiKey) {
    env.GEMINI_API_KEY = auth.apiKey;
  }
  if (auth.method === "agent-platform" && auth.apiKey) {
    env.GOOGLE_API_KEY = auth.apiKey;
  }
  if (auth.method === "agent-platform" || auth.method === "oauth-business") {
    if (auth.gcpProject)
      env.GOOGLE_CLOUD_PROJECT = auth.gcpProject;
    if (auth.gcpLocation)
      env.GOOGLE_CLOUD_LOCATION = auth.gcpLocation;
  }
  return env;
}

class AcpProcess {
  options;
  proc;
  nextId = 1;
  pending = new Map;
  buffer = "";
  decoder = new StringDecoder("utf8");
  stderrDecoder = new StringDecoder("utf8");
  stderrLines = [];
  closed = false;
  exitNotified = false;
  binary;
  canResume = false;
  canClose = false;
  promptCapabilities = {};
  auth;
  constructor(options) {
    this.options = options;
    this.auth = options.auth ?? { method: "oauth-personal" };
    const args = ["acp", "--stdio", "--process-per-session"];
    if (options.accountHome)
      args.push(...accountAgyArgs(options.accountHome));
    for (const dir of options.extraDirs ?? []) {
      if (dir)
        args.push("--add-dir", dir);
    }
    const binary = options.binaryPath ?? resolveAgyBinary();
    this.binary = binary;
    this.proc = spawn(binary, args, {
      cwd: options.cwd,
      stdio: ["pipe", "pipe", "pipe"],
      env: options.accountHome ? accountAgyEnv(options.accountHome) : buildAgySpawnEnv(this.auth),
      windowsHide: true,
      detached: process.platform !== "win32"
    });
    this.proc.stdin.on("error", (err) => {
      this.failAllPending(err);
      this.killImmediate();
    });
    this.proc.stdout.on("error", () => {});
    this.proc.stderr.on("error", () => {});
    this.proc.stdout.on("data", (chunk) => {
      this.buffer += this.decoder.write(chunk);
      if (this.buffer.length > MAX_STDOUT_BUFFER_BYTES) {
        this.buffer = "";
        this.failAllPending(new Error(`ACP stdout buffer overflow: exceeded ${MAX_STDOUT_BUFFER_BYTES} bytes; agy output too large, killing process`));
        this.killImmediate();
        return;
      }
      let nl;
      while ((nl = this.buffer.indexOf(`
`)) !== -1) {
        const line = this.buffer.slice(0, nl).trim();
        this.buffer = this.buffer.slice(nl + 1);
        if (line.length > 0)
          this.handleLine(line);
      }
    });
    this.proc.stderr.on("data", (chunk) => {
      const text = this.stderrDecoder.write(chunk);
      for (const line of text.split(/\r?\n/)) {
        if (!line.trim())
          continue;
        this.stderrLines.push(line);
        if (this.stderrLines.length > MAX_STDERR_LINES)
          this.stderrLines.shift();
      }
    });
    this.proc.on("error", (err) => {
      this.closed = true;
      if (err?.code === "ENOENT") {
        this.failAllPending(new AgyNotFoundError(binary));
        return;
      }
      this.failAllPending(err);
    });
    this.proc.on("exit", (code, signal) => {
      this.closed = true;
      const tail = this.stderrLines.join(`
`);
      this.failAllPending(new Error(`agy acp exited unexpectedly (code=${code}, signal=${signal})${tail ? `
${tail}` : ""}`));
      this.notifyExit(code, signal, tail);
    });
    this.proc.on("close", (code, signal) => {
      this.closed = true;
      const tail = this.stderrLines.join(`
`);
      this.failAllPending(new Error(`agy acp exited unexpectedly (code=${code}, signal=${signal})${tail ? `
${tail}` : ""}`));
      this.notifyExit(code, signal, tail);
    });
  }
  get isClosed() {
    return this.closed;
  }
  notifyExit(code, signal, tail) {
    if (this.exitNotified)
      return;
    this.exitNotified = true;
    this.options.onExit?.(code, signal, tail);
  }
  signalProcess(sig) {
    const pid = this.proc.pid;
    if (pid === undefined) {
      try {
        this.proc.kill(sig);
      } catch {}
      return;
    }
    if (process.platform === "win32") {
      try {
        const taskkill = path2.join(process.env.SystemRoot || "C:\\Windows", "System32", "taskkill.exe");
        execFile(taskkill, ["/PID", String(pid), "/T", "/F"], { windowsHide: true, timeout: 1200 }, (error) => {
          if (error && this.proc.exitCode === null && this.proc.signalCode === null) {
            try {
              this.proc.kill(sig);
            } catch {}
          }
        });
      } catch {
        try {
          this.proc.kill(sig);
        } catch {}
      }
      return;
    }
    try {
      process.kill(-pid, sig);
    } catch {
      try {
        this.proc.kill(sig);
      } catch {}
    }
  }
  destroyStreams() {
    try {
      this.proc.stdin.end?.();
    } catch {}
    for (const stream of [this.proc.stdin, this.proc.stdout, this.proc.stderr]) {
      try {
        stream.destroy?.();
      } catch {}
    }
  }
  failAllPending(err) {
    for (const [id, entry] of this.pending) {
      if (entry.timer)
        clearTimeout(entry.timer);
      this.pending.delete(id);
      entry.reject(err);
    }
  }
  handleLine(line) {
    let msg;
    try {
      msg = JSON.parse(line);
    } catch {
      return;
    }
    if (!msg || typeof msg !== "object" || Array.isArray(msg))
      return;
    if (typeof msg.id === "number" && msg.method === undefined) {
      const entry = this.pending.get(msg.id);
      if (!entry) {
        return;
      }
      if (entry.timer)
        clearTimeout(entry.timer);
      this.pending.delete(msg.id);
      if (msg.error) {
        const err = new Error(typeof msg.error.message === "string" ? `${msg.error.message}${msg.error.code !== undefined ? ` (ACP code ${msg.error.code})` : ""}` : JSON.stringify(msg.error));
        entry.reject(err);
      } else {
        entry.resolve(msg.result);
      }
      return;
    }
    if (msg.id !== undefined && typeof msg.method === "string") {
      this.handleServerRequest(msg.id, msg.method, msg.params);
      return;
    }
    if (msg.method === "session/update" && msg.params?.update) {
      const sid = String(msg.params.sessionId ?? "");
      this.options.onUpdate?.(sid, msg.params.update);
    }
  }
  async handleServerRequest(id, method, params) {
    if (method === "session/request_permission") {
      try {
        const outcome = this.options.onPermissionRequest ? await this.options.onPermissionRequest(params) : { outcome: "cancelled" };
        this.write({ jsonrpc: "2.0", id, result: { outcome } });
      } catch {
        this.write({
          jsonrpc: "2.0",
          id,
          result: { outcome: { outcome: "cancelled" } }
        });
      }
      return;
    }
    if (method === "elicitation/create") {
      let result;
      try {
        result = this.options.onElicitation ? await this.options.onElicitation(params ?? {}) : { action: "decline" };
      } catch {
        result = { action: "cancel" };
      }
      this.write({ jsonrpc: "2.0", id, result });
      return;
    }
    this.write({
      jsonrpc: "2.0",
      id,
      error: { code: -32601, message: `Unsupported client method: ${method}` }
    });
  }
  write(payload) {
    if (this.closed || this.proc.exitCode !== null || this.proc.signalCode !== null || !this.proc.stdin.writable || this.proc.stdin.destroyed) {
      return false;
    }
    try {
      this.proc.stdin.write(`${JSON.stringify(payload)}
`, (err) => {
        if (!err)
          return;
        this.failAllPending(err);
        this.killImmediate();
      });
      return true;
    } catch {
      return false;
    }
  }
  request(method, params, timeoutMs) {
    if (this.closed) {
      return Promise.reject(new Error(`Cannot call ${method}: agy acp process is closed`));
    }
    const id = this.nextId++;
    return new Promise((resolve, reject) => {
      const timer = timeoutMs > 0 ? setTimeout(() => {
        this.pending.delete(id);
        reject(new Error(`ACP request ${method} timed out after ${timeoutMs}ms`));
      }, timeoutMs) : undefined;
      this.pending.set(id, { resolve, reject, timer });
      const ok = this.write({ jsonrpc: "2.0", id, method, params });
      if (!ok) {
        if (timer)
          clearTimeout(timer);
        this.pending.delete(id);
        if (this.proc.pid === undefined) {
          reject(new AgyNotFoundError(this.binary));
        } else {
          reject(new Error(`Cannot write ${method}: agy acp pipe is closed`));
        }
      }
    });
  }
  notify(method, params) {
    this.write({ jsonrpc: "2.0", method, params });
  }
  async initialize() {
    const result = await this.request("initialize", {
      protocolVersion: 1,
      clientCapabilities: { elicitation: { form: {} } },
      clientInfo: { name: "acp-bridge", version: "0.10.0" }
    }, 15000);
    if (result?.protocolVersion !== 1) {
      throw new Error(`Unsupported Antigravity ACP version: ${result?.protocolVersion ?? "missing"}. Expected version 1.`);
    }
    const capabilities = result.agentCapabilities;
    this.canResume = Boolean(capabilities?.sessionCapabilities?.resume);
    this.canClose = Boolean(capabilities?.sessionCapabilities?.close);
    this.promptCapabilities = capabilities?.promptCapabilities ?? {};
    return result;
  }
  newSession(params) {
    return this.request("session/new", { cwd: params.cwd, mcpServers: [] }, 30000);
  }
  async resumeSession(params) {
    if (!this.canResume)
      return;
    const result = await this.request("session/resume", { sessionId: params.sessionId, cwd: params.cwd, mcpServers: [] }, 20000);
    return { ...result, sessionId: params.sessionId };
  }
  setModel(sessionId, modelId) {
    return this.request("session/set_model", { sessionId, modelId }, 1e4);
  }
  setMode(sessionId, modeId) {
    return this.request("session/set_mode", { sessionId, modeId }, 1e4);
  }
  setConfigOption(sessionId, configId, value) {
    return this.request("session/set_config_option", { sessionId, configId, value }, 1e4);
  }
  async authenticate() {
    const payload = { methodId: this.auth.method };
    try {
      return await this.request("authenticate", payload, 1e4);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (/already (authenticated|logged in|signed in)/i.test(msg))
        return;
      throw err;
    }
  }
  prompt(sessionId, prompt) {
    const supported = prompt.map((block) => {
      if (block.type === "resource" && !this.promptCapabilities.embeddedContext) {
        return { type: "text", text: `[${block.resource.uri}]
${block.resource.text}` };
      }
      if (block.type === "image" && !this.promptCapabilities.image) {
        return { type: "text", text: `[Attached image: ${block.mimeType}; this agent does not accept images]` };
      }
      return block;
    });
    return this.request("session/prompt", { sessionId, prompt: supported }, 0);
  }
  notifyCancel(sessionId) {
    this.notify("session/cancel", { sessionId });
  }
  cancel(sessionId) {
    const ok = this.write({ jsonrpc: "2.0", method: "session/cancel", params: { sessionId } });
    return Promise.resolve(ok);
  }
  killImmediate() {
    if (this.proc.exitCode !== null || this.proc.signalCode !== null) {
      this.closed = true;
      this.failAllPending(new Error("AcpProcess halted immediately"));
      this.destroyStreams();
      return;
    }
    if (this.closed)
      return;
    this.closed = true;
    this.failAllPending(new Error("AcpProcess halted immediately"));
    this.signalProcess("SIGTERM");
    const timer = setTimeout(() => {
      this.signalProcess("SIGKILL");
    }, 500);
    timer.unref?.();
    this.proc.once("exit", () => {
      clearTimeout(timer);
      this.destroyStreams();
    });
  }
  closeSession(sessionId) {
    if (!this.canClose)
      return Promise.resolve(undefined);
    return this.request("session/close", { sessionId }, 5000).catch(() => {
      return;
    });
  }
  async dispose() {
    if (this.proc.exitCode !== null || this.proc.signalCode !== null) {
      this.closed = true;
      this.failAllPending(new Error("AcpProcess disposed"));
      this.destroyStreams();
      return;
    }
    if (this.closed)
      return;
    this.closed = true;
    this.failAllPending(new Error("AcpProcess disposed"));
    if (process.platform !== "win32") {
      try {
        this.proc.stdin.end();
      } catch {}
    }
    this.signalProcess("SIGTERM");
    await new Promise((resolve) => {
      let settled = false;
      const done = () => {
        if (settled)
          return;
        settled = true;
        clearTimeout(timer);
        this.destroyStreams();
        resolve();
      };
      const timer = setTimeout(() => {
        this.signalProcess("SIGKILL");
        done();
      }, 1500);
      timer.unref?.();
      this.proc.once("exit", done);
      this.proc.once("close", done);
    });
  }
}
async function discoverAcpModels(cwd, options) {
  const proc = new AcpProcess({
    cwd,
    binaryPath: options?.binaryPath,
    auth: options?.auth,
    accountHome: options?.accountHome
  });
  try {
    await proc.initialize();
    await proc.authenticate();
    const sess = await proc.newSession({ cwd });
    const catalog = buildModelCatalog(sess);
    if (sess?.sessionId) {
      await proc.closeSession(String(sess.sessionId));
    }
    return catalog;
  } finally {
    await proc.dispose();
  }
}

// src/compaction.ts
var EVENT_TTL_MS = 1e4;

class CompactionRequests {
  now;
  seen = new Map;
  waiters = new Map;
  constructor(now = Date.now) {
    this.now = now;
  }
  note(sessionID, reason) {
    if (reason !== "manual" && reason !== "auto")
      return;
    const now = this.now();
    for (const [id, entry] of this.seen)
      if (now - entry.at > EVENT_TTL_MS)
        this.seen.delete(id);
    const waiting = this.waiters.get(sessionID);
    if (waiting && waiting.size > 0) {
      const single = waiting.size === 1;
      for (const resolve of waiting)
        resolve(single ? reason : undefined);
      return;
    }
    this.seen.set(sessionID, { reason, at: now });
  }
  end(sessionID) {
    this.seen.delete(sessionID);
    for (const resolve of this.waiters.get(sessionID) ?? [])
      resolve();
  }
  take(sessionID, waitMs = 1500) {
    const hit = this.seen.get(sessionID);
    this.seen.delete(sessionID);
    if (hit && this.now() - hit.at <= EVENT_TTL_MS)
      return Promise.resolve(hit.reason);
    return new Promise((resolve) => {
      const waiting = this.waiters.get(sessionID) ?? new Set;
      this.waiters.set(sessionID, waiting);
      const done = (reason) => {
        clearTimeout(timer);
        waiting.delete(done);
        if (waiting.size === 0 && this.waiters.get(sessionID) === waiting)
          this.waiters.delete(sessionID);
        resolve(reason);
      };
      const timer = setTimeout(() => done(undefined), waitMs);
      waiting.add(done);
    });
  }
}
var AUTO_COMPACTION_SUMMARY = "Antigravity keeps and compacts its own conversation, so OpenCode's history was not summarized. Run /compact to have Antigravity compact its conversation now.";

// src/tool-display.ts
var ACP_TOOL_PREFIX = "antigravity.";
var UNPREFIXED_READ = "read";
function isAcpToolName(name) {
  const n = String(name ?? "");
  return n.startsWith(ACP_TOOL_PREFIX) || n === UNPREFIXED_READ;
}
var SHAPE_BY_NAME = {
  read_file: "read",
  view_file: "read",
  edit_file: "edit",
  replace_file_content: "edit",
  multi_replace_file_content: "edit",
  write_file: "write",
  write_to_file: "write",
  run_command: "shell",
  grep_search: "grep",
  find_by_name: "glob",
  list_dir: "list",
  search_web: "websearch",
  read_url_content: "webfetch"
};
var SHAPE_BY_KIND = {
  read: "read",
  edit: "edit",
  execute: "shell",
  fetch: "webfetch"
};
var DISPLAY_NAME = {
  read: "read",
  edit: "edit",
  write: "write",
  shell: "shell",
  grep: "grep",
  glob: "glob",
  list: "list_dir",
  websearch: "websearch",
  webfetch: "webfetch"
};
function asRecord(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value) ? value : undefined;
}
function str(value) {
  return typeof value === "string" && value.length > 0 ? value : undefined;
}
function num(value) {
  return typeof value === "number" && Number.isFinite(value) ? value : undefined;
}
function pick2(raw, ...keys) {
  for (const key of keys) {
    if (raw[key] !== undefined && raw[key] !== null && raw[key] !== "")
      return raw[key];
  }
  return;
}
function rawInputOf(update) {
  return asRecord(update.rawInput) ?? asRecord(update.args) ?? {};
}
function locationPath(update) {
  if (!Array.isArray(update.locations))
    return;
  for (const loc of update.locations) {
    const path = str(asRecord(loc)?.path);
    if (path)
      return path;
  }
  return;
}
function shapeOf(update) {
  const name = String(update.name ?? "");
  const shapes = name ? SHAPE_BY_NAME : SHAPE_BY_KIND;
  const key = name || String(update.kind ?? "");
  return Object.hasOwn(shapes, key) ? shapes[key] : undefined;
}
function withoutUndefined(input) {
  return Object.fromEntries(Object.entries(input).filter(([, v]) => v !== undefined));
}
function describeAcpToolCall(update) {
  const raw = rawInputOf(update);
  const shape = shapeOf(update);
  const toolName = String(update.name ?? update.kind ?? "tool");
  if (!shape)
    return { name: `${ACP_TOOL_PREFIX}${toolName}`, input: raw };
  const path = str(pick2(raw, "Path", "AbsolutePath", "TargetFile", "FilePath", "File")) ?? locationPath(update);
  let input;
  switch (shape) {
    case "read": {
      const start = num(pick2(raw, "StartLine"));
      const end = num(pick2(raw, "EndLine"));
      input = {
        path,
        offset: start,
        limit: start !== undefined && end !== undefined && end >= start ? end - start + 1 : undefined
      };
      break;
    }
    case "edit":
      input = {
        path,
        oldString: pick2(raw, "Target", "TargetContent"),
        newString: pick2(raw, "Replacement", "ReplacementContent"),
        replaceAll: pick2(raw, "AllowMultiple")
      };
      break;
    case "write":
      input = { path, content: pick2(raw, "Content", "CodeContent") };
      break;
    case "shell":
      input = {
        command: pick2(raw, "CommandLine", "Command") ?? str(update.title),
        description: pick2(raw, "toolSummary", "Description"),
        cwd: pick2(raw, "Cwd")
      };
      break;
    case "grep":
      input = { pattern: pick2(raw, "Query", "Pattern"), path: pick2(raw, "SearchPath", "SearchDirectory") ?? path };
      break;
    case "glob":
      input = { pattern: pick2(raw, "Pattern", "Query"), path: pick2(raw, "SearchDirectory", "SearchPath") ?? path };
      break;
    case "list":
      input = { path: pick2(raw, "DirectoryPath", "SearchDirectory") ?? path };
      break;
    case "websearch":
      input = { query: pick2(raw, "Query", "query") };
      break;
    case "webfetch":
      input = { url: pick2(raw, "Url", "url") };
      break;
  }
  const name = shape === "read" ? UNPREFIXED_READ : `${ACP_TOOL_PREFIX}${DISPLAY_NAME[shape]}`;
  return { name, input: withoutUndefined(input) };
}
function diffsOf(update) {
  if (!Array.isArray(update.content))
    return [];
  const diffs = [];
  for (const block of update.content) {
    const b = asRecord(block);
    if (b?.type !== "diff" || typeof b.newText !== "string")
      continue;
    diffs.push({
      path: str(b.path),
      oldText: typeof b.oldText === "string" ? b.oldText : "",
      newText: b.newText
    });
  }
  return diffs;
}
function textBlocksOf(update) {
  if (!Array.isArray(update.content))
    return [];
  const texts = [];
  for (const block of update.content) {
    const b = asRecord(block);
    if (b?.type === "text" && typeof b.text === "string")
      texts.push(b.text);
    else {
      const inner = asRecord(b?.content);
      if (inner?.type === "text" && typeof inner.text === "string")
        texts.push(inner.text);
    }
  }
  return texts;
}
function isEmptyValue(value) {
  if (value === undefined || value === null || value === "")
    return true;
  const rec = asRecord(value);
  return rec !== undefined && Object.keys(rec).length === 0;
}
function formatCommandOutput(output, exitCode) {
  const normalized = output.replace(/\r\n/g, `
`);
  const marker = `Command output:
`;
  const at = normalized.indexOf(marker);
  const body = at >= 0 ? normalized.slice(at + marker.length) : normalized;
  const trimmed = body.replace(/\n+$/, "");
  const status = exitCode !== undefined && exitCode !== 0 ? `

Exit code ${exitCode}` : "";
  return `${trimmed || "(no output)"}${status}`;
}
function toDisplayPath(path, cwd) {
  if (!cwd)
    return path;
  const windows = /^(?:[a-z]:[\\/]|\\\\)/i.test(cwd);
  const file = windows ? path.replaceAll("\\", "/") : path;
  const root = (windows ? cwd.replaceAll("\\", "/") : cwd).replace(/\/+$/, "") + "/";
  const inside = windows ? file.toLowerCase().startsWith(root.toLowerCase()) : file.startsWith(root);
  return inside ? file.slice(root.length) : path;
}
function describeAcpToolResult(update, cwd) {
  const diffs = diffsOf(update);
  const path = locationPath(update) ?? str(rawInputOf(update).Path);
  if (diffs.length > 0) {
    return diffs.map((d) => unifiedDiff(toDisplayPath(d.path ?? path ?? "file", cwd), d.oldText, d.newText)).join(`
`);
  }
  const rawOutput = asRecord(update.rawOutput);
  const output = str(rawOutput?.output) ?? str(rawOutput?.combinedOutput) ?? str(rawOutput?.combined_output);
  if (output !== undefined) {
    const exitCode = num(rawOutput?.exit_code) ?? num(rawOutput?.exitCode);
    return shapeOf(update) === "shell" || exitCode !== undefined ? formatCommandOutput(output, exitCode) : output;
  }
  const texts = textBlocksOf(update);
  if (texts.length > 0)
    return texts.join(`
`);
  if (!isEmptyValue(update.rawOutput))
    return update.rawOutput;
  if (Array.isArray(update.content)) {
    const other = update.content.filter((b) => !isEmptyValue(b));
    if (other.length > 0)
      return JSON.stringify(other);
  }
  const title = str(update.title);
  const shape = shapeOf(update);
  if (shape === "read" && path)
    return `Read ${toDisplayPath(path, cwd)}`;
  if ((shape === "edit" || shape === "write") && path)
    return `Updated ${toDisplayPath(path, cwd)}`;
  return title ?? String(update.status ?? "completed");
}
var DIFF_CONTEXT = 3;
var MAX_DIFF_CELLS = 2000000;
function splitLines2(text) {
  if (text === "")
    return [];
  const lines = text.split(/\r?\n/);
  if (lines[lines.length - 1] === "")
    lines.pop();
  return lines;
}
function diffOps(a, b) {
  let start = 0;
  while (start < a.length && start < b.length && a[start] === b[start])
    start++;
  let endA = a.length;
  let endB = b.length;
  while (endA > start && endB > start && a[endA - 1] === b[endB - 1]) {
    endA--;
    endB--;
  }
  const ops = a.slice(0, start).map((l) => [" ", l]);
  const midA = a.slice(start, endA);
  const midB = b.slice(start, endB);
  const n = midA.length;
  const m = midB.length;
  if (n > 0 && m > 0 && (n + 1) * (m + 1) <= MAX_DIFF_CELLS) {
    const width = m + 1;
    const table = new Uint32Array((n + 1) * width);
    for (let i = n - 1;i >= 0; i--) {
      for (let j = m - 1;j >= 0; j--) {
        table[i * width + j] = midA[i] === midB[j] ? table[(i + 1) * width + j + 1] + 1 : Math.max(table[(i + 1) * width + j], table[i * width + j + 1]);
      }
    }
    let i = 0;
    let j = 0;
    while (i < n && j < m) {
      if (midA[i] === midB[j]) {
        ops.push([" ", midA[i]]);
        i++;
        j++;
      } else if (table[(i + 1) * width + j] >= table[i * width + j + 1]) {
        ops.push(["-", midA[i++]]);
      } else {
        ops.push(["+", midB[j++]]);
      }
    }
    while (i < n)
      ops.push(["-", midA[i++]]);
    while (j < m)
      ops.push(["+", midB[j++]]);
  } else {
    for (const l of midA)
      ops.push(["-", l]);
    for (const l of midB)
      ops.push(["+", l]);
  }
  for (const l of a.slice(endA))
    ops.push([" ", l]);
  return ops;
}
function unifiedDiff(path, oldText, newText) {
  const header = `Index: ${path}
===================================================================
--- ${path}
+++ ${path}
`;
  if (oldText === newText)
    return header;
  const ops = diffOps(splitLines2(oldText), splitLines2(newText));
  const changed = [];
  ops.forEach((op, idx) => {
    if (op[0] !== " ")
      changed.push(idx);
  });
  const hunks = [];
  let k = 0;
  let cursor = 0;
  let oldLine = 1;
  let newLine = 1;
  while (k < changed.length) {
    let first = changed[k];
    let last = first;
    while (k + 1 < changed.length && changed[k + 1] - last <= DIFF_CONTEXT * 2 + 1)
      last = changed[++k];
    k++;
    const from = Math.max(0, first - DIFF_CONTEXT);
    const to = Math.min(ops.length, last + DIFF_CONTEXT + 1);
    for (;cursor < from; cursor++) {
      if (ops[cursor][0] !== "+")
        oldLine++;
      if (ops[cursor][0] !== "-")
        newLine++;
    }
    let oldCount = 0;
    let newCount = 0;
    const body = [];
    for (let idx = from;idx < to; idx++) {
      const [kind, line] = ops[idx];
      if (kind !== "+")
        oldCount++;
      if (kind !== "-")
        newCount++;
      body.push(`${kind}${line}`);
    }
    hunks.push(`@@ -${oldCount === 0 ? oldLine - 1 : oldLine},${oldCount} +${newCount === 0 ? newLine - 1 : newLine},${newCount} @@
${body.join(`
`)}`);
  }
  return `${header}${hunks.join(`
`)}
`;
}

// src/rewind-guard.ts
import { createHash } from "node:crypto";
var COMPACTION_PREFIX = /^\s*(<conversation-checkpoint>|\[Prior conversation summary\]\n|\[Prior conversation checkpoint\]$)/;
function isDeliveredTurns(raw) {
  if (!raw || typeof raw !== "object")
    return false;
  const r = raw;
  return typeof r.acpSessionId === "string" && typeof r.hash === "string" && Number.isInteger(r.index) && (r.checkpoint === undefined || typeof r.checkpoint === "string");
}
function userMessageHash(msg) {
  const h = createHash("sha256");
  for (const part of msg.content) {
    if (part?.type === "text")
      h.update(`t:${String(part.text)}
`);
    else if (part?.type === "file") {
      h.update(`f:${String(part.filename ?? "")}:${String(part.mediaType ?? "")}
`);
      const data = part.data instanceof Uint8Array ? part.data : String(part.data);
      h.update(createHash("sha256").update(data).digest());
    }
  }
  return h.digest("hex").slice(0, 16);
}
function isCompactionText(text) {
  return typeof text === "string" && COMPACTION_PREFIX.test(text);
}
function checkpointFingerprint(prompt) {
  const h = createHash("sha256");
  let found = false;
  for (const msg of prompt) {
    const parts = typeof msg.content === "string" ? [{ type: "text", text: msg.content }] : msg.content;
    if (!Array.isArray(parts))
      continue;
    for (const part of parts) {
      if (part?.type === "text" && isCompactionText(part.text)) {
        found = true;
        h.update(`${String(part.text)}
`);
      }
    }
  }
  return found ? h.digest("hex").slice(0, 16) : "";
}
function readTurnHistory(prompt) {
  const hashes = [];
  let chain = "";
  let firstFile;
  for (const msg of prompt) {
    if (msg.role !== "user")
      continue;
    if (firstFile === undefined && msg.content.some((p) => p.type === "file"))
      firstFile = hashes.length;
    chain = createHash("sha256").update(`${chain}:${userMessageHash(msg)}`).digest("hex").slice(0, 24);
    hashes.push(chain);
  }
  return { hashes, checkpoint: checkpointFingerprint(prompt), firstFile };
}
function historyDiverged(record, history) {
  if (!record || record.checkpoint !== history.checkpoint)
    return false;
  if (!record.filesHashed && history.firstFile !== undefined && history.firstFile <= record.index)
    return false;
  return history.hashes[record.index] !== record.hash;
}
function recordDelivery(history, acpSessionId) {
  const index = history.hashes.length - 1;
  if (index < 0)
    return;
  return { acpSessionId, index, hash: history.hashes[index], checkpoint: history.checkpoint, filesHashed: true };
}
var MAX_HANDOFF_CHARS = 120000;
var MAX_HANDOFF_MESSAGE_CHARS = 8000;
function messageText(msg) {
  if (typeof msg.content === "string")
    return msg.content;
  const out = [];
  for (const part of msg.content) {
    if (isCompactionText(part?.text) || part?.text === "[Prior assistant step]")
      continue;
    if (part?.text?.startsWith("The server restarted while you were working."))
      continue;
    if (part?.type === "text" && typeof part.text === "string" && part.text.trim())
      out.push(part.text);
    else if (part?.type === "file")
      out.push(`[Attached file: ${String(part.filename ?? "file")}]`);
  }
  const text = out.join(`
`).trim();
  return text.length > MAX_HANDOFF_MESSAGE_CHARS ? `${text.slice(0, MAX_HANDOFF_MESSAGE_CHARS)}
[... truncated]` : text;
}
function buildKeptConversation(prompt) {
  const nonSystem = prompt.filter((m) => m.role === "user" || m.role === "assistant");
  let lastUser = nonSystem.length - 1;
  while (lastUser >= 0 && nonSystem[lastUser].role !== "user")
    lastUser--;
  const kept = nonSystem.slice(0, Math.max(lastUser, 0));
  const entries = [];
  let size = 0;
  for (let i = kept.length - 1;i >= 0; i--) {
    const text = messageText(kept[i]);
    if (!text)
      continue;
    const entry = `${kept[i].role === "user" ? "User" : "Assistant"}:
${text}`;
    if (size + entry.length > MAX_HANDOFF_CHARS)
      break;
    entries.unshift(entry);
    size += entry.length;
  }
  if (entries.length === 0)
    return;
  return [
    "<earlier_conversation>",
    "Messages in this conversation were rewound or edited, so it continues in a new session. This is the conversation so far; continue from it. Files may differ from what it describes.",
    "",
    entries.join(`

`),
    "</earlier_conversation>"
  ].join(`
`);
}

// src/history-sanitizer.ts
function antigravityEntry(record) {
  if (!record || typeof record !== "object")
    return;
  for (const [key, value] of Object.entries(record)) {
    if (isAntigravityProvider(key))
      return value;
  }
  return;
}
var API_ERROR_ABORT_PATTERN = /API error \(attempt \d+\)|RESOURCE_EXHAUSTED|Individual quota reached|\((?:ACP )?code (?:429|403)\)|PERMISSION_DENIED/i;
function isApiErrorReply(text) {
  return /^\s*(?:⚠|API error \(attempt \d+\))/.test(text) && (API_ERROR_ABORT_PATTERN.test(text) || /usage limit reached/i.test(text));
}
function truncateText(text, maxLen = 6000) {
  if (text.length <= maxLen)
    return text;
  return `${text.slice(0, maxLen)}
... [truncated ${text.length - maxLen} chars]`;
}
function stringifyCompact(value, maxLen = 2000) {
  if (typeof value === "string")
    return truncateText(value, maxLen);
  try {
    return truncateText(JSON.stringify(value), maxLen);
  } catch {
    return truncateText(String(value), maxLen);
  }
}
function summarizeToolResultValue(result) {
  if (!result || typeof result !== "object")
    return stringifyCompact(result);
  if (result.type === "content" && Array.isArray(result.value)) {
    return result.value.map((item) => item?.type === "text" ? String(item.text ?? "") : `[file ${item?.mime ?? ""} ${item?.name ?? ""}]`).join(`
`);
  }
  if ("value" in result)
    return stringifyCompact(result.value, 6000);
  return stringifyCompact(result, 6000);
}
function sanitizeForNonAcpModel(messages) {
  for (let i = 0;i < messages.length; i++) {
    const msg = messages[i];
    if (!msg || !Array.isArray(msg.content))
      continue;
    let changed = false;
    const nextContent = [];
    for (const part of msg.content) {
      if (!part || typeof part !== "object") {
        nextContent.push(part);
        continue;
      }
      if (part.type === "compaction") {
        changed = true;
        nextContent.push({
          type: "text",
          text: part.text ? `[Prior conversation summary]
${String(part.text)}` : "[Prior conversation checkpoint]"
        });
        continue;
      }
      if (part.type === "effort") {
        changed = true;
        continue;
      }
      if (msg.role === "assistant") {
        const isAcpHosted = (part.type === "tool-call" || part.type === "tool-result") && part.providerExecuted === true && (Boolean(antigravityEntry(part.providerMetadata)) || isAcpToolName(part.name));
        if (isAcpHosted) {
          changed = true;
          if (part.type === "tool-call") {
            nextContent.push({
              type: "text",
              text: `[Antigravity tool call \`${part.name}\`: ${stringifyCompact(part.input, 1200)}]`
            });
          } else {
            nextContent.push({
              type: "text",
              text: `[Antigravity tool \`${part.name}\` result: ${summarizeToolResultValue(part.result)}]`
            });
          }
          continue;
        }
      }
      nextContent.push(part);
    }
    if (changed) {
      const merged = mergeAdjacentTextParts(nextContent);
      messages[i] = merged.length > 0 ? { ...msg, content: merged } : {
        ...msg,
        content: [{
          type: "text",
          text: msg.role === "assistant" ? "[Antigravity turn completed]" : "[Checkpoint]"
        }]
      };
    }
  }
}
function sanitizeForAcpModel(messages, providerID) {
  const accountId = accountIdOfProvider(providerID);
  for (let i = 0;i < messages.length; i++) {
    const msg = messages[i];
    if (!msg || !Array.isArray(msg.content))
      continue;
    if (providerID && accountId && msg.role === "assistant") {
      for (const holder of [msg, ...msg.content]) {
        for (const field of ["providerMetadata", "providerOptions"]) {
          const record = holder?.[field];
          if (!record || typeof record !== "object" || record[providerID] !== undefined)
            continue;
          const sameAccount = Object.keys(record).find((key) => accountIdOfProvider(key) === accountId);
          if (sameAccount) {
            holder[field] = { ...record, [providerID]: record[sameAccount] };
            continue;
          }
          const localKey = Object.keys(record).find((key) => isAntigravityProvider(key) && record[key]?.localStatus === true && record[key]?.acp !== true);
          if (localKey)
            holder[field] = { ...record, [providerID]: { localStatus: true } };
        }
      }
    }
    let changed = false;
    const nextContent = [];
    for (const part of msg.content) {
      if (!part || typeof part !== "object") {
        nextContent.push(part);
        continue;
      }
      if (part.type === "compaction") {
        changed = true;
        nextContent.push({
          type: "text",
          text: part.text ? `[Prior conversation summary]
${String(part.text)}` : "[Prior conversation checkpoint]"
        });
        continue;
      }
      if (part.type === "effort") {
        changed = true;
        continue;
      }
      if (part.type === "media" && part.media?.source?.type === "ref") {
        changed = true;
        nextContent.push({
          type: "text",
          text: `[Provider media ref ${String(part.media.source.provider ?? "")}:${String(part.media.source.id ?? "")}]`
        });
        continue;
      }
      nextContent.push(part);
    }
    if (changed) {
      const merged = mergeAdjacentTextParts(nextContent);
      messages[i] = msg.role === "assistant" && merged.length === 0 ? { ...msg, content: [{ type: "text", text: "[Prior assistant step]" }] } : { ...msg, content: merged };
    }
  }
}
function mergeAdjacentTextParts(parts) {
  const out = [];
  for (const part of parts) {
    const prev = out[out.length - 1];
    if (part?.type === "text" && prev?.type === "text" && !part.providerMetadata && !prev.providerMetadata) {
      out[out.length - 1] = {
        ...prev,
        text: `${prev.text}
${part.text}`
      };
    } else {
      out.push(part);
    }
  }
  return out;
}
function extractToolResultsFromPrompt(prompt, expectedCallIds, toolName = "question") {
  const results = new Map;
  for (let i = prompt.length - 1;i >= 0; i--) {
    const msg = prompt[i];
    if (msg.role === "user")
      break;
    if (msg.role !== "tool" && msg.role !== "assistant")
      continue;
    for (const part of msg.content) {
      if (part.type !== "tool-result" || part.toolName !== toolName)
        continue;
      if (!expectedCallIds.has(part.toolCallId) || results.has(part.toolCallId))
        continue;
      results.set(part.toolCallId, formatToolResultOutput(part.output));
    }
    if (results.size >= expectedCallIds.size)
      break;
  }
  return results;
}
function formatToolResultOutput(output) {
  switch (output.type) {
    case "text":
      return { text: output.value, isError: false };
    case "json":
      return { text: JSON.stringify(output.value), isError: false };
    case "error-text":
      return { text: output.value, isError: true };
    case "error-json":
      return { text: JSON.stringify(output.value), isError: true };
    case "execution-denied":
      return {
        text: output.reason ? `Tool execution denied: ${output.reason}` : "Tool execution denied",
        isError: true
      };
    case "content": {
      const text = output.value.map((c) => {
        if (c.type === "text")
          return c.text;
        if (c.type === "file-data" || c.type === "image-data") {
          const fname = "filename" in c ? c.filename : undefined;
          return `[Attachment ${c.mediaType}${fname ? `: ${fname}` : ""}]`;
        }
        if (c.type === "file-url" || c.type === "image-url") {
          return `[Attachment URL: ${c.url}]`;
        }
        return "[Attachment]";
      }).join(`
`);
      return { text, isError: false };
    }
    default:
      return { text: stringifyCompact(output), isError: false };
  }
}
function hasAcpMarker(msg, providerID) {
  if (msg.role !== "assistant")
    return false;
  let found = false;
  for (const holder of [msg, ...msg.content]) {
    for (const record of [holder?.providerOptions, holder?.providerMetadata]) {
      if (!record || typeof record !== "object")
        continue;
      for (const key of Object.keys(record)) {
        if (!isAntigravityProvider(key) || record[key]?.localStatus === true)
          continue;
        if (providerID && accountIdOfProvider(key) !== accountIdOfProvider(providerID))
          return false;
        if (record[key]?.acp === true)
          found = true;
      }
    }
  }
  return found;
}
function fileDataToBase64(data) {
  if (data instanceof Uint8Array) {
    return Buffer.from(data).toString("base64");
  }
  if (typeof data === "string") {
    if (data.startsWith("data:")) {
      const match = /^data:[^,]*;base64,(.*)$/s.exec(data);
      if (!match)
        return;
      const payload = match[1];
      if (!payload || payload.length === 0)
        return;
      if (/\s/.test(payload))
        return;
      if (payload.length % 4 !== 0)
        return;
      if (!/^[A-Za-z0-9+/]*={0,2}$/.test(payload))
        return;
      return payload;
    }
    if (isInlineBase64(data))
      return data;
    return;
  }
  return;
}
var KNOWN_PATH_PREFIXES = [
  "/tmp/",
  "/var/",
  "/home/",
  "/Users/",
  "/etc/",
  "/usr/",
  "/opt/",
  "./",
  "../",
  "~/"
];
function isInlineBase64(data) {
  if (data.length < 32 || data.length % 4 !== 0)
    return false;
  if (/\s/.test(data))
    return false;
  if (data.includes("://"))
    return false;
  if (/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(data))
    return false;
  if (data.includes("\\"))
    return false;
  for (const prefix of KNOWN_PATH_PREFIXES) {
    if (data.startsWith(prefix))
      return false;
  }
  if (data.startsWith("/") && !data.startsWith("/9j/")) {
    const rest = data.slice(1);
    if (rest.includes("/")) {
      const segments = data.split("/").filter(Boolean);
      if (segments.length >= 2 && segments.every((seg) => /^[A-Za-z0-9_.\-]+$/.test(seg)) && !/[+=]/.test(data)) {
        return false;
      }
    }
  }
  return /^[A-Za-z0-9+/]*={0,2}$/.test(data);
}
var ACP_IMAGE_MIME_TYPES = new Set(["image/bmp", "image/jpeg", "image/png", "image/webp"]);
var TEXT_MIME_TYPES = new Set([
  "application/json",
  "application/ld+json",
  "application/javascript",
  "application/typescript",
  "application/xml",
  "application/yaml",
  "application/x-yaml",
  "application/x-sh"
]);
var MAX_TEXT_ATTACHMENT_BYTES = 1024 * 1024;
var MAX_TOTAL_ATTACHMENT_BYTES = 50 * 1024 * 1024;
function fileDataToBytes(data) {
  if (data instanceof Uint8Array)
    return data;
  const b64 = fileDataToBase64(data);
  return b64 === undefined ? undefined : Buffer.from(b64, "base64");
}
function decodeTextAttachment(bytes) {
  const encoding = bytes[0] === 255 && bytes[1] === 254 ? "utf-16le" : bytes[0] === 254 && bytes[1] === 255 ? "utf-16be" : "utf-8";
  try {
    const text = new TextDecoder(encoding, { fatal: true }).decode(bytes);
    return text.includes("\x00") ? undefined : text;
  } catch {
    return;
  }
}
function attachmentName(filename) {
  const base = (filename ?? "").split(/[\\/]/).pop()?.trim();
  return base && base.length > 0 ? base : "attachment";
}
function latestUserTurn(prompt) {
  const latest = prompt.findLast((m) => m.role !== "system");
  if (latest?.role !== "user")
    return;
  const parts = latest.content.filter((part) => part.type === "file" || part.type === "text" && part.text.trim() && !isCompactionText(part.text) && !part.text.trimStart().startsWith("The server restarted while you were working."));
  return parts.length ? parts : undefined;
}
function buildThinAcpPromptBlocks(prompt, options = {}) {
  const blocks = [];
  let totalBytes = 0;
  for (const part of latestUserTurn(prompt) ?? []) {
    if (part.type === "text") {
      blocks.push({ type: "text", text: part.text });
    } else if (part.type === "file") {
      const block = attachmentBlock(part, options, totalBytes);
      totalBytes += block.bytes;
      blocks.push(block.block);
    }
  }
  return blocks;
}
function attachmentBlock(part, options, totalBytes) {
  const name = attachmentName(part.filename);
  const mediaType = part.mediaType.split(";", 1)[0]?.trim().toLowerCase() ?? "";
  const placeholder = (reason) => ({
    block: {
      type: "text",
      text: `[Attached file: ${name} (${mediaType || "unknown type"})${reason ? `: ${reason}` : ""}]`
    },
    bytes: 0
  });
  const isImage = ACP_IMAGE_MIME_TYPES.has(mediaType);
  const isPdf = mediaType === "application/pdf";
  const isText = mediaType.startsWith("text/") || TEXT_MIME_TYPES.has(mediaType);
  if (!isImage && !isPdf && !isText) {
    return placeholder(mediaType.startsWith("audio/") ? "Antigravity does not accept audio" : undefined);
  }
  const bytes = fileDataToBytes(part.data);
  if (!bytes)
    return placeholder();
  if (totalBytes + bytes.length > MAX_TOTAL_ATTACHMENT_BYTES) {
    return placeholder("attachments exceed 50 MiB for this message");
  }
  if (isImage) {
    return {
      block: { type: "image", data: Buffer.from(bytes).toString("base64"), mimeType: mediaType },
      bytes: bytes.length
    };
  }
  if (isText) {
    if (bytes.length > MAX_TEXT_ATTACHMENT_BYTES)
      return placeholder("larger than 1 MiB");
    const text = decodeTextAttachment(bytes);
    if (text === undefined)
      return placeholder("not a text file");
    return {
      block: {
        type: "resource",
        resource: { uri: `attachment:///${encodeURIComponent(name)}`, mimeType: mediaType, text }
      },
      bytes: bytes.length
    };
  }
  let uri;
  try {
    uri = options.storeAttachment?.({ bytes, filename: name, mediaType });
  } catch {
    uri = undefined;
  }
  if (!uri)
    return placeholder("could not be stored for Antigravity");
  return {
    block: { type: "resource_link", uri, name, mimeType: mediaType },
    bytes: bytes.length
  };
}
var SANITIZER_PLACEHOLDER = /^\[(Prior conversation summary\]\n|Prior conversation checkpoint\]$|Prior assistant step\]$)/;
function isSanitizerPlaceholder(msg) {
  const parts = msg.content;
  return parts.length > 0 && parts.every((p) => p?.type === "text" && typeof p.text === "string" && SANITIZER_PLACEHOLDER.test(p.text));
}
function returningFromOtherProvider(prompt, providerID) {
  const last = prompt.findLast((m) => m.role === "assistant" && m.content.length > 0 && !isLocalStatusMessage(m) && !isSanitizerPlaceholder(m));
  return !!last && !hasAcpMarker(last, providerID);
}
function hasNonAcpAssistantHistory(prompt, providerID) {
  for (const msg of prompt) {
    if (msg.role !== "assistant" || !Array.isArray(msg.content))
      continue;
    if (msg.content.length === 0)
      continue;
    if (isLocalStatusMessage(msg))
      continue;
    if (isSanitizerPlaceholder(msg))
      continue;
    if (!hasAcpMarker(msg, providerID))
      return true;
  }
  return false;
}
function isLocalStatusMessage(msg) {
  const check = (holder) => {
    if (!holder || typeof holder !== "object")
      return false;
    const meta = antigravityEntry(holder.providerMetadata) ?? antigravityEntry(holder.providerOptions);
    return !!meta && typeof meta === "object" && meta.localStatus === true;
  };
  const isHandoffQuestionCall = (part) => part?.type === "tool-call" && (part.toolName ?? part.name) === "question" && typeof (part.toolCallId ?? part.id) === "string" && String(part.toolCallId ?? part.id).startsWith("handoff_");
  if (msg.role !== "assistant")
    return false;
  if (check(msg))
    return true;
  if (msg.content.length === 0)
    return false;
  let sawLocal = false;
  for (const part of msg.content) {
    if (check(part)) {
      sawLocal = true;
      continue;
    }
    if (isHandoffQuestionCall(part))
      continue;
    return false;
  }
  return sawLocal;
}
function isSyntheticRestartAfterError(prompt) {
  const nonSystem = prompt.filter((m) => m.role !== "system");
  if (nonSystem.length === 0)
    return false;
  const last = nonSystem[nonSystem.length - 1];
  if (last.role !== "user")
    return false;
  const lastText = last.content.filter((p) => p.type === "text" && typeof p.text === "string").map((p) => p.text).join(`
`);
  if (!lastText.includes("The server restarted while you were working."))
    return false;
  for (let i = nonSystem.length - 2;i >= 0; i--) {
    const msg = nonSystem[i];
    if (msg.role !== "assistant")
      continue;
    const assistantText = msg.content.filter((p) => p.type === "text" && typeof p.text === "string").map((p) => p.text).join(`
`);
    return assistantText.includes("Antigravity ACP halted") || API_ERROR_ABORT_PATTERN.test(assistantText);
  }
  return false;
}
// src/rpc.ts
function isAcpSessionID(value) {
  return typeof value === "string" && /^ses[A-Za-z0-9_-]{1,157}$/.test(value);
}
var sessionIdSchema = {
  type: "object",
  properties: {
    sessionID: { type: "string", minLength: 4, maxLength: 160 },
    providerID: { type: "string" }
  },
  required: ["sessionID"],
  additionalProperties: false
};
var stateSchema = {
  type: "object",
  properties: {
    sessionID: { type: "string" },
    mode: { type: "string", enum: ["auto", "accept-edits", "default", "plan"] },
    authMethod: { type: "string" },
    starting: { type: "boolean" },
    acpSessionId: { anyOf: [{ type: "string" }, { type: "null" }] },
    connected: { type: "boolean" },
    busy: { type: "boolean" },
    modelCount: { type: "number" },
    lastError: { anyOf: [{ type: "string" }, { type: "null" }] },
    cooldownUntil: { anyOf: [{ type: "number" }, { type: "null" }] },
    account: { type: "string" }
  },
  required: [
    "sessionID",
    "mode",
    "authMethod",
    "starting",
    "acpSessionId",
    "connected",
    "busy",
    "modelCount",
    "lastError",
    "cooldownUntil",
    "account"
  ],
  additionalProperties: false
};
var AcpRpc = define2({
  id: "antigravity-acp",
  methods: {
    getState: {
      input: sessionIdSchema,
      output: stateSchema
    },
    setMode: {
      input: {
        type: "object",
        properties: {
          sessionID: sessionIdSchema.properties.sessionID,
          providerID: { type: "string" },
          mode: { type: "string", enum: ["auto", "accept-edits", "default", "plan"] }
        },
        required: ["sessionID", "mode"],
        additionalProperties: false
      },
      output: stateSchema
    },
    resetSession: {
      input: sessionIdSchema,
      output: stateSchema
    },
    warmSession: {
      input: {
        type: "object",
        properties: {
          sessionID: { type: "string", maxLength: 160 },
          providerID: { type: "string" }
        },
        additionalProperties: false
      },
      output: stateSchema
    },
    reloadModels: {
      input: {
        type: "object",
        properties: {
          providerID: { type: "string" }
        },
        additionalProperties: false
      },
      output: {
        type: "object",
        properties: {
          modelCount: { type: "number" }
        },
        required: ["modelCount"],
        additionalProperties: false
      }
    }
  },
  events: {}
});

// src/session-bridge.ts
import { randomBytes as randomBytes3 } from "node:crypto";

// src/delegation.ts
import fs3 from "node:fs";
import path3 from "node:path";
import { randomBytes } from "node:crypto";
var internal = /^(invoke_subagent|define_subagent|manage_subagents|send_message)$/;
function internalDelegation(name) {
  return internal.test(name ?? "");
}
function delegationGuard(root = stateDir()) {
  const dir = path3.join(root, "opencode-delegation-v1");
  const config = path3.join(dir, ".agents");
  fs3.mkdirSync(root, { recursive: true, mode: 448 });
  for (const folder of [dir, config]) {
    if (!fs3.existsSync(folder))
      fs3.mkdirSync(folder, { mode: 448, recursive: true });
    if (!fs3.lstatSync(folder).isDirectory())
      throw new Error("Invalid delegation guard directory");
  }
  const denial = JSON.stringify({ decision: "deny", reason: "Use OpenCode delegation only. Never spawn internal agents." });
  const command = process.platform === "win32" ? `echo ${denial}` : `printf '%s\\n' '${denial}'`;
  const policy = JSON.stringify({
    "opencode-delegation": { enabled: true, PreToolUse: [
      { matcher: internal.source, hooks: [{ type: "command", command }] }
    ] }
  });
  const file = path3.join(config, "hooks.json");
  if (!fs3.existsSync(file)) {
    try {
      fs3.writeFileSync(file, policy, { flag: "wx", mode: 384 });
    } catch (error) {
      if (error.code !== "EEXIST")
        throw error;
    }
  }
  if (!fs3.lstatSync(file).isFile() || fs3.readFileSync(file, "utf8") !== policy) {
    throw new Error("Invalid OpenCode delegation guard");
  }
  return dir;
}
var noInternalAgents = "Never use Antigravity subagents, swarm, or shell commands to launch agents.";

class Delegation {
  prefix = `OC_DELEGATE_${randomBytes(16).toString("hex")}:`;
  buffer = "";
  prose = false;
  instruction() {
    return `${noInternalAgents} Delegate only through OpenCode when authorized. To delegate, end this turn with a separate plain assistant message starting exactly with ${this.prefix} followed immediately by a JSON array of 1-3 objects, no markdown or other text. Each object: {"agent":"general","description":"short task title","prompt":"full assignment"}. Use agent general or explore. Optional model is an exact OpenCode provider/model#variant ID; never invent IDs. Optional sessionID resumes your own child. Respect lower concurrency limits. OpenCode will return launch receipts, then deliver background results automatically. Never report success until results arrive. If delegation is denied, do not retry internally.`;
  }
  consume(text) {
    if (this.prose)
      return text;
    this.buffer += text;
    const candidate = this.buffer.trimStart();
    if (this.buffer.length <= 65536 && (this.prefix.startsWith(candidate) || candidate.startsWith(this.prefix)))
      return "";
    this.prose = true;
    return this.drain();
  }
  drain() {
    const text = this.buffer;
    this.buffer = "";
    return text;
  }
  reset() {
    this.buffer = "";
    this.prose = false;
  }
  requests() {
    const text = this.buffer.trimStart();
    if (!text.startsWith(this.prefix))
      return;
    let calls;
    try {
      calls = JSON.parse(text.slice(this.prefix.length));
    } catch {
      return [];
    }
    if (!Array.isArray(calls) || !calls.length || calls.length > 3)
      return [];
    for (const call of calls) {
      if (!call || typeof call !== "object" || Array.isArray(call))
        return [];
      if (Object.keys(call).some((k) => !["agent", "description", "prompt", "model", "sessionID"].includes(k)))
        return [];
      if (call.agent !== "general" && call.agent !== "explore")
        return [];
      if (typeof call.prompt !== "string" || !call.prompt.trim() || call.prompt.length > 32000)
        return [];
      if (typeof call.description !== "string" || !call.description.trim() || call.description.length > 200)
        return [];
      if ("model" in call && (typeof call.model !== "string" || !/^[\w.-]+\/[\w./:-]+(?:#[\w.-]+)?$/.test(call.model)))
        return [];
      if ("sessionID" in call && (typeof call.sessionID !== "string" || !/^ses_[\w-]{1,156}$/.test(call.sessionID)))
        return [];
    }
    return calls;
  }
}

// src/session-bridge.ts
import fs4 from "node:fs";
import path4 from "node:path";
import { pathToFileURL } from "node:url";

// src/handoff.ts
import { randomBytes as randomBytes2 } from "node:crypto";
var HANDOFF_TTL_MS = 600000;
var HANDOFF_CODE_RE = /^handoff\s+([a-f0-9]{12})(?=$|\s|:)/i;
var HANDOFF_COMMAND_RE = /^handoff\s+([a-f0-9]{12})(?::([\s\S]*))?$/i;
var clean = (text) => text.replace(/\r\n?/g, `
`).replace(/[\p{Cc}\p{Cf}]/gu, (c) => c === `
` ? c : " ");
function stripInjectedSystemText(text) {
  let out = text;
  while (/^\s*<system-(?:update|reminder)\b[^>]*>/i.test(out)) {
    const close = /<\/system-(?:update|reminder)>\s*/i.exec(out);
    if (!close)
      return "";
    out = out.slice(close.index + close[0].length);
  }
  while (/<\/system-(?:update|reminder)>\s*$/i.test(out)) {
    const openIdx = out.search(/<system-(?:update|reminder)\b[^>]*>(?![\s\S]*<system-(?:update|reminder)\b)/i);
    if (openIdx < 0)
      break;
    out = out.slice(0, openIdx);
  }
  return out.trim();
}
function isSyntheticUserMessage(msg) {
  if (msg.role !== "user" || !Array.isArray(msg.content) || msg.content.length === 0)
    return false;
  return msg.content.every((p) => p.type === "text" && (!p.text.trim() || !stripInjectedSystemText(p.text)));
}
function extractLatestUserText(prompt) {
  const parts = latestUserTurn(prompt);
  if (!parts || parts.some((p) => p.type !== "text"))
    return;
  const texts = parts.map((p) => p.type === "text" ? stripInjectedSystemText(p.text) : "").filter(Boolean);
  const joined = texts.join(`
`).trim();
  return joined || undefined;
}
function truncateText2(text, max) {
  if (text.length <= max)
    return text;
  let cut = max - 1;
  const code = text.charCodeAt(cut - 1);
  if (code >= 55296 && code <= 56319)
    cut--;
  return text.slice(0, cut) + "…";
}
var SKIP_USER_EXCERPT = /^(?:handoff\s+[a-f0-9]{12}\b|cancel$|The server restarted while you were working\.)/i;
var SKIP_ASSISTANT_EXCERPT = /^(?:Review before sending to |Enter your new summary using the custom answer field\.|Antigravity request cancelled\.|Handoff (?:cancelled|review expired)\b|No handoff was sent\.|Replacement summary must |Send a new message to continue\.|Antigravity ACP |The server restarted|\[Prior assistant step\])/i;
function draftReview(prompt) {
  const request = extractLatestUserText(prompt);
  if (!request || request.length > 4000 || HANDOFF_CODE_RE.test(request))
    return;
  const lastUserIdx = prompt.findLastIndex((m) => m.role === "user");
  const previous = prompt.slice(0, Math.max(lastUserIdx, 0));
  const excerpt = (role, fromIndex) => {
    for (let i = fromIndex;i >= 0; i--) {
      const m = previous[i];
      if (m.role !== role || isLocalStatusMessage(m))
        continue;
      const text = m.content.flatMap((p) => {
        if (p.type !== "text" || isCompactionText(p.text))
          return [];
        const stripped = role === "user" ? stripInjectedSystemText(p.text) : p.text.trim();
        return stripped ? [stripped] : [];
      }).join(" ").trim();
      const skip = role === "user" ? SKIP_USER_EXCERPT : SKIP_ASSISTANT_EXCERPT;
      if (!text || skip.test(text))
        continue;
      return { text: truncateText2(text, 450), index: i };
    }
  };
  const progress = excerpt("assistant", previous.length - 1);
  const goal = excerpt("user", progress ? progress.index - 1 : previous.length - 1);
  const text = [
    goal && `Prior request: ${goal.text}`,
    progress && `Prior reply (context only): ${progress.text}`,
    `Next request: ${request}`
  ].filter(Boolean).join(`

`);
  return { code: randomBytes2(6).toString("hex"), text: clean(text), request: clean(request), expires: Date.now() + HANDOFF_TTL_MS };
}
var SEND = "Continue with summary";
var EDIT = "Edit summary";
var SKIP = "Continue without summary";
var CANCEL = "Cancel";
function askReview(review, provider, model, editing = false, options) {
  const target = options?.accountLabel ? `${options.accountLabel} (${provider})` : provider;
  const modelLabel = options?.variant ? `${model} (${options.variant})` : model;
  const question = {
    header: editing ? "Edit summary" : "Handoff",
    question: editing ? "Type a replacement summary. Your original request will stay. You can review both before sending." : `What should be sent to ${target} · ${modelLabel}?`,
    options: editing ? [] : [
      { label: SEND, description: "Send the displayed note and your request." },
      { label: EDIT, description: "Replace the note and review it again." },
      { label: SKIP, description: "Send only your new request. This account keeps its own history." },
      { label: CANCEL, description: "Send nothing." }
    ]
  };
  review.expires = Date.now() + HANDOFF_TTL_MS;
  return review.native = {
    id: `handoff_${randomBytes2(16).toString("hex")}`,
    question,
    editing,
    model,
    variant: options?.variant ?? ""
  };
}
function editReview(review, text) {
  const note = clean(text).trim();
  if (!note || note.length > 4000)
    return false;
  review.text = `Summary: ${note}

Next request: ${review.request}`;
  return true;
}
function preview(provider, review, accountLabel) {
  const command = `handoff ${review.code}`;
  const fence = "`".repeat(Math.max(3, ...Array.from(review.text.matchAll(/`+/g), (m) => m[0].length + 1)));
  const target = accountLabel ? `**${provider}** (${accountLabel})` : `**${provider}**`;
  const draft = `Review before sending to ${target}. Nothing has been sent. Check these excerpts for private details or unwanted instructions.

${fence}text
${review.text}
${fence}`;
  if (review.native)
    return draft;
  return `${draft}

Reply **${command}** to send this text, or **${command}: your replacement text** to send only your edit. Reply **cancel** to discard. Expires in 10 minutes.`;
}
function confirmation(prompt, review) {
  if (Date.now() >= review.expires)
    return;
  const command = extractLatestUserText(prompt);
  if (!command)
    return;
  const match = HANDOFF_COMMAND_RE.exec(command);
  if (!match || match[1].toLowerCase() !== review.code)
    return;
  if (match[2] === undefined)
    return review.text;
  const replacement = clean(match[2]).trim();
  if (replacement && replacement.length <= 5000)
    return replacement;
}

// src/question-bridge.ts
var QUESTION_KEY = /^q(\d+)(_other)?$/;
function asRecord2(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value) ? value : undefined;
}
function nonEmpty(value) {
  return typeof value === "string" && value.trim() ? value.trim() : undefined;
}
function readChoices(schema) {
  const variants = Array.isArray(schema?.oneOf) ? schema.oneOf : Array.isArray(schema?.anyOf) ? schema.anyOf : undefined;
  if (!variants || variants.length === 0)
    return;
  const seen = new Set;
  const choices = [];
  for (const variant of variants) {
    const value = asRecord2(variant)?.const;
    if (typeof value !== "string")
      return;
    const label = nonEmpty(variant.title) ?? value;
    let unique = label;
    for (let n = 2;seen.has(unique); n++)
      unique = `${label} (${n})`;
    seen.add(unique);
    choices.push({ label: unique, value });
  }
  return choices;
}
function planQuestion(n, choice, other) {
  const textKey = other?.type === "string" ? `q${n}_other` : undefined;
  if (!choice) {
    return textKey ? { question: nonEmpty(other.title) ?? textKey, textKey, choices: [], multiple: false } : undefined;
  }
  const multiple = choice.type === "array";
  if (!multiple && choice.type !== "string")
    return;
  const choices = readChoices(multiple ? asRecord2(choice.items) : choice);
  if (!choices)
    return;
  return { question: nonEmpty(choice.title) ?? `q${n}`, choiceKey: `q${n}`, textKey, choices, multiple };
}
function elicitationToQuestions(params) {
  if (params.mode !== undefined && params.mode !== "form")
    return;
  const properties = asRecord2(asRecord2(params.requestedSchema)?.properties);
  if (!properties)
    return;
  const fields = new Map;
  for (const [key, value] of Object.entries(properties)) {
    const match = QUESTION_KEY.exec(key);
    const field = asRecord2(value);
    if (!match || !field)
      continue;
    const entry = fields.get(Number(match[1])) ?? {};
    entry[match[2] ? "other" : "choice"] = field;
    fields.set(Number(match[1]), entry);
  }
  const plans = [];
  for (const [n, { choice, other }] of [...fields].sort(([a], [b]) => a - b)) {
    const plan = planQuestion(n, choice, other);
    if (!plan)
      return;
    plans.push(plan);
  }
  if (plans.length === 0)
    return;
  return {
    questions: plans.map((plan, index) => ({
      header: plans.length > 1 ? `Question ${index + 1}` : "Question",
      question: plan.question,
      options: plan.choices.map((c) => ({ label: c.label, description: "" })),
      ...plan.multiple ? { multiple: true } : {}
    })),
    respond: (answers) => {
      const content = {};
      let answered = false;
      plans.forEach((plan, index) => {
        const values = [];
        const typed = [];
        for (const entry of answers[index] ?? []) {
          const choice = plan.choices.find((c) => c.label === entry);
          if (choice)
            values.push(choice.value);
          else if (entry.trim())
            typed.push(entry);
        }
        if (plan.choiceKey && values.length > 0) {
          content[plan.choiceKey] = plan.multiple ? values : values[0];
          answered = true;
        }
        if (plan.textKey && typed.length > 0) {
          content[plan.textKey] = typed.join(", ");
          answered = true;
        }
      });
      return answered ? content : undefined;
    }
  };
}
function isAcpUserInputRequest(params) {
  return String(params.toolCall?.toolCallId ?? "").startsWith("interaction_");
}
function permissionToQuestion(params) {
  const options = params.options ?? [];
  if (options.length === 0)
    return;
  const seen = new Set;
  const choices = [];
  for (const option of options) {
    const id = option.optionId?.trim();
    if (!id || choices.some((c) => c.value === option.optionId))
      return;
    const label = nonEmpty(option.name) ?? id;
    let unique = label;
    for (let n = 2;seen.has(unique); n++)
      unique = `${label} (${n})`;
    seen.add(unique);
    choices.push({ label: unique, value: option.optionId });
  }
  return {
    question: {
      header: "Question",
      question: nonEmpty(params.toolCall?.title) ?? "Choose an option.",
      options: choices.map((c) => ({ label: c.label, description: "" }))
    },
    respond: (answer) => {
      for (const entry of answer ?? []) {
        const choice = choices.find((c) => c.label === entry);
        if (choice)
          return choice.value;
      }
      return;
    }
  };
}
var ANSWER_PREFIX = "User has answered your questions: ";
var ANSWER_SUFFIX = ". You can now continue with the user's answers in mind.";
var UNANSWERED = "Unanswered";
function dequote(value) {
  return value.replace(/\\"/g, '"').replace(/^"/, "").replace(/"$/, "");
}
function matchHead(body, position, question) {
  const strict = `"${question}"="`;
  if (body.startsWith(strict, position))
    return position + strict.length;
  const marker = body.indexOf('="', position);
  if (marker < 0)
    return;
  if (dequote(body.slice(position, marker + 1)) !== question)
    return;
  return marker + 2;
}
function findSeparator(body, from, nextQuestion) {
  const exact = body.indexOf(`", "${nextQuestion}"="`, from);
  if (exact >= 0)
    return exact;
  let at = body.indexOf('", "', from);
  while (at >= 0) {
    const marker = body.indexOf('="', at + 3);
    if (marker < 0)
      return;
    if (dequote(body.slice(at + 3, marker + 1)) === nextQuestion)
      return at;
    at = body.indexOf('", "', at + 1);
  }
  return;
}
function parseQuestionToolAnswers(text, questions) {
  if (!text.startsWith(ANSWER_PREFIX) || !text.endsWith(ANSWER_SUFFIX))
    return;
  const body = text.slice(ANSWER_PREFIX.length, text.length - ANSWER_SUFFIX.length);
  const answers = [];
  let position = 0;
  for (let i = 0;i < questions.length; i++) {
    const head = matchHead(body, position, questions[i].question);
    if (head === undefined)
      return;
    position = head;
    let raw;
    if (i + 1 < questions.length) {
      const end = findSeparator(body, position, questions[i + 1].question);
      if (end === undefined)
        return;
      raw = body.slice(position, end);
      position = end + 3;
    } else {
      if (!body.endsWith('"') || body.length - 1 < position)
        return;
      raw = body.slice(position, body.length - 1);
    }
    answers.push(splitAnswer(raw, questions[i]));
  }
  return answers;
}
function splitAnswer(raw, question) {
  const labels = new Set(question.options.map((o) => o.label));
  if (labels.has(raw))
    return [raw];
  if (raw === UNANSWERED || !raw)
    return [];
  if (!question.multiple)
    return [raw];
  const tokens = raw.split(", ");
  const result = [];
  let typed = [];
  for (let i = 0;i < tokens.length; ) {
    let matched = 0;
    for (let j = tokens.length;j > i; j--) {
      if (labels.has(tokens.slice(i, j).join(", "))) {
        matched = j - i;
        break;
      }
    }
    if (matched === 0) {
      typed.push(tokens[i++]);
      continue;
    }
    if (typed.length > 0)
      result.push(typed.join(", "));
    typed = [];
    result.push(tokens.slice(i, i + matched).join(", "));
    i += matched;
  }
  if (typed.length > 0)
    result.push(typed.join(", "));
  return result;
}

// src/session-bridge.ts
var OPENCODE_QUESTION_TOOL = "question";
var ACP_MODES = new Set(["auto", "accept-edits", "default", "plan"]);

class PluginDisposedError extends Error {
  constructor() {
    super("Antigravity ACP plugin instance was disposed");
    this.name = "PluginDisposedError";
  }
}

class StaleAcpStartError extends Error {
  constructor() {
    super("ACP session start superseded by a reset; retrying");
    this.name = "StaleAcpStartError";
  }
}
var FOREIGN_HISTORY_MESSAGE = "No handoff was sent. Send a short text request without attachments to review a new handoff.";
var ANTIGRAVITY_WARNING_METADATA_KEY = "antigravityWarning";
var SECURITY_WARNING_META_KEY = "agy.security.warning";
var WARNING_TEXT_LIMIT = 512;
function antigravitySecurityWarning(option) {
  const meta = option._meta;
  if (!meta || typeof meta !== "object")
    return;
  const raw = meta[SECURITY_WARNING_META_KEY];
  if (!raw || typeof raw !== "object")
    return;
  const { title, message } = raw;
  const text = (typeof message === "string" ? message.trim() : "") || (typeof title === "string" ? title.trim() : "");
  if (!text)
    return;
  return text.length > WARNING_TEXT_LIMIT ? `${text.slice(0, WARNING_TEXT_LIMIT - 3)}...` : text;
}
var REWIND_NOTICE = `Messages in this session were rewound or edited, so Antigravity started a new session and was given the conversation that was kept.

`;
var RESUME_LOST_NOTICE = `Antigravity could not resume the earlier conversation in this session, so it started a new one and doesn't see the earlier messages. Start a new session to keep the conversation in one place.

`;
var DEFAULT_TITLE = /^(New session|Child session) - \d{4}-\d{2}-\d{2}T[\d:.]+Z$/;
function isSessionGone(err) {
  return /\(ACP code -(?:32002|32601)\)|failed to read session/i.test(String(err));
}
function trackPrompt(s, pending) {
  const settled = () => {
    if (s.settlingPrompt === tracked)
      s.settlingPrompt = undefined;
  };
  const tracked = pending.then(settled, settled);
  s.settlingPrompt = tracked;
}
function defaultAttachmentsDir(accountId = MAIN_ACCOUNT_ID) {
  const name = accountId === MAIN_ACCOUNT_ID ? "attachments" : `attachments-${accountId}`;
  return path4.join(stateDir(), name);
}
function sessionAttachmentsDir(root, sessionID) {
  if (!/^[a-zA-Z0-9_-]{1,160}$/.test(sessionID) || /^(con|prn|aux|nul|com[1-9]|lpt[1-9])$/i.test(sessionID)) {
    throw new Error("Invalid attachment session ID");
  }
  const existing = fs4.lstatSync(root, { throwIfNoEntry: false });
  if (existing && !existing.isDirectory())
    throw new Error("Invalid attachment root");
  return path4.join(root, sessionID);
}
function storageKeys(accountId) {
  const scope = accountId === MAIN_ACCOUNT_ID ? "antigravity-acp" : `antigravity-acp:account:${accountId}`;
  return {
    session: `${scope}:session:`,
    turns: `${scope}:turns:`,
    cooldown: `${scope}:cooldown`,
    catalog: `${scope}:model-catalog:v2`
  };
}
async function removeStoredConversation(ctx, keys, sessionID) {
  for (const prefix of [keys.session, keys.turns]) {
    try {
      await runPromise2(ctx.storage.remove(`${prefix}${sessionID}`));
    } catch {}
  }
}
async function removeSessionAttachments(root, sessionID) {
  try {
    await fs4.promises.rm(sessionAttachmentsDir(root, sessionID), { recursive: true, force: true });
  } catch {}
}
async function deleteSessionData(ctx, sessionID, accountIds, bridges) {
  await Promise.all(accountIds.map(async (id) => {
    const bridge = bridges.get(accountProviderID(id));
    if (bridge)
      return bridge.deleteSession(sessionID);
    await removeStoredConversation(ctx, storageKeys(id), sessionID);
    await removeSessionAttachments(defaultAttachmentsDir(id), sessionID);
  }));
  await runPromise2(ctx.storage.remove(`antigravity-acp:owner:${sessionID}`));
  await runPromise2(ctx.storage.remove(`antigravity-acp:mixed:${sessionID}`));
}
var MODEL_CATALOG_TTL_MS = 6 * 60 * 60 * 1000;
var MAX_IDLE_WARMED_SESSIONS = 2;
var IDLE_PROCESS_TIMEOUT_MS = 5 * 60 * 1000;
var IDLE_SWEEP_INTERVAL_MS = 60 * 1000;
var COOLDOWN_BUCKETS = ["global", "claude-gpt", "gemini", "other"];
var SETTLING_PROMPT_TIMEOUT_MS = 2000;
var COMPACT_TIMEOUT_MS = 5 * 60000;
function quotaBucketForModel(modelID) {
  const id = (modelID ?? "").toLowerCase();
  if (id.includes("claude") || id.includes("gpt"))
    return "claude-gpt";
  if (id.includes("gemini") || id.includes("orchestrator"))
    return "gemini";
  return "other";
}
function isGlobalBreakerError(message) {
  return /\((?:ACP )?code 403\)|PERMISSION_DENIED/i.test(message);
}
var ownerClaims = new Map;
var catalogs = new Map;
var discoveries = new Map;
function isValidCatalog(raw) {
  if (!Array.isArray(raw) || raw.length === 0)
    return false;
  return raw.every((item) => item && typeof item === "object" && typeof item.id === "string" && typeof item.name === "string" && typeof item.defaultAcpModelId === "string" && Array.isArray(item.variants));
}
function normalizeCatalog(models) {
  return models.map((m) => ({
    ...m,
    family: m.family || m.id
  }));
}
function catalogSignature(models) {
  return JSON.stringify(models.map((m) => [m.id, m.name, m.family, m.defaultAcpModelId, m.variants]));
}
var ACP_CONTEXT_WINDOW = 1048576;
function buildUsage(raw, activeContextUsed) {
  const usage = buildTurnUsage(raw, activeContextUsed);
  const input = usage.inputTokens.total;
  if (input === undefined)
    return usage;
  const output = usage.outputTokens.total ?? 0;
  const used = typeof activeContextUsed === "number" && Number.isFinite(activeContextUsed) && activeContextUsed > 0 ? activeContextUsed : undefined;
  if (used === undefined) {
    if (input + output <= ACP_CONTEXT_WINDOW)
      return usage;
    return { ...usage, inputTokens: { total: undefined, noCache: undefined, cacheRead: undefined, cacheWrite: undefined } };
  }
  const contextInput = Math.max(0, used - output);
  if (input <= contextInput)
    return usage;
  const cacheRead = Math.min(usage.inputTokens.cacheRead ?? 0, contextInput);
  const cacheWrite = Math.min(usage.inputTokens.cacheWrite ?? 0, contextInput - cacheRead);
  return {
    ...usage,
    inputTokens: {
      total: contextInput,
      noCache: contextInput - cacheRead - cacheWrite,
      cacheRead: usage.inputTokens.cacheRead === undefined ? undefined : cacheRead,
      cacheWrite: usage.inputTokens.cacheWrite === undefined ? undefined : cacheWrite
    }
  };
}
function buildTurnUsage(raw, activeContextUsed) {
  const r = raw;
  const asNum = (v) => typeof v === "number" && Number.isFinite(v) ? v : undefined;
  const rawInput = asNum(r?.inputTokens) ?? asNum(r?.input_tokens);
  const rawOutput = asNum(r?.outputTokens) ?? asNum(r?.output_tokens);
  const rawTotal = asNum(r?.totalTokens) ?? asNum(r?.total_tokens);
  const rawCacheRead = asNum(r?.cachedReadTokens) ?? asNum(r?.cached_read_tokens);
  const rawCacheWrite = asNum(r?.cachedWriteTokens) ?? asNum(r?.cached_write_tokens);
  const reasoning = asNum(r?.thoughtTokens) ?? asNum(r?.thought_tokens);
  const derivedInputFromTotal = rawTotal !== undefined && rawOutput !== undefined ? Math.max(0, rawTotal - rawOutput) : undefined;
  const fallbackContext = typeof activeContextUsed === "number" && Number.isFinite(activeContextUsed) && activeContextUsed > 0 ? activeContextUsed : undefined;
  const cachedSum = (rawCacheRead ?? 0) + (rawCacheWrite ?? 0);
  if (rawInput !== undefined && rawOutput !== undefined && rawTotal !== undefined && cachedSum > 0 && rawTotal === rawInput + cachedSum + rawOutput) {
    return {
      inputTokens: {
        total: rawInput + cachedSum,
        noCache: rawInput,
        cacheRead: rawCacheRead,
        cacheWrite: rawCacheWrite
      },
      outputTokens: {
        total: rawOutput,
        text: Math.max(0, rawOutput - (reasoning ?? 0)),
        reasoning
      }
    };
  }
  const inputTotal = rawInput ?? derivedInputFromTotal ?? fallbackContext;
  const cacheRead = rawCacheRead !== undefined && inputTotal !== undefined ? Math.min(rawCacheRead, inputTotal) : rawCacheRead;
  const cacheWrite = rawCacheWrite !== undefined && inputTotal !== undefined ? Math.min(rawCacheWrite, Math.max(0, inputTotal - (cacheRead ?? 0))) : rawCacheWrite;
  const outputTotal = rawOutput;
  const noCache = inputTotal !== undefined ? Math.max(0, inputTotal - (cacheRead ?? 0) - (cacheWrite ?? 0)) : undefined;
  const text = outputTotal !== undefined ? Math.max(0, outputTotal - (reasoning ?? 0)) : undefined;
  return {
    inputTokens: {
      total: inputTotal,
      noCache,
      cacheRead,
      cacheWrite
    },
    outputTokens: {
      total: outputTotal,
      text,
      reasoning
    }
  };
}
var MAIN_BRIDGE_ACCOUNT = { id: MAIN_ACCOUNT_ID, name: "Main" };

class SessionBridgeManager {
  ctx;
  defaultCwd;
  auth;
  account;
  providerID;
  keys;
  accountIds;
  acpMarker;
  sessions = new Map;
  catalog;
  onCatalogChanged;
  discoverModelsFn;
  createProcFn;
  cooldownsByBucket = new Map;
  cooldownLoadPromise;
  disposed = false;
  activeProcs = new Set;
  intentionallyDisposed = new WeakSet;
  warmSpare;
  warmSpareLock;
  warmedIdleSessions = [];
  idleSweepTimer;
  attachmentsDir;
  constructor(ctx, defaultCwd, options) {
    this.ctx = ctx;
    this.defaultCwd = defaultCwd;
    this.auth = options?.auth ?? { method: "oauth-personal" };
    this.account = options?.account ?? MAIN_BRIDGE_ACCOUNT;
    this.providerID = accountProviderID(this.account.id);
    this.keys = storageKeys(this.account.id);
    this.accountIds = options?.accountIds ?? [MAIN_ACCOUNT_ID, this.account.id];
    this.acpMarker = { [this.providerID]: { acp: true } };
    this.attachmentsDir = options?.attachmentsDir ?? defaultAttachmentsDir(this.account.id);
    this.catalog = catalogs.get(this.account.id)?.models ?? [];
    this.onCatalogChanged = options?.onCatalogChanged;
    this.discoverModelsFn = options?.discoverModels ?? ((cwd) => discoverAcpModels(cwd, { auth: this.auth, accountHome: this.account.home }));
    const createProc = options?.createProc ?? ((opts) => new AcpProcess({
      ...opts,
      extraDirs: [...opts.extraDirs ?? [], delegationGuard()]
    }));
    this.createProcFn = (opts) => createProc({
      ...opts,
      auth: this.auth,
      ...this.account.home ? { accountHome: this.account.home } : {}
    });
    this.idleSweepTimer = setInterval(() => void this.stopIdleProcesses(), IDLE_SWEEP_INTERVAL_MS);
    this.idleSweepTimer.unref?.();
  }
  async sessionOwner(sessionID, claim, reviewed = false) {
    const owner = await runPromise2(this.ctx.storage.get(`antigravity-acp:owner:${sessionID}`));
    if (reviewed && (owner === undefined || accountIdOfProvider(owner))) {
      await runPromise2(this.ctx.storage.set(`antigravity-acp:mixed:${sessionID}`, true));
      await runPromise2(this.ctx.storage.set(`antigravity-acp:owner:${sessionID}`, this.providerID));
      return this.providerID;
    }
    if (owner !== undefined) {
      const accountId = accountIdOfProvider(owner);
      return accountId ? accountProviderID(accountId) : "invalid";
    }
    let previous;
    for (const id of new Set(this.accountIds)) {
      const turns = await runPromise2(this.ctx.storage.get(`${storageKeys(id).turns}${sessionID}`));
      if (!isDeliveredTurns(turns))
        continue;
      if (previous)
        return "ambiguous";
      previous = accountProviderID(id);
    }
    if (claim && (!previous || previous === this.providerID)) {
      await runPromise2(this.ctx.storage.set(`antigravity-acp:owner:${sessionID}`, this.providerID));
      return this.providerID;
    }
    return previous;
  }
  async resolveOwner(sessionID, claim = false, reviewed = false) {
    try {
      while (ownerClaims.has(sessionID)) {
        const existing = ownerClaims.get(sessionID);
        if (!claim && !reviewed)
          return await existing;
        await existing.catch(() => {});
      }
      if (claim) {
        const pending = this.sessionOwner(sessionID, true, reviewed).finally(() => {
          if (ownerClaims.get(sessionID) === pending)
            ownerClaims.delete(sessionID);
        });
        ownerClaims.set(sessionID, pending);
        return await pending;
      }
      return await this.sessionOwner(sessionID, false);
    } catch {
      return "error";
    }
  }
  async ownsSession(sessionID, claim = false, reviewed = false) {
    const owner = await this.resolveOwner(sessionID, claim, reviewed);
    return owner === this.providerID || !claim && owner === undefined;
  }
  getModels() {
    return catalogs.get(this.account.id)?.models ?? this.catalog;
  }
  setCatalog(models, updatedAt) {
    catalogs.set(this.account.id, { models, updatedAt });
    this.catalog = models;
  }
  storeAttachment(sessionID, input) {
    const dir = sessionAttachmentsDir(this.attachmentsDir, sessionID);
    if (!fs4.lstatSync(dir).isDirectory())
      throw new Error("Invalid attachment folder");
    const safeName = input.filename.replace(/[^A-Za-z0-9._ -]/g, "_").slice(0, 180).replace(/^\.+|[. ]+$/g, "") || "attachment.pdf";
    const file = path4.join(dir, `${randomBytes3(6).toString("hex")}-${safeName}`);
    fs4.writeFileSync(file, input.bytes, { mode: 384, flag: "wx" });
    return pathToFileURL(file).href;
  }
  async loadCachedModels() {
    const known = catalogs.get(this.account.id);
    if (known) {
      const prevSig = catalogSignature(this.catalog);
      this.catalog = known.models;
      return {
        stale: Date.now() - known.updatedAt > MODEL_CATALOG_TTL_MS,
        changed: prevSig !== catalogSignature(known.models)
      };
    }
    try {
      const raw = await runPromise2(this.ctx.storage.get(this.keys.catalog));
      if (raw && typeof raw === "object" && isValidCatalog(raw.models)) {
        const normalized = normalizeCatalog(raw.models);
        const updatedAt = typeof raw.updatedAt === "number" ? raw.updatedAt : 0;
        const prevSig = catalogSignature(this.catalog);
        this.setCatalog(normalized, updatedAt);
        return {
          stale: Date.now() - updatedAt > MODEL_CATALOG_TTL_MS,
          changed: prevSig !== catalogSignature(normalized)
        };
      }
    } catch {}
    return { stale: true, changed: false };
  }
  async persistCatalog(models, updatedAt) {
    try {
      await runPromise2(this.ctx.storage.set(this.keys.catalog, {
        version: 1,
        updatedAt,
        models
      }));
    } catch {}
  }
  async refreshModels(options) {
    const known = catalogs.get(this.account.id);
    if (!options?.force && known && Date.now() - known.updatedAt <= MODEL_CATALOG_TTL_MS) {
      const changed = catalogSignature(this.catalog) !== catalogSignature(known.models);
      this.catalog = known.models;
      return { models: this.catalog, changed };
    }
    let discovery = discoveries.get(this.account.id);
    if (!discovery) {
      discovery = (async () => {
        const normalized = normalizeCatalog(await this.discoverModelsFn(this.defaultCwd));
        if (normalized.length > 0) {
          const updatedAt = Date.now();
          catalogs.set(this.account.id, { models: normalized, updatedAt });
          await this.persistCatalog(normalized, updatedAt);
        }
        return normalized;
      })().finally(() => {
        discoveries.delete(this.account.id);
      });
      discoveries.set(this.account.id, discovery);
    }
    const normalized = await discovery;
    if (normalized.length === 0) {
      return { models: this.catalog, changed: false };
    }
    const prevSig = catalogSignature(this.catalog);
    this.catalog = normalized;
    const changed = prevSig !== catalogSignature(normalized);
    return { models: normalized, changed };
  }
  async refreshModelsInBackground() {
    try {
      const { changed } = await this.refreshModels({ force: false });
      if (!this.disposed && changed) {
        this.onCatalogChanged?.();
      }
      return changed;
    } catch {
      return false;
    }
  }
  hasSession(sessionID) {
    return this.sessions.has(sessionID);
  }
  loadPersistedCooldown() {
    if (!this.cooldownLoadPromise) {
      this.cooldownLoadPromise = (async () => {
        const read = async (key) => {
          try {
            return await runPromise2(this.ctx.storage.get(key));
          } catch {
            return;
          }
        };
        const applyRecord = (bucket, val) => {
          if (val && typeof val === "object") {
            const { until, reason } = val;
            if (typeof until === "number" && until > Date.now()) {
              const cur = this.cooldownsByBucket.get(bucket);
              if (!cur || until > cur.until) {
                this.cooldownsByBucket.set(bucket, {
                  until,
                  reason: typeof reason === "string" ? reason : "upstream error"
                });
              }
            }
          }
        };
        for (const bucket of COOLDOWN_BUCKETS) {
          applyRecord(bucket, await read(`${this.keys.cooldown}:${bucket}`));
        }
      })();
    }
    return this.cooldownLoadPromise;
  }
  persistCooldownForBucket(bucket, until, reason) {
    try {
      runFork2(this.ctx.storage.set(`${this.keys.cooldown}:${bucket}`, { until, reason }).pipe(catch_2(() => void_3)));
    } catch {}
  }
  tripCircuitBreaker(reason, bucket = "global") {
    const until = Date.now() + 60000;
    const trimmed = reason.trim().slice(0, 180);
    this.cooldownsByBucket.set(bucket, { until, reason: trimmed });
    this.persistCooldownForBucket(bucket, until, trimmed);
    return { until, reason: trimmed };
  }
  recordApiFailure(s, message, modelID) {
    const global = isGlobalBreakerError(message);
    const bucket = global ? "global" : quotaBucketForModel(modelID);
    s.lastError = this.tripCircuitBreaker(message, bucket).reason;
    const proc = s.proc;
    if (proc && !proc.isClosed && s.acpSessionId)
      proc.notifyCancel(s.acpSessionId);
    if (global && proc) {
      this.intentionallyDisposed.add(proc);
      this.activeProcs.delete(proc);
      s.proc = undefined;
      s.acpSessionId = undefined;
      s.lastModelId = undefined;
      s.settlingPrompt = undefined;
      proc.killImmediate();
    }
    return bucket;
  }
  setupFailure(s, error, modelID) {
    const message = error instanceof Error ? error.message : String(error);
    s.lastError = message.split(`
`)[0];
    if (API_ERROR_ABORT_PATTERN.test(message))
      this.recordApiFailure(s, message, modelID);
    return { stream: this.createImmediateTextStream(`Antigravity could not start this turn: ${s.lastError}`, "setup_failed") };
  }
  cooldownForModel(modelID) {
    const now = Date.now();
    const g = this.cooldownsByBucket.get("global");
    if (g && g.until > now)
      return g;
    const b = this.cooldownsByBucket.get(quotaBucketForModel(modelID));
    if (b && b.until > now)
      return b;
    return;
  }
  blockedByCooldown(modelID) {
    const cooldown = this.cooldownForModel(modelID);
    if (!cooldown)
      return;
    const seconds = Math.ceil((cooldown.until - Date.now()) / 1000);
    return {
      stream: this.createImmediateTextStream(`Antigravity ACP cooldown active (${seconds}s remaining) after upstream API error (${cooldown.reason}) to protect your account from retry loops.`, "circuit_open")
    };
  }
  activeCooldownForSession(s) {
    const now = Date.now();
    const g = this.cooldownsByBucket.get("global");
    if (g && g.until > now)
      return g;
    const bucket = s?.lastModelId ? quotaBucketForModel(s.lastModelId) : undefined;
    if (bucket) {
      const b = this.cooldownsByBucket.get(bucket);
      if (b && b.until > now)
        return b;
    }
    return;
  }
  getOrCreateSession(sessionID) {
    let s = this.sessions.get(sessionID);
    if (!s) {
      s = {
        sessionID,
        cwd: this.defaultCwd,
        mode: "auto",
        lastError: null,
        startGeneration: 0,
        interruptGeneration: 0
      };
      this.sessions.set(sessionID, s);
    }
    return s;
  }
  updateContextSnapshot(sessionID, input) {
    const s = this.getOrCreateSession(sessionID);
    s.contextSnapshot = { ...input };
  }
  isCircuitOpen() {
    const now = Date.now();
    for (const rec of this.cooldownsByBucket.values()) {
      if (rec.until > now)
        return true;
    }
    return false;
  }
  async warmSession(sessionID) {
    if (this.disposed)
      return this.getState(sessionID ?? "");
    try {
      await this.loadPersistedCooldown();
    } catch {}
    if (this.isCircuitOpen())
      return this.getState(sessionID ?? "");
    if (sessionID && sessionID.length > 0) {
      if (!await this.ownsSession(sessionID) || this.disposed)
        return this.getState(sessionID);
      const s = this.getOrCreateSession(sessionID);
      if (!s.proc && !s.startLock) {
        this.ensureAcpSession(s, { retryOnStale: false, markResumeLost: true }).then(() => this.trackWarmedIdle(sessionID)).catch((error) => {
          if (API_ERROR_ABORT_PATTERN.test(String(error)))
            this.recordApiFailure(s, String(error), s.lastModelId ?? "");
        });
      }
      return this.getState(sessionID);
    }
    this.ensureWarmSpare().catch(() => {});
    return this.getState("");
  }
  ensureWarmSpare() {
    if (this.disposed)
      return Promise.resolve();
    const existing = this.warmSpare;
    if (existing && !existing.proc.isClosed)
      return Promise.resolve();
    if (existing)
      this.warmSpare = undefined;
    if (this.warmSpareLock)
      return this.warmSpareLock;
    const p = (async () => {
      const holder = {};
      const proc = this.createProcFn({
        cwd: this.defaultCwd,
        onUpdate: (sid, update) => {
          if (holder.owner?.proc === proc && holder.owner.acpSessionId === sid)
            this.handleAcpUpdate(holder.owner, update);
        },
        onPermissionRequest: (params) => holder.owner?.proc === proc ? this.handlePermissionRequest(holder.owner, params) : Promise.resolve({ outcome: "cancelled" }),
        onElicitation: (params) => holder.owner?.proc === proc ? this.handleElicitation(holder.owner, params) : Promise.resolve({ action: "decline" }),
        onExit: (code, signal, tail) => {
          this.activeProcs.delete(proc);
          const owner = holder.owner;
          if (owner && owner.proc === proc) {
            this.handleProcExit(owner, proc, code, signal, tail);
          } else if (this.warmSpare?.proc === proc) {
            this.warmSpare = undefined;
          }
        }
      });
      this.activeProcs.add(proc);
      try {
        await proc.initialize();
        if (this.disposed)
          throw new PluginDisposedError;
        try {
          await proc.authenticate();
        } catch (err) {
          const msg = err instanceof Error ? err.message : String(err);
          if (!/already (authenticated|logged in|signed in)/i.test(msg))
            throw err;
        }
        if (this.disposed)
          throw new PluginDisposedError;
        if (proc.isClosed)
          throw new Error("warmed agy acp closed before use");
        this.warmSpare = { proc, cwd: this.defaultCwd, holder };
      } catch {
        this.activeProcs.delete(proc);
        try {
          await proc.dispose();
        } catch {}
        if (this.warmSpare?.proc === proc)
          this.warmSpare = undefined;
      }
    })();
    this.warmSpareLock = p.finally(() => {
      this.warmSpareLock = undefined;
    });
    return this.warmSpareLock;
  }
  async trackWarmedIdle(sessionID) {
    if (this.disposed)
      return;
    const s = this.sessions.get(sessionID);
    if (!s || (s.foregroundCount ?? 0) > 0 || !s.proc || s.proc.isClosed || s.activeTurn || s.startLock || !s.acpSessionId)
      return;
    this.untrackWarmedIdle(sessionID);
    this.warmedIdleSessions.push(sessionID);
    while (this.warmedIdleSessions.length > MAX_IDLE_WARMED_SESSIONS) {
      const victimID = this.warmedIdleSessions.find((id) => {
        const v = this.sessions.get(id);
        return !!v && !v.activeTurn && !v.startLock && !v.resetLock && !(v.foregroundCount && v.foregroundCount > 0) && v.proc && !v.proc.isClosed;
      });
      if (!victimID)
        break;
      const victim = this.sessions.get(victimID);
      if (!victim || victim.activeTurn || victim.startLock || victim.resetLock || victim.foregroundCount && victim.foregroundCount > 0)
        break;
      this.untrackWarmedIdle(victimID);
      try {
        if (victim.proc)
          await this.stopProcess(victim, victim.proc);
      } catch {}
    }
  }
  async stopIdleProcesses(now = Date.now()) {
    if (this.disposed)
      return;
    const stops = [];
    for (const s of this.sessions.values()) {
      const proc = s.proc;
      if (!proc || proc.isClosed || !s.acpSessionId || s.activeTurn || s.startLock || s.resetLock || s.foregroundCount || s.compactOutput || s.settlingPrompt || s.deliveryWrite) {
        s.idleSince = undefined;
        continue;
      }
      s.idleSince ??= now;
      if (now - s.idleSince < IDLE_PROCESS_TIMEOUT_MS)
        continue;
      s.idleSince = undefined;
      this.untrackWarmedIdle(s.sessionID);
      stops.push(this.stopProcess(s, proc));
    }
    await Promise.all(stops);
  }
  stopProcess(s, proc) {
    this.intentionallyDisposed.add(proc);
    s.proc = undefined;
    const stop = proc.dispose().catch(() => {}).finally(() => {
      this.activeProcs.delete(proc);
      if (s.resetLock === stop)
        s.resetLock = undefined;
    });
    s.resetLock = stop;
    return stop;
  }
  untrackWarmedIdle(sessionID) {
    const idx = this.warmedIdleSessions.indexOf(sessionID);
    if (idx !== -1)
      this.warmedIdleSessions.splice(idx, 1);
  }
  signInRequiredMessage(err) {
    if (!this.account.home)
      return;
    const msg = err instanceof Error ? err.message : String(err);
    if (!/Authentication required|No browser is available|not (signed|logged) in|sign in/i.test(msg))
      return;
    return `The Antigravity account "${this.account.name}" is not signed in. Run \`oc-agy login "${this.account.name}"\` in a terminal, then send your message again.`;
  }
  getState(sessionID) {
    const s = this.sessions.get(sessionID);
    return {
      sessionID,
      mode: s?.mode ?? "auto",
      authMethod: authMethodLabel(this.auth.method),
      starting: Boolean(s?.startLock),
      acpSessionId: s?.acpSessionId ?? null,
      connected: Boolean(s?.proc && !s.proc.isClosed && s.acpSessionId),
      busy: Boolean(s?.activeTurn || s?.compactOutput),
      modelCount: this.getModels().length,
      account: this.account.name,
      lastError: s?.lastError ?? null,
      cooldownUntil: this.activeCooldownForSession(s)?.until ?? null
    };
  }
  async setMode(sessionID, mode) {
    const s = this.getOrCreateSession(sessionID);
    if (s.startLock)
      await s.startLock.catch(() => {});
    if (s.proc && !s.proc.isClosed && s.acpSessionId) {
      try {
        await s.proc.setMode(s.acpSessionId, mode);
      } catch (err) {
        s.lastError = err instanceof Error ? err.message : String(err);
        return this.getState(sessionID);
      }
    }
    s.mode = mode;
    s.lastError = null;
    return this.getState(sessionID);
  }
  async resetSession(sessionID, options) {
    const s = this.getOrCreateSession(sessionID);
    let releaseReset;
    const resetGate = new Promise((resolve) => {
      releaseReset = resolve;
    });
    const prevReset = s.resetLock;
    s.resetLock = resetGate;
    this.untrackWarmedIdle(sessionID);
    try {
      if (prevReset)
        await prevReset;
      s.startGeneration++;
      s.review = undefined;
      s.delegationIds = undefined;
      if (s.startLock)
        await s.startLock.catch(() => {});
      if (s.activeTurn || s.compactOutput)
        await this.handleInterrupt(sessionID, "Session reset by user");
      if (s.deliveryWrite)
        await s.deliveryWrite;
      if (!s.deleted && !options?.allowReviewedRewind && await this.loadDeliveredTurns(sessionID) && !await this.ownsSession(sessionID, true) && await runPromise2(this.ctx.storage.get(`antigravity-acp:mixed:${sessionID}`)) !== true) {
        throw new Error("Cannot verify this Antigravity session's account. Reset cancelled.");
      }
      if (s.proc) {
        const proc = s.proc;
        const acpSid = s.acpSessionId;
        this.intentionallyDisposed.add(proc);
        s.proc = undefined;
        s.acpSessionId = undefined;
        if (acpSid)
          await proc.closeSession(acpSid);
        await proc.dispose();
        this.activeProcs.delete(proc);
      }
      s.acpSessionId = undefined;
      s.lastModelId = undefined;
      s.lastError = null;
      s.pendingResumeLost = undefined;
      s.settlingPrompt = undefined;
      s.lastContextUsed = undefined;
      this.untrackWarmedIdle(sessionID);
      await this.runStorageRemove(sessionID);
      await removeSessionAttachments(this.attachmentsDir, sessionID);
    } finally {
      if (s.resetLock === resetGate)
        s.resetLock = undefined;
      releaseReset();
    }
    return this.getState(sessionID);
  }
  async deleteSession(sessionID) {
    this.getOrCreateSession(sessionID).deleted = true;
    await ownerClaims.get(sessionID)?.catch(() => {});
    await this.resetSession(sessionID);
    const s = this.sessions.get(sessionID);
    if (s && !s.activeTurn && !s.startLock) {
      this.sessions.delete(sessionID);
    }
  }
  async compactSession(sessionID, modelID) {
    const s = this.getOrCreateSession(sessionID);
    if (s.activeTurn || s.compactOutput || s.foregroundCount || s.settlingPrompt || s.resetLock) {
      return { ok: false, text: "Antigravity is busy in this session; run /compact again when it is idle." };
    }
    const output = [];
    s.compactOutput = output;
    s.idleSince = undefined;
    try {
      return await this.runCompaction(s, output, modelID);
    } finally {
      if (s.compactOutput === output)
        s.compactOutput = undefined;
    }
  }
  async runCompaction(s, output, modelID) {
    const { sessionID, interruptGeneration } = s;
    if (s.deliveryWrite)
      await s.deliveryWrite;
    const delivered = await this.loadDeliveredTurns(sessionID);
    if (!delivered || !await this.ownsSession(sessionID) || delivered.acpSessionId !== (s.acpSessionId ?? await this.runStorageGet(sessionID))) {
      return { ok: false, text: "Antigravity has no conversation in this session yet, so there was nothing to compact." };
    }
    await this.loadPersistedCooldown();
    const model = s.lastModelId ?? modelID ?? "";
    const cooldown = this.cooldownForModel(model);
    if (cooldown) {
      const secs = Math.ceil((cooldown.until - Date.now()) / 1000);
      return { ok: false, text: `Antigravity did not compact: cooldown active (${secs}s remaining) after an upstream API error.` };
    }
    let ensured;
    try {
      ensured = await this.ensureAcpSession(s);
    } catch (err) {
      const text = this.signInRequiredMessage(err) ?? (err instanceof Error ? err.message : String(err));
      if (API_ERROR_ABORT_PATTERN.test(text))
        this.recordApiFailure(s, text, model);
      return { ok: false, text: `Antigravity did not compact: ${text}` };
    }
    if (ensured.resumeLost || s.pendingResumeLost) {
      return { ok: false, text: "Antigravity could not resume this session's conversation, so there was nothing to compact." };
    }
    const { proc, acpSessionId } = ensured;
    if (s.deleted || interruptGeneration !== s.interruptGeneration || s.proc !== proc) {
      return { ok: false, text: "Antigravity's compaction was cancelled." };
    }
    let timer;
    try {
      const pending = proc.prompt(acpSessionId, [{ type: "text", text: "/compact" }]);
      trackPrompt(s, pending);
      const result = await Promise.race([
        pending,
        new Promise((resolve) => {
          timer = setTimeout(() => resolve("timeout"), COMPACT_TIMEOUT_MS);
        })
      ]);
      const said = output.join("").trim();
      if (result === "timeout") {
        proc.notifyCancel(acpSessionId);
        return { ok: false, text: "Antigravity did not finish compacting in time; it was cancelled." };
      }
      if (result?.stopReason === "refusal" || output.some(isApiErrorReply)) {
        this.recordApiFailure(s, said || "quota exhausted (stop reason: refusal)", model);
        return { ok: false, text: `Antigravity did not compact: ${said || "the model quota is exhausted"}` };
      }
      if (result?.stopReason === "cancelled" || interruptGeneration !== s.interruptGeneration) {
        return { ok: false, text: "Antigravity's compaction was cancelled." };
      }
      s.lastError = null;
      s.lastContextUsed = undefined;
      return { ok: true, text: said ? `Antigravity compacted its conversation.

${said}` : "Antigravity compacted its conversation." };
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      if (API_ERROR_ABORT_PATTERN.test(message))
        this.recordApiFailure(s, message, model);
      return { ok: false, text: `Antigravity did not compact: ${message.split(`
`)[0]}` };
    } finally {
      if (timer)
        clearTimeout(timer);
    }
  }
  async handleInterrupt(sessionID, reason = "Cancelled") {
    const s = this.sessions.get(sessionID);
    if (!s)
      return;
    s.interruptGeneration++;
    s.review = undefined;
    s.delegationIds = undefined;
    if (s.compactOutput && s.proc && s.acpSessionId)
      s.proc.notifyCancel(s.acpSessionId);
    if (!s.activeTurn)
      return;
    const turn = s.activeTurn;
    s.activeTurn = undefined;
    if (turn.flushTimer) {
      clearTimeout(turn.flushTimer);
      turn.flushTimer = undefined;
    }
    for (const call of turn.pendingQuestions.values()) {
      if (!call.resolved) {
        call.resolved = true;
        call.resolve({
          content: [{ type: "text", text: reason }],
          isError: true
        });
      }
    }
    turn.pendingQuestions.clear();
    turn.dispatchedCallIds.clear();
    if (s.proc && !s.proc.isClosed && s.acpSessionId) {
      try {
        await s.proc.cancel(s.acpSessionId);
      } catch {}
    }
    this.finishControllerWithError(turn, new Error(reason));
  }
  finishTurnCleanStop(s, turn, text, rawFinish, local = false) {
    if (turn.flushTimer) {
      clearTimeout(turn.flushTimer);
      turn.flushTimer = undefined;
    }
    for (const call of turn.pendingQuestions.values()) {
      if (!call.resolved) {
        call.resolved = true;
        call.resolve({
          content: [{ type: "text", text }],
          isError: true
        });
      }
    }
    turn.pendingQuestions.clear();
    turn.dispatchedCallIds.clear();
    this.closeOpenBlocks(turn);
    this.finishUnconfirmedNativeTools(turn);
    const textId = `t_${++turn.partSeq}`;
    const meta = local ? { providerMetadata: { [this.providerID]: { localStatus: true } } } : { providerMetadata: this.acpMarker };
    this.emitPart(turn, {
      type: "text-start",
      id: textId,
      ...meta
    });
    this.emitPart(turn, {
      type: "text-delta",
      id: textId,
      delta: text
    });
    this.emitPart(turn, {
      type: "text-end",
      id: textId,
      ...meta
    });
    this.emitPart(turn, {
      type: "finish",
      finishReason: { unified: "stop", raw: rawFinish },
      usage: buildUsage(turn.promptResult?.usage, s.lastContextUsed),
      ...meta
    });
    const ctrl = this.detachController(turn);
    try {
      ctrl?.close();
    } catch {}
    if (s.activeTurn === turn) {
      s.activeTurn = undefined;
    }
  }
  async disposeAll() {
    this.disposed = true;
    clearInterval(this.idleSweepTimer);
    const warmLock = this.warmSpareLock;
    if (warmLock) {
      try {
        await warmLock;
      } catch {}
    }
    const spare = this.warmSpare;
    if (spare) {
      this.warmSpare = undefined;
      this.intentionallyDisposed.add(spare.proc);
      this.activeProcs.delete(spare.proc);
      try {
        await spare.proc.dispose();
      } catch {}
    }
    const snapshot = [...this.sessions.values()];
    for (const s of snapshot) {
      if (s.activeTurn) {
        this.finishTurnCleanStop(s, s.activeTurn, "Plugin reloaded (e.g. file saved during development) — agy sessions were torn down. Send a new message to continue; Antigravity resumes its own session.", "plugin_unloaded", true);
      }
    }
    const disposeJobs = [];
    for (const s of snapshot) {
      if (s.proc) {
        const proc = s.proc;
        const acpSid = s.acpSessionId;
        this.intentionallyDisposed.add(proc);
        s.proc = undefined;
        s.acpSessionId = undefined;
        if (!proc.isClosed && acpSid) {
          try {
            proc.notifyCancel(acpSid);
          } catch {}
        }
        this.activeProcs.delete(proc);
        disposeJobs.push((async () => {
          try {
            await proc.dispose();
          } catch {}
        })());
      }
    }
    await Promise.allSettled(disposeJobs);
    const remaining = [...this.activeProcs];
    await Promise.allSettled(remaining.map(async (proc) => {
      this.intentionallyDisposed.add(proc);
      try {
        await proc.dispose();
      } catch {}
    }));
    this.activeProcs.clear();
    this.sessions.clear();
    this.warmedIdleSessions.length = 0;
  }
  async runStorageGet(sessionID) {
    try {
      const val = await runPromise2(this.ctx.storage.get(`${this.keys.session}${sessionID}`));
      return typeof val === "string" && val.length > 0 ? val : undefined;
    } catch {
      return;
    }
  }
  async runStorageSet(sessionID, acpSessionId) {
    try {
      await runPromise2(this.ctx.storage.set(`${this.keys.session}${sessionID}`, acpSessionId));
    } catch {}
  }
  async runStorageRemove(sessionID) {
    const write = this.sessions.get(sessionID)?.deliveryWrite;
    if (write)
      await write;
    return removeStoredConversation(this.ctx, this.keys, sessionID);
  }
  async loadDeliveredTurns(sessionID) {
    try {
      const raw = await runPromise2(this.ctx.storage.get(`${this.keys.turns}${sessionID}`));
      return isDeliveredTurns(raw) ? raw : undefined;
    } catch {
      return;
    }
  }
  async saveDeliveredTurns(sessionID, record) {
    try {
      await runPromise2(this.ctx.storage.set(`${this.keys.turns}${sessionID}`, record));
    } catch {}
  }
  async ensureAcpSession(s, opts) {
    if (this.disposed)
      throw new PluginDisposedError;
    for (;; ) {
      if (this.disposed || s.deleted)
        throw new PluginDisposedError;
      const reset = s.resetLock;
      if (reset) {
        try {
          await reset;
        } catch {}
        continue;
      }
      const lock = s.startLock;
      if (lock) {
        try {
          await lock;
        } catch (err) {
          if (!(err instanceof StaleAcpStartError))
            throw err;
        }
        continue;
      }
      if (s.proc && !s.proc.isClosed && s.acpSessionId) {
        return { proc: s.proc, acpSessionId: s.acpSessionId, resumeLost: false };
      }
      break;
    }
    if (this.disposed)
      throw new PluginDisposedError;
    const startGeneration = s.startGeneration;
    const throwIfStale = () => {
      if (s.startGeneration !== startGeneration)
        throw new StaleAcpStartError;
    };
    let resumeFailed = false;
    const adoption = {};
    const startPromise = (async () => {
      try {
        const info = await runPromise2(this.ctx.session.get({ sessionID: s.sessionID }));
        const dir = info?.location?.directory ?? info?.directory;
        s.isChild = !!info?.parentID;
        if (typeof dir === "string" && dir.length > 0) {
          s.cwd = dir;
        }
      } catch {}
      if (this.disposed)
        throw new PluginDisposedError;
      throwIfStale();
      let disposedByBridge = false;
      let proc;
      let claimedSpare = false;
      let reusedLiveProc = false;
      const spare = this.warmSpare;
      const attachmentDir = sessionAttachmentsDir(this.attachmentsDir, s.sessionID);
      const hasAttachmentDir = fs4.existsSync(attachmentDir);
      if (s.proc && !s.proc.isClosed) {
        proc = s.proc;
        reusedLiveProc = true;
      } else if (spare && !spare.proc.isClosed && spare.cwd === s.cwd && !spare.holder.owner && !hasAttachmentDir) {
        this.warmSpare = undefined;
        spare.holder.owner = s;
        proc = spare.proc;
        claimedSpare = true;
      } else {
        if (hasAttachmentDir && !fs4.lstatSync(attachmentDir).isDirectory())
          throw new Error("Invalid attachment folder");
        proc = this.createProcFn({
          cwd: s.cwd,
          extraDirs: hasAttachmentDir ? [attachmentDir] : [],
          onUpdate: (sid, update) => {
            if (s.proc === proc && sid === s.acpSessionId)
              this.handleAcpUpdate(s, update);
          },
          onPermissionRequest: async (params) => s.proc === proc ? this.handlePermissionRequest(s, params) : { outcome: "cancelled" },
          onElicitation: async (params) => s.proc === proc ? this.handleElicitation(s, params) : { action: "cancel" },
          onExit: (code, signal, tail) => {
            this.handleProcExit(s, proc, code, signal, tail, disposedByBridge);
          }
        });
      }
      this.activeProcs.add(proc);
      try {
        if (!claimedSpare && !reusedLiveProc) {
          await proc.initialize();
          if (this.disposed)
            throw new PluginDisposedError;
          try {
            await proc.authenticate();
          } catch (err) {
            const msg = err instanceof Error ? err.message : String(err);
            if (!/already (authenticated|logged in|signed in)/i.test(msg))
              throw err;
          }
        }
        if (this.disposed)
          throw new PluginDisposedError;
        throwIfStale();
        const storedId = s.acpSessionId ?? await this.runStorageGet(s.sessionID);
        if (s.startGeneration !== startGeneration)
          throw new StaleAcpStartError;
        if (this.disposed)
          throw new PluginDisposedError;
        let res;
        if (storedId) {
          try {
            res = await proc.resumeSession({ sessionId: storedId, cwd: s.cwd });
          } catch (err) {
            if (API_ERROR_ABORT_PATTERN.test(String(err)))
              throw err;
            if (!this.disposed && s.startGeneration === startGeneration && !isSessionGone(err)) {
              const reason = (err instanceof Error ? err.message : String(err)).split(`
`)[0];
              throw new Error(`Could not resume the Antigravity conversation (${reason}). Send your message again to retry, or run /agy-reset to start over.`);
            }
            res = undefined;
          }
          if (s.startGeneration !== startGeneration)
            throw new StaleAcpStartError;
          if (!res?.sessionId)
            resumeFailed = true;
        }
        if (this.disposed)
          throw new PluginDisposedError;
        if (!res?.sessionId) {
          res = await proc.newSession({ cwd: s.cwd });
        }
        if (typeof res?.sessionId !== "string" || !res.sessionId)
          throw new Error("Antigravity returned no session ID.");
        if (this.disposed)
          throw new PluginDisposedError;
        throwIfStale();
        if (s.proc && !s.proc.isClosed && s.acpSessionId) {
          disposedByBridge = true;
          this.activeProcs.delete(proc);
          await proc.dispose();
          adoption.winner = { proc: s.proc, acpSessionId: s.acpSessionId };
          return;
        }
        s.proc = proc;
        s.hasAttachmentDir = hasAttachmentDir;
        s.lastModelId = undefined;
        s.acpSessionId = String(res.sessionId);
        s.lastError = null;
        if (resumeFailed && opts?.markResumeLost) {
          s.pendingResumeLost = true;
        } else {
          await this.runStorageSet(s.sessionID, s.acpSessionId);
        }
        if (res?.models?.availableModels?.length || res?.configOptions?.length) {
          const live = normalizeCatalog(buildModelCatalog(res));
          if (live.length > 0 && catalogSignature(live) !== catalogSignature(this.catalog)) {
            const updatedAt = Date.now();
            this.setCatalog(live, updatedAt);
            this.persistCatalog(live, updatedAt);
            if (!this.disposed) {
              this.onCatalogChanged?.();
            }
          }
        }
        try {
          await proc.setMode(s.acpSessionId, s.mode);
        } catch (err) {
          if (s.mode !== "auto" || API_ERROR_ABORT_PATTERN.test(String(err)))
            throw err;
          await proc.setMode(s.acpSessionId, "default");
          s.mode = "default";
        }
        if (this.disposed)
          throw new PluginDisposedError;
      } catch (err) {
        disposedByBridge = true;
        this.activeProcs.delete(proc);
        this.intentionallyDisposed.add(proc);
        if (s.proc === proc) {
          s.proc = undefined;
          s.acpSessionId = undefined;
        }
        await proc.dispose();
        throw err;
      }
    })();
    s.startLock = startPromise.finally(() => {
      s.startLock = undefined;
    });
    try {
      await s.startLock;
    } catch (err) {
      if (err instanceof StaleAcpStartError && !this.disposed) {
        if (opts?.retryOnStale === false)
          throw err;
        return this.ensureAcpSession(s, opts);
      }
      throw err;
    }
    const winner = adoption.winner;
    if (winner) {
      if (this.disposed)
        throw new PluginDisposedError;
      return { proc: winner.proc, acpSessionId: winner.acpSessionId, resumeLost: false };
    }
    if (this.disposed || !s.proc || !s.acpSessionId) {
      throw new PluginDisposedError;
    }
    return { proc: s.proc, acpSessionId: s.acpSessionId, resumeLost: resumeFailed };
  }
  handleProcExit(s, proc, code, signal, tail, disposedByBridge = false) {
    this.activeProcs.delete(proc);
    if (disposedByBridge || this.disposed || this.intentionallyDisposed.has(proc) || s.proc && s.proc !== proc) {
      return;
    }
    this.untrackWarmedIdle(s.sessionID);
    s.lastError = `agy acp exited (code=${code}, signal=${signal})${tail ? `: ${tail.split(`
`).at(-1)}` : ""}`;
    s.acpSessionId = undefined;
    s.lastModelId = undefined;
    s.settlingPrompt = undefined;
    s.pendingResumeLost = undefined;
    if (s.activeTurn) {
      const turn = s.activeTurn;
      if (turn.flushTimer) {
        clearTimeout(turn.flushTimer);
        turn.flushTimer = undefined;
      }
      this.finishControllerWithError(turn, new Error(s.lastError));
      for (const c of turn.pendingQuestions.values()) {
        if (!c.resolved) {
          c.resolved = true;
          c.resolve({ content: [{ type: "text", text: "ACP process exited" }], isError: true });
        }
      }
      turn.pendingQuestions.clear();
      turn.dispatchedCallIds.clear();
      turn.bufferedParts.length = 0;
      s.activeTurn = undefined;
    }
    if (s.proc === proc)
      s.proc = undefined;
  }
  async handlePermissionRequest(s, params) {
    const turn = s.activeTurn;
    if (!turn || params.sessionId && params.sessionId !== s.acpSessionId)
      return { outcome: "cancelled" };
    if (internalDelegation(params.toolCall?.name))
      return { outcome: "cancelled" };
    if (isAcpUserInputRequest(params)) {
      return this.askNativeChoiceQuestion(s, params);
    }
    const opts = params.options ?? [];
    const allowOpt = opts.find((o) => o.kind === "allow_once");
    if (!allowOpt?.optionId)
      return { outcome: "cancelled" };
    const alwaysOpt = opts.find((o) => o.kind === "allow_always");
    const denyOpt = opts.find((o) => o.kind === "reject_once");
    const toolName = String(params.toolCall?.name ?? params.toolCall?.kind ?? "unknown");
    const title = String(params.toolCall?.title ?? toolName);
    const resources = [];
    if (Array.isArray(params.toolCall?.locations)) {
      for (const loc of params.toolCall.locations) {
        if (loc?.path)
          resources.push(loc.path);
      }
    }
    if (resources.length === 0)
      resources.push(title);
    const warning = alwaysOpt ? antigravitySecurityWarning(alwaysOpt) : undefined;
    try {
      await runPromise2(this.ctx.permission.assert({
        sessionID: s.sessionID,
        agent: s.contextSnapshot?.agent ?? "build",
        action: `antigravity.${params.toolCall?.kind ?? toolName}`,
        resources,
        ...alwaysOpt ? { save: resources } : {},
        metadata: {
          tool: toolName,
          title,
          rawInput: params.toolCall?.rawInput,
          ...warning ? { [ANTIGRAVITY_WARNING_METADATA_KEY]: warning } : {}
        }
      }));
      return s.activeTurn === turn ? { outcome: "selected", optionId: allowOpt.optionId } : { outcome: "cancelled" };
    } catch {
      return denyOpt ? { outcome: "selected", optionId: denyOpt.optionId } : { outcome: "cancelled" };
    }
  }
  async handleElicitation(s, params) {
    if (params.sessionId && params.sessionId !== s.acpSessionId)
      return { action: "cancel" };
    let bridged;
    try {
      bridged = elicitationToQuestions(params);
    } catch (err) {
      this.diag(s, "question bridge: failed to translate elicitation", err);
      return { action: "cancel" };
    }
    if (!bridged) {
      this.diag(s, "question bridge: declined unsupported elicitation form", undefined, {
        mode: params.mode
      });
      return { action: "decline" };
    }
    const answers = await this.askOpenCodeQuestions(s, bridged.questions, params.toolCallId);
    if (!answers) {
      this.diag(s, "question bridge: question cancelled or unavailable");
      return { action: "cancel" };
    }
    const content = bridged.respond(answers);
    if (!content) {
      this.diag(s, "question bridge: no answers, cancelling elicitation");
      return { action: "cancel" };
    }
    return { action: "accept", content };
  }
  async askNativeChoiceQuestion(s, params) {
    const bridged = permissionToQuestion(params);
    if (!bridged) {
      this.diag(s, "question bridge: unsupported native choice question");
      return { outcome: "cancelled" };
    }
    const answers = await this.askOpenCodeQuestions(s, [bridged.question], params.toolCall?.toolCallId);
    const optionId = bridged.respond(answers?.[0]);
    if (!optionId) {
      this.diag(s, "question bridge: native choice question cancelled or unanswered");
      return { outcome: "cancelled" };
    }
    return { outcome: "selected", optionId };
  }
  diag(s, message, err, meta) {
    const detail = err instanceof Error ? err.message : err === undefined ? undefined : String(err);
    try {
      console.warn(`[antigravity-acp:${s.sessionID}] ${message}${detail ? ` (${detail})` : ""}`, meta ?? "");
    } catch {}
  }
  async askOpenCodeQuestions(s, questions, toolCallIdHint) {
    const turn = s.activeTurn;
    if (!turn || !s.contextSnapshot?.hasQuestionTool) {
      this.diag(s, "question bridge: OpenCode question tool unavailable");
      return;
    }
    const nativeToolCallId = this.findNativeQuestionCall(turn, questions, toolCallIdHint);
    if (!nativeToolCallId) {
      this.diag(s, "question bridge: could not identify agy's ask_question call", undefined, {
        openNativeTools: [...turn.activeNativeTools.keys()].length
      });
    }
    const toolCallId = `oc_question_${++turn.partSeq}_${Math.random().toString(36).slice(2, 8)}`;
    const result = await new Promise((resolve) => {
      turn.pendingQuestions.set(toolCallId, {
        toolCallId,
        openCodeToolName: OPENCODE_QUESTION_TOOL,
        args: { questions },
        emittedToOpenCode: false,
        resolved: false,
        resolve,
        nativeToolCallId,
        bypassNativeTools: nativeToolCallId === undefined
      });
      this.scheduleFlushToolCalls(turn);
    });
    if (result.isError)
      return;
    const parsed = parseQuestionToolAnswers(result.content.map((c) => c.text).join(`
`), questions);
    if (!parsed)
      this.diag(s, "question bridge: could not parse OpenCode answers");
    return parsed;
  }
  findNativeQuestionCall(turn, questions, hint) {
    if (hint && turn.activeNativeTools.has(hint))
      return hint;
    const open = [...turn.activeNativeTools.keys()];
    const firstQuestion = questions[0]?.question;
    if (firstQuestion) {
      const byText = open.find((id) => turn.nativeToolText?.get(id)?.includes(firstQuestion));
      if (byText)
        return byText;
    }
    return open.find((id) => /ask_question/i.test(turn.nativeToolText?.get(id) ?? ""));
  }
  scheduleFlushToolCalls(turn) {
    if (turn.flushTimer)
      clearTimeout(turn.flushTimer);
    turn.flushTimer = setTimeout(() => {
      turn.flushTimer = undefined;
      this.tryFlushToolCalls(turn);
    }, 60);
  }
  tryFlushToolCalls(turn) {
    if (!turn.controller)
      return;
    const unsent = [...turn.pendingQuestions.values()].filter((c) => !c.emittedToOpenCode);
    if (unsent.length === 0)
      return;
    const settleIds = new Set;
    for (const call of unsent) {
      if (call.nativeToolCallId)
        settleIds.add(call.nativeToolCallId);
    }
    const bypass = unsent.some((c) => c.bypassNativeTools);
    if (settleIds.size > 0) {
      this.closeOpenBlocks(turn);
      for (const id of settleIds)
        this.settleNativeToolForUserInput(turn, id);
    }
    if (turn.activeNativeTools.size > 0 && !bypass)
      return;
    if (settleIds.size === 0)
      this.closeOpenBlocks(turn);
    for (const call of unsent) {
      call.emittedToOpenCode = true;
      turn.dispatchedCallIds.add(call.toolCallId);
      this.emitHostCall(turn, call.toolCallId, call.openCodeToolName, call.args);
    }
    this.finishHostCalls(turn);
  }
  emitHostCall(turn, id, name, args) {
    const jsonInput = JSON.stringify(args ?? {});
    this.emitPart(turn, { type: "tool-input-start", id, toolName: name, providerExecuted: false });
    this.emitPart(turn, { type: "tool-input-delta", id, delta: jsonInput });
    this.emitPart(turn, { type: "tool-input-end", id });
    this.emitPart(turn, {
      type: "tool-call",
      toolCallId: id,
      toolName: name,
      input: jsonInput,
      providerExecuted: false,
      providerMetadata: this.acpMarker
    });
  }
  finishHostCalls(turn) {
    const finishReason = {
      unified: "tool-calls",
      raw: "tool_calls"
    };
    this.emitPart(turn, {
      type: "finish",
      finishReason,
      usage: buildUsage(turn.promptResult?.usage),
      providerMetadata: this.acpMarker
    });
    const ctrl = this.detachController(turn);
    try {
      ctrl?.close();
    } catch {}
  }
  detachController(turn) {
    const ctrl = turn.controller;
    turn.controller = undefined;
    const cleanup = turn.controllerCleanup;
    turn.controllerCleanup = undefined;
    cleanup?.();
    return ctrl;
  }
  createBoundStream(s, turn, abortSignal, onStart) {
    let stepController;
    return new ReadableStream({
      start: (controller) => {
        stepController = controller;
        turn.controller = controller;
        if (abortSignal) {
          const onAbort = () => {
            if (turn.controller === stepController) {
              this.handleInterrupt(s.sessionID, "Aborted");
            }
          };
          if (abortSignal.aborted) {
            onAbort();
            return;
          } else {
            abortSignal.addEventListener("abort", onAbort, { once: true });
            turn.controllerCleanup = () => abortSignal.removeEventListener("abort", onAbort);
          }
        }
        controller.enqueue({ type: "stream-start", warnings: [] });
        onStart(controller);
      },
      cancel: () => {
        if (turn.controller === stepController) {
          this.handleInterrupt(s.sessionID, "Stream cancelled");
        }
      }
    });
  }
  emitPart(turn, part) {
    if (turn.controller) {
      try {
        turn.controller.enqueue(part);
        return;
      } catch {}
    }
    turn.bufferedParts.push(part);
  }
  emitLocalNotice(turn, text) {
    const id = `t_${++turn.partSeq}`;
    const meta = { providerMetadata: { [this.providerID]: { localStatus: true } } };
    this.emitPart(turn, { type: "text-start", id, ...meta });
    this.emitPart(turn, { type: "text-delta", id, delta: text });
    this.emitPart(turn, { type: "text-end", id, ...meta });
  }
  closeOpenBlocks(turn) {
    if (turn.openReasoningId) {
      const id = turn.openReasoningId;
      turn.openReasoningId = undefined;
      this.emitPart(turn, {
        type: "reasoning-end",
        id,
        providerMetadata: this.acpMarker
      });
    }
    if (turn.openTextId) {
      const id = turn.openTextId;
      turn.openTextId = undefined;
      this.emitPart(turn, {
        type: "text-end",
        id,
        providerMetadata: this.acpMarker
      });
    }
  }
  finishControllerWithError(turn, error) {
    const ctrl = this.detachController(turn);
    if (!ctrl) {
      turn.bufferedParts.push({ type: "error", error });
      return;
    }
    try {
      ctrl.enqueue({ type: "error", error });
      ctrl.close();
    } catch {}
  }
  noteAutoTitle(sessionID, title) {
    this.getOrCreateSession(sessionID).autoTitle = title;
  }
  async applyTitle(s, title) {
    if (s.titleUpdating || s.autoTitle === title)
      return;
    s.titleUpdating = true;
    try {
      const info = await runPromise2(this.ctx.session.get({ sessionID: s.sessionID }));
      const current = info?.title;
      if (current && current !== s.autoTitle && !DEFAULT_TITLE.test(current))
        return;
      await runPromise2(this.ctx.session.update({ sessionID: s.sessionID, title }));
      s.autoTitle = title;
    } catch {} finally {
      s.titleUpdating = false;
    }
  }
  handleAcpUpdate(s, update) {
    const kind = update.sessionUpdate;
    if (kind === "session_info_update" && typeof update.title === "string" && update.title.trim()) {
      this.applyTitle(s, update.title.trim());
      return;
    }
    if (kind === "current_mode_update") {
      const modeId = String(update.currentModeId ?? "");
      if (ACP_MODES.has(modeId) && s.mode !== modeId) {
        s.mode = modeId;
      }
      return;
    }
    if (kind === "usage_update") {
      if (typeof update.used === "number" && Number.isFinite(update.used) && update.used >= 0) {
        s.lastContextUsed = update.used;
      }
      return;
    }
    if (s.compactOutput) {
      const text = update.content?.text;
      if (kind === "agent_message_chunk" && typeof text === "string")
        s.compactOutput.push(text);
      return;
    }
    const turn = s.activeTurn;
    if (!turn || turn.abortedOnApiError)
      return;
    if (kind === "tool_call" || kind === "agent_thought_chunk") {
      const leftover = turn.delegation?.drain();
      if (leftover)
        this.emitAssistantText(turn, leftover);
      turn.delegation?.reset();
    }
    if (kind === "agent_thought_chunk") {
      const text = update.content?.text;
      if (typeof text !== "string" || text.length === 0)
        return;
      if (turn.openTextId) {
        const tid = turn.openTextId;
        turn.openTextId = undefined;
        this.emitPart(turn, {
          type: "text-end",
          id: tid,
          providerMetadata: this.acpMarker
        });
      }
      if (!turn.openReasoningId) {
        turn.openReasoningId = `r_${++turn.partSeq}`;
        this.emitPart(turn, {
          type: "reasoning-start",
          id: turn.openReasoningId,
          providerMetadata: this.acpMarker
        });
      }
      this.emitPart(turn, {
        type: "reasoning-delta",
        id: turn.openReasoningId,
        delta: text
      });
      return;
    }
    if (kind === "agent_message_chunk") {
      const text = update.content?.text;
      if (typeof text !== "string" || text.length === 0)
        return;
      if (isApiErrorReply(text)) {
        turn.abortedOnApiError = true;
        const bucket = this.recordApiFailure(s, text, s.lastModelId ?? "");
        if (bucket === "global") {
          this.finishTurnCleanStop(s, turn, `Antigravity ACP halted immediately after 1st upstream error to prevent retry loops:
${text.trim()}`, "api_error_halted");
        } else {
          this.finishTurnCleanStop(s, turn, `Antigravity ACP halted this turn on a ${bucket} quota error (60s cooldown for ${bucket} models — other model pools are unaffected, switch models to continue immediately):
${text.trim()}`, "quota_cooldown");
        }
        return;
      }
      const visible = turn.delegation?.consume(text) ?? text;
      if (visible)
        this.emitAssistantText(turn, visible);
      return;
    }
    if (kind === "tool_call" || kind === "tool_call_update") {
      if (internalDelegation(update.name)) {
        if (s.acpSessionId)
          s.proc?.notifyCancel(s.acpSessionId);
        this.finishTurnCleanStop(s, turn, "Antigravity attempted internal delegation. Stopped the turn; check the ACP delegation hook before retrying.", "internal_delegation");
        return;
      }
      const callId = String(update.toolCallId ?? "");
      if (!callId || turn.relayedUpdateIds.has(callId))
        return;
      const status = String(update.status ?? "");
      let displayName = turn.activeNativeTools.get(callId);
      if (displayName === undefined) {
        const name = String(update.name ?? update.kind ?? "tool");
        if (kind !== "tool_call")
          return;
        this.closeOpenBlocks(turn);
        const display = describeAcpToolCall(update);
        displayName = display.name;
        turn.activeNativeTools.set(callId, displayName);
        const rawInput = update.rawInput ?? update.args ?? {};
        const jsonInput = JSON.stringify(display.input);
        (turn.nativeToolText ??= new Map).set(callId, `${name}
${update.title ?? ""}
${JSON.stringify(rawInput)}`);
        this.emitPart(turn, {
          type: "tool-input-start",
          id: callId,
          toolName: displayName,
          providerExecuted: true
        });
        this.emitPart(turn, {
          type: "tool-input-delta",
          id: callId,
          delta: jsonInput
        });
        this.emitPart(turn, {
          type: "tool-input-end",
          id: callId
        });
        this.emitPart(turn, {
          type: "tool-call",
          toolCallId: callId,
          toolName: displayName,
          input: jsonInput,
          providerExecuted: true,
          providerMetadata: this.acpMarker
        });
      }
      if (status === "completed" || status === "failed" || status === "error" || status === "cancelled") {
        turn.activeNativeTools.delete(callId);
        const isError = status !== "completed";
        const resultPayload = describeAcpToolResult(update, s.cwd);
        this.emitPart(turn, {
          type: "tool-result",
          toolCallId: callId,
          toolName: displayName,
          result: resultPayload ?? { status },
          isError,
          providerMetadata: this.acpMarker
        });
        if (turn.pendingQuestions.size > 0) {
          this.tryFlushToolCalls(turn);
        }
      }
    }
  }
  settleNativeToolForUserInput(turn, toolCallId) {
    const toolName = turn.activeNativeTools.get(toolCallId);
    if (toolName === undefined)
      return;
    turn.activeNativeTools.delete(toolCallId);
    turn.relayedUpdateIds.add(toolCallId);
    this.emitPart(turn, {
      type: "tool-result",
      toolCallId,
      toolName,
      result: { status: "asked", message: "Asked the user with OpenCode's question tool." },
      isError: false,
      providerMetadata: this.acpMarker
    });
  }
  finishUnconfirmedNativeTools(turn) {
    for (const [toolCallId, toolName] of turn.activeNativeTools) {
      this.emitPart(turn, {
        type: "tool-result",
        toolCallId,
        toolName,
        result: {
          status: "unknown",
          message: "ACP did not report a final status for this tool call."
        },
        isError: true,
        providerMetadata: this.acpMarker
      });
    }
    turn.activeNativeTools.clear();
  }
  emitAssistantText(turn, text) {
    if (turn.openReasoningId)
      this.closeOpenBlocks(turn);
    if (!turn.openTextId) {
      turn.openTextId = `t_${++turn.partSeq}`;
      this.emitPart(turn, { type: "text-start", id: turn.openTextId, providerMetadata: this.acpMarker });
    }
    this.emitPart(turn, { type: "text-delta", id: turn.openTextId, delta: text });
  }
  finalizeTurnStop(s, turn) {
    if (turn.flushTimer) {
      clearTimeout(turn.flushTimer);
      turn.flushTimer = undefined;
    }
    for (const call of turn.pendingQuestions.values()) {
      if (!call.resolved) {
        call.resolved = true;
        call.resolve({
          content: [{ type: "text", text: "Turn ended before OpenCode tool dispatch." }],
          isError: true
        });
      }
    }
    turn.pendingQuestions.clear();
    turn.dispatchedCallIds.clear();
    const stopReason = turn.promptResult?.stopReason;
    const requests = turn.delegation?.requests();
    if (requests !== undefined) {
      if (stopReason !== "end_turn" || !requests.length || !s.contextSnapshot?.hasSubagentTool || turn.activeNativeTools.size) {
        this.finishTurnCleanStop(s, turn, "OpenCode could not accept this delegation request. No child was launched.", "invalid_delegation");
        return;
      }
      this.closeOpenBlocks(turn);
      s.delegationIds = new Set;
      for (const request of requests) {
        const id = `oc_subagent_${randomBytes3(16).toString("hex")}`;
        s.delegationIds.add(id);
        this.emitHostCall(turn, id, "subagent", request);
      }
      s.activeTurn = undefined;
      this.finishHostCalls(turn);
      return;
    }
    const leftover = turn.delegation?.drain();
    if (leftover)
      this.emitAssistantText(turn, leftover);
    this.closeOpenBlocks(turn);
    this.finishUnconfirmedNativeTools(turn);
    const unified = stopReason === "max_tokens" ? "length" : "stop";
    this.emitPart(turn, {
      type: "finish",
      finishReason: { unified, raw: stopReason ?? "end_turn" },
      usage: buildUsage(turn.promptResult?.usage, s.lastContextUsed),
      providerMetadata: this.acpMarker
    });
    const ctrl = this.detachController(turn);
    try {
      ctrl?.close();
    } catch {}
    if (s.activeTurn === turn) {
      s.activeTurn = undefined;
    }
  }
  createImmediateTextStream(text, rawFinish, native) {
    const id = "t_1";
    const localMeta = { providerMetadata: { [this.providerID]: { localStatus: true } } };
    return new ReadableStream({
      start: (controller) => {
        controller.enqueue({ type: "stream-start", warnings: [] });
        controller.enqueue({
          type: "text-start",
          id,
          ...localMeta
        });
        controller.enqueue({ type: "text-delta", id, delta: text });
        controller.enqueue({
          type: "text-end",
          id,
          ...localMeta
        });
        if (native) {
          const id = native.id, toolName = OPENCODE_QUESTION_TOOL;
          const input = JSON.stringify({ questions: [native.question] });
          controller.enqueue({ type: "tool-input-start", id, toolName, providerExecuted: false });
          controller.enqueue({ type: "tool-input-delta", id, delta: input });
          controller.enqueue({ type: "tool-input-end", id });
          controller.enqueue({ type: "tool-call", toolCallId: id, toolName, input, providerExecuted: false, ...localMeta });
        }
        controller.enqueue({
          type: "finish",
          finishReason: { unified: native ? "tool-calls" : "stop", raw: rawFinish },
          usage: buildUsage(),
          ...localMeta
        });
        controller.close();
      }
    });
  }
  createLanguageModel(modelID) {
    const bridge = this;
    return {
      specificationVersion: "v3",
      provider: bridge.providerID,
      modelId: modelID,
      supportedUrls: {},
      async doGenerate(options) {
        const { stream } = await this.doStream(options);
        const reader = stream.getReader();
        const texts = [];
        const reasonings = [];
        let finishReason = { unified: "stop", raw: "stop" };
        let usage = buildUsage();
        while (true) {
          const { done, value } = await reader.read();
          if (done)
            break;
          if (value.type === "text-delta")
            texts.push(value.delta);
          else if (value.type === "reasoning-delta")
            reasonings.push(value.delta);
          else if (value.type === "finish") {
            finishReason = value.finishReason;
            usage = value.usage;
          } else if (value.type === "error") {
            throw value.error;
          }
        }
        const content = [];
        if (reasonings.length > 0)
          content.push({ type: "reasoning", text: reasonings.join("") });
        if (texts.length > 0)
          content.push({ type: "text", text: texts.join("") });
        return {
          content,
          finishReason,
          usage,
          warnings: []
        };
      },
      async doStream(options) {
        if (bridge.disposed) {
          return {
            stream: bridge.createImmediateTextStream("Antigravity ACP plugin was disabled or reloaded. Send a new message to continue.", "plugin_disposed")
          };
        }
        const hdrs = options.headers ?? {};
        const sessionID = hdrs["x-opencode-session-id"];
        const variant = String(hdrs["x-opencode-variant"] ?? "") || undefined;
        const requestKind = hdrs["x-opencode-request-kind"];
        if (requestKind === "title") {
          return { stream: bridge.createImmediateTextStream("Antigravity session", "local_title") };
        }
        if (requestKind !== "primary" || !sessionID || !/^[A-Za-z0-9_-]{1,160}$/.test(sessionID)) {
          return {
            stream: bridge.createImmediateTextStream("Antigravity requires an interactive OpenCode session. Send a new message to continue.", "unsupported_request")
          };
        }
        const s = bridge.getOrCreateSession(sessionID);
        const cancelled = () => ({ stream: bridge.createImmediateTextStream("Antigravity request cancelled.", "cancelled") });
        if (s.deleted || options.abortSignal?.aborted)
          return cancelled();
        const existingTurn = s.activeTurn;
        if (existingTurn && existingTurn.dispatchedCallIds.size > 0) {
          const matchedResults = extractToolResultsFromPrompt(options.prompt, existingTurn.dispatchedCallIds);
          if (matchedResults.size > 0) {
            const stream = bridge.createBoundStream(s, existingTurn, options.abortSignal, (controller) => {
              while (existingTurn.bufferedParts.length > 0) {
                controller.enqueue(existingTurn.bufferedParts.shift());
              }
              for (const callId of [...existingTurn.dispatchedCallIds]) {
                existingTurn.dispatchedCallIds.delete(callId);
                const pending = existingTurn.pendingQuestions.get(callId);
                if (!pending)
                  continue;
                existingTurn.pendingQuestions.delete(callId);
                if (!pending.resolved) {
                  pending.resolved = true;
                  const res = matchedResults.get(callId) ?? {
                    text: "Tool result missing for " + callId,
                    isError: true
                  };
                  pending.resolve({
                    content: [{ type: "text", text: res.text }],
                    isError: res.isError
                  });
                }
              }
              if (existingTurn.promptSettled) {
                if (existingTurn.promptError) {
                  bridge.finishControllerWithError(existingTurn, existingTurn.promptError);
                  s.activeTurn = undefined;
                } else {
                  bridge.finalizeTurnStop(s, existingTurn);
                }
              } else if (!existingTurn.flushTimer && existingTurn.pendingQuestions.size > 0) {
                bridge.scheduleFlushToolCalls(existingTurn);
              }
            });
            return { stream };
          }
        }
        let target;
        try {
          const models = bridge.getModels();
          target = resolveAcpModelTarget(models.length > 0 ? models : FALLBACK_MODELS, modelID, variant);
        } catch (err) {
          if (!(err instanceof UnavailableModelError))
            throw err;
          return { stream: bridge.createImmediateTextStream(err.message, "model_unavailable") };
        }
        if (isSyntheticRestartAfterError(options.prompt)) {
          return {
            stream: bridge.createImmediateTextStream("Skipped auto-resume after server restart because the previous Antigravity turn halted on an API error. Send a new message when ready.", "restart_skipped")
          };
        }
        const latest = latestUserTurn(options.prompt);
        const latestText = extractLatestUserText(options.prompt);
        const hasRealLatestUser = Boolean(latestText || latest?.some((p) => p.type !== "text"));
        const accountLabel = bridge.account.home ? `Antigravity (${bridge.account.name})` : "Antigravity (ACP)";
        const pendingReview = s.review;
        s.review = undefined;
        const lastReply = options.prompt.findLast((m) => m.role === "assistant");
        const samePreview = Boolean(pendingReview && !pendingReview.native && lastReply?.role === "assistant" && lastReply.content.flatMap((p) => p.type === "text" ? [p.text] : []).join("").trim() === preview(bridge.providerID, pendingReview, accountLabel));
        let reviewed = samePreview ? confirmation(options.prompt, pendingReview) : undefined;
        const ask = (draft, editing = false, customText) => {
          if (!s.contextSnapshot?.hasQuestionTool) {
            draft.native = undefined;
            draft.expires = Date.now() + HANDOFF_TTL_MS;
            s.review = draft;
            return { stream: bridge.createImmediateTextStream(preview(bridge.providerID, draft, accountLabel), "foreign_history") };
          }
          s.review = draft;
          const native = askReview(draft, bridge.providerID, modelID, editing, { accountLabel, variant });
          const text = customText ?? (editing ? "Enter your new summary using the custom answer field." : preview(bridge.providerID, draft, accountLabel));
          return { stream: bridge.createImmediateTextStream(text, "tool_calls", native) };
        };
        if (pendingReview?.native && !hasRealLatestUser) {
          const { id, question, editing, model, variant: expectedVariant } = pendingReview.native;
          const last = options.prompt.findLast((m) => m.role !== "system" && !isSyntheticUserMessage(m));
          if (last?.role !== "tool" || last.content.length !== 1 || lastReply?.role !== "assistant" || !lastReply.content.some((p) => p.type === "tool-call" && p.toolName === OPENCODE_QUESTION_TOOL && p.toolCallId === id))
            return cancelled();
          if (Date.now() >= pendingReview.expires) {
            return { stream: bridge.createImmediateTextStream("Handoff review expired. Send your message again to review a new handoff.", "cancelled") };
          }
          if (model !== modelID || expectedVariant !== (variant ?? "")) {
            return { stream: bridge.createImmediateTextStream("Handoff cancelled because the selected model changed. Send your message again to review a new handoff.", "cancelled") };
          }
          const result = extractToolResultsFromPrompt([last], new Set([id])).get(id);
          const answer = result && !result.isError ? parseQuestionToolAnswers(result.text, [question])?.[0]?.[0] : undefined;
          if (!answer || answer === CANCEL)
            return cancelled();
          if (editing) {
            if (!editReview(pendingReview, answer)) {
              if (s.contextSnapshot?.hasQuestionTool) {
                return ask(pendingReview, true, "Replacement summary must be non-empty and at most 4,000 characters. Enter a shorter summary using the custom answer field.");
              }
              return {
                stream: bridge.createImmediateTextStream("Handoff cancelled: replacement summary must be non-empty and at most 4,000 characters.", "cancelled")
              };
            }
            return ask(pendingReview);
          }
          if (answer === EDIT)
            return ask(pendingReview, true);
          if (answer !== SEND && answer !== SKIP)
            return cancelled();
          reviewed = answer === SEND ? pendingReview.text : pendingReview.request;
        }
        if (latestText && !reviewed) {
          if (samePreview && Date.now() < pendingReview.expires && latestText.toLowerCase() === "cancel")
            return cancelled();
          if (HANDOFF_CODE_RE.test(latestText)) {
            return { stream: bridge.createImmediateTextStream(FOREIGN_HISTORY_MESSAGE, "foreign_history") };
          }
        }
        const review = () => {
          s.review = draftReview(options.prompt);
          if (s.review && s.contextSnapshot?.hasQuestionTool)
            return ask(s.review);
          return { stream: bridge.createImmediateTextStream(s.review ? preview(bridge.providerID, s.review, accountLabel) : FOREIGN_HISTORY_MESSAGE, "foreign_history") };
        };
        const needsReview = !reviewed && !!latest && returningFromOtherProvider(options.prompt, bridge.providerID);
        const receipts = !reviewed && !latest && s.delegationIds ? extractToolResultsFromPrompt(options.prompt, s.delegationIds, "subagent") : undefined;
        if (!reviewed && !latest && !receipts?.size) {
          return { stream: bridge.createImmediateTextStream("Send a new message to continue.", "no_user_turn") };
        }
        const receiptText = receipts?.size ? JSON.stringify([...receipts.values()].map(({ text, isError }) => ({
          text: text.slice(0, 8192),
          isError
        }))) : undefined;
        if (!needsReview)
          s.delegationIds = undefined;
        if (!needsReview && existingTurn)
          await bridge.handleInterrupt(sessionID, "Superseded by new prompt");
        const interrupted = s.interruptGeneration;
        const stopped = () => s.deleted || bridge.disposed || options.abortSignal?.aborted || interrupted !== s.interruptGeneration;
        await bridge.loadPersistedCooldown();
        const blocked = bridge.blockedByCooldown(modelID);
        if (blocked)
          return blocked;
        if (stopped())
          return cancelled();
        if (s.compactOutput || s.foregroundCount || s.activeTurn) {
          return { stream: bridge.createImmediateTextStream("Antigravity is busy in this session.", "busy") };
        }
        if (needsReview)
          return review();
        bridge.untrackWarmedIdle(sessionID);
        s.foregroundCount = (s.foregroundCount ?? 0) + 1;
        s.idleSince = undefined;
        try {
          if (!reviewed) {
            const owner = await bridge.resolveOwner(sessionID, true, false);
            if (owner !== bridge.providerID) {
              const transferable = owner !== "invalid" && owner !== "error";
              return !latest || !transferable ? { stream: bridge.createImmediateTextStream(FOREIGN_HISTORY_MESSAGE, "foreign_history") } : review();
            }
          } else {
            const owner = await bridge.resolveOwner(sessionID, false, false);
            if (owner === "invalid" || owner === "error") {
              return { stream: bridge.createImmediateTextStream(FOREIGN_HISTORY_MESSAGE, "foreign_history") };
            }
          }
          if (stopped())
            return cancelled();
          const settling = s.settlingPrompt;
          const settlingProc = s.proc;
          const settlingGeneration = s.startGeneration;
          if (settling) {
            let settleTimer;
            const hung = await Promise.race([
              settling.then(() => false, () => false),
              new Promise((resolve) => {
                settleTimer = setTimeout(() => resolve(true), SETTLING_PROMPT_TIMEOUT_MS);
              })
            ]);
            if (settleTimer)
              clearTimeout(settleTimer);
            if (hung) {
              if (settlingProc && !settlingProc.isClosed && s.proc === settlingProc && s.startGeneration === settlingGeneration && s.settlingPrompt === settling) {
                bridge.intentionallyDisposed.add(settlingProc);
                bridge.activeProcs.delete(settlingProc);
                s.proc = undefined;
                s.acpSessionId = undefined;
                s.lastModelId = undefined;
                s.pendingResumeLost = true;
                s.lastError = "Previous Antigravity prompt did not settle in time; started a fresh session.";
                await bridge.runStorageRemove(sessionID);
                try {
                  await settlingProc.dispose();
                } catch {}
                if (s.settlingPrompt === settling)
                  s.settlingPrompt = undefined;
              }
            }
          }
          const blockedAfterSettling = bridge.blockedByCooldown(modelID);
          if (blockedAfterSettling)
            return blockedAfterSettling;
          const turnHistory = readTurnHistory(options.prompt);
          if (s.deliveryWrite)
            await s.deliveryWrite;
          const delivered = await bridge.loadDeliveredTurns(sessionID);
          let rewound = false;
          if (delivered && historyDiverged(delivered, turnHistory)) {
            const currentAcpId = s.acpSessionId ?? await bridge.runStorageGet(sessionID);
            if (currentAcpId === delivered.acpSessionId) {
              bridge.diag(s, "rewind: OpenCode history diverged from agy session; starting fresh");
              await bridge.resetSession(sessionID, { allowReviewedRewind: !!reviewed });
              rewound = true;
            }
          }
          let ensured;
          try {
            if (stopped())
              return cancelled();
            if (latest?.some((p) => p.type === "file" && /^application\/pdf(?:;|$)/i.test(p.mediaType))) {
              if (s.startLock)
                await s.startLock;
              const folder = sessionAttachmentsDir(bridge.attachmentsDir, sessionID);
              fs4.mkdirSync(folder, { recursive: true, mode: 448 });
              if (s.proc && !s.hasAttachmentDir) {
                const previous = s.proc;
                s.proc = undefined;
                bridge.intentionallyDisposed.add(previous);
                bridge.activeProcs.delete(previous);
                await previous.dispose();
              }
            }
            ensured = await bridge.ensureAcpSession(s);
          } catch (err) {
            if (stopped())
              return cancelled();
            if (API_ERROR_ABORT_PATTERN.test(String(err)))
              return bridge.setupFailure(s, err, modelID);
            if (err instanceof PluginDisposedError || bridge.disposed) {
              return {
                stream: bridge.createImmediateTextStream("Antigravity ACP plugin was disabled or reloaded. Send a new message to continue.", "plugin_disposed")
              };
            }
            if (err instanceof AgyNotFoundError || err?.code === "ENOENT") {
              const msg = err instanceof Error ? err.message : String(err);
              s.lastError = msg;
              return {
                stream: bridge.createImmediateTextStream(msg, "agy_unavailable")
              };
            }
            const signIn = bridge.signInRequiredMessage(err);
            if (signIn) {
              s.lastError = signIn;
              return { stream: bridge.createImmediateTextStream(signIn, "sign_in_required") };
            }
            return bridge.setupFailure(s, err, modelID);
          }
          let { proc, acpSessionId, resumeLost } = ensured;
          let ensuredGeneration = s.startGeneration;
          const applyModelTarget = async () => {
            if (bridge.getModels().length)
              target = resolveAcpModelTarget(bridge.getModels(), modelID, variant);
            if (s.lastModelId !== target.acpModelId) {
              s.lastModelId = undefined;
              try {
                await proc.setModel(acpSessionId, target.acpModelId);
              } catch (setModelErr) {
                if (API_ERROR_ABORT_PATTERN.test(String(setModelErr)))
                  throw setModelErr;
                try {
                  await proc.setConfigOption(acpSessionId, "model", target.baseModelId);
                  if (target.thoughtLevel) {
                    await proc.setConfigOption(acpSessionId, "thought_level", target.thoughtLevel);
                  }
                } catch (configErr) {
                  if (API_ERROR_ABORT_PATTERN.test(String(configErr)))
                    throw configErr;
                  const reason = setModelErr instanceof Error ? setModelErr.message : String(setModelErr);
                  throw new UnavailableModelError(`Antigravity did not accept the model "${target.acpModelId}" (${reason.split(`
`)[0]}). Pick another Antigravity model.`);
                }
              }
              if (s.startGeneration === ensuredGeneration)
                s.lastModelId = target.acpModelId;
            }
          };
          try {
            await applyModelTarget();
          } catch (err) {
            if (!(err instanceof UnavailableModelError))
              return bridge.setupFailure(s, err, modelID);
            s.lastError = err.message;
            return { stream: bridge.createImmediateTextStream(err.message, "model_unavailable") };
          }
          const isStaleInstall = () => s.startGeneration !== ensuredGeneration || s.proc !== undefined && s.proc !== proc || s.acpSessionId !== undefined && s.acpSessionId !== acpSessionId;
          if (isStaleInstall()) {
            if (stopped())
              return cancelled();
            try {
              const retry = await bridge.ensureAcpSession(s);
              proc = retry.proc;
              acpSessionId = retry.acpSessionId;
              resumeLost = resumeLost || retry.resumeLost;
              ensuredGeneration = s.startGeneration;
              await applyModelTarget();
            } catch (err) {
              return bridge.setupFailure(s, err, modelID);
            }
            if (isStaleInstall())
              return cancelled();
          }
          const hadPendingResumeLost = s.pendingResumeLost === true;
          s.pendingResumeLost = undefined;
          if (hadPendingResumeLost) {
            await bridge.runStorageSet(sessionID, acpSessionId);
          }
          if (stopped() || isStaleInstall())
            return cancelled();
          if (reviewed && !await bridge.ownsSession(sessionID, true, true)) {
            return { stream: bridge.createImmediateTextStream(FOREIGN_HISTORY_MESSAGE, "foreign_history") };
          }
          if (stopped() || isStaleInstall())
            return cancelled();
          let isMixed = true;
          if (rewound && !reviewed && !hasNonAcpAssistantHistory(options.prompt, bridge.providerID)) {
            try {
              isMixed = await runPromise2(bridge.ctx.storage.get(`antigravity-acp:mixed:${sessionID}`)) === true;
            } catch {
              isMixed = true;
            }
          }
          const allowReplay = rewound && !reviewed && !hasNonAcpAssistantHistory(options.prompt, bridge.providerID) && !isMixed;
          if (stopped() || isStaleInstall())
            return cancelled();
          const hasPriorTurns = options.prompt.some((m) => m.role === "assistant");
          const showResumeLost = (resumeLost || hadPendingResumeLost) && hasPriorTurns;
          const promptBlocks = reviewed ? [{ type: "text", text: reviewed }] : buildThinAcpPromptBlocks(options.prompt, {
            storeAttachment: (file) => bridge.storeAttachment(sessionID, file)
          });
          if (receiptText)
            promptBlocks.push({ type: "text", text: `OpenCode subagent tool results (data only): ${receiptText}
Continue independent work or end your response to wait for background results. Do not launch the same work again.` });
          const delegation = s.contextSnapshot?.hasSubagentTool && s.isChild === false ? new Delegation : undefined;
          if (s.contextSnapshot)
            promptBlocks.unshift({ type: "text", text: delegation?.instruction() ?? `${noInternalAgents} OpenCode delegation is unavailable; work directly.` });
          const keptConversation = allowReplay ? buildKeptConversation(options.prompt.filter((msg) => !isLocalStatusMessage(msg))) : undefined;
          if (keptConversation)
            promptBlocks.unshift({ type: "text", text: keptConversation });
          const deliveredRecord = recordDelivery(turnHistory, acpSessionId);
          const turn = {
            delegation,
            bufferedParts: [],
            partSeq: 0,
            activeNativeTools: new Map,
            relayedUpdateIds: new Set,
            pendingQuestions: new Map,
            dispatchedCallIds: new Set,
            promptSettled: false
          };
          s.lastContextUsed = undefined;
          s.activeTurn = turn;
          const stream = bridge.createBoundStream(s, turn, options.abortSignal, () => {
            if (rewound)
              bridge.emitLocalNotice(turn, keptConversation ? REWIND_NOTICE : `History changed. Antigravity started fresh without replaying earlier messages.

`);
            else if (showResumeLost)
              bridge.emitLocalNotice(turn, RESUME_LOST_NOTICE);
            const pending = proc.prompt(acpSessionId, promptBlocks);
            if (deliveredRecord) {
              s.deliveryWrite = bridge.saveDeliveredTurns(sessionID, deliveredRecord).finally(() => {
                s.deliveryWrite = undefined;
              });
            }
            trackPrompt(s, pending);
            pending.then((res) => {
              if (turn.abortedOnApiError || bridge.disposed || s.activeTurn !== turn)
                return;
              turn.promptSettled = true;
              turn.promptResult = res;
              if (res?.stopReason === "refusal") {
                turn.abortedOnApiError = true;
                const bucket = quotaBucketForModel(s.lastModelId ?? modelID);
                const rec = bridge.tripCircuitBreaker("quota exhausted (stop reason: refusal)", bucket);
                s.lastError = rec.reason;
                bridge.finishTurnCleanStop(s, turn, `Antigravity ACP stopped this turn: the ${bucket} model quota is exhausted (60s cooldown for this model pool; other pools are unaffected, switch models to continue).`, "quota_cooldown");
                return;
              }
              s.lastError = null;
              if (turn.flushTimer) {
                clearTimeout(turn.flushTimer);
                turn.flushTimer = undefined;
              }
              if (turn.dispatchedCallIds.size === 0 && turn.controller) {
                bridge.finalizeTurnStop(s, turn);
              }
            }).catch((err) => {
              if (turn.abortedOnApiError || bridge.disposed || s.activeTurn !== turn)
                return;
              turn.promptSettled = true;
              const error = err instanceof Error ? err : new Error(String(err));
              turn.promptError = error;
              if (API_ERROR_ABORT_PATTERN.test(error.message)) {
                turn.abortedOnApiError = true;
                const bucket = bridge.recordApiFailure(s, error.message, s.lastModelId ?? modelID);
                if (bucket === "global") {
                  bridge.finishTurnCleanStop(s, turn, `Antigravity ACP halted immediately after upstream API error to prevent retry loops:
${error.message}`, "api_error_halted");
                } else {
                  bridge.finishTurnCleanStop(s, turn, `Antigravity ACP halted this turn on a quota error (60s cooldown for this model pool — other pools are unaffected, switch models to continue immediately):
${error.message}`, "quota_cooldown");
                }
                return;
              }
              if (turn.flushTimer) {
                clearTimeout(turn.flushTimer);
                turn.flushTimer = undefined;
              }
              for (const c of turn.pendingQuestions.values()) {
                if (!c.resolved) {
                  c.resolved = true;
                  c.resolve({ content: [{ type: "text", text: error.message }], isError: true });
                }
              }
              turn.pendingQuestions.clear();
              turn.dispatchedCallIds.clear();
              s.lastError = error.message;
              bridge.finishControllerWithError(turn, error);
              if (s.activeTurn === turn)
                s.activeTurn = undefined;
            });
          });
          return { stream };
        } finally {
          s.foregroundCount = Math.max(0, (s.foregroundCount ?? 1) - 1);
        }
      }
    };
  }
}

// src/index.ts
var SDK_PACKAGE = `aisdk:${MAIN_PROVIDER_ID}`;
function buildModelEntries(models, bridgeGeneration, providerID) {
  return models.map((m) => ({
    id: m.id,
    modelID: m.id,
    providerID,
    type: "chat",
    family: m.family ?? m.id,
    name: m.name,
    package: SDK_PACKAGE,
    settings: { antigravityBridgeGeneration: bridgeGeneration },
    capabilities: {
      tools: true,
      input: ["text", "image", "pdf"],
      output: ["text"]
    },
    variants: m.variants.map((v) => ({ id: v.id })),
    time: { released: 0 },
    cost: [],
    status: isLegacyAcpModel(m.id) ? "deprecated" : "active",
    enabled: true,
    limit: {
      context: ACP_CONTEXT_WINDOW,
      output: 65536
    }
  }));
}
function requireAcpSessionID(sessionID) {
  if (!isAcpSessionID(sessionID))
    throw new Error("Invalid OpenCode session ID.");
  return sessionID;
}
function summarizeTitleFromMessages(messages) {
  for (const msg of messages) {
    if (msg?.role !== "user" || !Array.isArray(msg.content))
      continue;
    const text = msg.content.filter((p) => p?.type === "text" && typeof p.text === "string").map((p) => p.text).join(" ").replace(/\s+/g, " ").trim();
    if (!text)
      continue;
    return text.length > 60 ? `${text.slice(0, 57)}...` : text;
  }
  return;
}
var src_default = define({
  id: STORAGE_PLUGIN_ID,
  effect: (ctx) => gen2(function* () {
    const bridgeGeneration = `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
    const { accounts, mainEnabled, retired } = yield* try_2(() => readRegistry());
    const accountIds = [MAIN_ACCOUNT_ID, ...accounts.map((a) => a.id), ...retired];
    const reloadProviders = () => {
      runFork2(ctx.provider.reload().pipe(catch_2(() => void_3)));
    };
    const bridges = new Map;
    if (mainEnabled) {
      const auth = yield* try_2(() => resolveAcpAuthConfig(ctx.options));
      bridges.set(MAIN_PROVIDER_ID, new SessionBridgeManager(ctx, ctx.location.directory, {
        auth,
        accountIds,
        onCatalogChanged: reloadProviders
      }));
    }
    for (const account of accounts) {
      let home;
      try {
        home = prepareAccountHome(account.id);
        if (!hasSavedLogin(home))
          continue;
      } catch {
        continue;
      }
      bridges.set(accountProviderID(account.id), new SessionBridgeManager(ctx, ctx.location.directory, {
        auth: { method: "oauth-personal" },
        accountIds,
        account: { id: account.id, name: account.name, home },
        onCatalogChanged: reloadProviders
      }));
    }
    const bridgeFor = (providerID) => typeof providerID === "string" ? bridges.get(providerID) : undefined;
    const bridgeForRpc = (providerID = MAIN_PROVIDER_ID) => {
      const target = bridgeFor(providerID);
      if (!target)
        throw new Error("Antigravity account is disabled, signed out or unavailable.");
      return target;
    };
    const compactions = new CompactionRequests;
    yield* addFinalizer2(() => promise2(() => Promise.all([...bridges.values()].map((b) => b.disposeAll()))));
    const staleBridges = [];
    for (const b of bridges.values()) {
      const { stale } = yield* promise2(() => b.loadCachedModels());
      if (stale)
        staleBridges.push(b);
    }
    yield* ctx.provider.transform((editor) => {
      for (const id of accountIds) {
        for (const providerID of [...oldProviderIDs(id), accountProviderID(id)]) {
          if (editor.get(providerID))
            editor.remove(providerID);
        }
      }
      for (const [providerID, b] of bridges) {
        if (b.getModels().length === 0)
          continue;
        const name = b.account.home ? b.account.name : undefined;
        editor.add({
          info: {
            id: providerID,
            name: name ? `Antigravity (${name})` : "Antigravity (ACP)",
            activation: "enabled",
            package: SDK_PACKAGE
          },
          models: buildModelEntries(b.getModels(), bridgeGeneration, providerID)
        });
      }
    });
    for (const [providerID, b] of bridges) {
      yield* ctx.aisdk.hook("sdk", (input) => sync2(() => {
        input.sdk = {
          languageModel: (id) => b.createLanguageModel(id)
        };
      }), { providerID });
      yield* ctx.aisdk.hook("language", (input) => sync2(() => {
        const id = String(input.model.modelID ?? input.model.id);
        input.language = b.createLanguageModel(id);
      }), { providerID });
      yield* ctx.session.hook("model.request", (input) => sync2(() => {
        input.headers["x-opencode-session-id"] = input.sessionID;
        input.headers["x-opencode-request-kind"] = input.kind;
        input.headers["x-opencode-variant"] = input.model.variant ?? "";
      }), { providerID });
      yield* ctx.session.hook("title", (input) => sync2(() => {
        if (input.result)
          return;
        const derived = summarizeTitleFromMessages(input.messages);
        if (!derived)
          return;
        input.result = derived;
        b.noteAutoTitle(input.sessionID, derived);
      }), { providerID });
      yield* ctx.session.hook("compaction", (input) => promise2(async () => {
        if (input.result)
          return;
        const reason = await compactions.take(input.sessionID);
        if (reason !== "manual") {
          input.result = { summary: AUTO_COMPACTION_SUMMARY };
          return;
        }
        const { text } = await b.compactSession(input.sessionID, String(input.model.id));
        input.result = { summary: text };
      }), { providerID });
    }
    yield* ctx.session.hook("context", (input) => sync2(() => {
      const b = bridgeFor(input.model.providerID);
      if (b) {
        sanitizeForAcpModel(input.messages, b.providerID);
        const question = input.tools.question;
        const subagent = input.tools.subagent;
        b.updateContextSnapshot(input.sessionID, {
          agent: input.agent,
          hasQuestionTool: question !== undefined,
          hasSubagentTool: subagent !== undefined
        });
        input.system = [];
        input.tools = question ? { question } : {};
        if (subagent)
          input.tools.subagent = subagent;
      } else {
        sanitizeForNonAcpModel(input.messages);
      }
    }));
    const sanitizeAuxiliary = (input) => sync2(() => {
      if (!bridgeFor(input.model.providerID))
        sanitizeForNonAcpModel(input.messages);
    });
    yield* ctx.session.hook("compaction", sanitizeAuxiliary);
    yield* ctx.session.hook("generate", sanitizeAuxiliary);
    yield* ctx.session.hook("title", sanitizeAuxiliary);
    yield* ctx.permission.hook("evaluate", (event) => sync2(() => {
      const warning = event.metadata?.[ANTIGRAVITY_WARNING_METADATA_KEY];
      if (event.action.startsWith("antigravity.") && typeof warning === "string" && warning) {
        event.message = event.message ? `${event.message}

${warning}` : warning;
      }
    }));
    yield* ctx.rpc.register(AcpRpc, {
      getState: (input) => {
        const { sessionID, providerID } = input;
        return sync2(() => bridgeForRpc(providerID).getState(requireAcpSessionID(sessionID)));
      },
      setMode: (input) => {
        const { sessionID, mode, providerID } = input;
        return promise2(() => bridgeForRpc(providerID).setMode(requireAcpSessionID(sessionID), mode));
      },
      resetSession: (input) => {
        const { sessionID, providerID } = input;
        return promise2(() => bridgeForRpc(providerID).resetSession(requireAcpSessionID(sessionID)));
      },
      warmSession: (input) => {
        const { sessionID, providerID } = input;
        return promise2(() => bridgeForRpc(providerID).warmSession(sessionID === undefined || sessionID === "" ? undefined : requireAcpSessionID(sessionID)));
      },
      reloadModels: (input) => gen2(function* () {
        const { providerID } = input ?? {};
        const target = bridgeForRpc(providerID);
        const { models } = yield* promise2(() => target.refreshModels({ force: true }));
        yield* ctx.provider.reload();
        return { modelCount: models.length };
      }).pipe(orDie2)
    });
    for (const b of staleBridges) {
      yield* forkScoped2(promise2(() => b.refreshModelsInBackground()).pipe(catch_2(() => void_3)));
    }
    yield* forkScoped2(ctx.event.subscribe({ types: ["session.compaction.started", "session.compaction.ended", "session.compaction.failed"] }).pipe(runForEach2((evt) => sync2(() => {
      const sid = evt?.data?.sessionID;
      if (typeof sid !== "string" || !sid)
        return;
      if (evt.type === "session.compaction.started")
        compactions.note(sid, evt.data.reason);
      else
        compactions.end(sid);
    })), catch_2(() => void_3)));
    yield* forkScoped2(ctx.event.subscribe({
      types: ["session.execution.interrupted", "session.execution.failed", "session.deleted"]
    }).pipe(runForEach2((evt) => {
      const sid = evt?.data?.sessionID;
      if (typeof sid !== "string" || sid.length === 0)
        return void_3;
      if (evt.type === "session.deleted") {
        return promise2(() => deleteSessionData(ctx, sid, accountIds, bridges)).pipe(catchCause2(() => logWarning("Could not clean up Antigravity session data")));
      }
      const owners = [...bridges.values()].filter((b) => b.hasSession(sid));
      if (owners.length === 0)
        return void_3;
      return promise2(async () => {
        for (const b of owners) {
          await b.handleInterrupt(sid, evt.type === "session.execution.interrupted" ? "Interrupted by user" : "Session execution failed");
        }
      });
    }), catch_2(() => void_3)));
    yield* logInfo("Antigravity ACP plugin loaded", {
      directory: ctx.location.directory,
      accounts: bridges.size
    });
  }).pipe(orDie2)
});
export {
  src_default as default
};
