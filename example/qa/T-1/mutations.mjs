export const specs = ['qa/T-1/check.spec.mjs']
export const control = 'form'
export const mutations = [
  { id: 'noop', what: 'nothing broken' },
  {
    id: 'list-hidden', ac: 'AC1', what: 'added items never show',
    css: 'ul{display:none!important}',
    appliedWhen: 'getComputedStyle(document.querySelector("ul")).display==="none"',
    expectedCatchers: ['AC1:'],
  },
  {
    id: 'message-hidden', ac: 'AC2', what: 'the message never shows',
    css: '[role=alert]{display:none!important}',
    appliedWhen: 'getComputedStyle(document.querySelector("[role=alert]")).display==="none"',
    expectedCatchers: ['AC2:'],
  },
]
