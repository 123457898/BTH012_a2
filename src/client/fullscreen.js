/**
 * A tiny wrapper around the browser Fullscreen API.
 *
 * Keeping the API behind this class makes the UI easy to test: tests can
 * provide a fake document with a requestFullscreen() mock instead of needing
 * a real browser window.
 */
export class FullscreenController {
  /**
   * @param {object} options Controller configuration.
   * @param {Document} options.document The document to control.
   * @param {(isFullscreen: boolean) => void} [options.onChange] Change callback.
   */
  constructor ({ document, onChange = () => {} } = {}) {
    if (!document) {
      throw new TypeError('FullscreenController needs a document.')
    }

    this.document = document
    this.onChange = onChange
    this.handleFullscreenChange = () => this.notify()
  }

  /**
   * @returns {boolean} Whether the browser exposes the Fullscreen API.
   */
  get isSupported () {
    if (this.document.fullscreenEnabled === false) {
      return false
    }

    return Boolean(
      this.document.documentElement &&
      typeof this.document.documentElement.requestFullscreen === 'function'
    )
  }

  /**
   * @returns {boolean} Whether the document is currently fullscreen.
   */
  get isFullscreen () {
    return Boolean(this.document.fullscreenElement)
  }

  /**
   * Start listening for browser-driven fullscreen changes.
   *
   * @returns {FullscreenController} This controller, for chaining.
   */
  attach () {
    this.document.addEventListener('fullscreenchange', this.handleFullscreenChange)
    return this
  }

  /**
   * Stop listening for fullscreen changes.
   *
   * @returns {FullscreenController} This controller, for chaining.
   */
  detach () {
    this.document.removeEventListener('fullscreenchange', this.handleFullscreenChange)
    return this
  }

  /**
   * Switch between windowed and fullscreen mode.
   *
   * @returns {Promise<boolean>} Whether the document is fullscreen afterwards.
   */
  async toggle () {
    if (!this.isSupported) {
      throw new Error('Fullscreen mode is not available in this browser.')
    }

    if (this.isFullscreen) {
      if (typeof this.document.exitFullscreen !== 'function') {
        throw new Error('Fullscreen mode cannot be exited in this browser.')
      }

      await this.document.exitFullscreen()
    } else {
      await this.document.documentElement.requestFullscreen()
    }

    this.notify()
    return this.isFullscreen
  }

  /**
   * Tell the listener about the current fullscreen state.
   *
   * @returns {boolean} The current fullscreen state.
   */
  notify () {
    const active = this.isFullscreen
    this.onChange(active)
    return active
  }
}
