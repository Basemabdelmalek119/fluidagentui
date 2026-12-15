// The host owns navigation, components and foreground events. No platform imports.
import {createJourney, fieldVisible, JourneyInputError} from './journey.js'

export function createMobileSession({service, contract, submit, prepareReview}) {
  if (typeof submit !== 'function') throw new TypeError('Supply a trusted submit handler.')
  const flow = createJourney(service, contract, submit, prepareReview)
  const final = service.steps.length - 1
  if (final < 1 || service.steps[final].pattern !== 'confirmation' ||
      service.steps[final-1].pattern !== 'review' || !service.steps[final-1].endpoint ||
      service.steps.some((step,i) => i < final-1 && (step.endpoint || !['introduction','form'].includes(step.pattern))) ||
      service.steps[final].endpoint) {
    throw new Error('Mobile sessions require a single final review operation followed by confirmation.')
  }
  const listeners = new Set()
  let index = 0, busy = false, active = false, checked = false, error = null
  let draft = {}, visible = [], snapshot
  function populate(input) {
    const next = Object.create(null)
    visible = flow.step.fields.filter(field => {
      if (!fieldVisible(field, next)) return false
      if (field.kind !== 'copy') {
        const value = input[field.id] ?? field.value ?? (['files','checklist','rows'].includes(field.kind) ? [] : '')
        next[field.id] = Array.isArray(value) ? structuredClone(value) : value
      }
      return true
    })
    draft = {...next}
  }
  function emit() {
    snapshot = {step:flow.step, index, count:final+1, fields:visible, values:draft,
      reviewFields: index === final-1 ? flow.reviewFields : [],
      review: index === final-1 ? flow.review : [], receipt:flow.receipt,
      acknowledgement: index === final-1 ? service.reviewAcknowledgement : undefined,
      checked, busy, active, error, done:index === final, canBack:index > 0 && index < final && !busy && active}
    for (const notify of listeners) notify()
  }
  populate({})
  emit()
  return {
    subscribe(fn) {listeners.add(fn); return () => listeners.delete(fn)},
    getSnapshot: () => snapshot,
    setActive(value) {
      if (active === (value === true)) return
      active = value === true
      checked = false
      emit()
    },
    change(id, value) {
      if (!active || busy || index >= final-1 || !visible.some(f=>f.kind !== 'copy' && f.id === id)) return false
      populate({...draft, [id]:value})
      error = null
      emit()
      return true
    },
    acknowledge(value) {
      if (!active || busy || !snapshot.acknowledgement) return
      checked = value === true
      error = null
      emit()
    },
    back() {
      if (!snapshot.canBack) return false
      flow.back(draft)
      index--
      populate(flow.fieldValues())
      checked = false
      error = null
      emit()
      return true
    },
    async advance() {
      if (!active || busy || index === final) return false
      const review = index === final-1
      if (review && snapshot.acknowledgement && !checked) {
        error = {fieldId:'review-acknowledgement', message:'Please confirm the details first.'}
        emit()
        return false
      }
      const input = review ? {reviewAcknowledged:checked} : draft
      busy = true
      checked = false
      error = null
      emit()
      try {
        if (!active) return false
        await flow.advance(input)
        index++
        populate(flow.fieldValues())
        return true
      } catch (e) {
        error = e instanceof JourneyInputError ? {fieldId:e.fieldId, message:e.message} :
          {message:'Unable to verify the result. Check the status before trying again.'}
        return false
      } finally {
        busy = false
        emit()
      }
    }
  }
}
