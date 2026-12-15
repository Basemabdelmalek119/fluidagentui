import {validateRows} from './rows.js'
import {day,dateError} from './calendar.js'
import {checkConstraints} from './constraints.js'
import { validate } from './contract-mock.js';

export const acceptedFileTypes = field => field.fileKind === 'photo' ? ['image/jpeg'] : ['application/pdf', 'image/jpeg'];
export function fileSelectionError(field, files) {
  const accepted = acceptedFileTypes(field);
  if (!Array.isArray(files) || files.length > field.maxFiles ||
      files.some(file => typeof file?.name !== 'string' || !file.name.trim() ||
        !accepted.includes(file.type) ||
        !Number.isSafeInteger(file.size) || file.size < 1 || file.size > field.maxBytes)) {
    return field.label + (field.fileKind === 'photo' ? ': choose JPG photos within the stated limits.'
      : ': choose PDF or JPG files within the stated limits.');
  }
  return null;
}
export const freePinGap = 'This journey requires placing a pin at any location. The available map only supports preset locations.';

export class JourneyInputError extends Error {
  constructor(fieldId, message, options) {
    super(message, options);
    this.fieldId = fieldId;
  }
}

export const fieldRules = Object.freeze({
  'sa-mobile': Object.freeze({ example: '0500000000', accepts: value => /^05[0-9]{8}$/.test(value),
    message: 'Enter a 10-digit mobile number starting with 05.' }),
  'iso-date': Object.freeze({ example: '2030-05-12', accepts: value => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
    const date = new Date(value + 'T00:00:00Z');
    return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
  }, message: 'Enter a valid date in YYYY-MM-DD format.' }),
});

const patterns = Object.freeze({
  introduction: ['copy'],
  form: ['copy', 'text', 'longText', 'choice', 'files', 'checklist','rows'],
  review: ['copy'],
  confirmation: ['copy'],
});

export function compileService(service, contract) {
  if (!service?.title || !Array.isArray(service.steps) || !service.steps.length) {
    throw new Error('A service title and at least one step are required.');
  }
  const ids = new Set();
  return service.steps.map(step => {
    if (!step.id || ids.has(step.id) || !step.title || !step.source) {
      throw new Error('Each step needs a unique ID, title and source reference.');
    }
    ids.add(step.id);
    if (!Object.hasOwn(patterns, step.pattern)) {
      throw new Error(step.id + ': unsupported DLS pattern ' + step.pattern);
    }
    const preceding = new Map();
    const controls = (step.fields ?? []).map(field => {
      if (field.requiredWhen && (field.kind !== 'files' ||
          !preceding.get(field.requiredWhen.field)?.values?.some(([key]) => key && key === field.requiredWhen.equals))) {
        throw new Error(step.id + ': conditional attachment requires an earlier choice and valid option.');
      }
      if (field.when) {
        const condition = field.when
        const source = preceding.get(condition.field)
        const tests = ['equals', 'in', 'contains'].filter(k => Object.hasOwn(condition,k))
        const keys = tests[0] === 'in' ? condition.in : [condition[tests[0]]]
        if (tests.length !== 1 || !Array.isArray(keys) || !keys.length ||
            (tests[0] === 'contains') !== (source?.kind === 'checklist') ||
            !keys.every(v=>source?.values?.some(([id])=>id && id===v))) {
          throw new Error(step.id + ': condition requires an earlier choice and valid option.')
        }
      }
      if (field.kind === 'rows' && (!Array.isArray(field.columns) || !field.columns.length ||
          !Number.isSafeInteger(field.min) || !Number.isSafeInteger(field.max) || field.min < 0 ||
          field.max < Math.max(field.min,1) || (field.required && !field.min) ||
          new Set(field.columns.map(c=>c.id)).size !== field.columns.length ||
          !Array.isArray(field.unique) || field.unique.some(k=>!field.columns.some(c=>c.id===k)) ||
          field.columns.some(c=>!c.id || !c.label || !['text','enum'].includes(c.type) ||
            c.type === 'enum' && !c.options?.length))) throw new Error(step.id + ': invalid row schema.')
      if (field.apiType === 'boolean' && (field.kind !== 'choice' ||
          !field.values?.every(([key]) => ['', 'yes', 'no'].includes(key)))) {
        throw new Error(step.id + ': boolean fields require yes/no choices.');
      }
      if (field.advanceOn !== undefined && (field.kind !== 'choice' || !field.required ||
          !field.advanceOn || !field.values?.some(([key]) => key === field.advanceOn) ||
          typeof field.blockedMessage !== 'string' || !field.blockedMessage.trim())) {
        throw new Error(step.id + ': eligibility requires a required choice, allowed answer and explanation.');
      }
      if (field.kind === 'files' && (field.apiType !== 'array' ||
          !Number.isSafeInteger(field.maxFiles) || field.maxFiles < 1 ||
          !Number.isSafeInteger(field.maxBytes) || field.maxBytes < 1)) {
        throw new Error(step.id + ': attachments require an array and positive limits.');
      }
      if (field.fileKind !== undefined && (field.kind !== 'files' || field.fileKind !== 'photo')) {
        throw new Error(step.id + ': unsupported file requirement.');
      }
      if (field.map?.mode !== undefined && !['preset', 'free-pin'].includes(field.map.mode)) {
        throw new Error(step.id + ': unsupported map interaction mode.');
      }
      preceding.set(field.id, field);
      if (!patterns[step.pattern].includes(field.kind)) {
        throw new Error(step.id + ': unsupported field ' + field.kind);
      }
      if (field.validation !== undefined && (field.kind !== 'text' || !Object.hasOwn(fieldRules, field.validation))) {
        throw new Error(step.id + ': unsupported validation rule ' + field.validation);
      }
      if (!field.label || (field.kind !== 'copy' && !field.id)) {
        throw new Error(step.id + ': field is missing a label or ID.');
      }
      if (field.kind === 'checklist' && (!Array.isArray(field.values) || !Number.isSafeInteger(field.min) ||
          !Number.isSafeInteger(field.max) || field.min < 0 || field.max < 1 || field.min > field.max ||
          field.max > field.values.length || (field.required && !field.min) || !['integer','string'].includes(field.itemType))) {
        throw new Error(step.id + ': invalid checklist.');
      }
      if (field.kind === 'choice' && !field.values?.length) {
        throw new Error(step.id + ': choice field has no options.');
      }
      return { ...field };
    });
    const endpoint = step.endpoint;
    if (endpoint && (!/^\/(?!\/)/.test(endpoint.path) ||
      !Object.hasOwn(contract?.paths?.[endpoint.path] ?? {}, endpoint.method))) {
      throw new Error(step.id + ': endpoint is missing from the supplied contract.');
    }
    return { ...step, fields: controls };
  });
}

export function fieldVisible(field, values) {
  return !field.when || (field.when.in&&field.when.in.includes(values[field.when.field])) || (field.when.contains ? Array.isArray(values[field.when.field]) && values[field.when.field].includes(field.when.contains) : field.when.equals!==undefined&&values[field.when.field] === field.when.equals);
}

export function fileRequired(field, values) {
  return Boolean(field.required || (field.requiredWhen && values[field.requiredWhen.field] === field.requiredWhen.equals));
}

export function createJourney(service, contract, submit, prepareReview) {
  const steps = compileService(service, contract);
  const fieldsById = new Map();
  for (const step of steps) for (const field of step.fields) {
    if (field.kind === 'copy') continue;
    if (fieldsById.has(field.id)) throw new Error('Duplicate service field: ' + field.id);
    fieldsById.set(field.id, field);
  }
  const values = Object.create(null);
  const drafts = new Map();
  let index = 0;
  let pending = false;
  let receipt;
  let reviewToken;
  function submissionPayload(snapshot, acknowledged) {
    const payload = Object.fromEntries(Object.entries(snapshot).filter(([id, value]) => value !== '' && !fieldsById.get(id)?.local).map(([id, value]) =>
      [id, fieldsById.get(id)?.kind==='rows'?value.map(r=>r.data):fieldsById.get(id)?.kind === 'files' ? value.map(file => {
        const [property, filename] = fieldsById.get(id).filenameProperty?.split('[].') ?? [];
        if (!property) return file.name;
        return { [property]: filename ? [{ [filename]: file.name }] : file.name };
      }) :
        fieldsById.get(id)?.itemType === 'integer' ? value.map(Number) :
        fieldsById.get(id)?.apiType === 'boolean' ? value === 'yes' :
          fieldsById.get(id)?.apiType === 'integer' ? Number(value) : value]));
    for (const [id, value] of Object.entries(snapshot)) {
      const map = fieldsById.get(id)?.map;
      const point = map?.points.find(item => item.choice === value);
      if (point) {
        payload[map.latitudeProperty] = point.latitude;
        payload[map.longitudeProperty] = point.longitude;
      }
    }
    for (const { property, value } of service.reviewProfile ?? []) {
      if (property) payload[property] = value;
    }
    if (service.reviewAcknowledgementProperty && service.reviewAcknowledgement && acknowledged) {
      payload[service.reviewAcknowledgementProperty] = true;
    }
    return payload;
  }
  return {
    get step() { return steps[index]; },
    get receipt() { return receipt; },
    get review() {
      return this.reviewFields.map(({label,value})=>({label,value:String(value)}))
    },
    // Review rows with their field IDs, so composed screens can group answers by the step that collected them.
    get reviewFields() {
      return [...fieldsById.values()].filter(field => (field.inactive&&!fieldVisible(field,values))||Object.hasOwn(values, field.id) &&
        (Array.isArray(values[field.id]) ? values[field.id].length > 0 : values[field.id] !== ''))
        .flatMap(field => {
          if(field.inactive&&!fieldVisible(field,values))return [{id:field.id,label:field.label,value:field.inactive}]
          if(field.kind==='rows')return values[field.id].flatMap((r,i)=>field.columns.map(c=>({id:field.id,label:(field.rowLabel??field.label)+' '+(i+1)+' · '+c.label,value:c.options?.find(o=>o.id===r.data[c.id])?.label??r.data[c.id]})))
          if(field.calendar?.start)return [{id:field.id,label:field.label,value:values[field.id]},{id:field.id,label:'Inclusive days',value:day(values[field.id])-day(values[field.calendar.start])+1}]
          if(field.apiType==='integer'){
            const rule=field.limit, value=Number(values[field.id])
            const unit=rule?.facts?.[values[rule.catalog]]?.unit
            const row={id:field.id,label:unit?field.label+' ('+unit+')':field.label,value}
            if(field.sum)return [row,{id:field.id,label:field.totalLabel,value:value+Number(values[field.sum])}]
            return rule?.times?[row,{id:field.id,label:rule.label,value:value*Number(values[rule.times])}]:[row]
          }
          return [{ id: field.id, label: field.label,
          value: field.kind === 'checklist' ? values[field.id].map(id => field.values.find(([key]) => key === id)[1]).join(', ')
            : field.kind === 'files' ? values[field.id].map(file => file.name).join(', ')
            : field.values?.find(([key]) => key === values[field.id])?.[1] ?? values[field.id] }]});
    },
    fieldValues(draft = {}) {
      return structuredClone({ ...values, ...drafts.get(steps[index].id), ...draft });
    },
    back(draft = {}) {
      if (pending || receipt || index === 0) return;
      drafts.set(steps[index].id, { ...draft });
      index--;
    },
    async advance(input = {}) {
      if (pending || index === steps.length - 1) return;
      const step = steps[index];
      if (step.endpoint && service.reviewAcknowledgement && input.reviewAcknowledged !== true) {
        throw new JourneyInputError('review-acknowledgement', 'Confirm the acknowledgement before submitting.');
      }
      const changes = Object.create(null);
      for (const field of step.fields) {
        if (field.kind === 'copy' || !fieldVisible(field, changes)) continue;
        if (field.map?.mode === 'free-pin') throw new Error(freePinGap);
        if(field.kind==='rows'){
          const result=validateRows(field,input[field.id]??values[field.id])
          if(result.error)throw new JourneyInputError(field.id,result.error)
          changes[field.id]=result.clean
          continue
        }
        if (field.kind === 'checklist') {
          const selected = input[field.id] ?? values[field.id] ?? [];
          if (!Array.isArray(selected) || selected.length < field.min || selected.length > field.max ||
              new Set(selected).size !== selected.length || selected.some(id => !field.values.some(([key]) => key === id))) {
            const count = field.min === field.max ? 'exactly ' + field.max : field.min + ' to ' + field.max;
            const noun = field.max === 1 ? 'option' : 'different options';
            throw new JourneyInputError(field.id, field.label + ': select ' + count + ' ' + noun + '.');
          }
          if(field.exclusive&&selected.includes(field.exclusive)&&selected.length!==1)throw new JourneyInputError(field.id,'Choose the exclusive option by itself.')
          if (selected.length || field.required) changes[field.id] = [...selected];
          continue;
        }
        if (field.kind === 'files') {
          const files = input[field.id] ?? values[field.id] ?? [];
          const invalid = fileSelectionError(field, files);
          if (invalid) throw new JourneyInputError(field.id, invalid);
          if (fileRequired(field, changes) && !files.length) throw new JourneyInputError(field.id, field.label + ' is required.');
          changes[field.id] = files.map(({ name, type, size }) => ({ name, type, size }));
          continue;
        }
        const raw = Object.hasOwn(input, field.id) ? input[field.id] : values[field.id] ?? field.value ?? '';
        if (typeof raw !== 'string') throw new JourneyInputError(field.id, field.label + ': expected text.');
        const value = raw.trim();
        if (field.required && !value) throw new JourneyInputError(field.id, field.label + ' is required.');
        if (value && field.formatSchema) {
          try { validate(contract,field.formatSchema,value,field.label) }
          catch(error){ throw new JourneyInputError(field.id,error.message) }
        }
        if (value && field.requiredPrefix && !value.startsWith(field.requiredPrefix)) throw new JourneyInputError(field.id, field.label+' must begin with '+field.requiredPrefix);
        if (value && field.apiType === 'integer') {
          if (!/^-?[0-9]+$/.test(value)) throw new JourneyInputError(field.id, field.label + ': enter a whole number.');
          try {
            validate(contract, field.integerSchema, Number(value), field.label);
            if (field.limits) {
              const limit=new Map(field.limits).get(changes[field.when.field]);
              if (!Number.isSafeInteger(limit) || Number(value)>limit) throw Error(field.label + ': check the maximum for this selection.');
            }
          } catch (error) {
            throw new JourneyInputError(field.id, error.message, {cause:error});
          }
        }
        if (value && field.validation && !fieldRules[field.validation].accepts(value)) {
          throw new JourneyInputError(field.id, fieldRules[field.validation].message);
        }
        if (value && field.minLength && [...value].length < field.minLength) {
          throw new JourneyInputError(field.id, field.label + ' needs at least ' + field.minLength + ' characters.');
        }
        if (field.maxLength && [...value].length > field.maxLength) {
          throw new JourneyInputError(field.id, field.label + ' exceeds ' + field.maxLength + ' characters.');
        }
        if (field.kind === 'choice' && value && !field.values.some(([key]) => key === value)) {
          throw new JourneyInputError(field.id, field.label + ': select an available option.');
        }
        if (field.advanceOn && value !== field.advanceOn) throw new JourneyInputError(field.id, field.blockedMessage);
        changes[field.id] = value;
      }
      for (const field of step.fields) {
        if (!fieldVisible(field, changes)) continue
        for(const rule of field.catalogChecks??[]){
          const actual=rule.facts[changes[field.id]];
          if(!actual || actual!==(rule.equalsField?changes[rule.equalsField]:rule.equals)){
            throw new JourneyInputError(rule.equalsField||field.id,rule.message);
          }
        }
        if(field.calendar){
          const message=dateError(field,changes)
          if(message)throw new JourneyInputError(field.id,message)
        }
        if(field.limit){
          const rule=field.limit
          const value=Number(changes[field.id])*(rule.times?Number(changes[rule.times]):1)
          const max=rule.times?rule.max:rule.facts[changes[rule.catalog]]?.max
          if(!Number.isSafeInteger(value)||!Number.isSafeInteger(max)||value>max)throw new JourneyInputError(field.id,(rule.label||field.label)+' must not exceed '+max+'.')
        }
        const conflict=checkConstraints(field,changes)
        if(conflict)throw new JourneyInputError(...conflict)
      }
      for(const field of step.fields){
          if(field.setPolicy && fieldVisible(field, changes)){
            const selected=changes[field.id]??[]
            const rule=field.setPolicy.byId[changes[field.setPolicy.catalog]]
            if(!rule||rule.blocked||rule.max<selected.length||rule.only&&selected.some(x=>!rule.only.includes(x))||rule.requires&&!selected.includes(rule.requires))throw new JourneyInputError(field.id,'These choices are incompatible with the selected record. Review the available options.')
          }
      }
      if (step.endpoint) {
        pending = true;
        try {
          const payload = submissionPayload({ ...values, ...changes }, input.reviewAcknowledged === true);
          const approval = step.pattern === 'review' ? {
            confirmed: true,
            ...(reviewToken && { reviewToken }),
            acknowledged: input.reviewAcknowledged === true,
          } : undefined;
          receipt = await submit(step.endpoint, payload, approval);
        } finally {
          pending = false;
        }
      }
      const next = steps[index + 1];
      if (prepareReview && next.pattern === 'review' && next.endpoint) {
        const snapshot = { ...values };
        for (const field of step.fields) if (field.id) delete snapshot[field.id];
        Object.assign(snapshot, changes);
        pending = true;
        try {
          reviewToken = await prepareReview(next.endpoint, submissionPayload(snapshot, Boolean(service.reviewAcknowledgement)));
        } finally {
          pending = false;
        }
      }
      for (const field of step.fields) if (field.id) delete values[field.id];
      Object.assign(values, changes);
      drafts.delete(step.id);
      index++;
    },
  };
}
