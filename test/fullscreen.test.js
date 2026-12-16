import { describe, expect, it, vi } from 'vitest'
import { FullscreenController } from '../src/client/fullscreen.js'

function makeFakeDocument ({ supported = true, startFullscreen = false } = {}) {
  const listeners = new Map()
  const fake = {
    fullscreenEnabled: supported,
    fullscreenElement: null,
    addEventListener: vi.fn((type, handler) => {
      listeners.set(type, handler)
    }),
    removeEventListener: vi.fn((type) => {
      listeners.delete(type)
    }),
    dispatchChange: () => listeners.get('fullscreenchange')?.(),
    documentElement: {}
  }

  if (supported) {
    fake.documentElement.requestFullscreen = vi.fn(async () => {
      fake.fullscreenElement = fake.documentElement
    })
    fake.exitFullscreen = vi.fn(async () => {
      fake.fullscreenElement = null
    })
  }

  if (startFullscreen) {
    fake.fullscreenElement = fake.documentElement
  }

  return fake
}

describe('FullscreenController', () => {
  it('requires a document', () => {
    expect(() => new FullscreenController()).toThrow(TypeError)
  })

  it('detects support through requestFullscreen', () => {
    expect(new FullscreenController({ document: makeFakeDocument() }).isSupported).toBe(true)
    expect(new FullscreenController({ document: makeFakeDocument({ supported: false }) }).isSupported).toBe(false)
  })

  it('reports no support when the browser disables fullscreen', () => {
    const fake = makeFakeDocument()
    fake.fullscreenEnabled = false
    const controller = new FullscreenController({ document: fake })

    expect(controller.isSupported).toBe(false)
  })

  it('enters fullscreen through the Fullscreen API and notifies', async () => {
    const fake = makeFakeDocument()
    const onChange = vi.fn()
    const controller = new FullscreenController({ document: fake, onChange })

    const result = await controller.toggle()

    expect(fake.documentElement.requestFullscreen).toHaveBeenCalledTimes(1)
    expect(result).toBe(true)
    expect(controller.isFullscreen).toBe(true)
    expect(onChange).toHaveBeenLastCalledWith(true)
  })

  it('exits fullscreen when currently fullscreen', async () => {
    const fake = makeFakeDocument({ startFullscreen: true })
    const onChange = vi.fn()
    const controller = new FullscreenController({ document: fake, onChange })

    const result = await controller.toggle()

    expect(fake.exitFullscreen).toHaveBeenCalledTimes(1)
    expect(fake.documentElement.requestFullscreen).not.toHaveBeenCalled()
    expect(result).toBe(false)
    expect(onChange).toHaveBeenLastCalledWith(false)
  })

  it('rejects toggling when the API is unsupported', async () => {
    const controller = new FullscreenController({
      document: makeFakeDocument({ supported: false })
    })

    await expect(controller.toggle()).rejects.toThrow('not available')
  })

  it('propagates a rejected fullscreen request and does not notify', async () => {
    const fake = makeFakeDocument()
    fake.documentElement.requestFullscreen.mockRejectedValue(new Error('denied'))
    const onChange = vi.fn()
    const controller = new FullscreenController({ document: fake, onChange })

    await expect(controller.toggle()).rejects.toThrow('denied')
    expect(onChange).not.toHaveBeenCalled()
  })

  it('rejects exit when exitFullscreen is unavailable', async () => {
    const fake = makeFakeDocument({ startFullscreen: true })
    delete fake.exitFullscreen
    const controller = new FullscreenController({ document: fake })

    await expect(controller.toggle()).rejects.toThrow('cannot be exited')
  })

  it('attaches and detaches the fullscreenchange listener', () => {
    const fake = makeFakeDocument()
    const controller = new FullscreenController({ document: fake })

    expect(controller.attach()).toBe(controller)
    expect(fake.addEventListener).toHaveBeenCalledWith(
      'fullscreenchange',
      controller.handleFullscreenChange
    )

    fake.dispatchChange()

    expect(controller.detach()).toBe(controller)
    expect(fake.removeEventListener).toHaveBeenCalledWith(
      'fullscreenchange',
      controller.handleFullscreenChange
    )
  })

  it('notifies listeners when the browser changes fullscreen state', () => {
    const fake = makeFakeDocument()
    const onChange = vi.fn()
    const controller = new FullscreenController({ document: fake, onChange }).attach()

    fake.fullscreenElement = fake.documentElement
    fake.dispatchChange()

    expect(onChange).toHaveBeenCalledWith(true)
    expect(controller.isFullscreen).toBe(true)
  })
})
