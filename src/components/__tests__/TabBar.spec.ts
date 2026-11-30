import { describe, expect, it, vi } from 'vitest'
import { mount, RouterLinkStub } from '@vue/test-utils'
import TabBar from '../TabBar.vue'

vi.mock('vue-router', async (orig) => ({
  ...(await orig<typeof import('vue-router')>()),
  useRoute: () => ({ path: '/' }),
}))

describe('TabBar', () => {
  it('Kartlar sekmesi yok, 4 sekme var', () => {
    const wrapper = mount(TabBar, { global: { stubs: { RouterLink: RouterLinkStub } } })
    const targets = wrapper.findAllComponents(RouterLinkStub).map((l) => l.props('to'))
    expect(targets).toEqual(['/', '/borclar', '/gelir-gider', '/ayarlar'])
    expect(wrapper.find('ul').classes()).toContain('grid-cols-4')
  })
})
