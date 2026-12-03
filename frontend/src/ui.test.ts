import { describe, expect, it } from 'vitest'
import { instalarSkill } from './ui'

describe('instalarSkill', () => {
  it('saca el comando de la página de skills.sh', () => {
    expect(instalarSkill('https://skills.sh/pbakaus/impeccable/impeccable')).toBe('npx skills add pbakaus/impeccable --skill impeccable')
    expect(instalarSkill('https://www.skills.sh/mattpocock/skills')).toBe('npx skills add mattpocock/skills')
  })
  it('no inventa comandos para otros enlaces', () => {
    expect(instalarSkill('https://roadmap.sh/backend')).toBeNull()
    expect(instalarSkill('https://skills.sh/')).toBeNull()
    expect(instalarSkill('https://skills.sh/site/uizze.sh/ui-taste')).toBeNull()
    expect(instalarSkill('no es una url')).toBeNull()
  })
})
