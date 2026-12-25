export const specs = ['qa/T-2/check.spec.mjs']
export const control = 'form'
export const mutations = [
  { id: 'noop', what: 'nothing broken' },
  {
    id: 'ticks-not-saved', ac: 'AC1', what: 'the list is saved without its ticks',
    init: `const set = Storage.prototype.setItem
      Storage.prototype.setItem = function (key, value) { set.call(this, key, value.replaceAll('"packed":true', '"packed":false')) }
      window.ticksNotSaved = true`,
    appliedWhen: 'window.ticksNotSaved === true',
    expectedCatchers: ['AC1:'],
  },
]
