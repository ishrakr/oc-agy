// node_modules/@opencode/schema/dist/rpc.js
function define(definition) {
  const reserved = Object.values(definition.methods).flatMap((method) => Object.keys(method.errors ?? {})).find((name) => name.startsWith("rpc."));
  if (reserved)
    throw new Error(`RPC error names starting with "rpc." are reserved: ${reserved}`);
  return definition;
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
var AcpRpc = define({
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
export {
  AcpRpc,
  isAcpSessionID
};
