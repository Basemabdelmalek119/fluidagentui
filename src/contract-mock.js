import { boundedFormat } from './bounded-format.js';
function validDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const time = Date.parse(value + 'T00:00:00Z');
  return Number.isFinite(time) && new Date(time).toISOString().slice(0, 10) === value;
}

function validDateTime(value) {
  const match = /^(\d{4}-\d{2}-\d{2})[Tt](?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:\.\d+)?(?:[Zz]|[+-](?:[01]\d|2[0-3]):[0-5]\d)$/.exec(value);
  return Boolean(match && match[0] === value && validDate(match[1]));
}

export function hasSupportedNonblankPattern(schema) {
  return schema?.type === 'string' && schema.pattern === '\\S';
}

export function validate(contract, schema, value, path, refs = []) {
  if (schema?.$ref) {
    const prefix = '#/components/schemas/';
    const key = schema.$ref.slice(prefix.length);
    if (!schema.$ref.startsWith(prefix) || refs.includes(key)) {
      throw new Error(path + ': unsupported schema reference.');
    }
    return validate(contract, contract.components?.schemas?.[key], value, path, [...refs, key]);
  }
  if (!schema) throw new Error(path + ': missing schema.');
  if (Array.isArray(schema.type) && schema.type.length === 2 && schema.type.includes('null') &&
      schema.type.every(type => typeof type === 'string') && schema.type.some(type => type !== 'null')) {
    return validate(contract, { ...schema, type: schema.type.find(type => type !== 'null'), nullable: true }, value, path, refs);
  }
  const numeric = schema.type === 'integer' || schema.type === 'number';
  const formats = schema.type === 'integer' ? ['int32', 'int64'] :
    numeric ? ['float', 'double'] : schema.type === 'string' ? ['date', 'date-time'] : [];
  const unsupported = ['oneOf', 'anyOf', 'allOf', 'not', 'uniqueItems', 'multipleOf',
    'minProperties', 'maxProperties', 'patternProperties', 'dependentRequired']
    .filter(key => Object.hasOwn(schema, key));
  if (Object.hasOwn(schema, 'pattern') && !hasSupportedNonblankPattern(schema) && !(schema.type === "string" && boundedFormat(schema.pattern))) unsupported.push('pattern');
  if (Object.hasOwn(schema, 'format') && !formats.includes(schema.format)) unsupported.push('format');
  if (unsupported.length) {
    throw new Error(path + ': mock cannot validate ' + unsupported.join(', ') + '.');
  }
  if (Object.hasOwn(schema, 'const') && (schema.const !== null && typeof schema.const === 'object' || value !== schema.const)) {
    throw new Error(path + ': expected the API constant.');
  }
  if (Array.isArray(schema.enum) && !schema.enum.includes(value)) {
    throw new Error(path + ': value is outside the API enum.');
  }
  if (schema.type === undefined && Object.hasOwn(schema, 'const')) return;
  if (value === null && schema.nullable) return;
  if (numeric) {
    if (!Number.isFinite(value) || (schema.type === 'integer' && !Number.isSafeInteger(value))) {
      throw new Error(path + ': expected a ' + schema.type + ' within JavaScript numeric precision.');
    }
    if ((schema.format === 'int32' && (value < -2147483648 || value > 2147483647)) ||
        value < schema.minimum || value > schema.maximum ||
        (schema.exclusiveMinimum === true && value === schema.minimum) ||
        (schema.exclusiveMaximum === true && value === schema.maximum) ||
        (typeof schema.exclusiveMinimum === 'number' && value <= schema.exclusiveMinimum) ||
        (typeof schema.exclusiveMaximum === 'number' && value >= schema.exclusiveMaximum)) {
      throw new Error(path + ': outside the API numeric range.');
    }
    return;
  }
  if (['string', 'boolean'].includes(schema.type)) {
    if (typeof value !== schema.type) throw new Error(path + ': expected a ' + schema.type + '.');
    if (schema.pattern && !hasSupportedNonblankPattern(schema) && !boundedFormat(schema.pattern)?.test(value)) throw new Error(path + ': invalid format.');
    if (hasSupportedNonblankPattern(schema) && !/\S/u.test(value)) {
      throw new Error(path + ': expected at least one non-whitespace character.');
    }
    if ((schema.format === 'date' && !validDate(value)) || (schema.format === 'date-time' && !validDateTime(value))) {
      throw new Error(path + ': invalid ' + schema.format + '.');
    }
    if (schema.type === 'string' && Number.isInteger(schema.minLength) && [...value].length < schema.minLength) {
      throw new Error(path + ': below API minimum length.');
    }
    if (schema.type === 'string' && Number.isInteger(schema.maxLength) && [...value].length > schema.maxLength) {
      throw new Error(path + ': exceeds API maximum length.');
    }
    return;
  }
  if (schema.type === 'array') {
    if (!Array.isArray(value) || (schema.minItems !== undefined && value.length < schema.minItems) ||
        (schema.maxItems !== undefined && value.length > schema.maxItems)) {
      throw new Error(path + ': invalid array length.');
    }
    value.forEach((item, index) => validate(contract, schema.items, item, path + '[' + index + ']', refs));
    return;
  }
  if (schema.type !== 'object') throw new Error(path + ': unsupported schema type ' + schema.type);
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error(path + ': expected an object.');
  for (const key of schema.required ?? []) {
    if (!Object.hasOwn(value, key)) throw new Error(path + '.' + key + ': required field missing.');
  }
  for (const [key, child] of Object.entries(value)) {
    if (Object.hasOwn(schema.properties ?? {}, key)) {
      validate(contract, schema.properties[key], child, path + '.' + key, refs);
    } else if (schema.additionalProperties === false) {
      throw new Error(path + '.' + key + ': unexpected field.');
    } else if (schema.additionalProperties && Object.keys(schema.additionalProperties).length) {
      validate(contract, schema.additionalProperties, child, path + '.' + key, refs);
    }
  }
}

export function validateContractRequest(contract, endpoint, fields) {
  const operation = contract.paths?.[endpoint.path]?.[endpoint.method];
  let request = fields;
  if (endpoint.container) {
    const wrapperFields = new Set(endpoint.wrapperFields ?? []);
    request = Object.fromEntries(Object.entries(fields).filter(([id]) => wrapperFields.has(id)));
    request[endpoint.container] = Object.fromEntries(Object.entries(fields).filter(([id]) => !wrapperFields.has(id)));
  }
  request = { ...operation?.['x-fluid-mock-request-defaults'], ...request };
  if (endpoint.method === 'get') {
    const parameters = new Map();
    for (const parameter of [...(contract.paths[endpoint.path]?.parameters ?? []), ...(operation?.parameters ?? [])]) {
      if (parameter.in !== 'query' || !parameter.name || !parameter.schema) {
        throw new Error('This read mock supports inline query parameters only.');
      }
      parameters.set(parameter.name, parameter);
    }
    for (const name of Object.keys(request)) {
      if (!parameters.has(name)) throw new Error('Undeclared read parameter: ' + name);
    }
    for (const [name, parameter] of parameters) {
      if (Object.hasOwn(request, name)) validate(contract, parameter.schema, request[name], 'query.' + name);
      else if (parameter.required) throw new Error('Missing required read parameter: ' + name);
    }
  } else validate(contract, operation?.requestBody?.content?.['application/json']?.schema, request, 'request');
}

export function createContractMock(contract) {
  return async (endpoint, fields) => {
    validateContractRequest(contract, endpoint, fields);
    const operation = contract.paths?.[endpoint.path]?.[endpoint.method];
    for (const [status, entry] of Object.entries(operation?.responses ?? {})) {
      if (!/^2\d\d$/.test(status)) continue;
      const response = entry.content?.['application/json'];
      if (!response) continue;
      const named = Object.values(response.examples ?? {}).find(example => Object.hasOwn(example, 'value'));
      const example = Object.hasOwn(response, 'example') ? response.example
        : named ? named.value : response.schema?.example;
      if (example === undefined) continue;
      const body = structuredClone(example);
      validate(contract, response.schema, body, 'response');
      const successPath = operation['x-fluid-success-path'];
      if (successPath) {
        const success = successPath.split('.').reduce((current, key) =>
          current != null && Object.hasOwn(current, key) ? current[key] : undefined, body);
        if (success !== true) throw new Error('The mock service did not accept the request. Try again.');
      }
      return { status: Number(status), body, reference: body?.reference ?? body?.output?.reference };
    }
    throw new Error('No successful JSON response example for ' + endpoint.path);
  };
}
